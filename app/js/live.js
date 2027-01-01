/* The Live page: what the detectors see right now. It works when the app was started with  python -m src.live
   That program reads the logins and sends the state; this page only draws it. Names in login records can be
   chosen by an attacker, so everything from there goes through safe(). */
'use strict';

const live = { data: null, chosen: 0, newest: 0, lost: false, drawn: '' };
const LIVE_KINDS = { hacked: 'Hacked computer', trap: 'Trap touched', machine: 'Machine attacked', fault: 'Machine', cleared: 'Records deleted' };
const safe = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const served = location.protocol.startsWith('http');

async function askLive() {
  try {
    const answer = await fetch('/live.json', { cache: 'no-store' }); if (!answer.ok) throw new Error(answer.status);
    live.data = await answer.json(); live.lost = false;
    const newest = live.data.alerts[0]?.id || 0;
    if (newest > live.newest) { live.newest = live.chosen = newest; document.title = `Alert: ${live.data.alerts[0].computer}`; }
  } catch { live.lost = Boolean(live.data); if (!live.data) return; }                 // not started by src/live.py
  if (state.view === 'live') drawLive();
  setTimeout(askLive, 1000);
}

function drawLive() {
  const D = live.data, box = $('livePage'); if (live.held) return;                      // somebody is pressing a button
  const shows = JSON.stringify([D, live.chosen, live.lost, box.clientWidth]); if (shows === live.drawn) return; live.drawn = shows;
  if (!D) {
    box.innerHTML = `<div class="page"><h1>Live mode is not running</h1><p class="lead">It reads logins while they happen. A page that was opened with a double-click cannot do that, so start it from the terminal.</p>
      <ol class="steps"><li>Open a terminal in the project folder.</li><li>Type one of these:
        <dl><dt><code>python -m src.live --example</code></dt><dd>A made-up hour in our lab, in one minute. All alerts appear.</dd>
        <dt><code>python -m src.live --replay 12</code></dt><dd>Day 12 of the city, in under three minutes. It is the first day of the big attack.</dd>
        <dt><code>python -m src.live</code></dt><dd>This Windows computer. Open the terminal as administrator.</dd></dl></li><li>This page opens again by itself, and is live.</li></ol></div>`;
    return;
  }
  const many = D.alerts.length, alert = D.alerts.find(a => a.id === live.chosen) || D.alerts[0];
  const place = box.querySelector('.list')?.scrollTop || 0;
  const status = live.lost ? 'Live mode was stopped. Start it again in the terminal.' : D.problem || (D.finished ? 'The recording is over.' : `Now: ${D.now}`);
  const learn = D.learning ? `Still learning what is normal: day ${D.learned + 1} of ${D.warmup}. Until then, only the trap${D.traps.length ? '' : ', if there is one,'} gives alerts.` : '';
  box.innerHTML = `<aside><div class="sum"><h2>${many ? `${many} ${plural(many, 'alert', 'alerts')}` : 'No alert'}</h2><p>${safe(D.name)}. <span class="${live.lost || D.problem ? 'bad' : ''}">${safe(status)}</span></p></div>
      <div class="row head"><span>Time</span><span>Computer</span><span>Alert</span></div>
      <div class="list">${D.alerts.map(a => `<button type="button" class="row" data-alert="${a.id}" ${a === alert ? 'aria-current="true"' : ''}><span>${safe(a.when.replace(/^Day \d+, /, ''))}</span><b class="${a.marked ? 'marked-row' : ''}">${safe(a.computer)}</b><span>${LIVE_KINDS[a.kind]}</span></button>`).join('')}</div>
      <div class="foot"><p>${learn || `Trap: ${D.traps.length ? safe(D.traps.join(', ')) : 'none'}`}</p></div></aside>
    <article>${alert ? `<h1>${safe(alert.title)}</h1><p class="lead">${safe(alert.text)}</p>
        <div class="todo${alert.marked ? ' done' : ''}"><div><h2>${alert.marked ? 'Marked as a false alarm' : 'What to do now'}</h2>${alert.kind === 'hacked' && !alert.marked ? '<button type="button" class="second" id="liveMark">False alarm</button>' : ''}</div>
          ${alert.marked ? `<p>${safe(alert.computer)} now needs more new computers for its next alert.</p>` : `<ol>${alert.todo.map(t => `<li>${safe(t)}</li>`).join('')}</ol>`}</div>`
      : '<h1>Nothing unusual</h1><p class="lead">An alert appears here by itself, the moment it happens.</p>'}
      <div class="blocks two"><div class="block"><h2>New computers in 7 days</h2><p>Above its own usual number. At the line, there is an alert.</p>${liveBars(D.counts)}</div>
        <div class="block"><h2>Last logins</h2><p>${whole(D.logins)} so far. Red: never seen before.</p><div class="logins">${D.last.slice(0, 9).map(l => `<div class="${l.new ? 'new' : ''}"><span>${safe(l.when.replace(/^Day \d+, /, ''))}</span><b>${safe(l.source)}</b><i></i><b>${safe(l.computer)}</b><span>${l.worked ? l.type === 'NTLM' ? 'NTLM' : '' : 'failed'}</span></div>`).join('')}</div></div></div></article>`;
  box.querySelector('.list').scrollTop = place;
}
function liveBars(counts) {
  if (!counts.length) return '<p>No computer went anywhere new.</p>';
  return `<div class="bars">${counts.map(c => `<div class="${c.count >= c.limit ? 'over' : ''}"><b>${safe(c.computer)}</b><span class="bar-line"><i style="width:${Math.min(100, c.count / c.limit * 100)}%"></i></span><span>${c.count >= c.limit ? 'alert' : `${c.count} of ${c.limit}`}</span></div>`).join('')}</div>`;
}

$('livePage').addEventListener('pointerdown', () => { live.held = true; });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => setTimeout(() => { live.held = false; }));
$('livePage').addEventListener('click', async e => {
  const row = e.target.closest('[data-alert]'); if (row) { live.held = false; live.chosen = +row.dataset.alert; drawLive(); return; }
  if (e.target.id !== 'liveMark') return;
  const computer = (live.data.alerts.find(a => a.id === live.chosen) || live.data.alerts[0]).computer;
  await fetch('/false-alarm', { method: 'POST', headers: { 'X-Live': '1' }, body: JSON.stringify({ computer }) }).catch(() => {});
});
if (served) askLive();
if (state.view === 'live') drawLive();
