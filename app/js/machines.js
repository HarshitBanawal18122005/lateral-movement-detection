/* The Machines page: did the numbers of a boiler, a turbine or a water plant still fit together?
   The data comes from another dataset than the logins, and the page says so. */
'use strict';

const SOURCE_TAB = 2;                                   // place of the hacked computer detector in the list
let machinePlace = 0;

const minutesText = s => s < 60 ? `${s} ${plural(s, 'second', 'seconds')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} minutes`;

function drawMachines(moving) {
  const M = DATA.machines, box = $('machinesPage'), R = M.result; let number = 0;
  if (!box.dataset.ready) {
    box.dataset.ready = '1';
    box.innerHTML = `<aside><div class="sum"><h2>${R.found} of ${R.attacks} attacks found</h2><p>${R.false_alerts} false ${plural(R.false_alerts, 'alert', 'alerts')} in ${R.days.toFixed(1)} days of test data.</p></div>
        <div class="row head"><span></span><span>Machine</span><span>Time</span><span>Alert after</span></div>
        <div class="list" id="machineList">${M.attacks.map((a, i) => `<button type="button" class="row" data-machine="${i}"><span>${a.real ? ++number : ''}</span><b>${a.machine}</b><span>${a.time}</span><span>${a.real ? `${a.delay} s` : 'false alert'}</span></button>`).join('')}</div></aside>
      <article>
        <ol class="path" aria-label="The path of an attack">
          <li><button type="button" id="pathComputer"><b>1. A hacked computer</b><span>Found by its logins</span></button></li>
          <li><p><b>2. The computer of a machine</b><span>The attacker logs in there</span></p></li>
          <li class="here"><p><b>3. The machine</b><span>Its numbers stop fitting together</span></p></li>
        </ol>
        <h1 id="machineTitle"></h1><p class="lead" id="machineText"></p>
        <div id="machineChart"></div>
        <div class="todo" id="machineTodo"></div>
        <p class="small">These attacks were made by researchers on a test plant (HAI 21.03, CC BY-SA 4.0). It is not the network of the city, because we know of no public dataset that has both, so steps 1 and 3 were tested separately. The attacks here are easy to see: a simple check of the normal range finds ${R.range_check_found} of ${R.attacks}, with ${R.range_check_false} false alerts.</p>
      </article>`;
    $('machineList').addEventListener('click', e => { const row = e.target.closest('[data-machine]'); if (row) { machinePlace = +row.dataset.machine; drawMachines(true); } });
    $('pathComputer').addEventListener('click', () => { state.model = SOURCE_TAB; state.reveal = false; const at = day().sources.findIndex(s => s.time >= 0 && s.real); chooseList('alerts', Math.max(0, at)); go('city'); });
  }
  const a = M.attacks[machinePlace];
  $('machineList').querySelector('[aria-current]')?.removeAttribute('aria-current');
  const row = $('machineList').querySelector(`[data-machine="${machinePlace}"]`);
  row.setAttribute('aria-current', 'true'); row.scrollIntoView({ block: 'nearest' });
  $('machineTitle').textContent = `${a.machine}: ${a.kind === 'order' ? `the order for the ${a.what}` : `the ${a.what}`} does not fit`;
  $('machineText').textContent = a.real ? `The attack lasted ${minutesText(a.seconds)}. The alert came ${a.delay ? `after ${minutesText(a.delay)}` : 'in the first second'}.` : 'There was no attack at this time. This is the only false alert of the test.';
  $('machineText').textContent += ` Red is ${a.kind === 'order' ? 'the order' : 'the reading on the screen'}. Gray is what it should be, judging by the other numbers.`;
  $('machineTodo').innerHTML = `<div><h2>What to do now</h2></div><ol><li>Look at the ${a.machine.toLowerCase()} itself. Do not trust the screen.</li><li>Follow the safety plan of the plant and control it by hand if needed.</li><li>Find the computer that sent the last orders and disconnect it from the network.</li></ol>`;
  drawReading(a, moving);
}

function drawReading(a, moving) {
  const box = $('machineChart'), k = rem(), w = box.clientWidth, X = 74 * k, W = w - X - 150 * k, H = 250 * k, top = 26 * k, Y = top + H;
  const all = [...a.shown, ...a.expected], low = Math.min(...all), high = Math.max(...all), room = (high - low || 1) * 0.08;
  const y = v => Y - (v - low + room) / (high - low + 2 * room) * H, last = a.from + (a.shown.length - 1) * a.step, x = s => X + (s - a.from) / (last - a.from) * W;
  const path = v => 'M' + v.map((n, i) => `${x(a.from + i * a.step).toFixed(1)} ${y(n).toFixed(1)}`).join('L');
  let s = a.real ? rect(x(0), top, x(Math.min(a.seconds, last)) - x(0), H, RED, 'opacity="0.1"') + text(x(Math.min(a.seconds, last)) - 8 * k, Y - 10 * k, 'attack', `class="soft" ${end}`) : '';
  for (let i = 0; i <= 4; i++) { const v = low + (high - low) * i / 4; s += line(X, y(v), X + W, y(v)) + text(X - 10 * k, y(v) + 5 * k, whole(v), `class="soft" ${end}`); }
  s += line(X, Y, X + W, Y, INK);
  for (let m = Math.ceil(a.from / 60); m * 60 <= last; m += 2) s += text(x(m * 60), Y + 20 * k, m === 0 ? 'start' : `${m > 0 ? '+' : '\u2212'}${Math.abs(m)} min`, `class="soft" ${middle}`);
  s += `<path d="${path(a.expected)}" fill="none" stroke="${GREY}" stroke-width="2"/><path d="${path(a.shown)}" fill="none" stroke="${RED}" stroke-width="2.6"/>`;
  s += line(x(a.delay), top - 6 * k, x(a.delay), Y, INK, 'stroke-width="1.5" stroke-dasharray="5 4"') + text(x(a.delay), top - 11 * k, 'alert', `class="bold" ${middle}`);
  let one = y(a.shown.at(-1)), two = y(a.expected.at(-1)); if (Math.abs(one - two) < 20 * k) { const mid = (one + two) / 2, up = one <= two ? 1 : -1; one = mid - up * 10 * k; two = mid + up * 10 * k; }
  s += text(X + W + 10 * k, one + 5 * k, a.kind === 'order' ? 'the order' : 'on the screen', 'class="bold"') + text(X + W + 10 * k, two + 5 * k, 'what fits', 'class="soft"');
  s += text(0, 13 * k, a.unit, 'class="soft"');
  box.innerHTML = svg(w, Y + 28 * k, s);
  if (moving && !calmMotion.matches) box.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
