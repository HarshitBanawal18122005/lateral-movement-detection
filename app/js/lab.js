/* My lab: the cyber lab as a 3D model, with an example attack on it.
   The logins here are made up, because the lab has not given us its records. The detector is the real one:
   LabDetector does the same as SourceDetector in src/models/source.py, with the same limit. The trap works like
   src/models/trap.py, and the alert of the machine like src/models/joined.py. */
'use strict';

// The computers around the table, in the order of the 3D model. Next to each one: the machines it controls.
// area: the part of the table with the machine [x from, z from, x to, z to]
const LAB = [
  { name: 'Airport', what: 'doors', area: [10.6, 0.8, 21.2, 31.2] },
  { name: 'Metro', what: 'train', area: [23.6, 1.2, 54.2, 33.2] },
  { name: 'Offices', what: 'lights', area: [38.2, 18.8, 51.4, 27.2] },
  { name: 'Toll plaza', what: 'barriers', area: [53.6, 21.4, 67.2, 35.4] },
  { name: 'Smart home', what: 'door lock', area: [67.4, 22, 84.4, 33.6] },
  { name: 'Sewage plant', what: 'pump', area: [84.8, 28.7, 101.2, 35.4] },
  { name: 'Baggage sorting', what: 'belt', area: [0.6, 0.7, 10.6, 22.6] },
  { name: 'Data center', what: 'cooling', area: [28.6, 13.8, 38.6, 22.6] },
  { name: 'Hospital', what: 'power', area: [32.8, 6.8, 41.6, 13] },
  { name: 'Law enforcement', what: 'cameras', area: [53.4, 1, 66.4, 13.6] },
  { name: 'Shopping mall', what: 'air conditioning', area: [66.8, 1, 79.8, 13.2] },
  { name: 'Hotel', what: 'fire alarm', area: [81.2, 0.6, 91.8, 13.6] },
  { name: 'Refinery', what: 'valve', area: [93.8, 0.8, 111.4, 13.8] },
];
// Everything on the table that can be clicked. box: [x from, z from, x to, z to, height]. computer: its place in LAB, if it has one.
const PLACES = [
  { name: 'Airport', computer: 0, boxes: [[10.6, 0.8, 21.2, 31.2, 4.3]], steep: true, text: 'Check-in, security and the lounge. An attacker could lock the doors of the terminal, or open them.' },
  { name: 'Baggage sorting', computer: 6, boxes: [[2.8, 0.7, 10.6, 22.6, 3.8]], text: 'Three chutes bring the bags down. An attacker could stop the belt.' },
  { name: 'Metro', computer: 1, boxes: [[22.2, 17.2, 30, 28.8, 8.4], [48.2, 8.8, 56.4, 20.4, 8.4]], view: [23, 1.6, 54.6, 33, 8], text: 'The train drives around the city centre, through two stations. An attacker could stop it between them.' },
  { name: 'Data center', computer: 7, boxes: [[28.9, 14, 38.4, 22.6, 7.2]], text: 'Red fans on the roof cool the servers. Without cooling, they switch themselves off.' },
  { name: 'Hospital', computer: 8, boxes: [[32.6, 7, 41.5, 12.9, 8.8]], text: 'The ambulances stand in front. An attacker could cut its power.' },
  { name: 'Offices', computer: 2, boxes: [[38.5, 19, 49.8, 29, 8.6], [41.7, 6.4, 48.8, 12.3, 9.2]], view: [38, 18.6, 50, 29, 8.6], text: 'Here people work with normal computers and passwords. Many attacks start in a place like this.' },
  { name: 'Drone building', computer: -1, boxes: [[29, 24.4, 37.7, 29.7, 5.3]], text: 'A drone stands on its roof. In this example, no computer controls it.' },
  { name: 'Toll plaza', computer: 3, boxes: [[53.6, 21.8, 67.2, 35.2, 4.6]], text: 'Cars pay here. An attacker could open all barriers, or close them.' },
  { name: 'Smart home', computer: 4, boxes: [[67.6, 22.6, 84.2, 33.4, 2.6]], steep: true, text: 'Door lock, lights and cameras hang on one network. An attacker could open the front door.' },
  { name: 'Law enforcement', computer: 9, boxes: [[53.6, 1, 66.4, 12.6, 8.4]], text: 'The police building with the golden dome: evidence files, cameras and radios. An attacker could replace the camera pictures.' },
  { name: 'Shopping mall', computer: 10, boxes: [[66.8, 4, 79.8, 12.2, 6.2]], text: 'Shops, screens, payment terminals and air conditioning share one building. An attacker could switch off the cooling.' },
  { name: 'Hotel', computer: 11, boxes: [[81.4, 0.6, 91.6, 12.4, 8]], text: 'Room locks, guest Wi-Fi and cameras. An attacker could set off the fire alarm, or silence it.' },
  { name: 'Billboard', computer: -1, boxes: [[89.6, 12.45, 94.8, 13.2, 5.6]], text: 'A large screen beside the road. In this example, no computer controls it.' },
  { name: 'Refinery', computer: 12, boxes: [[94, 0.8, 111.4, 13.8, 6.4]], text: 'Oil runs through these pipes and tanks. One wrong valve can cause a fire.' },
  { name: 'Water supply', computer: -1, boxes: [[84.8, 21.9, 101, 28.5, 5.4]], text: 'Towers and basins with drinking water. In this example, no computer controls it.' },
  { name: 'Sewage plant', computer: 5, boxes: [[85, 28.8, 101.2, 35.2, 2.2]], text: 'It cleans the waste water. If the pump stops, the basins run over.' },
  { name: 'Power plant', computer: -1, boxes: [[101.8, 21.4, 111.8, 35.2, 7.4]], text: 'It feeds the whole city. In this example, no computer controls it.' },
];
const PLACE_BOXES = PLACES.flatMap((p, i) => p.boxes.map(b => ({ box: b, place: i })));
const LAB_LIMIT = 4;                                     // new computers until the alert, as in src/config.py
const LAB_STEP = 5, LAB_FIRST = 6, LAB_REACHED = 8;      // the attacker moves on every 5 minutes, from minute 6, to 8 computers
const LAB_SECONDS = 15;                                  // the hour is played in this time
const LAB_HOUR = 14, LAB_DAYS = 24;                      // a patient attacker needs 24 days for the same way: one computer every 2 days
const LAB_TRAP = LAB.length;                             // place of the trap in the 3D model

class LabDetector {
  constructor(limit) { this.limit = limit; this.known = new Set(); this.usual = {}; this.today = {}; this.recent = {}; this.alerted = new Set(); this.first = this.day = null; }
  login(time, from, to, ntlm = true) {                   // returns an alert or null
    const day = Math.floor(time / 86400);
    if (this.day === null) this.first = this.day = day;
    if (day > this.day) { if (this.day !== this.first) for (const c in this.today) if (!this.alerted.has(+c)) this.usual[c] = Math.max(this.usual[c] || 0, this.today[c]); this.today = {}; this.alerted.clear(); this.day = day; }
    const key = `${from} ${to}`; if (from === to || this.known.has(key)) return null;
    this.known.add(key); if (!ntlm) return null; this.today[from] = (this.today[from] || 0) + 1;
    if (day === this.first || this.alerted.has(from)) return null;
    const recent = (this.recent[from] || []).filter(v => v[0] > time - 7 * 86400); recent.push([time, to]); this.recent[from] = recent;
    if (recent.length - (this.usual[from] || 0) < this.limit) return null;
    this.alerted.add(from); this.recent[from] = []; return { time, from, count: recent.length };
  }
}

const lab = { view: null, from: 4, goal: 5, how: 'fast', trap: false, clock: 0, playing: false, choice: '', attack: [], normal: [], alert: null, breaks: 0, pins: new Map(), light: 'night', hover: -1, place: -1, over: -1, far: 150 };
const patient = () => lab.how === 'slow';
const labTime = m => patient() ? `Day ${Math.min(LAB_DAYS, 1 + Math.floor(m / 60 * LAB_DAYS))}` : `${LAB_HOUR + Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const labWhen = m => patient() ? `on ${labTime(m).toLowerCase()}` : `at ${labTime(m)}`;
const labName = c => c === LAB_TRAP ? 'Spare computer' : LAB[c].name;
const stopped = () => lab.choice === 'cut';
const labRoutes = () => [...lab.normal, ...lab.attack];
const reachedBy = m => lab.attack.filter(a => a.minute <= m && !(stopped() && a.minute > lab.alert.minute));

/* One week of normal logins, then the attack. The detector reads all of them, one by one. */
function planAttack() {
  const n = LAB.length, usual = c => [7, (c + 1) % n, (c + 6) % n].filter((to, i, all) => to !== c && all.indexOf(to) === i && !(c === lab.from && to === lab.goal));
  const detector = new LabDetector(LAB_LIMIT), log = [], begin = 7 * 86400 + LAB_HOUR * 3600, span = patient() ? LAB_DAYS * 86400 : 3600;
  for (let day = 0; day < 7; day++) for (let c = 0; c < n; c++) usual(c).forEach((to, i) => log.push([day * 86400 + (9 + i * 2) * 3600 + c * 60, c, to, false]));
  lab.normal = LAB.flatMap((_, c) => usual(c).slice(0, 1).map(to => ({ from: c, to, minute: 4 + (c * 11) % 52, red: false }))).filter(r => r.from !== lab.from);
  const P = lab.view.computers, new_ = P.map((_, c) => c).filter(c => c !== lab.from && c !== lab.goal && !usual(lab.from).includes(c) && c !== LAB_TRAP);
  new_.sort((a, b) => Math.abs(P[a].x - P[lab.from].x) - Math.abs(P[b].x - P[lab.from].x));                  // the near ones first
  if (lab.trap) new_.splice((lab.from * 5 + lab.goal * 3) % (new_.length + 1), 0, LAB_TRAP);                  // the attacker does not know the trap: it can come early, late or never
  const way = new_.slice(0, LAB_REACHED - 1); way.splice(Math.min(6, way.length), 0, lab.goal);
  lab.attack = way.map((to, i) => ({ from: lab.from, to, minute: LAB_FIRST + i * LAB_STEP, red: true }));
  for (const r of labRoutes()) log.push([begin + r.minute / 60 * span, r.from, r.to, r.red && lab.how !== 'other']);
  const alerts = log.sort((a, b) => a[0] - b[0]).map(l => detector.login(...l)).filter(Boolean), first = alerts.find(a => a.from === lab.from), trapped = lab.attack.find(a => a.to === LAB_TRAP);
  lab.breaks = lab.attack.find(a => a.to === lab.goal).minute + 3;                                             // soon after that the wrong order is sent
  // the first thing that gives an alert: the login detector, the trap, or the machine together with the new login to its computer
  lab.alert = [first && { kind: 'hacked', minute: (first.time - begin) / span * 60, count: first.count }, trapped && { kind: 'trap', minute: trapped.minute }, { kind: 'machine', minute: lab.breaks }].filter(Boolean).sort((a, b) => a.minute - b.minute)[0];
  lab.alert.all = alerts.length;
  lab.view.setTrap(lab.trap); lab.view.setRoutes(labRoutes()); lab.view.setMachine(LAB[lab.goal].area, false);
}
function resetLab() { lab.clock = 0; lab.playing = false; lab.choice = ''; planAttack(); drawLab(); }

// ---------- Drawing ----------
const labAlarm = () => lab.clock >= lab.alert.minute, broken = () => lab.clock >= lab.breaks && !(stopped() && lab.alert.minute < lab.breaks);
function drawLab() {
  const v = lab.view; if (!v) return;
  const flight = 3.2, m = lab.clock, here = reachedBy(m), source = LAB[lab.from].name, kind = lab.alert.kind, goal = LAB[lab.goal], begun = m > 0, over = m >= 60;
  v.setProgress(labRoutes().map(r => r.red && stopped() && r.minute > lab.alert.minute ? 0 : (m - (r.minute - flight)) / flight));
  LAB.forEach((_, c) => v.setComputer(c, c === lab.from ? (stopped() ? 'cut' : begun ? 'source' : 'chosen') : here.some(a => a.to === c) ? 'reached' : c === lab.hover ? 'chosen' : 'calm'));
  if (lab.trap) v.setComputer(LAB_TRAP, here.some(a => a.to === LAB_TRAP) ? 'reached' : 'trap');
  v.setMachine(null, broken());

  let title = 'My lab', words = 'Click a building to look at it. Drag to turn the table, scroll to zoom. Press play to start the attack.';
  const many = goal.what.endsWith('s'), is = many ? 'are' : 'is', was = many ? 'were' : 'was', before = patient() ? 'one day' : `${lab.breaks - lab.attack.find(a => a.to === lab.goal).minute} minutes`;
  if (broken() && stopped()) { title = 'The attack is stopped'; words = `The ${goal.what} ${was} attacked, but the ${source} computer is cut off and can do nothing more.`; }
  else if (broken() && kind === 'machine') { title = `The ${goal.what} ${is} under attack`; words = `The numbers no longer fit together, and the ${source} computer logged in to the ${goal.name} computer for the first time ${before} earlier. So it is an attack, not a fault.`; }
  else if (broken()) { title = `The ${goal.what} ${is} under attack`; words = `A wrong order came from the ${goal.name} computer. The second alert came ${labWhen(lab.breaks)}, because the numbers of the machine no longer fit together.`; }
  else if (stopped()) { title = `Stopped after ${here.length} computers`; words = `The ${source} computer is cut off. The attacker never reached the ${goal.name} computer.`; }
  else if (labAlarm() && kind === 'trap') { title = `The ${source} computer touched the trap`; words = `Nobody needs the spare computer, so one login is enough for an alert.${patient() ? ' Being patient did not help.' : lab.how === 'other' ? ' The login type does not matter.' : ''}`; }
  else if (labAlarm()) { title = `The ${source} computer is hacked`; words = `It logged in to ${here.length} computers it had never used. The alert came ${labWhen(lab.alert.minute)}, ${lab.alert.minute - LAB_FIRST} minutes after the first one.`; }
  else if (begun && patient()) { title = 'A patient attacker'; words = 'One new computer every two days. That is too slow for the login detector, so it stays silent.'; }
  else if (begun && lab.how === 'other') { title = 'An attacker without NTLM'; words = 'The login detector only counts NTLM logins, so it stays silent.'; }
  else if (begun) { title = 'An hour in the lab'; words = `Red lines are logins to computers that the ${source} computer had never used. Blue lines are normal work.`; }
  say('labTitle', title); say('labWords', words);

  say('labPlace', broken() && kind !== 'machine' ? `Second alert ${labWhen(lab.breaks)}` : labAlarm() ? `Alert ${labWhen(lab.alert.minute)}` : begun ? 'No alert yet' : 'Example attack');
  $('labPanel').classList.toggle('alarm', labAlarm() && !stopped());
  say('labWho', source); say('labClock', labTime(Math.min(m, 60)));
  say('labNew', here.length); say('labNewText', `${plural(here.length, 'computer', 'computers')} it had never used`); say('labLimit', lab.how === 'other' ? 0 : LAB_LIMIT); say('labLimitText', { fast: 'new computers are the limit', slow: 'in 7 days would be too many', other: 'of them used NTLM' }[lab.how]);
  $('labSetup').hidden = begun; $('labCounts').hidden = !begun;
  const ask = labAlarm() && !lab.choice; $('labCut').hidden = $('labWait').hidden = !ask; $('labAgain').hidden = !(over || (lab.choice && !lab.playing)); $('labPlay').disabled = ask;
  drawPlace();
  const wanted = lab.playing ? 'pause' : 'play';
  if ($('labPlay').dataset.shows !== wanted) { $('labPlay').dataset.shows = wanted; $('labPlay').setAttribute('aria-label', lab.playing ? 'Pause' : 'Play the attack'); $('labPlay').innerHTML = lab.playing ? '<svg width="14" height="14"><path d="M1 0h4v14H1zM9 0h4v14H9z"/></svg>' : '<svg width="14" height="14"><path d="M2 0v14l12-7z"/></svg>'; }
  drawLabTrack(); chooseLabPins();
}
function drawLabTrack() {
  const box = $('labTrack'), k = rem(), w = box.getBoundingClientRect().width || 300, y = 14 * k, x = m => m / 60 * (w - 2);
  box.innerHTML = line(0, y, w, y, INK, 'stroke-width="1.2"') + lab.attack.map(a => rect(x(a.minute), 5 * k, 2, 18 * k, RED, `opacity="${a.minute <= lab.clock && !(stopped() && a.minute > lab.alert.minute) ? 1 : 0.2}"`)).join('')
    + (labAlarm() ? rect(x(lab.alert.minute) - 1, 0, 3, 28 * k, INK) + text(clamp(x(lab.alert.minute), 66 * k, w - 66 * k), 37 * k, `alert ${labTime(lab.alert.minute).toLowerCase()}`, `class="bold" ${middle}`) : '')
    + rect(x(Math.min(60, lab.clock)), 0, 3, 28 * k, INK) + text(0, 37 * k, labTime(0), 'class="soft"') + text(w, 37 * k, labTime(60), `class="soft" ${end}`);
}

/* Names in the picture: the attacker, the last computer it reached, the machine. */
function chooseLabPins() {
  const want = new Map(), here = reachedBy(lab.clock), last = here.at(-1), goal = LAB[lab.goal], a = goal.area;
  if (lab.clock > 0) want.set('from', [LAB[lab.from].name, stopped() ? 'cut off' : labAlarm() ? 'disconnect this one' : 'the attacker is here', lab.view.computers[lab.from].top, 30, 44]);
  else want.set('from', [LAB[lab.from].name, 'the attacker starts here', lab.view.computers[lab.from].top, 30, 44]);
  if (last && !broken() && !stopped() && lab.clock < 60) want.set('last', [labName(last.to), last.to === LAB_TRAP ? 'the trap' : 'new', lab.view.computers[last.to].top, 26, -34]);
  if (broken()) want.set('goal', [goal.name, `wrong order to the ${goal.what}`, [(a[0] + a[2]) / 2, 5, (a[1] + a[3]) / 2], 34, -58]);
  if (lab.trap && last?.to !== LAB_TRAP && !broken()) want.set('trap', [labName(LAB_TRAP), 'the trap', lab.view.computers[LAB_TRAP].top, -60, 52]);
  if (lab.hover >= 0 && lab.hover !== lab.from && lab.clock === 0) want.set('hover', [LAB[lab.hover].name, 'start here instead', lab.view.computers[lab.hover].top, 26, -34]);
  for (const [id, pin] of lab.pins) if (!want.has(id)) { pin.box.remove(); lab.pins.delete(id); }
  for (const [id, [name, more, at, dx, dy]] of want) {
    let pin = lab.pins.get(id);
    if (!pin) { const box = document.createElement('div'); box.className = 'pin on'; box.innerHTML = '<i></i><p><b></b> <span></span></p>'; $('labPins').append(box); pin = { box }; lab.pins.set(id, pin); }
    if (pin.text !== name + more) { pin.text = name + more; pin.box.querySelector('b').textContent = name; pin.box.querySelector('span').textContent = more; pin.width = pin.box.children[1].offsetWidth; }
    Object.assign(pin, { at, dx, dy });
  }
  placeLabPins();
}
function placeLabPins() {
  const k = rem(), box = $('labCanvas'), width = box.clientWidth, height = box.clientHeight, p = $('labPanel'), right = p.offsetLeft + p.offsetWidth, top = p.offsetTop;
  for (const pin of lab.pins.values()) {
    const [x, y] = lab.view.project(...pin.at), out = x < 0 || x > width || y < 0 || y > height || (x < right && y > top); pin.box.classList.toggle('on', !out); if (out) continue;
    const px = x + pin.dx * k, left = clamp(px, 6, Math.max(6, width - pin.width - 6)); let py = clamp(y + pin.dy * k, 70 * k, height - 24 * k); if (left < right && py + 20 * k > top) py = top - 24 * k;
    const ex = clamp(px, left, left + pin.width) - x, ey = py - y; pin.box.children[0].style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(ey, ex)}rad) scaleX(${Math.hypot(ex, ey)})`; pin.box.children[1].style.transform = `translate(${left}px, ${py - 14 * k}px)`;
  }
}

// ---------- Playing ----------
function playLab() { if (lab.clock >= 60) resetLab(); lab.playing = true; if (calmMotion.matches) { lab.clock = lab.choice ? 60 : lab.alert.minute; lab.playing = false; } drawLab(); }
function moveLab(dt) {
  const near = lab.view.distance() < lab.far * 0.72; if (near !== $('lab').classList.contains('near')) { $('lab').classList.toggle('near', near); if (!near && lab.place >= 0) { lab.place = -1; drawPlace(); } }
  if (lab.playing) lab.view.wake();
  if (!lab.playing || demo.paused) { placeLabPins(); return; }
  const before = lab.clock; lab.clock = Math.min(60, lab.clock + dt * 60 / LAB_SECONDS);
  if (!lab.choice && before < lab.alert.minute && lab.clock >= lab.alert.minute) { lab.clock = lab.alert.minute; lab.playing = false; if (!demo.on && lab.view.distance() < lab.far * 0.72) wholeLab(1.2); }      // wait for the person in front of the screen
  if (lab.clock >= 60) lab.playing = false;
  drawLab();
}
function answerLab(choice) { lab.choice = choice; lab.playing = true; if (calmMotion.matches) { lab.clock = 60; lab.playing = false; } drawLab(); }

/* The part of the screen that is free: [left, top, right, bottom]. */
function labFree() {
  const k = rem(), w = $('labCanvas').clientWidth, h = $('labCanvas').clientHeight;
  return demo.on ? [30 * k, 40 * k, w - 30 * k, h - 124 * k] : w > 860 ? [300 * k, 92 * k, w - 24 * k, h - 70 * k] : [6, 190 * k, w - 6, h - 230 * k];
}
/* The whole table. */
function wholeLab(seconds) {
  const corners = [[0, 0, -7], [0, 0, 43], [112, 0, -7], [112, 0, 43], [100, 10, 28], [90, 9, 4], ...(lab.trap ? [[114, 0, 47]] : [])];
  const view = lab.view.fit(corners, labFree(), [0.24, 0.8, 0.8], 28); lab.far = Math.hypot(...view.from.map((v, i) => v - view.at[i])); lab.place = -1; drawPlace(); lab.view.fly(view, seconds);
}
const boxCorners = ([x0, z0, x1, z1, h]) => [0, h].flatMap(y => [[x0, y, z0], [x1, y, z0], [x0, y, z1], [x1, y, z1]]);
function visitPlace(i, seconds = 1.5, from = null) {
  const p = PLACES[i], b = p.view || p.boxes[0]; lab.place = i; lab.over = -1; lab.view.setSpot(null); drawPlace();
  lab.view.fly(lab.view.fit(boxCorners(b), labFree(), from || [0.26, p.steep ? 1.15 : 0.62, 0.8], 28), seconds);
}
/* What the clicked place is, and what one can do with it. */
function drawPlace() {
  const p = PLACES[lab.place], can = p && p.computer >= 0 && lab.clock === 0; $('labInfo').hidden = !p; if (!p) return;
  say('labInfoName', p.name); say('labInfoText', p.text); $('labTarget').hidden = $('labStart').hidden = !can; if (!can) return;
  const goal = p.computer === lab.goal, start = p.computer === lab.from; $('labTarget').disabled = goal; say('labTarget', goal ? 'This is the target' : 'Attack this'); $('labStart').disabled = start; say('labStart', start ? 'The attacker is here' : 'Start the attack here');
}

// ---------- Opening the page ----------
let labLoading = null;
function openLab() {
  if (lab.view) { lab.view.setVisible(true); drawLab(); return; }
  if (labLoading) return;
  $('loading').textContent = 'Building the lab'; $('loading').hidden = false;
  labLoading = new Promise((done, failed) => { const s = document.createElement('script'); s.src = 'lib/lab3d.js'; s.onload = done; s.onerror = failed; document.head.append(s); })
    .then(() => new Promise(done => setTimeout(done, 60))).then(() => {
      lab.view = LAB3D.createLab($('labCanvas')); wholeLab(0); lab.view.onFrame(moveLab); if (new URLSearchParams(location.search).has('speed')) showLabSpeed(); resetLab(); $('lab').dataset.ready = '1'; $('loading').hidden = true; lab.view.setVisible(state.view === 'lab');
    }).catch(error => { console.error(error); $('loading').textContent = 'This browser could not draw the 3D lab.'; setTimeout(() => { $('loading').hidden = true; }, 4000); labLoading = null; });
}
/* index.html?speed shows the speed of the lab as well. At rest it draws 30 pictures a second on purpose. */
function showLabSpeed() {
  const box = document.createElement('p'); box.className = 'speed'; box.style.bottom = '2.6rem'; document.body.append(box); let count = 0, since = performance.now();
  lab.view.onFrame(() => { count++; const now = performance.now(); if (now - since > 500) { box.textContent = `Lab: ${Math.round(1000 * count / (now - since))} pictures a second, sharpness ${Math.round(lab.view.info().ratio * 100)}%`; count = 0; since = now; } });
}
const closeLab = () => { lab.playing = false; lab.view?.setVisible(false); };

for (const [id, key] of [['labFrom', 'from'], ['labGoal', 'goal']]) {
  $(id).innerHTML = LAB.map((c, i) => `<option value="${i}">${key === 'goal' ? `${c.name}: ${c.what}` : c.name}</option>`).join(''); $(id).value = lab[key];
  $(id).addEventListener('change', e => { lab[key] = +e.target.value; if (lab.from === lab.goal) { lab.goal = lab.from === 5 ? 12 : 5; $('labGoal').value = lab.goal; if (lab.from === lab.goal) { lab.from = 4; $('labFrom').value = 4; } } resetLab(); });
}
$('labHow').addEventListener('change', e => { lab.how = e.target.value; resetLab(); });
$('labTrap').addEventListener('click', e => { lab.trap = !lab.trap; e.currentTarget.setAttribute('aria-checked', lab.trap); resetLab(); wholeLab(0.9); });
function choose(id, c) { $(id).value = c; $(id).dispatchEvent(new Event('change')); }
function startAt(c) { if (c >= 0 && lab.clock === 0 && c !== lab.from) choose('labFrom', c); }
{
  const box = $('labCanvas'), tip = $('labTip'); let down = null;
  const spotAt = e => {                                  // [console, place in PLACE_BOXES], only the nearest one
    const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (!lab.view) return [-1, -1];
    return lab.view.pick(x, y, PLACE_BOXES.map(p => p.box));
  };
  const over = (c, b, e) => {
    const p = b < 0 ? -1 : PLACE_BOXES[b].place;
    box.classList.toggle('hit', p >= 0 || (c >= 0 && lab.clock === 0)); tip.classList.toggle('on', p >= 0);
    if (p >= 0) { const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (p !== lab.over) tip.innerHTML = `<b>${PLACES[p].name}</b>${p === lab.place ? '' : 'click to look at it'}`; tip.style.transform = `translate(${clamp(x + 16, 8, box.clientWidth - tip.offsetWidth - 8)}px, ${y + 20}px)`; }
    if (p !== lab.over) { lab.over = p; lab.view?.wake(); lab.view?.setSpot(b < 0 ? null : PLACE_BOXES[b].box); }
    if (c !== lab.hover) { lab.hover = c; if (lab.view) drawLab(); }
  };
  box.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  box.addEventListener('pointermove', oncePerFrameWith(e => { if (demo.on || e.pointerType === 'touch') return; if (e.buttons) over(-1, -1, e); else over(...spotAt(e), e); }));
  box.addEventListener('pointerleave', e => over(-1, -1, e));
  box.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6 || demo.on) { down = null; return; }
    down = null; const [c, b] = spotAt(e); if (c >= 0) startAt(c); else if (b >= 0) { tip.classList.remove('on'); visitPlace(PLACE_BOXES[b].place); }
  });
}
$('labWhole').addEventListener('click', () => wholeLab(1.3));
$('labTarget').addEventListener('click', () => { const i = lab.place; choose('labGoal', PLACES[i].computer); drawPlace(); });
$('labStart').addEventListener('click', () => { const i = lab.place; choose('labFrom', PLACES[i].computer); drawPlace(); });
function oncePerFrameWith(f) { let last = null; return e => { if (!last) requestAnimationFrame(() => { const l = last; last = null; f(l); }); last = e; }; }
$('labPlay').addEventListener('click', () => { if (lab.playing) { lab.playing = false; drawLab(); } else playLab(); });
$('labCut').addEventListener('click', () => answerLab('cut'));
$('labWait').addEventListener('click', () => answerLab('wait'));
$('labAgain').addEventListener('click', resetLab);
document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => { lab.light = b.dataset.light; lab.view?.setMode(lab.light); document.querySelectorAll('[data-light]').forEach(q => q.setAttribute('aria-pressed', q === b)); }));
addEventListener('resize', oncePerFrame(() => { if (lab.view) { lab.view.resize(); if (state.view === 'lab') { if (!demo.on) wholeLab(0); drawLab(); } } }));
