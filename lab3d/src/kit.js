/* The building kit: simple shapes that are collected into a few large meshes, and the light of all lamps.
   1 unit is about 8 cm of the real table. x runs from the airport (0) to the refinery (112), z from the north side (0)
   to the south side (36), y is up. */
import * as THREE from 'three';

export const T = THREE;
const tint = new THREE.Color(), shine = new THREE.Color();
export const rand = (seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(7);
export const between = (a, b) => a + (b - a) * rand();

// ---------- Shapes of size 1 ----------
const quad = new THREE.PlaneGeometry(1, 1), cube = new THREE.BoxGeometry(1, 1, 1);
const rounds = {}, round = (n, top = 1, open = false) => rounds[`${n}|${top}|${open}`] ||= new THREE.CylinderGeometry(0.5 * top, 0.5, 1, n, 1, open);
const ball = new THREE.SphereGeometry(0.5, 28, 18), dome = new THREE.SphereGeometry(0.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const gable = new THREE.BufferGeometry();        // a roof: 1 wide in x, 1 deep in z, ridge along z
{
  const p = [[-.5, 0, .5], [.5, 0, .5], [0, 1, .5], [-.5, 0, -.5], [.5, 0, -.5], [0, 1, -.5]], f = [[0, 1, 2], [4, 3, 5], [1, 4, 5], [1, 5, 2], [3, 0, 2], [3, 2, 5]], out = [];
  for (const t of f) for (const i of t) out.push(...p[i]);
  gable.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); gable.computeVertexNormals();
}

// ---------- Collecting ----------
class Pile {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.i = []; }
  add(shape, matrix, colour, glow) {
    const P = shape.attributes.position, N = shape.attributes.normal, base = this.p.length / 3, m = matrix.elements;
    normalMatrix.getNormalMatrix(matrix); const k = normalMatrix.elements;
    tint.set(colour); if (glow) shine.set(glow[0]).multiplyScalar(glow[1]); else shine.setRGB(0, 0, 0);
    for (let j = 0; j < P.count; j++) {
      const x = P.getX(j), y = P.getY(j), z = P.getZ(j), a = N.getX(j), b = N.getY(j), c = N.getZ(j);
      this.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      let u = k[0] * a + k[3] * b + k[6] * c, v = k[1] * a + k[4] * b + k[7] * c, w = k[2] * a + k[5] * b + k[8] * c; const l = Math.hypot(u, v, w) || 1;
      this.n.push(u / l, v / l, w / l); this.c.push(tint.r, tint.g, tint.b); this.g.push(shine.r, shine.g, shine.b);
    }
    if (shape.index) for (let j = 0; j < shape.index.count; j++) this.i.push(base + shape.index.getX(j)); else for (let j = 0; j < P.count; j++) this.i.push(base + j);
  }
  /* One mesh for every 16 units of the table, so that close by only a part has to be drawn. They share their points. */
  meshes(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 3)); 
    const parts = new Map(), { p, i } = this, box = new THREE.Box3(), v = new THREE.Vector3();
    for (let t = 0; t < i.length; t += 3) { const k = Math.floor((p[i[t] * 3] + p[i[t + 1] * 3] + p[i[t + 2] * 3]) / 48); let part = parts.get(k); if (!part) parts.set(k, part = []); part.push(i[t], i[t + 1], i[t + 2]); }
    return [...parts.values()].map(index => {
      const q = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a); q.setIndex(index);
      box.makeEmpty(); for (const j of index) box.expandByPoint(v.fromArray(p, j * 3)); q.boundingBox = box.clone(); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(q, material); mesh.castShadow = mesh.receiveShadow = true; return mesh;
    });
  }
}
const normalMatrix = new THREE.Matrix3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function makeKit() {
  const piles = {}, lamps = [], solids = [], frames = [new THREE.Matrix4()];
  const pile = name => piles[name] ||= new Pile();
  let kind = 'matte';
  const place = (shape, x, y, z, w, h, d, colour, o = {}) => {
    Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    M.compose(A.set(x, y, z), Q, S.set(w, h, d)).premultiply(frames.at(-1));
    pile(o.as || kind).add(shape, M, colour, o.glow);
  };
  const kit = {
    lamps, solids, piles,
    as(name, f) { const old = kind; kind = name; f(); kind = old; },
    /* everything drawn in f is moved to (x, y, z) and turned by ry */
    at(x, y, z, ry, f, size = 1) { frames.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(size, size, size)).premultiply(frames.at(-1))); f(); frames.pop(); },
    frame: () => frames.at(-1),
    /* a box standing on y */
    box(x, y, z, w, h, d, colour, o = {}) {
      place(cube, x, y + h / 2, z, w, h, d, colour, o);
      if (o.solid !== false && Math.min(w, d) > 0.7 && h > 0.5) { const v = new THREE.Vector3(x, y, z).applyMatrix4(frames.at(-1)), turned = Math.abs(Math.sin((o.ry || 0) + Math.atan2(frames.at(-1).elements[8], frames.at(-1).elements[0]))) > 0.7; solids.push([v.x, v.y, v.z, turned ? d : w, h, turned ? w : d]); }
    },
    tube(x, y, z, r, h, colour, o = {}) { place(round(o.n || 20, o.top ?? 1, o.open), x, y + h / 2, z, r * 2, h, r * 2, colour, o); if (r > 0.7 && h > 0.6 && o.solid !== false) { const v = new THREE.Vector3(x, y, z).applyMatrix4(frames.at(-1)); solids.push([v.x, v.y, v.z, r * 1.6, h, r * 1.6]); } },
    ball(x, y, z, r, colour, o = {}) { place(ball, x, y, z, r * 2, r * 2 * (o.flat || 1), r * 2, colour, o); },
    dome(x, y, z, r, h, colour, o = {}) { place(dome, x, y, z, r * 2, h * 2, r * 2, colour, o); },
    gable(x, y, z, w, h, d, colour, o = {}) { place(gable, x, y, z, w, h, d, colour, o); },
    /* a flat pane that looks towards ry (0 = south, PI = north, PI/2 = east) */
    pane(x, y, z, w, h, ry, colour, o = {}) { place(quad, x, y, z, w, h, 1, colour, { ...o, ry }); },
    /* a flat pane on the ground */
    sheet(x, y, z, w, d, colour, o = {}) { place(quad, x, y, z, w, d, 1, colour, { ...o, rx: -Math.PI / 2 }); },
    /* a round bar from a to b */
    bar(a, b, r, colour, o = {}) {
      const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length();
      M.compose(A.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, v.normalize()), S.set(r * 2, l, r * 2)).premultiply(frames.at(-1));
      pile(o.as || kind).add(round(o.n || 5), M, colour, o.glow);
    },
    /* light of a lamp: colour, strength and how far it reaches */
    lamp(x, y, z, colour, power, reach) { const v = new THREE.Vector3(x, y, z).applyMatrix4(frames.at(-1)); lamps.push([v.x, v.y, v.z, new THREE.Color(colour), power, reach]); },
    raw(shape, matrix, colour, o = {}) { M.copy(matrix).premultiply(frames.at(-1)); pile(o.as || kind).add(shape, M, colour, o.glow); },

    /* rows of windows on one side of a box. side: 's', 'n', 'e', 'w'. lit: share of windows with light */
    windows(x, y, z, w, h, side, columns, rows, o = {}) {
      const ry = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[side], cw = w / columns, rh = h / rows, ww = cw * (o.fw ?? 0.6), wh = rh * (o.fh ?? 0.58), c = Math.cos(ry), s = Math.sin(ry), out = 0.03;
      for (let r = 0; r < rows; r++) for (let i = 0; i < columns; i++) {
        const a = -w / 2 + cw * (i + 0.5), on = rand() < (o.lit ?? 0.85), px = x + a * c + out * s, pz = z - a * s + out * c, py = y + rh * (r + 0.5);
        if (o.frame) kit.pane(px, py, pz, ww + 0.1, wh + 0.1, ry, o.frame);
        const bright = (o.power ?? 1.6) * between(0.36, 0.72); kit.pane(px + 0.02 * s, py, pz + 0.02 * c, ww, wh, ry, on ? '#d8cdb8' : '#27303c', { glow: on ? [o.light || '#ffd9a0', bright] : null, as: on ? 'satin' : 'glass' });
        if (on && ww > 0.16 && rand() < 0.45) { const f = between(0.2, 0.6); kit.pane(px + 0.03 * s, py + wh * (0.5 - f / 2), pz + 0.03 * c, ww, wh * f, ry, '#cfc3ae', { glow: [o.light || '#ffd9a0', bright * between(0.35, 0.6)] }); }
        if (ww > 0.34) { kit.pane(px + 0.035 * s, py, pz + 0.035 * c, 0.025, wh, ry, o.frame || '#6b6f75'); }
      }
      if (o.lamp !== false) for (let i = 0; i < Math.max(1, Math.round(w / 3)); i++) { const a = -w / 2 + w * (i + 0.5) / Math.max(1, Math.round(w / 3)); kit.lamp(x + a * c + 0.9 * s, y + h * 0.45, z - a * s + 0.9 * c, o.light || '#ffd9a0', (o.spill ?? 0.35) * (o.power ?? 1.6), 3 + h * 0.4); }
    },
    /* crossed steel frame, like a pylon leg */
    lattice(x, y, z, w, h, d, colour, o = {}) {
      const n = o.steps || Math.max(1, Math.round(h / Math.max(w, d))), r = o.r || 0.05, X = [x - w / 2, x + w / 2], Z = [z - d / 2, z + d / 2], s = o.top ?? 1;
      const at = (i, k, t) => [x + (X[i] - x) * (1 - t + t * s), y + h * t, z + (Z[k] - z) * (1 - t + t * s)];
      for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) kit.bar(at(i, k, 0), at(i, k, 1), r * 1.25, colour);
      for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n;
        for (const [p, q] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) { kit.bar(at(...p, a), at(...q, b), r, colour, { n: 4 }); kit.bar(at(...q, a), at(...p, b), r, colour, { n: 4 }); kit.bar(at(...p, b), at(...q, b), r, colour, { n: 4 }); } }
    },
    /* a fence along points [x, z]. style: 'steel' (tall pickets), 'white' (rails), 'black' (small railing) */
    fence(points, style = 'steel', o = {}) {
      const y = o.y || 0;
      for (let p = 1; p < points.length; p++) {
        const [ax, az] = points[p - 1], [bx, bz] = points[p], l = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
        const each = (gap, f) => { const n = Math.max(1, Math.round(l / gap)); for (let i = 0; i <= n; i++) f(ax + (bx - ax) * i / n, az + (bz - az) * i / n, i, n); };
        if (style === 'steel') {
          for (const v of [0.35, 1.15]) kit.box(mx, y + v, mz, l, 0.07, 0.06, '#c9ccd0', { ry, solid: false });
          each(0.27, (x, z) => kit.box(x, y, z, 0.085, 1.5, 0.05, '#dcdfe2', { ry, solid: false })); each(2.4, (x, z) => kit.box(x, y, z, 0.14, 1.55, 0.14, '#b7bbc0', { solid: false }));
        } else if (style === 'white') {
          kit.box(mx, y, mz, l, 0.28, 0.16, o.base || '#b98a78', { ry, solid: false }); for (const v of [0.5, 0.72]) kit.box(mx, y + v, mz, l, 0.05, 0.05, '#f4f4f2', { ry, solid: false }); each(1.15, (x, z) => kit.box(x, y, z, 0.15, 0.9, 0.15, '#f4f4f2', { ry, solid: false }));
        } else {
          for (const v of [0.12, 0.62]) kit.box(mx, y + v, mz, l, 0.05, 0.05, '#25262a', { ry, solid: false }); each(0.22, (x, z) => kit.box(x, y, z, 0.045, 0.72, 0.045, '#25262a', { ry, solid: false }));
        }
      }
    },
    /* a thin line of LED light on the ground */
    strip(ax, az, bx, bz, colour = '#ffb02e', power = 3, y = 0.06) {
      const l = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax); kit.box((ax + bx) / 2, y, (az + bz) / 2, l, 0.07, 0.09, '#fff2cf', { ry, solid: false, glow: [colour, power] });
      const n = Math.max(1, Math.round(l / 1.6)); for (let i = 0; i < n; i++) kit.lamp(ax + (bx - ax) * (i + 0.5) / n, y + 0.35, az + (bz - az) * (i + 0.5) / n, colour, power * 0.16, 2.3);
    },
  };
  return kit;
}

// ---------- The light of all lamps, kept in a 3D picture ----------
export const GRID = { min: [-6, -1.5, -6], size: [124, 20, 48], cells: [248, 40, 96] };
export function bakeLight(lamps, solids) {
  const [nx, ny, nz] = GRID.cells, [sx, sy, sz] = GRID.size.map((s, i) => s / GRID.cells[i]), [ox, oy, oz] = GRID.min;
  const light = new Float32Array(nx * ny * nz * 3), full = new Float32Array(nx * ny * nz);
  for (const [x, y, z, colour, power, reach] of lamps) {
    const from = [(x - reach - ox) / sx, (y - reach - oy) / sy, (z - reach - oz) / sz].map(v => Math.max(0, Math.floor(v))), to = [Math.min(nx - 1, Math.ceil((x + reach - ox) / sx)), Math.min(ny - 1, Math.ceil((y + reach - oy) / sy)), Math.min(nz - 1, Math.ceil((z + reach - oz) / sz))];
    for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
      const dx = ox + (i + 0.5) * sx - x, dy = oy + (j + 0.5) * sy - y, dz = oz + (k + 0.5) * sz - z, d2 = dx * dx + dy * dy + dz * dz, f = 1 - d2 / (reach * reach);
      if (f <= 0) continue; const v = power * f * f / (1 + d2 * 0.55), at = (i + nx * (j + ny * k)) * 3; light[at] += colour.r * v; light[at + 1] += colour.g * v; light[at + 2] += colour.b * v;
    }
  }
  for (const [x, y, z, w, h, d] of solids) {
    const a = [(x - w / 2 - ox) / sx, (y - oy) / sy, (z - d / 2 - oz) / sz].map(v => Math.max(0, Math.round(v))), b = [Math.min(nx, Math.round((x + w / 2 - ox) / sx)), Math.min(ny, Math.round((y + h - oy) / sy)), Math.min(nz, Math.round((z + d / 2 - oz) / sz))];
    for (let k = a[2]; k < b[2]; k++) for (let j = a[1]; j < b[1]; j++) for (let i = a[0]; i < b[0]; i++) full[i + nx * (j + ny * k)] = 1;
  }
  const ground = Math.round((0 - oy) / sy); for (let k = 0; k < nz; k++) for (let j = 0; j < ground; j++) for (let i = 0; i < nx; i++) full[i + nx * (j + ny * k)] = 0.55;
  let shade = full; const step = [1, nx, nx * ny], count = [nx, ny, nz];       // soft dark corners: the solid cells, blurred twice along every axis
  for (let pass = 0; pass < 2; pass++) for (let axis = 0; axis < 3; axis++) {
    const out = new Float32Array(shade.length), s = step[axis], n = count[axis], R = 2;
    for (let at = 0; at < shade.length; at++) { const here = Math.floor(at / s) % n; let sum = 0, w = 0; for (let r = -R; r <= R; r++) { const q = here + r; if (q < 0 || q >= n) continue; const f = R + 1 - Math.abs(r); sum += shade[at + r * s] * f; w += f; } out[at] = sum / w; }
    shade = out;
  }
  const data = new Uint8Array(nx * ny * nz * 4), pack = v => Math.min(255, Math.round(Math.sqrt(v / 6) * 255));
  for (let i = 0; i < nx * ny * nz; i++) { data[i * 4] = pack(light[i * 3]); data[i * 4 + 1] = pack(light[i * 3 + 1]); data[i * 4 + 2] = pack(light[i * 3 + 2]); data[i * 4 + 3] = Math.min(255, shade[i] * 255); }
  const texture = new THREE.Data3DTexture(data, nx, ny, nz); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.unpackAlignment = 1; texture.needsUpdate = true;
  return texture;
}
