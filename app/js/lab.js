/* My lab: the cyber lab as a 3D model, with an example attack on it.
   The logins here are made up, because the lab has not given us its records. The detector is the real one:
   LabDetector does the same as SourceDetector in src/models/source.py, only with a lower limit for a small network. */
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
  { name: 'Government building', what: 'power', area: [53.4, 1, 66.4, 13.6] },
  { name: 'City block', what: 'power', area: [66.8, 1, 79.8, 13.2] },
  { name: 'Hotel', what: 'fire alarm', area: [81.2, 0.6, 91.8, 13.6] },
  { name: 'Refinery', what: 'valve', area: [93.8, 0.8, 111.4, 13.8] },
];
const LAB_LIMIT = 4;                                     // new computers until the alert; 10 in the big network
const LAB_STEP = 5, LAB_FIRST = 6, LAB_REACHED = 8;      // the attacker moves on every 5 minutes, from minute 6, to 8 computers
const LAB_SECONDS = 15;                                  // the hour is played in this time
const LAB_HOUR = 14;

class LabDetector {
  constructor(limit) { this.limit = limit; this.known = new Set(); this.usual = {}; this.today = {}; this.recent = {}; this.alerted = new Set(); this.first = this.day = null; }
  login(time, from, to) {                                // returns an alert or null
    const day = Math.floor(time / 86400);
    if (this.day === null) this.first = this.day = day;
    if (day > this.day) { if (this.day !== this.first) for (const c in this.today) if (!this.alerted.has(+c)) this.usual[c] = Math.max(this.usual[c] || 0, this.today[c]); this.today = {}; this.alerted.clear(); this.day = day; }
    const key = `${from} ${to}`; if (from === to || this.known.has(key)) return null;
    this.known.add(key); this.today[from] = (this.today[from] || 0) + 1;
    if (day === this.first || this.alerted.has(from)) return null;
    const recent = (this.recent[from] || []).filter(v => v[0] > time - 7 * 86400); recent.push([time, to]); this.recent[from] = recent;
    if (recent.length - (this.usual[from] || 0) < this.limit) return null;
    this.alerted.add(from); this.recent[from] = []; return { time, from, count: recent.length };
  }
}

const lab = { view: null, from: 4, goal: 5, clock: 0, playing: false, choice: '', attack: [], normal: [], alert: null, breaks: 0, pins: new Map(), light: 'night', hover: -1 };
const labTime = m => `${LAB_HOUR + Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const stopped = () => lab.choice === 'cut';
const labRoutes = () => [...lab.normal, ...lab.attack];
const reachedBy = m => lab.attack.filter(a => a.minute <= m && !(stopped() && a.minute > lab.alert.minute));

/* One week of normal logins, then the attack of today. The detector reads all of them, one by one. */
function planAttack() {
  const n = LAB.length, usual = c => [7, (c + 1) % n, (c + 6) % n].filter((to, i, all) => to !== c && all.indexOf(to) === i);
  const detector = new LabDetector(LAB_LIMIT), log = [];
  for (let day = 0; day < 7; day++) for (let c = 0; c < n; c++) usual(c).forEach((to, i) => log.push([day * 86400 + (9 + i * 2) * 3600 + c * 60, c, to]));
  lab.normal = LAB.flatMap((_, c) => usual(c).slice(0, 1).map(to => ({ from: c, to, minute: 1 + (c * 11) % 54, red: false }))).filter(r => r.from !== lab.from);
  const P = lab.view.computers, new_ = LAB.map((_, c) => c).filter(c => c !== lab.from && c !== lab.goal && !usual(lab.from).includes(c));
  new_.sort((a, b) => Math.abs(P[a].x - P[lab.from].x) - Math.abs(P[b].x - P[lab.from].x));                  // the near ones first
  const way = new_.slice(0, LAB_REACHED - 1); way.splice(Math.min(6, way.length), 0, lab.goal);
  lab.attack = way.map((to, i) => ({ from: lab.from, to, minute: LAB_FIRST + i * LAB_STEP, red: true }));
  for (const r of labRoutes()) log.push([7 * 86400 + LAB_HOUR * 3600 + r.minute * 60, r.from, r.to]);
  const alerts = log.sort((a, b) => a[0] - b[0]).map(l => detector.login(...l)).filter(Boolean);
  const first = alerts.find(a => a.from === lab.from); lab.alert = { minute: (first.time - 7 * 86400 - LAB_HOUR * 3600) / 60, count: first.count, all: alerts.length };
  lab.breaks = lab.attack.find(a => a.to === lab.goal).minute + 3;                                             // three minutes later the wrong order is sent
  lab.view.setRoutes(labRoutes()); lab.view.setMachine(LAB[lab.goal].area, false);
}
function resetLab() { lab.clock = 0; lab.playing = false; lab.choice = ''; planAttack(); drawLab(); }

// ---------- Drawing ----------
const labAlarm = () => lab.clock >= lab.alert.minute, broken = () => !stopped() && lab.clock >= lab.breaks;
function drawLab() {
  const v = lab.view; if (!v) return;
  const flight = 3.2, m = lab.clock, here = reachedBy(m), source = LAB[lab.from].name, goal = LAB[lab.goal], begun = m > 0, over = m >= 60;
  v.setProgress(labRoutes().map(r => r.red && stopped() && r.minute > lab.alert.minute ? 0 : (m - (r.minute - flight)) / flight));
  LAB.forEach((_, c) => v.setComputer(c, c === lab.from ? (stopped() ? 'cut' : begun ? 'source' : 'chosen') : here.some(a => a.to === c) ? 'reached' : c === lab.hover ? 'chosen' : 'calm'));
  v.setMachine(null, broken());

  let title = 'My lab', words = `${LAB.length} computers around one table. Choose where the attacker starts, then press play.`;
  if (broken()) { title = `The ${goal.what} is under attack`; words = `A wrong order came from the ${goal.name} computer. The second alert came at ${labTime(lab.breaks)}, because the numbers of the machine no longer fit together.`; }
  else if (stopped()) { title = `Stopped after ${lab.alert.count} computers`; words = `The ${source} computer is cut off. The attacker never reached the ${goal.name} computer.`; }
  else if (labAlarm()) { title = `The ${source} computer is hacked`; words = `It logged in to ${here.length} computers it had never used. The alert came at ${labTime(lab.alert.minute)}, ${lab.alert.minute - LAB_FIRST} minutes after the first one.`; }
  else if (begun) { title = 'An hour in the lab'; words = `Red lines are logins to computers that the ${source} computer had never used. Blue lines are normal work.`; }
  say('labTitle', title); say('labWords', words);

  say('labPlace', broken() ? `Second alert at ${labTime(lab.breaks)}` : labAlarm() ? `Alert at ${labTime(lab.alert.minute)}` : begun ? 'No alert yet' : 'Example attack');
  $('labPanel').classList.toggle('alarm', labAlarm() && !stopped());
  say('labWho', source); say('labClock', labTime(Math.min(m, 60)));
  say('labNew', here.length); say('labNewText', `${plural(here.length, 'computer', 'computers')} it had never used`); say('labLimit', LAB_LIMIT); say('labLimitText', 'new computers are the limit');
  $('labSetup').hidden = begun; $('labCounts').hidden = !begun;
  const ask = labAlarm() && !lab.choice; $('labCut').hidden = $('labWait').hidden = !ask; $('labAgain').hidden = !(over || (lab.choice && !lab.playing)); $('labPlay').disabled = ask;
  const wanted = lab.playing ? 'pause' : 'play';
  if ($('labPlay').dataset.shows !== wanted) { $('labPlay').dataset.shows = wanted; $('labPlay').setAttribute('aria-label', lab.playing ? 'Pause' : 'Play the attack'); $('labPlay').innerHTML = lab.playing ? '<svg width="14" height="14"><path d="M1 0h4v14H1zM9 0h4v14H9z"/></svg>' : '<svg width="14" height="14"><path d="M2 0v14l12-7z"/></svg>'; }
  drawLabTrack(); chooseLabPins();
}
function drawLabTrack() {
  const box = $('labTrack'), k = rem(), w = box.getBoundingClientRect().width || 300, y = 14 * k, x = m => m / 60 * (w - 2);
  box.innerHTML = line(0, y, w, y, INK, 'stroke-width="1.2"') + lab.attack.map(a => rect(x(a.minute), 5 * k, 2, 18 * k, RED, `opacity="${a.minute <= lab.clock && !(stopped() && a.minute > lab.alert.minute) ? 1 : 0.2}"`)).join('')
    + (labAlarm() ? rect(x(lab.alert.minute) - 1, 0, 3, 28 * k, INK) + text(clamp(x(lab.alert.minute), 60 * k, w - 60 * k), 37 * k, `alert ${labTime(lab.alert.minute)}`, `class="bold" ${middle}`) : '')
    + rect(x(Math.min(60, lab.clock)), 0, 3, 28 * k, INK) + text(0, 37 * k, labTime(0), 'class="soft"') + text(w, 37 * k, labTime(60), `class="soft" ${end}`);
}

/* Names in the picture: the attacker, the last computer it reached, the machine. */
function chooseLabPins() {
  const want = new Map(), here = reachedBy(lab.clock), last = here.at(-1), goal = LAB[lab.goal], a = goal.area;
  if (lab.clock > 0) want.set('from', [LAB[lab.from].name, stopped() ? 'cut off' : labAlarm() ? 'disconnect this one' : 'the attacker is here', lab.view.computers[lab.from].top, 30, 44]);
  else want.set('from', [LAB[lab.from].name, 'the attacker starts here', lab.view.computers[lab.from].top, 30, 44]);
  if (last && !broken() && !stopped() && lab.clock < 60) want.set('last', [LAB[last.to].name, 'new', lab.view.computers[last.to].top, 26, -34]);
  if (broken()) want.set('goal', [goal.name, `wrong order to the ${goal.what}`, [(a[0] + a[2]) / 2, 5, (a[1] + a[3]) / 2], 34, -58]);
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
  if (!lab.playing) { placeLabPins(); return; }
  const before = lab.clock; lab.clock = Math.min(60, lab.clock + dt * 60 / LAB_SECONDS);
  if (!lab.choice && before < lab.alert.minute && lab.clock >= lab.alert.minute) { lab.clock = lab.alert.minute; lab.playing = false; }      // wait for the person in front of the screen
  if (lab.clock >= 60) lab.playing = false;
  drawLab();
}
function answerLab(choice) { lab.choice = choice; lab.playing = true; if (calmMotion.matches) { lab.clock = 60; lab.playing = false; } drawLab(); }

/* The whole table, in the part of the screen that is free. */
function wholeLab(seconds) {
  const k = rem(), w = $('labCanvas').clientWidth, h = $('labCanvas').clientHeight, wide = w > 860, corners = [[0, 0, -7], [0, 0, 43], [112, 0, -7], [112, 0, 43], [100, 10, 28], [90, 9, 4]];
  lab.view.fly(lab.view.fit(corners, wide ? [300 * k, 92 * k, w - 24 * k, h - 70 * k] : [6, 190 * k, w - 6, h - 230 * k], [0.24, 0.8, 0.8], 28), seconds);
}

// ---------- Opening the page ----------
let labLoading = null;
function openLab() {
  if (lab.view) { lab.view.setVisible(true); drawLab(); return; }
  if (labLoading) return;
  $('loading').textContent = 'Building the lab'; $('loading').hidden = false;
  labLoading = new Promise((done, failed) => { const s = document.createElement('script'); s.src = 'lib/lab3d.js'; s.onload = done; s.onerror = failed; document.head.append(s); })
    .then(() => new Promise(done => setTimeout(done, 60))).then(() => {
      lab.view = LAB3D.createLab($('labCanvas')); wholeLab(0); lab.view.onFrame(moveLab); resetLab(); $('lab').dataset.ready = '1'; $('loading').hidden = true; lab.view.setVisible(state.view === 'lab');
    }).catch(error => { console.error(error); $('loading').textContent = 'This browser could not draw the 3D lab.'; setTimeout(() => { $('loading').hidden = true; }, 4000); labLoading = null; });
}
const closeLab = () => { lab.playing = false; lab.view?.setVisible(false); };

for (const [id, key] of [['labFrom', 'from'], ['labGoal', 'goal']]) {
  $(id).innerHTML = LAB.map((c, i) => `<option value="${i}">${key === 'goal' ? `${c.name}: ${c.what}` : c.name}</option>`).join(''); $(id).value = lab[key];
  $(id).addEventListener('change', e => { lab[key] = +e.target.value; if (lab.from === lab.goal) { lab.goal = lab.from === 5 ? 12 : 5; $('labGoal').value = lab.goal; if (lab.from === lab.goal) { lab.from = 4; $('labFrom').value = 4; } } resetLab(); });
}
function startAt(c) { if (c < 0 || lab.clock > 0 || c === lab.from) return; $('labFrom').value = c; $('labFrom').dispatchEvent(new Event('change')); }
{
  const box = $('labCanvas'); let down = null;
  const at = e => { const r = box.getBoundingClientRect(); return lab.view ? lab.view.computerAt(e.clientX - r.left, e.clientY - r.top) : -1; };
  box.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  box.addEventListener('pointermove', oncePerFrameWith(e => { const c = e.buttons ? -1 : at(e); box.classList.toggle('hit', c >= 0 && lab.clock === 0); if (c !== lab.hover) { lab.hover = c; if (lab.view) drawLab(); } }));
  box.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) startAt(at(e)); down = null; });
}
function oncePerFrameWith(f) { let last = null; return e => { if (!last) requestAnimationFrame(() => { const l = last; last = null; f(l); }); last = e; }; }
$('labPlay').addEventListener('click', () => { if (lab.playing) { lab.playing = false; drawLab(); } else playLab(); });
$('labCut').addEventListener('click', () => answerLab('cut'));
$('labWait').addEventListener('click', () => answerLab('wait'));
$('labAgain').addEventListener('click', resetLab);
document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => { lab.light = b.dataset.light; lab.view?.setMode(lab.light); document.querySelectorAll('[data-light]').forEach(q => q.setAttribute('aria-pressed', q === b)); }));
addEventListener('resize', oncePerFrame(() => { if (lab.view) { lab.view.resize(); if (state.view === 'lab') { wholeLab(0); drawLab(); } } }));
