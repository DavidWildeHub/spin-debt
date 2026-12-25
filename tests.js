/* Spin Debt · tests for rules.js. Open tests.html in a browser, or run: node tests.js
 *
 * RECORDED holds airs played with the default tuning on the day the user said the cancelling feels really good
 * (2026-12-24). If one changes, the feel changed. Update a line only when that was the point of the work, and say so.
 */
const GAME = typeof RULES !== 'undefined' ? RULES : require('./rules.js');
const STEP = 1 / 120;
const FLAT = Math.sqrt(2 * 14.2 * 3.1); // take-off speed of a flat jump
const RIGHT = [1, 0], LEFT = [-1, 0], DOWN = [0, -1], UP = [0, 1], DOWN_RIGHT = [1, -1];

// Plays one air. script: [seconds, 'sq' | 'ci' | 'ciUp', stick]
function air(script, launch = FLAT, height = 0, look) {
  GAME.setTuning({});
  GAME.setCourse('flat');
  const s = GAME.newRun(), left = [...script];
  s.y = height;
  GAME.takeoff(s, launch, []);
  for (let n = 0; n < 1200; n++) {
    const input = { x: 0, y: 0 }, ev = [];
    while (left.length && left[0][0] <= n * STEP + 1e-9) {
      const [, button, stick = [0, 0]] = left.shift();
      input[button] = 1;
      [input.x, input.y] = stick;
    }
    GAME.step(s, input, STEP, ev);
    if (look) look(s, n, ev);
    const end = ev.find(e => e.e === 'land');
    if (end) return { line: end.line.map(q => q.name).join(' > '), end: end.slam ? 'Broke' : end.clean ? 'Paid' : 'Barely paid', mult: end.mult, got: end.got, s };
  }
  throw Error('never landed');
}

const KICKER = [12, 1.7], BIG = [16.5, 3];
// [name, script, launch, words, call, multiplier, points]
const RECORDED = [
  ['no trick', [], [], '', 'Paid', 1, 0],
  ['kickflip', [[0.1, 'sq']], [], 'Kickflip', 'Paid', 1, 150],
  ['two taps are a double', [[0.1, 'sq'], [0.2, 'sq']], [], 'Double Kickflip', 'Paid', 1, 300],
  ['taps add up to a 360 Flip', [[0.1, 'sq', RIGHT], [0.2, 'sq', DOWN_RIGHT]], [], '360 Flip', 'Paid', 1, 350],
  ['cancel: one right, one left', [[0.1, 'sq', RIGHT], [0.25, 'sq', LEFT]], [], 'Unwind', 'Paid', 1, 85],
  ['cancel: three right, two left', [[0.1, 'sq', RIGHT], [0.18, 'sq', RIGHT], [0.26, 'sq', RIGHT], [0.5, 'sq', LEFT], [0.6, 'sq', LEFT]], [], 'Pop Shuvit', 'Paid', 1, 266],
  ['cancel: two rolls down, one up', [[0.1, 'sq', DOWN], [0.2, 'sq', DOWN], [0.45, 'sq', UP]], [], 'Kickflip', 'Paid', 1, 150],
  ['too much, too late', [[0.9, 'sq', RIGHT], [1.0, 'sq', RIGHT]], [], 'Pop Shuvit', 'Broke', 1, 0],
  ['the same, with one tap back', [[0.9, 'sq', RIGHT], [1.0, 'sq', RIGHT], [1.1, 'sq', LEFT]], [], 'Pop Shuvit', 'Paid', 1, 100],
  ['stomp', [[0.1, 'sq'], [0.5, 'sq']], [], 'Kickflip > Stomp', 'Paid', 2, 257],
  ['catch early: you pay', [[0.1, 'sq', RIGHT], [0.18, 'sq', RIGHT], [0.26, 'ci'], [0.9, 'ciUp']], [], 'Steering Wheel > You 270', 'Paid', 2, 1130],
  ['catch late: the board paid', [[0.1, 'sq', RIGHT], [0.18, 'sq', RIGHT], [0.5, 'ci'], [0.9, 'ciUp']], [], 'Pop Shuvit > Steering Wheel > You 90', 'Paid', 2, 724],
  ['throw', [[0.1, 'sq'], [0.3, 'ci'], [0.5, 'ciUp', LEFT]], [], 'Kickflip > Pizza Box > Throw > FS Shuvit', 'Paid', 2, 469],
  ['back flip off the kicker', [[0.1, 'sq', DOWN], [0.2, 'sq', DOWN], [0.34, 'ci'], [1.2, 'ciUp']], KICKER, 'Kickflip > Pizza Box > Back flip', 'Paid', 2, 1933],
  ['three catches off the big ramp', [[0.1, 'sq', DOWN_RIGHT], [0.32, 'ci'], [0.62, 'ciUp', RIGHT], [0.8, 'ci'], [1.1, 'ciUp', DOWN], [1.36, 'ci'], [1.75, 'ciUp']], BIG, 'Kickflip > Umbrella > You 90 > Throw > Pop Shuvit > Boombox > You 90 > Throw > Kickflip > Boombox', 'Paid', 3, 2063],
];

const TESTS = RECORDED.map(([name, script, launch, line, end, mult, got]) => ['recorded: ' + name, () => {
  const r = air(script, ...launch), now = [r.line, r.end, r.mult, r.got], then = [line, end, mult, got];
  return now.every((v, i) => v === then[i]) || `now ${JSON.stringify(now)}, was ${JSON.stringify(then)}`;
}]);

TESTS.push(['cancelling answers on the very step you tap back, at any point in the spin', () => {
  for (let wait = 10; wait <= 40; wait++) { // tap back 0.08 to 0.33 s after three half turns right
    let before = 0, bad = '';
    air([[0.1, 'sq', RIGHT], [0.17, 'sq', RIGHT], [0.24, 'sq', RIGHT], [0.24 + wait * STEP, 'sq', LEFT]], FLAT, 0, (s, n, ev) => {
      if (n > 40 && ev.some(e => e.e === 'kick') && before - s.yawLeft < 180) bad = `waited ${wait} steps: ${before} to ${s.yawLeft}`;
      before = s.yawLeft;
    });
    if (bad) return bad;
  }
  return true;
}]);
TESTS.push(['one tap right and one tap left always lands, whenever the second one comes', () => {
  for (let wait = 8; wait < 60; wait++) {
    const r = air([[0.1, 'sq', RIGHT], [0.1 + wait * STEP, 'sq', LEFT]]);
    if (r.end !== 'Paid') return `${wait} steps apart: ${r.end}`;
  }
  return true;
}]);
TESTS.push(['a stomp works from 0.36 to 0.46 s after a kickflip tap', () => {
  const hit = [];
  for (let n = 5; n < 80; n++) if (/Stomp/.test(air([[0.1, 'sq'], [0.1 + n * STEP, 'sq']]).line)) hit.push(n * STEP);
  const now = [hit[0].toFixed(2), hit[hit.length - 1].toFixed(2)].join(' to ');
  return now === '0.36 to 0.46' || 'now ' + now;
}]);
TESTS.push(['a flat jump lasts 1.32 s, peaks at 3.06 m and covers 17.1 m', () => {
  GAME.setTuning({});
  GAME.setCourse('flat');
  const s = GAME.newRun(), from = s.z;
  let top = 0, n = 0;
  GAME.step(s, { x: 0, y: 0, jump: 1 }, STEP, []);
  for (n = 1; s.phase === 'air' && n < 600; n++) { top = Math.max(top, s.y); GAME.step(s, { x: 0, y: 0 }, STEP, []); }
  const now = [(n * STEP).toFixed(2), top.toFixed(2), (s.z - from).toFixed(1)].join(' ');
  return now === '1.32 3.06 17.1' || 'now ' + now;
}]);
TESTS.push(['the same inputs give the same air, twice', () => {
  const play = () => { const seen = []; air(RECORDED[14][1], ...BIG, s => seen.push(s.y, s.roll, s.W, s.B, s.pts)); return seen.join(); };
  return play() === play();
}]);
TESTS.push(['3,000 random airs all land, and no number breaks', () => {
  let seed = 5;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 3000; k++) {
    const script = [];
    let t = 0.03, held = false;
    while (t < 2.6) {
      t += 0.05 + rnd() * 0.35;
      const stick = [Math.floor(rnd() * 3) - 1, Math.floor(rnd() * 3) - 1];
      if (held) { script.push([t, 'ciUp', stick]); held = false; }
      else if (rnd() < 0.45) { script.push([t, 'ci', stick]); held = true; }
      else script.push([t, 'sq', stick]);
    }
    const r = air(script, ...(rnd() < 0.5 ? [] : BIG));
    if (![r.got, r.mult, r.s.roll, r.s.W, r.s.B, r.s.total].every(Number.isFinite)) return 'air ' + k;
  }
  return true;
}]);

const RESULTS = TESTS.map(([name, test]) => {
  let r;
  try { r = test(); } catch (e) { r = String(e); }
  return { name, ok: r === true, why: r === true ? '' : String(r) };
});
const failed = RESULTS.filter(r => !r.ok).length, SUMMARY = `${RESULTS.length - failed} passed, ${failed} failed`;
if (typeof document === 'undefined') {
  for (const r of RESULTS) console.log(r.ok ? 'ok    ' : 'FAILED', r.name, r.why && '| ' + r.why);
  console.log(SUMMARY);
  process.exitCode = failed ? 1 : 0;
}
