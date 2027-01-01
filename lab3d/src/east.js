/* The east half of the table: main road, toll plaza, smart home, water, sewage, power plant, substation (south side)
   and dome building, red and white building, hotel with fort, refinery (north side). */
import * as THREE from 'three';
import { between, rand } from './kit.js';
import { ROAD } from './ground.js';

const PI = Math.PI, CREAM = '#e6d6b2', BLUE = '#2f86ad', SHED = '#d9d9d6', STEEL = '#c9ccd0';

export function road(kit, small) {
  const { x0, x1, z, gap } = ROAD;
  for (let x = x0 + 4; x < x1 - 1; x += 2.05) small.lampPost(x, z, { h: 2.9, power: 6, spill: 0.95 });
  small.hedge(x0 + 3, z, x1 - 0.6, z, 0.62, { autumn: 0.3 }); small.hedge(x0 + 3, z + 0.3, x1 - 0.6, z + 0.3, 0.34, { autumn: 0.6 });
  for (let x = x0 + 5; x < x1 - 1; x += between(2.6, 4)) small.tree(x, z, between(0.55, 0.8));
  kit.strip(66, z - gap - 0.12, x1, z - gap - 0.12, '#ff9a1e', 4.4); kit.strip(66, z + gap + 0.12, 83, z + gap + 0.12, '#ffb02e', 3);
  for (const [x, lane, c] of [[70, -1, '#f2f2f0'], [77, -2, '#2a2e35'], [86, -1, '#b3262a'], [96, -2, '#e9e9e7'], [74, 1, '#d9dcdf'], [89, 2, '#25282e'], [104, 1, '#f1f1ef']]) small.car(x, z + lane * 1.25 + Math.sign(lane) * 0.45, lane < 0 ? PI : 0, c);
}

export function toll(kit, small) {
  // islands with booths
  [56.2, 59.4, 62.4, 65.6].forEach((x, i) => {
    kit.box(x, 0.02, 28.4, 0.95, 0.16, 5.2, '#d8dbe4', { solid: false }); kit.tube(x, 0.02, 31, 0.475, 0.16, '#d8dbe4', { solid: false, n: 24 }); kit.tube(x, 0.02, 25.8, 0.475, 0.16, '#d8dbe4', { solid: false, n: 24 });
    kit.box(x, 0.18, 28.9, 0.86, 1.35, 1.5, '#e7e8ec'); kit.box(x, 1.53, 28.9, 0.98, 0.1, 1.62, '#ffffff', { solid: false });
    for (const [s, ry] of [[-1, -PI / 2], [1, PI / 2]]) { kit.pane(x + s * 0.44, 1.0, 29.0, 0.8, 0.62, ry, '#fff3d2', { glow: ['#ffcf7a', 2.6] }); kit.lamp(x + s * 0.9, 0.9, 29, '#ffc870', 0.6, 2.2); } kit.pane(x, 1.0, 29.66, 0.5, 0.62, 0, '#fff3d2', { glow: ['#ffcf7a', 2.6] }); kit.lamp(x, 0.9, 30.2, '#ffc870', 0.6, 2.2);
    // steel column under the roof
    for (const s of [-1, 1]) { kit.bar([x, 0.15, 27.2 + s * 0.35], [x, 4.4, 27.4 + s * 1.05], 0.1, '#3c4668', { n: 6 }); }
    for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, w = t => 0.35 + 0.7 * t, h = t => 0.15 + 4.25 * t, m = t => 27.2 + 0.2 * t; kit.bar([x, h(a), m(a) - w(a)], [x, h(b), m(b) + w(b)], 0.055, '#46527a'); kit.bar([x, h(a), m(a) + w(a)], [x, h(b), m(b) - w(b)], 0.055, '#46527a'); }
    kit.lamp(x, 3.7, 28, '#cfdcff', 1.7, 5.5); kit.box(x, 4.3, 28, 0.5, 0.06, 1.7, '#f4f7ff', { solid: false, glow: ['#dfe8ff', 3] });
    // signal and bar
    kit.tube(x + 0.3, 0.1, 30.2, 0.03, 1.5, '#2a2d33', { n: 6, solid: false }); kit.box(x + 0.3, 1.35, 30.2, 0.17, 0.42, 0.14, '#16181c', { solid: false }); const go = i % 2; kit.ball(x + 0.3, 1.64, 30.28, 0.055, go ? '#401010' : '#ff5a4a', { glow: ['#ff2418', go ? 0 : 7] }); kit.ball(x + 0.3, 1.46, 30.28, 0.055, go ? '#58ff9a' : '#0f3a20', { glow: ['#18ff66', go ? 7 : 0] });
    kit.box(x + 1.4, 0.75, 30.5, 1.6, 0.06, 0.06, '#e33a30', { rz: go ? 0.9 : 0, solid: false });
  });
  kit.box(61, 4.4, 27.6, 14.6, 0.42, 3.4, '#cfd3da'); kit.box(61, 4.82, 27.6, 14.9, 0.1, 3.7, '#dfe2e7', { solid: false }); kit.box(61, 4.38, 27.6, 14.2, 0.03, 0.2, '#ffffff', { solid: false, glow: ['#dfe8ff', 2.2] });
  for (const [x, z, ry, c] of [[57.8, 25.6, -PI / 2, '#ececea'], [60.8, 31.6, -PI / 2 + 0.5, '#23262c'], [64.4, 32.5, -0.15, '#f3f3f1'], [63.9, 24.8, -PI / 2 - 0.2, '#2b3038'], [56.4, 32.4, -PI / 2 + 0.4, '#a79f8f'], [66.4, 22.3, PI + 0.1, '#f3f3f1']]) small.car(x, z, ry, c);
  small.hedge(53.6, 22.6, 53.6, 35, 0.42); kit.strip(54.1, 22.6, 54.1, 35); for (let z = 23.5; z < 35; z += 2.3) small.tree(53.3, z, 0.62);
}

export function home(kit, small, signs) {
  const W = '#c8c2b6', IN = '#d4cfc4', h = 3.1, wall = (x0, z0, x1, z1, c = W, H = h) => kit.box((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.24, H, Math.abs(z1 - z0) + 0.24, c, { solid: false });
  const x0 = 69.4, x1 = 82, zb = 23, zf = 31.6;
  kit.box((x0 + x1) / 2, 0.02, (zb + zf) / 2, x1 - x0, 0.08, zf - zb, '#b9b2a6', { solid: false, as: 'satin' });
  wall(x0, zb, x1, zb); wall(x0, zb, x0, zf - 0.4); wall(x1, zb, x1, zf);                       // outer walls
  wall(73.2, zf, 76.6, zf, '#b7a893'); wall(73.2, 27, 73.2, zf); wall(76.6, 30, 76.6, zf); wall(76.6, 30.1, 78.8, 30.1); wall(78.8, 30, 78.8, zf);
  for (const [a, b] of [[78.8, 79.3], [80.3, 80.75], [81.65, 82]]) wall(a, zf, b, zf); for (const x of [79.8, 81.2]) { kit.box(x, 0, zf, 1.06, 0.95, 0.24, W, { solid: false }); kit.box(x, 2.15, zf, 1.06, 0.95, 0.24, W, { solid: false }); for (let i = 0; i < 4; i++) kit.box(x - 0.5 + i / 3, 0.95, zf, 0.06, 1.2, 0.12, '#5a3a28', { solid: false }); for (let i = 0; i < 4; i++) kit.box(x, 0.95 + i * 0.39, zf, 1.06, 0.05, 0.12, '#5a3a28', { solid: false }); kit.box(x, 1, zf - 0.09, 0.95, 1.1, 0.03, '#ffe3b0', { solid: false, glow: ['#ffc070', 0.9] }); }
  for (const [a, b, c, d] of [[69.4, 27, 73.2, 27], [73.2, 26.4, 76.2, 26.4], [77.2, 26.4, 82, 26.4], [76.2, 23, 76.2, 25.4], [79.4, 23, 79.4, 26.4], [78.8, 27.4, 78.8, 30]]) wall(a, b, c, d, IN, h - 0.15);
  kit.box(77.7, 0, 30.24, 1, 2.2, 0.06, '#8d9298', { solid: false }); kit.box(77.7, 0.1, 30.29, 0.74, 2, 0.04, '#aab1b8', { solid: false, as: 'satin' }); kit.box(77.02, 0.9, 30.28, 0.16, 1.1, 0.04, '#4a3426', { solid: false });
  // rooms: lights, beds, sofas, kitchen; door frames; the small white name plates
  for (const [x, z] of [[71.3, 25], [74.8, 24.7], [77.8, 24.7], [80.7, 24.7], [75, 28.6], [80.4, 29], [71.3, 29.4]]) { kit.lamp(x, 2.3, z, '#ffd9a4', 1.5, 3.8); kit.box(x, 2.75, zb + (z > 26.5 ? 3.62 : 0.2), 0.9, 0.22, 0.1, '#f8f8f6', { solid: false, glow: ['#fff1dc', 0.4] }); }
  for (const [x, z, ry] of [[74.7, 26.27, 0], [78.3, 26.27, 0], [80.6, 26.27, 0]]) { kit.box(x, 0, z, 0.8, 2, 0.06, '#5b3324', { solid: false }); kit.box(x, 0.1, z - 0.04, 0.6, 1.8, 0.05, '#7a4a33', { solid: false }); }
  for (const [x, z, c] of [[71, 24.4, '#8ea3b8'], [77.9, 24.2, '#a96f5c'], [80.8, 24.2, '#7f8f76']]) { kit.box(x, 0.08, z, 1.3, 0.45, 1.8, '#8a6a4e', { solid: false }); kit.box(x, 0.5, z + 0.25, 1.2, 0.14, 1.25, c, { solid: false }); kit.box(x, 0.5, z - 0.62, 1, 0.18, 0.35, '#f3f1ec', { solid: false }); }
  kit.box(74.6, 0.08, 23.5, 2.6, 0.85, 0.6, '#e5e2dc', { solid: false }); kit.box(74.6, 0.93, 23.5, 2.65, 0.06, 0.66, '#3a3a3c', { solid: false }); kit.box(75.6, 0.08, 24, 0.6, 1.9, 0.6, '#c4c8cc', { solid: false }); signs.plate('Kitchen', 75, 2.5, 26.55, 1.3, 0.34, { back: '#f6f6f3', ink: '#33363b' });
  kit.box(80.4, 0.08, 30.4, 2, 0.4, 0.75, '#6f6a80', { solid: false }); kit.box(80.4, 0.08, 30.85, 2, 0.85, 0.2, '#7b7690', { solid: false }); kit.box(80.4, 0.08, 28.2, 1.4, 0.4, 0.5, '#6a4b35', { solid: false }); kit.box(80.4, 0.6, 27.7, 1.6, 0.9, 0.06, '#121417', { solid: false });
  kit.box(74.8, 0.08, 28.8, 1.5, 0.75, 0.9, '#7a5a40', { solid: false }); for (const [dx, dz] of [[-1, 0], [1, 0], [0, 0.8], [0, -0.8]]) kit.box(74.8 + dx, 0.08, 28.8 + dz, 0.36, 0.5, 0.36, '#4a3a2e', { solid: false });
  small.car(71.3, 30.1, -PI / 2, '#e9d21c', 0.08, { jeep: true, size: 1 });
  // corner lights on the front, forecourt with thin light lines
  for (const x of [73, 76.8, 78.6, 82.1]) { kit.box(x, 0.02, zf + 0.22, 0.14, 0.12, 0.14, '#fff', { solid: false, glow: ['#ffbe6a', 5] }); kit.lamp(x, 0.7, zf + 0.5, '#ffa850', 1.2, 2.4); } for (const x of [71.2, 74.2, 75.6, 80, 81.4]) kit.lamp(x, 1.5, zf + 1.3, '#ffdcb0', 0.8, 3.2);
  for (const [a, b] of [[69.2, 76.5], [78.9, 82.3]]) { kit.strip(a, 33.5, b, 33.5, '#ffd9b0', 2.2); kit.strip(b === 76.5 ? b : a, 31.9, b === 76.5 ? b : a, 33.5, '#ffd9b0', 2.2); }
  // left yard and right garden
  kit.box(68.4, 0, 33.4, 1.7, 0.55, 0.18, '#b98a78', { solid: false }); kit.fence([[67.6, 33.4], [69.2, 33.4]], 'white'); kit.fence([[67.5, 33.4], [67.5, 26]], 'white'); small.tree(68.3, 31.9, 0.9); small.tree(68.4, 29.4, 0.8);
  kit.fence([[82.6, 33.4], [84.2, 33.4], [84.2, 22.4]], 'white'); for (let z = 23; z < 33; z += 1.05) small.tree(83.75 + between(-0.12, 0.12), z, between(0.72, 0.95)); small.hedge(83.9, 22.6, 83.9, 33, 0.5); kit.strip(82.9, 24, 82.9, 28.4, '#ffc64a', 3);
  small.hedge(66.5, 21.95, 83.8, 21.95, 0.42); for (let x = 68; x < 83.5; x += 1.9) small.tree(x, 22.05, between(0.62, 0.85));
  for (const [x, c, d] of [[68.6, '#f2f2f0', PI], [74, '#c42a2c', 0], [80, '#22252a', PI]]) small.car(x, d ? 34.05 : 34.9, d, c);
}

export function water(kit, small) {
  // two raised tanks with domed tops
  for (const [x, z, open] of [[86.4, 24.2, 0], [90.2, 24.8, 1]]) {
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; kit.tube(x + Math.cos(a) * 1.35, 0, z + Math.sin(a) * 1.35, 0.09, 2.3, CREAM, { n: 8, solid: false }); }
    kit.tube(x, 1.05, z, 1.45, 0.09, CREAM, { n: 32, solid: false }); kit.tube(x, 2.2, z, 1.6, 0.16, CREAM, { n: 36, solid: false }); kit.tube(x, 2.36, z, 1.85, 0.45, CREAM, { n: 40, solid: false }); kit.tube(x, 2.8, z, 1.86, 2.2, '#eadcb9', { n: 48 }); kit.tube(x, 5, z, 1.93, 0.13, '#f0e4c6', { n: 48, solid: false }); kit.dome(x, 5.1, z, 1.86, 0.75, '#efe3c5'); kit.tube(x, 5.8, z, 0.2, 0.16, CREAM, { n: 16, solid: false });
    kit.tube(x + 1.0, 0, z + 1.62, 0.07, 3, '#f0e6cc', { n: 8, solid: false });
    if (open) { kit.at(x, 0, z, 0.12, () => { kit.box(0, 3, 1.84, 0.62, 1.45, 0.08, '#15130f', { solid: false }); kit.ball(0, 3.75, 1.92, 0.07, '#ffe9bf', { glow: ['#ffcf7a', 9] }); kit.lamp(0, 3.7, 2.4, '#ffc56a', 0.8, 2.2); }); }
  }
  // clear tank, cabin
  kit.tube(87.6, 0, 27.6, 0.72, 0.9, '#cfc6ae', { n: 28 }); kit.tube(87.6, 0.9, 27.6, 0.78, 2, '#cfe4ea', { n: 32, as: 'clear', solid: false }); kit.tube(87.6, 0.9, 27.6, 0.68, 1.35, '#9fd0dc', { n: 32, as: 'clear', solid: false }); kit.tube(87.6, 2.9, 27.6, 0.8, 0.07, '#dfe7e8', { n: 32, solid: false }); kit.ball(87.6, 1.9, 27.6, 0.08, '#fff', { glow: ['#ffe2a8', 6] }); kit.lamp(87.6, 2, 27.6, '#ffd592', 1, 2.6);
  kit.box(89.4, 0, 27.6, 1.5, 1.35, 1.2, '#dccaa6'); kit.box(89.4, 1.35, 27.6, 1.65, 0.1, 1.35, '#ece0c4', { solid: false }); kit.box(85.9, 0, 22.4, 1.6, 1.2, 1, '#e2dfd6'); kit.windows(85.9, 0.2, 22.92, 1.5, 0.9, 's', 3, 1, { light: '#ffe5b4', power: 1 });
  // the yard behind: ball tank, storage tanks, blue pools
  kit.tube(97.8, 0, 23.9, 0.95, 0.5, '#8f959c', { n: 28, solid: false }); kit.ball(97.8, 1.75, 23.9, 1.55, '#d4d8dd', { as: 'metal' }); kit.tube(97.8, 1.72, 23.9, 1.58, 0.07, '#b9bdc3', { n: 40, as: 'metal', solid: false });
  for (const [x, z] of [[96.4, 27.4], [99.4, 27.4]]) { kit.tube(x, 0, z, 1.3, 1.9, '#e7d8b0', { n: 44 }); kit.tube(x, 1.9, z, 1.3, 0.22, '#efe4c6', { n: 44, top: 0.2, solid: false }); ring(kit, x, 1.55, z, 1.42, 0.5, '#efeadc', 26); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; kit.tube(x + Math.cos(a) * 1.42, 0, z + Math.sin(a) * 1.42, 0.035, 2, '#efeadc', { n: 5, solid: false }); } }
  pool(kit, 92.8, 26.9, 1.5, 0.85, true); kit.box(93.8, 0.02, 24.3, 3.6, 0.24, 1, '#dfe9ec', { solid: false }); for (let i = 0; i < 6; i++) kit.box(92.35 + i * 0.58, 0.2, 24.3, 0.48, 0.09, 0.8, '#3f93b8', { solid: false, as: 'water' });
  kit.fence([[85, 25.9], [85, 21.9]], 'steel'); kit.fence([[91.8, 21.9], [96, 21.9]], 'steel'); kit.fence([[91.6, 28.6], [101, 28.6]], 'steel'); for (const [x, z, r, c] of [[84.7, 27.6, PI / 2, '#f1f1ee'], [91.7, 23.3, 0.9, '#24262b'], [95.2, 22.8, 0, '#eef0f2']]) small.car(x, z, r, c);
  for (const x of [92.6, 94.2, 95.6]) small.tree(x, 21.8, 0.6); kit.box(92.8, 0, 28, 2, 1, 0.8, '#e6e2d8'); kit.windows(92.8, 0.15, 28.42, 1.9, 0.75, 's', 5, 1, { light: '#ffdca0', power: 1 });
}
const ring = (kit, x, y, z, r, h, colour, n) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2, p = (v, yy) => [x + Math.cos(v) * r, yy, z + Math.sin(v) * r]; kit.bar(p(a, y), p(b, y), 0.035, colour); kit.bar(p(a, y + h), p(b, y + h), 0.035, colour); kit.bar(p(a, y), p(b, y + h), 0.028, colour, { n: 4 }); kit.bar(p(b, y), p(a, y + h), 0.028, colour, { n: 4 }); } };
const pool = (kit, x, z, w, d) => { const m = (s, y, h) => new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w * s, h, d * s)), g = new THREE.CylinderGeometry(1, 1, 1, 48); kit.raw(g, m(1.08, 0, 0.3), '#dfe9ec'); kit.raw(g, m(0.98, 0.2, 0.13), '#3f93b8', { as: 'water' }); };

export function sewage(kit, small) {
  const WARM = '#ffb35c';
  // round basins: rim, sloping inner wall, water, bridge
  for (const [x, z, r] of [[91.8, 30.6, 1.55], [95.4, 30.4, 1.6], [92.2, 33.6, 1.6], [95.8, 33.5, 1.65]]) {
    kit.tube(x, 0, z, r, 0.75, '#e9e2d0', { n: 52, solid: false }); kit.raw(new THREE.TorusGeometry(r - 0.06, 0.09, 8, 56).rotateX(PI / 2), new THREE.Matrix4().makeTranslation(x, 0.77, z), '#f7f3e8'); kit.tube(x, 0.76, z, r - 0.18, 0.03, '#a9cfcb', { n: 52, as: 'water', solid: false }); kit.tube(x, 0.78, z, r * 0.42, 0.035, '#dfeeea', { n: 40, as: 'water', solid: false });
    kit.tube(x, 0.75, z, 0.16, 0.35, '#8f9698', { n: 14, solid: false }); kit.box(x, 0.98, z, r * 2.02, 0.06, 0.26, '#8b9294', { ry: x * 0.7, solid: false }); for (const s of [-0.13, 0.13]) kit.box(x + s * Math.sin(x * 0.7), 1.18, z + s * Math.cos(x * 0.7), r * 2, 0.03, 0.03, '#6b7275', { ry: x * 0.7, solid: false });
  }
  // two long basins with channels
  for (const x of [86.6, 89]) { kit.box(x, 0, 32.6, 2.1, 0.42, 4.2, '#ece7da', { solid: false }); for (let i = 0; i < 4; i++) { kit.box(x - 0.72 + i * 0.48, 0.42, 32.6, 0.4, 0.04, 3.8, '#a5dbe4', { solid: false, as: 'water' }); } for (let i = 0; i < 5; i++) kit.box(x - 0.96 + i * 0.48, 0.42, 32.6, 0.06, 0.16, 3.9, '#f6f3ea', { solid: false }); for (const z of [30.7, 32.6, 34.5]) kit.box(x, 0.42, z, 2, 0.16, 0.08, '#f6f3ea', { solid: false }); }
  // pit with a grating
  kit.box(98.6, 0, 32.1, 2.9, 0.4, 2.8, '#d8c8a6', { solid: false }); kit.box(98.6, 0.38, 32.1, 2.4, 0.05, 2.3, '#241c14', { solid: false }); for (let i = 0; i < 12; i++) kit.box(97.5 + i * 0.2, 0.44, 32.1, 0.05, 0.05, 2.3, '#7d6a4c', { solid: false }); for (const [a, b] of [[97.3, 30.9], [99.9, 30.9], [97.3, 33.3], [99.9, 33.3]]) kit.tube(a, 0.4, b, 0.04, 0.8, '#d9c9a0', { n: 6, solid: false });
  kit.box(94, 0, 28.95, 1.7, 1.1, 0.7, '#dcc9a2'); kit.box(97.4, 0, 29.6, 1.5, 0.95, 0.9, '#e0cfa9'); kit.windows(97.4, 0.15, 30.07, 1.4, 0.7, 's', 3, 1, { light: '#ffd28a', power: 1.2 });
  for (const [x, z, h] of [[90.5, 35, 3.6], [90.2, 29.2, 3.2], [94, 29.4, 3.6], [97.3, 35, 3.8], [100.6, 29.6, 3.5], [85.4, 30, 3.3]]) small.flood(x, z, h, { light: '#ffa94e' });
  for (const [x, z] of [[86.5, 31], [88.7, 33.6], [91.8, 32.1], [95.6, 32], [98.6, 33.8], [99.4, 31]]) kit.lamp(x, 1.7, z, WARM, 1.5, 4.2);
  kit.fence([[85, 28.9], [85, 35.2], [101, 35.2], [101, 28.8]], 'steel'); kit.fence([[85, 28.9], [91, 28.9]], 'steel'); small.car(97.4, 34.6, 0.05, '#e6b91e');
}

export function power(kit, small, signs) {
  // sheds along the road, blue gabled roofs
  for (let i = 0; i < 7; i++) {
    const x = 102 + i * 1.5, h = i > 4 ? 2.9 : 2.6, z = 23.9, d = 3.5; kit.box(x, 0, z, 1.42, h, d, SHED); kit.gable(x, h, z, 1.62, 0.62, d + 0.2, BLUE, { as: 'satin' });
    for (const [side, zz] of [['n', z - d / 2], ['s', z + d / 2]]) kit.windows(x, 0.35, zz, 1.25, h - 0.6, side, 2, 3, { fw: 0.32, fh: 0.42, lit: 0.22, light: '#ffe2ae', power: 1.1, frame: '#3a4048', spill: 0.2 });
    if (i === 6) kit.windows(x + 0.71, 0.35, z, 3.2, h - 0.6, 'e', 4, 3, { fw: 0.3, fh: 0.42, lit: 0.22, light: '#ffe2ae', power: 1.1, frame: '#3a4048' }); if (i === 0) kit.windows(x - 0.71, 0.35, z, 3.2, h - 0.6, 'w', 4, 3, { fw: 0.3, fh: 0.42, lit: 0.22, light: '#ffe2ae', power: 1.1, frame: '#3a4048' });
  }
  kit.box(110.4, 0, 27, 1.5, 1.8, 2.2, SHED); kit.box(110.4, 1.8, 27, 1.7, 0.16, 2.4, BLUE, { solid: false }); kit.windows(111.16, 0.3, 27, 2.1, 1.3, 'e', 4, 2, { fw: 0.5, fh: 0.6, lit: 0.6, light: '#ffe2ae', power: 1.1, frame: '#3a4048' });
  // covered conveyor on steel towers
  const belt = (a, b) => { const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v), flat = Math.hypot(v[0], v[2]), ry = -Math.atan2(v[2], v[0]), rz = Math.atan2(v[1], flat), m = a.map((q, i) => (q + b[i]) / 2);
    kit.box(m[0], m[1] - 0.45, m[2], l, 0.9, 1.25, '#e2e4e6', { ry, rz, solid: false }); kit.box(m[0], m[1] - 0.52, m[2], l, 0.22, 1.35, '#8f979e', { ry, rz, solid: false }); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), roof = new THREE.BufferGeometry(), w = 0.76, p = [[0, 0, -w], [0, 0, w], [0, 0.42, 0]], t = [], add = (...n) => n.forEach(([e, k]) => t.push(e * l / 2, p[k][1], p[k][2])); add([-1, 1], [1, 1], [1, 2], [-1, 1], [1, 2], [-1, 2], [1, 0], [-1, 0], [-1, 2], [1, 0], [-1, 2], [1, 2], [1, 1], [1, 0], [1, 2], [-1, 0], [-1, 1], [-1, 2]); roof.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); roof.computeVertexNormals(); kit.raw(roof, new THREE.Matrix4().compose(new THREE.Vector3(m[0], m[1] + 0.45, m[2]), q, new THREE.Vector3(1, 1, 1)), BLUE, { as: 'satin' });
    const k = Math.floor(l / 1.3); for (let i = 1; i < k; i++) for (const s of [-1, 1]) { const f = i / k; kit.pane(a[0] + v[0] * f - Math.sin(-ry) * -s * 0.64 * 0 + (Math.abs(v[2]) > Math.abs(v[0]) ? s * 0.64 : 0), a[1] + v[1] * f + 0.1, a[2] + v[2] * f + (Math.abs(v[2]) > Math.abs(v[0]) ? 0 : s * 0.64), 0.24, 0.24, Math.abs(v[2]) > Math.abs(v[0]) ? s * PI / 2 : s > 0 ? 0 : PI, '#ffe7ba', { glow: ['#ffcf86', 1.6] }); } };
  const zc = 28.3; belt([109.6, 4.7, zc], [104.6, 7.1, zc]); belt([103.4, 7.4, zc], [99.6, 8.6, zc]); belt([110.4, 4.5, 29.4], [110.4, 3.9, 34.6]);
  const house = (x, y, z, w, h, d) => { kit.box(x, y, z, w, h, d, '#2d8ab4', { as: 'satin' }); kit.gable(x, y + h, z, w + 0.2, 0.4, d + 0.2, BLUE, { as: 'satin' }); for (const side of ['n', 's']) kit.windows(x, y + h * 0.45, z + (side === 's' ? d / 2 : -d / 2), w * 0.9, h * 0.42, side, 3, 1, { fw: 0.45, fh: 0.7, light: '#ffe2ae', power: 1.4, lit: 0.8, spill: 0.2 }); for (const side of ['e', 'w']) kit.windows(x + (side === 'e' ? w / 2 : -w / 2), y + h * 0.45, z, d * 0.9, h * 0.42, side, 3, 1, { fw: 0.45, fh: 0.7, light: '#ffe2ae', power: 1.4, lit: 0.8, spill: 0.2 }); };
  kit.lattice(110.4, 0, zc, 1.5, 3.6, 1.5, '#e4e7ea', { r: 0.07, steps: 4 }); house(110.4, 3.6, zc, 1.8, 1.9, 1.8);
  for (const [x, h] of [[107.6, 5], [106, 5.8]]) kit.lattice(x, 0, zc, 0.8, h, 0.9, '#e4e7ea', { r: 0.055, steps: 6 });
  // two tall towers with a blue head
  for (const [x, h] of [[104, 7.9], [99.4, 9.2]]) {
    kit.box(x, 0, zc + 0.2, 1.9, h, 2.1, '#d6d8d9'); kit.box(x, h, zc + 0.2, 2.05, 0.14, 2.25, BLUE, { solid: false }); kit.windows(x + 0.95, 0.6, zc + 0.2, 1.8, h - 2.4, 'e', 2, Math.round(h / 1.1), { fw: 0.26, fh: 0.34, lit: 0.3, light: '#ffe2ae', power: 1.2, frame: '#3a4048' }); kit.box(x, h - 1.25, zc + 1.27, 1.5, 0.75, 0.06, '#1f2327', { solid: false }); for (let i = 0; i < 7; i++) kit.box(x - 0.66 + i * 0.22, h - 1.25, zc + 1.31, 0.05, 0.75, 0.05, '#9aa1a6', { solid: false });
    kit.lattice(x - 1.75, 0, zc, 1.3, h - 1.9, 1.5, '#e4e7ea', { r: 0.06, steps: 6 }); house(x - 1.75, h - 1.9, zc, 1.55, 2, 1.8);
  }
  // long hall with a flat blue roof
  kit.box(105.6, 0, 30.6, 6.4, 1.9, 1.4, '#dcdad4'); kit.box(105.6, 1.9, 30.6, 6.6, 0.16, 1.6, '#2c6f9b', { solid: false }); kit.windows(105.6, 0.2, 31.3, 6.2, 1.5, 's', 12, 2, { fw: 0.36, fh: 0.55, lit: 0.6, light: '#ffdc9f', power: 1.2, frame: '#3a4048' });
  // coal and a digger
  for (const [x, z, r, h] of [[108.6, 32.8, 0.85, 0.7], [109.4, 33.6, 0.7, 0.55]]) kit.tube(x, 0, z, r, h, '#141416', { n: 14, top: 0.2, solid: false }); kit.box(109.2, 0.15, 31.9, 0.9, 0.36, 0.5, '#e4b21c', { solid: false }); kit.box(109, 0.5, 31.9, 0.36, 0.34, 0.42, '#1c1f22', { solid: false });
  kit.fence([[111.5, 25.9], [111.5, 35.2]], 'steel'); kit.fence([[101.6, 29.4], [101.6, 35.2], [111.5, 35.2]], 'steel');
}

export function substation(kit, small) {
  // big transformers on steel stands, gantries, insulators, wires
  const trafo = (x, z, y) => { kit.lattice(x, 0, z, 1.5, y, 1.4, '#ddd9d0', { r: 0.05, steps: 3 }); kit.box(x, y, z, 1.9, 0.12, 1.7, '#8d8f8f', { solid: false }); kit.box(x, y + 0.12, z, 1.25, 1.5, 1.05, '#3e4446'); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { kit.box(x - 0.56 + i * 0.14, y + 0.25, z + s * 0.66, 0.05, 1.25, 0.3, '#4b5255', { solid: false }); } for (let i = 0; i < 6; i++) for (const s of [-1, 1]) kit.box(x + s * 0.74, y + 0.25, z - 0.4 + i * 0.16, 0.26, 1.25, 0.05, '#4b5255', { solid: false });
    for (const s of [-0.38, 0, 0.38]) { for (let i = 0; i < 4; i++) kit.tube(x + s, y + 1.62 + i * 0.12, z, 0.1 - i * 0.012, 0.06, '#8a4a34', { n: 12, solid: false }); kit.tube(x + s, y + 1.6, z, 0.035, 0.6, '#c9ccd0', { n: 6, solid: false }); } kit.bar([x - 0.5, y + 1.85, z + 0.4], [x + 0.5, y + 1.85, z + 0.4], 0.13, '#565d60', { n: 12 }); };
  trafo(103.2, 33.2, 2.4); trafo(105.8, 33.2, 2.4);
  for (const x of [107.7, 104.5, 102.1]) kit.lattice(x, 0, 34.6, 0.42, 5.2, 0.42, '#e2dfd6', { r: 0.035, steps: 10 }); for (const [a, b] of [[107.7, 104.5], [104.5, 102.1]]) for (let i = 0; i < 3; i++) kit.bar([a, 4.4 + i * 0.35, 34.6], [b, 4.4 + i * 0.35, 34.6], 0.03, '#e2dfd6');
  for (const [a, b] of [[107.7, 102.1]]) for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const s = t => 5 + k * 0.12 - Math.sin(t * PI) * 0.35; kit.bar([a + (b - a) * i / 12, s(i / 12), 34.3 + k * 0.28], [a + (b - a) * (i + 1) / 12, s((i + 1) / 12), 34.3 + k * 0.28], 0.014, '#54585c', { n: 3 }); }
  for (let i = 0; i < 9; i++) { const x = 102.6 + i * 0.72, z = 32; kit.tube(x, 0, z, 0.05, 0.9, '#d9d5cb', { n: 6, solid: false }); for (let k = 0; k < 4; k++) kit.tube(x, 0.9 + k * 0.13, z, 0.1, 0.07, '#8a4a34', { n: 10, solid: false }); if (i) kit.bar([x - 0.72, 1.45, z], [x, 1.45, z], 0.02, '#b9bdc2', { n: 4 }); }
  for (const [x, z, h] of [[102.4, 31.7, 3.6], [107.2, 32.6, 3.8], [110.9, 34.4, 3.6]]) small.flood(x, z, h, { light: '#ffb45e' }); for (const [x, z] of [[103, 31.8], [106, 34.4], [109, 33]]) kit.lamp(x, 1.5, z, '#ffb35c', 1.1, 3.8);
}

// ---------- north side ----------
export function capitol(kit, small) {
  const S = '#e9d3ac', L = '#f3e4c6', x = 59.8, z = 7.2, win = { light: '#ffdf9e', power: 2.1, lit: 0.96, fw: 0.44, fh: 0.66 };
  kit.box(x, 0, z, 12.4, 0.22, 5.6, '#d9c8a8', { solid: false });
  for (const s of [-1, 1]) { const cx = x + s * 4; kit.box(cx, 0.2, z, 4.2, 2.3, 3.2, S); kit.box(cx, 2.5, z, 4.45, 0.16, 3.45, L, { solid: false }); kit.box(cx, 2.66, z, 4.1, 0.24, 3.1, S, { solid: false }); kit.windows(cx, 0.4, z + 1.6, 4, 1.95, 's', 9, 2, win); kit.windows(cx, 0.4, z - 1.6, 4, 1.95, 'n', 9, 2, win); kit.windows(cx + s * 2.1, 0.4, z, 2.8, 1.95, s > 0 ? 'e' : 'w', 6, 2, win); for (let i = 0; i <= 9; i++) kit.box(cx - 2 + i * 4 / 9, 0.3, z + 1.66, 0.11, 2.15, 0.12, L, { solid: false }); }
  // the middle with columns and a stair
  kit.box(x, 0.2, z, 3.9, 3.3, 3.8, S); kit.box(x, 3.5, z, 4.15, 0.2, 4.05, L, { solid: false }); kit.box(x, 3.7, z, 3.2, 0.5, 3.2, S, { solid: false }); kit.box(x, 0.3, z + 1.93, 2.6, 2.7, 0.04, '#ffe9bd', { solid: false, glow: ['#ffce7d', 1.7] }); kit.lamp(x, 1.6, z + 3.2, '#ffcd80', 2.2, 4.6);
  for (let i = 0; i < 6; i++) { const cx = x - 1.5 + i * 0.6; kit.tube(cx, 0.35, z + 2.5, 0.13, 2.65, L, { n: 16, solid: false, top: 0.86 }); kit.box(cx, 3, z + 2.5, 0.34, 0.1, 0.34, L, { solid: false }); kit.box(cx, 0.25, z + 2.5, 0.34, 0.1, 0.34, L, { solid: false }); } kit.box(x, 3.08, z + 2.35, 3.6, 0.3, 0.95, L, { solid: false }); kit.at(x, 3.38, z + 2.35, 0, () => kit.gable(0, 0, 0, 3.7, 0.62, 0.95, S)); for (let i = 0; i < 4; i++) kit.box(x, 0, z + 2.9 + i * 0.2, 3.6 + i * 0.24, 0.26 - i * 0.06, 0.24, '#efe3cb', { solid: false });
  // drum with columns, ribbed dome, lantern
  kit.tube(x, 4.2, z, 1.42, 0.24, L, { n: 40, solid: false }); kit.tube(x, 4.4, z, 1.02, 1.25, S, { n: 36 }); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; kit.tube(x + Math.cos(a) * 1.22, 4.44, z + Math.sin(a) * 1.22, 0.065, 1.15, L, { n: 10, solid: false }); const b = a + PI / 16; kit.box(x + Math.cos(b) * 1.04, 4.6, z + Math.sin(b) * 1.04, 0.05, 0.75, 0.2, '#ffe4b0', { ry: -b, solid: false, glow: ['#ffc566', 3] }); kit.ball(x + Math.cos(a) * 1.36, 5.78, z + Math.sin(a) * 1.36, 0.05, '#fff3d6', { glow: ['#ffd58c', 7] }); }
  kit.tube(x, 5.6, z, 1.36, 0.2, L, { n: 40, solid: false }); kit.dome(x, 5.78, z, 1.18, 1.35, '#d9782a', { as: 'satin' }); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; for (let k = 0; k < 7; k++) { const p = t => [x + Math.cos(a) * Math.cos(t) * 1.2, 5.78 + Math.sin(t) * 1.37, z + Math.sin(a) * Math.cos(t) * 1.2]; kit.bar(p(k / 7 * 1.45), p((k + 1) / 7 * 1.45), 0.045, '#f0c98a'); } }
  kit.tube(x, 7.08, z, 0.26, 0.45, L, { n: 14, solid: false }); kit.dome(x, 7.53, z, 0.26, 0.3, '#d9782a', { as: 'satin' }); kit.tube(x, 7.8, z, 0.025, 0.6, '#e8d9b0', { n: 6, solid: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; kit.lamp(x + Math.cos(a) * 1.9, 5.6, z + Math.sin(a) * 1.9, '#ffbe62', 0.5, 2.4); } kit.lamp(x, 7.6, z, '#ffc872', 0.7, 2.4);
  kit.tube(x + 2.6, 2.7, z - 0.9, 0.035, 3, '#e6e6e6', { n: 6, solid: false }); kit.box(x + 3.08, 5, z - 0.9, 0.9, 0.62, 0.03, '#c5202a', { solid: false });
  // lawns, light lines, trees, fence, cars
  for (const [a, b] of [[54.2, 58], [61.6, 65.6]]) { kit.strip(a, 12.9, b, 12.9); kit.strip(a, 11.2, b, 11.2); } kit.strip(53.9, 3.2, 53.9, 11.8); for (const px of [54.6, 55.9, 57.2, 62.4, 63.8, 65.2]) small.tree(px, 12.1 + between(-0.4, 0.3), between(0.75, 1.05)); for (const px of [56.6, 58, 61.6, 63]) small.tree(px, 10.7, between(0.6, 0.85)); small.hedge(54.2, 13.4, 66, 13.4, 0.34); for (let i = 0; i < 12; i++) small.tree(54.4 + i * 1.02, 1.6, between(0.7, 0.9)); small.hedge(54, 2.6, 66, 2.6, 0.38);
  kit.fence([[66.4, 13.2], [66.4, 1]], 'white'); kit.fence([[53.3, 1], [66.4, 1]], 'white'); for (const [cx, cz, c] of [[57.4, 10.9, '#26292e'], [62.4, 11, '#e9e9e7']]) small.car(cx, cz + 0.4, 0, c); for (let i = 0; i < 6; i++) kit.lamp(x - 5 + i * 2, 0.8, z + 3.6, '#ffcf86', 0.7, 3);
}

/* The shopping mall: red towers, two white fronts full of windows, shops on the ground floor. */
export function mall(kit, small, signs) {
  const R = '#84404b', W = '#ece7e4', x = 73, z = 7, h = 4.1, shop = 1.05, win = { light: '#fff1e2', power: 2.1, lit: 0.97, fw: 0.8, fh: 0.62 };
  kit.box(x, 0, z, 11, h, 4, W); kit.box(x, h, z, 11.2, 0.2, 4.2, '#f7f4f2', { solid: false }); kit.box(x, h + 0.2, z, 10.6, 0.12, 3.6, '#cfc9c6', { solid: false });
  for (const cx of [-3.25, 3.25]) for (const [side, s] of [['s', 1], ['n', -1]]) {
    kit.windows(x + cx, shop + 0.3, z + s * 2, 3.7, h - shop - 0.5, side, 9, 4, win);
    // shops: one wide window each, under a coloured awning
    kit.windows(x + cx, 0.1, z + s * 2.01, 3.7, shop - 0.25, side, 4, 1, { light: '#ffd9a0', power: 2.3, lit: 1, fw: 0.9, fh: 0.94 }); for (let i = 0; i < 4; i++) kit.box(x + cx - 1.39 + i * 0.925, shop - 0.16, z + s * 2.22, 0.84, 0.07, 0.5, ['#b3262a', '#e9e4dc', '#2d6f8e', '#d99a2b'][(i + (cx > 0 ? 2 : 0)) % 4], { rx: s * 0.3, solid: false }); kit.lamp(x + cx, 0.7, z + s * 2.8, '#ffd9a0', 1.3, 3.2);
  }
  for (const [cx, w, d, H] of [[-5.55, 1.4, 4.5, h + 0.6], [0, 2.8, 4.7, h + 0.75], [5.55, 1.4, 4.5, h + 0.6]]) {
    kit.box(x + cx, 0, z, w, H, d, R); kit.box(x + cx, H, z, w + 0.12, 0.14, d + 0.12, '#96505b', { solid: false });
    for (const [side, s] of [['s', 1], ['n', -1]]) {
      if (cx) kit.windows(x + cx, 0.5, z + s * d / 2, w * 0.86, h - 0.5, side, 2, 6, { ...win, fw: 0.6, fh: 0.46 });
      else { for (const q of [-0.95, 0.95]) kit.windows(x + q, 1.5, z + s * d / 2, 0.75, h - 1.4, side, 1, 5, { ...win, fw: 0.8, fh: 0.46 }); kit.windows(x, 0.1, z + s * (d / 2 + 0.01), 1, h - 0.1, side, 1, 6, { ...win, fw: 0.95, fh: 0.84, power: 2.7 }); }
    }
    if (cx) kit.windows(x + cx + Math.sign(cx) * 0.7, 0.5, z, 4, h - 0.5, cx > 0 ? 'e' : 'w', 6, 5, { ...win, fw: 0.5, fh: 0.5 });
  }
  // the name on the roof, to both sides of the table
  for (const s of [1, -1]) { signs.plate('SHOPPING MALL', x, h + 1.5, z + s * 2.5, 7.2, 1, { back: '#6d1f2b', ink: '#fff6ea', light: 1.5, ry: s > 0 ? 0 : PI }); for (const q of [-3, -1, 1, 3]) kit.tube(x + q, h + 0.2, z + s * 2.3, 0.04, 1.5, '#d9d6d2', { n: 6, solid: false }); kit.lamp(x, h + 1.5, z + s * 3.1, '#ffe9d2', 1, 3.6); }
  for (const s of [1, -1]) kit.box(x, h + 0.98, z + s * 2.36, 7.34, 1.06, 0.24, '#5a1822', { solid: false });
  kit.tube(x, h + 0.89, z, 0.95, 0.5, W, { n: 28, solid: false }); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; kit.tube(x + Math.cos(a) * 0.98, h + 0.89, z + Math.sin(a) * 0.98, 0.05, 0.6, '#ffffff', { n: 6, solid: false }); } kit.tube(x, h + 1.46, z, 1.08, 0.08, '#ffffff', { n: 28, solid: false });
  // things on the roof
  for (const q of [-4.4, 4.4]) { kit.box(x + q, h + 0.3, z - 0.8, 0.8, 0.5, 0.8, '#cfcac7', { solid: false }); kit.lattice(x + q, h + 0.8, z - 0.8, 0.3, 0.9, 0.3, '#e7e7e6', { r: 0.02, steps: 3 }); }
  kit.box(x, 0, z + 2.9, 2.8, 0.14, 1.1, '#e3dcd8', { solid: false }); kit.box(x, 1.25, z + 2.9, 3, 0.14, 1.2, '#f4f1ef', { solid: false }); for (const s of [-1.3, 1.3]) kit.tube(x + s, 0, z + 3.35, 0.06, 1.25, '#f4f1ef', { n: 8, solid: false }); kit.lamp(x, 0.9, z + 3.4, '#fff0da', 1.3, 3.4);
  for (const [q, d, c] of [[-4.4, 2.9, '#2d6f8e'], [-2.6, 3.2, '#d9b04a'], [-0.5, 3.9, '#c43a42'], [0.6, 3.7, '#8a8f98'], [2.3, 3, '#4a8a6a'], [4, 3.2, '#a7a39b']]) small.figure(x + q, z + d, c, rand() * 6, 0.02);
  for (let i = 0; i < 6; i++) { small.car(68.2 + i * 0.95, 11.2, PI / 2, ['#c02028', '#eeeeec', '#b51d25', '#2a2d33', '#d5d8db', '#a81f26'][i]); } for (let i = 0; i < 5; i++) small.car(79.2, 3.4 + i * 1.1, 0, ['#b91f26', '#c5262b', '#e8e8e6', '#ad1c22', '#c9242b'][i]);
  small.hedge(67, 13.4, 79.8, 13.4, 0.36, { autumn: 0.4 }); for (let i = 0; i < 8; i++) small.tree(67.6 + i * 1.65, 12.9, between(0.62, 0.9)); for (let i = 0; i < 9; i++) small.tree(80.3, 2 + i * 1.3, between(0.7, 0.95)); small.hedge(80.4, 1.4, 80.4, 13, 0.45); kit.strip(80.9, 2, 80.9, 13); kit.fence([[66.8, 1], [80.7, 1]], 'white'); kit.strip(67.2, 12.4, 79.6, 12.4); for (const px of [69, 76.4]) small.lampPost(px, 11.9, { h: 2.2, arms: 1, spill: 0.55 });
}

export function hotel(kit, small, signs) {
  const W = '#e8d3a6', L = '#f2e3c0', R = '#8c2b24', win = { light: '#ffcf80', power: 2.5, lit: 0.97, fw: 0.62, fh: 0.62 }, teeth = (x0, z0, x1, z1, y, c = L) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.32), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) kit.box(x0 + (x1 - x0) * (i + 0.5) / n, y, z0 + (z1 - z0) * (i + 0.5) / n, 0.18, 0.24, 0.2, c, { ry, solid: false }); };
  const block = (x0, x1, z0, z1, y0, y1, c = W, cap = L) => { kit.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c); kit.box((x0 + x1) / 2, y1, (z0 + z1) / 2, x1 - x0 + 0.12, 0.1, z1 - z0 + 0.12, cap, { solid: false }); }, glow = (x, y, z, w, d) => { kit.box(x, y, z, w, 0.05, d, '#ffcf82', { solid: false, glow: ['#ff9f36', 1.1] }); kit.lamp(x, y + 0.7, z, '#ffa23e', 1.7, 3.6); };
  // long front with small doors, and the terraces that go up behind it
  block(81.8, 89.2, 10.2, 12.2, 0, 2.5); teeth(81.8, 12.15, 89.2, 12.15, 2.6); block(83.6, 89.2, 7.8, 10.2, 0, 3.5); block(84, 89.2, 5.4, 7.8, 0, 4.6); block(84, 88, 3.2, 5.4, 0, 6.4); teeth(84, 5.35, 88, 5.35, 6.5);
  kit.windows(86.4, 2.62, 10.2, 5.2, 0.82, 's', 11, 1, { ...win, fw: 0.7, fh: 0.86 }); kit.windows(86.6, 3.62, 7.8, 5, 0.9, 's', 6, 1, { ...win, fw: 0.9, fh: 0.8 }); kit.windows(86, 4.75, 5.4, 3.8, 0.75, 's', 3, 1, { ...win, fw: 0.86, fh: 0.84 }); kit.windows(86, 5.6, 5.4, 3.8, 0.6, 's', 4, 1, { ...win, fw: 0.8, fh: 0.7 });
  glow(86.3, 2.6, 10.9, 5.2, 0.8); glow(86.5, 3.6, 8.7, 5, 0.9); glow(86.5, 4.7, 6.4, 5, 0.9); for (const [y, z] of [[2.62, 12], [3.62, 10.05], [4.72, 7.65]]) kit.strip(84.2, z, 89, z, '#ffb24a', 2.6, y);
  for (let i = 0; i < 8; i++) { const x = 82.4 + i * 0.88; kit.box(x, 1.55, 12.22, 0.26, 0.4, 0.04, '#ffe0a4', { solid: false, glow: ['#ffb54e', 1.5] }); } for (const x of [82.6, 84.4, 88.2]) { kit.box(x, 0, 12.22, 0.5, 1.05, 0.05, '#ffdf9f', { solid: false, glow: ['#ffb54e', 1.8] }); kit.lamp(x, 0.8, 12.9, '#ffb14c', 0.9, 2.4); } kit.box(86.4, 0, 12.24, 1.5, 1.9, 0.12, L, { solid: false }); kit.tube(86.4, 1.35, 12.26, 0.42, 0.08, '#7a4a28', { solid: false, n: 24 }); kit.box(86.4, 0, 12.3, 0.84, 1.4, 0.06, '#7a4a28', { solid: false });
  // the plain high side towards the refinery, windows only at the top
  block(89.2, 91.4, 3, 12.2, 0, 4.5); for (const [x, z, w, d] of [[91.3, 9.1, 0.22, 6.2], [90.3, 12.1, 2.2, 0.22], [89.25, 9.1, 0.16, 6.2], [90.3, 9, 2, 0.2]]) kit.box(x, 4.5, z, w, 0.8, d, W, { solid: false }); teeth(91.35, 6, 91.35, 12.2, 5.3); teeth(89.2, 12.15, 91.4, 12.15, 5.3);
  for (const z of [7.5, 10.5]) { kit.box(90.3, 4.6, z, 1.6, 0.05, 2.3, '#ffbf66', { solid: false, glow: ['#ff8a1e', 1.5] }); kit.lamp(90.3, 5.3, z, '#ff9a30', 2, 3); for (let i = 0; i < 6; i++) for (const s of [-0.8, 0.8]) kit.ball(90.3 + s, 4.85, z - 1 + i * 0.4, 0.05, '#fff1cf', { glow: ['#ffcf78', 6] }); }
  for (const z of [4, 6.4, 8.8, 11.2]) kit.lamp(92.6, 2.6, z, '#ffe2b0', 1.1, 4.4); block(88, 91.4, 2.4, 6, 0, 7.4); teeth(88, 5.95, 91.4, 5.95, 7.5); teeth(91.35, 2.4, 91.35, 6, 7.5); kit.windows(90.3, 5.6, 6, 1.7, 1.5, 's', 1, 3, { ...win, fw: 0.94, fh: 0.5 }); kit.windows(88.7, 5.7, 6, 0.9, 0.8, 's', 2, 1, { ...win, fw: 0.76, fh: 0.8 }); kit.windows(91.4, 5.7, 4.2, 3, 1.3, 'e', 4, 1, { ...win, fw: 0.6, fh: 0.7 });
  // the tower on the left with a red roof
  block(81.8, 84, 2.6, 5.4, 0, 7); kit.box(82.9, 7.1, 4, 2.4, 0.42, 3, '#a4392b'); for (const [side, x, z, w] of [['s', 82.9, 5.4, 2], ['e', 84, 4, 2.4], ['w', 81.8, 4, 2.4]]) { kit.windows(x, 5.8, z, w, 0.95, side, 3, 1, { ...win, fw: 0.84, fh: 0.86, power: 3 }); kit.windows(x, 2.7, z, w, 3, side, 3, 4, { ...win, fw: 0.36, fh: 0.42 }); }
  // red fort behind it
  block(84, 88, 1.4, 3.2, 0, 7.9, '#a43c2e', '#b04636'); teeth(84, 3.15, 88, 3.15, 8, '#b04636'); teeth(87.95, 1.4, 87.95, 3.2, 8, '#b04636'); block(89.8, 91.6, 0.6, 2.4, 0, 5.4, R, '#d9d2c8'); teeth(89.8, 2.35, 91.6, 2.35, 5.5, '#d9d2c8'); teeth(91.55, 0.6, 91.55, 2.4, 5.5, '#d9d2c8'); block(88.2, 89.7, 0.5, 1.9, 0, 4.6, '#a4392e', '#b04636'); kit.dome(88.95, 4.7, 1.2, 0.74, 0.8, '#a4392e'); kit.windows(88.95, 2.4, 1.9, 1.2, 1.6, 's', 2, 2, { ...win, power: 3 }); block(81.6, 83.6, 0.7, 2, 0, 4.4, R, '#a4392e'); teeth(81.6, 1.95, 83.6, 1.95, 4.5, R);
  small.hedge(81.6, 13.4, 91, 13.4, 0.34); for (const px of [83, 84.4, 86, 88.6, 90.4]) small.tree(px, 13.1, between(0.6, 0.85));
  // black screen on a pole
  kit.box(92.9, 0, 12.7, 0.75, 3, 0.45, '#121316'); kit.at(92.2, 2.9, 12.75, -0.1, () => { kit.box(0, 0, 0, 5, 2.6, 0.42, '#17181b'); signs.film(0, 1.35, 0.225, 4.2, 2, 0); kit.lamp(0, 1.2, 1.2, '#bfe0ff', 0.9, 3.6); });
}

export function refinery(kit, small) {
  const G = '#19ff3c', S = '#cdd2d6', F = '#7d8489';
  // green light from the floor, light lines
  for (const [x, z, w, d] of [[100.2, 7.2, 13, 12.2], [110, 13, 3, 1]]) kit.sheet(x, 0.035, z, w, d, '#3f9a45', { glow: [G, 0.34], as: 'matte' }); for (let x = 94.8; x < 107; x += 2.4) for (let z = 1.8; z < 13.6; z += 2.4) kit.lamp(x, 0.9, z, G, 0.95, 3.4);
  for (const z of [1.2, 4.4, 10.2]) kit.strip(94.4, z, 105, z, '#fff0c8', 1.6); for (const x of [94.2, 98.4, 103.4]) kit.strip(x, 1.2, x, 13, '#ffd98a', 1.6);
  // tall columns
  const col = (x, z, r, h, o = {}) => { kit.tube(x, 0, z, r * 1.15, 0.35, '#9aa0a5', { n: 28, solid: false }); kit.tube(x, 0.3, z, r, h, S, { n: 40, as: 'metal' }); kit.dome(x, h + 0.3, z, r, r * 0.95, S, { as: 'metal' }); for (let k = 1; k < (o.bands || 4); k++) kit.tube(x, 0.3 + h * k / (o.bands || 4), z, r * 1.03, 0.07, '#a5abb0', { n: 36, solid: false, as: 'metal' }); };
  const cage = (x, z, w, h, n) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kit.bar([x + a * w, 0, z + b * w], [x + a * w, h, z + b * w], 0.05, F); for (let k = 1; k <= n; k++) { const y = h * k / n; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { kit.bar([x + a * w, y, z + b * w], [x + c * w, y, z + d * w], 0.04, F); kit.bar([x + a * w, y - h / n, z + b * w], [x + c * w, y, z + d * w], 0.022, F, { n: 4 }); } } };
  col(100.8, 11.2, 0.68, 6.4); col(98.9, 11.2, 0.68, 6.6); cage(100.8, 11.2, 0.9, 6, 5); cage(98.9, 11.2, 0.9, 6.2, 5); col(104, 11.6, 0.55, 3.6, { bands: 3 }); col(104, 8.2, 0.55, 3.6, { bands: 3 }); cage(104, 11.6, 0.72, 2, 2); cage(104, 8.2, 0.72, 2, 2);
  for (const [x, z] of [[101.2, 8.6], [98.6, 8.4]]) { kit.tube(x, 0, z, 0.72, 7.4, S, { n: 44, as: 'metal' }); kit.tube(x, 7.4, z, 0.8, 0.34, '#b8bdc2', { n: 40, as: 'metal', solid: false }); kit.tube(x, 7.74, z, 0.6, 0.3, S, { n: 36, as: 'metal', solid: false }); for (const y of [1.6, 3.4, 5.2, 6.7]) { kit.tube(x, y - 0.06, z, 1.06, 0.06, '#dfe3e6', { n: 32, solid: false }); ring(kit, x, y, z, 1.04, 0.42, '#eef0f2', 20); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; kit.ball(x + Math.cos(a) * 0.86, y + 0.1, z + Math.sin(a) * 0.86, 0.055, '#fff1d2', { glow: ['#ffcd7c', 8] }); } for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; kit.lamp(x + Math.cos(a) * 1.4, y + 0.5, z + Math.sin(a) * 1.4, '#ffca7a', 0.5, 2.4); } } }
  // chimneys
  for (const [x, z, h, b] of [[96.4, 11.9, 9, 1.6], [96, 8.8, 7.6, 2.4], [96.2, 5, 6, 2]]) { kit.box(x, 0, z, 1.25, b, 1.1, '#cdd3cd'); kit.box(x, b, z, 0.85, b * 0.7, 0.8, '#dfe4df', { solid: false }); const y = b * 1.7; kit.tube(x, y, z, 0.24, h - y, S, { n: 24, as: 'metal', top: 0.8, solid: false }); for (const q of [0.72, 0.95]) { kit.tube(x, y + (h - y) * q, z, 0.42, 0.09, '#dfe3e6', { n: 24, solid: false }); ring(kit, x, y + (h - y) * q + 0.06, z, 0.42, 0.18, '#eef0f2', 12); } kit.ball(x, h + 0.08, z, 0.07, '#ff5a48', { glow: ['#ff2a1a', 6] }); }
  // round tank with a steel crown
  kit.tube(95.9, 0, 2.2, 1.35, 2.5, S, { n: 52, as: 'metal' }); kit.tube(95.9, 2.5, 2.2, 1.38, 0.1, '#dfe3e6', { n: 48, solid: false }); ring(kit, 95.9, 2.6, 2.2, 1.42, 0.6, '#eceef0', 22);
  // lying tanks in a steel frame
  kit.box(100.6, 0, 3.6, 5, 0.12, 4, '#4a4640', { solid: false }); for (const [x, z] of [[99.2, 2.6], [100.6, 2.5], [102, 2.6], [99.8, 4.6], [101.5, 4.6]]) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.72, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); kit.raw(new THREE.CapsuleGeometry(0.42, 1.1, 10, 28).rotateX(PI / 2), m, S, { as: 'metal' }); for (const s of [-0.45, 0.45]) kit.box(x, 0.1, z + s, 0.6, 0.35, 0.14, '#8d9296', { solid: false }); }
  const frame = (x0, x1, z0, z1, h, nx, nz) => { for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * k / nz; kit.bar([x, 0, z], [x, h, z], 0.05, F); if (i < nx) kit.bar([x, h, z], [x0 + (x1 - x0) * (i + 1) / nx, h, z], 0.05, F); if (k < nz) kit.bar([x, h, z], [x, h, z0 + (z1 - z0) * (k + 1) / nz], 0.05, F); if (i < nx) kit.bar([x, h * 0.55, z], [x0 + (x1 - x0) * (i + 1) / nx, h * 0.55, z], 0.035, F); } };
  frame(98.4, 103, 1.6, 5.8, 2.5, 3, 2);
  // pipe racks along the plant, with lit pipes
  for (const [z, y] of [[13, 1.7], [6.6, 1.9], [0.9, 1.5]]) { for (let i = 0; i <= 8; i++) { const x = 94.4 + i * 1.32; kit.bar([x, 0, z - 0.3], [x, y, z - 0.3], 0.045, F); kit.bar([x, 0, z + 0.3], [x, y, z + 0.3], 0.045, F); kit.bar([x, y, z - 0.36], [x, y, z + 0.36], 0.045, F); } for (const [d, r, c] of [[-0.22, 0.09, S], [0, 0.11, S], [0.22, 0.08, '#c0512e']]) kit.bar([94.2, y + 0.12, z + d], [105.2, y + 0.12, z + d], r, c, { n: 12, as: c === S ? 'metal' : 'satin' }); }
  for (const [x, y] of [[105.2, 1.7], [97.4, 1.9]]) for (const d of [-0.2, 0, 0.2]) kit.bar([x + d, y + 0.3, 0.9], [x + d, y + 0.3, 13], 0.08, S, { n: 12, as: 'metal' }); for (const [a, b] of [[[101.2, 5.9, 8.6], [104, 4, 8.2]], [[98.9, 6.4, 11.2], [98.6, 6.9, 8.4]], [[100.8, 2.5, 11.2], [101.2, 2.5, 8.6]]]) kit.bar(a, b, 0.07, S, { n: 10, as: 'metal' });
  // control building in three parts, small halls, fans
  for (const [z, d, h, w] of [[10.7, 3.9, 3.3, 3], [7, 3.5, 3.1, 3], [3.4, 3.7, 2.8, 3]]) { kit.box(107.2, 0, z, w, h, d, '#a3a6ab'); kit.box(107.2, h, z, w + 0.08, 0.12, d + 0.04, '#6e7175', { solid: false }); if (z !== 3.4) kit.windows(107.2 + w / 2, 0.55, z, d * 0.92, h - 0.7, 'e', 4, 2, { fw: 0.74, fh: 0.46, light: '#eef3ff', power: 2.4, lit: 1, frame: '#1b1d21' }); else { kit.windows(107.2 + w / 2, 1.75, z, d * 0.92, 0.75, 'e', 4, 1, { fw: 0.74, fh: 0.7, light: '#eef3ff', power: 2.4, lit: 1, frame: '#1b1d21' }); kit.box(108.72, 0.1, z, 0.05, 1.5, 3, '#15161a', { solid: false }); for (const s of [-0.75, 0.75]) { kit.raw(new THREE.TorusGeometry(0.5, 0.06, 8, 30).rotateY(PI / 2), new THREE.Matrix4().makeTranslation(108.78, 0.85, z + s), '#70757a'); for (let b = 0; b < 3; b++) kit.box(108.78, 0.8, z + s, 0.03, 0.1, 0.9, '#5a5f64', { rx: b * PI / 3, solid: false }); } } }
  for (const z of [2.6, 4.2, 6.2]) { kit.tube(106.4, 3.0, z, 0.5, 0.2, '#7b1f20', { n: 26, solid: false }); kit.tube(106.4, 3.2, z, 0.42, 0.03, '#b8332b', { n: 26, solid: false, glow: ['#ff2a1a', 0.8] }); for (let b = 0; b < 3; b++) kit.box(106.4, 3.23, z, 0.8, 0.03, 0.1, '#1c1012', { ry: b * PI / 3 + z, solid: false }); kit.tube(106.4, 3.22, z, 0.1, 0.07, '#26181a', { n: 14, solid: false }); }
  for (const z of [10.4, 4]) { kit.box(110.1, 0, z, 1.5, 1.5, 3.6, '#b3b2ab'); kit.box(110.1, 1.5, z, 1.65, 0.12, 3.75, '#6e7175', { solid: false }); kit.box(110.87, 0.35, z, 0.05, 0.75, 3.1, '#f2f6ff', { solid: false, glow: ['#e6eeff', 2.6] }); for (let i = 0; i < 22; i++) kit.box(110.91, 0.35, z - 1.5 + i * 0.143, 0.04, 0.75, 0.05, '#8e9094', { solid: false }); kit.lamp(111.4, 0.8, z, '#e2ebff', 0.55, 2.4); }
  for (const z of [7.3, 1.5]) { kit.lattice(109.3, 0, z, 0.5, 3.4, 0.5, '#dfe4ee', { r: 0.035, steps: 5 }); kit.tube(109.3, 3.4, z, 0.36, 0.6, '#dfe4ee', { n: 4, top: 0.05, solid: false }); }
  for (const [x, z] of [[96.8, 13.4], [97.6, 1.4], [105.6, 13.2]]) small.lampPost(x, z, { h: 3.4, arms: 1, light: '#ffe0a6', power: 7, spill: 1.2, ry: 0 });
  kit.fence([[111.5, 13.7], [111.5, 0.7]], 'steel'); kit.strip(111, 13.4, 111, 1, '#fff2d8', 2.4); for (const [a, b, c, d] of [[109, 13.2, 111, 13.4], [109, 12.6, 109, 13.2]]) kit.strip(a, b, c, d, '#ffffff', 2.4); kit.fence([[93.7, 0.7], [93.7, 13.7]], 'white'); kit.fence([[93.7, 0.7], [111.4, 0.7]], 'white'); small.car(94.4, 7, PI / 2, '#d2d5d8');
}
