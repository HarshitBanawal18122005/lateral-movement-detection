/* Draws the city of plan.js and the attack on it.

   Windows, rooms and streets are not pictures: the shader works them out for every pixel, so they stay sharp at any
   distance. While the camera moves, everything is drawn. When it stands still, the city is kept as a finished picture
   that gets sharper eight times, and only the cars, the lines and the red lights are drawn again on top of it. */
'use strict';

const SIDE = 128;                                      // the height table is SIDE x SIDE

const GLSL_COMMON = `
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform float uTime, uBehind, uCalm; uniform highp sampler2D uDepth; uniform vec2 uScreen;
uniform vec3 uEye, uSun, uSunColour, uSkyColour, uSkyTop, uHorizon, uHaze, uStreet, uAttack, uKnown;
uniform float uWindows, uLamps, uHazeAt, uDay, uSize;
uniform sampler2D uHeights; uniform sampler2DShadow uShadow; uniform mat4 uSunView;

float hash(vec3 p) {                                   // the same number for the same window, always
  uvec3 q = uvec3(ivec3(floor(p + 0.5)) + 32768) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  return float(n >> 8) / 16777215.0;
}
vec3 sky(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uSkyTop, pow(up, 0.55));
  float glow = max(dot(d, uSun), 0.0);
  c += uStreet * uLamps * 0.055 * exp(-up * 7.0);                                  // the city lights up the sky above it
  return c + uSunColour * (pow(glow, 5.0) * 0.09 + pow(glow, 180.0) * 0.6 * uDay);
}
/* How much sky a point sees: the height map is read three times, each time more blurred. */
float openSky(vec3 p, vec3 n) {
  float closed = 0.0;
  for (int i = 0; i < 3; i++) {
    float r = i == 0 ? 0.55 : i == 1 ? 1.8 : 5.5;
    vec2 at = (p.xz + n.xz * r * 0.9) / uSize + 0.5;
    float h = textureLod(uHeights, at, log2(r * 1024.0 / uSize * 1.3)).r; h = h * h * 50.0;
    closed += clamp((h - p.y) / (r * 1.5 + 0.35), 0.0, 1.0) * (i == 1 ? 0.36 : 0.3);
  }
  return 1.0 - closed;
}
float sunlight(vec3 p, vec3 n) {
  float facing = dot(n, uSun);
  if (facing <= 0.0) return 0.0;
  vec4 s = uSunView * vec4(p + n * 0.17, 1.0);
  vec3 q = s.xyz * 0.5 + 0.5; float light = 0.0, t = 1.1 / 3072.0;
  light += texture(uShadow, vec3(q.xy + vec2(-t, -t * 0.4), q.z)); light += texture(uShadow, vec3(q.xy + vec2(t * 0.4, -t), q.z));
  light += texture(uShadow, vec3(q.xy + vec2(t, t * 0.4), q.z)); light += texture(uShadow, vec3(q.xy + vec2(-t * 0.4, t), q.z));
  return facing * light * 0.25;
}
vec3 haze(vec3 c, vec3 p) {
  float far = distance(p, uEye), thick = 1.0 - exp(-pow(far / uHazeAt, 2.2)) ;
  thick = clamp(thick * mix(1.0, 0.62, clamp(p.y / 40.0, 0.0, 1.0)), 0.0, 1.0);
  return mix(c, mix(uHaze, uHorizon, smoothstep(230.0, 900.0, far) * 0.55), thick);
}
/* Moving things are drawn over a finished picture of the city. This leaves out what stands behind a building. */
#define HIDE if (uBehind > 0.5 && gl_FragCoord.z > textureLod(uDepth, gl_FragCoord.xy / uScreen, 0.0).r + 4e-6) discard;
/* A soft-edged stripe from a to b, w wide in pixels, so thin lines do not flicker. */
float band(float x, float a, float b, float px) { return clamp((x - a) / px + 0.5, 0.0, 1.0) * clamp((b - x) / px + 0.5, 0.0, 1.0); }
`;

const PART_VERTEX = `
${GLSL_COMMON}
in vec3 position; in vec3 normal; in vec2 face;
in vec4 iA, iB, iC, iD; invariant gl_Position;
uniform sampler2D uTable; uniform sampler2D uMarks; uniform float uGrow; uniform mat4 uView;
out vec3 vAt; out vec3 vNormal; out vec4 vFace; flat out vec4 vInfo; flat out vec4 vMore; flat out vec4 vMark; out vec2 vLight;
uniform float uNear;
void main() {
  int id = int(iC.x + 0.5); ivec2 cell = ivec2(id % ${SIDE}, id / ${SIDE});
  vec2 table = texelFetch(uTable, cell, 0).rg;
  float high = mix(table.r, table.g, uGrow);
  float low = iB.x * high + iB.y, top = iB.z * high + iB.w;
  top = mix(low, top, uNear);                            // small things grow when the camera comes close
  float narrow = mix(1.0, iD.y, position.y);
  vec2 q = position.xz * iA.zw * narrow;
  if (iD.z > 0.0 && position.y > 0.5) top -= iD.z * (position.x + 0.5);
  float c = cos(iC.w), s = sin(iC.w);
  vec3 p = vec3(iA.x + q.x * c - q.y * s, mix(low, top, position.y), iA.y + q.x * s + q.y * c);
  vec3 n = normal;
  if (iD.z > 0.0 && n.y > 0.5) n = normalize(vec3(iD.z / iA.z, 1.0, 0.0));
  n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  if (high < 0.01) p = vec3(0.0, -90.0, 0.0);
  // face.y: 0 = side along z, 1 = side along x, 2 = top, 3 = round wall
  float wide = face.y < 0.5 ? iA.w * narrow : face.y < 1.5 ? iA.z * narrow : face.y < 2.5 ? iA.z : iA.z * 3.14159;
  vAt = p; vNormal = n;
  vFace = face.y > 1.5 && face.y < 2.5 ? vec4(position.xz * iA.zw, iA.zw) : vec4(face.x * wide, p.y - low, wide, top - low);
  vInfo = vec4(iC.y, iC.z, iD.x, iD.w); vMore = vec4(high, face.y, float(id), low);
#ifdef HIT
  vMark = texelFetch(uMarks, cell, 0);
#else
  vMark = vec4(0.0);
#endif
  vLight = vec2(1.0);
#ifdef SMALL
  vLight = vec2(openSky(p, n), sunlight(p, n));          // small buildings are lit per corner, not per pixel
#endif
  gl_Position = uView * vec4(p, 1.0);
}`;

const PART_FRAGMENT = `
${GLSL_COMMON}
in vec3 vAt; in vec3 vNormal; in vec4 vFace; flat in vec4 vInfo; flat in vec4 vMore; flat in vec4 vMark; in vec2 vLight;
uniform float uHover; uniform float uStreetGlow;
out vec4 colour;
#ifdef SMALL
const bool TALL = false;
#else
const bool TALL = true;
#endif
#ifdef HIT
const bool RED = true;
#else
const bool RED = false;
#endif
#ifdef DECOR
const bool THINGS = true;
#else
const bool THINGS = false;
#endif

vec3 wallColour(int m, float t) {
  int i = int(t + 0.5);
  if (m == 0 || m == 8) return i == 0 ? vec3(0.055, 0.085, 0.12) : i == 1 ? vec3(0.07, 0.10, 0.115) : i == 2 ? vec3(0.09, 0.095, 0.11) : vec3(0.045, 0.075, 0.09);
  if (m == 5) return i == 0 ? vec3(0.62, 0.58, 0.52) : i == 1 ? vec3(0.50, 0.36, 0.29) : i == 2 ? vec3(0.66, 0.65, 0.63) : i == 3 ? vec3(0.42, 0.45, 0.49) : i == 4 ? vec3(0.58, 0.49, 0.38) : vec3(0.74, 0.72, 0.68);
  if (m == 6) return i == 0 ? vec3(0.27, 0.21, 0.19) : i == 1 ? vec3(0.22, 0.24, 0.27) : i == 2 ? vec3(0.34, 0.25, 0.20) : vec3(0.18, 0.19, 0.21);
  return i == 0 ? vec3(0.52, 0.49, 0.45) : i == 1 ? vec3(0.60, 0.60, 0.59) : i == 2 ? vec3(0.27, 0.29, 0.32) : i == 3 ? vec3(0.44, 0.46, 0.48) : i == 4 ? vec3(0.46, 0.35, 0.29) : vec3(0.66, 0.62, 0.55);
}
/* What you see through a lit window: a room with floor, ceiling lamps, walls and desks. f is the place in the window (0 to 1),
   v the direction of the view measured in rooms: along the wall, up, and into the building. */
vec3 room(vec2 f, vec3 v, float a, float b, vec3 lamp, float work) {
  v = mix(v, vec3(1e-4), lessThan(abs(v), vec3(1e-4)));
  vec3 t3 = (vec3(step(0.0, v.x), step(0.0, v.y), 1.0) - vec3(f, 0.0)) / v; float t = min(t3.x, min(t3.y, t3.z));
  vec3 h = vec3(f, 0.0) + v * t, c; float back = step(t3.z, min(t3.x, t3.y) + 1e-5);
  if (back > 0.5) {                                      // back wall, with shelves or a door
    float low = step(h.y, 0.30 + 0.25 * b), box_ = step(0.45, hash(vec3(floor(h.x * 5.0), a * 97.0, 3.0)));
    c = mix(vec3(0.52, 0.50, 0.47), vec3(0.17, 0.15, 0.14) + 0.2 * b, low * box_);
  } else if (t3.y < t3.x) {
    if (v.y > 0.0) { vec2 g = fract(h.xz * vec2(3.0, 2.0)); float panel = step(0.18, g.x) * step(g.x, 0.82) * step(0.36, g.y) * step(g.y, 0.64); c = mix(vec3(0.62), vec3(3.4), panel * work); }
    else { vec2 g = floor(h.xz * vec2(5.0, 4.0)); float desk = step(0.52, hash(vec3(g, a * 53.0))); c = mix(vec3(0.20, 0.19, 0.18), vec3(0.50, 0.46, 0.42), desk); }
  } else c = vec3(0.40, 0.385, 0.36) * (0.8 + 0.4 * b);
  return c * lamp * (1.15 - 0.55 * h.z) * (0.75 + 0.35 * h.y);
}
void main() {
  if (RED) { HIDE }
  float hit = RED ? max(vMark.x, vMark.z) : 0.0;
  int m = int(vInfo.x + 0.5); float seed = floor(vInfo.y * 997.0), flag = vInfo.w;
  vec3 n = normalize(vNormal), look = normalize(vAt - uEye);
  bool top = vMore.y > 1.5 && vMore.y < 2.5, wall = !top && abs(n.y) < 0.6;
  vec3 base = wallColour(m, vInfo.z), light = vec3(0.0); float shine = 0.0, lit = 0.0, glass = 0.0, near = 1.0;

  if (THINGS && m == ${MAT.leaf}) base = mix(vec3(0.10, 0.17, 0.09), vec3(0.17, 0.22, 0.10), vInfo.z * 0.5) * (0.75 + 0.5 * vInfo.y) * (0.45 + 0.75 * mix(hash(floor(vAt * 26.0)), 0.6, smoothstep(0.015, 0.05, fwidth(vAt.x) + fwidth(vAt.y))));
  if (THINGS && m == ${MAT.car}) {
    base = vInfo.z < 1.5 ? vec3(0.75) : vInfo.z < 3.5 ? vec3(0.08, 0.09, 0.11) : vec3(0.32, 0.35, 0.4);
    if (vMore.y > 0.5 && vMore.y < 1.5) { float head = vNormal.z * flag + vNormal.x * flag; light += (n.y < 0.5 ? step(0.0, head) : 0.0) * vec3(1.0, 0.9, 0.72) * 1.6 * uLamps * band(vFace.y, 0.03, 0.09, 0.02); }
  }

  if (wall && !THINGS && (m == 5 || TALL && (m == 0 || m == 1 || m == 2 || m == 7 || m == 8))) {
    // floor height, window distance, share of a cell that is window (wide, high), share of lit windows
    float floorHigh = 0.32, bay = 0.21; vec2 open = vec2(0.92, 0.78); float share = 0.31;
    if (m == 1) { floorHigh = 0.31; bay = 0.24; open = vec2(0.5, 0.64); share = 0.25; }
    if (m == 2) { floorHigh = 0.3; bay = 0.36; open = vec2(0.72, 0.62); share = 0.30; }
    if (m == 5) { floorHigh = 0.3; bay = 0.23; open = vec2(0.46, 0.5); share = 0.34; }
    if (m == 7) { floorHigh = 0.54; bay = 0.56; open = vec2(0.86, 0.74); share = 0.86; }
    float bays = max(1.0, floor(vFace.z / bay + 0.503));                                    // not 0.5: 7.5 windows must not flicker between 7 and 8
    vec2 uv = vec2((vFace.x / vFace.z + 0.5) * bays, vFace.y / floorHigh), px = max(fwidth(uv), vec2(1e-4)), cell = floor(uv), f = fract(uv);
    float floors = floor(vFace.w / floorHigh + 0.003); bool roofEdge = cell.y >= floors && m != 0;
    vec2 a = (1.0 - open) * 0.5;
    near = 1.0 - smoothstep(0.20, 0.62, max(px.x, px.y));
    glass = mix(open.x * open.y, band(f.x, a.x, 1.0 - a.x, px.x) * band(f.y, a.y * 1.2, 1.0 - a.y * 0.8, px.y), near); if (roofEdge) glass = 0.0;

    // Which windows are lit: some floors work late, some houses sleep. From far away single windows are smaller than a
    // pixel, so 2 x 2, 4 x 4 ... of them become one light. That way a tower stays dark with bright points, as at night.
    float id = seed + floor(vMore.y + 0.5) * 57.0 + (vNormal.x + vNormal.z > 0.0 ? 13.0 : 0.0);
    if (RED) share = mix(share, 0.62, hit);
    if (m == 5) share *= 1.0 - 0.45 * uCalm;
    if (m == 5 && hit < 0.5) share *= hash(vec3(seed, 3.0, 7.0)) > 0.34 ? 1.35 : 0.12;
    float step_ = clamp(log2(max(px.x, px.y) / 0.5), 0.0, m == 5 ? 2.0 : 5.0), first = floor(step_), between = fract(step_);
    vec3 warm = vec3(1.0, 0.66, 0.34), cool = vec3(0.70, 0.85, 1.0), soft = vec3(1.0, 0.80, 0.53), shineOut = vec3(0.0); float two = 0.0;
    vec3 office = mix(cool, soft, step(0.38, hash(vec3(seed, 1.0, 2.0))));
    bool offices = m == 0 || m == 8; float wideRoom = offices ? 3.0 : m == 2 ? 2.0 : 1.0;
    // the view into the wall, for the rooms behind the windows
    vec3 wallUp = vec3(0.0, 1.0, 0.0), out_ = normalize(vNormal), along = cross(wallUp, out_) * (vMore.y > 2.5 ? -1.0 : 1.0);
    float detail = (1.0 - smoothstep(0.10, 0.30, max(px.x, px.y))) * step(abs(out_.y), 0.3);
    for (int i = 0; i < 2; i++) {
      float part = i == 0 ? 1.0 - between : between; if (part < 0.02) continue;
      float n_ = first + float(i), big = exp2(n_); vec2 u = uv / big, c_ = floor(u), g = fract(u), w = px / big, edge = mix(a, vec2(0.17), min(n_, 1.0)), who = n_ < 0.5 ? vec2(floor(c_.x / wideRoom), c_.y) : c_;
      float mood = hash(vec3(c_.y, seed, 5.0 + n_)), one = hash(vec3(who, id + n_ * 31.0)); two = hash(vec3(who.yx + 91.0, id + n_));
      float chance = offices ? share * (mood > 0.76 ? 2.2 : mood < 0.38 ? 0.20 : 0.9) : share;
      float on = step(1.0 - chance, one) * band(g.x, edge.x, 1.0 - edge.x, w.x) * band(g.y, edge.y, 1.0 - edge.y, w.y);
      float power = 0.22 + 1.25 * two * two * two;                                                    // few bright rooms, many dim ones
      vec3 lamp = offices ? mix(office, warm, step(0.80, fract(two * 7.0))) : m == 7 ? soft * 1.15 : m == 5 ? mix(vec3(1.0, 0.56, 0.24), warm, fract(two * 5.0)) : mix(warm, soft, fract(two * 5.0));
      if (!offices && fract(two * 23.0) > 0.93) lamp = vec3(0.45, 0.62, 1.0);                         // a television
      vec3 seen_ = lamp * 0.80;
      if (n_ < 0.5 && detail > 0.0 && on > 0.0) {
        vec2 inRoom = vec2((mod(cell.x, wideRoom) + f.x) / wideRoom, f.y);
        vec3 v = vec3(dot(look, along) / (vFace.z / bays * wideRoom), look.y / floorHigh, -dot(look, out_) / (offices ? 0.62 : 0.42));
        vec3 inside = room(inRoom, v, one, two, lamp, offices ? 1.0 : 0.25) * 1.55;
        float blind = offices ? (fract(two * 41.0) > 0.55 ? fract(two * 67.0) * 0.75 : 0.0) : (fract(two * 41.0) > 0.4 ? 0.25 + 0.75 * fract(two * 67.0) : 0.0);        // a blind or a curtain
        float cover = smoothstep(-px.y, px.y, f.y - (1.0 - blind)), slat = 0.86 + 0.14 * band(fract(f.y * 13.0), 0.2, 0.8, px.y * 13.0);
        inside = mix(inside, lamp * 0.62 * slat, cover * 0.88);
        seen_ = mix(seen_, inside, detail);
      }
      shineOut += seen_ * on * power * part * (1.0 + 0.75 * min(n_, 3.0));                             // points of light look brighter than areas
      if (i == 0) lit = on * power;
    }
    if (roofEdge && near > 0.5) shineOut = vec3(0.0);
    light += shineOut * uWindows * (m == 7 ? 1.7 : m == 5 ? mix(0.75, 1.15, near) * (1.0 - 0.45 * uCalm) : 1.35);
    if (TALL && vFace.w > 6.0 && (m == 0 || m == 8) && hash(vec3(seed, 8.0, 3.0)) > 0.55) {            // light strips on the corners of some towers
      float side = (0.5 - abs(vFace.x / vFace.z)) * vFace.z, thick = max(0.045, fwidth(vFace.x) * 0.9);
      light += office * (1.0 - smoothstep(thick * 0.5, thick, side)) * uLamps * 1.9 * smoothstep(0.0, 8.0, vFace.y);
    }

    float column = hash(vec3(cell.x, seed, 9.0)), row = hash(vec3(cell.y, seed, 11.0));
    if (TALL && offices) {
      // dark glass, a dark panel at every floor, and thin steel bars between the panes
      float bar = 1.0 - band(f.x, 0.035, 0.965, px.x), panel = 1.0 - band(f.y, 0.13, 0.89, px.y);
      vec3 pane = base * (0.75 + 0.5 * column), steel = vec3(0.17, 0.18, 0.195);
      vec3 closeUp = mix(mix(pane, vec3(0.045, 0.052, 0.062) * (0.8 + 0.4 * row), panel), steel, bar * 0.85);
      base = mix(mix(vec3(0.085, 0.092, 0.105), pane, glass), closeUp, near); shine = mix(0.85, mix(1.0, 0.62, panel) * (1.0 - bar * 0.75), near);
      // every pane is tilted a tiny bit, so the sky breaks up in it like in real glass
      vec2 tilt = (vec2(hash(vec3(cell, seed + 2.0)), hash(vec3(cell, seed + 4.0))) - 0.5) * 0.045 * near;
      n = normalize(n + vec3(tilt.x, tilt.y, -tilt.x));
      if (m == 8) {                                      // the big steel crosses
        float part = 5.2, v = fract(vFace.y / part), u = vFace.x / vFace.z + 0.5, wide = 0.1 / vFace.z, e = fwidth(u) * 1.2;
        float cross = max(1.0 - smoothstep(wide - e, wide + e, abs(u - v)), 1.0 - smoothstep(wide - e, wide + e, abs(u - 1.0 + v)));
        cross = max(cross, band(v * part, 0.0, 0.14, fwidth(vFace.y)));
        base = mix(base, vec3(0.50, 0.52, 0.55), cross); light *= 1.0 - cross; shine *= 1.0 - cross;
      }
    } else {
      // stone and plaster: every column a little different, rain marks, a sill below and a shadow above every window
      float beside = band(f.x, a.x - 0.03, 1.03 - a.x, px.x), under = f.y - a.y * 1.2, above = f.y - (1.0 - a.y * 0.8);
      float marks_ = (0.86 + 0.16 * column + 0.08 * row) * (1.0 - 0.16 * near * beside * smoothstep(-0.22, 0.0, under) * step(under, 0.0) * hash(vec3(cell, 5.0)));
      base *= marks_;
      base = mix(base, base * 1.35, near * beside * band(under, -0.075, 0.0, px.y)); base = mix(base, base * 0.5, near * beside * band(above, 0.0, 0.06, px.y));
      float cross_ = 1.0 - band(f.x, 0.5 - 0.022, 0.5 + 0.022, px.x) * near * step(0.3, open.x);
      base = mix(base, vec3(0.030, 0.036, 0.046), glass * 0.94 * mix(1.0, cross_, 0.8)); shine = glass * 0.75 * cross_; light *= mix(1.0, 0.25, (1.0 - cross_) * near);
      // the pane lies a little behind the wall: its upper edge and one side are in shadow
      base *= 1.0 - 0.45 * glass * near * (1.0 - smoothstep(0.0, 0.10, 1.0 - a.y * 0.8 - f.y));
      if (m == 1) base *= 1.0 + 0.22 * band(f.x, -0.14, 0.14, px.x + 0.04) * near;
      if (m == 2) base = mix(base, vec3(0.50, 0.49, 0.47), band(f.y, 0.0, 0.13, px.y) * near * 0.8 + (1.0 - near) * 0.10);
      if (m == 7 && cell.y > 0.5) light *= 0.5;
    }
    if (flag > 0.5 && m == 1) light += vec3(1.0, 0.78, 0.5) * exp(-vFace.y * 1.5) * 0.5 * uLamps * (1.0 - glass * 0.6);   // lamps on the terraces
  }
  if (m == ${MAT.plain} && wall) base *= 0.82 + 0.3 * mix(0.5, band(fract(vFace.y * 9.0), 0.25, 0.85, fwidth(vFace.y * 9.0)), 1.0 - smoothstep(0.3, 0.9, fwidth(vFace.y * 9.0)));
  if (TALL && m == ${MAT.crown}) {
    float fins = fract((vFace.x / vFace.z + 0.5) * floor(vFace.z / 0.2)), e = fwidth(vFace.x * 5.0);
    float ribs = mix(0.5, band(fins, 0.2, 0.7, e), 1.0 - smoothstep(0.3, 0.9, e));
    base = vec3(0.42, 0.45, 0.5) * (0.7 + 0.4 * ribs);
    if (wall) light += mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.82, 0.6), step(1.5, vInfo.z)) * (exp(-vFace.y * 0.9) * 1.5 + 0.10) * (0.35 + 1.1 * ribs) * uLamps;
    shine = 0.4;
  }
  if (TALL && m == ${MAT.mast}) { base = vec3(0.55, 0.58, 0.62); if (flag > 0.5) light += vec3(1.0, 0.95, 0.88) * smoothstep(0.86, 1.0, vFace.y / max(vFace.w, 0.01)) * 3.0 * uLamps; }

  if (top && !THINGS) {                              // flat roofs: gravel, a low wall around it, some pipes
    vec2 edge = vFace.zw * 0.5 - abs(vFace.xy); float rim = min(edge.x, edge.y), e = fwidth(rim) + 0.004;
    float grain = hash(vec3(floor(vFace.xy * 14.0), seed));
    base = mix(vec3(0.235, 0.24, 0.25), vec3(0.34, 0.33, 0.32), step(0.5, fract(vInfo.y * 7.0))) * (0.88 + 0.2 * grain * (1.0 - smoothstep(0.02, 0.09, e)));
    float quiet_ = m == 5 ? uCalm : 0.0; base = mix(base, vec3(0.20, 0.205, 0.215) * (0.75 + 0.5 * hash(vec3(vMore.z, 2.0, 6.0))), quiet_);
    base = mix(vec3(0.56), base, max(smoothstep(0.075, 0.075 + e, rim), quiet_ * 0.86)); base *= mix(0.72, 1.0, smoothstep(0.08, 0.26, rim) + step(rim, 0.075) + quiet_);
    shine = 0.0;
    if (RED) light += uAttack * hit * (1.9 * (1.0 - smoothstep(0.05, 0.05 + max(e * 1.5, 0.07), rim)) + 0.10);
  }

  float open = TALL ? openSky(vAt, n) : vLight.x, up = n.y * 0.5 + 0.5;
  vec3 sun = uSunColour * (TALL ? sunlight(vAt, normalize(vNormal)) : vLight.y);
  vec3 around = uSkyColour * open * mix(0.42, 1.0, up) + uHorizon * open * (1.0 - abs(n.y)) * 0.22;
  float centre = exp(-dot(vAt.xz, vAt.xz) / 2600.0);
  vec3 fromStreet = uStreet * uStreetGlow * exp(-vAt.y * 0.75) * (0.16 + centre) * (1.0 - max(n.y, 0.0) * 0.8);
  float quiet = m == 5 || m == 6 ? mix(0.92, 0.95, uDay) : 1.0;                        // houses stay in the background
  vec3 c = base * (around + sun + fromStreet) * quiet + light;
  if (shine > 0.0) {
    vec3 r = reflect(look, n); float edgeOn = pow(1.0 - max(dot(-look, n), 0.0), 4.0);
    float mirror = mix(0.10 + 0.10 * uDay, 0.80, edgeOn);
    c += sky(vec3(r.x, abs(r.y), r.z)) * shine * mirror * mix(0.35, 1.0, open);
    vec2 q = vec2(atan(r.z, r.x) * 26.0, r.y * 34.0 + vAt.y * 0.35); float spots = step(0.86, hash(vec3(floor(q), 21.0))) * near;
    c += mix(uStreet, vec3(1.0, 0.92, 0.8), hash(vec3(floor(q), 22.0))) * shine * mirror * uLamps * (spots * 0.9 + 0.22) * exp(-max(r.y, 0.0) * 4.0) * centre;
  }
  c += uStreet * uStreetGlow * 0.045 * centre * exp(-vAt.y * 0.16);                      // glowing air between the towers
  if (RED) {                                             // x = reached by the attack, y = familiar computer, z = source
    float beat = 0.86 + 0.14 * sin(uTime * 2.4 + vMore.z), bright = dot(light, vec3(0.45, 0.4, 0.15));
    vec3 alarm = c * vec3(0.34, 0.13, 0.15) + uAttack * beat * (0.07 + 0.20 * up + 0.45 * exp(-vFace.y * 0.55) * float(wall) + 1.9 * bright) + vec3(1.0, 0.55, 0.45) * bright * 0.35 * beat;
    c = mix(c, alarm, hit);
    if (vMark.y > 0.0) c = mix(c, uKnown * (0.12 + 0.35 * up + 1.1 * bright), vMark.y * 0.75);
    if (abs(uHover - vMore.z) < 0.5) c = c * 1.35 + vec3(0.07, 0.085, 0.11) * (0.5 + up);
  }
  colour = vec4(haze(c, vAt), 1.0);
}`;

const GROUND_VERTEX = `${GLSL_COMMON}
in vec3 position; uniform mat4 uView; out vec3 vAt;
void main() { vAt = position; gl_Position = uView * vec4(position, 1.0); }`;
const GROUND_FRAGMENT = `${GLSL_COMMON}
in vec3 vAt; uniform sampler2D uRoadX, uRoadZ, uBlocks; uniform vec4 uPlan; uniform float uStreetGlow; uniform vec3 uWater; out vec4 colour;
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(vec3(i, 31.0)), hash(vec3(i + vec2(1.0, 0.0), 31.0)), f.x), mix(hash(vec3(i + vec2(0.0, 1.0), 31.0)), hash(vec3(i + 1.0, 31.0)), f.x), f.y); }
float wave(vec2 p) { return sin(p.x * 1.7 + 1.3 * sin(p.y * 0.9)) * 0.5 + sin(p.y * 2.3 + 1.1 * sin(p.x * 1.4)) * 0.35 + sin((p.x + p.y) * 4.1 + sin(p.x * 3.0)) * 0.15; }
vec3 water(vec2 p, float px, float inTown) {
  float calm = 1.0 - smoothstep(0.05, 0.42, px); vec2 e = vec2(0.05, 0.0);
  vec3 n = normalize(vec3((wave(p) - wave(p + e.xy)) * calm * 0.8, 1.0, (wave(p) - wave(p + e.yx)) * calm * 0.8)), look = normalize(vAt - uEye);
  vec3 r = reflect(look, n); r.y = abs(r.y); float edgeOn = 0.03 + 0.97 * pow(1.0 - max(dot(-look, n), 0.0), 5.0);
  vec3 c = uWater + sky(r) * mix(0.10, 0.85, edgeOn);
  // a glimpse of moonlight on the waves
  float path = pow(max(dot(normalize(r), uSun), 0.0), 7.0); vec2 ahead = normalize(-uEye.xz + 1e-4), glint = vec2(dot(p, vec2(-ahead.y, ahead.x)) * 0.30, dot(p, ahead) * 1.15);
  float ripple = noise(glint) * 0.55 + noise(glint * 2.7 + 7.0) * 0.45;
  c += uSunColour * path * (0.10 + 0.62 * smoothstep(0.52, 0.80, ripple) * (1.0 - smoothstep(0.35, 1.1, px)));
  // the lights of the shore in the water, stretched towards the eye
  vec2 toward = normalize(uEye.xz - p + 1e-4); float lights = 0.0;
  for (int i = 1; i <= 5; i++) { vec2 q = p - toward * float(i * i) * 0.55 + n.xz * 3.0; vec2 u = (q + vec2(uPlan.x, uPlan.y) * 0.5) / vec2(uPlan.x, uPlan.y); u = (u * vec2(36.9, 42.3) + vec2(0.05, -0.1)) / 64.0; lights += textureLod(uBlocks, u, 1.0).a / float(i + 1); }
  c += uStreet * uLamps * lights * mix(0.16, 0.10 + 0.22 * smoothstep(-0.2, 0.9, wave(p * 2.3)), calm) * 0.6;
  c = mix(c, c * 1.0 + vec3(0.10, 0.12, 0.13) * (uDay + 0.15), smoothstep(0.16, 0.30, inTown) * 0.6);
  return c;
}
void main() {
  vec3 n = vec3(0.0, 1.0, 0.0); vec2 p = vAt.xz;
  vec4 a = texture(uRoadX, vec2(p.x / uPlan.x + 0.5, 0.5)), b = texture(uRoadZ, vec2(p.y / uPlan.y + 0.5, 0.5));
  vec2 e = fwidth(p); float px = max(e.x, e.y);
  float inTown = 0.0; vec4 block = vec4(0.0);
  if (abs(p.x) < uPlan.x * 0.5 && abs(p.y) < uPlan.y * 0.5) { block = texelFetch(uBlocks, ivec2(a.b * 255.0 + 0.5, b.b * 255.0 + 0.5), 0); inTown = textureLod(uBlocks, vec2((a.a * 255.0 + 0.5) / 64.0, (b.a * 255.0 + 0.5) / 64.0), 0.0).a; }
  float shore = smoothstep(0.30, 0.34, inTown); if (shore < 1.0) { vec3 w = water(p, px, inTown); if (shore <= 0.0) { colour = vec4(haze(w, vAt), 1.0); return; } }
  float gx = abs(a.r) - a.g, gz = abs(b.r) - b.g;                                 // below 0 = on the road
  float road = 1.0 - smoothstep(-px * 0.6, px * 0.6, min(gx, gz));
  float walk = (1.0 - smoothstep(0.17 - px * 0.6, 0.17 + px * 0.6, min(gx, gz))) * (1.0 - road);
  float kind = block.r * 255.0;                                                  // 1 park, 2 tower, 3 middle, 4 small
  vec3 lot = kind < 0.5 ? vec3(0.035, 0.045, 0.045) : kind < 1.5 ? vec3(0.09, 0.15, 0.07) : kind < 2.5 ? vec3(0.42, 0.41, 0.40) : kind < 3.5 ? vec3(0.30, 0.30, 0.30) : mix(vec3(0.15, 0.19, 0.12), vec3(0.27, 0.265, 0.25), step(0.55, hash(vec3(floor(p.x * 1.015), floor(p.y * 0.935), 1.0))));
  if (kind > 1.5 && kind < 2.5) { vec2 t = fract(p * 2.2), w = fwidth(p * 2.2); lot *= 1.0 - 0.16 * (1.0 - min(band(t.x, 0.05, 0.95, w.x), band(t.y, 0.05, 0.95, w.y))) * (1.0 - smoothstep(0.2, 0.7, max(w.x, w.y))); }
  if (kind > 0.5 && kind < 1.5) { float path = abs(fract((p.x + p.y) * 0.16) - 0.5); lot = mix(vec3(0.36, 0.33, 0.28), lot, smoothstep(0.018, 0.018 + px * 0.3, path)); }
  vec3 base = mix(lot, vec3(0.40, 0.40, 0.41), walk), tar = vec3(0.095, 0.10, 0.11);
  // lines on the road
  float sharp = 1.0 - smoothstep(0.03, 0.12, px), alongX = step(gz, gx);
  float d = mix(a.r, b.r, alongX), half_ = mix(a.g, b.g, alongX), run = mix(p.y, p.x, alongX), cross = max(gx, gz);
  float dash = band(abs(d), -0.03, half_ > 0.7 ? 0.05 : 0.022, px) * (half_ > 0.7 ? 1.0 : step(0.45, fract(run * 1.4))) * step(0.1, cross);
  float zebra = step(0.03, cross) * step(cross, 0.2) * step(0.5, fract(d * 5.0)) * step(abs(d), half_ - 0.06);
  tar = mix(tar, vec3(0.55), max(dash, zebra) * sharp * 0.75);
  base = mix(base, tar, road); base = mix(vec3(0.33, 0.32, 0.30), base, smoothstep(0.36, 0.42, inTown));

  float open = openSky(vAt + vec3(0.0, 0.02, 0.0), n);
  float centre = exp(-dot(p, p) / 2600.0);
  // street lamps every 2 units on both sides of the road
  vec2 s = fract(vec2(p.y, p.x) / 2.1) - 0.5; vec2 off = vec2(gx, gz) + 0.04;
  float pools = exp(-s.x * s.x * 9.0) * exp(-off.x * off.x * 9.0) * step(gx, 0.7) + exp(-s.y * s.y * 9.0) * exp(-off.y * off.y * 9.0) * step(gz, 0.7);
  float wide = mix(0.30, exp(-max(min(gx, gz), 0.0) * 2.2), 0.8);
  float away = smoothstep(0.08, 0.3, px);                                          // from far away whole streets glow, not single lamps
  vec3 lamps = uStreet * uLamps * inTown * (pools * (0.55 + 0.75 * centre) + wide * (0.10 + 0.55 * centre)) * (1.0 + 0.9 * away * road);
  float avenue = step(0.7, min(gx, gz) == gx ? a.g : b.g); lamps *= mix(1.0, mix(0.26, 1.35, avenue), uCalm);
  if (kind > 0.5 && kind < 1.5) lamps *= 0.6;
  vec3 c = base * (uSkyColour * open + uSunColour * sunlight(vAt, n) + lamps * 2.6) + lamps * road * (0.10 + 0.30 * away);
  if (shore < 1.0) c = mix(water(p, px, inTown), c, shore);
  colour = vec4(haze(c, vAt), 1.0);
}`;

const SKY_VERTEX = `in vec3 position; out vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.99999, 1.0); }`;
const SKY_FRAGMENT = `${GLSL_COMMON}
in vec2 vAt; uniform mat4 uBack; out vec4 colour;
void main() { vec4 q = uBack * vec4(vAt, 1.0, 1.0); vec3 d = normalize(q.xyz / q.w - uEye); vec3 c = sky(d); colour = vec4(mix(mix(uHaze, uHorizon, 0.55), c, smoothstep(-0.02, 0.12, d.y)), 1.0); }`;

/* The lines: one flat ribbon per login, always the same width on the screen. */
const LINE_VERTEX = `${GLSL_COMMON}
in vec2 position; in vec4 iFrom, iTo, iHow; uniform mat4 uView; uniform float uLine;
out vec2 vAt; flat out vec4 vHow; out float vLong;
vec3 path(float t) { vec3 p = mix(iFrom.xyz, iTo.xyz, t); p.y += sin(3.14159 * t) * iFrom.w * (1.0 - 0.15 * t); return p; }
void main() {
  float t = position.x * clamp(iHow.x, 0.0, 1.0);
  vec4 a = uView * vec4(path(t), 1.0), b = uView * vec4(path(t + 0.004), 1.0);
  vec2 along = normalize((b.xy / b.w - a.xy / a.w) * uScreen + 1e-6), side = vec2(-along.y, along.x);
  float wide = uLine * iHow.w + 1.5;
  a.xy += side * position.y * wide / uScreen * 2.0 * a.w;
  vAt = vec2(t, position.y * wide); vHow = iHow; vLong = t * iTo.w;
  if (iHow.x <= 0.0) a = vec4(2.0, 2.0, 2.0, 1.0);
  gl_Position = a;
}`;
const LINE_FRAGMENT = `${GLSL_COMMON}
in vec2 vAt; flat in vec4 vHow; in float vLong; uniform float uLine, uLineGlow; out vec4 colour;
void main() {
  HIDE
  float wide = uLine * vHow.w, a = clamp(wide * 0.5 + 0.5 - abs(vAt.y), 0.0, 1.0);
  a *= mix(0.30, 1.0, pow(max(vAt.x, 0.0), 0.8));
  if (vHow.z < 0.5) a *= smoothstep(0.36, 0.44, abs(fract(vLong * 0.62) - 0.5) * 2.0);      // a login that failed is dashed
  float head = vHow.x < 1.0 ? exp(-(vHow.x - vAt.x) * 26.0) : 0.0;
  vec3 c = vHow.y > 0.5 ? uAttack : uKnown;
  colour = vec4((c * uLineGlow + mix(c, vec3(1.0, 0.8, 0.75), 0.5) * head * 3.0) * a, a * 0.7);
}`;
/* Glowing marks. Kind 0: the tip of a line and the source (size in pixels). 1: red light on the street, with a ring that
   opens when a line lands. 2: the glow around a building in the hazy air. */
const SPOT_VERTEX = `${GLSL_COMMON}
in vec2 position; in vec4 iSpot, iKind; uniform mat4 uView; out vec2 vAt; flat out vec4 vKind; flat out float vBeat;
void main() {
  vKind = iKind; vAt = position; vBeat = 0.84 + 0.16 * sin(uTime * 2.4 + iSpot.x * 3.0 + iSpot.z);
  if (iKind.x < 0.5) { vec4 p = uView * vec4(iSpot.xyz, 1.0); p.xy += position * iSpot.w / uScreen * 2.0 * p.w; gl_Position = p; }
  else if (iKind.x < 1.5) gl_Position = uView * vec4(iSpot.x + position.x * iSpot.w, iSpot.y, iSpot.z + position.y * iSpot.w, 1.0);
  else { vec4 p = uView * vec4(iSpot.xyz + normalize(uEye - iSpot.xyz) * iSpot.w * 0.9, 1.0); p.xy += position * iSpot.w * 3.732 * vec2(uScreen.y / uScreen.x, 1.0); gl_Position = p; }
  if (iKind.y <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SPOT_FRAGMENT = `${GLSL_COMMON}
in vec2 vAt; flat in vec4 vKind; flat in float vBeat; uniform float uLineGlow; out vec4 colour;
void main() {
  HIDE
  float r = length(vAt); if (r > 1.0) discard; vec3 c = vKind.z > 0.5 ? uAttack : uKnown; float soft = (1.0 - r) * (1.0 - r);
  if (vKind.x < 0.5) colour = vec4((c * (0.85 * soft * exp(-r * r * 3.0) + 2.2 * exp(-r * r * 26.0)) + vec3(1.0, 0.86, 0.82) * 2.6 * exp(-r * r * 110.0) * vKind.w) * vKind.y, 0.0);
  else if (vKind.x < 1.5) { float ring = exp(-pow((r - vKind.w) / 0.07, 2.0)) * (1.0 - vKind.w); colour = vec4(c * vKind.y * (0.30 * soft * vBeat + 1.1 * ring), 0.0); }
  else colour = vec4(c * vKind.y * 0.30 * vBeat * soft * exp(-r * r * 2.0), 0.0);
}`;

/* Traffic. Every car drives up and down its stretch of road; the place follows from the time alone. */
const CAR_PLACE = `
in vec4 iPath, iWay; uniform mat4 uView; uniform float uNear;
vec3 place(out vec2 way, out float there) {
  float t = fract(iPath.w + uTime * iWay.z / iPath.z), s = (t - 0.5) * iPath.z * iWay.y; there = smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.97, t);
  way = iWay.x > 0.5 ? vec2(0.0, iWay.y) : vec2(iWay.y, 0.0);
  return vec3(iPath.x + (iWay.x > 0.5 ? 0.0 : s), 0.03, iPath.y + (iWay.x > 0.5 ? s : 0.0));
}`;
const CAR_VERTEX = `${GLSL_COMMON}${CAR_PLACE}
in vec3 position, normal; in float part; out vec3 vAt, vNormal, vLocal; flat out float vPart, vTint;
void main() {
  vec2 way; float there; vec3 p = place(way, there), q = position * there * uNear; vec2 side = vec2(-way.y, way.x);
  vAt = p + vec3(side.x * q.x + way.x * q.z, q.y, side.y * q.x + way.y * q.z); vNormal = vec3(side.x * normal.x + way.x * normal.z, normal.y, side.y * normal.x + way.y * normal.z);
  vLocal = position; vPart = part; vTint = iWay.w; gl_Position = uView * vec4(vAt, 1.0);
}`;
const CAR_FRAGMENT = `${GLSL_COMMON}
in vec3 vAt, vNormal, vLocal; flat in float vPart, vTint; out vec4 colour;
void main() {
  HIDE
  vec3 n = normalize(vNormal), look = normalize(vAt - uEye);
  vec3 paint = vTint < 0.26 ? vec3(0.72, 0.73, 0.75) : vTint < 0.46 ? vec3(0.025, 0.028, 0.035) : vTint < 0.66 ? vec3(0.26, 0.28, 0.31) : vTint < 0.78 ? vec3(0.04, 0.09, 0.22) : vTint < 0.90 ? vec3(0.80, 0.52, 0.05) : vec3(0.30, 0.16, 0.09), light = vec3(0.0);
  float shine = 0.5;
  if (vPart > 1.5) { paint = vec3(0.012); shine = 0.0; }                                                  // wheels
  else if (vPart > 0.5) { if (n.y < 0.75) { paint = vec3(0.02, 0.025, 0.03); shine = 1.0; } }               // windows all around the cabin
  else {
    float lampAt = smoothstep(0.045, 0.060, abs(vLocal.x)) * smoothstep(0.092, 0.086, abs(vLocal.x)) * smoothstep(0.050, 0.058, vLocal.y) * smoothstep(0.086, 0.080, vLocal.y);
    if (vLocal.z > 0.214) light += vec3(1.0, 0.94, 0.80) * lampAt * 7.0; if (vLocal.z < -0.214) light += vec3(1.0, 0.16, 0.03) * lampAt * 2.6;
    paint *= 1.0 - 0.75 * (1.0 - smoothstep(0.0, 0.012, vLocal.y - 0.024));
  }
  float centre = exp(-dot(vAt.xz, vAt.xz) / 2600.0); vec3 lamps = uStreet * uLamps * (0.45 + 1.1 * centre) * (0.35 + 0.65 * max(n.y, 0.0));
  vec3 c = paint * (uSkyColour * (0.6 + 0.4 * n.y) + lamps * 1.7) + light, r = reflect(look, n); float edgeOn = pow(1.0 - max(dot(-look, n), 0.0), 4.0);
  c += (sky(vec3(r.x, abs(r.y), r.z)) + uStreet * uLamps * (0.35 + centre) * exp(-abs(r.y - 0.25) * 6.0)) * shine * mix(0.12, 0.8, edgeOn);
  colour = vec4(haze(c, vAt), 1.0);
}`;
/* The light of a car: a bright point that never gets smaller than a pixel, and the beam on the road in front of it. */
const LAMP_VERTEX = `${GLSL_COMMON}${CAR_PLACE}
in vec3 position; out vec2 vAt; flat out vec4 vGlow;
void main() {
  vec2 way; float there; vec3 p = place(way, there); vec2 side = vec2(-way.y, way.x); vAt = position.xy;
  if (position.z < 0.5) {
    float front = step(0.0, dot(way, uEye.xz - p.xz)); vec3 q = p + vec3(way.x, 0.0, way.y) * (front > 0.5 ? 0.23 : -0.23) + vec3(0.0, 0.07, 0.0);
    vec4 a = uView * vec4(q, 1.0); float size = max(0.20 * 3.732 * uScreen.y * 0.5 / a.w, 1.7 * uScreen.y / 940.0); a.xy += position.xy * size / uScreen * 2.0 * a.w; gl_Position = a;
    vGlow = vec4(front > 0.5 ? vec3(1.0, 0.90, 0.70) * 1.7 : vec3(1.0, 0.30, 0.08) * 0.75, 0.0) * there * uLamps * mix(1.0, 0.55, uNear);
  } else {
    vec2 q = p.xz + way * (0.22 + 0.75 * (position.y + 1.0)) + side * position.x * 0.34; gl_Position = uView * vec4(q.x, 0.012, q.y, 1.0); vGlow = vec4(vec3(1.0, 0.90, 0.68) * 0.55, 1.0) * there * uLamps * uNear;
  }
}`;
const LAMP_FRAGMENT = `${GLSL_COMMON}
in vec2 vAt; flat in vec4 vGlow; out vec4 colour;
void main() {
  HIDE
  if (vGlow.a > 0.001) { float far = (vAt.y + 1.0) * 0.5; colour = vec4(vGlow.rgb * exp(-far * 2.6) * smoothstep(0.0, 0.12, far) * exp(-vAt.x * vAt.x * mix(9.0, 2.5, far)) * (1.0 - far), 0.0); return; }
  float r = length(vAt); if (r > 1.0) discard; colour = vec4(vGlow.rgb * (exp(-r * r * 9.0) + 0.25 * (1.0 - r) * (1.0 - r)), 0.0);
}`;

const FLAT_VERTEX = `in vec3 position; out vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const DOWN = `precision highp float; in vec2 vAt; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uFirst; out vec4 colour;
vec3 take(vec2 o) { vec3 c = textureLod(uFrom, vAt + o * uStep, 0.0).rgb; if (uFirst > 0.5) { float b = max(c.r, max(c.g, c.b)); c *= smoothstep(uFirst, uFirst + 0.7, b); c = min(c, vec3(6.0)); } return c; }
void main() { vec3 c = take(vec2(0.0)) * 0.25; c += (take(vec2(1.0, 1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, -1.0))) * 0.125; c += (take(vec2(2.0, 0.0)) + take(vec2(-2.0, 0.0)) + take(vec2(0.0, 2.0)) + take(vec2(0.0, -2.0))) * 0.0625; colour = vec4(c, 1.0); }`;
const UP = `precision highp float; in vec2 vAt; uniform sampler2D uFrom, uBase; uniform vec2 uStep; uniform float uMix; out vec4 colour;
void main() { vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += textureLod(uFrom, vAt + vec2(x, y) * uStep, 0.0).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); colour = vec4(textureLod(uBase, vAt, 0.0).rgb + c / 16.0 * uMix, 1.0); }`;
const FINISH = `precision highp float; in vec2 vAt; uniform sampler2D uFrom, uGlow; uniform float uGlowMix, uExposure, uContrast; uniform vec3 uTone; out vec4 colour;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 c = textureLod(uFrom, vAt, 0.0).rgb + textureLod(uGlow, vAt, 0.0).rgb * uGlowMix;
  c = film(c * uExposure); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uContrast) * uTone;
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // hides steps in dark areas
  colour = vec4(c + (n - 0.5) / 255.0, 1.0);
}`;

function makeCity(canvas, computers, look) {
  const { people: finalPeople, firstDay } = computers, count = finalPeople.length;
  const plan = planCity(computers), { x: posX, z: posZ, w: sizeW, d: sizeD } = plan;
  const T = THREE, rgb = c => new T.Color(c);
  const linear = (c, k = 1) => { const q = rgb(c); return new T.Vector3(q.r * k, q.g * k, q.b * k); };

  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  const gl = renderer.getContext();

  // ---------- Tables on the graphics card ----------
  const table = new Float32Array(SIDE * SIDE * 4), marks = new Uint8Array(SIDE * SIDE * 4);
  table[(SIDE * SIDE - 1) * 4] = table[(SIDE * SIDE - 1) * 4 + 1] = 1;            // trees and cars
  const texture = (data, w, h, format, type, filter) => {
    const t = new T.DataTexture(data, w, h, format, type);
    t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true;
    return t;
  };
  const tableTexture = texture(table, SIDE, SIDE, T.RGBAFormat, T.FloatType, T.NearestFilter);
  const marksTexture = texture(marks, SIDE, SIDE, T.RGBAFormat, T.UnsignedByteType, T.NearestFilter);

  const SIZE = 260, CELLS = 1024, heightMap = new Uint8Array(CELLS * CELLS);
  const heightTexture = texture(heightMap, CELLS, CELLS, T.RedFormat, T.UnsignedByteType, T.LinearFilter);
  heightTexture.minFilter = T.LinearMipmapLinearFilter; heightTexture.generateMipmaps = true;

  // for every place along x and z: distance to the middle of the nearest road, its half width, and the block
  function roadTexture(roads, starts, size, whole) {
    const N = 4096, data = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const at = ((i + 0.5) / N - 0.5) * whole;
      let best = roads[0], b = 0;
      for (const r of roads) if (Math.abs(at - r.mid) - r.half < Math.abs(at - best.mid) - best.half) best = r;
      for (let k = 0; k < starts.length; k++) if (at >= starts[k] - 0.01) b = k;
      const smooth = b + Math.min(1, Math.max(0, (at - starts[b]) / size)) - 0.5;
      data.set([at - best.mid, best.half, (b + 1) / 255, (smooth + 1.5 - 0.5) / 255 + 0.5 / 255], i * 4);
    }
    return texture(data, N, 1, T.RGBAFormat, T.FloatType, T.NearestFilter);
  }
  const WIDE = plan.startX.at(-1) - plan.startX[0] + 12, DEEP = plan.startZ.at(-1) - plan.startZ[0] + 12;
  const blockData = new Uint8Array(64 * 64 * 4), uses = { park: 1, tower: 2, middle: 3, small: 4 };
  for (const b of plan.blocks) if (b.use) blockData.set([uses[b.use], 0, 0, 255], ((b.j + 1) * 64 + b.i + 1) * 4);
  const blockTexture = texture(blockData, 64, 64, T.RGBAFormat, T.UnsignedByteType, T.LinearFilter);
  blockTexture.minFilter = T.LinearMipmapLinearFilter; blockTexture.generateMipmaps = true;

  const L = look, sunAngle = L.sunFrom * Math.PI / 180, sunUp = L.sunHigh * Math.PI / 180;
  const sun = new T.Vector3(Math.cos(sunUp) * Math.sin(sunAngle), Math.sin(sunUp), Math.cos(sunUp) * Math.cos(sunAngle));
  const shared = {
    uEye: { value: new T.Vector3() }, uSun: { value: sun }, uSunColour: { value: linear(L.sun, L.sunPower) }, uSkyColour: { value: linear(L.ambient, L.ambientPower) },
    uSkyTop: { value: linear(L.skyTop, L.skyPower ?? 1) }, uHorizon: { value: linear(L.horizon, L.skyPower ?? 1) }, uHaze: { value: linear(L.haze) }, uStreet: { value: linear(L.street) },
    uAttack: { value: linear(L.attack) }, uKnown: { value: linear(L.known) }, uWindows: { value: L.windows }, uLamps: { value: L.lamps }, uHazeAt: { value: L.hazeAt }, uDay: { value: L.day },
    uSize: { value: SIZE }, uHeights: { value: heightTexture }, uShadow: { value: null }, uSunView: { value: new T.Matrix4() }, uView: { value: new T.Matrix4() }, uBack: { value: new T.Matrix4() },
    uTable: { value: tableTexture }, uMarks: { value: marksTexture }, uGrow: { value: 1 }, uHover: { value: -1 }, uStreetGlow: { value: L.lamps },
    uCalm: { value: 1 }, uTime: { value: 0 }, uBehind: { value: 0 }, uDepth: { value: null }, uScreen: { value: new T.Vector2() }, uLine: { value: 2 }, uLineGlow: { value: L.lineGlow },
  };
  const material = (vertexShader, fragmentShader, more = {}, uniforms = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, ...more });

  // ---------- Shapes ----------
  function shape(kind) {
    const pos = [], nor = [], face = [], quad = (a, b, c, d, n, k) => {
      for (const [p, u] of [[a, -0.5], [b, 0.5], [c, 0.5], [a, -0.5], [c, 0.5], [d, -0.5]]) { pos.push(...p); nor.push(...n); face.push(u, k); }
    };
    const h = 0.5;
    if (kind === SHAPE.box) {
      quad([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h], [1, 0, 0], 0); quad([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h], [-1, 0, 0], 0);
      quad([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h], [0, 0, 1], 1); quad([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], [0, 0, -1], 1);
      quad([-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h], [0, 1, 0], 2);
    } else if (kind === SHAPE.round) {
      const N = 72;
      for (let i = 0; i < N; i++) {
        const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, A = [Math.cos(a) * h, Math.sin(a) * h], B = [Math.cos(b) * h, Math.sin(b) * h];
        for (const [p, y, u] of [[B, 0, i + 1], [A, 0, i], [A, 1, i], [B, 0, i + 1], [A, 1, i], [B, 1, i + 1]]) { pos.push(p[0], y, p[1]); nor.push(p[0] * 2, 0, p[1] * 2); face.push(u / N - 0.5, 3); }
        pos.push(0, 1, 0, B[0], 1, B[1], A[0], 1, A[1]); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); face.push(0, 2, 0, 2, 0, 2);
      }
    } else if (kind === SHAPE.gable) {
      const s = Math.SQRT1_2;
      quad([h, 0, h], [h, 0, -h], [0, 1, -h], [0, 1, h], [s, s, 0], 0); quad([-h, 0, -h], [-h, 0, h], [0, 1, h], [0, 1, -h], [-s, s, 0], 0);
      for (const z of [h, -h]) { const q = z > 0 ? [[-h, 0, z], [h, 0, z], [0, 1, z]] : [[h, 0, z], [-h, 0, z], [0, 1, z]]; for (const p of q) { pos.push(...p); nor.push(0, 0, Math.sign(z)); face.push(p[0], 1); } }
    } else {
      const g = new T.IcosahedronGeometry(0.5, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], bump = 1 + 0.16 * Math.sin(v[0] * 19 + v[1] * 23) * Math.cos(v[2] * 17); pos.push(v[0] * bump, v[1] * bump + 0.5, v[2] * bump); const l = Math.hypot(...v); nor.push(v[0] / l, v[1] / l, v[2] / l); face.push(0, 1); }
    }
    const seen = new Map(), index = [], P = [], N = [], F = [];
    for (let i = 0; i < face.length / 2; i++) {
      const v = [...pos.slice(i * 3, i * 3 + 3), ...nor.slice(i * 3, i * 3 + 3), ...face.slice(i * 2, i * 2 + 2)], id = v.map(q => q.toFixed(4)).join();
      if (!seen.has(id)) { seen.set(id, seen.size); P.push(...v.slice(0, 3)); N.push(...v.slice(3, 6)); F.push(...v.slice(6)); }
      index.push(seen.get(id));
    }
    return [P, N, F, index];
  }
  const town = new T.Scene(), casters = new T.Scene(), deep = new T.Scene(), over = new T.Scene(), near = { value: 0 }, roofs = { value: 1 }, always = { value: 1 }, details = [];
  const part = (names, uNear) => material('precision highp float;\n' + names.map(d => `#define ${d}\n`).join('') + PART_VERTEX, names.map(d => `#define ${d}\n`).join('') + PART_FRAGMENT, {}, { uNear });
  const kinds = { tall: part([], always), small: part(['SMALL'], always), extra: part(['SMALL'], roofs), decor: part(['SMALL', 'DECOR'], near), park: part(['SMALL', 'DECOR'], always) };
  const shadowOnly = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PART_VERTEX, fragmentShader: 'precision highp float; void main() {}', uniforms: { ...shared, uView: shared.uSunView, uNear: always }, side: T.DoubleSide, colorWrite: false });
  const deepOnly = uNear => material(PART_VERTEX, 'precision highp float; void main() {}', { colorWrite: false }, { uNear }), depths = { tall: deepOnly(always), extra: deepOnly(roofs), decor: deepOnly(near) };
  const kindOf = (id, mat, flag) => mat === MAT.leaf ? (flag ? 'park' : 'decor') : mat === MAT.car ? 'decor' : plan.kind[id] !== 'small' ? 'tall' : mat === MAT.plain ? 'extra' : 'small';
  const SQUARE = 44, square = v => Math.max(-2, Math.min(2, Math.round(v / SQUARE)));
  plan.parts.forEach((list, form) => {
    const groups = new Map(), [p, n, f, index] = shape(form);
    for (let i = 0; i < list.length; i += 16) {
      const kind = kindOf(list[i + 8], list[i + 9], list[i + 15]), sx = kind === 'tall' ? 0 : square(list[i]), sz = kind === 'tall' ? 0 : square(list[i + 1]), key = [kind, sx, sz].join();
      if (!groups.has(key)) groups.set(key, { kind, sx, sz, rows: [] });
      for (let k = 0; k < 16; k++) groups.get(key).rows.push(list[i + k]);
    }
    const base = [['position', p, 3], ['normal', n, 3], ['face', f, 2]].map(([name, data, size]) => [name, new T.Float32BufferAttribute(data, size)]), indexed = new T.Uint16BufferAttribute(index, 1);
    for (const { kind, sx, sz, rows } of groups.values()) {
      const g = new T.InstancedBufferGeometry(), all = new T.InstancedInterleavedBuffer(new Float32Array(rows), 16);
      g.setIndex(indexed); for (const [name, a] of base) g.setAttribute(name, a);
      ['iA', 'iB', 'iC', 'iD'].forEach((name, i) => g.setAttribute(name, new T.InterleavedBufferAttribute(all, 4, i * 4)));
      g.instanceCount = rows.length / 16; g.boundingSphere = new T.Sphere(new T.Vector3(0, 6, 0), SQUARE * (Math.abs(sx) === 2 || Math.abs(sz) === 2 ? 1.25 : 0.85));
      const mesh = new T.Mesh(g, kinds[kind]), dark = new T.Mesh(g, shadowOnly);
      mesh.position.set(sx * SQUARE, 0, sz * SQUARE); mesh.frustumCulled = kind !== 'tall'; dark.frustumCulled = false;
      const flat = new T.Mesh(g, depths[kind] || depths.tall); flat.position.copy(mesh.position); flat.frustumCulled = mesh.frustumCulled;
      if (kind === 'extra' || kind === 'decor') details.push([mesh, kinds[kind].uniforms.uNear], [flat, kinds[kind].uniforms.uNear]);
      town.add(mesh); casters.add(dark); deep.add(flat);
    }
  });
  /* The parts of single buildings again, for the attacked ones and for the one under the mouse. */
  const forms = plan.parts.map(list => new Float32Array(list)), partsOf = new Map(); plan.parts = null;
  forms.forEach((list, form) => { for (let i = 0; i < list.length; i += 16) { const id = list[i + 8]; if (id >= count) continue; if (!partsOf.has(id)) partsOf.set(id, []); partsOf.get(id).push([form, i]); } });
  const alarm = material('precision highp float;\n#define HIT\n' + PART_VERTEX, '#define HIT\n' + PART_FRAGMENT, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { uNear: always });
  function copies(room, order) {
    const sets = [0, 1, 2].map(form => {
      const g = new T.InstancedBufferGeometry(), [p, n, f, index] = shape(form), all = new T.InstancedInterleavedBuffer(new Float32Array((form ? 0.15 : 1) * room * 16), 16); all.setUsage(T.DynamicDrawUsage);
      g.setIndex(index); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('face', new T.Float32BufferAttribute(f, 2));
      ['iA', 'iB', 'iC', 'iD'].forEach((name, i) => g.setAttribute(name, new T.InterleavedBufferAttribute(all, 4, i * 4))); g.instanceCount = 0; g.boundingSphere = new T.Sphere();
      const mesh = new T.Mesh(g, alarm); mesh.frustumCulled = false; mesh.renderOrder = order; over.add(mesh); return { g, all };
    });
    return ids => {
      const used = [0, 0, 0];
      for (const id of new Set(ids)) for (const [form, i] of partsOf.get(id) || []) if ((used[form] + 1) * 16 <= sets[form].all.array.length) sets[form].all.array.set(forms[form].subarray(i, i + 16), used[form]++ * 16);
      sets.forEach(({ g, all }, form) => { g.instanceCount = used[form]; all.needsUpdate = true; });
    };
  }
  const showAttacked = copies(9000, 1), showHovered = copies(80, 2);

  // ---------- Traffic ----------
  const cars = plan.traffic.length / 8, ways = new T.InstancedInterleavedBuffer(new Float32Array(plan.traffic), 8);
  const traffic = (geometry, vertex, fragment, more, order) => {
    geometry.setAttribute('iPath', new T.InterleavedBufferAttribute(ways, 4, 0)); geometry.setAttribute('iWay', new T.InterleavedBufferAttribute(ways, 4, 4)); geometry.instanceCount = cars; geometry.boundingSphere = new T.Sphere();
    const mesh = new T.Mesh(geometry, material(vertex, fragment, more, { uNear: near })); mesh.frustumCulled = false; mesh.renderOrder = order; over.add(mesh); return mesh;
  };
  function carShape() {
    const P = [], N = [], K = [];
    const block = (x0, x1, y0, y1, z0, z1, kind, inX = 0, front = 0, rear = 0) => {              // the upper side can be smaller, as on a cabin
      const lo = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], hi = [[x0 + inX, y1, z0 + rear], [x1 - inX, y1, z0 + rear], [x1 - inX, y1, z1 - front], [x0 + inX, y1, z1 - front]];
      for (const [a, b, c, d] of [[lo[1], lo[0], hi[0], hi[1]], [lo[3], lo[2], hi[2], hi[3]], [lo[2], lo[1], hi[1], hi[2]], [lo[0], lo[3], hi[3], hi[0]], [hi[3], hi[2], hi[1], hi[0]]]) {
        const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
        for (const v of [a, b, c, a, c, d]) { P.push(...v); N.push(...n.map(q => q / l)); K.push(kind); }
      }
    };
    block(-0.095, 0.095, 0.022, 0.068, -0.22, 0.22, 0); block(-0.092, 0.092, 0.068, 0.094, -0.215, 0.205, 0, 0.010, 0.030, 0.012); block(-0.082, 0.082, 0.094, 0.150, -0.150, 0.085, 1, 0.018, 0.070, 0.045);
    for (const x of [-0.088, 0.088]) for (const z of [-0.135, 0.140]) block(x - 0.014, x + 0.014, 0, 0.056, z - 0.030, z + 0.030, 2, 0, 0.012, 0.012);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('part', new T.Float32BufferAttribute(K, 1)); return g;
  }
  const glow = { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide };
  const carMesh = traffic(carShape(), CAR_VERTEX, CAR_FRAGMENT, { side: T.DoubleSide }, 0);
  const quads = [0, 1].flatMap(z => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(q => [...q, z])), lampGeometry = new T.InstancedBufferGeometry(); lampGeometry.setAttribute('position', new T.Float32BufferAttribute(quads, 3));
  traffic(lampGeometry, LAMP_VERTEX, LAMP_FRAGMENT, glow, 9);
  const flatGeometry = (points, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(points, size)); return g; };
  const G = 900, ground = new T.Mesh(flatGeometry([-G, 0, G, G, 0, G, G, 0, -G, -G, 0, G, G, 0, -G, -G, 0, -G], 3), material(GROUND_VERTEX, GROUND_FRAGMENT, {}, {
    uRoadX: { value: roadTexture(plan.roadsX, plan.startX, plan.BLOCK_W, WIDE) }, uRoadZ: { value: roadTexture(plan.roadsZ, plan.startZ, plan.BLOCK_D, DEEP) }, uBlocks: { value: blockTexture }, uPlan: { value: new T.Vector4(WIDE, DEEP) }, uWater: { value: linear(L.water) } }));
  ground.frustumCulled = false; town.add(ground); const floor_ = new T.Mesh(ground.geometry, material(GROUND_VERTEX, 'precision highp float; void main() {}', { colorWrite: false })); floor_.frustumCulled = false; deep.add(floor_);
  const full = flatGeometry([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3);
  const skyMesh = new T.Mesh(full, material(SKY_VERTEX, SKY_FRAGMENT, { depthWrite: false, depthFunc: T.LessEqualDepth })); skyMesh.frustumCulled = false; skyMesh.renderOrder = 5; town.add(skyMesh);

  // ---------- Lines and round marks ----------
  const MOST = 420, STEPS = 56, line = { from: new Float32Array(MOST * 4), to: new Float32Array(MOST * 4), how: new Float32Array(MOST * 4) }, spot = { at: new Float32Array(MOST * 16), kind: new Float32Array(MOST * 16) };
  const instanced = (points, arrays) => {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(points, 2));
    for (const [name, a] of arrays) { const q = new T.InstancedBufferAttribute(a, 4); q.setUsage(T.DynamicDrawUsage); g.setAttribute(name, q); }
    g.instanceCount = 0; g.boundingSphere = new T.Sphere(); return g;
  };
  const strip = []; for (let i = 0; i < STEPS; i++) { const a = i / STEPS, b = (i + 1) / STEPS; strip.push(a, -0.5, b, -0.5, b, 0.5, a, -0.5, b, 0.5, a, 0.5); }
  const lineGeometry = instanced(strip, [['iFrom', line.from], ['iTo', line.to], ['iHow', line.how]]);
  const spotGeometry = instanced([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], [['iSpot', spot.at], ['iKind', spot.kind]]);
  const lineMesh = new T.Mesh(lineGeometry, material(LINE_VERTEX, LINE_FRAGMENT, glow)), spotMesh = new T.Mesh(spotGeometry, material(SPOT_VERTEX, SPOT_FRAGMENT, glow));
  lineMesh.frustumCulled = spotMesh.frustumCulled = false; lineMesh.renderOrder = 10; spotMesh.renderOrder = 11; over.add(lineMesh, spotMesh);

  let routes = [], sources = [];
  const roof = c => table[c * 4 + 1], turned = () => { stale = true; touch(); };
  function mark(c, channel, amount) { marks[c * 4 + channel] = Math.round(Math.min(1, Math.max(0, amount)) * 255); marksTexture.needsUpdate = true; }
  function clearRoutes() {
    marks.fill(0); marksTexture.needsUpdate = true;
    routes = []; sources = []; lineGeometry.instanceCount = spotGeometry.instanceCount = 0; showAttacked([]);
  }
  function setRoutes(list) {
    clearRoutes();
    routes = list.slice(0, MOST - 4).map(r => ({ ...r, shown: -1 }));
    sources = [...new Set(routes.filter(r => r.src !== r.dst).map(r => r.src))].map(c => ({ c, isNew: routes.some(r => r.src === c && r.isNew) }));
    routes.forEach((r, i) => {
      const a = [posX[r.src], roof(r.src), posZ[r.src]], b = [posX[r.dst], roof(r.dst), posZ[r.dst]], long = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      line.from.set([...a, r.src === r.dst ? 0 : Math.min(long * 0.23, 26) + 1.5], i * 4); line.to.set([...b, long * 1.12], i * 4);
      line.how.set([0, r.isNew ? 1 : 0, r.worked ? 1 : 0, r.isNew ? 1 : 0.8], i * 4);
    });
    lineGeometry.instanceCount = routes.length; spotGeometry.instanceCount = routes.length * 3 + sources.length * 3; showAttacked([...routes.map(r => r.dst), ...sources.map(q => q.c)]);
    lineGeometry.attributes.iFrom.needsUpdate = lineGeometry.attributes.iTo.needsUpdate = true;
    setProgress(routes.map(() => 0), 0);
  }
  /* flown[i]: 0 = not started, 1 = landed, up to 1.6 while the ring opens and the building takes the colour */
  function setProgress(flown, size) {
    const n = routes.length;
    routes.forEach((r, i) => {
      const t = Math.min(1.6, Math.max(0, flown[i])); if (t === r.shown) return; r.shown = t;
      const along = Math.min(1, t), after = Math.max(0, t - 1) / 0.6, A = i * 4, self = r.src === r.dst;
      line.how[A] = self ? 0 : along;
      const p = k => line.from[A + k] + (line.to[A + k] - line.from[A + k]) * along, y = p(1) + Math.sin(Math.PI * along) * line.from[A + 3] * (1 - 0.15 * along);
      spot.at.set([p(0), y + 0.1, p(2), along < 1 ? 17 : 13], A); spot.kind.set([0, t > 0 ? 1 - 0.45 * after : 0, r.isNew ? 1 : 0, along < 1 ? 1 : 0.2], A);
      const B = (n + i) * 4, C = (n * 2 + i) * 4, reach = Math.max(sizeW[r.dst], sizeD[r.dst]), high = roof(r.dst), open = 1 - Math.pow(1 - after, 3);
      spot.at.set([posX[r.dst], 0.03, posZ[r.dst], reach * 1.9 + 1.1], B); spot.kind.set([1, after > 0 ? (r.isNew ? 1 : 0.4) * Math.min(1, after * 4) : 0, r.isNew ? 1 : 0, open], B);
      spot.at.set([posX[r.dst], high * 0.55, posZ[r.dst], Math.max(reach * 1.5, high * 0.62) + 0.8], C); spot.kind.set([2, r.isNew ? after : 0, 1, 0], C);
      mark(r.dst, r.isNew ? 0 : 1, after * 1.8);
    });
    sources.forEach((q, i) => {
      const A = (n * 3 + i) * 4, B = A + sources.length * 4, C = B + sources.length * 4, k = q.isNew ? 1 : 0;
      spot.at.set([posX[q.c], roof(q.c) + 0.25, posZ[q.c], 30], A); spot.kind.set([0, size, k, 1], A);
      spot.at.set([posX[q.c], 0.035, posZ[q.c], 4.2], B); spot.kind.set([1, size, k, 1], B);
      spot.at.set([posX[q.c], roof(q.c) * 0.6, posZ[q.c], 3.2], C); spot.kind.set([2, size, k, 0], C);
      mark(q.c, 2, q.isNew ? size : 0);
    });
    lineGeometry.attributes.iHow.needsUpdate = spotGeometry.attributes.iSpot.needsUpdate = spotGeometry.attributes.iKind.needsUpdate = true;
    touch();
  }

  // ---------- Camera ----------
  const HOME = { az: -52, el: 23, r: 222, x: 2, y: 4, z: 0 }, LOW = { az: -78, el: 7, r: 165, x: 6, y: 10, z: 2 };
  const camera = new T.PerspectiveCamera(30, 2, 1, 1400), now = { ...HOME, ...(L.camera || {}) }, goal = { ...now };
  let width = 2, tall = 1, ratio = 1, spin = { az: 0, el: 0 }, tween = null, dragging = false, seen = 0;
  function aim(shift = 0) {
    const az = now.az * Math.PI / 180, el = now.el * Math.PI / 180, upright = width < tall, r = now.r * Math.max(1, Math.min(2.2, 1.75 / (width / tall)));
    camera.position.set(now.x + r * Math.cos(el) * Math.sin(az), now.y + r * Math.sin(el), now.z + r * Math.cos(el) * Math.cos(az));
    camera.lookAt(now.x, now.y, now.z); camera.aspect = width / tall;
    const [dx, dy] = SHIFTS[shift];
    camera.setViewOffset(width, tall, (upright ? 0 : -0.13 * width) + dx / ratio, (upright ? tall * 0.05 : -0.02 * tall) + dy / ratio, width, tall);
    camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    shared.uEye.value.copy(camera.position); shared.uView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); shared.uBack.value.copy(shared.uView.value).invert();
    seen++;
  }

  // ---------- Shadows and the height map: only when the day changes ----------
  const shadowTarget = new T.WebGLRenderTarget(3072, 3072, { depthBuffer: true, colorSpace: T.NoColorSpace });
  shadowTarget.depthTexture = new T.DepthTexture(3072, 3072, T.UnsignedIntType); shadowTarget.depthTexture.compareFunction = T.LessEqualCompare; shadowTarget.depthTexture.minFilter = shadowTarget.depthTexture.magFilter = T.LinearFilter;
  shared.uShadow.value = null;
  const sunCamera = new T.OrthographicCamera(-118, 118, 118, -118, 1, 500);
  sunCamera.position.copy(sun).multiplyScalar(250); sunCamera.lookAt(0, 0, 0); sunCamera.updateMatrixWorld(); sunCamera.updateProjectionMatrix();
  shared.uSunView.value.multiplyMatrices(sunCamera.projectionMatrix, sunCamera.matrixWorldInverse);
  function drawShadows() {
    shared.uShadow.value = null;
    renderer.setRenderTarget(shadowTarget); renderer.clear(true, true, false); renderer.render(casters, sunCamera);
    shared.uShadow.value = shadowTarget.depthTexture;
  }
  function drawHeightMap() {
    heightMap.fill(0);
    const k = CELLS / SIZE, h = CELLS / 2;
    for (let c = 0; c < count; c++) {
      const y = table[c * 4 + 1]; if (y < 0.01) continue;
      const v = Math.min(255, Math.round(Math.sqrt(y / 50) * 255)), sw = sizeW[c] * (plan.kind[c] === 'tower' ? 0.36 : 0.44), sd = sizeD[c] * (plan.kind[c] === 'tower' ? 0.38 : 0.44);
      const x0 = Math.round((posX[c] - sw) * k + h), x1 = Math.max(x0 + 1, Math.round((posX[c] + sw) * k + h)), z0 = Math.round((posZ[c] - sd) * k + h), z1 = Math.max(z0 + 1, Math.round((posZ[c] + sd) * k + h));
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) if (heightMap[z * CELLS + x] < v) heightMap[z * CELLS + x] = v;
    }
    heightTexture.needsUpdate = true;
  }

  // ---------- Drawing ----------
  const flatScene = new T.Scene(), flatCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), flatMesh = new T.Mesh(full); flatMesh.frustumCulled = false; flatScene.add(flatMesh);
  const own = (fragment, uniforms) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: FLAT_VERTEX, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false });
  const down = own(DOWN, { uFrom: { value: null }, uStep: { value: new T.Vector2() }, uFirst: { value: 0 } });
  const up = own(UP, { uFrom: { value: null }, uBase: { value: null }, uStep: { value: new T.Vector2() }, uMix: { value: 0.8 } });
  const finish = own(FINISH, { uFrom: { value: null }, uGlow: { value: null }, uGlowMix: { value: L.glow }, uExposure: { value: L.exposure }, uContrast: { value: L.colour ?? 1 }, uTone: { value: new T.Vector3(1, 1, 1) } });
  // from the sharpest picture to the lightest: [share of the screen's own sharpness, at most this, edge smoothing]
  const LEVELS = [[1, 2, 4], [1, 1.25, 4], [1, 1, 4], [1, 1, 0], [0.8, 0.8, 0], [0.6, 0.6, 0]];
  let level = 0, slow = 0, counted = 0, fixed = false, bad = 0, checked = 0;
  const sizeOf = n => { const [share, most, samples] = LEVELS[n], sharp = window.devicePixelRatio || 1; return [share < 1 ? Math.min(share, sharp) : Math.min(sharp, most), samples]; };
  function lighter(steps) {                             // steps that change nothing on this screen are skipped
    const old = level;
    while (steps-- && level < LEVELS.length - 1) { const was = String(sizeOf(level)); do level++; while (level < LEVELS.length - 1 && String(sizeOf(level)) === was); }
    if (level !== old) makeTargets();
    return level !== old;
  }
  let main = null, sum = null, moving = null, joined = null, depth = null, small = [], back = [], mixed = 0, stale = true;
  const SHIFTS = [[0, 0], [0.31, -0.19], [-0.27, 0.36], [0.14, 0.42], [-0.42, -0.11], [0.43, 0.21], [-0.13, -0.40], [0.22, -0.44]];
  const target = (w, h, samples = 0, depth = false) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples, depthBuffer: depth, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
  function makeTargets() {
    let samples; [ratio, samples] = sizeOf(level); counted = -12; slow = 0;
    for (const t of [main, sum, moving, joined, depth, ...small, ...back]) t?.dispose();
    const w = Math.max(2, Math.round(width * ratio)), h = Math.max(2, Math.round(tall * ratio));
    renderer.setSize(w, h, false); shared.uScreen.value.set(w, h); shared.uLine.value = (L.line || 1.7) * ratio;
    main = target(w, h, samples, true); sum = target(w, h); moving = target(w, h, samples, true); joined = target(w, h); mixed = 0; stale = true;
    depth = new T.WebGLRenderTarget(w, h, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); depth.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); depth.depthTexture.minFilter = depth.depthTexture.magFilter = T.NearestFilter;
    small = []; back = [];
    for (let i = 1; i <= 5; i++) { const a = Math.max(2, w >> i), b = Math.max(2, h >> i); small.push(target(a, b)); if (i < 5) back.push(target(a, b)); }
  }
  const pass = (m, to) => { flatMesh.material = m; renderer.setRenderTarget(to); renderer.render(flatScene, flatCamera); };
  const addTo = own('precision highp float; in vec2 vAt; uniform sampler2D uFrom; uniform float uPart; out vec4 colour; void main() { colour = vec4(textureLod(uFrom, vAt, 0.0).rgb, uPart); }', { uFrom: { value: null }, uPart: { value: 1 } });
  addTo.transparent = true; addTo.blending = T.CustomBlending; addTo.blendSrc = T.SrcAlphaFactor; addTo.blendDst = T.OneMinusSrcAlphaFactor;
  const join = own('precision highp float; in vec2 vAt; uniform sampler2D uFrom, uTop; out vec4 colour; void main() { vec4 t = textureLod(uTop, vAt, 0.0); colour = vec4(textureLod(uFrom, vAt, 0.0).rgb * (1.0 - t.a) + t.rgb, 1.0); }', { uFrom: { value: null }, uTop: { value: null } });
  const black = new T.Color(0);
  function see(shift) {
    aim(shift); near.value = Math.min(1, Math.max(0, (150 - now.r) / 30)); shared.uCalm.value = Math.min(1, Math.max(0, (now.r - 95) / 95)); roofs.value = Math.min(1, Math.max(0, (175 - now.r) / 25));
    for (const [m, how] of details) m.visible = how.value > 0; carMesh.visible = near.value > 0;
  }
  /* While the camera moves: everything in one go. */
  function draw() {
    see(0); shared.uBehind.value = 0; mixed = 0;
    renderer.setRenderTarget(main); renderer.setClearColor(black, 1); renderer.clear(true, true, false); renderer.render(town, camera); renderer.render(over, camera);
    develop(main);
  }
  /* While it stands still: the city stays as it is and gets sharper eight times, by mixing slightly shifted pictures.
     Only cars, lines and lights are drawn again, over the finished picture. */
  function drawStill() {
    if (mixed < SHIFTS.length) {
      if (!mixed) { see(0); renderer.setRenderTarget(depth); renderer.setClearColor(black, 1); renderer.clear(true, true, false); renderer.render(deep, camera); shared.uDepth.value = depth.depthTexture; }
      see(mixed); renderer.setRenderTarget(main); renderer.setClearColor(black, 1); renderer.clear(true, true, false); renderer.render(town, camera);
      addTo.uniforms.uFrom.value = main.texture; addTo.uniforms.uPart.value = 1 / (mixed + 1); pass(addTo, sum); mixed++; see(0);
    }
    shared.uBehind.value = 1; renderer.setRenderTarget(moving); renderer.setClearColor(black, 0); renderer.clear(true, true, false); renderer.render(over, camera); shared.uBehind.value = 0;
    join.uniforms.uFrom.value = sum.texture; join.uniforms.uTop.value = moving.texture; pass(join, joined); develop(joined);
  }
  /* Glow and the look of film. */
  function develop(scene) {
    let from = scene;
    small.forEach((t, i) => { down.uniforms.uFrom.value = from.texture; down.uniforms.uStep.value.set(1 / from.width, 1 / from.height); down.uniforms.uFirst.value = i === 0 ? L.glowFrom : 0; pass(down, t); from = t; });
    for (let i = back.length - 1; i >= 0; i--) { up.uniforms.uFrom.value = from.texture; up.uniforms.uBase.value = small[i].texture; up.uniforms.uStep.value.set(1 / from.width, 1 / from.height); pass(up, back[i]); from = back[i]; }
    finish.uniforms.uGlowMix.value = L.glow * (0.62 + 0.38 * Math.min(1, Math.max(0, (now.r - 70) / 120))); finish.uniforms.uFrom.value = scene.texture; finish.uniforms.uGlow.value = from.texture; pass(finish, null);
  }

  // ---------- The loop ----------
  function watchSpeed(dt) {                             // too slow for a while: draw a slightly smaller picture
    if (++counted <= 0) return;
    slow += dt;
    if (counted < 28) return;
    const average = slow / counted; counted = 0; slow = 0;
    bad = average > 19.5 ? bad + 1 : 0;                 // one slow moment is no reason, two in a row are
    if (bad === 2 || average > 60) { bad = 0; lighter(1); checked = performance.now(); }
  }
  const pixel = new Uint8Array(4), timed = f => { const t = performance.now(); f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - t; };
  const speed = () => { timed(draw); return Math.min(timed(draw), timed(draw), timed(draw)); };
  /* Now and then, when nothing moves: is there time for a sharper picture? */
  function trySharper() {
    if (fixed || !level || performance.now() - checked < 15000) return;
    checked = performance.now(); const old = level;
    do level--; while (level > 0 && String(sizeOf(level)) === String(sizeOf(old)));
    makeTargets(); if (speed() > 17) { level = old; makeTargets(); }
  }
  let running = false, visible = true, growth = null, went = false, last = 0, today = 12, still = 0;
  const listeners = [], drawn = [], rested = [], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function touch() { stale ||= calm.matches; wake(); }
  function wake() { if (!running && visible) { running = true; last = 0; requestAnimationFrame(frame); } }
  function frame(time) {
    if (!visible) { running = false; return; }
    const first = !last, dt = first ? 16 : Math.min(50, time - last); last = time;
    if (!went) counted = Math.min(counted, 0); else if (!fixed) watchSpeed(dt);
    if (!calm.matches) shared.uTime.value += dt / 1000;
    if (tween?.path) {                                  // one long, soft curve through all points
      if (!held_) tween.gone += dt;
      const t = Math.min(1, tween.gone / tween.ms), e = (1 - Math.cos(Math.PI * t)) / 2, p = tween.path, u = e * (p.length - 1), i = Math.min(p.length - 2, Math.floor(u)), f = u - i;
      for (const k in now) {
        const a = p[Math.max(0, i - 1)][k], b = p[i][k], c = p[i + 1][k], d = p[Math.min(p.length - 1, i + 2)][k];
        goal[k] = now[k] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
      }
      stale = true; if (t === 1) tween = null;
    } else if (tween) {
      tween.start ??= time; const t = Math.min(1, (time - tween.start) / tween.ms), e = ease(t);
      for (const k in tween.to) goal[k] = now[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * e;
      stale = true; if (t === 1) tween = null;
    }
    if (drifting && !held_ && !tween) turnBy(drifting * dt / 1000, 0);
    if (!dragging && Math.abs(spin.az) + Math.abs(spin.el) > 0.001) { turnBy(spin.az * dt, spin.el * dt); const k = Math.exp(-dt / 260); spin.az *= k; spin.el *= k; }
    let gap = 0; const k = 1 - Math.exp(-dt / 70);                                    // the camera glides after the hand
    for (const key in now) { const d = goal[key] - now[key]; if (Math.abs(d) > 0.0005) { now[key] += Math.abs(d) < 0.004 ? d : d * k; gap += Math.abs(d); } }
    if (gap) stale = true;
    if (growth) {
      growth.start ??= time; const t = Math.min(1, (time - growth.start) / 900); shared.uGrow.value = ease(t); stale = true;
      if (level === 0 && t < 1) drawShadows();
      if (t === 1) { growth = null; settle(); }
    }
    for (const f of listeners) f(time, dt);
    if (stale) { stale = false; went = true; still = 0; draw(); for (const f of drawn) f(); }
    else {
      went = false; drawStill();
      if (++still === 1) for (const f of rested) f();                                   // it has just come to rest
      if (still === 90) trySharper();
      if (calm.matches && still > 10) { running = false; return; }                      // no moving cars for people who do not want motion
    }
    requestAnimationFrame(frame);
  }

  function settle() { for (let c = 0; c < count; c++) table[c * 4] = table[c * 4 + 1]; tableTexture.needsUpdate = true; shared.uGrow.value = 1; drawShadows(); }
  function setDay(day, people, animate) {
    today = day;
    const k = shared.uGrow.value;
    for (let c = 0; c < count; c++) { const i = c * 4; table[i] += (table[i + 1] - table[i]) * k; table[i + 1] = firstDay[c] <= day ? plan.height(people[c]) : 0; }
    tableTexture.needsUpdate = true; shared.uGrow.value = 0; drawHeightMap();
    if (animate && !calm.matches) growth = {}; else settle();
    turned();
  }

  // ---------- Pointer ----------
  const turnBy = (az, el) => { goal.az += az; goal.el = Math.min(80, Math.max(5, goal.el + el)); touch(); };
  const zoomBy = f => { tween = null; goal.r = Math.min(330, Math.max(26, goal.r * f)); touch(); };
  let drifting = 0, held_ = false, held = null, travelled = 0; const pointers = new Map(), clicked = [];
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); tween = null; spin = { az: 0, el: 0 }; travelled = 0; held = { x: e.clientX, y: e.clientY, t: e.timeStamp, move: e.button === 2 || e.shiftKey }; dragging = true; canvas.classList.add('held'); });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const before = [...pointers.values()]; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const after = [...pointers.values()], g = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); zoomBy(g(before) / Math.max(1, g(after))); return; }
    const dx = e.clientX - held.x, dy = e.clientY - held.y, dt = Math.max(1, e.timeStamp - held.t);
    travelled += Math.abs(dx) + Math.abs(dy);
    if (held.move) {                                    // right button or shift: slide the view instead of turning it
      const k = now.r / tall * 0.62, a = now.az * Math.PI / 180, far = dy / Math.max(0.35, Math.sin(now.el * Math.PI / 180));
      goal.x = Math.min(95, Math.max(-95, goal.x - (dx * Math.cos(a) + far * Math.sin(a)) * k)); goal.z = Math.min(100, Math.max(-100, goal.z + (dx * Math.sin(a) - far * Math.cos(a)) * k));
      held = { ...held, x: e.clientX, y: e.clientY, t: e.timeStamp }; touch(); return;
    }
    turnBy(-dx * 0.14, dy * 0.09); spin = { az: spin.az * 0.4 - dx * 0.14 / dt * 0.6, el: spin.el * 0.4 + dy * 0.09 / dt * 0.6 }; held = { ...held, x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  const release = e => { pointers.delete(e.pointerId); if (pointers.size) return; if (!held || e.timeStamp - held.t > 70 || calm.matches) spin = { az: 0, el: 0 }; dragging = false; canvas.classList.remove('held'); touch();
    if (e.type === 'pointerup' && travelled < 5 && !held.move) { const b = canvas.getBoundingClientRect(); for (const f of clicked) f(pick(e.clientX - b.left, e.clientY - b.top)); } };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  function fly(to, ms) { spin = { az: 0, el: 0 }; if (calm.matches) { Object.assign(now, to); Object.assign(goal, to); turned(); return; } tween = { from: { ...now }, to, ms }; touch(); }

  const ray = new T.Vector3();
  function pick(px, py) {
    ray.set(px / width * 2 - 1, 1 - py / tall * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    const o = camera.position, ix = 1 / ray.x, iy = 1 / ray.y, iz = 1 / ray.z; let best = -1, nearest = Infinity;
    for (let c = 0; c < count; c++) {
      const h = table[c * 4 + 1]; if (h < 0.01) continue;
      const hw = sizeW[c] * (plan.kind[c] === 'tower' ? 0.38 : 0.5), hd = sizeD[c] * (plan.kind[c] === 'tower' ? 0.42 : 0.5);
      const ax = (posX[c] - hw - o.x) * ix, bx = (posX[c] + hw - o.x) * ix, az = (posZ[c] - hd - o.z) * iz, bz = (posZ[c] + hd - o.z) * iz, ay = -o.y * iy, by = (h - o.y) * iy;
      const enter = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)), leave = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
      if (enter <= leave && leave > 0 && enter < nearest) { nearest = enter; best = c; }
    }
    return best;
  }

  const point = new T.Vector3();
  return {
    setDay, setRoutes, setProgress, clearRoutes, pick, touch, wake, plan, view: now, fly, get size() { return [width, tall]; },
    hover(c) { if (shared.uHover.value !== c) { shared.uHover.value = c; showHovered(c < 0 ? [] : [c]); touch(); } },
    resize() { const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return; width = b.width; tall = b.height; makeTargets(); turned(); },
    start(day, people, quality) {
      const b = canvas.getBoundingClientRect(); width = b.width || 1440; tall = b.height || 746;
      level = quality === 'low' ? 5 : 0; fixed = Boolean(quality); makeTargets();
      setDay(day, people, false); draw();
      if (quality) return;
      for (let began = performance.now(), i = 0; i < 12 && performance.now() - began < 150; i++) timed(draw);     // graphics cards need a moment to wake up
      let each = speed();
      while (each > 19 && lighter(each > 100 ? 9 : 1)) each = speed();
      this.slow = each > 45;                            // even the lightest picture is slow: no graphics chip at work
    },
    slow: false,
    height: c => roof(c), drift(degrees) { drifting = calm.matches ? 0 : degrees; wake(); }, hold(on) { held_ = on; },
    travel(points, ms, jump) {                          // null = from where the camera is now; jump = start at the first point
      const path = points.map(p => ({ ...now, ...p }));
      for (let i = 1; i < path.length; i++) path[i].az += Math.round((path[i - 1].az - path[i].az) / 360) * 360;
      spin = { az: 0, el: 0 }; drifting = 0; if (calm.matches) { Object.assign(now, path.at(-1)); Object.assign(goal, now); turned(); return; }
      if (jump) { Object.assign(now, path[0]); Object.assign(goal, now); }
      tween = { path, ms, gone: 0 }; turned();
    },
    opening() { if (calm.matches) return; Object.assign(now, LOW); Object.assign(goal, LOW); fly(HOME, 5200); },
    home: () => { let az = HOME.az; az += Math.round((now.az - az) / 360) * 360; fly({ ...HOME, az }, 1200); },
    visit(c) {                                          // fly to one building and look at it from the side
      const h = roof(c), big = plan.kind[c] === 'tower';
      fly({ x: posX[c], z: posZ[c], y: h * (big ? 0.5 : 0.6), r: big ? 26 + h * 1.5 : plan.kind[c] === 'middle' ? 30 : 21, el: big ? 15 : 24, az: now.az + 14 }, 1700);
    },
    turnTo(c) { if (Math.hypot(posX[c], posZ[c]) < 30) return; let az = Math.atan2(posX[c], posZ[c]) * 180 / Math.PI + 18; az += Math.round((now.az - az) / 360) * 360; fly({ ...HOME, az }, 1300); },
    project(c, plus = 0) { const front = (posX[c] - camera.position.x) * -Math.sin(now.az * Math.PI / 180) + (posZ[c] - camera.position.z) * -Math.cos(now.az * Math.PI / 180);
      point.set(posX[c], roof(c) + plus, posZ[c]).applyMatrix4(shared.uView.value); return front > 1 ? [(point.x + 1) / 2 * width, (1 - point.y) / 2 * tall] : [-999, -999]; },
    sees(c) { const [px, py] = this.project(c, -0.12); return px >= 0 && py >= 0 && px <= width && py <= tall && pick(px, py) === c; },
    tallest: () => plan.order.reduce((a, b) => roof(b) > roof(a) ? b : a), exists: c => firstDay[c] <= today,
    onFrame: f => listeners.push(f), onDrawn: f => drawn.push(f), onRest: f => rested.push(f), onClick: f => clicked.push(f),
    setVisible(on) { visible = on; if (on) turned(); }, get turning() { return dragging; }, get moving() { return Boolean(tween || growth || dragging); }, get level() { return level; },
  };
}
