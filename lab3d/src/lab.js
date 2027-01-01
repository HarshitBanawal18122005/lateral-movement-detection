/* The lab in 3D: builds the scene, lights it for day, evening or night and draws it. js/lab.js of the app uses it. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeKit, bakeLight, GRID } from './kit.js';
import { makeSmall } from './small.js';
import { makeSigns } from './signs.js';
import { ground } from './ground.js';
import { airport, metro, centre, trainCar, trackPoint, LOOP } from './west.js';
import { road, toll, home, water, sewage, power, substation, capitol, mall, hotel, refinery } from './east.js';
import { table, consoles, room, trap } from './room.js';

import { makeAttack } from './attack.js';

export function createLab(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.3, 420);

  // ---------- Materials: standard ones, plus the light of the lamps from the 3D picture ----------
  const shared = { uGrid: { value: null }, uLamp: { value: 1 }, uGlow: { value: 1 }, uMin: { value: new THREE.Vector3(...GRID.min) }, uSize: { value: new THREE.Vector3(...GRID.size) }, uCeiling: { value: 1 }, uTime: { value: 0 } };
  const KINDS = { matte: 0, satin: 1, metal: 2, glass: 3, leaf: 4, grass: 5, pave: 6, road: 7, wet: 8, water: 9, clear: 10, paint: 11, wall: 12, blind: 13, floor: 14, ceiling: 15, ceilinglight: 16, cork: 17, sign: 18 };
  function patch(material, kind) {
    const k = KINDS[kind], signs = kind === 'sign';
    material.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${signs ? '' : 'attribute vec3 glow;'} varying vec3 vGlow; varying vec3 vAt; varying vec3 vUp;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n vGlow = ${signs ? 'vec3(0.0)' : 'glow'}; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vUp = normalize(mat3(modelMatrix) * normal);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler3D; uniform sampler3D uGrid; uniform float uLamp, uGlow, uCeiling, uTime; uniform vec3 uMin, uSize; varying vec3 vGlow; varying vec3 vAt; varying vec3 vUp;
        float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
        vec4 grid(vec3 p) { vec3 q = (p - uMin) / uSize; vec3 e = smoothstep(vec3(0.0), vec3(0.03), q) * smoothstep(vec3(0.0), vec3(0.03), 1.0 - q); float inside = e.x * e.y * e.z; vec4 t = textureLod(uGrid, q, 0.0); return vec4(t.rgb * t.rgb * 6.0, t.a) * inside; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 N0 = normalize(vUp); float near = 1.0 - smoothstep(18.0, 60.0, length(vViewPosition)); float rough2 = 0.0;
        ${k === 0 || k === 1 ? 'float g0 = n3(vAt * 1.3) * 0.6 + n3(vAt * 6.0) * 0.4; diffuseColor.rgb *= 0.94 + 0.1 * g0; diffuseColor.rgb *= 1.0 + (n3(vAt * 38.0) - 0.5) * 0.09 * near;' : ''}
        ${k === 4 ? 'float g0 = n3(vAt * 15.0), g1 = n3(vAt * 42.0); diffuseColor.rgb *= 0.45 + 0.75 * g0 + 0.45 * (g1 - 0.4);' : ''}
        ${k === 5 ? 'float g0 = n3(vAt * 3.0), g1 = n3(vAt * 26.0), g2 = n3(vAt * 70.0); diffuseColor.rgb *= vec3(0.62 + 0.35 * g0 + 0.5 * (g1 - 0.4) + 0.35 * (g2 - 0.5) * near); diffuseColor.r *= 0.92 + 0.3 * g0;' : ''}
        ${k === 6 ? 'vec2 tile = abs(fract(vAt.xz / 0.62) - 0.5); float seam = smoothstep(0.462, 0.485, max(tile.x, tile.y)); diffuseColor.rgb *= 0.9 + 0.16 * h31(floor(vec3(vAt.xz / 0.62, 3.0))) * 0.6 + 0.05 * n3(vAt * 9.0); diffuseColor.rgb *= 1.0 - 0.26 * seam * near;' : ''}
        ${k === 7 || k === 8 ? 'float g0 = n3(vec3(vAt.xz * 0.35, 1.0)), g1 = n3(vec3(vAt.xz * 24.0, 2.0)), g2 = n3(vec3(vAt.xz * 60.0, 5.0)); diffuseColor.rgb *= 0.78 + 0.32 * g0 + (0.22 * (g1 - 0.5) + 0.3 * (g2 - 0.5)) * near; rough2 = (g0 - 0.5) * 0.3 + (g2 - 0.5) * 0.1 * near;' : ''}
        ${k === 9 ? 'diffuseColor.rgb *= 0.9 + 0.2 * n3(vAt * 5.0 + uTime * 0.2);' : ''}
        ${k === 13 ? 'diffuseColor.rgb *= 0.96 + 0.06 * step(0.5, fract(vAt.y * 2.2)) + 0.04 * n3(vec3(vAt.x * 9.0, vAt.y * 0.4, 0.0));' : ''}
        ${k === 14 ? 'vec2 tile = abs(fract(vAt.xz / 7.6) - 0.5); diffuseColor.rgb *= 0.95 + 0.06 * n3(vAt * 0.8) - 0.12 * smoothstep(0.491, 0.496, max(tile.x, tile.y)); rough2 = 0.05 * (n3(vAt * 0.7) - 0.5);' : ''}
        ${k === 17 ? 'diffuseColor.rgb *= 0.7 + 0.5 * n3(vAt * 5.0) * n3(vAt * 13.0) + 0.2;' : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + rough2, 0.04, 1.0);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${k === 4 || k === 5 ? 'vec3 bump = vec3(n3(vAt * 22.0), n3(vAt * 22.0 + 7.0), n3(vAt * 22.0 + 19.0)) - 0.5; normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz * 0.9);' : ''}
        ${k === 9 ? 'vec3 bump = vec3(n3(vAt * 7.0 + uTime * 0.35), 0.5, n3(vAt * 7.0 + 9.0 - uTime * 0.3)) - 0.5; normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz * 0.16);' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vGlow * uGlow * (0.82 + 0.3 * n3(vAt * 5.0)); ${k === 16 ? 'totalEmissiveRadiance += vec3(1.0, 0.985, 0.95) * uCeiling;' : ''}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        vec4 around = grid(vAt + N0 * 0.42); float open = 1.0 - 0.82 * smoothstep(0.02, 0.62, around.a);
        irradiance *= open; iblIrradiance *= open; radiance *= mix(1.0, open, 0.7);
        irradiance += around.rgb * uLamp * (0.75 + 0.25 * open) * PI;
        vec3 ray = normalize(inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix)); radiance += (grid(vAt + ray * 0.9).rgb * 0.45 + grid(vAt + ray * 2.2).rgb * 0.35 + grid(vAt + ray * 4.5).rgb * 0.3) * uLamp * ${k === 8 ? '1.5' : k === 2 ? '1.35' : '0.9'};`);
    };
    if (k === 4) { const before = material.onBeforeCompile; material.onBeforeCompile = q => { before(q); q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; }
    material.customProgramCacheKey = () => kind; return material;
  }
  const standard = (kind, o) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), kind);
  const materials = {
    matte: standard('matte', { roughness: 0.82 }), satin: standard('satin', { roughness: 0.38 }), metal: standard('metal', { roughness: 0.26, metalness: 1, envMapIntensity: 2.2 }), glass: standard('glass', { roughness: 0.08, envMapIntensity: 1.2 }),
    leaf: standard('leaf', { roughness: 0.85, side: THREE.DoubleSide }), grass: standard('grass', { roughness: 1 }), pave: standard('pave', { roughness: 0.75 }), road: standard('road', { roughness: 0.62 }), wet: standard('wet', { roughness: 0.2 }), water: standard('water', { roughness: 0.06 }),
    clear: standard('clear', { roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }), paint: standard('paint', { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    wall: standard('wall', { roughness: 0.9 }), blind: standard('blind', { roughness: 0.9 }), floor: standard('floor', { roughness: 0.3 }), ceiling: standard('ceiling', { roughness: 0.95 }), ceilinglight: standard('ceilinglight', { roughness: 1 }), cork: standard('cork', { roughness: 1 }),
  };
  const NO_SHADOW = new Set(['wall', 'blind', 'floor', 'ceiling', 'ceilinglight', 'cork', 'paint', 'clear', 'road', 'wet', 'pave', 'grass', 'water']);

  // ---------- Build ----------
  const kit = makeKit(), small = makeSmall(kit), signs = makeSigns(kit, scene, patch), t0 = performance.now();
  ground(kit, small); airport(kit, small, signs); metro(kit, small, signs); centre(kit, small, signs);
  road(kit, small); toll(kit, small); home(kit, small, signs); water(kit, small); sewage(kit, small); power(kit, small, signs); substation(kit, small);
  capitol(kit, small); mall(kit, small, signs); hotel(kit, small, signs); refinery(kit, small); table(kit, signs);
  const topKit = makeKit(), nearKit = makeKit(), nearWall = new THREE.Group(), ceiling = new THREE.Group(); consoles(kit, signs); room(kit, signs, topKit, nearKit);
  let triangles = 0;
  const addAll = (k, parent) => { for (const [name, p] of Object.entries(k.piles)) { triangles += p.i.length / 3; for (const m of p.meshes(materials[name])) { m.castShadow = !NO_SHADOW.has(name); m.name = name; parent.add(m); } } };
  addAll(kit, scene); addAll(topKit, ceiling); addAll(nearKit, nearWall); scene.add(ceiling, nearWall);     // the ceiling and the wall behind the camera are only drawn when they are not in the way
  shared.uGrid.value = bakeLight(kit.lamps, kit.solids);
  const trapKit = makeKit(), trapDesk = new THREE.Group(); trap(trapKit); addAll(trapKit, trapDesk); trapDesk.visible = false; scene.add(trapDesk);
  function setTrap(on) { if (trapDesk.visible === on) return; trapDesk.visible = attack.bodies.at(-1).visible = on; renderer.shadowMap.needsUpdate = true; drawSoon(); }
  const train = [1, 0, -1].map(end => { const k = makeKit(), g = new THREE.Group(); trainCar(k, end !== 0); addAll(k, g); scene.add(g); g.userData.back = end < 0; return g; });
  const L = trackPoint(0).length;
  function moveTrain(t) { train.forEach((g, i) => { const p = trackPoint(t - i * 4.75 / L, 0.85), q = trackPoint(t - i * 4.75 / L + 0.004, 0.85); g.position.set(p.x, LOOP.y + 0.05, p.z); g.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x) + (g.userData.back ? Math.PI : 0); }); }
  moveTrain(0.965);

  // ---------- Light for the three modes ----------
  const sun = new THREE.DirectionalLight('#fff', 1), sky = new THREE.HemisphereLight('#fff', '#888', 1), fill = new THREE.DirectionalLight('#fff', 0.3); scene.add(sun, sun.target, sky, fill, fill.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 2048); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2; sun.target.position.set(56, 0, 18); fill.target.position.set(56, 0, 18);
  Object.assign(sun.shadow.camera, { left: -64, right: 64, top: 34, bottom: -34, near: 1, far: 220 });
  const MODES = {
    day: { sun: ['#fff0d8', 3.4, [-46, 70, 58]], fill: ['#d6e6ff', 0.35, [90, 50, -60]], sky: ['#e6f0ff', '#a39a8e', 0.95], env: 0.5, metal: 0.95, lamp: 0.42, glow: 0.55, ceiling: 1.5, screen: 0.8, expose: 0.72, bloom: [0.07, 0.35, 1.0] },
    evening: { sun: ['#ffb27c', 1.6, [-92, 38, 44]], fill: ['#7c8cc8', 0.4, [80, 60, -50]], sky: ['#8c8fb4', '#5a4a44', 0.42], env: 0.28, metal: 1.5, lamp: 0.95, glow: 0.72, ceiling: 0.12, screen: 1, expose: 0.95, bloom: [0.12, 0.42, 1.0] },
    night: { sun: ['#9dbbff', 0.62, [52, 84, 46]], fill: ['#6a84d0', 0.2, [-60, 40, 60]], sky: ['#3a4c80', '#141821', 0.32], env: 0.14, metal: 1.7, lamp: 1.2, glow: 0.8, ceiling: 0.0, screen: 1, expose: 1.05, bloom: [0.17, 0.45, 1.0] },
  };
  const pmrem = new THREE.PMREMGenerator(renderer);
  function surroundings(m, name) {                                                                  // what shiny things reflect: the room
    const s = new THREE.Scene(), box = (c, i, x, y, z, w, h, d, side) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: side || THREE.FrontSide })); q.position.set(x, y, z); s.add(q); };
    const base = { day: ['#dfe6ee', 0.85], evening: ['#7a5a72', 0.42], night: ['#27355e', 0.3] }[name]; box(base[0], base[1], 0, 6, 0, 60, 26, 40, THREE.BackSide); box({ day: '#8d8f92', evening: '#4a3a36', night: '#12151c' }[name], 0.7, 0, -6.8, 0, 59, 0.4, 39);
    for (let i = -2; i < 3; i++) for (const z of [-10, 0, 10]) box({ day: '#ffffff', evening: '#ffcf9c', night: '#a9c4ff' }[name], { day: 5, evening: 1.6, night: 0.8 }[name], i * 11, 18.6, z, 3.6, 0.3, 3.6);
    box({ day: '#ffffff', evening: '#ff8a3c', night: '#7fa4ff' }[name], { day: 2.4, evening: 5, night: 1.2 }[name], -29.4, 7, 6, 0.4, 13, 20); box('#4a90ff', 1.6, 29.4, 7, 0, 0.4, 12, 18); return pmrem.fromScene(s, 0.02).texture;
  }
  const attack = makeAttack(scene);
  // Steps of sharpness: [dots per screen dot, samples for smooth edges, glow]. A slow graphics card goes down step by step.
  const STEPS = [[1.5, 4, true], [1.25, 4, true], [1, 4, true], [0.85, 2, true], [0.7, 2, true], [0.55, 0, false]].filter((q, i) => i > 1 || q[0] <= Math.max(1, devicePixelRatio) + 0.01);
  let composer, bloom, mode = 'night', step = 0, width = 1, height = 1; const ratioNow = () => Math.min(STEPS[step][0], devicePixelRatio);
  function setMode(name) {
    const m = MODES[name]; mode = name; const [c, i, p] = m.sun; sun.color.set(c); sun.intensity = i; sun.position.set(56 + p[0], p[1], 18 + p[2]); fill.color.set(m.fill[0]); fill.intensity = m.fill[1]; fill.position.set(56 + m.fill[2][0], m.fill[2][1], 18 + m.fill[2][2]);
    sky.color.set(m.sky[0]); sky.groundColor.set(m.sky[1]); sky.intensity = m.sky[2]; scene.environment = m.map ||= surroundings(m, name); scene.environmentIntensity = m.env; materials.metal.envMap = m.map; materials.metal.envMapIntensity = m.metal; shared.uLamp.value = m.lamp; shared.uGlow.value = m.glow; shared.uCeiling.value = m.ceiling;
    renderer.toneMappingExposure = m.expose; if (bloom) [bloom.strength, bloom.radius, bloom.threshold] = m.bloom; for (const q of signs.screens) q.emissiveIntensity = q.userData.light * m.screen; renderer.shadowMap.needsUpdate = true; drawSoon();
  }
  function setup() {
    const [, samples, glow] = STEPS[step], ratio = ratioNow();
    width = canvas.clientWidth || innerWidth; height = canvas.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    if (!composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(width * ratio, height * ratio, { type: THREE.HalfFloatType, samples })); composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), 0.4, 0.6, 1); composer.addPass(bloom); composer.addPass(new OutputPass()); setMode(mode);
    }
    for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); }
    composer.setPixelRatio(ratio); composer.setSize(width, height); bloom.enabled = glow; drawSoon();
  }
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.rotateSpeed = 0.55; controls.maxPolarAngle = 1.5; controls.minDistance = 7; controls.maxDistance = 220; controls.zoomToCursor = true; controls.screenSpacePanning = false;

  // ---------- Moving the camera ----------
  let trip = null;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  function look(view) { camera.position.set(...view.from); controls.target.set(...view.at); if (view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); } controls.update(); }
  function fly(view, seconds = 1.8) {
    if (!seconds) { trip = null; look(view); return; }
    trip = { t: 0, seconds, from: camera.position.clone(), at: controls.target.clone(), fov: camera.fov, to: new THREE.Vector3(...view.from), toAt: new THREE.Vector3(...view.at), toFov: view.fov || camera.fov };
  }
  /* A view from this direction in which all points lie inside the box [left, top, right, bottom], in dots of the screen. */
  function fit(points, [left, top, right, bottom], direction, fov) {
    const eye = new THREE.PerspectiveCamera(fov, width / height, 0.3, 900), dir = new THREE.Vector3(...direction).normalize(), at = new THREE.Vector3(56, 0, 18), p = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(); let far = 90;
    for (let i = 0; i < 60; i++) {
      eye.position.copy(at).addScaledVector(dir, far); eye.lookAt(at); eye.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const q of points) { p.set(...q).project(eye); const x = (p.x + 1) / 2 * width, y = (1 - p.y) / 2 * height; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const dot = 2 * Math.tan(fov * Math.PI / 360) * far / height; side.setFromMatrixColumn(eye.matrixWorld, 0); up.setFromMatrixColumn(eye.matrixWorld, 1);
      at.addScaledVector(side, ((x0 + x1) / 2 - (left + right) / 2) * dot * 0.8).addScaledVector(up, ((top + bottom) / 2 - (y0 + y1) / 2) * dot * 0.8); far *= 1 + (Math.max((x1 - x0) / (right - left), (y1 - y0) / (bottom - top)) - 1) * 0.8;
    }
    return { from: at.clone().addScaledVector(dir, far).toArray(), at: at.toArray(), fov };
  }
  controls.addEventListener('start', () => { trip = null; });
  const LOW = new THREE.Vector3(-26, -24, -26), HIGH = new THREE.Vector3(138, 18, 66);
  function stayAtTheTable() { const p = controls.target, x = p.x, y = p.y, z = p.z; p.clamp(LOW, HIGH); camera.position.x += p.x - x; camera.position.y += p.y - y; camera.position.z += p.z - z; if (camera.position.y < -6) camera.position.y = -6; }

  // ---------- Drawing, only while the page is open ----------
  let held = false, turning = 0;                       // for the demo: everything stands still, or the camera turns slowly
  let visible = false, asked = false, last = 0, ride = 0.965, touched = 0, wasBusy = false; const gaps = [];
  const wake = () => { touched = performance.now(); };                                                 // somebody moves the picture, or the attack is playing
  controls.addEventListener('change', wake); const each = [];
  function drawSoon() { if (visible && !asked) { asked = true; requestAnimationFrame(frame); } }
  const hideWalls = () => { ceiling.visible = camera.position.y < 24; nearWall.visible = camera.position.z < 62 && camera.position.y < 24; };
  function frame(now) {
    asked = false; if (!visible) return;
    // while something happens: at most 72 pictures a second. At rest, when only the train moves: 30. It keeps the laptop cool.
    const gone = now - last, busy = trip || now - touched < Math.max(700, gone + 300); if (gone < (busy ? 13.5 : 30)) { drawSoon(); return; }
    const dt = Math.min(0.05, gone / 1000 || 0.016); last = now;
    if (gone > 3000 || busy !== wasBusy) gaps.length = 0;
    else if (gaps.push(gone) === 24 || (gaps.length > 4 && gaps.reduce((a, b) => a + b) > 1200)) {      // too slow for this graphics card: draw fewer dots
      const middle = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps.length = 0; if (middle > (busy ? 21 : 50) && step < STEPS.length - 1) { step = Math.min(STEPS.length - 1, step + (middle > 90 ? 9 : middle > 40 ? 2 : 1)); setup(); }
    }
    wasBusy = busy; if (trip && !held) { trip.t = Math.min(1, trip.t + dt / trip.seconds); const e = ease(trip.t); camera.position.lerpVectors(trip.from, trip.to, e); controls.target.lerpVectors(trip.at, trip.toAt, e); camera.fov = trip.fov + (trip.toFov - trip.fov) * e; camera.updateProjectionMatrix(); if (trip.t === 1) trip = null; }
    controls.autoRotate = Boolean(turning) && !trip && !held; controls.autoRotateSpeed = turning; if (!held) { controls.update(dt); if (!trip) stayAtTheTable(); } hideWalls(); ride += dt * 0.02; moveTrain(ride); shared.uTime.value += dt; attack.move(dt, now / 1000); for (const f of each) f(dt); composer.render(); drawSoon();
  }
  const spot = new THREE.Vector3(), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  function project(x, y, z) { spot.set(x, y, z).project(camera); return spot.z > 1 ? [-999, -999] : [(spot.x + 1) / 2 * width, (1 - spot.y) / 2 * height]; }
  function computerAt(px, py) { mouse.set(px / width * 2 - 1, 1 - py / height * 2); ray.setFromCamera(mouse, camera); const hit = ray.intersectObjects(attack.bodies.slice(0, -1), false)[0]; return hit ? attack.bodies.indexOf(hit.object) : -1; }
  /* What is under the mouse: a console, or one of these boxes [x0, z0, x1, z1, height]? Returns [console, box], -1 for none. Only the nearest thing counts. */
  const box = new THREE.Box3(), at = new THREE.Vector3();
  function pick(px, py, boxes) {
    const c = computerAt(px, py), hit = c < 0 ? Infinity : ray.intersectObject(attack.bodies[c], false)[0].distance; let best = -1, near = hit;
    boxes.forEach(([x0, z0, x1, z1, h], i) => { box.min.set(x0, 0, z0); box.max.set(x1, h, z1); const d = ray.ray.intersectBox(box, at) ? at.distanceTo(camera.position) : Infinity; if (d < near) { near = d; best = i; } }); return best < 0 ? [c, -1] : [-1, best];
  }
  look({ from: [96, 40, 66], at: [56, 0, 18], fov: 42 }); setup();
  return { computers: attack.computers, setMode, getMode: () => mode, fly, look, project, computerAt, onFrame: f => each.push(f), resize: setup, setRoutes: attack.setRoutes, setProgress: attack.setProgress, setComputer: attack.setComputer, setMachine: attack.setMachine, setSpot: attack.setSpot, pick, distance: () => camera.position.distanceTo(controls.target), hold(on) { held = on; controls.enabled = !on; }, drift(speed) { turning = speed; }, setTrap, setVisible(on) { visible = on; last = performance.now(); drawSoon(); }, wake, info: () => ({ triangles, step, ratio: ratioNow(), ms: Math.round(performance.now() - t0) }), fit, draw: (dt = 0.016) => { controls.update(); hideWalls(); attack.move(dt, performance.now() / 1000); for (const f of each) f(0); composer.render(); } };
}
