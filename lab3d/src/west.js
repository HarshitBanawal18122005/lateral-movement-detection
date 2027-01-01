/* The west half of the table: airport, metro loop, and everything inside the loop. */
import * as THREE from 'three';
import { between, rand } from './kit.js';

const WHITE = '#eeece6', WALL = '#dcd8cf', PI = Math.PI;

export function airport(kit, small, signs) {
  // ---- baggage sorting: a white hall with three chutes to the west ----
  const h = 3.75;
  kit.box(5.2, 0, 11.6, 0.45, h, 21.6, WALL); kit.box(10.4, 0, 11.6, 0.35, h, 21.6, WALL); kit.box(7.8, 0, 0.95, 5.5, h, 0.35, WALL); kit.box(7.8, 0, 22.2, 5.5, h, 0.35, WALL);
  kit.box(8.1, 2.5, 11.6, 3.5, 0.25, 18.8, '#8f9396'); signs.plate('BAGGAGE SORTING', 6.95, 2.78, 12, 3.4, 0.5, { flat: true, ry: -PI / 2, back: '#f3f3f0', ink: '#30343a' });
  for (const z of [4, 9.5, 15, 20]) { kit.box(5.6, 2.9, z, 0.25, 0.12, 1.7, '#ffdf9c', { solid: false, glow: ['#ffb84a', 1.6] }); kit.lamp(6.1, 3.2, z, '#ffb450', 0.7, 2.6); }
  for (const z of [6, 11.3, 16.6]) {
    kit.box(4.93, 1.9, z, 0.12, 1.15, 2.5, '#17191c', { solid: false }); kit.box(4.1, 1.0, z, 2.6, 0.14, 2.35, '#e9e9e6', { rz: 0.62, solid: false }); for (const s of [-1.25, 1.25]) kit.box(4.4, 0, z + s, 1.2, 1.9, 0.12, '#cfcfca', { solid: false });
    kit.box(4.95, 3.3, z, 0.06, 0.2, 1.3, '#8b8d8f', { solid: false });
  }
  // ---- check-in hall and lounge, open from above ----
  const west = 10.6, east = 21, low = 4.2;
  kit.box((west + east) / 2, 0.02, 16, east - west, 0.06, 30.5, '#f4f3ef', { as: 'satin', solid: false });
  kit.box(15.8, 0, 0.8, 10.6, low, 0.3, WHITE);
  kit.box(east, 0, 6.4, 0.3, low, 11.5, '#6d7f8c'); for (const z of [4.2, 7.6]) { kit.box(east - 0.2, 0.2, z, 0.08, 2.9, 2.3, '#d9cdb8', { solid: false }); for (let i = 0; i < 5; i++) kit.box(east - 0.27, 0.2, z - 1.15 + i * 0.575, 0.05, 2.9, 0.05, '#f7f3ea', { solid: false }); for (let i = 0; i < 6; i++) kit.box(east - 0.27, 0.2 + i * 0.56, z, 0.05, 0.05, 2.3, '#f7f3ea', { solid: false }); }
  kit.box(east - 0.18, 0.1, 10.4, 0.1, 3.6, 2.6, '#3f6b63', { solid: false });
  kit.box(15.8, 0, 12.2, 10.4, 2.5, 0.35, '#f0eee8'); kit.box(20.2, 0, 12.2, 1.6, low, 0.4, '#5c6c79');
  kit.box(18.6, 0.05, 11.1, 0.35, 2.7, 0.9, '#2b3138'); kit.box(18.35, 0.3, 11.1, 0.06, 2.2, 0.7, '#7dffa0', { solid: false, glow: ['#19ff5a', 5] }); kit.box(18.6, 0.3, 13.1, 0.06, 1.2, 0.8, '#7dffa0', { solid: false, glow: ['#19ff5a', 4] });
  kit.lamp(17.2, 0.9, 10.6, '#17ff55', 2.6, 4.4); kit.lamp(18.2, 0.9, 14, '#17ff55', 1.4, 3);
  kit.box(16.4, 0.05, 11, 1.7, 0.9, 1.6, '#dfe6f2'); kit.lamp(15.6, 2.8, 11.9, '#e9f1ff', 1.6, 5); kit.ball(15.5, 2.75, 12.2, 0.14, '#ffffff', { glow: ['#ffffff', 6] });
  // queue with red belts
  const post = (x, z) => { kit.tube(x, 0.05, z, 0.05, 1, '#c9ccd2', { n: 8, as: 'metal', solid: false }); kit.tube(x, 0.05, z, 0.16, 0.05, '#9da1a8', { n: 12, solid: false }); }, belt = (a, b) => kit.bar([a[0], 0.95, a[1]], [b[0], 0.95, b[1]], 0.045, '#c4242b');
  for (const x of [12.6, 14, 15.4]) for (const z of [2.6, 4.2, 5.8, 7.4]) post(x, z); for (const x of [12.6, 14, 15.4]) { belt([x, 2.6], [x, 4.2]); belt([x, 4.2], [x, 5.8]); belt([x, 5.8], [x, 7.4]); } belt([12.6, 2.6], [14, 2.6]); belt([14, 7.4], [15.4, 7.4]);
  for (const [x, z, c] of [[13.2, 3.2, '#8d9096'], [13.3, 5, '#e0b52a'], [14.7, 4.4, '#cf3b2c'], [14.8, 6.4, '#7a7f88'], [16.2, 8.6, '#c43a42'], [13.4, 6.8, '#b9bcc4']]) small.figure(x, z, c, rand() * 6, 0.06);
  for (const z of [8.6, 9.6]) { kit.box(14.6, 0.05, z, 2.2, 0.75, 0.05, '#b7c4cc', { solid: false, as: 'glass' }); }
  for (const z of [2.6, 5.4, 8.4]) for (const x of [12.8, 16, 19]) kit.lamp(x, 3.4, z, '#f2f5ff', 1.5, 5);
  // lounge: mural, scanner, screen, red shop, tables, sofas
  signs.mural(east - 0.05, 2.1, 16.4, 7.8, 4.1, -PI / 2);
  kit.box(east + 0.15, 0, 22, 0.3, low, 20, WHITE);
  kit.box(17.4, 0.05, 15.2, 2.1, 1.7, 1.7, '#b9bcbd'); kit.box(16, 0.05, 15.2, 1.2, 1.1, 1.3, '#8b8f92'); kit.box(14.6, 0.05, 15.3, 5.6, 0.75, 1.1, '#3a3e42'); kit.box(14.4, 0.8, 15.3, 5.6, 0.05, 0.9, '#1f2225', { solid: false }); kit.box(19.4, 0.05, 14, 0.4, 2.8, 2.4, '#4a4d52');
  small.figure(18.4, 17.4, '#8a8f98', 1, 0.06); small.figure(14.2, 17.2, '#a7a39b', 2, 0.06);
  kit.tube(19.6, 0, 18.9, 0.06, 3.7, '#e8e8e6', { n: 8, solid: false }); kit.box(19.4, 3.7, 18.9, 1.1, 0.12, 0.4, '#ffffff', { solid: false, glow: ['#ffffff', 7] }); kit.lamp(19, 3.2, 18.9, '#f3f6ff', 2.2, 7);
  kit.box(13.2, 0.05, 19.6, 0.16, 2.2, 3.1, '#15181d'); signs.screen(13.1, 1.5, 19.6, 2.8, 1.2, -PI / 2, ['DEPARTURES', 'A1  08:20  ON TIME', 'A2  09:05  BOARDING', 'B4  09:40  ON TIME']);
  kit.box(18.9, 0.05, 23.6, 3.8, 2.7, 4.2, '#b8231f'); kit.box(18.9, 2.75, 23.6, 4.1, 0.3, 4.5, '#e9e6e1'); kit.box(18.9, 3.0, 23.6, 3.1, 0.1, 3.5, '#7d7f80', { solid: false }); kit.box(16.97, 0.9, 23.6, 0.06, 1.2, 3.4, '#fff3d6', { solid: false, glow: ['#ffcf86', 0.8] }); for (let i = 0; i < 5; i++) kit.box(16.93, 0.9, 21.9 + i * 0.85, 0.05, 1.2, 0.06, '#8f1a17', { solid: false }); for (const y of [1.22, 1.62]) { kit.box(16.95, y, 23.6, 0.06, 0.05, 3.4, '#7a4a2c', { solid: false }); for (let i = 0; i < 15; i++) kit.box(16.95, y + 0.05, 22 + i * 0.23, 0.06, between(0.12, 0.26), 0.12, ['#c9772d', '#6d8c3a', '#b53a2e', '#d9b04a', '#4a6fa0'][i % 5], { solid: false }); } kit.box(16.75, 0.05, 23.6, 0.4, 0.8, 3.6, '#8c5a34', { solid: false }); kit.lamp(16, 1.6, 23.6, '#ffcf86', 0.9, 3.4);
  for (const [x, z] of [[14.4, 22.6], [14.8, 24.8], [12.6, 23.8], [14.2, 27]]) { kit.tube(x, 0.05, z, 0.5, 0.06, '#a9763f', { n: 20, solid: false }); kit.tube(x, 0.05, z, 0.62, 0.7, '#b98548', { n: 20, solid: false, top: 1 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; kit.box(x + Math.cos(a) * 0.95, 0.05, z + Math.sin(a) * 0.95, 0.36, 0.45, 0.36, '#8f5f33', { ry: -a, solid: false }); kit.box(x + Math.cos(a) * 1.12, 0.5, z + Math.sin(a) * 1.12, 0.06, 0.45, 0.36, '#8f5f33', { ry: -a, solid: false }); } }
  for (const z of [27.6, 29.2, 30.6]) for (const x of [17.2, 19.4]) { kit.box(x, 0.05, z, 1.8, 0.42, 0.7, '#5a6068', { solid: false }); kit.box(x, 0.05, z + 0.38, 1.8, 0.85, 0.16, '#6b727b', { solid: false }); }
  for (const z of [15, 19, 23, 26.6, 29.6]) for (const x of [12.4, 15.6, 19]) kit.lamp(x, 3.4, z, '#fff6ea', 1.35, 5);
  for (const z of [2.6, 8.6, 14, 19.4]) small.lampPost(1, z, { h: 2.6, arms: 1, ry: PI / 2, spill: 1.5, reach: 6.5, light: '#fff1da' }); for (const z of [6, 11.3, 16.6]) { kit.box(4.86, 3.15, z, 0.1, 0.07, 2.2, '#fff', { solid: false, glow: ['#fff0d4', 4] }); kit.lamp(3.9, 2.9, z, '#ffeccd', 1.3, 3.6); } for (const z of [28, 33]) small.lampPost(2.2, z, { h: 2.6, arms: 1, spill: 1.3, reach: 6 });
  // the glass front to the apron
  kit.box(9.6, 0, 26.8, 0.3, 3.6, 8.6, '#cfd2d3'); kit.box(8.9, 3.6, 26.8, 2.6, 0.5, 9.2, '#4d545b'); kit.windows(9.44, 0.2, 26.8, 8.2, 3.1, 'w', 8, 3, { fw: 0.86, fh: 0.86, light: '#eef4ff', power: 1.1, lit: 1 }); kit.box(14, 0, 31.2, 14, 3.2, 0.3, WHITE);
  for (const [x, z, c] of [[1.8, 27, '#f0f0ee'], [3, 31.8, '#e7a11d']]) small.car(x, z, PI / 2, c);
}

// ---------- The metro ----------
export const LOOP = { x0: 26, x1: 52, z0: 3.4, z1: 31, r: 5.2, y: 4.4 };
export function trackPoint(t, shift = 0) {                     // t from 0 to 1 once around, starting on the west side going north
  const { x0, x1, z0, z1, r } = LOOP, a = z1 - z0 - 2 * r, b = x1 - x0 - 2 * r, q = PI * r / 2, L = 2 * (a + b) + 4 * q; let d = ((t % 1) + 1) % 1 * L, x, z, dir;
  const arc = (cx, cz, from) => { const v = from + d / r; x = cx + Math.cos(v) * r; z = cz + Math.sin(v) * r; dir = v + PI / 2; };
  if (d < a) { x = x0; z = z1 - r - d; dir = -PI / 2; } else if ((d -= a) < q) arc(x0 + r, z0 + r, PI);
  else if ((d -= q) < b) { x = x0 + r + d; z = z0; dir = 0; } else if ((d -= b) < q) arc(x1 - r, z0 + r, -PI / 2);
  else if ((d -= q) < a) { x = x1; z = z0 + r + d; dir = PI / 2; } else if ((d -= a) < q) arc(x1 - r, z1 - r, 0);
  else if ((d -= q) < b) { x = x1 - r - d; z = z1; dir = PI; } else { d -= b; arc(x0 + r, z1 - r, PI / 2); }
  return { x: x - Math.sin(dir) * shift, z: z + Math.cos(dir) * shift, dir, length: L };
}
function ribbon(half0, half1, y0, y1) {                          // a closed band along the track: from half0 to half1 sideways, from y0 to y1
  const n = 260, pos = [], idx = [], ring = [[half0, y0], [half1, y0], [half1, y1], [half0, y1]];
  for (let k = 0; k < 4; k++) { const [a, b] = [ring[k], ring[(k + 1) % 4]], base = pos.length / 3; for (let i = 0; i <= n; i++) for (const [s, y] of [a, b]) { const p = trackPoint(i / n, s); pos.push(p.x, y, p.z); } for (let i = 0; i < n; i++) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function metro(kit, small, signs) {
  const Y = LOOP.y, I = new THREE.Matrix4(), put = (a, b, c, d, colour, o) => kit.raw(ribbon(a, b, c, d), I, colour, o);
  put(-1.9, 1.9, Y - 0.55, Y, '#d9dad8'); put(-2.0, -1.8, Y, Y + 0.34, '#e8e8e6'); put(1.8, 2.0, Y, Y + 0.34, '#e8e8e6');
  for (const s of [-0.85, 0.85]) { put(s - 0.52, s + 0.52, Y, Y + 0.05, '#3e4148'); for (const r of [-0.26, 0.26]) put(s + r - 0.035, s + r + 0.035, Y + 0.05, Y + 0.13, '#aeb4bc', { as: 'metal' }); }
  const L = trackPoint(0).length, n = Math.round(L / 0.42); for (let i = 0; i < n; i++) for (const s of [-0.85, 0.85]) { const p = trackPoint(i / n, s); kit.box(p.x, Y + 0.05, p.z, 0.12, 0.03, 0.86, '#6a6660', { ry: -p.dir, solid: false }); }
  for (let i = 0; i < 17; i++) { const p = trackPoint((i + 0.5) / 17); kit.tube(p.x, 0, p.z, 0.42, Y - 1.1, '#cfd0ce', { n: 18 }); kit.box(p.x, Y - 1.15, p.z, 0.8, 0.6, 3, '#d5d6d4', { ry: -p.dir, solid: false }); for (const s of [-1.6, 1.6]) { const u = trackPoint((i + 0.5) / 17, s); kit.lamp(u.x, 1.6, u.z, '#dfe8ff', 1.1, 4.6); } }
  for (let i = 0; i < 40; i++) for (const s of [-1.93, 1.93]) { const p = trackPoint(i / 40, s); kit.box(p.x, Y + 0.34, p.z, 0.5, 0.03, 0.05, '#ffffff', { ry: -p.dir, solid: false, glow: ['#e9f0ff', 2.4] }); if (s > 0) { const c = trackPoint(i / 40); kit.lamp(c.x, Y + 1.1, c.z, '#dfe8ff', 0.5, 3); } }
  for (const [x, z, len, out] of [[LOOP.x0, 23, 11, -1], [LOOP.x1, 14.6, 11, 1]]) station(kit, signs, x, z, len, out);
}
function station(kit, signs, x, z, len, out) {
  const Y = LOOP.y, R = 3.5, n = 26, ribs = Math.round(len / 0.22);
  kit.box(x + out * 3.4, Y - 0.65, z, 3.2, 0.7, len + 3, '#e6e6e3'); kit.box(x + out * 3.4, 0, z, 2.4, Y - 0.65, len * 0.75, '#c8a593'); kit.box(x, Y - 0.6, z, 7, 0.55, len, '#dcdcd9');
  kit.windows(x + out * 4.62, 0.4, z, len * 0.7, 2.6, out > 0 ? 'e' : 'w', 7, 1, { fw: 0.8, fh: 0.8, light: '#cfe6ff', power: 1.5, lit: 1 });
  const pos = [], idx = [];                                     // the red ribbed roof, light inside
  for (let i = 0; i <= ribs; i++) for (let k = 0; k <= n; k++) { const a = PI * k / n, r = R + (i % 2 ? 0.05 : 0); pos.push(x + Math.cos(a) * r, Y + 0.55 + Math.sin(a) * r * 0.86, z - len / 2 + len * i / ribs); }
  for (let i = 0; i < ribs; i++) for (let k = 0; k < n; k++) { const q = i * (n + 1) + k; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
  for (const inside of [false, true]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(inside ? pos.map((v, i) => i % 3 === 0 ? x + (v - x) * 0.985 : i % 3 === 1 ? v - 0.05 : v) : pos, 3)); g.setIndex(inside ? idx.toReversed() : idx); g.computeVertexNormals(); kit.raw(g, new THREE.Matrix4(), inside ? '#d8d4cf' : '#b23a30', { as: 'satin' }); }
  for (const side of [-1, 1]) kit.box(x + side * R, Y, z, 0.14, 0.6, len, '#7d8792', { solid: false });
  for (const e of [-1, 1]) {                                    // steel and glass at both ends
    const ze = z + e * len / 2; for (let k = 0; k < n; k++) { const a = PI * k / n, b = PI * (k + 1) / n; for (const r of [R, R * 0.72]) kit.bar([x + Math.cos(a) * r, Y + 0.55 + Math.sin(a) * r * 0.86, ze], [x + Math.cos(b) * r, Y + 0.55 + Math.sin(b) * r * 0.86, ze], 0.07, '#55657a'); }
    for (let k = 1; k < 9; k++) { const a = PI * k / 9; kit.bar([x + Math.cos(a) * R * 0.72, Y + 0.55 + Math.sin(a) * R * 0.62, ze], [x + Math.cos(a) * R, Y + 0.55 + Math.sin(a) * R * 0.86, ze], 0.05, '#55657a'); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { kit.box(x + s * 2.6, Y + 2.2, z - len / 2 + len * (i + 0.5) / 5, 0.12, 0.08, 1.4, '#f4f8ff', { solid: false, glow: ['#dbeaff', 3.4] }); kit.lamp(x + s * 2.2, Y + 1.7, z - len / 2 + len * (i + 0.5) / 5, '#d3e6ff', 0.75, 3.4); }
}
/* The train is its own object, because it moves. */
export function trainCar(kit, end) {
  const body = new THREE.Shape(); body.moveTo(-0.46, 0); body.lineTo(-0.5, 0.55); body.quadraticCurveTo(-0.46, 1.08, -0.2, 1.12); body.lineTo(0.2, 1.12); body.quadraticCurveTo(0.46, 1.08, 0.5, 0.55); body.lineTo(0.46, 0); body.closePath();
  const l = end ? 3.7 : 4.6, g = new THREE.ExtrudeGeometry(body, { depth: l, bevelEnabled: false, curveSegments: 5 }).rotateY(PI / 2), x0 = -2.3, I = new THREE.Matrix4();
  kit.raw(g, I.makeTranslation(x0, 0.2, 0), '#d5dae2', { as: 'satin' }); for (const s of [-1, 1]) { kit.box(x0 + l / 2, 0.28, s * 0.49, l, 0.36, 0.05, '#23286b', { solid: false }); kit.box(x0 + l / 2, 0.76, s * 0.485, l - 0.3, 0.24, 0.05, '#0e1420', { solid: false }); for (let i = 0; i < 8; i++) kit.box(x0 + 0.5 + i * (l - 1) / 7, 0.79, s * 0.505, 0.34, 0.17, 0.03, '#fff3d8', { solid: false, glow: ['#ffe6b0', 1.8] }); kit.box(x0 + 0.7, 0.25, s * 0.5, 0.4, 0.9, 0.05, '#b04a7c', { solid: false }); }
  if (end) { const nose = new THREE.SphereGeometry(1, 20, 12, 0, PI * 2, 0, PI / 2).rotateZ(-PI / 2); kit.raw(nose, new THREE.Matrix4().compose(new THREE.Vector3(x0 + l, 0.62, 0), new THREE.Quaternion(), new THREE.Vector3(1.25, 0.56, 0.49)), '#d5dae2', { as: 'satin' }); kit.box(x0 + l + 0.35, 0.86, 0, 0.6, 0.18, 0.62, '#0e1420', { rz: -0.42, solid: false }); for (const s of [-1, 1]) kit.ball(x0 + l + 1.02, 0.5, s * 0.22, 0.07, '#ffffff', { glow: ['#ffffff', 6] }); }
  kit.box(0, 0.08, 0, l * 0.9, 0.14, 0.7, '#22252b', { solid: false });
}

// ---------- Inside the loop ----------
export function centre(kit, small, signs) {
  // data center: brown stone, blue glass, a grey roof box with red fans
  kit.at(33.6, 0, 18.2, 0, () => {
    kit.box(0, 0, 0, 9, 2.6, 7.6, '#8a6748'); kit.box(-0.2, 2.6, 0, 9.2, 0.7, 7.8, '#9b7653'); kit.box(-4.62, 0.3, -1.6, 0.1, 2, 3.4, '#a7dcff', { solid: false, glow: ['#4db4ff', 3] });
    kit.box(0.2, 3.2, 0, 8.6, 1.9, 7.2, '#dff2ff', { glow: ['#4fb6ff', 1.7] }); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) kit.box(0.2 + i * 1.07, 3.2, s * 3.62, 0.05, 1.9, 0.05, '#8ec6ea', { solid: false }); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) kit.box(0.2 + s * 4.32, 3.2, i * 1.15, 0.05, 1.9, 0.05, '#8ec6ea', { solid: false });
    for (const [x, z] of [[-5.4, 0], [5.4, 0], [0, -4.6], [0, 4.6], [-5.4, 3], [-5.4, -3]]) kit.lamp(x, 3.4, z, '#3fa8ff', 1.8, 5);
    kit.box(0.2, 5.1, 0, 8.9, 0.25, 7.5, '#e7e7e4'); kit.box(0.4, 5.3, 0, 7.6, 1.5, 6.2, '#77797b'); kit.box(0.4, 6.3, 0, 7, 0.55, 5.6, '#3a3c3f', { solid: false });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -2.4 + i * 1.85, z = -1.8 + j * 1.8; kit.box(x, 6.85, z, 1.5, 0.12, 1.5, '#4c4e52', { solid: false }); kit.tube(x, 6.97, z, 0.62, 0.05, '#ff7a6a', { solid: false, glow: ['#ff1f18', 4] }); for (let b = 0; b < 3; b++) kit.box(x, 7.03, z, 1.15, 0.05, 0.16, '#1d1e20', { ry: b * PI / 3, solid: false }); kit.lamp(x, 7.4, z, '#ff2a1e', 0.8, 2.6); }
    for (const [x, z, ry] of [[-3.45, -2, -1], [-3.45, -0.4, -1], [-3.45, 1.2, -1], [-3.45, 2.6, -1]]) { kit.box(x, 5.45, z, 0.2, 1.2, 1.2, '#b9bbbd', { solid: false }); kit.pane(x - 0.12, 6.05, z, 0.95, 0.95, -PI / 2, '#15191f'); kit.raw(new THREE.RingGeometry(0.2, 0.4, 24), new THREE.Matrix4().makeRotationY(-PI / 2).setPosition(x - 0.14, 6.05, z), '#9fd8ff', { glow: ['#39a9ff', 3] }); }
    kit.box(-6.2, 0, 1.2, 3.4, 1.7, 6, '#f2efe9'); kit.box(-6.2, 1.7, 1.2, 3.7, 0.18, 6.3, '#fbfaf6'); kit.box(-6.6, 1.85, -0.4, 0.4, 1, 0.4, '#1d1e22', { solid: false });
  });
  // hospital: white, black window grid with cyan light, ambulances in front
  kit.at(37.6, 0, 10, 0, () => {
    kit.box(0, 0, 0, 7.6, 8.4, 5.4, '#efeeea'); kit.box(0, 8.4, 0, 7.9, 0.35, 5.7, '#f8f7f3'); kit.box(-4.3, 0, 0.5, 1.2, 4.2, 4, '#e4e6ea'); for (const x of [-1.5, 1.7]) kit.box(x, 8.75, 0.3, 1.8, 0.12, 1.4, '#3a3c40', { solid: false });
    const grid = (x, z, w, h, side, c, r) => { const s = { w: [-1, 0], e: [1, 0], s: [0, 1], n: [0, -1] }[side]; kit.box(x + s[0] * 0.03, 2.1, z + s[1] * 0.03, s[0] ? 0.08 : w, h, s[0] ? w : 0.08, '#14171c', { solid: false }); kit.windows(x + s[0] * 0.07, 2.2, z + s[1] * 0.07, w - 0.2, h - 0.2, side, c, r, { fw: 0.8, fh: 0.8, light: '#a9e2ff', power: 1.7, lit: 0.97 }); };
    grid(-3.8, 0.9, 3.4, 5.2, 'w', 6, 7); grid(3.8, 0, 4.4, 5.6, 'e', 8, 8); for (const x of [-2.6, -1.4, 1.6]) kit.box(x, 1.4, 2.74, 0.62, 6, 0.06, '#dff4ff', { solid: false, glow: ['#6cc8ff', 2.2] }); grid(0.4, 2.7, 1.1, 3.4, 's', 3, 6); kit.windows(-3.82, 0.3, 0.9, 3.4, 1.3, 'w', 7, 1, { fw: 0.45, fh: 0.9, light: '#dff2ff', power: 1.6 });
    kit.lamp(-1.6, 3.5, 3.8, '#7fd0ff', 1.5, 5);
  });
  for (const [x, z, r] of [[31.6, 7.2, 0.2], [30.6, 10.4, 1.5], [32, 12.4, 0.1]]) small.car(x, z, r, '#f5f6f7', 0, { ambulance: true }); small.car(33.4, 6.4, 0, '#b32a2a'); small.car(30.6, 6, 1.5, '#d9dcdf');
  // the tall white office with the teal glass strip
  kit.at(45.2, 0, 9.4, 0, () => {
    kit.box(0, 0, 0, 7, 8.8, 5.6, '#eae8e3'); kit.box(-3.54, 0.8, -0.4, 0.1, 7.4, 1, '#1e6f80', { solid: false, as: 'glass' }); kit.box(0.6, 7.3, -2.83, 5.6, 1, 0.1, '#7fc6cc', { solid: false, glow: ['#58c6d2', 1.2] }); kit.box(0, 8.8, 0, 7.3, 0.3, 5.9, '#f6f5f1');
    for (let r = 0; r < 6; r++) { kit.box(-3.53, 1 + r * 1.1, 1.7, 0.08, 0.5, 1.2, '#ffffff', { solid: false, glow: ['#eaf3ff', 2.6] }); kit.box(1.2, 1 + r * 1.1, 2.84, 3.6, 0.42, 0.08, '#ffffff', { solid: false, glow: ['#e4f0ff', 2] }); } kit.lamp(-4.4, 4, 1.7, '#e6f0ff', 1.3, 5); kit.lamp(1, 4, 4, '#e6f0ff', 1.2, 5);
    for (let i = 0; i < 26; i++) kit.box(-3.2 + i * 0.256, 7.4, 2.95, 0.07, 1.7, 0.22, '#ffffff', { solid: false }); kit.box(0, 9.1, 0, 2.4, 0.5, 1.6, '#cfcfcb'); kit.box(2, 9.1, 0.8, 1, 0.3, 1, '#4a4c50', { solid: false });
  });
  // corporate office: white frames, brown stone below
  kit.at(41.6, 0, 22.4, 0, () => {
    kit.box(0, 0, 0, 6, 8.2, 6.4, '#e6dfd3'); kit.box(0, 0, 0, 6.2, 2.1, 6.6, '#8d5a45'); for (const [side, x, z] of [['w', -3.02, 0], ['s', 0, 3.22]]) { kit.windows(x, 2.4, z, 5.4, 5.4, side, 6, 4, { fw: 0.74, fh: 0.8, light: '#f1f5ff', power: 1.5, spill: 0.14, lit: 0.96, frame: '#ffffff' }); } kit.windows(-3.12, 0.3, 0, 5.8, 1.5, 'w', 9, 1, { fw: 0.5, fh: 0.8, light: '#ffe9c8', power: 1.5 });
    kit.box(2.4, 0.4, 3.26, 0.9, 7.4, 0.08, '#2a7a86', { solid: false, as: 'glass' }); kit.box(0, 8.2, 0, 6.3, 0.35, 6.7, '#f3eee4'); kit.box(-1, 8.55, 0.4, 2, 0.6, 1.6, '#cfc8bb');
  });
  // the grey building with the flat roof and the drone
  kit.at(33.4, 0, 27, 0, () => {
    kit.box(0, 0, 0, 7.4, 2.4, 4.4, '#e3e3e0'); kit.windows(0, 0.2, 2.22, 7, 2, 's', 12, 1, { fw: 0.55, fh: 0.9, light: '#eef4ff', power: 1.3 }); for (let i = 0; i < 13; i++) kit.box(-3.6 + i * 0.6, 0, 2.5, 0.12, 2.4, 0.12, '#f6f6f3', { solid: false });
    kit.box(-1.4, 2.4, 0, 5, 1.9, 4.2, '#6f8296'); kit.box(2.2, 2.4, 0, 2.6, 1.5, 3.6, '#3c4148'); for (let i = 0; i < 14; i++) kit.box(1 + i * 0.19, 2.4, 1.85, 0.06, 1.5, 0.08, '#8d949c', { solid: false }); kit.box(0, 4.2, 0, 8.4, 0.3, 5.2, '#ecece9');
    kit.at(1.4, 4.9, 0, 0.5, () => { kit.box(0, 0, 0, 0.7, 0.18, 0.5, '#1c2224', { solid: false }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { kit.bar([0, 0.1, 0], [x * 0.95, 0.16, z * 0.8], 0.045, '#23292b'); kit.tube(x * 0.95, 0.1, z * 0.8, 0.09, 0.16, '#1c2224', { n: 8, solid: false }); kit.box(x * 0.95, 0.28, z * 0.8, 1.05, 0.02, 0.09, '#9aa3a5', { ry: rand() * 3, solid: false }); kit.bar([x * 0.3, 0, z * 0.22], [x * 0.42, -0.35, z * 0.34], 0.03, '#23292b'); } kit.ball(0.4, 0.05, 0, 0.09, '#ff5040', { glow: ['#ff3020', 4] }); });
   
  });
  // law enforcement: dark red blocks with white roofs
  kit.at(47.2, 0, 23.6, 0, () => {
    for (const [x, z, w, h, d] of [[0, -3.2, 4.4, 4.4, 3.4], [-0.6, 0.6, 3.2, 3, 3.2], [1.4, 1.4, 2.4, 5, 2.4], [-0.2, 4, 4.6, 3.3, 2.4]]) { kit.box(x, 0, z, w, h, d, '#6f1c24'); kit.box(x, h, z, w + 0.2, 0.28, d + 0.2, '#f1efea'); kit.windows(x, 0.5, z + d / 2 + 0.02, w * 0.85, h - 1, 's', Math.round(w * 1.4), h > 4 ? 3 : 2, { light: '#fff0d4', power: 1.4, lit: 0.8 }); kit.windows(x - w / 2 - 0.02, 0.5, z, d * 0.85, h - 1, 'w', Math.round(d * 1.3), h > 4 ? 3 : 2, { light: '#fff0d4', power: 1.3, lit: 0.7 }); }
    kit.box(1.4, 5.2, 1.4, 1, 1.2, 1, '#8a2730'); kit.tube(1.4, 6.4, 1.4, 0.04, 1.8, '#c8ccd2', { n: 6, solid: false });
  });
  for (const [x, z] of [[30.8, 8], [30.8, 12], [36, 15.4], [41.2, 13.8], [44, 13.4], [48.6, 13], [50, 8], [38, 20], [38, 25.4], [45.2, 20], [45.4, 27.4], [31, 30.4], [36, 30.4], [41, 27.4], [29, 26]]) { kit.lamp(x, 2.4, z, '#f0f3ff', 1.05, 5.4); kit.lamp(x, 6.4, z, '#e6edff', 0.55, 5); }
  // gardens, parking and small things
  const lawn = (x0, z0, x1, z1) => { kit.strip(x0, z0, x1, z0); kit.strip(x1, z0, x1, z1); kit.strip(x0, z1, x1, z1); kit.strip(x0, z0, x0, z1); };
  lawn(37, 32.9, 43.4, 35.2); lawn(44.6, 32.9, 51, 35.2); for (let i = 0; i < 13; i++) small.tree(37.6 + i * 1.1, 34 + between(-0.6, 0.6), between(0.85, 1.15)); small.hedge(37, 32.6, 51, 32.6, 0.4); kit.fence([[36.4, 35.6], [53.4, 35.6], [53.4, 24]], 'white');
  for (let i = 0; i < 9; i++) small.tree(29 + i * 1.5, 5.9 + between(-0.3, 0.3), 0.8); small.hedge(28.6, 6.6, 28.6, 13, 0.55); kit.strip(29.2, 7, 29.2, 12.5); kit.fence([[29, 13.4], [36.4, 13.4]], 'black'); small.hedge(29.6, 14, 29, 24, 0.5); small.hedge(38.8, 14.4, 44, 14.4, 0.5);
  for (const [x, z] of [[38.8, 16.5], [38.9, 19.6], [44.9, 16], [48, 15.6], [49, 18.4], [37.4, 29.4], [40, 29], [44, 28.8], [46.6, 29.4]]) small.tree(x, z, between(0.8, 1.1));
  // under and beside the west side of the loop
  for (const [z, c] of [[5, '#c1272d'], [6.4, '#a81f26'], [7.8, '#d0352f'], [11.2, '#2b2f35']]) small.car(23.2, z, 0, c); small.car(22.2, 13.6, 1.4, '#d7a21e'); kit.strip(21.7, 2, 21.7, 11); kit.fence([[21.5, 14.6], [21.5, 1.4], [24, 1.4]], 'black'); for (const [x, z] of [[22.4, 2.6], [22.6, 15.4], [24.4, 2.2], [22.3, 30.6], [23.6, 32.6], [25.6, 34.2]]) small.tree(x, z, 0.8); small.hedge(22, 34.8, 35, 34.8, 0.5);
  for (const [x, z] of [[23.6, 9.6], [31, 9], [37.6, 15.2], [46, 18.8], [30, 32.8]]) small.lampPost(x, z, { h: 2.7, arms: 1, spill: 0.6 });
}
