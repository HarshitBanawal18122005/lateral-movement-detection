/* The evidence, Try an attack and Results screens. Every function here gets data
   and returns or fills in HTML. app.js decides when they are called. */
'use strict';

const RARE = 10;                         // fewer people than this used the computer before = rare (as in config.py)
const RED = 'var(--red)', INK = 'var(--ink)', GREY = 'var(--grey)', LINE = 'var(--line)', STRONG = 'var(--strong)', PALE = 'var(--pale)', PAGE = 'var(--page)';
const FAMILIAR = 0, NEW = 1, FAMILIAR_ATTACK = 2;     // kinds of rows written by export_app.py

const $ = id => document.getElementById(id);
const whole = n => Math.round(n).toLocaleString('en-US');
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const shortUser = user => user.replace('@DOM1', '');
const clockTime = hour => (hour % 24) + ':00';
const plural = (n, one, more) => n === 1 ? one : more;
let unit = 0;                                             // 1 at the smallest size of the page, 1.12 on a full HD screen
const rem = () => unit ||= parseFloat(getComputedStyle(document.documentElement).fontSize) / 14;
const forgetSizes = () => { unit = 0; };

const text = (x, y, value, more = '') => `<text x="${x}" y="${y}" ${more}>${value}</text>`;
const line = (x1, y1, x2, y2, colour = LINE, more = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colour}" ${more}/>`;
const rect = (x, y, w, h, colour, more = '') => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${colour}" ${more}/>`;
const svg = (w, h, inside, more = '') => `<svg width="${w}" height="${h}" ${more}>${inside}</svg>`;
const middle = 'text-anchor="middle"', end = 'text-anchor="end"';

const nameOf = c => DATA.computers.name[c];

/* The rows to show for one user-hour. Familiar computers fill up short lists. The
   attacker's own familiar computers appear only after the real attacks are revealed. */
function rowsOf(item, reveal) {
  const fresh = item.rows.filter(r => r[2] === NEW);
  if (fresh.length >= 12) return fresh;
  const attack = reveal ? item.rows.filter(r => r[2] === FAMILIAR_ATTACK) : [];
  const fill = item.rows.filter(r => r[2] === FAMILIAR).slice(0, Math.max(0, 12 - fresh.length - attack.length));
  return [...fresh, ...attack, ...fill].sort((a, b) => a[3][0][0] - b[3][0][0]);
}
/* The computers the logins came from, the most used one first. A login on the computer itself has no source. */
function sourcesOf(rows) {
  const count = new Map();
  for (const r of rows) if (r[3][0][2] !== r[0]) count.set(r[3][0][2], (count.get(r[3][0][2]) || 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
}

/* One decimal, or two if one decimal would make a score look as high as the cut-off. */
function scoreText(score, cutOff) {
  return score < cutOff && score.toFixed(1) === cutOff.toFixed(1) ? score.toFixed(2) : score.toFixed(1);
}

function headlineOf(item) {
  const user = shortUser(item.user);
  if (item.new === 0) return `${user} used only computers it already knew`;
  return `${user} tried ${item.new} ${plural(item.new, 'computer', 'computers')} it had never used`;
}

// ---------- Evidence ----------

function drawFormula(item, model, cutOff, scores) {
  const box = $('formula');
  box.classList.toggle('six', model === 1);
  if (model === 1) {
    const labels = ['new computers', 'of them rare', 'new sources', 'new pairs of source and computer',
      'reached from a new source', 'logins with NTLM'];
    box.innerHTML = labels.map((label, i) => `<div><b>${whole(item.forest[i])}</b><span>${label}</span></div>`).join('')
      + `<div class="score"><b>${item.score[1].toFixed(2)}</b><span>score, alerts start at ${cutOff.toFixed(2)}</span></div>`;
    return;
  }
  const worked = item.logins ? 1 - item.failed / item.logins : 1;
  const share = worked === 1 ? '1' : worked > 0.9995 ? '0.999' : worked.toFixed(3);
  const k = rem(), w = 304 * k, top = Math.max(scores[0], item.score[0], 1), x = v => 4 + Math.sqrt(v / top) * (w - 10);
  let s = scores.map(v => rect(x(v) - 0.75, 10 * k, 1.5, 16 * k, INK, 'opacity=".5"')).join('');
  s += rect(x(item.score[0]) - 1.5, 0, 3, 26 * k, RED) + line(4, 26.5 * k, w - 4, 26.5 * k, INK);
  const near = x(cutOff) > w * 0.45;
  s += text(near ? w - 2 : clamp(x(cutOff) - 2, 4, w * 0.4), 43 * k, `alerts start at ${cutOff.toFixed(1)}`, 'class="soft"' + (near ? end : ''));
  if (!near) s += text(w - 2, 43 * k, `highest ${scores[0].toFixed(1)}`, `class="soft" ${end}`);
  box.innerHTML = `<div><b>${item.rare}</b><span>new ${plural(item.rare, 'computer that is', 'computers that are')} rare</span></div><div class="sign">×</div>
    <div><b>${share}</b><span>share of its logins that worked</span></div><div class="sign">=</div>
    <div class="score"><b>${scoreText(item.score[0], cutOff)}</b><span>score</span></div><div class="ruler">${svg(w, 50 * k, s)}</div>`;
}

function drawLogins(item, rows, wait) {
  const box = $('chart'), k = rem(), w = box.clientWidth - 4;
  const left = 200 * k, right = w - 8 * k, head = 24 * k;
  const room = box.clientHeight - head - 6;
  const rh = clamp(room / rows.length, 14.5 * k, 24 * k), H = rh * rows.length;
  const x = second => left + second / 3600 * (right - left), y = i => i * rh + rh / 2;
  const colour = r => r[2] !== NEW ? GREY : r[1] < RARE ? RED : INK;

  let times = text(0, 14 * k, 'Computer', 'class="soft"') + text(168 * k, 14 * k, 'People before', `class="soft" ${end}`);
  for (let m = 0; m <= 60; m += 10) {
    const label = item.src !== undefined ? `${m / 60 * 24}:00` : m === 60 ? clockTime(item.hour + 1) : `${item.hour}:${String(m).padStart(2, '0')}`;
    times += text(x(m * 60), 14 * k, label, `class="soft" ${m === 0 ? '' : m === 60 ? end : middle}`);
  }
  let s = '';
  rows.forEach((r, i) => { if (r[2] === NEW && r[1] < RARE) s += rect(0, i * rh + 0.6, w, rh - 1.2, RED, 'opacity=".085"'); });
  for (let m = 0; m <= 60; m += 10) s += line(x(m * 60), 0, x(m * 60), H);

  let base = s; s = '';
  s += `<path d="${rows.map((r, i) => i ? `H${x(r[3][0][0])}V${y(i)}` : `M${x(r[3][0][0])} ${y(i)}`).join('')}" fill="none" stroke="${INK}" opacity=".4"/>`;
  rows.forEach((r, i) => {
    const c = colour(r);
    if (r[3].length > 1) s += line(x(r[3][0][0]), y(i), x(r[3].at(-1)[0]), y(i), c, 'stroke-width="1.5"');
    for (const [second, worked] of r[3]) {
      s += `<circle cx="${x(second)}" cy="${y(i)}" r="${(worked ? 4.6 : 3.8) * k}" fill="${worked ? c : PAGE}" stroke="${worked ? PAGE : c}" stroke-width="${worked ? 1.3 : 1.7}"/>`;
    }
  });
  if (item.time >= 0) s += line(x(item.time / 24), 0, x(item.time / 24), H, INK, 'stroke-width="1.5" stroke-dasharray="5 4"');
  const marks = s; s = base;
  rows.forEach((r, i) => {
    const style = r[2] !== NEW ? 'class="soft"' : r[1] < RARE ? 'class="bold"' : '';
    s += text(6 * k, y(i) + 4.6 * k, nameOf(r[0]), style) + text(168 * k, y(i) + 4.6 * k, whole(r[1]), `${style} ${end}`);
  });
  box.innerHTML = svg(w, head, times, 'class="times"') + `<div class="layers">${svg(w, H, s)}${svg(w, H, marks, 'class="marks"')}</div>`;
  box.scrollTop = 0;
  if (wait) box.querySelector('.marks').animate([{ clipPath: `inset(-2px ${w - left + 9 * k}px -2px 0)` }, { clipPath: 'inset(-2px 0 -2px 0)' }], { duration: 1500, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', delay: wait, fill: 'backwards' });
}

function drawStrip(item) {
  const box = $('strip'), k = rem(), w = box.clientWidth - 4, left = 200 * k, right = w - 8 * k;
  const H = 44 * k, most = Math.max(1, ...item.day.map(d => d[0])), step = (right - left) / 24, bar = step - 5 * k;
  let s = text(0, 15 * k, `${shortUser(item.user)} all day`, 'class="bold"') + text(0, 33 * k, 'computers used per hour', 'class="soft"');
  s += rect(0, 42 * k, 9 * k, 9 * k, RED) + text(15 * k, 51 * k, 'never used before', 'class="soft"') + line(left, H + 4 * k, right, H + 4 * k);
  item.day.forEach(([all, fresh], h) => {
    const unit = (H - 4 * k) / most, old = (all - fresh) * unit, now = fresh * unit, x = left + h * step, y = H + 4 * k, on = h === item.hour;
    s += rect(x, y - old, bar, old, on ? INK : PALE);
    if (fresh) s += rect(x, y - old - Math.max(now, 2) - (old ? 1.5 : 0), bar, Math.max(now, 2), RED);
    if (h % 2 === 0 || on) s += text(x + bar / 2, y + 15 * k, clockTime(h), `class="${on ? 'bold' : 'soft'}" ${middle}` + (on || Math.abs(h - item.hour) > 1 ? '' : ' visibility="hidden"'));
  });
  box.innerHTML = svg(w, 66 * k, s);
}

function drawLegend(rows, known = 'this account knew it already') {
  const dot = (full, c = INK) => `<svg width="12" height="12"><circle cx="6" cy="6" r="${full ? 4.6 : 4}" fill="${full ? c : 'none'}" stroke="${full ? 'none' : c}" stroke-width="1.8"/></svg>`;
  const parts = [`<span>${dot(true)}login worked</span>`, `<span>${dot(false)}login failed</span>`,
    `<span><svg width="12" height="12"><rect width="12" height="12" fill="${RED}"/></svg>rare: fewer than ten people used it before</span>`];
  if (rows.some(r => r[2] !== NEW)) parts.push(`<span>${dot(true, GREY)}${known}</span>`);
  $('legend').innerHTML = parts.join('');
}

// ---------- The hacked computer ----------

const SOURCE_LIMIT = 4;                                 // the same as in src/config.py
const dayTime = second => second >= 86400 ? '24:00' : `${Math.floor(second / 3600)}:${String(Math.floor(second % 3600 / 60)).padStart(2, '0')}`;
const sourceTitle = it => it.time >= 0 ? `${it.user} may be hacked` : `${it.user} got no alert`;
const listNames = (names, most) => names.slice(0, most).join(', ') + (names.length > most ? ` and ${names.length - most} more` : '');

/* The steps for the security team. Only what was known at the moment of the alert. */
function todoSteps(it, most = 1e9) {
  const names = it.accounts.map(shortUser), places = it.reached.map(nameOf);
  return [`Disconnect ${it.user} from the network. Do not switch it off, its memory is evidence.`,
    `Lock ${names.length === 1 ? 'this account' : `these ${names.length} accounts`} and set new passwords from another computer: ${listNames(names, most)}.`,
    `Check ${places.length === 1 ? 'this computer' : `these ${places.length} computers`} next: ${listNames(places, most)}.`];
}
const todoText = (it, day) => [`${it.user} may be hacked. Day ${day}, alert at ${dayTime(it.time)}.`, 'First ask: is this planned work of the IT team?', ...todoSteps(it).map((step, i) => `${i + 1}. ${step}`)].join('\n');

function drawSource(it, rows, day, wait) {
  $('todo').innerHTML = it.time < 0 ? '' : `<div><h2>What to do now</h2><span class="buttons"><button type="button" class="second" data-do="mark">False alarm</button><button type="button" class="second" data-do="copy">Copy the list</button></span></div><p>First ask: is this planned work of the IT team? If not:</p><ol>${todoSteps(it, 9).map(step => `<li>${step}</li>`).join('')}</ol>`;
  const marked = it.time >= 0 && isMarked(it), limit = it.limit || SOURCE_LIMIT; $('todo').classList.toggle('done', marked);
  if (marked) $('todo').innerHTML = `<div><h2>You marked this as a false alarm</h2><button type="button" class="second" data-do="mark">Undo</button></div><p>From now on ${it.user} needs ${limit + SOURCE_LIMIT} new computers for an alert, not ${limit}. Its alerts are never switched off, because an attacker could take over this computer too.</p>`;
  $('formula').classList.remove('six');
  $('formula').innerHTML = `<div><b>${it.count}</b><span>new and rare computers in 7 days, with NTLM</span></div><div class="sign">\u2212</div>
    <div><b>${it.usual}</b><span>on its busiest day before</span></div><div class="sign">=</div>
    <div class="score"><b>${it.count - it.usual}</b><span>an alert comes at ${limit}</span></div>`;
  drawLegend(rows, 'this computer had been there before');
  drawDays(it, day);
  drawLogins(it, rows, wait);
}
/* New and rare computers on each day since day 1, NTLM logins only. */
function drawDays(it, day) {
  const box = $('strip'), k = rem(), w = box.clientWidth - 4, left = 200 * k, right = w - 8 * k, H = 44 * k, most = Math.max(SOURCE_LIMIT, ...it.days), step = (right - left) / 29, bar = step - 5 * k;
  let s = text(0, 15 * k, `${it.user} day by day`, 'class="bold"') + text(0, 33 * k, 'new and rare computers', 'class="soft"') + line(left, H + 4 * k, right, H + 4 * k);
  it.days.forEach((n, i) => {
    const x = left + i * step, h = n / most * (H - 12 * k), on = i + 1 === day;
    if (n) s += rect(x, H + 4 * k - Math.max(2, h), bar, Math.max(2, h), on ? RED : PALE) + text(x + bar / 2, H - h, n, `class="${on ? 'bold' : 'soft'}" ${middle}`);
    if (on || i % 4 === 0 && Math.abs(i + 1 - day) > 1) s += text(x + bar / 2, H + 19 * k, on ? `day ${day}` : i + 1, `class="${on ? 'bold' : 'soft'}" ${middle}`);
  });
  box.innerHTML = svg(w, 66 * k, s);
}

// ---------- Try an attack ----------

/* How likely is it that the best of these hours gets an alert? From 0 to 1.
   `top.rule` has the 100 highest scores of the day, highest first, and `top.ties` how many user-hours
   share each of them. Equal scores are put in random order (see rank_in_day in evaluate.py), so if the
   last places are shared, the chance is 1 minus the chance that all of them go to the others. */
function chanceOfAlert(hourScores, top, limit) {
  const best = Math.max(...hourScores), mine = hourScores.filter(s => s === best).length;
  if (best <= 0) return 0;
  const free = limit - top.rule.filter(s => s > best).length;
  if (free <= 0) return 0;
  const at = top.rule.indexOf(best), others = at < 0 ? 0 : top.ties[at];
  if (others < free) return 1;
  let allMissed = 1;
  for (let i = 0; i < free; i++) allMissed *= (others - i) / (others + mine - i);
  return 1 - allMissed;
}
/* The rule of src/models/rule.py for every hour of the attack: rare new computers x share of logins that worked. */
function attackHours(count, gap, failShare, startHour = 9) {
  const logins = Array.from({ length: count }, (_, i) => startHour * 60 + 2 + i * gap), hours = new Map();
  for (const minute of logins) hours.set(Math.floor(minute / 60), (hours.get(Math.floor(minute / 60)) || 0) + 1);
  return { logins, hours: [...hours].map(([hour, n]) => ({ hour, score: n * (1 - failShare) })) };
}

const STEPS = { inCount: 1, inGap: 1, inFail: 5 };
const stepOf = id => Math.round($(id).value / STEPS[id]) * STEPS[id];

/* A drawing that keeps its shapes: what changes glides to its new place, what is new fades in. */
function makeStage(box) {
  const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), shapes = new Map(), layers = [0, 1, 2].map(() => root.appendChild(document.createElementNS(root.namespaceURI, 'g')));
  let seen, size = '';
  box.append(root);
  const shape = (key, tag, layer) => {
    seen.add(key);
    let e = shapes.get(key);
    if (!e) { e = document.createElementNS(root.namespaceURI, tag); shapes.set(key, e); layers[layer].append(e); e.fresh = true; }
    return e;
  };
  return {
    begin(w, h) { const now = `${w} ${h}`; root.classList.toggle('still', now !== size); size = now; root.setAttribute('width', w); root.setAttribute('height', h); seen = new Set(); },
    rect(key, layer, x, y, w, h, colour, from) {
      const e = shape(key, 'rect', layer), set = { x, y, width: Math.max(0, w), height: Math.max(0, h) };
      if (e.fresh && from) { for (const k in set) e.style[k] = (from[k] ?? set[k]) + 'px'; e.style.fill = colour; e.getBoundingClientRect(); }
      for (const k in set) e.style[k] = set[k] + 'px';
      e.style.fill = colour; e.fresh = false;
    },
    text(key, layer, x, y, value, kind = '', size = 0.93) {
      const e = shape(key, 'text', layer);
      e.setAttribute('class', kind); e.style.transform = `translate(${x}px, ${y}px)`; e.style.fontSize = size + 'rem'; e.fresh = false;
      if (e.textContent !== String(value)) e.textContent = value;
    },
    end() { for (const [key, e] of shapes) if (!seen.has(key)) { e.remove(); shapes.delete(key); } if (root.classList.contains('still')) { root.getBoundingClientRect(); root.classList.remove('still'); } },
  };
}
let stage = null;
function drawTry(day, limit) {
  const count = stepOf('inCount'), gap = stepOf('inGap'), fail = stepOf('inFail') / 100;
  const top = DATA.days[day].scores, cutOff = top.rule[limit - 1];
  const { logins, hours } = attackHours(count, gap, fail);
  const best = Math.max(...hours.map(h => h.score)), chance = chanceOfAlert(hours.map(h => h.score), top, limit);
  const result = chance > 0.995 ? 'yes' : chance > 0 ? 'tie' : 'no';
  const waits = gap === 60 ? '1 hour' : `${gap} ${plural(gap, 'minute', 'minutes')}`;
  for (const [id, out, words] of [['inCount', 'outCount', count], ['inGap', 'outGap', waits], ['inFail', 'outFail', Math.round(fail * 100) + '%']]) {
    const input = $(id);
    input.style.setProperty('--part', (input.value - input.min) / (input.max - input.min) * 100 + '%');
    input.setAttribute('aria-valuetext', words); $(out).textContent = words;
  }
  $('answer').textContent = { yes: 'Caught', tie: chance >= 0.5 ? 'Likely caught' : 'Likely missed', no: 'Not caught' }[result];
  $('answer').className = chance >= 0.5 ? 'caught' : '';
  const minutes = (count - 1) * gap, took = minutes < 60 ? `${Math.max(1, minutes)} ${plural(Math.max(1, minutes), 'minute', 'minutes')}`
    : `${(minutes / 60).toFixed(minutes % 60 ? 1 : 0)} ${plural(minutes / 60, 'hour', 'hours')}`;
  $('answerText').innerHTML = `Your highest score in one hour is <b>${scoreText(best, cutOff)}</b>. On day ${day}, alerts start at ${cutOff.toFixed(1)}.`
    + (result === 'tie' ? ` Others have the same score, so chance decides: about ${Math.max(1, Math.round(chance * 100))}% for an alert.` : '') + ` The whole attack takes ${took}.`;
  // the second detector counts only computers you got into, for 7 days and with any account
  const tries = Math.ceil(SOURCE_LIMIT / (1 - fail)), after = (tries - 1) * gap;
  $('answerNew').innerHTML = tries <= count
    ? `The <b>hacked computer</b> detector would catch you at the ${SOURCE_LIMIT}th computer you get into, after ${after < 60 ? `${after} ${plural(after, 'minute', 'minutes')}` : `${(after / 60).toFixed(after % 60 ? 1 : 0)} ${plural(after / 60, 'hour', 'hours')}`}.`
    : `The <b>hacked computer</b> detector would miss you. You must get into ${SOURCE_LIMIT} computers before it gives an alert.`;
  $('tryNote').textContent = `This uses the project's own rule and the real scores of day ${day}. It assumes that all your computers are rare, that the stolen account does nothing else unusual, that the hacked computer is normally quiet, and that you log in with NTLM, as the real attackers did.`;

  const box = $('hoursChart'), k = rem(), w = box.clientWidth, H = Math.max(190 * k, Math.min(430 * k, $('try').clientHeight - 285 * k));
  const X = 34 * k, W = w - X - 6 * k, first = 8, shown = Math.max(18, Math.ceil(logins.at(-1) / 60) - first + 1), step = W / shown;
  const most = Math.max(best, cutOff * 1.6, 4), every = most > 12 ? 5 : most > 5 ? 2 : 1, x = hour => X + (hour - first) * step;
  const Y = H + 16 * k, y = v => Y - v / (most * 1.1) * H;
  stage ||= makeStage(box);
  stage.begin(w, Y + 80 * k);
  for (let v = 0; v <= most; v += every) { stage.rect('grid' + v, 0, X, y(v) - 0.5, W, 1, v ? LINE : INK); stage.text('value' + v, 0, X - 10 * k, y(v) + 5 * k, v, 'soft end'); }
  for (const { hour, score } of hours) {
    if (score <= 0) continue;
    const seen = result !== 'no' && score === best || chanceOfAlert([score], top, limit) > 0.995;
    stage.rect('bar' + hour, 1, x(hour) + 3, y(score), step - 6, Y - y(score), seen ? RED : GREY, { y: Y, height: 0 });
    const lift = !seen && y(score) - 9 * k < y(cutOff) + 16 * k ? y(cutOff) - 9 * k : y(score) - 9 * k;
    if (step > 26 * k) stage.text('score' + hour, 2, x(hour) + step / 2, lift, score.toFixed(1), 'bold middle', step > 34 * k ? 1.1 : 0.95);
  }
  const tag = 172 * k;
  stage.rect('cut', 1, X, y(cutOff) - 1, W, 2, INK);
  stage.rect('tag', 2, X + W - tag, y(cutOff) - 27 * k, tag, 26.5 * k, STRONG); stage.text('tagText', 2, X + W - tag / 2, y(cutOff) - 9 * k, `alerts start at ${cutOff.toFixed(1)}`, 'tag middle', 1.05);
  logins.forEach((minute, i) => stage.rect('login' + i, 1, x(minute / 60) - 1, Y + 7 * k, 2, 15 * k, INK));
  for (let hour = first; hour < first + shown; hour += shown > 20 ? 4 : 2) stage.text('hour' + hour, 0, x(hour), Y + 42 * k, clockTime(hour), hour === first ? 'soft' : 'soft middle');
  stage.text('note', 0, X, Y + 70 * k, 'Each small mark is one login.', 'soft', 1.05);
  stage.end();
}

// ---------- Results ----------

let resultsWidth = 0;
function drawResults() {
  const again = resultsWidth > 0, width = $('results').clientWidth;
  if (width === resultsWidth) return;
  resultsWidth = width;
  const R = DATA.results, page = $('resultsPage'), pick = (table, model, test) => table.find(r => r.model === model && test(r));
  const rule = pick(R.metrics_test, 'rule', r => r.budget === 50), forest = pick(R.metrics_test, 'iforest', r => r.budget === 50);
  const slow = (model, wait) => pick(R.slow_attack, model, r => r.wait_hours === wait && r.group === '2+ computers');
  const missed = (from, to) => R.missed_attacks.filter(r => r.day >= from && r.day <= to).reduce((a, r) => ({
    attacks: a.attacks + r.attacks, fresh: a.fresh + r.reached_new, rare: a.rare + r.reached_new_and_rare }), { attacks: 0, fresh: 0, rare: 0 });
  const early = missed(12, 13), later = missed(14, 29);

  page.innerHTML = `<h1>The simple rule caught more than the machine learning model</h1>
    <p class="lead">Final test on days 12 to 29, which neither detector had seen. Averages of three runs.</p>
    <div class="blocks">
      <div class="block"><h2>Attacked accounts caught, out of ${rule.users_attacked}</h2><p>With 50 alerts a day. Both are far better than guessing, and neither is good enough to protect an office on its own.</p><div id="r1"></div></div>
      <div class="block"><h2>More alerts a day, more attacks found</h2><p>Share of the attacked hours that got an alert.</p><div id="r2"></div></div>
      <div class="block"><h2>How slow must an attacker be?</h2><p>Accounts caught, out of ${slow('rule', 0).users}, after we moved the real attack logins apart. Waiting only <b>one hour</b> cut them from ${slow('rule', 0).caught.toFixed(1)} to ${slow('rule', 1).caught.toFixed(1)} with the rule. After that the rule goes up and down, probably because some days have fewer other alerts to compete with.</p><div id="r3"></div></div>
      <div class="block"><h2>Attacks caught on each day</h2><p>The rule caught attacks on the first two days, but almost none after that.</p><div id="r4"></div></div>
      <div class="block" style="grid-column:1/-1"><h2>Why the later attacks were missed</h2><p style="max-width:70rem">Both detectors look for new computers. From day 14 on, <b>${later.attacks - later.fresh} of ${later.attacks}</b> attacked hours used only computers that the account already knew, so there was nothing new to see.</p><div id="r5"></div></div>
      <div class="block" style="grid-column:1/-1"><h2>The second detector: which computer is hacked?</h2><p style="max-width:70rem">It counts new and rare computers for the <b>computer</b> a login comes from, not for the account, and it remembers 7 days. Only NTLM logins count, the old type that accepts a stolen password hash. Same days 12 to 29. <b>We built it after the final test</b>, with settings from days 4 to 11 only, so this is not a blind test like the one above.</p><div id="r6"></div></div>
    </div>`;
  const k = rem(), big = 'style="font-size:1.07rem"', soft = `class="soft" ${big}`;

  { // accounts caught
    const w = Math.min($('r1').clientWidth, 620 * k); let s = '';
    [['Rule', rule, RED], ['Isolation Forest', forest, GREY]].forEach(([label, r, c], i) => {
      const y = 16 * k + i * 118 * k;
      s += text(0, y, label, soft) + rect(0, y + 14 * k, r.users_caught / r.users_attacked * w, 24 * k, c, 'class="across"') + rect(0, y + 38 * k, w, 1.2, INK);
      s += text(0, y + 78 * k, r.users_caught.toFixed(1), 'style="font-size:2.8rem;font-weight:600"');
    });
    $('r1').innerHTML = svg(w, 220 * k, s);
  }
  const chart = (id, h, most, unit, label, draw) => {
    const w = $(id).clientWidth, X = 44 * k, W = w - X - 96 * k, H = h * k, Y = H + 10 * k, y = v => Y - v / most * H;
    let s = '';
    for (let v = 0; v <= most; v += unit) s += line(X, y(v), X + W, y(v), v ? LINE : INK) + text(X - 10 * k, y(v) + 5 * k, label(v), `${soft} ${end}`);
    $(id).innerHTML = svg(w, Y + 58 * k, s + draw(X, W, Y, y));
  };
  const curve = (points, c, thick) => `<path d="M${points.map(p => p.join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="${thick}" class="curve" pathLength="1"/>`
    + points.map((p, i) => `<circle class="point" style="--n:${i / (points.length - 1)}" cx="${p[0]}" cy="${p[1]}" r="${5.5 * k}" fill="${c}" stroke="${PAGE}" stroke-width="2"/>`).join('');
  const names = (x, yRule, yForest) => text(x, yRule + 5 * k, 'Rule', 'class="bold" style="font-size:1.14rem"')
    + text(x, yForest - 1 * k, 'Isolation', big) + text(x, yForest + 16 * k, 'Forest', big);

  chart('r2', 270, 20, 5, v => v + '%', (X, W, Y, y) => {
    const budgets = [10, 25, 50, 100], x = b => X + b / 100 * W;
    const points = model => budgets.map(b => [x(b), y(100 * pick(R.metrics_test, model, r => r.budget === b).recall)]);
    const a = points('iforest'), b = points('rule');
    return budgets.map(v => text(x(v), Y + 22 * k, v, `${soft} ${middle}`)).join('') + text(X + W, Y + 46 * k, 'alerts checked each day', `${soft} ${end}`)
      + curve(a, GREY, 2.5) + curve(b, RED, 3.5) + names(X + W + 12 * k, b[3][1], a[3][1]);
  });
  chart('r3', 270, 12, 3, v => v, (X, W, Y, y) => {
    const waits = [[0, 'no wait'], [1, '1 hour'], [6, '6 hours'], [24, '1 day'], [72, '3 days'], [168, '7 days']], x = i => X + 24 * k + i * (W - 24 * k) / 5;
    const points = model => waits.map(([h], i) => [x(i), y(slow(model, h).caught)]), a = points('iforest'), b = points('rule');
    return waits.map(([, label], i) => text(x(i), Y + 22 * k, label, `${soft} ${middle}`)).join('')
      + text(X + W, Y + 46 * k, 'wait between two computers', `${soft} ${end}`)
      + curve(a, GREY, 2.5) + curve(b, RED, 3.5) + names(X + W + 12 * k, b[5][1], a[5][1]);
  });
  chart('r4', 270, 80, 20, v => v, (X, W, Y, y) => {
    const days = Array.from({ length: 18 }, (_, i) => 12 + i), step = W / 18;
    return days.map((day, i) => {
      const r = pick(R.metrics_test_by_day, 'rule', q => q.day === day), x = X + i * step + 3 * k, w = step - 6 * k;
      let s = text(x + w / 2, Y + 22 * k, day, `${soft} ${middle}`);
      if (!r) return s;
      s += rect(x, y(r.attacks), w, Y - y(r.attacks), PALE) + rect(x, y(r.caught), w, Y - y(r.caught), RED, `class="upward" style="--n:${i / 18}"`) + text(x + w / 2, y(r.attacks) - 7 * k, r.attacks, `${big} ${middle}`);
      return s;
    }).join('') + text(X + W, Y + 46 * k, 'day', `${soft} ${end}`)
      + rect(X + W - 236 * k, 14 * k, 11 * k, 11 * k, RED) + text(X + W - 219 * k, 24 * k, 'caught by the rule', big)
      + rect(X + W - 88 * k, 14 * k, 11 * k, 11 * k, PALE) + text(X + W - 71 * k, 24 * k, 'all attacks', big);
  });
  { // new or familiar
    const w = $('r5').clientWidth, X = 150 * k, W = w - X; let s = '';
    [['Days 12 and 13', early], ['Days 14 to 29', later]].forEach(([label, m], i) => {
      const y = i * 62 * k; let x = X;
      s += text(0, y + 27 * k, label, 'style="font-size:1.14rem;font-weight:600"');
      for (const [n, c, words, ink] of [[m.rare, RED, 'reached a new and rare computer', 'var(--on-red)'], [m.fresh - m.rare, STRONG, 'new, but popular', 'var(--on-strong)'], [m.attacks - m.fresh, PALE, 'only computers the account knew', INK]]) {
        const part = n / m.attacks * W, wordy = part > words.length * 7.6 * k + 60 * k;
        s += rect(x, y, part - 2, 42 * k, c, 'class="across"') + (part > 26 * k ? text(x + 12 * k, y + 27 * k, wordy ? `${n}  ${words}` : n, `style="fill:${ink};font-size:1.14rem;font-weight:600"`) : '');
        x += part;
      }
    });
    $('r5').innerHTML = svg(w, 108 * k, s)
      + `<div class="legend" style="justify-content:flex-start;font-size:1.07rem;margin-left:${X}px">${[[RED, 'new and rare'], [STRONG, 'new, but popular'], [PALE, 'only computers the account knew']].map(([c, t]) => `<span><svg width="12" height="12"><rect width="12" height="12" fill="${c}"/></svg>${t}</span>`).join('')}</div>`;
  }
  { // the second detector next to the rule
    const S = R.source_test[0], w = $('r6').clientWidth, gap = 40 * k, part = (w - 2 * gap) / 3; let s = '';
    [['Attacked hours found', rule.recall * S.hours_attacked, S.hours_found, S.hours_attacked], ['Attacked accounts found', rule.users_caught, S.users_found, S.users_attacked], ['Alerts a day', 50, S.alerts_per_day, 50]].forEach(([label, a, b, all], i) => {
      const x = i * (part + gap), bar = part - 74 * k, number = v => v % 1 ? v.toFixed(1) : v;
      s += text(x, 16 * k, label + (i < 2 ? `, out of ${all}` : ''), 'style="font-size:1.14rem;font-weight:600"');
      [['Rule', a, GREY], ['Hacked computer', b, RED]].forEach(([name, v, c], j) => {
        const y = 48 * k + j * 60 * k;
        s += text(x, y, name, soft) + rect(x, y + 9 * k, bar, 24 * k, LINE) + rect(x, y + 9 * k, Math.max(3, v / all * bar), 24 * k, c, 'class="across"') + text(x + bar + 10 * k, y + 28 * k, number(v), 'style="font-size:1.5rem;font-weight:620"');
      });
    });
    $('r6').innerHTML = svg(w, 150 * k, s) + `<p style="color:var(--soft);font-size:1.14rem;margin-top:1rem;max-width:70rem">All of it was found on days 12, 13 and 15, from one computer. If the team disconnects it at the first alert, <b style="color:var(--ink)">${S.logins_stopped} of ${S.logins_attacked}</b> attack logins can no longer come from there. Small attacks from other computers stay hidden, an attacker who never uses NTLM would too, and ${S.alerts - S.right} of ${S.alerts} alerts were false. If the team marks each false alarm, ${R.source_marks_test[0].alerts - R.source_marks_test[0].right} false ones are left, and it finds the same attacks. A trap computer also sees slow attackers and every login type: in a small lab, one trap is touched before the target in half of all attacks, if the attacker picks computers at random. A network as large as this one would need about a hundred.</p>`;
  }
  const blocks = page.querySelectorAll('.block');
  if (again || !window.IntersectionObserver) { blocks.forEach(b => b.classList.add('in')); return; }
  const watch = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.classList.add('in'); watch.unobserve(e.target); } }, { root: $('results'), threshold: 0.45 });
  blocks.forEach(b => watch.observe(b));
}
