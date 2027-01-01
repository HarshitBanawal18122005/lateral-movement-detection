/* What is chosen (day, detector, alert, page) and what happens on a click.
   The choice is kept in the address after the #, so a reload shows the same thing. */
'use strict';

const DAYS = Array.from({ length: 22 }, (_, i) => 8 + i);
const MODEL_KEYS = ['rule', 'iforest', 'source'];         // 'source' looks for the hacked computer, see src/models/source.py
const FLIGHT = 0.75;                     // seconds an arc needs to fly
const PLAY_SECONDS = 9.5;                // one hour is played in this time
const START = -FLIGHT / PLAY_SECONDS * 3600;

const state = { view: 'city', day: 12, model: 0, limit: 50, list: 'alerts', place: 5, reveal: false };
let items = [], rows = [], sources = [], clock = START, playing = false, played = false, city = null, focusRow = false, chosen = -1;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

const day = () => DATA.days[state.day];
const item = () => items[state.place];
const bySource = () => state.model === 2;                 // its alerts cover a whole day, the others one hour
const cutOff = () => bySource() ? 0 : day().scores[MODEL_KEYS[state.model]][state.limit - 1];
const smooth = () => calmMotion.matches ? 'auto' : 'smooth';

/* Runs f at most once per picture, however often it is asked for. */
function oncePerFrame(f) {
  let asked = false;
  return () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; f(); }); } };
}
/* Writes a text only if it is a new one, so that the page is not laid out again for nothing. */
const said = {};
function say(id, value) { value = String(value); if (said[id] !== value) { said[id] = value; $(id).textContent = value; } }

// ---------- Loading a day ----------

function loadDay(number) {
  if (DATA.days[number]) return Promise.resolve();
  return new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = `data/day${String(number).padStart(2, '0')}.js`;
    script.onload = () => DATA.days[number] ? done() : failed();
    script.onerror = failed;
    document.head.append(script);
  });
}
async function chooseDay(number) {
  const wait = setTimeout(() => { $('loading').textContent = `Loading day ${number}`; $('loading').hidden = false; }, 150);
  try {
    await loadDay(number);
  } catch {
    clearTimeout(wait);
    $('loading').textContent = `Day ${number} could not be loaded. Is the file app/data/day${String(number).padStart(2, '0')}.js there?`;
    $('loading').hidden = false;
    setTimeout(() => { $('loading').hidden = true; }, 4000);
    $('day').value = state.day;
    return;
  }
  clearTimeout(wait);
  $('loading').hidden = true;
  state.day = number;
  city?.clearRoutes();
  city?.setDay(number, day().people, true);
  chooseList('alerts', 0);
  loadNeighbours();
}
/* The days before and after are loaded while nothing else happens, so that changing the day is instant. */
function loadNeighbours() {
  const later = window.requestIdleCallback || (f => setTimeout(f, 600));
  for (const number of [state.day + 1, state.day - 1]) if (DAYS.includes(number)) later(() => loadDay(number).catch(() => {}));
}

// ---------- Choosing an alert ----------

function listOf(kind) {
  if (bySource()) return daySources().filter(s => kind === 'alerts' ? s.time >= 0 : s.time < 0 && s.real);
  const rank = h => h.rank[state.model];
  return day().hours.filter(h => kind === 'alerts' ? rank(h) <= state.limit : h.real && rank(h) > state.limit)
    .sort((a, b) => rank(a) - rank(b));
}
function chooseList(kind, place) {
  state.list = kind;
  items = listOf(kind);
  chooseItem(clamp(place, 0, Math.max(0, items.length - 1)), true);
}
function chooseItem(place, newList) {
  state.place = place;
  playing = false; played = false; clock = START; chosen = -1;
  showRoutes(state.view === 'city');
  if (newList) drawList();
  else markRow(smooth());
  drawAll();
  if (state.view === 'city' && !newList) play();
}
function showRoutes(turn) {
  if (!item()) { rows = []; sources = []; city?.clearRoutes(); city?.touch(); buildTrack(); if (turn) wholeCity(); return; }
  rows = bySource() ? item().rows.filter(r => r[2] === NEW || state.reveal) : rowsOf(item(), state.reveal);
  sources = sourcesOf(rows.filter(r => r[2] === NEW).length ? rows.filter(r => r[2] === NEW) : rows);
  city?.setRoutes(rows.map(r => ({ src: r[3][0][2], dst: r[0], worked: r[3][0][1], isNew: r[2] === NEW && (!bySource() || r[1] < RARE) })));
  buildTrack();
  if (turn) wholeCity();
}
function wholeCity() {
  chosen = -1;
  if (sources.length) city?.turnTo(sources[0]); else city?.home();
}

// ---------- Playing the hour ----------

function play() {
  if (!item()) return;
  if (clock >= 3600) clock = START;
  playing = true;
  if (calmMotion.matches || !city) { clock = 3600; playing = false; played = true; }
  drawPanel(); moveArcs(); choosePins(); drawHeadline();
  city?.wake();
}
function setClock(second) {
  clock = clamp(second, START, 3600);
  if (clock >= 3600) { played = true; playing = false; }
  moveArcs(); drawPanel(); choosePins();
}
function moveArcs() {
  if (!city) return;
  const flight = FLIGHT / PLAY_SECONDS * 3600, done = clock >= 3600;
  city.setProgress(rows.map(r => done ? 1.6 : (clock - (r[3][0][0] - flight)) / flight), clamp((clock - START) / 150, 0, 1));
}

// ---------- Drawing ----------

function drawAll(from) {
  document.body.classList.toggle('revealed', state.reveal);
  document.body.classList.toggle('source', bySource());
  $('day').value = state.day; $('model').value = state.model; $('limit').value = state.limit;
  $('dayBack').disabled = state.day === DAYS[0];
  $('dayNext').disabled = state.day === DAYS.at(-1);
  if (state.view === 'city') { drawPanel(); drawHeadline(); choosePins(); }
  if (state.view === 'evidence') drawCase(from === 'city' ? 480 : 60);
  if (state.view === 'try') drawTry(state.day, state.limit);
  if (state.view === 'machines') drawMachines();
  if (state.view === 'live' && typeof live !== 'undefined') drawLive();
  if (state.view === 'results') drawResults();
  document.body.dataset.view = state.view;              // only now, so that a page is ready before it moves in
  document.querySelectorAll('.bar nav button').forEach(b => {
    const on = b.dataset.page === state.view || (b.dataset.page === 'city' && (state.view === 'evidence' || state.view === 'lab'));
    if (on) { b.setAttribute('aria-current', 'page'); $('mark').style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth})`; }
    else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-where]').forEach(b => b.setAttribute('aria-pressed', b.dataset.where === state.view));
  city?.setVisible(state.view === 'city');
  if (state.view === 'lab') openLab(); else closeLab();
  scrollResults(state.view === 'results');
  saveAddress();
}

const computersSoFar = () => DATA.computers.name.filter((n, c) => n[0] === 'C' && DATA.computers.firstDay[c] <= state.day).length;
const hourText = h => `${clockTime(h)} to ${clockTime(h + 1)}`;
function sourceText() {
  if (!sources.length) return 'by logging in on the computers themselves';
  return sources.length === 1 ? `all from computer ${nameOf(sources[0])}` : `from ${sources.length} computers`;
}
function sourceHeadline(it) {
  const all = daySources().filter(s => s.time >= 0).length;
  if (!it) return `<h1>${state.list === 'missed' ? 'Nothing was missed' : 'A quiet day'}</h1><p>${state.list === 'missed' ? 'Every attack of this day got an alert.' : 'No computer did anything unusual enough for an alert.'}</p>`;
  if (!played) return `<h1>Which computer is hacked?</h1><p>This detector watches where the logins come from. ${it.time >= 0 ? `It gave ${all} ${plural(all, 'alert', 'alerts')} on this day.` : 'This one was missed.'}</p>`;
  return `<h1>${sourceTitle(it)}</h1><p>${it.time >= 0 ? `The alert came at ${dayTime(it.time)}. Disconnect ${it.user} from the network first.` : 'That was not enough for an alert.'}</p>`;
}
let headline = '';
function drawHeadline() {
  const it = item(), next = bySource() ? sourceHeadline(it) : played && it
    ? `<h1>${headlineOf(it)}</h1><p>${it.new ? (it.new === 1 ? `Day ${state.day}, ${hourText(it.hour)}, ${sources.length ? `from computer ${nameOf(sources[0])}` : 'on the computer itself'}.` : `All in one hour, ${sourceText()}.`) : `It made ${whole(it.logins)} ${plural(it.logins, 'login', 'logins')} in this hour. The pale lines show some of them.`}</p>`
    : `<h1>${whole(computersSoFar())} computers in one network</h1><p>Every building is a computer. The more people use it, the taller it stands.</p>`;
  if (next === headline) return;
  const first = !headline;
  headline = next; $('headline').innerHTML = next;
  if (!first && !calmMotion.matches) $('headline').animate([{ opacity: 0, transform: 'translateY(0.6rem)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
}
function drawPanel() {
  const it = item();
  $('alertBack').disabled = $('alertNext').disabled = items.length < 2;
  $('play').disabled = $('open').disabled = !it;
  $('panel').classList.toggle('empty', !it);
  if (!it) { say('place', state.list === 'missed' ? 'No missed attacks' : 'No alert on this day'); say('who', ''); say('clock', `Day ${state.day}`); return; }
  say('open', bySource() && it.time >= 0 ? 'What to do now' : 'See the evidence');
  const minutes = clamp(clock / 60, 0, 60), here = second => clock >= 3600 || second <= clock;
  let all = 0, rare = 0;
  for (const r of rows) if (r[2] === NEW && here(r[3][0][0])) { all++; if (r[1] < RARE) rare++; }
  say('place', `${state.list === 'alerts' ? 'Alert' : 'Missed attack'} ${state.place + 1} of ${items.length}`);
  say('who', shortUser(it.user));
  $('who').classList.toggle('real', state.reveal && it.real);
  if (bySource()) say('clock', `Day ${state.day}, ${dayTime(minutes / 60 * 86400)}`);
  else say('clock', `Day ${state.day}, ${minutes >= 60 ? clockTime(it.hour + 1) : `${it.hour}:${String(Math.floor(minutes)).padStart(2, '0')}`}`);
  say('newCount', all);
  say('newText', bySource() ? `${plural(all, 'computer', 'computers')} it had never reached` : `${plural(all, 'computer', 'computers')} new to ${shortUser(it.user)}`);
  say('rareCount', rare);
  say('rareText', 'of them almost nobody uses');
  if (bySource()) {
    const now = it.time >= 0 && clock * 24 >= it.time;
    $('panel').classList.toggle('alarm', now);
    if (it.time >= 0) say('place', now ? `Alert at ${dayTime(it.time)}` : `Alert ${state.place + 1} of ${items.length}`);
  } else $('panel').classList.remove('alarm');
  const wanted = playing ? 'pause' : 'play';
  if ($('play').dataset.shows !== wanted) {
    $('play').dataset.shows = wanted;
    $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play this hour');
    $('play').innerHTML = playing ? '<svg width="14" height="14"><path d="M1 0h4v14H1zM9 0h4v14H9z"/></svg>' : '<svg width="14" height="14"><path d="M2 0v14l12-7z"/></svg>';
  }
  ticks.forEach((tick, i) => { const on = here(rows[i][3][0][0]); if (tick.on !== on) { tick.on = on; tick.shape.style.opacity = on ? 1 : 0.18; } });
  if (hand) {
    hand.style.transform = `translateX(${minutes / 60 * trackWidth - 1.5}px)`;
    hand.style.opacity = clock > START && clock < 3600 ? 1 : 0;
  }
  if (said.minute !== Math.floor(minutes)) { said.minute = Math.floor(minutes); $('track').setAttribute('aria-valuenow', said.minute); }
}
/* The line under the player with one mark per computer. It is drawn once per alert; playing only moves the hand. */
let ticks = [], hand = null, trackWidth = 300;
function buildTrack() {
  const it = item(), k = rem(), w = trackWidth = $('track').getBoundingClientRect().width || 300, y = 14 * k;
  $('track').innerHTML = !it ? '' : line(0, y, w, y, INK, 'stroke-width="1.2"')
    + rows.map(r => rect(r[3][0][0] / 3600 * (w - 2), 5 * k, 2, 18 * k, r[2] === NEW ? RED : INK, 'class="tick"')).join('')
    + (bySource() && it.time >= 0 ? rect(it.time / 86400 * (w - 2) - 1, 0, 3, 28 * k, INK) + text(clamp(it.time / 86400 * w, 60 * k, w - 60 * k), 37 * k, `alert ${dayTime(it.time)}`, `class="bold" ${middle}`) : '')
    + rect(0, 0, 3, 28 * k, INK, 'class="hand"')
    + text(0, 37 * k, bySource() ? '0:00' : clockTime(it.hour), 'class="soft"') + text(w, 37 * k, bySource() ? '24:00' : clockTime(it.hour + 1), `class="soft" ${end}`);
  ticks = [...$('track').querySelectorAll('.tick')].map(shape => ({ shape, on: null }));
  hand = $('track').querySelector('.hand');
}

function drawTabs() {
  drawMarks();
  if (bySource()) {
    const alerts = listOf('alerts'), missed = listOf('missed'), right = alerts.filter(s => s.real), logins = [...right, ...missed].reduce((n, s) => n + s.attackLogins, 0);
    $('tabs').innerHTML = ['alerts', 'missed'].filter(kind => kind === 'alerts' || state.reveal).map(kind =>
      `<button type="button" data-list="${kind}" aria-pressed="${state.list === kind}">${kind === 'alerts' ? `${alerts.length} ${plural(alerts.length, 'alert', 'alerts')}` : `${missed.length} missed`}</button>`).join('');
    $('reveal').setAttribute('aria-checked', state.reveal);
    $('revealText').textContent = !state.reveal ? 'Guess first, then switch it on.' : !logins ? 'There was no attack on this day.'
      : right.length ? `${right.length} of ${alerts.length} ${plural(alerts.length, 'alert', 'alerts')} is right. ${whole(right.reduce((n, s) => n + s.attackLogins, 0))} of ${whole(logins)} attack logins came from this computer.`
        : `Missed. ${whole(logins)} attack ${plural(logins, 'login', 'logins')} on this day, and no alert for the computer behind ${plural(logins, 'it', 'them')}.`;
    return logins;
  }
  const attacks = day().hours.filter(h => h.real).length, caught = listOf('alerts').filter(h => h.real).length, missed = attacks - caught;
  $('tabs').innerHTML = ['alerts', 'missed'].filter(kind => kind === 'alerts' || state.reveal).map(kind =>
    `<button type="button" data-list="${kind}" aria-pressed="${state.list === kind}">${kind === 'alerts' ? `${state.limit} alerts` : `${missed} missed`}</button>`).join('');
  $('reveal').setAttribute('aria-checked', state.reveal);
  $('revealText').textContent = !state.reveal ? 'Guess first, then switch it on.'
    : attacks ? `${caught} of the ${state.limit} alerts ${plural(caught, 'is', 'are')} real. ${missed} ${plural(missed, 'attack was', 'attacks were')} missed.`
      : 'None of the alerts is real. There was no attack on this day.';
  return attacks;
}
function drawList() {
  const attacks = drawTabs(), m = state.model;
  document.querySelector('aside').classList.toggle('wide', state.list === 'missed' && !bySource());
  $('head').innerHTML = (bySource() ? ['', 'Computer', 'Alert', 'Rare', 'Usual', '', ''] : ['', 'Account', 'Hour', 'New', 'Rare', 'Score', '']).map(t => `<span>${t}</span>`).join('');
  if (bySource()) {
    $('list').innerHTML = items.map((s, i) => `<button type="button" class="row" data-place="${i}" style="--n:${i}"><span>${i + 1}</span><b${s.time >= 0 && isMarked(s) ? ' class="marked-row"' : ''}>${s.user}</b><span>${s.time >= 0 ? dayTime(s.time) : 'none'}</span><span>${s.count}</span><span>${s.usual}</span><span></span>${s.real ? '<i></i>' : '<span></span>'}</button>`).join('')
      || `<p>${state.list === 'missed' ? (attacks ? 'None. The computer behind the attack got an alert.' : 'There was no attack on this day.') : 'No alert. No computer did anything unusual enough on this day.'}</p>`;
    markRow();
    return;
  }
  // all scores of 0 share the last places in random order, so their place says nothing
  $('list').innerHTML = items.map((h, i) => `<button type="button" class="row" data-place="${i}" style="--n:${Math.min(i, 40)}">
      <span>${m === 0 && h.score[0] === 0 ? '' : whole(h.rank[m])}</span><b title="${h.user}">${shortUser(h.user)}</b><span>${clockTime(h.hour)}</span><span>${h.new}</span><span>${h.rare}</span>
      <span>${m ? h.score[1].toFixed(2) : scoreText(h.score[0], cutOff())}</span>${h.real ? '<i></i>' : '<span></span>'}</button>`).join('')
    || `<p>${attacks ? 'None. Every attack of this day got an alert.' : 'There was no attack on this day.'}</p>`;
  markRow();
}
function markRow(way = 'auto') {
  $('list').querySelector('[aria-current]')?.removeAttribute('aria-current');
  const row = $('list').querySelector(`[data-place="${state.place}"]`);
  row?.setAttribute('aria-current', 'true');
  row?.scrollIntoView({ block: 'nearest', behavior: way });
  if (focusRow) { row?.focus({ preventScroll: true }); focusRow = false; }
}

/* One sentence on why the detector was right or wrong. Only shown once the real attacks are revealed. */
function verdictText(it) {
  if (!state.reveal) return '';
  if (bySource()) {
    if (it.time < 0) return `This real attack was missed: ${whole(it.attackLogins)} ${plural(it.attackLogins, 'login', 'logins')} with ${it.attackAccounts} stolen ${plural(it.attackAccounts, 'account', 'accounts')}. The computer reached too few new and rare computers with NTLM.`;
    if (!it.real) return 'The attack list does not name this computer. The alert was a false one.';
    return `This is the attacker's computer. ${whole(it.attackLogins)} attack logins came from it on this day, and ${whole(it.attackAfter)} of them came after the alert.`;
  }
  const alert = it.rank[state.model] <= state.limit;
  if (alert) return it.real ? 'This is a real attack, and it got an alert.' : 'This is normal work. The alert was a false one.';
  if (state.model === 1) return `This real attack was missed. The forest put it in place ${whole(it.rank[1])} of the day, and only the first ${state.limit} are checked.`;
  if (it.new === 0) return 'This real attack was missed. The attacker used only computers this account already knew, so the rule saw nothing new.';
  if (it.rare === 0) return 'This real attack was missed. The new computers are popular ones, and the rule gives no points for those.';
  if (it.score[0] === cutOff()) return `This real attack was missed by chance. Its score is the same as that of the last alert, and equal scores are put in random order.`;
  return `This real attack was missed. Its score of ${scoreText(it.score[0], cutOff())} was not enough, because alerts start at ${cutOff().toFixed(1)}.`;
}
function drawCase(wait) {                              // wait: when the logins start to appear, in ms; nothing moves without it
  const it = item();
  $('case').style.visibility = it ? '' : 'hidden';
  $('todo').hidden = !(it && bySource() && it.time >= 0);
  if (!it) return;
  if (bySource()) {
    $('caseTitle').textContent = sourceTitle(it);
    $('caseText').textContent = it.time >= 0 ? `Day ${state.day}, alert at ${dayTime(it.time)}. The logins of the whole day are shown below.` : `Day ${state.day}, no alert.`;
    $('verdict').textContent = verdictText(it); $('verdict').classList.toggle('normal', !it.real);
    drawSource(it, rows, state.day, calmMotion.matches ? undefined : wait);
    if (wait && wait < 400 && !calmMotion.matches) $('case').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    return;
  }
  $('caseTitle').textContent = headlineOf(it);
  $('caseText').textContent = `Day ${state.day}, ${hourText(it.hour)}, ` + (it.new ? sourceText() : `${whole(it.logins)} ${plural(it.logins, 'login', 'logins')} to ${it.dst} ${plural(it.dst, 'computer', 'computers')}`);
  $('verdict').textContent = verdictText(it);
  $('verdict').classList.toggle('normal', !it.real);
  drawFormula(it, state.model, cutOff(), day().scores[MODEL_KEYS[state.model]].slice(0, state.limit));
  drawLegend(rows);
  drawStrip(it);
  drawLogins(it, rows, calmMotion.matches ? undefined : wait);
  if (wait && wait < 400 && !calmMotion.matches) $('case').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}

// ---------- Names on the city ----------

/* A name is one box and one thin line. While the city turns they are only moved, never drawn again. */
const pins = new Map();
const people = n => n === 0 ? 'nobody before' : `${whole(n)} ${plural(n, 'person', 'people')}`;
function choosePins() {
  if (!city || state.view !== 'city') return;
  measurePanel();
  const wanted = new Map(), k = rem(), show = (c, dx, dy, more) => { if (!wanted.has(c)) wanted.set(c, { dx, dy, more }); };
  if (chosen >= 0) show(chosen, 30, -26, demo.on && chosen === sources[0] ? 'the attacker' : people(day().people[chosen]));
  if (clock <= START + 1) { const top = city.tallest(); if (chosen < 0 && !demo.on) show(top, 26, -30, people(day().people[top])); }
  else if (sources.length) show(sources[0], 34, 40, state.reveal && item().real && DATA.computers.redTeam.includes(sources[0]) ? 'the attacker' : bySource() ? (item().time >= 0 && clock * 24 >= item().time ? 'disconnect this one' : 'watch this one') : 'the source');
  if (demo.on && playing) for (const c of demo.landed) show(c, 26, -30, people(day().people[c]));
  if (played && chosen < 0 && !document.body.classList.contains('ending') && city.size[0] > 700) {                           // the two least used computers that were reached and can be seen
    const rare = rows.filter(r => r[2] === NEW && r[0] !== sources[0] && city.exists(r[0])).sort((a, b) => a[1] - b[1]).slice(0, 14).filter(r => city.sees(r[0]));
    if (rare.length) {
      const at = city.project(rare[0][0]), centre = city.size[0] / 2;
      const second = rare.slice(1).find(r => { const p = city.project(r[0]); return Math.hypot(p[0] - at[0], p[1] - at[1]) > 300 * k; });
      for (const r of [rare[0], second]) if (r) {
        const old = pins.get(r[0]), right = old && !old.gone ? old.dx > 0 : city.project(r[0])[0] > centre;      // a name does not jump to the other side
        show(r[0], right ? 24 : -22, right ? 38 : -42, people(r[1]));
      }
    }
  }
  for (const [c, pin] of pins) if (!wanted.has(c) && !pin.gone) {
    pin.gone = true; pin.box.classList.remove('on');
    pin.timer = setTimeout(() => { pin.box.remove(); pins.delete(c); }, 260);
  }
  for (const [c, want] of wanted) {
    let pin = pins.get(c);
    if (!pin) {
      const box = document.createElement('div'); box.className = 'pin'; box.innerHTML = '<i></i><p><b></b> <span></span></p>';
      box.querySelector('b').textContent = nameOf(c);
      $('pins').append(box); pin = { box, stem: box.children[0], label: box.children[1], width: 0 }; pins.set(c, pin);
    }
    clearTimeout(pin.timer); pin.gone = false; pin.dx = want.dx; pin.dy = want.dy;
    if (pin.more !== want.more) { pin.more = want.more; pin.label.children[1].textContent = want.more; pin.width = pin.label.offsetWidth; }
  }
  placePins();
}
let panelBox = { right: 0, top: 0 };
function placePins(still) {
  const k = rem(), [width, height] = city.size, near = still ? Math.round : x => x;
  for (const [c, pin] of pins) {
    const [x, y] = city.project(c, 0.15), w = pin.width;
    const out = pin.gone || x < 0 || x > width || y < 0 || y > height || (x < panelBox.right && y > panelBox.top);
    if (pin.box.classList.contains('on') === out) pin.box.classList.toggle('on', !out);
    if (x < -900) continue;
    const px = x + pin.dx * k, left = clamp(pin.dx < 0 ? px - w : px, 6, Math.max(6, width - w - 6));
    let py = clamp(y + pin.dy * k, 70 * k, height - 24 * k);
    if (left < panelBox.right && py + 20 * k > panelBox.top) py = panelBox.top - 24 * k;       // never behind the panel
    const ex = clamp(px, left, left + w) - x, ey = py - y;
    pin.stem.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(ey, ex)}rad) scaleX(${Math.hypot(ex, ey)})`;
    pin.label.style.transform = `translate(${near(left)}px, ${near(py - 14 * k)}px)`;
  }
}
const measurePanel = () => { const b = $('panel').getBoundingClientRect(); panelBox = { right: b.right, top: b.top }; };

// ---------- Clicks and keys ----------

function go(view) { const from = state.view; state.view = view; hideTip(); if (view !== 'city') playing = false; drawAll(from); }

let where = 'city';                                       // City or My lab, Alerts opens the one that was used last
document.querySelectorAll('.bar nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.page === 'city' ? where : b.dataset.page)));
document.querySelectorAll('[data-where]').forEach(b => b.addEventListener('click', () => { where = b.dataset.where; if (state.view !== where) go(where); }));
$('day').innerHTML = `<optgroup label="Choosing settings">${DAYS.filter(d => d < 12).map(d => `<option value="${d}">Day ${d}</option>`).join('')}</optgroup>
  <optgroup label="Final test">${DAYS.filter(d => d >= 12).map(d => `<option value="${d}">Day ${d}</option>`).join('')}</optgroup>`;
$('day').addEventListener('change', e => chooseDay(+e.target.value));
$('dayBack').addEventListener('click', () => chooseDay(state.day - 1));
$('dayNext').addEventListener('click', () => chooseDay(state.day + 1));
$('model').addEventListener('change', e => { state.model = +e.target.value; chooseList('alerts', 0); drawHeadline(); });
$('todo').addEventListener('click', async e => {
  const button = e.target.closest('button'); if (!button) return;
  if (button.dataset.do === 'mark') { toggleMark(item()); $('todo').querySelector('[data-do=mark]')?.focus({ preventScroll: true }); return; }
  try { await navigator.clipboard.writeText(todoText(item(), state.day)); button.textContent = 'Copied'; } catch { button.textContent = 'Could not copy'; }
  setTimeout(() => { button.textContent = 'Copy the list'; }, 1800);
});
$('limit').addEventListener('change', e => { state.limit = +e.target.value; chooseList(state.list, state.list === 'alerts' ? state.place : 0); });
const step = n => { if (items.length) chooseItem((state.place + n + items.length) % items.length); };
$('alertBack').addEventListener('click', () => step(-1));
$('alertNext').addEventListener('click', () => step(1));
$('play').addEventListener('click', () => { if (playing) { playing = false; drawPanel(); } else play(); });
$('open').addEventListener('click', () => go('evidence'));
$('toCity').addEventListener('click', () => { clock = START; played = false; go('city'); showRoutes(true); play(); });
$('whole').addEventListener('click', wholeCity);
$('slowClose').addEventListener('click', () => { $('slow').hidden = true; });
$('list').addEventListener('click', e => { const row = e.target.closest('[data-place]'); if (row) chooseItem(+row.dataset.place); });
$('tabs').addEventListener('click', e => { const tab = e.target.closest('[data-list]'); if (tab) chooseList(tab.dataset.list, 0); });
$('reveal').addEventListener('click', () => {
  state.reveal = !state.reveal;
  if (!state.reveal && state.list === 'missed') { drawAll(); chooseList('alerts', 0); return; }
  const at = clock;
  showRoutes(false); clock = at; moveArcs();
  drawTabs(); drawAll();
});
/* The sliders glide with the hand and settle on whole steps when it lets go. */
const tryAgain = oncePerFrame(() => drawTry(state.day, state.limit));
for (const id of Object.keys(STEPS)) {
  const input = $(id); let glide = 0;
  const settle = to => {
    const from = +input.value, began = performance.now(); cancelAnimationFrame(glide);
    if (calmMotion.matches) { input.value = to; tryAgain(); return; }
    (function move() {
      const t = Math.min(1, (performance.now() - began) / 160); input.value = from + (to - from) * (1 - (1 - t) ** 3); drawTry(state.day, state.limit);
      if (t < 1) glide = requestAnimationFrame(move);
    })();
  };
  input.addEventListener('input', () => { cancelAnimationFrame(glide); tryAgain(); });
  input.addEventListener('change', () => settle(stepOf(id)));
  let goal = null;
  input.addEventListener('keydown', e => {
    const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -1e3, End: 1e3 }[e.key];
    if (!move) return;
    e.preventDefault(); goal = clamp((goal ?? stepOf(id)) + move * STEPS[id], +input.min, +input.max); settle(goal);
  });
  input.addEventListener('keyup', () => { goal = null; }); input.addEventListener('pointerdown', () => { goal = null; });
}
$('sliders').addEventListener('submit', e => e.preventDefault());

let scrubbing = false;
const scrub = e => { const box = $('track').getBoundingClientRect(); played = false; setClock(clamp((e.clientX - box.left) / box.width, 0, 1) * 3600); drawHeadline(); };
$('track').addEventListener('pointerdown', e => { scrubbing = true; playing = false; $('track').setPointerCapture(e.pointerId); scrub(e); });
$('track').addEventListener('pointermove', e => { if (scrubbing) scrub(e); });
$('track').addEventListener('pointerup', () => { scrubbing = false; });
$('track').addEventListener('pointercancel', () => { scrubbing = false; });
$('track').addEventListener('keydown', e => {
  const move = { ArrowRight: 60, ArrowLeft: -60, End: 3600, Home: -7200 }[e.key];
  if (!move) return;
  e.preventDefault(); e.stopPropagation(); playing = false; played = false;
  setClock(Math.max(0, clock) + move); drawHeadline();
});
document.addEventListener('keydown', e => {
  if (e.target.matches('select, input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((state.view === 'city' || state.view === 'evidence') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault(); focusRow = state.view === 'evidence'; step(e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === ' ' && (state.view === 'city' || state.view === 'lab') && !e.target.matches('button')) { e.preventDefault(); $(state.view === 'lab' ? 'labPlay' : 'play').click(); }
  else if (e.key === 'Escape' && state.view === 'evidence') go('city');
  else if (e.key === 'Escape' && state.view === 'city') wholeCity();
  else if (e.key === 'Escape' && state.view === 'lab' && lab.view) wholeLab(1.3);
});

let at = null;
const hideTip = () => { at = null; $('tip').classList.remove('on'); city?.hover(-1); };
const showTip = oncePerFrame(() => {
  if (!at || !city || state.view !== 'city') return;
  const c = city.turning || city.moving ? -1 : city.pick(...at), tip = $('tip');
  city.hover(c); $('canvas').classList.toggle('hit', c >= 0);
  if (c < 0) { tip.classList.remove('on'); return; }
  if (tip.dataset.shows !== String(c) + state.day) {
    const n = day().people[c]; tip.dataset.shows = String(c) + state.day;
    tip.innerHTML = `<b>${nameOf(c)}</b>${nameOf(c)[0] === 'C' ? '' : 'a login service, '}${n === 0 ? 'nobody had used it yet' : `used by ${whole(n)} ${plural(n, 'person', 'people')}`}`;
    tip.size = [tip.offsetWidth, tip.offsetHeight];
  }
  tip.style.transform = `translate(${Math.min(at[0] + 16, innerWidth - tip.size[0] - 8)}px, ${Math.max(8, at[1] - tip.size[1] - 10)}px)`;
  tip.classList.add('on');
});
$('canvas').addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { at = [e.clientX, e.clientY]; showTip(); } });
$('canvas').addEventListener('pointerleave', hideTip);

addEventListener('resize', oncePerFrame(() => {
  forgetSizes(); city?.resize(); buildTrack();
  if (state.view === 'evidence') drawCase(); else if (state.view === 'city') drawPanel();
  else if (state.view === 'try') drawTry(state.day, state.limit); else if (state.view === 'machines') drawMachines(); else if (state.view === 'live') drawLive(); else if (state.view === 'results') drawResults();
  const page = document.querySelector('.bar [aria-current]');
  $('mark').style.transform = `translateX(${page.offsetLeft}px) scaleX(${page.offsetWidth})`;
}));

/* The wheel moves the Results page in one glide instead of in jumps. */
let glide = null, gliding = false;
function scrollResults(on) {
  gliding = on && !calmMotion.matches;
  if (!gliding || glide) { if (gliding) requestAnimationFrame(glide.loop); return; }
  glide = new Lenis({ wrapper: $('results'), content: $('resultsPage'), lerp: 0.11 });
  glide.loop = time => { if (gliding) { glide.raf(time); requestAnimationFrame(glide.loop); } };
  requestAnimationFrame(glide.loop);
}

// ---------- Address ----------

function saveAddress() {
  const parts = { page: state.view, day: state.day, detector: MODEL_KEYS[state.model], alerts: state.limit, open: state.place + 1 };
  if (state.reveal) parts.real = 1;
  if (state.list === 'missed') parts.missed = 1;
  address = '#' + new URLSearchParams(parts);
  clearTimeout(saving); saving = setTimeout(writeAddress, 200);       // Safari allows only 100 changes in 30 seconds
}
let address = '', saving = 0;
const writeAddress = () => { if (address) history.replaceState(null, '', address); address = ''; };
addEventListener('pagehide', writeAddress);
function readAddress() {
  const q = new URLSearchParams(location.hash.slice(1)), pick = (key, allowed, fallback) => allowed.includes(q.get(key)) ? q.get(key) : fallback;
  state.view = pick('page', ['city', 'lab', 'evidence', 'live', 'try', 'machines', 'results'], 'city');
  if (state.view === 'lab') where = 'lab';
  state.day = +pick('day', DAYS.map(String), '12');
  state.model = MODEL_KEYS.indexOf(pick('detector', MODEL_KEYS, 'rule'));
  state.limit = +pick('alerts', ['10', '25', '50', '100'], '50');
  state.reveal = q.get('real') === '1';
  state.list = state.reveal && q.get('missed') === '1' ? 'missed' : 'alerts';
  state.place = (parseInt(q.get('open'), 10) || 6) - 1;
  return location.hash.length > 1;
}

// ---------- Start ----------

(async function start() {
  const returning = readAddress(), options = new URLSearchParams(location.search), painted = () => new Promise(f => requestAnimationFrame(() => setTimeout(f)));
  $('loading').textContent = 'Building the city'; $('loading').hidden = false;
  try { await loadDay(state.day); } catch { state.day = 12; try { await loadDay(12); } catch {
    $('loading').textContent = 'The data files in app/data are missing. Run: python -m src.export_app'; return;
  } }
  await document.fonts.load('600 16px Hanken').catch(() => {});
  document.body.dataset.view = state.view;
  await painted();
  try {
    city = makeCity($('canvas'), DATA.computers, NIGHT);
    city.start(state.day, day().people, options.get('quality'));
    city.onDrawn(() => { placePins(); document.body.classList.toggle('close', city.view.r < 120); });
    city.onRest(() => { choosePins(); placePins(true); showTip(); });
    city.onClick(c => { if (c < 0) return; chosen = c; hideTip(); city.visit(c); choosePins(); });
    city.onFrame((now, dt) => {
      if (!playing) return;
      clock += dt / 1000 / PLAY_SECONDS * 3600;
      if (clock >= 3600) { clock = 3600; playing = false; played = true; drawHeadline(); choosePins(); }
      moveArcs(); drawPanel();
      if (demo.on && playing) {
        const last = rows.filter(r => r[2] === NEW && r[1] < RARE && r[3][0][0] <= clock && r[0] !== sources[0]).slice(-2).map(r => r[0]);
        if (last.join() !== demo.landed.join()) { demo.landed = last; choosePins(); }
      }
    });
    if (!returning && state.view === 'city') city.opening();
  } catch (problem) {
    console.warn('No 3D city:', problem);
    city = null;
    $('noCity').hidden = false;
  }
  $('loading').hidden = true; $('slow').hidden = !city?.slow;
  chooseList(state.list, state.place);
  document.body.dataset.ready = '1';
  loadNeighbours();
  if (options.has('speed') && city) showSpeed();
  if (options.has('demo')) { if (state.view === 'lab') labLoading?.then(() => startDemo(false)); else startDemo(false); }
})();

/* index.html?speed shows how many pictures per second this computer draws, in the corner. */
function showSpeed() {
  const box = document.createElement('p'); box.className = 'speed'; box.textContent = 'Turn the city to measure the speed'; document.body.append(box);
  let count = 0, sum = 0, worst = 0;
  city.onFrame((now, dt) => {
    count++; sum += dt; worst = Math.max(worst, dt);
    if (sum > 500) { box.textContent = `${Math.round(1000 * count / sum)} pictures a second, slowest ${Math.round(worst)} ms, sharpness step ${city.level}`; count = sum = worst = 0; }
  });
}
