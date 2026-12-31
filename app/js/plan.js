/* The plan of the city: where every computer stands and what its building looks like.
   1 unit is 10 metres. A building is a list of parts (boxes, cylinders, gable roofs).
   The height of a part is stored as a share of the building's height plus a fixed
   number, so heights can change without building the parts again.

   The design of a building has no meaning. Only its height does: how many people use the computer. */
'use strict';

const SHAPE = { box: 0, round: 1, gable: 2, leaf: 3 };
const MAT = { glass: 0, stone: 1, flats: 2, plain: 3, crown: 4, low: 5, roof: 6, shop: 7, braced: 8, car: 9, leaf: 10, mast: 11, slab: 12 };

function planCity({ people, firstDay, redTeam }) {
  const count = people.length;
  let seed = 11;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const between = (a, b) => a + (b - a) * random();
  const choose = list => list[Math.floor(random() * list.length)];

  // ---------- Streets and blocks ----------
  const NX = 35, NZ = 40, BLOCK_W = 5, BLOCK_D = 4.4;
  const lines = (n, size) => {
    const start = [], roads = [];
    let at = 0;
    for (let i = 0; i < n; i++) {
      const wide = i % 5 === 2 ? 1.8 : 0.95;
      roads.push({ mid: at + wide / 2, half: wide / 2 });
      at += wide;
      start.push(at);
      at += size;
    }
    roads.push({ mid: at + 0.475, half: 0.475 });
    const shift = (at + 0.95) / 2;
    return { start: start.map(v => v - shift), roads: roads.map(r => ({ ...r, mid: r.mid - shift })), size: at + 0.95 };
  };
  const X = lines(NX, BLOCK_W), Z = lines(NZ, BLOCK_D);
  const blocks = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x = X.start[i] + BLOCK_W / 2, z = Z.start[j] + BLOCK_D / 2;
    const far = Math.pow(Math.pow(Math.abs(x) / 100, 2.5) + Math.pow(Math.abs(z) / 108, 2.5), 0.4);
    blocks.push({ i, j, x, z, far, use: null, lots: [] });
  }
  const blockAt = (i, j) => blocks[i * NZ + j];

  const x = new Float32Array(count), z = new Float32Array(count), w = new Float32Array(count), d = new Float32Array(count);
  const kind = new Array(count);
  const place = (c, px, pz, pw, pd, k) => { x[c] = px; z[c] = pz; w[c] = pw; d[c] = pd; kind[c] = k; };

  const order = [...people.keys()].sort((a, b) => people[b] - people[a] || a - b);
  const towers = order.filter(c => people[c] >= 100), middle = order.filter(c => people[c] >= 10 && people[c] < 100);
  const small = order.filter(c => people[c] < 10);

  // parks
  for (const [i, j] of [[20, 22], [21, 22], [20, 23], [21, 23], [20, 24], [21, 24]]) blockAt(i, j).use = 'park';
  const spare = blocks.filter(b => b.far < 0.93 && !b.use);
  for (let n = 0; n < 24; n++) choose(spare).use ??= 'park';

  const nearestFree = (px, pz) => {
    let best = null, low = Infinity;
    for (const b of blocks) if (!b.use) { const s = (b.x - px) ** 2 + (b.z - pz) ** 2; if (s < low) { low = s; best = b; } }
    return best;
  };
  // the busiest computers form the centre, with two smaller districts beside it
  const districts = [[0, 0], [0, 0], [0, 0], [-37, -26], [40, 18]];
  towers.forEach((c, n) => {
    const p = people[c], [cx, cz] = p >= 1000 ? [0, 0] : choose(districts), spread = p >= 5000 ? 13 : p >= 1000 ? 19 : 15;
    const b = nearestFree(cx + bell() * spread * 1.1, cz + bell() * spread);
    b.use = 'tower';
    place(c, b.x, b.z, BLOCK_W - 0.5, BLOCK_D - 0.5, 'tower');
  });
  let open = null;
  for (const c of middle) {
    if (!open || open.lots.length === 4) {
      open = nearestFree(bell() * 40, bell() * 42);
      open.use = 'middle';
    }
    const n = open.lots.push(c) - 1;
    place(c, open.x + (n % 2 ? 1.22 : -1.22), open.z + (n > 1 ? 1.07 : -1.07), 2.1, 1.8, 'middle');
  }
  const lotsLeft = blocks.filter(b => !b.use).sort((a, b) => a.far + random() * 0.02 - b.far).slice(0, Math.ceil(small.length / 20));
  const lots = [];
  for (const b of lotsLeft) {
    b.use = 'small';
    for (let a = 0; a < 5; a++) for (let e = 0; e < 4; e++) lots.push([b.x + (a - 2) * 0.985, b.z + (e - 1.5) * 1.07]);
  }
  const ranked = small.map(c => ({ c, at: -people[c] * 0.13 + random() * 1.1 + Math.max(0, firstDay[c] - 12) * 0.13 })).sort((a, b) => a.at - b.at);
  ranked.forEach(({ c }, n) => place(c, lots[n][0], lots[n][1], 0.78, 0.86, 'small'));

  // the attack computers are hardly used, so they stand near the edge, one on each side
  const wishes = [[-1, 0, 30], [1, 0, -30], [0, -1, -30], [0, 1, 30]];
  redTeam.forEach((c, n) => {
    if (kind[c] !== 'small') return;
    const [sx, sz, along] = wishes[n % 4];
    let best = c, value = -Infinity;
    for (const { c: o } of ranked) {
      if (firstDay[o] > 8 || redTeam.includes(o)) continue;
      const out = sx ? x[o] * sx : z[o] * sz, side = sx ? z[o] : x[o], v = -Math.abs(out - 82) - Math.abs(side - along) * 0.8;
      if (v > value) { value = v; best = o; }
    }
    [x[c], x[best]] = [x[best], x[c]]; [z[c], z[best]] = [z[best], z[c]];
  });

  // ---------- Parts ----------
  const parts = [[], [], [], []];
  // y as [share, plus] for the bottom and the top
  const add = (shape, c, px, pz, pw, pd, y0, y1, mat, { turn = 0, tint = 0, taper = 1, slope = 0, flag = 0, s = random() } = {}) =>
    parts[shape].push(px, pz, pw, pd, y0[0], y0[1], y1[0], y1[1], c, mat, (Math.floor(s * 997) + 0.5) / 997, turn, tint, taper, slope, flag);
  const GROUND = [0, 0], ROOF = [1, 0];
  const box = (...a) => add(SHAPE.box, ...a), round = (...a) => add(SHAPE.round, ...a);

  function machines(c, px, pz, pw, pd, top, n) {
    for (let i = 0; i < n; i++) {
      const mw = between(0.12, 0.34), md = between(0.12, 0.34);
      box(c, px + (random() - 0.5) * (pw - mw - 0.15), pz + (random() - 0.5) * (pd - md - 0.15), mw, md, top, [top[0], top[1] + between(0.07, 0.2)], MAT.plain, { tint: 3 });
    }
  }
  const mast = (c, px, pz, top, high) => {
    box(c, px, pz, 0.16, 0.16, top, [top[0], top[1] + high * 0.45], MAT.mast);
    box(c, px, pz, 0.07, 0.07, [top[0], top[1] + high * 0.45], [top[0], top[1] + high], MAT.mast, { flag: 1 });
  };

  const designs = [
    function deco(c, px, pz, s, t) {
      const steps = [[3.5, 3.3, 0, 0.36], [2.95, 2.75, 0.36, 0.58], [2.4, 2.25, 0.58, 0.76], [1.8, 1.7, 0.76, 0.88], [1.2, 1.15, 0.88, 0.955], [0.7, 0.66, 0.955, 1]];
      for (const [a, b, from, to] of steps) box(c, px, pz, a, b, [from, 0], [to, 0], MAT.stone, { tint: t, flag: from ? 1 : 0, s });
      mast(c, px, pz, ROOF, 4.2);
    },
    function slab(c, px, pz, s, t) {
      box(c, px, pz, 3.5, 2.5, GROUND, [0.965, 0], MAT.glass, { tint: t, s });
      box(c, px, pz, 2.9, 3.1, GROUND, [0.965, 0], MAT.glass, { tint: t, s });
      for (const y of [0.32, 0.655]) box(c, px, pz, 3.56, 3.16, [y, 0], [y, 0.42], MAT.plain, { tint: 2 });
      box(c, px, pz, 2.7, 2.3, [0.965, 0], ROOF, MAT.crown, { tint: t });
      machines(c, px, pz, 2.4, 2, ROOF, 4);
    },
    function tapered(c, px, pz, s, t) {
      box(c, px, pz, 3.6, 3.4, GROUND, [0.93, 0], MAT.glass, { tint: t, taper: 0.6, s });
      box(c, px, pz, 2.16, 2.04, [0.93, 0], ROOF, MAT.crown, { tint: t, taper: 0.72 });
      mast(c, px, pz, ROOF, 5);
    },
    function cylinder(c, px, pz, s, t) {
      round(c, px, pz, 3.4, 3.4, GROUND, [0.9, 0], MAT.glass, { tint: t, s });
      round(c, px, pz, 2.7, 2.7, [0.9, 0], [0.965, 0], MAT.glass, { tint: t, s });
      round(c, px, pz, 2.1, 2.1, [0.965, 0], ROOF, MAT.crown, { tint: t });
      machines(c, px, pz, 1.2, 1.2, ROOF, 3);
    },
    function twins(c, px, pz, s, t) {
      box(c, px - 1.02, pz, 1.55, 3.2, GROUND, ROOF, MAT.glass, { tint: t, s });
      box(c, px + 1.02, pz, 1.55, 3.2, GROUND, [0.86, 0], MAT.glass, { tint: t, s: s * 0.7 + 0.1 });
      box(c, px, pz, 0.6, 2.2, GROUND, [0.8, 0], MAT.plain, { tint: 2 });
      box(c, px, pz, 0.7, 1.5, [0.5, 0], [0.5, 0.8], MAT.glass, { tint: t, flag: 2 });
      machines(c, px - 1.02, pz, 1.4, 3, ROOF, 4); machines(c, px + 1.02, pz, 1.4, 3, [0.86, 0], 4);
      mast(c, px - 1.02, pz + 0.9, ROOF, 2.6);
    },
    function twist(c, px, pz, s, t) {
      const n = 26;
      for (let i = 0; i < n; i++) box(c, px, pz, 2.75 - i * 0.018, 2.75 - i * 0.018, [i / n * 0.97, 0], [(i + 1) / n * 0.97, 0], MAT.glass, { tint: t, turn: i * 0.062, s });
      box(c, px, pz, 2, 2, [0.97, 0], ROOF, MAT.crown, { tint: t, turn: n * 0.062 });
    },
    function braced(c, px, pz, s, t) {
      box(c, px, pz, 3.35, 3.35, GROUND, [0.96, 0], MAT.braced, { tint: t, taper: 0.74, s });
      box(c, px, pz, 2.3, 2.3, [0.96, 0], ROOF, MAT.plain, { tint: 2 });
      mast(c, px - 0.6, pz, ROOF, 4.6); mast(c, px + 0.6, pz, ROOF, 3.8);
    },
    function slanted(c, px, pz, s, t) {
      box(c, px, pz, 3.2, 3, GROUND, ROOF, MAT.glass, { tint: t, slope: 2.6, s });
      box(c, px - 1.25, pz, 0.9, 3.3, GROUND, [0.8, 0], MAT.stone, { tint: 1, s });
    },
    function bundle(c, px, pz, s, t) {
      const tops = [1, 0.72, 0.88, 0.6, 1, 0.8, 0.5, 0.9, 0.66];
      for (let i = 0; i < 9; i++) {
        const qx = px + (i % 3 - 1) * 1.1, qz = pz + (Math.floor(i / 3) - 1) * 1.05;
        box(c, qx, qz, 1.1, 1.05, GROUND, [tops[i], 0], MAT.glass, { tint: t, s: s * 0.5 + i * 0.05 });
        if (tops[i] === 1) mast(c, qx, qz, ROOF, 3.4);
      }
    },
    function balconies(c, px, pz, s, t) {
      box(c, px, pz, 3.2, 2.1, GROUND, [0.97, 0], MAT.flats, { tint: 1, s });
      box(c, px, pz, 2.2, 2.7, GROUND, ROOF, MAT.flats, { tint: 1, s: s * 0.8 });
      machines(c, px, pz, 2, 2.2, ROOF, 5);
    },
  ];

  let n = 0;
  for (const c of towers) {
    const px = x[c], pz = z[c], s = random(), big = people[c] >= 1000;
    const design = big ? designs[[0, 1, 5, 3, 2, 6, 8, 4, 7][n % 9]] : designs[Math.floor(random() * designs.length)];
    n++;
    box(c, px, pz, 4.5, 3.9, GROUND, [0, Math.min(1.15, 0.18 * 6)], MAT.shop, { tint: choose([0, 1, 4]) });
    if (random() < 0.5) box(c, px, pz, 4, 3.6, [0, 1.08], [0, 1.6], MAT.stone, { tint: 1 });
    design(c, px, pz, s, Math.floor(random() * 4));
  }

  for (const c of middle) {
    const px = x[c], pz = z[c], s = random(), t = Math.floor(random() * 6), m = choose([MAT.stone, MAT.stone, MAT.flats, MAT.glass]), form = random();
    const turn = random() < 0.5 ? 1 : -1;
    if (form < 0.3) {
      box(c, px, pz, 2.1, 1.8, GROUND, [0.72, 0], m, { tint: t, s });
      box(c, px, pz, 1.6, 1.35, [0.72, 0], ROOF, m, { tint: t, s });
      machines(c, px, pz, 1.4, 1.1, ROOF, 3);
    } else if (form < 0.6) {
      box(c, px - 0.65 * turn, pz, 0.8, 1.8, GROUND, ROOF, m, { tint: t, s });
      box(c, px + 0.4 * turn, pz - 0.5, 1.3, 0.8, GROUND, [0.8, 0], m, { tint: t, s });
      machines(c, px - 0.65 * turn, pz, 0.7, 1.6, ROOF, 3); machines(c, px + 0.4 * turn, pz - 0.5, 1, 0.6, [0.8, 0], 2);
    } else if (form < 0.8) {
      box(c, px, pz, 2.1, 1.8, GROUND, [0, 0.55], MAT.shop, { tint: t });
      box(c, px, pz, 1.5, 1.5, GROUND, ROOF, m, { tint: t, s });
      machines(c, px, pz, 1.3, 1.2, ROOF, 4);
    } else {
      box(c, px, pz, 2, 1.7, GROUND, ROOF, m, { tint: t, s });
      machines(c, px, pz, 1.8, 1.4, ROOF, 5);
      if (random() < 0.5) round(c, px + 0.55, pz + 0.4, 0.42, 0.42, ROOF, [1, 0.42], MAT.plain, { tint: 5 });
    }
  }

  for (const { c } of ranked) {
    const px = x[c] + (random() - 0.5) * 0.08, pz = z[c] + (random() - 0.5) * 0.1, t = Math.floor(random() * 6), s = random(), form = random();
    if (people[c] < 3 && form < 0.75) {                // a house
      const across = random() < 0.5, a = between(0.5, 0.62), b = between(0.62, 0.78), hw = across ? b : a, hd = across ? a : b;
      box(c, px, pz, hw, hd, GROUND, [0.62, 0], MAT.low, { tint: t, s });
      add(SHAPE.gable, c, px, pz, (across ? hd : hw) * 1.12, (across ? hw : hd) * 1.08, [0.62, 0], ROOF, MAT.roof, { tint: Math.floor(random() * 4), turn: across ? Math.PI / 2 : 0 });
      if (random() < 0.4) box(c, px + hw * 0.25, pz + hd * 0.2, 0.08, 0.08, [0.7, 0], [1, 0.05], MAT.plain, { tint: 4 });
    } else if (form < 0.45) {                          // two wings
      box(c, px - 0.18, pz, 0.38, 0.8, GROUND, ROOF, MAT.low, { tint: t, s });
      box(c, px + 0.17, pz - 0.2, 0.36, 0.4, GROUND, [0.78, 0], MAT.low, { tint: t, s });
      machines(c, px - 0.18, pz, 0.34, 0.7, ROOF, 1);
    } else {                                           // a small office
      const a = between(0.6, 0.76), b = between(0.66, 0.84);
      box(c, px, pz, a, b, GROUND, form < 0.7 ? ROOF : [0.8, 0], MAT.low, { tint: t, s });
      if (form >= 0.7) box(c, px, pz, a * 0.66, b * 0.66, [0.8, 0], ROOF, MAT.low, { tint: t, s });
      machines(c, px, pz, a * 0.6, b * 0.6, ROOF, random() < 0.6 ? 1 : 2);
    }
  }

  // ---------- Trees and cars (only for the look, they mean nothing) ----------
  const NOBODY = 16383;                                // a place in the height table that is always there
  const tree = (px, pz, size, park = 0) => add(SHAPE.leaf, NOBODY, px, pz, size, size, [0, size * 0.18], [0, size * between(1.15, 1.5)], MAT.leaf, { tint: Math.floor(random() * 3), flag: park });
  for (const b of blocks) {
    if (!b.use) continue;
    if (b.use === 'park') {
      const many = 34;
      for (let i = 0; i < many; i++) tree(b.x + (random() - 0.5) * (BLOCK_W + 0.2), b.z + (random() - 0.5) * (BLOCK_D + 0.2), between(0.34, 0.62), 1);
      continue;
    }
    const chance = b.use === 'small' ? 0.42 : 0.6;
    for (let a = 0; a < 4; a++) for (const side of [-1, 1]) if (random() < chance) tree(b.x + (a - 1.5) * 1.25, b.z + side * (BLOCK_D / 2 + 0.06), between(0.2, 0.34));
    if (b.use === 'small') for (let a = 0; a < 3; a++) tree(b.x + (Math.floor(random() * 4) - 1.5) * 0.985, b.z + (random() - 0.5) * 3.6, between(0.16, 0.3));
  }
  // Cars drive up and down one stretch of road each. Eight numbers per car: x and z of the middle, length of the stretch,
  // where it starts (0 to 1), along z (1) or along x (0), direction, speed, colour
  const inside = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && blockAt(i, j).use, traffic = [];
  function drive(road, alongZ, from, to, busy) {
    const long = to - from, wide = road.half > 0.7;
    if (long < 8) return;
    for (const way of [-1, 1]) for (let lane = 0; lane < (wide ? 2 : 1); lane++) {
      const side = road.mid + (alongZ ? -way : way) * road.half * (wide ? (lane ? 0.66 : 0.27) : 0.45), n = Math.round(long * busy * (wide ? 0.42 : 0.20));
      for (let i = 0; i < n; i++) traffic.push(alongZ ? side : (from + to) / 2, alongZ ? (from + to) / 2 : side, long, (i + random() * 0.8) / n, alongZ ? 1 : 0, way, (wide ? 2.5 : 1.7) * (lane ? 1 : 1.18), random());
    }
  }
  const runs = (n, has, start, size, f) => { let from = -1; for (let k = 0; k <= n; k++) { const on = k < n && has(k); if (on && from < 0) from = k; if (!on && from >= 0) { f(start[from], start[k - 1] + size, (from + k) / 2 / n); from = -1; } } };
  for (let i = 0; i < NX; i++) runs(NZ, j => inside(i, j) && inside(i - 1, j), Z.start, BLOCK_D, (a, b) => drive(X.roads[i], true, a, b, 0.55 + 0.75 * Math.exp(-(((i - NX / 2) / 7) ** 2))));
  for (let j = 0; j < NZ; j++) runs(NX, i => inside(i, j) && inside(i, j - 1), X.start, BLOCK_W, (a, b) => drive(Z.roads[j], false, a, b, 0.55 + 0.75 * Math.exp(-(((j - NZ / 2) / 8) ** 2))));

  return { x, z, w, d, kind, order, parts, traffic, blocks, NX, NZ, roadsX: X.roads, roadsZ: Z.roads, startX: X.start, startZ: Z.start, BLOCK_W, BLOCK_D,
    height: p => 0.75 * Math.pow(p + 0.55, 0.445) };
}
