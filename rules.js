/* Spin Debt · the rules
 *
 * Every trick rule lives in this file. Nothing here draws, plays a sound or reads a button.
 * The page loads it with a plain <script> tag. Node loads it with require(), for the tests.
 *
 * Units: metres, seconds, degrees. z = distance rolled down the street, y = height.
 * One step is 1/120 s. The same inputs always give the same result.
 */

/* ---------- tuning ----------
 * [key, label, default, min, max, slider step, unit, "raise it" text]
 * The Tuning panel is built from this list: add a row and the slider exists.
 * Rules read T[key] at the moment of use, so a slider works mid-air.
 */
const KEYS = [
  ['spin.board_turn', 'Board: one roll', 0.42, 0.2, 0.8, 0.01, 's', 'slower flips, less room for a second kick'],
  ['spin.board_half', 'Board: one half turn', 0.26, 0.12, 0.6, 0.01, 's', 'slower shuvits'],
  ['spin.body_half', 'You: one half turn', 0.40, 0.2, 0.8, 0.01, 's', 'a catch costs more air'],
  ['spin.body_flip', 'You: one flip', 1.1, 0.5, 1.6, 0.01, 's', 'a double kick caught early needs a bigger ramp'],
  ['spin.wind', 'Kick wind-up', 0.12, 0, 0.3, 0.01, 's', 'the board starts slower, so a fast catch leaves more turn for you'],
  ['catch.auto_set', 'Let go for you', 0.20, 0, 0.5, 0.01, 's', 'the hand lets go earlier before landing; 0 is off, and landing with the board in hand slams'],
  ['stomp.window', 'Stomp window', 90, 15, 120, 1, '°', 'stomps are easier to hit'],
  ['land.sketchy', 'Sketchy landing', 55, 20, 90, 1, '°', 'a board further off flat still rolls away'],
  ['jump.height', 'Jump height', 3.1, 1, 6, 0.1, 'm', 'more air on flat ground'],
  ['jump.gravity', 'Gravity', 14.2, 8, 26, 0.1, 'm/s²', 'shorter air, faster back to the ground'],
];
const DEF = {};
KEYS.forEach(k => DEF[k[0]] = k[2]);
let T = { ...DEF };

/* ---------- the street ----------
 * Each course repeats every len metres. A ramp is [start, length, lip height, launch speed].
 */
const COURSES = {
  mix: { name: 'Mix', len: 210, r: [[60, 6, 1.7, 12], [140, 8, 3, 16.5]] },
  flat: { name: 'Flat', len: 100, r: [] },
  kick: { name: 'Kicker', len: 80, r: [[45, 6, 1.7, 12]] },
  big: { name: 'Big ramp', len: 100, r: [[50, 8, 3, 16.5]] },
};
let course = 'mix';
const SPEED = 13; // rolling speed, m/s

function ramps(z) {
  const c = COURSES[course], k = Math.floor(z / c.len) * c.len;
  for (const r of c.r) {
    const u = (z - k - r[0]) / r[1];
    if (u >= 0 && u <= 1) return { u, H: r[2], L: r[1], lip: r[3], end: k + r[0] + r[1] };
  }
  return null;
}
function ground(z) { const r = ramps(z); return r ? r.H * r.u * r.u : 0; }
function slope(z) { const r = ramps(z); return r ? 2 * r.H * r.u / r.L : 0; }

/* ---------- small helpers ---------- */
const near = (a, m) => Math.round(a / m) * m;                  // nearest multiple of m
const norm = a => ((a + 180) % 360 + 360) % 360 - 180;         // any angle as -180..180
const sg = Math.sign, ab = Math.abs;

/* ---------- names ----------
 * A flip is a sum: "rolls,half turns". + roll = kickflip way, + half turn = right.
 */
const FLIPS = {
  '0,0': '',
  '1,0': 'Kickflip', '2,0': 'Double Kickflip', '3,0': 'Triple Kickflip',
  '-1,0': 'Heelflip', '-2,0': 'Double Heelflip', '-3,0': 'Triple Heelflip',
  '0,1': 'Pop Shuvit', '0,-1': 'FS Shuvit', '0,2': '360 Shuvit', '0,-2': 'FS 360 Shuvit',
  '1,1': 'Varial Kickflip', '1,2': '360 Flip', '1,-1': 'Hardflip', '1,-2': '360 Hardflip',
  '-1,-1': 'Varial Heelflip', '-1,-2': 'Laser Flip', '-1,1': 'Inward Heelflip', '-1,2': '360 Inward Heelflip',
  '2,1': 'Nightmare Flip',
};
function flipName(r, y) {
  const known = FLIPS[r + ',' + y];
  if (known !== undefined) return known;
  const times = ab(r) > 1 ? ['', '', 'Double ', 'Triple '][Math.min(3, ab(r))] : '';
  const turn = ab(y) > 1 ? ab(y) * 180 + ' ' : ab(y) ? 'Varial ' : '';
  return turn + (r ? times + (r > 0 ? 'Kickflip' : 'Heelflip') : 'Shuvit');
}
// [grip up | on edge | belly up][straight | across | backwards]
const GRABS = [
  ['Indy', 'Steering Wheel', 'Tail Grab'],
  ['Briefcase', 'Shield', 'Boombox'],
  ['Pizza Box', 'Umbrella', 'Backpack'],
];

/* ---------- the state ---------- */
function newRun() {
  return {
    phase: 'ride',                        // ride | air | slam
    z: 8, y: 0, vy: 0,
    airT: 0, air0: 1, eta: 0,             // time in this air, its length at take-off, time left
    roll: 0, W: 0,                        // the board: roll, and turn as seen from the street
    B: 0, F: 0,                           // the skater: turn and flip
    rs: 1,                                // which way a roll draws, so it goes to the heels in both stances
    rollLeft: 0, yawLeft: 0, flipLeft: 0, // THE DEBT, in degrees still owed. The sign is the direction
    payer: 'board',                       // who is paying it: board | body
    hand: false, grab: null,              // is the board in the hand, and as which [row, column] of GRABS
    open: false, segR: 0, segY: 0, segA: 0, // the flip in progress: net roll, net turn, total turned
    wind: 1, lock: 0,                     // time since the kick, and the short wait before the next one
    bodyDeg: 0,                           // how far the skater has turned in this payment
    pts: 0, mult: 1, line: [], had: {},   // this air: points, multiplier, words, catches already had
    total: 0, best: 0, slamT: 0,
  };
}

/* ---------- the two numbers on the bar, both in seconds ---------- */
// air left: rolls the fall forward until it meets the street
function etaOf(s) {
  let y = s.y, v = s.vy, z = s.z, t = 0;
  const h = 1 / 60;
  while (t < 5) {
    v -= T['jump.gravity'] * h;
    y += v * h;
    z += SPEED * h;
    t += h;
    if (y <= ground(z) && v < slope(z) * SPEED) break;
  }
  return t;
}
// spin left: how long the current payer needs to pay what is owed
function owed(s) {
  let b = 0;
  if (s.payer === 'board') {
    const t = Math.max(ab(s.rollLeft) / 360 * T['spin.board_turn'], ab(s.yawLeft) / 180 * T['spin.board_half']);
    b = t / (1 + 0.125 * Math.max(0, t / T['spin.board_turn'] - 1));
  } else {
    b = ab(s.yawLeft) / 180 * T['spin.body_half'];
  }
  return Math.max(b, ab(s.flipLeft) / 360 * T['spin.body_flip']);
}
const spinning = s => s.payer === 'board' && !s.hand && (s.rollLeft !== 0 || s.yawLeft !== 0);

/* ---------- the words of a line ----------
 * ev collects what happened this step, for sound and drawing: {e: 'kick' | 'catch' | 'throw' | ...}
 */
function add(s, ev, type, name, x = {}) {
  s.line.push({ type, name, ...x });
  ev.push({ e: 'line' });
}
function openFlip(s) {
  s.open = true;
  s.wind = 0;
  s.segR = s.segY = s.segA = 0;
}
function closeFlip(s, ev, how) {
  if (!s.open) return;
  s.open = false;
  const R = ab(s.segR), Y = ab(s.segY);
  let r = how === 'catch' ? (R < 90 ? 0 : Math.max(1, Math.round(R / 360))) : Math.round(R / 360);
  r *= sg(s.segR);
  const y = sg(s.segY) * Math.round(Y / 180);
  const n = flipName(r || 0, y || 0);
  if (n) add(s, ev, 'board', n, { r: r || 0, y: y || 0 });
  else if (how !== 'catch' && s.segA > 45) add(s, ev, 'board', 'Unwind', { unwind: 1 });
}
function closeBody(s, ev) {
  const n = Math.round(s.bodyDeg / 90) * 90;
  if (n >= 90) add(s, ev, 'you', 'You ' + n, { deg: n });
  s.bodyDeg = 0;
}

/* ---------- square: borrow spin, cancel it, or stomp ----------
 * x: right +1, left -1. y: up +1 (heelflip way), down -1 (kickflip way).
 * CANCELLING IS THE += BELOW: an opposite tap subtracts from what is owed, at any point in the spin,
 * and the board turns back from wherever it is. There is no animation to wait for.
 */
function kick(s, x, y, ev) {
  if (s.phase !== 'air' || s.hand || s.lock > 0) return;
  let r = -y;
  const spin = spinning(s);
  if (!x && !y) {
    if (spin) {
      // stick centred while it spins: first half of a turn adds a roll, second half is a stomp
      const p = s.rollLeft ? (ab(s.segR) / 360) % 1 : (ab(s.segY) / 180) % 1;
      if (p >= 0.5) {
        const w = T['stomp.window'];
        if (ab(near(s.roll, 360) - s.roll) <= w && ab(near(s.W, 180) - s.W) <= w) {
          s.rollLeft = s.yawLeft = 0;
          closeFlip(s, ev, 'stomp');
          s.mult++;
          add(s, ev, 'hand', 'Stomp', { stomp: 1 });
          ev.push({ e: 'stomp' });
        } else {
          s.lock = 0.16;
          ev.push({ e: 'miss' });
        }
        return;
      }
    }
    r = 1;
  }
  if (!spin) {
    closeBody(s, ev);
    s.payer = 'board';
    openFlip(s);
    s.rollLeft = near(s.roll, 360) - s.roll;
    s.rs = Math.cos((s.W - s.B) * Math.PI / 180) >= 0 ? 1 : -1;
  }
  s.rollLeft += 360 * r;
  s.yawLeft += 180 * x;
  s.lock = 0.06;
  ev.push({ e: 'kick', x, y });
}

/* ---------- circle down: catch ----------
 * The hand closes on the board where it is. The turn it still owed becomes yours.
 */
function grab(s, ev) {
  if (s.phase !== 'air' || s.hand) return;
  const debt = spinning(s), a = ab(norm(s.roll)), b = ab(norm(s.W - s.B));
  const i = a < 60 ? 0 : a <= 120 ? 1 : 2, j = b < 60 ? 0 : b <= 120 ? 1 : 2;
  if (debt) {
    closeFlip(s, ev, 'catch');
    if (ab(s.rollLeft) > 420) s.flipLeft += sg(s.rollLeft) * 360; // more than a roll left: over you go
    s.rollLeft = 0;                                               // the hand takes the rest of a roll
    s.payer = 'body';
  }
  const g = GRABS[i][j], fresh = debt && !s.had[g];
  if (fresh) { s.had[g] = 1; s.mult++; }                          // each catch counts once per air
  s.hand = true;
  s.grab = [i, j];
  add(s, ev, 'hand', g, { grab: 1, debt, fresh });
  ev.push({ e: 'catch', debt, fresh });
}

/* ---------- circle up: set it down, or throw it ---------- */
function letGo(s, x, y, ev, auto) {
  if (!s.hand) return;
  s.hand = false;
  if ((x || y) && !auto) {
    const r = -y;
    closeBody(s, ev);
    s.payer = 'board';
    openFlip(s);
    s.rs = 1;
    s.rollLeft = r > 0 ? Math.ceil((s.roll + 60) / 360) * 360 - s.roll
      : r < 0 ? Math.floor((s.roll - 60) / 360) * 360 - s.roll
      : near(s.roll, 360) - s.roll;
    s.yawLeft += 180 * x;
    add(s, ev, 'hand', 'Throw', { throw: 1 });
    ev.push({ e: 'throw' });
  } else {
    if (auto) s.mult = Math.max(1, s.mult - 1);
    ev.push({ e: 'set', auto });
  }
}

/* ---------- leaving and meeting the ground ---------- */
function takeoff(s, vy, ev) {
  s.phase = 'air';
  s.vy = vy;
  s.airT = 0;
  s.pts = 0;
  s.mult = 1;
  s.line = [];
  s.had = {};
  s.lock = 0;
  s.bodyDeg = 0;
  s.eta = s.air0 = etaOf(s);
  ev.push({ e: 'pop', ramp: vy > 11 });
}
function land(s, ev) {
  // how far the board and the skater are from a landable angle
  const rE = ab(near(s.roll, 360) - s.roll), yE = ab(near(s.W, 180) - s.W), fE = ab(near(s.F, 360) - s.F);
  const k = T['land.sketchy'];
  closeFlip(s, ev, 'land');
  closeBody(s, ev);
  const slam = s.hand || rE > k || yE > k || fE > k;
  const clean = !slam && rE <= 22 && yE <= 22 && fE <= 30;
  const worth = Math.round(s.pts * s.mult), got = slam ? 0 : clean ? worth : Math.round(worth / 2);
  s.total += got;
  s.best = Math.max(s.best, got);
  const why = s.hand ? 'Board in hand' : fE > k ? 'Mid flip' : rE > k ? 'Board not flat' : 'Board sideways';
  ev.push({ e: 'land', slam, clean, got, why, line: s.line, mult: s.mult, impact: -s.vy });
  s.vy = 0;
  if (slam) {
    s.phase = 'slam';
    s.slamT = 0;
    s.hand = false;
  } else {
    s.phase = 'ride';
    s.roll = 0;
    s.F = 0;
    s.W = near(s.W, 180) % 360;
  }
  s.rollLeft = s.yawLeft = s.flipLeft = 0;
  s.payer = 'board';
  s.open = false;
  s.y = ground(s.z);
}

/* ---------- one step ----------
 * i = this step's input: { x, y, sq, ci, ciUp, jump }. x and y are the stick, -1, 0 or 1.
 */
function step(s, i, dt, ev) {
  s.lock = Math.max(0, s.lock - dt);

  if (s.phase === 'slam') {
    s.slamT += dt;
    s.z += SPEED * Math.max(0, 1 - s.slamT * 1.3) * dt;
    s.y = ground(s.z);
    if (s.slamT > 1.15) {
      const keep = { z: s.z, total: s.total, best: s.best };
      Object.assign(s, newRun(), keep);
      ev.push({ e: 'back' });
    }
    return;
  }

  const ramp = s.phase === 'ride' ? ramps(s.z) : null;
  s.z += SPEED * dt;
  if (s.phase === 'ride') {
    s.y = ground(s.z);
    if (ramp && s.z > ramp.end) {
      s.y = ramp.H;
      takeoff(s, ramp.lip, ev);
    } else if (i.jump) {
      takeoff(s, ramp ? ramp.lip : Math.sqrt(2 * T['jump.gravity'] * T['jump.height']), ev);
    }
    if (s.phase === 'ride') {
      s.B += (near(s.B - s.W, 180) + s.W - s.B) * (1 - Math.exp(-dt * 18));
      return;
    }
  }

  // in the air
  s.airT += dt;
  s.vy -= T['jump.gravity'] * dt;
  s.y += s.vy * dt;
  s.eta = etaOf(s);
  if (i.sq) kick(s, i.x, i.y, ev);
  if (i.ci) grab(s, ev);
  if (i.ciUp) letGo(s, i.x, i.y, ev);
  if (s.hand && T['catch.auto_set'] > 0 && s.eta <= T['catch.auto_set']) letGo(s, 0, 0, ev, true);

  if (spinning(s)) {
    // the board pays: roll and turn finish together, and owing more makes it spin faster
    const bt = T['spin.board_turn'];
    const t = Math.max(ab(s.rollLeft) / 360 * bt, ab(s.yawLeft) / 180 * T['spin.board_half']);
    const w = T['spin.wind'] > 0 ? Math.min(1, 0.15 + (s.wind += dt) / T['spin.wind']) : 1;
    const f = Math.min(1, dt * w * (1 + 0.25 * Math.max(0, t / bt - 1)) / t);
    const dr = s.rollLeft * f, dy = s.yawLeft * f;
    s.roll += dr;
    s.W += dy;
    s.segR += dr;
    s.segY += dy;
    s.segA += ab(dr) + ab(dy);
    s.pts += ab(dr) / 360 * 150 + ab(dy) / 180 * 100;
    if (f >= 1) {
      s.rollLeft = s.yawLeft = 0;
      closeFlip(s, ev, 'home');
      ev.push({ e: 'home' });
    } else {
      s.rollLeft -= dr;
      s.yawLeft -= dy;
    }
  } else if (s.payer === 'body' && s.yawLeft) {
    // you pay: slower, and a half turn is worth three times as much
    const d = sg(s.yawLeft) * Math.min(ab(s.yawLeft), 180 / T['spin.body_half'] * dt);
    s.yawLeft -= d;
    if (ab(s.yawLeft) < 1e-6) s.yawLeft = 0;
    s.W += d;
    s.B += d;
    s.bodyDeg += ab(d);
    s.pts += ab(d) / 180 * 300;
    if (!s.yawLeft) closeBody(s, ev);
  }
  if (s.flipLeft) {
    const d = sg(s.flipLeft) * Math.min(ab(s.flipLeft), 360 / T['spin.body_flip'] * dt);
    s.flipLeft -= d;
    s.F += d;
    s.pts += ab(d) / 360 * 800;
    if (ab(s.flipLeft) < 1e-6) {
      s.flipLeft = 0;
      add(s, ev, 'you', s.F > 0 ? 'Back flip' : 'Front flip', { over: 1 });
      s.F = 0;
    }
  }
  if (s.hand) {
    s.pts += 100 * dt;
  } else if (!spinning(s)) {
    // board under the feet: it settles flat and the feet find it
    const e = near(s.roll, 360) - s.roll;
    s.roll += sg(e) * Math.min(ab(e), 1000 * dt);
    if (!s.yawLeft) {
      const w = near(s.W, 180) - s.W;
      s.W += sg(w) * Math.min(ab(w), 800 * dt);
    }
    s.B += (near(s.B - s.W, 180) + s.W - s.B) * (1 - Math.exp(-dt * 16));
  }
  if (s.y <= ground(s.z) && s.vy < slope(s.z) * SPEED) land(s, ev);
}

/* ---------- for tests.js and for Node; the game does not use this ---------- */
const RULES = {
  KEYS, DEF, COURSES, SPEED, GRABS, newRun, step, takeoff, land, owed, etaOf, spinning, flipName, ground, near,
  openFlip, closeBody,
  setTuning(v) { T = { ...DEF, ...v }; },
  setCourse(c) { course = c; },
};
if (typeof module !== 'undefined') module.exports = RULES;
