/* The ground of the table: roads, lanes, pavements, grass and yards. All flat, all sharp from close by. */
import * as THREE from 'three';

export const ROAD = { x0: 53.4, x1: 111.9, z: 17.6, gap: 3.6 };
const PI = Math.PI;

export function ground(kit, small) {
  const layer = (n) => 0.004 + n * 0.007;
  const area = (x0, z0, x1, z1, colour, n, as) => kit.sheet((x0 + x1) / 2, layer(n), (z0 + z1) / 2, x1 - x0, z1 - z0, colour, { as });
  const slab = (x0, z0, x1, z1, colour) => kit.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.09, z1 - z0, colour, { solid: false, as: 'pave' });   // raised pavement
  const lawn = (x0, z0, x1, z1) => kit.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, '#5d8a32', { solid: false, as: 'grass' });
  const line = (points, w, colour = '#f4f4f2', n = 3, dash = 0, space = 0) => {               // painted line, with dashes if wanted
    let left = dash, on = true;
    for (let i = 1; i < points.length; i++) {
      let [ax, az] = points[i - 1]; const [bx, bz] = points[i], dir = Math.atan2(bz - az, bx - ax); let l = Math.hypot(bx - ax, bz - az);
      while (l > 1e-4) { const s = dash ? Math.min(l, left) : l; if (on) { const c = [ax + Math.cos(dir) * s / 2, az + Math.sin(dir) * s / 2]; kit.box(c[0], layer(n), c[1], s + (dash ? 0 : w * 0.4), 0.004, w, colour, { ry: -dir, solid: false, as: 'paint' }); } ax += Math.cos(dir) * s; az += Math.sin(dir) * s; l -= s; if (dash) { left -= s; if (left < 1e-4) { on = !on; left = on ? dash : space; } } }
    }
  };
  // everything is asphalt first
  area(0.4, 0.4, 111.9, 35.6, '#3a3d43', 0, 'road');
  // main road
  const { x0, x1, z, gap } = ROAD;
  area(x0, z - gap, x1, z + gap, '#32353b', 1, 'road'); kit.box((x0 + 3 + x1) / 2, 0, z, x1 - x0 - 3.6, 0.13, 1.1, '#5a6b34', { solid: false, as: 'grass' }); for (const s of [-1, 1]) kit.box((x0 + 3 + x1) / 2, 0, z + s * 0.6, x1 - x0 - 3.4, 0.16, 0.1, '#d9d8d2', { solid: false });
  for (const s of [-1, 1]) { line([[x0 + 1, z + s * 2.15], [x1, z + s * 2.15]], 0.075, '#f4f4f2', 3, 0.75, 0.6); line([[x0 + 3, z + s * 0.8], [x1, z + s * 0.8]], 0.05); line([[67, z + s * (gap - 0.18)], [x1, z + s * (gap - 0.18)]], 0.05); }
  // airport apron
  area(0.4, 0.4, 5, 35.6, '#45484d', 1, 'road'); for (const px of [1.1, 1.9, 2.7]) line([[px, 1], [px, 25]], 0.09, '#f4f4f2', 3, 0.5, 0.35); line([[0.8, 26], [9.2, 26]], 0.1); for (let i = 0; i < 7; i++) kit.box(3.4, layer(3), 27 + i * 0.7, 1.7, 0.004, 0.36, '#f4f4f2', { solid: false, as: 'paint' }); lawn(5.2, 22.8, 9.3, 25.4); area(9.8, 31.4, 21.4, 35.6, '#565a60', 1, 'road'); slab(5, 32.4, 21.4, 33.2, '#c9c5bd');
  // inside and around the metro loop
  area(21.4, 0.6, 28.4, 35.6, '#d8c7bb', 1, 'pave'); area(28.4, 0.6, 53.2, 35.6, '#cbb9ac', 1, 'pave'); lawn(28.6, 5, 43.5, 6.9); lawn(28.4, 13.6, 30.4, 24.6); lawn(37, 32.8, 43.4, 35.3); lawn(44.6, 32.8, 51, 35.3); lawn(38.4, 14.3, 44.6, 16.2); lawn(28.6, 32.8, 35.6, 35.3); area(29.4, 24.7, 50.2, 32.2, '#54575d', 2, 'road'); area(43.6, 12.6, 50, 19, '#b9aba0', 2, 'pave');
  line([[30, 31], [50, 31]], 0.06, '#f4f4f2', 4, 0.6, 0.5); for (let i = 0; i < 6; i++) line([[30, 7.6 + i * 1.05], [31.9, 7.6 + i * 1.05]], 0.05, '#ffffff', 3); for (let i = 0; i < 5; i++) line([[22, 4.4 + i * 1.4], [24.3, 4.4 + i * 1.4]], 0.05, '#ffffff', 3);
  // toll plaza: glossy, the lanes bend from the main road to the road in front of the smart home
  area(53.4, 21.2, 67.3, 35.6, '#464c5c', 2, 'wet'); for (let k = 0; k < 7; k++) { const a = 2.6 + k * 1.72, b = 1.7 + k * 0.86, p = []; for (let i = 0; i <= 80; i++) { const v = -PI / 2 - PI * i / 80; p.push([67.4 + Math.cos(v) * a, 28.3 + Math.sin(v) * b]); } line(p.filter(q => Math.abs(q[1] - 28.4) > 2.9 || k % 2 === 0 || true), 0.085, '#ffffff', 4, 0.34, 0.24); }
  // smart home
  area(67.3, 21.2, 84.6, 35.6, '#3f4349', 2, 'road'); area(67.4, 22.3, 84.4, 33.4, '#cfa99b', 3, 'pave'); slab(69.2, 31.8, 76.4, 33.4, '#dcb3a4'); slab(78.9, 31.8, 82.3, 33.4, '#dcb3a4'); area(76.5, 31.7, 78.8, 33.5, '#4a4d53', 4, 'road'); lawn(82.4, 22.4, 84.1, 33.2); lawn(67.6, 26.2, 69.1, 33); lawn(66.6, 21.4, 83.9, 22.3); line([[67.4, 34.5], [84.6, 34.5]], 0.06, '#f4f4f2', 4, 0.6, 0.5);
  // water and sewage
  area(84.6, 21.2, 101.4, 28.8, '#6d6558', 2, 'pave'); area(84.6, 28.8, 101.4, 35.6, '#c79a5e', 2, 'pave'); area(84.4, 26.2, 85.6, 35.4, '#4a4b4e', 3, 'road');
  // power and substation
  area(101.4, 21.2, 111.9, 35.6, '#a9a29a', 2, 'pave'); area(108, 21.2, 111.9, 22.1, '#c3beb8', 3, 'pave'); area(101.8, 31.4, 108, 35.2, '#b59a78', 3, 'pave');
  // dome building, red and white building, hotel, refinery
  area(53.4, 0.6, 66.5, 14, '#c9bda9', 2, 'pave'); lawn(54.1, 11.3, 58.1, 12.9); lawn(61.5, 11.3, 65.7, 12.9); lawn(54, 1.1, 66.2, 3.2); area(53.6, 13.05, 66.5, 14, '#3f4349', 3, 'road'); area(54, 10.2, 66.2, 11.2, '#55585e', 3, 'road');
  area(66.5, 0.6, 81.2, 14, '#8f8c8a', 2, 'pave'); area(67, 10, 80, 12.3, '#4a4d53', 3, 'road'); lawn(67, 12.45, 79.9, 13.9); lawn(79.9, 1.1, 80.8, 13.9); for (let i = 0; i < 7; i++) line([[67.75 + i * 0.95, 10.4], [67.75 + i * 0.95, 12]], 0.05, '#ffffff', 4); for (let i = 0; i < 6; i++) line([[78.5, 2.85 + i * 1.1], [79.85, 2.85 + i * 1.1]], 0.05, '#ffffff', 4);
  area(81.2, 0.6, 93.6, 14, '#a08c70', 2, 'pave'); lawn(81.4, 12.8, 91.4, 13.9); area(91.7, 0.6, 93.6, 14, '#55575b', 3, 'road'); area(93.6, 0.6, 111.9, 14, '#6f7671', 2, 'pave'); area(105.6, 0.8, 111.9, 13.9, '#777a80', 3, 'pave');
}
