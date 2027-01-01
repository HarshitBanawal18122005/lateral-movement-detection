/* Everything with writing or a picture on it. All pictures are drawn here. */
import * as THREE from 'three';
import { rand, between } from './kit.js';

const PI = Math.PI;
export function makeSigns(kit, scene, patch) {
  const screens = [];
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const put = (map, x, y, z, w, h, rot, o = {}) => {
    const m = patch(new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.7, transparent: !!o.clear, alphaTest: o.clear ? 0.02 : 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.4 }), 'sign');
    if (o.light) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = map; m.emissiveIntensity = o.light; m.userData.light = o.light; m.color.set('#111'); screens.push(m); }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(x, y, z); mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0, 'YXZ'); mesh.updateMatrix(); mesh.matrix.premultiply(kit.frame()); mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  const font = (px, w = 700) => `${w} ${px}px "Hanken Grotesk", "Liberation Sans", Arial, sans-serif`;
  return {
    screens,
    plate(text, x, y, z, w, h, o = {}) {
      const map = canvas(Math.round(w / h * 128), 128, (g, W, H) => { if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, W, H); } g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 104; g.font = font(px, 600); while (g.measureText(text).width > W * 0.96 && px > 20) g.font = font(--px, 600); g.fillText(text, W / 2, H / 2 + 5); });
      put(map, x, y, z, w, h, o.flat ? [-PI / 2 + (o.tilt || 0), o.ry || 0] : [0, o.ry || 0], { clear: !o.back, light: o.light || 0 });
    },
    touch(x, y, z, w, h, tilt) { put(canvas(512, 372, (g, W, H) => { g.fillStyle = '#0a0d13'; g.fillRect(0, 0, W, H); g.fillStyle = '#121824'; for (let i = 0; i < 6; i++) g.fillRect(24 + i % 3 * 160, 90 + Math.floor(i / 3) * 130, 144, 112); g.fillStyle = '#2f6d9c'; for (let i = 0; i < 6; i++) g.fillRect(40 + i % 3 * 160, 110 + Math.floor(i / 3) * 130, 60 + i * 9, 6); g.fillStyle = '#55708c'; g.font = font(24, 600); g.fillText('SYSTEM STATUS', 24, 52); }), x, y, z, w, h, [-PI / 2 + tilt, 0], { rough: 0.15, light: 0.8 }); },
    screen(x, y, z, w, h, ry, lines) { put(canvas(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = '#0b1224'; g.fillRect(0, 0, W, H); lines.forEach((t, i) => { g.fillStyle = i ? '#1a2a52' : '#1f6fd6'; g.fillRect(20, 16 + i * 104, W - 40, 88); g.fillStyle = i ? '#ffd96a' : '#fff'; g.font = font(58, 700); g.fillText(t, 48, 82 + i * 104); }); }), x, y, z, w, h, [0, ry], { light: 1.5 }); },
    film(x, y, z, w, h, ry) { put(canvas(1024, 512, (g, W, H) => { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#8fd0e8'); s.addColorStop(0.55, '#e8f2d8'); s.addColorStop(1, '#4a8a6a'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#2d6e55'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rand() * W, H * between(0.72, 1), between(30, 110), between(10, 40), 0, 0, 7); g.fill(); } g.fillStyle = '#d95b2c'; g.beginPath(); g.ellipse(W * 0.5, H * 0.45, 170, 52, -0.18, 0, 7); g.fill(); g.fillStyle = '#f6d9a8'; g.beginPath(); g.moveTo(W * 0.34, H * 0.52); g.lineTo(W * 0.22, H * 0.36); g.lineTo(W * 0.24, H * 0.64); g.fill(); }), x, y, z, w, h, [0, ry], { light: 1.7 }); },
    /* the wall picture in the airport: sky, hill, palace in a lake */
    mural(x, y, z, w, h, ry) {
      put(canvas(1536, 800, (g, W, H) => {
        const s = g.createLinearGradient(0, 0, 0, H * 0.7); s.addColorStop(0, '#2a74c4'); s.addColorStop(1, '#bfe0ee'); g.fillStyle = s; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${between(0.03, 0.13)})`; g.beginPath(); g.ellipse(rand() * W, rand() * H * 0.45, between(60, 230), between(12, 44), 0, 0, 7); g.fill(); }
        g.fillStyle = '#6f7a62'; g.beginPath(); g.moveTo(0, H * 0.62); for (let i = 0; i <= 30; i++) g.lineTo(W * i / 30, H * (0.6 - 0.2 * Math.exp(-(((i / 30) - 0.68) ** 2) * 18) - 0.02 * Math.sin(i * 1.9))); g.lineTo(W, H * 0.7); g.lineTo(0, H * 0.7); g.fill();
        const l = g.createLinearGradient(0, H * 0.66, 0, H); l.addColorStop(0, '#8fc3d6'); l.addColorStop(1, '#2d6a86'); g.fillStyle = l; g.fillRect(0, H * 0.66, W, H * 0.34);
        const p = (k, y0) => { g.save(); g.translate(W * 0.42, y0); g.scale(1, k); g.fillStyle = k > 0 ? '#d8a968' : 'rgba(190,140,90,0.45)'; g.fillRect(-300, -96, 600, 96); g.fillRect(-300, -150, 90, 60); g.fillRect(210, -150, 90, 60); g.fillRect(-70, -140, 140, 50); for (const q of [-255, 0, 255]) { g.beginPath(); g.ellipse(q, -148, 40, 34, 0, PI, 0); g.fill(); g.fillRect(q - 2, -204, 4, 30); } g.fillStyle = k > 0 ? '#7a4f2a' : 'rgba(110,70,40,0.4)'; for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(-280 + i * 33, -70 + r * 28, 8, 11, 0, PI, 0); g.fillRect(-288 + i * 33, -70 + r * 28, 16, 10); g.fill(); } g.restore(); }; p(1, H * 0.7); p(-0.8, H * 0.7);
        g.strokeStyle = 'rgba(255,255,255,0.16)'; for (let i = 0; i < 50; i++) { const q = H * between(0.7, 1), a = rand() * W; g.beginPath(); g.moveTo(a, q); g.lineTo(a + between(30, 160), q); g.stroke(); }
      }), x, y, z, w, h, [0, ry]);
    },
    poster(title, x, y, z, w, h, ry, k) {
      put(canvas(960, 840, (g, W, H) => {
        g.fillStyle = '#fbfbfd'; g.fillRect(0, 0, W, H); const s = g.createLinearGradient(0, 0, 0, H); if (k) { s.addColorStop(0, '#8a1fa8'); s.addColorStop(1, '#2c48b0'); } else { s.addColorStop(0, '#2b46b4'); s.addColorStop(0.55, '#5b2fa6'); s.addColorStop(0.72, '#d0216f'); s.addColorStop(1, '#c81e62'); } g.fillStyle = s; g.fillRect(0, 0, W * 0.54, H);
        g.fillStyle = '#fff'; g.font = font(30, 600); g.fillText('cyberange', 40, 64); g.font = font(24, 500); g.fillText('Sector', 40, 122); let px = 58; g.font = font(px, 700); while (g.measureText(title).width > W * 0.46) g.font = font(--px, 700); g.fillText(title, 38, 178);
        g.fillStyle = '#131a2c'; g.fillRect(38, 214, W * 0.54 - 76, 300); for (let i = 0; i < 26; i++) { const q = 30 + rand() * 130; g.fillStyle = ['#2b3b66', '#35528a', '#1f2c4d', '#4672a8'][i % 4]; g.fillRect(48 + rand() * 390, 504 - q, 26, q); g.fillStyle = 'rgba(255,214,130,0.8)'; for (let j = 0; j < 4; j++) g.fillRect(50 + rand() * 400, 380 + rand() * 120, 5, 7); }
        g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i++) g.fillRect(40, 560 + i * 34, W * 0.54 - 90 - rand() * 90, 9); for (let b = 0; b < 4; b++) { g.fillStyle = '#4b4f58'; g.fillRect(W * 0.58, 64 + b * 190, 190, 14); g.fillStyle = '#b8bcc4'; for (let i = 0; i < 5; i++) g.fillRect(W * 0.58, 96 + b * 190 + i * 26, W * 0.36 - rand() * 110, 7); }
      }), x, y, z, w, h, [0, ry], { rough: 0.5 });
    },
    /* the big blue city picture with bright arcs */
    projector(x, y, z, w, h, ry) {
      put(canvas(2048, 1164, (g, W, H) => {
        const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#5aa8f2'); s.addColorStop(0.2, '#d9efff'); s.addColorStop(0.3, '#3b86e0'); s.addColorStop(1, '#0a2f8c'); g.fillStyle = s; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${between(0.05, 0.25)})`; g.beginPath(); g.ellipse(rand() * W, rand() * H * 0.2, between(40, 200), between(10, 34), 0, 0, 7); g.fill(); }
        for (let r = 0; r < 60; r++) { const f = r / 60, y0 = H * (0.27 + 0.73 * f * f), bw = 6 + 74 * f * f; for (let i = 0; i < W / bw + 2; i++) { const bh = bw * between(0.5, f > 0.6 ? 2.8 : 1.6), v = between(0.25, 1); g.fillStyle = `rgb(${20 + v * 70},${70 + v * 110},${165 + v * 80})`; g.fillRect(i * bw + between(-3, 3), y0 - bh, bw * 0.8, bh); if (rand() < 0.45) { g.fillStyle = 'rgba(215,240,255,0.55)'; for (let q = 0; q < 3; q++) g.fillRect(i * bw + rand() * bw * 0.7, y0 - rand() * bh, Math.max(1, bw * 0.08), Math.max(1, bw * 0.08)); } } }
        g.lineCap = 'round'; for (let i = 0; i < 17; i++) { const a = [rand() * W, H * between(0.3, 0.95)], b = [rand() * W, H * between(0.3, 0.95)], t = Math.min(a[1], b[1]) - between(120, 420); for (const [lw, al] of [[22, 0.07], [10, 0.16], [3, 0.95]]) { g.strokeStyle = `rgba(235,248,255,${al})`; g.lineWidth = lw; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2, t, ...b); g.stroke(); } for (const p of [a, b]) { const q = g.createRadialGradient(...p, 0, ...p, 60); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.2, 'rgba(220,240,255,0.7)'); q.addColorStop(1, 'rgba(160,210,255,0)'); g.fillStyle = q; g.fillRect(p[0] - 60, p[1] - 60, 120, 120); } }
      }), x, y, z, w, h, [0, ry], { light: 1.15 });
    },
    television(x, y, z, w, h, ry) { put(canvas(1024, 594, (g, W, H) => { g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); const q = g.createLinearGradient(0, H * 0.72, 0, H * 0.94); q.addColorStop(0, 'rgba(60,140,210,0)'); q.addColorStop(0.5, 'rgba(70,150,220,0.55)'); q.addColorStop(1, 'rgba(60,140,210,0)'); g.fillStyle = q; g.fillRect(W * 0.32, H * 0.72, W * 0.6, H * 0.22); g.strokeStyle = '#8d97a6'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H * 0.4, 26, 0, 7); g.stroke(); }), x, y, z, w, h, [0, ry], { light: 0.9, rough: 0.2 }); },
    /* one of the four screens on the airport side */
    wall(x, y, z, w, h, ry, row, col) {
      put(canvas(1024, 570, (g, W, H) => {
        g.fillStyle = '#0c1422'; g.fillRect(0, 0, W, H); g.fillStyle = '#16233a'; g.fillRect(16, 16, W - 32, 44); g.fillStyle = '#cfe0f5'; g.font = font(26, 600); g.fillText([['Network traffic', 'Machine states'], ['Login records', 'Open alerts']][row][col], 34, 47);
        for (let k = 0; k < 3; k++) { g.strokeStyle = ['#44b4ff', '#58e0a0', '#ffb454'][k]; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(34 + i * 10, 300 - 60 * Math.abs(Math.sin(i * 0.21 + k * 2) * Math.cos(i * 0.09 + k)) - 40 * k - rand() * 14); g.stroke(); }
        for (let i = 0; i < 9; i++) { g.fillStyle = '#1b2b47'; g.fillRect(676, 84 + i * 50, 320, 38); g.fillStyle = ['#4dd68a', '#4dd68a', '#ffb454', '#ff5a52'][Math.floor(rand() * 4)]; g.beginPath(); g.arc(700, 103 + i * 50, 8, 0, 7); g.fill(); g.fillStyle = '#8ea6c4'; g.fillRect(724, 99 + i * 50, 90 + rand() * 150, 8); } for (let i = 0; i < 28; i++) { const q = 30 + rand() * 120; g.fillStyle = '#2b69b8'; g.fillRect(36 + i * 22, H - 30 - q, 14, q); }
      }), x, y, z, w, h, [0, ry], { light: 1.1, rough: 0.25 });
    },
  };
}
