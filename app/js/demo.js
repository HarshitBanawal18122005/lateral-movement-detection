/* The demo: the app presents itself. Start it with the button, with the key D, or by opening index.html?demo.
   Space pauses it, Escape or a click stops it. All numbers in the texts are read from the data. */
'use strict';

const demo = { on: false, paused: false, run: 0, landed: [] };

const wait = (ms, run) => new Promise((done, stopped) => {
  let left = ms, last = performance.now();
  (function tick() {
    if (run !== demo.run) return stopped('stopped');
    const now = performance.now(); if (!demo.paused) left -= Math.min(100, now - last); last = now;
    if (left <= 0) done(); else setTimeout(tick, 30);
  })();
});
/* Shows a text and gives people the time to read it. `more` adds time for what happens on the screen. */
async function tell(words, run, more = 0) {
  const box = $('caption'), read = 1500 + words.length * 47 + more;
  box.classList.remove('on'); await wait(220, run);
  $('captionText').textContent = words; box.classList.add('on');
  await wait(read, run);
}
function slideTo(id, to, ms, run) {                       // moves a slider as a hand would
  const input = $(id), from = +input.value;
  return new Promise(done => {
    let gone = 0, last = performance.now();
    (function move() {
      if (run !== demo.run) return done();
      const now = performance.now(); if (!demo.paused) gone += now - last; last = now;
      const t = Math.min(1, gone / ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      input.value = from + (to - from) * e; drawTry(state.day, state.limit);
      if (t < 1) requestAnimationFrame(move); else done();
    })();
  });
}
function scrollToBlock(n) {
  const block = $('resultsPage').querySelectorAll('.block')[n];
  if (glide && gliding) glide.scrollTo(block, { offset: -60, duration: 1.8 }); else block.scrollIntoView({ block: 'start' });
}

async function script(run) {
  const c = name => DATA.computers.name.indexOf(name), people = i => day().people[i], at = (i, more) => ({ x: city.plan.x[i], z: city.plan.z[i], ...more });
  // ---------- The city ----------
  state.model = 0; state.limit = 50; state.reveal = false; state.view = 'city';
  if (state.day !== 12) await chooseDay(12); else { chooseList('alerts', 5); }
  if (item()?.user !== 'U66@DOM1') chooseList('alerts', 5);
  drawAll(); wholeCity(); clock = START; played = false; drawPanel(); moveArcs(); choosePins();
  const it = item(), source = sources[0], top = city.tallest(), user = shortUser(it.user);
  city.travel([{ az: -118, el: 6, r: 150, x: 0, y: 9, z: 0 }, { az: -88, el: 9, r: 172, x: 0, y: 9, z: 0 }, { az: -52, el: 21, r: 214, x: 2, y: 5, z: 0 }], 9500, true);
  await tell(`This is a real network: ${whole(computersSoFar())} computers of a research laboratory. Every building is one computer.`, run, 1500);

  city.travel([null, { az: -20, el: 14, r: 120, x: -10, y: 12, z: 10 }, { az: 24, el: 9, r: 62, ...at(top), y: city.height(top) * 0.62 }, { az: 62, el: 12, r: 58, ...at(top), y: city.height(top) * 0.72 }], 9500);
  chosen = top; choosePins();
  await tell(`The tall ones are used by many people. This one is ${nameOf(top)}: ${whole(people(top))} people have logged in there.`, run, 3200);

  chosen = -1; choosePins();
  city.travel([null, { az: 40, el: 10, r: 46, x: -6, y: 5, z: 14 }, { az: 8, el: 12, r: 38, x: -30, y: 3, z: 26 }, { az: -36, el: 17, r: 40, x: -52, y: 1.5, z: 32 }], 10500);
  await tell('Between them are thousands of small ones. Only a few people use each of these.', run, 5200);

  // ---------- The attack ----------
  city.travel([null, { az: -58, el: 15, r: 34, ...at(source, { y: 1.5 }) }, { az: -78, el: 17, r: 24, ...at(source, { y: 1 }) }], 5200);
  city.setProgress(rows.map(() => 0), 1); chosen = source; choosePins();
  await tell(`Somebody has stolen the password of user ${user}. They are sitting at this small computer: ${nameOf(source)}.`, run, 2600);

  chosen = -1; clock = START; document.body.classList.add('counting');
  city.travel([null, { az: -84, el: 20, r: 120, x: -46, y: 6, z: 14 }, { az: -66, el: 24, r: 205, x: 0, y: 4, z: 2 }], 5200);
  play();
  await tell(`Now watch one hour, from ${clockTime(it.hour)} to ${clockTime(it.hour + 1)}. Every red line is a login to a computer that ${user} had never used.`, run, 900);
  city.drift(3.2);
  while (!played) await wait(150, run);
  demo.landed = [];
  await tell(`${it.new} new computers in one hour. And ${it.rare} of them are used by almost nobody.`, run, 1500);
  city.drift(0);

  const rare = rows.filter(r => r[2] === NEW && r[1] > 0 && r[1] < 5 && r[0] !== source).sort((a, b) => a[1] - b[1]), target = (rare.find(r => nameOf(r[0]) === 'C452') || rare[0])[0];
  city.travel([null, { az: -70, el: 20, r: 90, ...at(target, { y: 4 }) }, { az: -46, el: 19, r: 30, ...at(target, { y: 1.5 }) }, { az: -22, el: 16, r: 27, ...at(target, { y: 1.5 }) }], 8800);
  chosen = target; choosePins();
  await tell(`${nameOf(target)} is one of them. Only ${people(target)} ${plural(people(target), 'person', 'people')} had ever used it. Why would ${user} suddenly need it?`, run, 2600);
  document.body.classList.remove('counting');

  // ---------- The evidence ----------
  go('evidence');
  await tell(`The detector counts exactly this: ${it.rare} rare new computers, times the share of logins that worked. The score is ${scoreText(it.score[0], cutOff())}, so this is alert number ${it.rank[0]} of the day.`, run, 1200);
  $('reveal').click(); const attacks = day().hours.filter(h => h.real), caught = listOf('alerts').filter(h => h.real).length;
  await tell(`Was it right? Yes. ${caught} of the ${state.limit} alerts on this day are real attacks. But ${attacks.length - caught} attacks were missed.`, run, 600);
  chooseList('missed', 0); const familiar = items.filter(h => h.new === 0).length, first = items.findIndex(h => h.new === 0);
  if (first > 0) { await wait(700, run); chooseItem(first); }
  await tell(`${familiar} of them used only computers that the account already knew. There was nothing new to see.`, run, 900);

  // ---------- Try an attack ----------
  $('inCount').value = 16; $('inGap').value = 1; $('inFail').value = 0; go('try');
  await tell('So how slowly must an attacker move to stay hidden? Let us try it. One login every minute: caught.', run, 400);
  const slide = slideTo('inGap', 60, 6500, run);
  await tell('Now we wait longer and longer between the logins.', run, 2600); await slide;
  await tell(`One login every hour: ${$('answer').textContent.toLowerCase()}. In each hour the score is too small to stand out.`, run, 600);

  // ---------- Results ----------
  const R = DATA.results, of = (table, model, test) => table.find(r => r.model === model && test(r)), rule = of(R.metrics_test, 'rule', r => r.budget === 50), forest = of(R.metrics_test, 'iforest', r => r.budget === 50);
  const slow = h => of(R.slow_attack, 'rule', r => r.wait_hours === h && r.group === '2+ computers');
  go('results'); glide?.scrollTo(0, { immediate: true });
  await tell(`We tested on 18 days that the detectors had never seen. The simple rule caught ${rule.users_caught.toFixed(1)} of ${rule.users_attacked} attacked accounts on average, the machine learning model ${forest.users_caught.toFixed(1)}.`, run);
  scrollToBlock(2);
  await tell(`Waiting only one hour between two computers cut the rule from ${slow(0).caught.toFixed(1)} caught accounts to ${slow(1).caught.toFixed(1)}, out of ${slow(0).users}.`, run, 1800);
  scrollToBlock(4);
  await tell('Most later attacks stayed hidden, because they used only computers that the account already knew. So we built a second detector.', run, 1500);

  // ---------- The hacked computer ----------
  const S = R.source_test[0]; let place = day().sources.findIndex(s => s.time >= 0 && s.real);
  if (place >= 0) {
    state.model = 2; state.reveal = false; chooseList('alerts', place); go('city'); wholeCity(); clock = START; played = false; drawPanel(); moveArcs(); choosePins();
    const found = item(), spot = sources[0];
    city.travel([null, { az: -58, el: 17, r: 40, ...at(spot, { y: 2 }) }, { az: -72, el: 20, r: 34, ...at(spot, { y: 2 }) }], 5600);
    await tell(`It does not ask what an account does. It asks where the logins come from, and it only counts the old login type that real attackers used. This is ${found.user}.`, run, 2400);
    document.body.classList.add('counting'); city.travel([null, { az: -84, el: 20, r: 120, x: -46, y: 6, z: 14 }, { az: -66, el: 24, r: 205, x: 0, y: 4, z: 2 }], 5200); play();
    await tell(`One whole day, all accounts together. The alert comes at ${dayTime(found.time)}, after ${found.count} rare computers in 7 days.`, run, 900);
    city.drift(3.2); while (!played) await wait(150, run); city.drift(0); demo.landed = [];
    document.body.classList.remove('counting'); go('evidence');
    await tell(`And it says what to do: disconnect this one computer, lock ${found.accounts.length} ${plural(found.accounts.length, 'account', 'accounts')}, and check ${found.reached.length} computers.`, run, 2600);
    go('results'); scrollToBlock(5);
    await tell(`It found ${S.hours_found} of ${S.hours_attacked} attacked hours with ${S.alerts} alerts in ${S.days} days. The rule found ${Math.round(rule.recall * S.hours_attacked)} with 50 alerts a day. We built it after the final test, so it still has to prove itself on new data.`, run, 1200);
    state.model = 0;
  }

  // ---------- The machines ----------
  if (DATA.machines) {
    const M = DATA.machines, at = M.attacks.findIndex(a => a.real && a.machine === 'Water');
    machinePlace = Math.max(0, at); go('machines');
    await tell('And what if the attacker reaches a computer that controls a machine? Then the orders and readings of the machine stop fitting together.', run, 1200);
    await tell(`On a real test plant with a boiler, a turbine and water, this check found ${M.result.found} of ${M.result.attacks} attacks, with ${M.result.false_alerts} false ${plural(M.result.false_alerts, 'alert', 'alerts')}. A simple check finds almost as many, so harder attacks are the next test.`, run, 1200);
  }

  // ---------- The end ----------
  document.body.classList.add('ending'); chosen = -1; go('city'); chooseList('alerts', 5); clock = 3600; played = true; moveArcs(); drawPanel(); choosePins();
  city.travel([{ az: 10, el: 10, r: 95, x: 0, y: 11, z: 0 }, { az: -20, el: 13, r: 150, x: 0, y: 9, z: 0 }, { az: -56, el: 19, r: 215, x: 2, y: 5, z: 0 }], 9000, true);
  await tell('Lateral movement detector. A cyberlab project by Harshit Banawal and Palak Singh.', run, 5200);
  city.drift(2); await wait(60000, run);
}

function startDemo(full) {
  if (!city) return;
  stopDemo(); demo.on = true; const run = demo.run;
  if (full) document.documentElement.requestFullscreen?.().catch(() => {});
  document.body.classList.add('demo'); $('demo').textContent = 'Stop demo'; hideTip(); forgetSizes();
  script(run).then(() => { if (run === demo.run) stopDemo(); }, why => { if (why !== 'stopped') { console.warn(why); if (run === demo.run) stopDemo(); } });
}
function stopDemo() {
  const was = demo.on; demo.run++; demo.on = demo.paused = false; demo.landed = [];
  document.body.classList.remove('demo', 'counting', 'ending', 'paused'); $('caption').classList.remove('on'); $('demo').textContent = 'Play demo';
  if (!was) return;
  city.drift(0); chosen = -1; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  forgetSizes(); resultsWidth = 0; drawAll(); if (state.view === 'city') wholeCity();
}
$('demo').addEventListener('click', e => { e.stopPropagation(); if (demo.on) stopDemo(); else startDemo(true); });
addEventListener('keydown', e => {
  if (!demo.on) { if (e.key.toLowerCase() === 'd' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('select, input')) startDemo(true); return; }
  if (e.key === ' ') { demo.paused = !demo.paused; document.body.classList.toggle('paused', demo.paused); if (state.view === 'city' && !played) playing = !demo.paused && clock > START; city.hold(demo.paused); }
  else if (e.key === 'Escape' || e.key.toLowerCase() === 'd') stopDemo();
  else if (['Shift', 'Control', 'Alt', 'Meta', 'F11'].includes(e.key)) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener('pointerdown', e => { if (demo.on && e.isTrusted && !e.target.closest('#demo')) { stopDemo(); e.stopPropagation(); } }, true);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && demo.on && demo.full) stopDemo(); demo.full = Boolean(document.fullscreenElement); });
