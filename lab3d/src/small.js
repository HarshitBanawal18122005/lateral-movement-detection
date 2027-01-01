/* Small things that stand everywhere: trees, hedges, cars, lamps, figures. */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rand, between } from './kit.js';

const lumps = [0, 1, 2, 3].map(seed => {
  let g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 7 + seed * 3) * Math.sin(v.y * 8 + seed) * Math.sin(v.z * 7.5 - seed) * 0.32 + (rand() - 0.5) * 0.26; v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
});
const GREENS = ['#668f38', '#76a040', '#588235', '#8ba946', '#62893a'], AUTUMN = ['#7d5a33', '#87432f', '#97803a', '#6b3a30'];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const leaves = [0, 1, 2, 3, 4].map(() => {                          // small leaves on a ball, their light follows the ball so that the tree looks full
  const n = 210, pos = [], nor = [], idx = [], a = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    a.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); const r = between(0.8, 1.13); u.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(a).normalize(); v.copy(a).cross(u).addScaledVector(a, between(-0.7, 0.7)).normalize(); const s = between(0.09, 0.17), base = pos.length / 3;
    for (const [e, f] of [[-0.62, 0], [0, -1], [0.62, 0], [0, 1]]) { q.copy(a).multiplyScalar(r).addScaledVector(u, e * s).addScaledVector(v, f * s); pos.push(q.x, q.y, q.z); nor.push(a.x + (rand() - 0.5) * 0.5, a.y + 0.2 + (rand() - 0.5) * 0.5, a.z + (rand() - 0.5) * 0.5); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
});
const shade = new THREE.Color();
const lump = (kit, x, y, z, w, h, colour) => {
  M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rand() * 6, rand() * 6, rand() * 6)), new THREE.Vector3(w * 0.9, h * 0.9, w * 0.9)); kit.raw(lumps[Math.floor(rand() * 4)], M, shade.set(colour).multiplyScalar(0.5).getStyle(), { as: 'leaf' });
  M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(w, h, w)); kit.raw(leaves[Math.floor(rand() * 5)], M, colour, { as: 'leaf' });
};

export function makeSmall(kit) {
  const s = {
    tree(x, z, size = 1, y = 0, o = {}) {
      const list = o.autumn || rand() < 0.1 ? AUTUMN : GREENS, h = (size *= 0.82) * between(1.7, 2.3), c = list[Math.floor(rand() * list.length)];
      kit.tube(x, y, z, 0.07 * size, h * 0.62, '#6d4f36', { n: 6, solid: false });
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + rand(), r = size * 0.27; lump(kit, x + Math.cos(a) * r, y + h * between(0.6, 0.95), z + Math.sin(a) * r, size * between(0.4, 0.56), size * between(0.4, 0.56), new THREE.Color(c).offsetHSL(0, 0, between(-0.05, 0.05)).getStyle()); }
      lump(kit, x, y + h * 1.02, z, size * 0.42, size * 0.42, c);
    },
    /* a line of bushes between two points */
    hedge(ax, az, bx, bz, size = 0.5, o = {}) {
      const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / (size * 0.95)));
      for (let i = 0; i <= n; i++) { const c = rand() < (o.autumn ?? 0.22) ? AUTUMN[Math.floor(rand() * 4)] : GREENS[Math.floor(rand() * 5)], k = size * between(0.75, 1.15); lump(kit, ax + (bx - ax) * i / n + between(-0.12, 0.12), (o.y || 0) + k * 0.6, az + (bz - az) * i / n + between(-0.12, 0.12), k * 0.75, k * 0.8, c); }
    },
    car(x, z, ry, colour, y = 0, o = {}) { kit.at(x, y, z, ry, () => carShape(kit, colour, o), o.size || 0.8); },
    /* street lamp with two arms, as on the main road */
    lampPost(x, z, o = {}) {
      const h = o.h || 3.3, c = '#e6e9ec', arms = o.arms ?? 2, ry = o.ry || 0;
      kit.at(x, 0, z, ry, () => {
        kit.tube(0, 0, 0, 0.052, h, c, { n: 8, solid: false, top: 0.6 }); kit.tube(0, 0, 0, 0.09, 0.3, '#b9bdc2', { n: 8, solid: false });
        for (const side of arms === 2 ? [-1, 1] : [1]) { kit.bar([0, h - 0.25, 0], [0, h + 0.08, side * 0.55], 0.028, c); kit.bar([0, h + 0.08, side * 0.55], [0, h + 0.02, side * 1.05], 0.028, c); kit.box(0, h - 0.03, side * 1.12, 0.12, 0.05, 0.26, '#ffffff', { solid: false, glow: [o.light || '#fff4e0', o.power || 5] }); kit.lamp(0, h - 1.3, side * 1.25, o.light || '#fff0d8', o.spill || 0.8, o.reach || 5.2); }
      });
    },
    /* flood light on a steel mast, as in the sewage plant */
    flood(x, z, h = 4.4, o = {}) {
      kit.lattice(x, 0, z, 0.36, h, 0.36, '#d8d4cb', { r: 0.028, steps: 8 });
      kit.box(x, h, z, 1.3, 0.22, 0.5, '#fff6e6', { solid: false, glow: [o.light || '#ffcf8a', 6] }); kit.lamp(x, h - 0.4, z, o.light || '#ffb866', 2.6, 8);
    },
    figure(x, z, colour, ry = 0, y = 0) { kit.box(x, y, z, 0.2, 0.4, 0.16, '#3b3f4a', { ry, solid: false }); kit.box(x, y + 0.4, z, 0.27, 0.42, 0.17, colour, { ry, solid: false }); kit.ball(x, y + 0.95, z, 0.12, '#c99572'); },
  };
  return s;
}

const outline = new THREE.Shape(); outline.moveTo(-0.86, 0.16); outline.lineTo(-0.87, 0.36); outline.quadraticCurveTo(-0.85, 0.44, -0.7, 0.46); outline.lineTo(0.42, 0.46); outline.quadraticCurveTo(0.8, 0.42, 0.87, 0.32); outline.lineTo(0.87, 0.16); outline.closePath();
const cabin = new THREE.Shape(); cabin.moveTo(-0.68, 0.44); cabin.quadraticCurveTo(-0.52, 0.72, -0.3, 0.74); cabin.lineTo(0.08, 0.73); cabin.quadraticCurveTo(0.28, 0.7, 0.5, 0.44); cabin.closePath();
const cut = (shape, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -depth / 2); return g; };
const BODY = cut(outline, 0.62, 0.05), CABIN = cut(cabin, 0.5, 0.04), ROOF = new THREE.BoxGeometry(0.42, 0.04, 0.5).translate(-0.12, 0.775, 0), WHEEL = new THREE.CylinderGeometry(0.17, 0.17, 0.13, 14).rotateX(Math.PI / 2), I = new THREE.Matrix4();
export function carShape(kit, colour, o = {}) {
  kit.raw(BODY, I.identity(), colour, { as: 'satin' }); kit.raw(CABIN, I.identity(), '#11161d', { as: 'glass' }); kit.raw(ROOF, I.identity(), colour, { as: 'satin' });
  for (const x of [-0.54, 0.54]) for (const z of [-0.32, 0.32]) kit.raw(WHEEL, I.makeTranslation(x, 0.17, z), '#17181b');
  for (const z of [-0.24, 0.24]) { kit.box(0.9, 0.3, z, 0.03, 0.08, 0.16, '#fffdf2', { solid: false, glow: ['#fff0cf', o.lights === false ? 0 : 3] }); kit.box(-0.905, 0.32, z, 0.03, 0.07, 0.16, '#d8242a', { solid: false, glow: ['#ff2a20', o.lights === false ? 0 : 1.6] }); }
  if (o.ambulance) { kit.box(-0.2, 0.44, 0, 1.1, 0.5, 0.66, '#f6f7f8', { solid: false }); kit.box(-0.2, 0.6, 0, 1.12, 0.1, 0.68, '#d43a34', { solid: false }); kit.box(0.1, 0.95, 0, 0.14, 0.1, 0.5, '#5aa0ff', { solid: false, glow: ['#3f8cff', 3] }); }
  if (o.jeep) { kit.box(-0.15, 0.44, 0, 1.15, 0.46, 0.7, colour, { solid: false }); kit.box(-0.15, 0.62, 0, 0.95, 0.2, 0.73, '#10151b', { solid: false }); }
}
