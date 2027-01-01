/* The "False alarm" button. The team marks an alert as normal work, and from then on this computer needs 4 more
   new computers for an alert. watched.js has every new and rare computer that these computers reached, so the
   detector can run again here. It does the same as SourceDetector in src/models/source.py. */
'use strict';

let marks = {};                                           // computer -> the times of its marked alerts, in seconds since day 0
try { marks = JSON.parse(localStorage.getItem('false-alarms')) || {}; } catch { /* the browser keeps nothing: the marks last until the page is closed */ }
const saveMarks = () => { try { localStorage.setItem('false-alarms', JSON.stringify(marks)); } catch { /* see above */ } };
const markCount = () => Object.values(marks).reduce((n, list) => n + list.length, 0);
const alertTime = it => state.day * 86400 + it.time;
const isMarked = it => !demo.on && (marks[it.user] || []).includes(alertTime(it));

/* What the detector says about one computer on each day, when these alerts were marked. */
function runAgain(user, marked) {
  const { limit, memory, warmup, visits } = DATA.watched, days = [];
  let usual = 0, recent = [], extra = 0, at = 0; const all = visits[user];
  for (let day = 0; day < 30; day++) {
    let today = 0, alert = null; const before = usual;
    for (; at < all.length && all[at][0] < (day + 1) * 86400; at++) {
      const [time, account, computer] = all[at]; today++;
      if (day === 0 || alert) continue;
      recent = recent.filter(v => v[0] > time - memory); recent.push([time, account, computer]);
      if (day < warmup || recent.length - usual < limit * (1 + extra)) continue;
      alert = { time: time % 86400, count: recent.length, usual, limit: limit * (1 + extra), accounts: [...new Set(recent.map(v => v[1]))].sort(), reached: recent.map(v => v[2]) };
      recent = []; if (marked.includes(time)) extra++;
    }
    if (day > 0 && !alert) usual = Math.max(usual, today);
    days.push(alert || { time: -1, count: recent.length, usual: before, limit: limit * (1 + extra), accounts: [], reached: [] });
  }
  return days;
}
/* The list of the day, with the marks of the team. */
function daySources() {
  const list = day().sources; if (demo.on || !markCount()) return list;
  const now = list.map(s => { if (!marks[s.user]?.length) return s; const found = runAgain(s.user, marks[s.user])[state.day]; return { ...s, ...found, attackAfter: found.time < 0 ? 0 : s.attackTimes.filter(t => t > found.time).length }; });
  return [...now.filter(s => s.time >= 0).sort((a, b) => a.time - b.time), ...now.filter(s => s.time < 0)];
}
function toggleMark(it) {
  const time = alertTime(it), list = marks[it.user] || [];
  if (list.includes(time)) marks[it.user] = list.filter(t => t !== time); else marks[it.user] = [...list, time];
  if (!marks[it.user].length) delete marks[it.user];
  saveMarks(); chooseList(state.list, state.place);
}
function clearMarks() { marks = {}; saveMarks(); chooseList('alerts', 0); }
function drawMarks() {
  const n = demo.on || !bySource() ? 0 : markCount(); $('marked').hidden = !n;
  if (n) $('marked').firstElementChild.textContent = `${n} ${plural(n, 'alert', 'alerts')} marked as false`;
}
$('marked').lastElementChild.addEventListener('click', clearMarks);
