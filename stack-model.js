/* Spin Debt · a model of the stack rule in PLAN-spin-debt.md, run on the real rules.
 *
 * Not part of the game: index.html does not load it. "node stack-model.js" prints the numbers the plan quotes.
 * clip() and settle() are written to be moved into rules.js. Delete this file once they are there.
 */
const R = require('./rules.js');
const { step, newRun, spinning, near, openFlip, closeBody } = R;
const DT = 1 / 120, V = R.SPEED;

/* ---------- the rule ---------- */
const LEND = { turns: 3, rolls: 2, pop: 6 }; // half turns, or rolls, a stack lends; least upward speed after a clip

// A stack touched in the air kicks the board: it is loose, and it owes spin the way the arrow points.
// stack.x: arrow right +1, left -1. stack.y: arrow up +1, down -1 (the same directions as kick()).
function clip(s, stack, ev) {
  s.hand = false;
  if (!spinning(s)) { // the same start as kick() in rules.js
    closeBody(s, ev);
    s.payer = 'board';
    openFlip(s);
    s.rollLeft = near(s.roll, 360) - s.roll;
    s.rs = Math.cos((s.W - s.B) * Math.PI / 180) >= 0 ? 1 : -1;
  }
  s.yawLeft += 180 * LEND.turns * stack.x;
  s.rollLeft -= 360 * LEND.rolls * stack.y;
  s.loan = { x: stack.x, y: stack.y };
  s.vy = Math.max(s.vy, LEND.pop);
}

// After every step: did the loan end, and how? Streak: cancelled and paid keep it, spun off and broke end it.
function settle(s, ev) {
  if (!s.loan) return null;
  let how = null;
  for (const e of ev) {
    if (how) break;
    if (e.e === 'stomp') how = 'cancelled';
    // a tap back that leaves half a step or less counts: the board only has to settle
    if (e.e === 'kick' && stepsLeft(s) <= 0.5) how = 'cancelled';
    if (e.e === 'home') how = 'spun off';
    if (e.e === 'land') how = e.slam ? 'broke' : s.loan.caught ? 'paid' : 'spun off';
    if (e.e === 'catch') s.loan.caught = true;
    if (e.e === 'throw') s.loan.caught = false;
  }
  if (!how && s.loan.caught && !s.yawLeft && !s.flipLeft) how = 'paid';
  if (how) s.loan = null;
  return how;
}
// half turns (or rolls) still owed the way the arrow pointed: also how many taps back it takes, rounded
const stepsLeft = s => (s.loan.x ? s.yawLeft * s.loan.x / 180 : -s.rollLeft * s.loan.y / 360);

/* ---------- running it ---------- */
// stacks: [{ z, len, h, x, y }]. script: [{ t | afterClip, a: 'jump' | 'sq' | 'ci' | 'ciUp', x, y }]
function world(stacks) {
  const s = newRun();
  s.z = 0;
  s.loan = null;
  return { s, stacks: stacks.map(b => ({ ...b })), log: [] };
}
function tick(w, input) {
  const s = w.s, ev = [];
  step(s, input, DT, ev);
  for (const e of ev) if (e.e === 'land') w.log.push({ what: e.slam ? 'slam' : e.clean ? 'clean' : 'sketchy', land: 1, pts: e.got });
  const how = settle(s, ev);
  if (how) w.log.push({ what: how, loan: 1 });
  for (const b of w.stacks) {
    if (b.gone || s.z < b.z || s.z > b.z + b.len || s.y >= b.h) continue;
    if (s.phase === 'air') {
      const rising = s.vy > 0;
      clip(s, b, []);
      b.gone = true;
      w.log.push({ what: 'clip', rising, air: R.etaOf(s) });
    } else if (s.phase === 'ride') {
      b.gone = true;
      s.phase = 'slam';
      s.slamT = 0;
      w.log.push({ what: 'crash' });
    }
  }
}
function run(stacks, script) {
  R.setTuning({});
  R.setCourse('flat');
  const w = world(stacks), q = [...script];
  let t = 0, tClip = null;
  while (t < 6) {
    const input = { x: 0, y: 0 };
    while (q.length) {
      const at = q[0].afterClip === undefined ? q[0].t : tClip === null ? Infinity : tClip + q[0].afterClip;
      if (at > t + 1e-9) break;
      const e = q.shift();
      input.x = e.x || 0;
      input.y = e.y || 0;
      input[e.a] = 1;
    }
    const n = w.log.length;
    tick(w, input);
    t += DT;
    for (const l of w.log.slice(n)) {
      l.t = t;
      if (l.what === 'clip' && tClip === null) tClip = t;
    }
    if (w.log.some(l => l.land || l.what === 'crash') && w.s.phase !== 'air') break;
  }
  const get = f => w.log.find(f);
  return { land: get(l => l.land), clip: get(l => l.what === 'clip'), loan: get(l => l.loan), tClip, words: w.s.line.map(l => l.name).join(' > ') };
}
if (typeof module !== 'undefined') module.exports = { clip, settle, stepsLeft, LEND, world, tick, run };

/* ---------- the numbers in the plan ---------- */
if (require.main === module) {
  const JUMP = { t: 0, a: 'jump' }, STACK = { low: { len: 1.2, h: 1 }, long: { len: 4.5, h: 1.4 }, wall: { len: 1.2, h: 3.4 } };
  const span = v => v.length ? Math.min(...v).toFixed(2) + '-' + Math.max(...v).toFixed(2) + ' s' : '-';

  console.log('\n1. Every take-off spot before a stack');
  for (const [name, b] of Object.entries(STACK)) {
    let clear = 0;
    const up = [], down = [];
    for (let d = 0.05; d < 17; d += 0.05) {
      const c = run([{ ...b, z: d, x: 1, y: 0 }], [JUMP]).clip;
      if (!c) clear++; else (c.rising ? up : down).push(c.air);
    }
    const sec = n => (n * 0.05 / V).toFixed(2) + ' s';
    console.log(`  ${name.padEnd(5)} ${b.h} m tall, ${b.len} m long: cleared ${sec(clear)}, clipped going up ${sec(up.length)}, coming down ${sec(down.length)}. Air after a clip: up ${span(up)}, down ${span(down)}`);
  }

  // two typical clips: into the wall on the way up, onto the low stack on the way down
  const UP = { ...STACK.wall, z: 0.35 * V }, DOWN = { ...STACK.low, z: 16.2 };
  console.log('\n2. A loan left alone, and cancelled with taps 0.12 s apart');
  for (const [arrow, back] of [[{ x: 1, y: 0 }, { x: -1, y: 0 }], [{ x: 0, y: -1 }, { x: 0, y: 1 }]]) for (const [n, b] of [['going up', UP], ['coming down', DOWN]]) {
    const alone = run([{ ...b, ...arrow }], [JUMP]);
    const taps = d => {
      for (let k = 1; k < 7; k++) {
        const r = run([{ ...b, ...arrow }], [JUMP, ...Array.from({ length: k }, (_, i) => ({ afterClip: d + i * 0.12, a: 'sq', ...back }))]);
        if (r.loan && r.loan.what === 'cancelled') return r.land.what === 'slam' ? null : k;
      }
      return null;
    };
    let last = 0;
    for (let d = 0.1; d < 1.2; d += DT) if (taps(d)) last = d;
    console.log(`  ${arrow.x ? LEND.turns + ' half turns' : LEND.rolls + ' rolls'}, ${n}: alone ${alone.loan.what} after ${(alone.loan.t - alone.tClip).toFixed(2)} s, lands ${alone.land.what}. Taps back at 0.25 s: ${taps(0.25)}, at 0.40 s: ${taps(0.4)}. Latest first tap ${last.toFixed(2)} s`);
  }

  console.log('\n3. A 360 Flip started 0.1 s before clipping the low stack on the way down');
  const own = [JUMP, { t: 1.1, a: 'sq', x: 1 }, { t: 1.19, a: 'sq', x: 1, y: -1 }];
  for (let k = 0; k < 6; k++) {
    const r = run([{ ...DOWN, x: 1, y: 0 }], [...own, ...Array.from({ length: k }, (_, i) => ({ afterClip: 0.35 + i * 0.12, a: 'sq', x: -1 }))]);
    console.log(`  ${k} taps back: ${r.land.what}${r.loan ? ', loan ' + r.loan.what : ''}`);
  }

  console.log('\n4. Catching the loan, clipped going up');
  for (const d of [0.1, 0.2, 0.3, 0.4, 0.5]) {
    const r = run([{ ...UP, x: 1, y: 0 }], [JUMP, { afterClip: d, a: 'ci' }]);
    console.log(`  circle ${d.toFixed(1)} s after: ${r.land.what}, ${r.land.pts} points, loan ${r.loan.what}, ${r.words}`);
  }

  console.log('\n5. Whole laps with made-up players (170 m: low at 30, long at 70, kicker at 100, wall at 150)');
  const LEN = 170, LAPS = 400;
  const LAY = [{ z: 30, ...STACK.low, x: 1, y: 0 }, { z: 70, ...STACK.long, x: -1, y: 0 }, { z: 150, ...STACK.wall, x: 0, y: -1 }], BEFORE = [8, 6.2, 6];
  R.COURSES.street = { name: 'Street', len: LEN, r: [[100, 6, 1.7, 12]] };
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const bell = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
  for (const [who, off, react] of [['never cancels, perfect timing', 0, 0], ['cancels 0.35 s after a clip, perfect timing', 0, 0.35], ['cancels at 0.35 s, jumps off by about 0.2 s', 0.2, 0.35], ['cancels at 0.55 s, jumps off by about 0.2 s', 0.2, 0.55]]) {
    R.setTuning({});
    R.setCourse('street');
    const w = world([]), s = w.s, sum = {}, jumpAt = [];
    for (let k = 0; k < LAPS; k++) LAY.forEach((b, i) => { w.stacks.push({ ...b, z: b.z + k * LEN }); jumpAt.push(b.z + k * LEN - BEFORE[i] + bell() * off * V); });
    let n = 0, streak = 0, best = 0, t = 0, taps = [];
    const count = k => sum[k] = (sum[k] || 0) + 1;
    while (n < w.stacks.length && t < LAPS * 20) {
      const b = w.stacks[n], input = { x: 0, y: 0 };
      if (s.phase === 'ride' && s.z >= jumpAt[n] && s.z < b.z) input.jump = 1;
      if (taps.length && taps[0].t <= t) { const q = taps.shift(); if (s.loan) { input.sq = 1; input.x = q.x; input.y = q.y; } }
      const k = w.log.length;
      tick(w, input);
      t += DT;
      for (const l of w.log.slice(k)) {
        if (l.what === 'clip' && react) { const d = Math.max(0.18, react + bell() * 0.08), { x, y } = s.loan; taps = Array.from({ length: 7 }, (_, i) => ({ t: t + d + i * 0.13, x: -x, y: -y })); }
        if (l.loan || l.what === 'crash' || l.what === 'slam') { taps = []; count(l.what); if (l.what !== 'cancelled' && l.what !== 'paid') streak = 0; }
      }
      if (s.z > b.z + b.len) { if (!b.gone) { count('cleared'); best = Math.max(best, ++streak); } n++; }
    }
    console.log(`  ${who}: longest streak ${best} of ${w.stacks.length} stacks`, JSON.stringify(sum));
  }
}
