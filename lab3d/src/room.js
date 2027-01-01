/* The table itself, the consoles around it, and the lab room. */
import * as THREE from 'three';
import { rand, between } from './kit.js';

const PI = Math.PI, FLOOR = -10.6, TOP = 25, R = { x0: -30, x1: 141, z0: -27, z1: 66 };
export const ROOM = R;

export function table(kit, signs) {
  // body and the glowing white edge
  kit.box(56, -1.2, 18, 113.6, 1.16, 37.6, '#e9ebee', { solid: false, as: 'satin' }); kit.box(56, FLOOR, 18, 110, 9.4, 34, '#d3d7dc', { solid: false, as: 'satin' });
  const edge = (x, z, w, d) => { kit.box(x, -0.1, z, w, 0.34, d, '#ffffff', { solid: false, glow: ['#fbfaf3', 1.25] }); const n = Math.round(Math.max(w, d) / 3); for (let i = 0; i < n; i++) kit.lamp(x + (w > d ? -w / 2 + w * (i + 0.5) / n : 0), 0.6, z + (w > d ? 0 : -d / 2 + d * (i + 0.5) / n), '#fbf6e6', 0.55, 3.2); };
  edge(56, -0.2, 113.4, 0.85); edge(56, 36.2, 113.4, 0.85); edge(-0.2, 18, 0.85, 36); edge(112.2, 18, 0.85, 36);
  // the names that can be read in the videos
  for (const [t, x, s] of [['TOLL PLAZA', 60.5, 1], ['SMART HOME', 76, 1], ['SEWAGE TREATMENT PLANT', 92.5, 1], ['AIRPORT', 5, -1], ['DATA CENTER', 25, -1], ['HOSPITAL', 41, -1], ['LAW ENFORCEMENT', 60, -1], ['SHOPPING MALL', 73, -1], ['HOTEL', 86.5, -1]]) signs.plate(t, x, 0.255, s > 0 ? 36.2 : -0.2, t.length * 0.47, 0.72, { flat: true, ry: s > 0 ? 0 : PI, ink: '#1d2024', back: null });
}

/* The body of one console: x along the table, z outwards. Also used to light it up. */
export function consoleBody() {
  const p = new THREE.Shape([[0, -0.35], [1.1, -0.35], [7.6, -3.5], [7.6, -5.2], [6.4, -6.2], [0, -6.2]].map(q => new THREE.Vector2(...q)));
  return new THREE.ExtrudeGeometry(p, { depth: 9.4, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 }).translate(0, 0, -4.7).rotateY(-PI / 2);
}
/* Where the consoles stand, on the south and on the north side of the table. */
export const CONSOLES = [...[14, 29.5, 45, 60.5, 76, 92.5].map(x => [x, 36.7, 0]), ...[14, 29.5, 45, 60.5, 76, 92.5, 108].map(x => [x, -0.7, PI])];

export function consoles(kit, signs) {
  const g = consoleBody();
  const tilt = Math.atan2(3.15, 6.5);
  const one = (x, z, ry) => kit.at(x, 0, z, ry, () => {
    kit.raw(g, new THREE.Matrix4(), '#eef0f2', { as: 'satin' });
    kit.box(0, -2.0, 4.45, 4.7, 0.1, 3.5, '#0c0e12', { rx: tilt, solid: false, as: 'glass' }); signs.touch(0, -1.86, 4.46, 4.4, 3.2, tilt);
    signs.plate('cyberange', -3.2, -3.28, 7.18, 1.7, 0.42, { flat: true, tilt, ink: '#3b3f46', back: null });
    for (const s of [-1, 1]) { kit.box(s * 4.45, FLOOR, 3.2, 0.4, 4.6, 5.8, '#e4e7ea', { solid: false, as: 'satin' }); kit.box(s * 4.78, -4.7, 5.4, 0.03, 0.5, 1.5, '#17191d', { solid: false }); }
    kit.box(0, FLOOR, 0.7, 8.6, 4.5, 0.2, '#c9cdd2', { solid: false }); kit.box(0, FLOOR + 0.3, 2.6, 8.4, 0.2, 4.4, '#d9dde1', { solid: false }); kit.box(0, FLOOR + 2.3, 2.6, 8.4, 0.14, 4.4, '#d9dde1', { solid: false });       // cabinet with the small computers
    for (let i = 0; i < 4; i++) { kit.box(-3 + i * 2, FLOOR + 0.5, 3, 1.5, 1.4, 2.4, ['#23262b', '#2d3138', '#1b1e23', '#30343b'][i], { solid: false }); const c = ['#ff5ad1', '#6a7bff', '#4fd8ff', '#b06bff'][i]; kit.raw(new THREE.TorusGeometry(0.42, 0.07, 8, 26), new THREE.Matrix4().makeTranslation(-3 + i * 2, FLOOR + 1.2, 4.24), c, { glow: [c, 3] }); kit.box(-3 + i * 2, FLOOR + 2.5, 3.2, 1.6, 0.16, 2, '#1d5a3a', { solid: false }); for (let k = 0; k < 5; k++) kit.box(-3.5 + i * 2 + k * 0.24, FLOOR + 2.68, 4, 0.08, 0.06, 0.08, '#fff', { solid: false, glow: [k % 2 ? '#4dff88' : '#ffb347', 4] }); }
  });
  for (const [x, z, ry] of CONSOLES) one(x, z, ry);
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const x = 6.2 + i * 15.55; if (x < 112) kit.box(x, FLOOR, s > 0 ? 37 : -1, 5.9, 10.1, 0.3, '#e6e9ec', { solid: false, as: 'satin' }); }
}

/* The trap: an ordinary computer on a small desk. It is not in the real lab, so it is only shown when it is switched on. */
export const TRAP = [108, 41.5];
export const trapBody = () => new THREE.BoxGeometry(9.2, 5.6, 1).translate(0, 1.5, -1.05);
export function trap(kit) {
  kit.at(TRAP[0], 0, TRAP[1], 0, () => {
    kit.box(0, -3.5, 0, 11, 0.4, 5.6, '#b98d5e', { solid: false, as: 'satin' }); for (const x of [-5.1, 5.1]) for (const z of [-2.4, 2.4]) kit.box(x, FLOOR, z, 0.45, 7.1, 0.45, '#4a4f57', { solid: false, as: 'satin' });
    kit.box(0, -1.25, -1.1, 9, 5.4, 0.5, '#16181d', { solid: false, as: 'satin' }); kit.box(0, -0.95, -0.82, 8.4, 4.8, 0.06, '#1c3566', { solid: false, glow: ['#4f86e8', 0.9] });
    kit.box(0, -3.1, -1.2, 1, 2, 0.4, '#23262c', { solid: false }); kit.box(0, -3.1, -1.2, 3, 0.15, 1.6, '#23262c', { solid: false });
    kit.box(-0.5, -3.1, 1.5, 5.4, 0.2, 1.5, '#24272d', { solid: false }); kit.box(3.3, -3.1, 1.5, 0.7, 0.22, 1, '#24272d', { solid: false });
    kit.box(3.6, FLOOR, -0.4, 2, 4.6, 4.2, '#1b1e23', { solid: false, as: 'satin' }); kit.box(3.6, FLOOR + 3.6, 1.72, 0.3, 0.3, 0.05, '#fff', { solid: false, glow: ['#4dff88', 3] });
  });
}

export function room(kit, signs, top, near) {
  const w = R.x1 - R.x0, d = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, H = TOP - FLOOR, o = { solid: false };
  const inward = (x, y, z, W, Hh, ry, c, as = 'wall') => kit.pane(x, y, z, W, Hh, ry, c, { as });
  kit.sheet(cx, FLOOR, cz, w + 260, d + 260, '#c9ccd0', { as: 'floor' }); top.raw(new THREE.PlaneGeometry(w, d).rotateX(PI / 2), new THREE.Matrix4().makeTranslation(cx, TOP, cz), '#f3f4f5', { as: 'ceiling' });
  inward(cx, FLOOR + H / 2, R.z0, w, H, 0, '#eceff1'); near.pane(cx, FLOOR + H / 2, R.z1, w, H, PI, '#eceff1', { as: 'wall' }); inward(R.x0, FLOOR + H / 2, cz, d, H, PI / 2, '#eceff1'); inward(R.x1, FLOOR + H / 2, cz, d, H, -PI / 2, '#eceff1');
  // ceiling: grid of tiles, square lights, air conditioners
  for (let x = R.x0; x <= R.x1; x += 7.6) top.box(x, TOP - 0.06, cz, 0.12, 0.05, d, '#c9cdd1', { ...o, as: 'wall' }); for (let z = R.z0; z <= R.z1; z += 7.6) top.box(cx, TOP - 0.06, z, w, 0.05, 0.12, '#c9cdd1', { ...o, as: 'wall' });
  for (let i = 0; i < 6; i++) for (const z of [-12, 11, 34, 53]) { const x = -13 + i * 27; top.box(x, TOP - 0.24, z, 6.6, 0.16, 6.6, '#ffffff', { ...o, as: 'ceilinglight' }); top.box(x, TOP - 0.2, z, 7.4, 0.12, 7.4, '#e6e9ec', { ...o, as: 'wall' }); }
  for (let i = 0; i < 5; i++) for (const z of [0, 42]) { const x = 1 + i * 27; top.box(x, TOP - 0.42, z, 9.4, 0.4, 9.4, '#f1f2f2', { ...o, as: 'wall' }); top.box(x, TOP - 0.55, z, 5.4, 0.14, 5.4, '#a9aeb3', { ...o, as: 'wall' }); for (let k = 0; k < 9; k++) top.box(x, TOP - 0.62, z - 2.4 + k * 0.6, 5.2, 0.08, 0.14, '#6e747a', { ...o, as: 'wall' }); for (const [a, b, rw, rd] of [[0, 3.6, 6.4, 0.6], [0, -3.6, 6.4, 0.6], [3.6, 0, 0.6, 6.4], [-3.6, 0, 0.6, 6.4]]) top.box(x + a, TOP - 0.5, z + b, rw, 0.1, rd, '#3e4348', { ...o, as: 'wall' }); }
  // side walls: grey-blue blinds between white pillars, posters, television
  const far = kit, blinds = [[-20, 13], [0, 14], [28, 17], [60, 16], [92, 17], [119, 15]];
  for (const [z, ry, s] of [[R.z0, 0, 1], [R.z1, PI, -1]]) for (const [x, W] of blinds) { const kit = s > 0 ? far : near; kit.box(x, FLOOR + 6, z + s * 0.35, W, 25.5, 0.3, '#8fa1a6', { ...o, as: 'blind' }); kit.box(x, FLOOR + 5.4, z + s * 0.4, W + 0.2, 0.7, 0.5, '#74858a', { ...o, as: 'wall' }); kit.box(x, FLOOR + 31.4, z + s * 0.45, W + 0.4, 1, 0.7, '#dfe3e5', { ...o, as: 'wall' }); }
  signs.television(43.6, 7.6, R.z0 + 0.75, 15.5, 9, 0); kit.box(43.6, 2.9, R.z0 + 0.35, 16.1, 9.5, 0.6, '#0d0f12', { ...o, as: 'glass' });
  [['Shopping Mall', 76.5, 11.8, 0], ['Hospital', 105.5, 11.8, 0], ['Road Transport', 105.5, 1.4, 1], ['Smart Home', 76.5, 1.4, 1], ['Airport', 13.5, 11.8, 0], ['Metro', 13.5, 1.4, 1]].forEach(([t, x, y, k]) => signs.poster(t, x, y, R.z0 + 0.12, 9.6, 8.4, 0, k));
  // refinery end: projector picture, cork boards, door
  signs.projector(R.x1 - 0.2, 9, 14, 44, 25, -PI / 2); kit.box(R.x1 - 0.25, 21.7, 14, 0.5, 0.8, 46, '#e6e8ea', { ...o, as: 'wall' });
  for (const [z, t] of [[44, 'Oil and Gas'], [-15.5, 'Substation']]) { kit.box(R.x1 - 0.3, -5, z, 0.4, 25, 13.4, '#c38a3e', { ...o, as: 'cork' }); for (const s of [-1, 1]) kit.box(R.x1 - 0.42, -5, z + s * 6.8, 0.5, 25.4, 0.4, '#8a5a2c', o); for (const y of [-5.2, 19.8]) kit.box(R.x1 - 0.42, y, z, 0.5, 0.4, 13.8, '#8a5a2c', o); signs.poster(t, R.x1 - 0.55, 12, z, 10.6, 9.2, -PI / 2, 0); signs.poster(t === 'Substation' ? 'Refinery' : 'Sewage', R.x1 - 0.55, 1.5, z, 10.6, 9.2, -PI / 2, 1); }
  kit.box(R.x1 - 0.2, FLOOR, 58.6, 0.5, 27, 11, '#4a2a1c', { ...o, as: 'satin' }); kit.tube(R.x1 - 0.7, 0.2, 54.6, 0.12, 2.6, '#c9ccd0', { ...o, n: 8, as: 'metal' });
  // airport end: wall of four screens, two white boards
  for (const y of [3.2, 12.1]) for (const z of [9.2, 24.8]) { kit.box(R.x0 + 0.4, y - 4.35, z, 0.6, 8.7, 15.3, '#0b0d10', { ...o, as: 'glass' }); signs.wall(R.x0 + 0.75, y, z, 14.9, 8.3, PI / 2, y > 8 ? 0 : 1, z > 15 ? 0 : 1); }
  for (const z of [-9, 46]) { kit.box(R.x0 + 0.3, -3.6, z, 0.4, 18, 13, '#6f767d', { ...o, as: 'wall' }); kit.box(R.x0 + 0.52, -2.8, z, 0.1, 16.4, 11.4, '#f8f9fa', { ...o, as: 'satin' }); }
  // a few chairs along the walls
  for (const [x, z, ry] of [[-14, -20, 0.4], [6, -21, -0.2], [22, -20, 0.1], [40, -20.5, 0.3]]) kit.at(x, FLOOR, z, ry, () => { kit.box(0, 4.4, 0, 5, 0.5, 5, '#2b2f35', o); kit.box(0, 5.4, -2.4, 5, 5, 0.5, '#2b2f35', o); kit.tube(0, 0.6, 0, 0.3, 3.9, '#8c9299', { ...o, n: 10 }); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; kit.bar([0, 0.7, 0], [Math.cos(a) * 2.6, 0.35, Math.sin(a) * 2.6], 0.2, '#33373d'); } });
}
