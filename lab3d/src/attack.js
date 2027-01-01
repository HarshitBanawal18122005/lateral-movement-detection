/* What the attack looks like: computers that light up, lines that fly between them, a red frame around a machine. */
import * as THREE from 'three';
import { CONSOLES, consoleBody, TRAP, trapBody } from './room.js';

const RED = new THREE.Color('#ff2b36'), COLOURS = { source: ['#f5121f', 0.84], trap: ['#8fb4ff', 0.34], reached: ['#d3101c', 0.6], chosen: ['#8fb4ff', 0.4], cut: ['#05070c', 0.82], calm: ['#ff1f2c', 0] };

export function makeAttack(scene) {
  const body = consoleBody(), bodies = [], computers = [], looks = [];
  for (const [x, z, ry, trap] of [...CONSOLES, [...TRAP, 0, true]]) {                              // the last one is the trap
    const m = new THREE.Mesh(trap ? trapBody() : body, new THREE.MeshBasicMaterial({ color: '#ff1f2c', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(x, 0, z); m.rotation.y = ry; m.updateMatrixWorld(); scene.add(m); bodies.push(m); const out = ry ? -1 : 1; computers.push({ x, z, top: trap ? [x, 1.4, z - 0.5] : [x, -1.6, z + out * 4.4] }); looks.push({ kind: 'calm', now: 0 });
  }
  const glow = [0, 1].map(() => { const l = new THREE.PointLight('#ff2a34', 0, 30, 1.1); scene.add(l); return l; });      // one at the source, one at the machine
  const wanted = [0, 0];

  // ---------- Lines ----------
  let lines = [];
  const lineMaterial = colour => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uFade: { value: 1 }, uColour: { value: colour } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT, uFade; uniform vec3 uColour; varying vec2 vUv; void main() { if (vUv.x > uT || vUv.x < uT - 2.0) discard; float head = exp(-(uT - vUv.x) * 26.0) * step(uT, 1.02); gl_FragColor = vec4(uColour * (1.35 + 7.0 * head) * uFade + vec3(1.2, 0.7, 0.7) * head, 1.0); }' });
  function setRoutes(routes) {
    for (const l of lines) { scene.remove(l); l.geometry.dispose(); l.material.dispose(); } 
    lines = routes.map(({ from, to, red }) => {
      const a = new THREE.Vector3(...computers[from].top), b = new THREE.Vector3(...computers[to].top), d = a.distanceTo(b), up = red ? 9 + d * 0.16 : 4 + d * 0.1, c1 = a.clone().lerp(b, 0.22).setY(up), c2 = a.clone().lerp(b, 0.78).setY(up);
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, c1, c2, b), 72, red ? 0.15 : 0.06, 8), lineMaterial(red ? RED.clone() : new THREE.Color('#7f9cd0').multiplyScalar(0.55))); m.visible = false; m.frustumCulled = false; scene.add(m); return m;
    });
  }
  const setProgress = list => lines.forEach((l, i) => { l.visible = list[i] > 0; l.material.uniforms.uT.value = Math.min(1.3, list[i]); });

  // ---------- Frames: red around a machine that is attacked, blue around the place the person looks at ----------
  function makeFrame(colour, h) {
    const wall = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uColour: { value: new THREE.Vector3(...colour) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uOn, uTime; uniform vec3 uColour; varying vec2 vUv; void main() { float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.2) * (0.62 + 0.18 * sin(uTime * 4.0)) + 0.5 * smoothstep(0.985, 1.0, 1.0 - abs(vUv.y - fract(uTime * 0.35)) ); gl_FragColor = vec4(uColour * a * uOn, 1.0); }' });
    const group = new THREE.Group(); group.visible = false; scene.add(group); let on = 0;
    return {
      put([x0, z0, x1, z1]) {
        for (const m of [...group.children]) { group.remove(m); m.geometry.dispose(); }
        for (const [x, z, w, ry] of [[(x0 + x1) / 2, z0, x1 - x0, 0], [(x0 + x1) / 2, z1, x1 - x0, 0], [x0, (z0 + z1) / 2, z1 - z0, Math.PI / 2], [x1, (z0 + z1) / 2, z1 - z0, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall); m.position.set(x, h / 2 + 0.05, z); m.rotation.y = ry; group.add(m); }
      },
      show(value) { on = value ? 1 : 0; },
      move(near, time) { wall.uniforms.uTime.value = time; wall.uniforms.uOn.value += (on - wall.uniforms.uOn.value) * near; group.visible = wall.uniforms.uOn.value > 0.01; },
    };
  }
  const red = makeFrame([1, 0.1, 0.13], 6.5), blue = makeFrame([0.3, 0.55, 1], 2.6);
  function setMachine(area, on) { if (area) { red.put(area); glow[1].position.set((area[0] + area[2]) / 2, 6, (area[1] + area[3]) / 2); } red.show(on); wanted[1] = on ? 90 : 0; }
  let spot = null;
  function setSpot(area) { if (area === spot) return; spot = area; if (area) blue.put(area); blue.show(area); }
  function setComputer(i, kind) { const l = looks[i]; if (l.kind === kind) return; l.kind = kind; if (kind !== 'calm') bodies[i].material.color.set(COLOURS[kind][0]); if (kind === 'source') { glow[0].position.set(computers[i].x, 3, computers[i].top[2]); } wanted[0] = looks.some(q => q.kind === 'source') ? 80 : 0; }
  function move(dt, time) {
    const near = 1 - Math.exp(-dt * 7); looks.forEach((l, i) => { const to = COLOURS[l.kind][1] * (l.kind === 'source' ? 0.86 + 0.14 * Math.sin(time * 4) : 1); l.now += (to - l.now) * near; bodies[i].material.opacity = l.now; });
    glow.forEach((g, i) => { g.intensity += (wanted[i] * (0.85 + 0.15 * Math.sin(time * 4)) - g.intensity) * near; }); red.move(near, time); blue.move(near * 1.6 > 1 ? 1 : near * 1.6, time);
  }
  return { bodies, computers, setRoutes, setProgress, setMachine, setSpot, setComputer, move };
}
