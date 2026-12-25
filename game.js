/* Spin Debt · the game around the rules, in this order:
 * the rider's pose and the street, the frame, input (keys, pad, touch), sound and rumble, lessons,
 * words on screen, the demo rider, the loop, the panels.
 *
 * How a trick feels beyond its rule is on(e), under "words on screen": freeze, shake, squash, sound, rumble.
 * The whole file is one block, so its names stay out of the other files.
 */
{
  /* ---------- the rider and the scene ---------- */
  const $ = i => document.getElementById(i),
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let S = newRun(),
    evs = [],
    demo = true,
    slow = false,
    sound = true,
    freeze = 0,
    shake = 0,
    coins = [],
    kickT = 9,
    kickD = [0, 0],
    squash = 0,
    sqV = 0;
  const J = {
    hip: [-0.1, -0.12, 0],
    chest: [0.04, 0.34, 0],
    head: [0.1, 0.76, -0.03],
    hL: [0.25, 0.15, -0.6],
    hR: [0.1, 0.15, 0.6],
    fL: [0, -0.88, -0.3],
    fR: [0, -0.88, 0.3],
  };
  let deckY = -0.95,
    shown = { p: [0, 0, 0], q: [0, 0, 0, 1] },
    from = null,
    blend = 1,
    wasHand = false,
    camP = null,
    camL = null,
    loose = null;
  /* each catch: board place and turn in the rider's own space, hands, legs. +x is the way the rider faces, -z the front hand */
  const P = (p, y, x, r, hL, hR, legs, ch) => ({ p, q: qm(qm(qa(Y, y), qa(X, x)), qa(Z, r)), hL, hR, legs, ch });
  const POSE = [
    [
      P([0.03, -0.62, 0], 0, 0, -8, [0.1, 0.75, -0.75], [0.22, -0.52, 0.1], 'on', [0.16, 0.1, 0.02]),
      P([0.62, 0.2, 0], 0, 0, 90, [0.55, 0.2, -0.36], [0.55, 0.2, 0.36], 'run', [0.05, 0.36, 0]),
      P([0.05, -0.6, -0.12], 0, 26, 0, [0.2, 0.8, -0.7], [0.05, -0.72, 0.42], 'on', [0.05, 0.12, 0.14]),
    ],
    [
      P([0.12, -0.34, 0.52], 90, 0, 90, [0.1, 0.6, -0.7], [0.12, -0.16, 0.52], 'run', [0.04, 0.34, 0.04]),
      P([0.5, 0.12, -0.34], 20, 90, 0, [0.4, 0.12, -0.3], [-0.1, 0.5, 0.7], 'split', [0.02, 0.34, 0.05]),
      P([0.08, 0.72, 0.42], 90, 0, 82, [0.3, 0.2, -0.75], [0.16, 0.78, 0.36], 'run', [0.02, 0.36, -0.03]),
    ],
    [
      P([0.12, 1.3, 0.42], 90, 0, 180, [0.2, 0.1, -0.75], [0.12, 1.12, 0.4], 'run', [0.02, 0.38, 0.02]),
      P([0.02, 1.36, 0], 0, 0, 180, [0.02, 1.18, -0.3], [0.02, 1.18, 0.3], 'split', [0.02, 0.38, 0]),
      P([-0.36, 0.24, 0], 0, 90, -90, [-0.2, 0.7, -0.2], [-0.3, -0.1, 0.2], 'tuck', [0.1, 0.34, 0]),
    ],
  ];
  const LEGS = {
    run: t => [
      [0.12 + 0.16 * Math.sin(t * 13), -0.66 + 0.1 * Math.cos(t * 13), -0.3],
      [0.02 - 0.16 * Math.sin(t * 13), -0.66 - 0.1 * Math.cos(t * 13), 0.3],
    ],
    split: () => [
      [0.02, -0.52, -0.62],
      [0.02, -0.62, 0.6],
    ],
    tuck: () => [
      [0.24, -0.46, -0.18],
      [0.24, -0.46, 0.2],
    ],
  };
  function ik(a, b, l1, l2, pole) {
    const d = vs(b, a);
    let L = len(d);
    const mx = (l1 + l2) * 0.995;
    if (L > mx) {
      b = va(a, vk(d, mx / L));
      L = mx;
    }
    const u = nm(d),
      x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
      w = nm(vs(pole, vk(u, dot(pole, u))));
    return [va(va(a, vk(u, x)), vk(w, h)), b];
  }
  function limb(k, a, b, w = [1, 0, 0]) {
    const y = vs(b, a),
      l = len(y),
      u = vk(y, 1 / (l || 1));
    let x = nm(vs(w, vk(u, dot(w, u))));
    put(k, M4(x, y, cr(x, u), a), [1, 1, 1], { body: 1 });
  }
  function rider(dt, s, t) {
    const air = s.phase === 'air',
      sl = s.phase === 'slam',
      pv = s.hand ? POSE[s.grab[0]][s.grab[1]] : null,
      sp = spinning(s),
      k = 1 - Math.exp(-dt * (s.hand ? 26 : 20));
    sqV += (-squash * 260 - sqV * 22) * dt;
    squash += sqV * dt;
    const c = Math.max(-0.1, Math.min(0.42, squash));
    const dk = air ? (sp ? -1.02 : s.hand ? -0.62 : -0.8) : -0.95 + c * 0.9;
    deckY = mix(deckY, dk, 1 - Math.exp(-dt * 18));
    let G;
    if (pv) {
      G = {
        hip: va(pv.ch, [-0.14, -0.46, 0]),
        chest: pv.ch,
        head: va(pv.ch, [0.08, 0.42, -0.02]),
        hL: pv.hL,
        hR: pv.hR,
      };
      if (pv.legs === 'on') {
        G.fL = [0.02, -0.53, -0.3];
        G.fR = [0.02, -0.53, 0.3];
        G.hip = [-0.18, -0.16, 0];
        G.head = va(pv.ch, [0.14, 0.38, -0.04]);
      } else [G.fL, G.fR] = LEGS[pv.legs](t);
    } else if (air) {
      const w = Math.sin(t * 9) * 0.05,
        kk = Math.max(0, 1 - kickT / 0.22);
      G = {
        hip: [-0.13, -0.1, 0],
        chest: [0.05, 0.3, 0],
        head: [0.13, 0.7, -0.04],
        hL: [0.12, 0.5 + w, -0.78],
        hR: [0.02, 0.46 - w, 0.78],
        fL: sp ? [0.16, -0.52, -0.36] : [0.01, deckY + 0.09, -0.29],
        fR: sp ? [0.02, -0.56, 0.36] : [0.01, deckY + 0.09, 0.29],
      };
      if (kk && sp) {
        G.fL = va(G.fL, [0.1 - kickD[1] * 0.24 * kk, -0.18 * kk, -0.05]);
        G.fR = va(G.fR, [kickD[0] * -0.3 * kk, -0.2 * kk, 0.08]);
      }
    } else
      G = {
        hip: [-0.13, -0.13 - c * 0.2, 0],
        chest: [0.06 + c * 0.3, 0.33 - c * 0.75, -0.01],
        head: [0.13 + c * 0.4, 0.74 - c * 0.95, -0.05],
        hL: [0.28, 0.1 - c * 0.5, -0.58 - c * 0.3],
        hR: [0.08, 0.12 - c * 0.3, 0.6 + c * 0.3],
        fL: [0.01, -0.86, -0.3],
        fR: [0.01, -0.86, 0.3],
      };
    if (sl) {
      const f = Math.sin(t * 24) * 0.2 * Math.max(0, 1 - s.slamT);
      G = {
        hip: [0, 0, 0],
        chest: [0.1, 0.42, 0],
        head: [0.18, 0.82, 0],
        hL: [0.3, 0.75 + f, -0.6],
        hR: [0.2, 0.8 - f, 0.55],
        fL: [0.1, -0.72 - f, -0.4],
        fR: [-0.1, -0.75 + f, 0.42],
      };
    }
    for (const j in J)
      J[j] = vm(J[j], G[j], sl ? Math.min(1, k * 0.7) : j[0] === 'f' && !air ? Math.min(1, k * 1.8) : k);
    /* body frame */
    const slp = s.phase === 'ride' ? -Math.atan(slope(s.z)) : 0;
    let com = [0, s.y + 0.95 + 0.105, -s.z];
    const yaw = qa(Y, -s.B);
    let R = qm(yaw, qa(Z, s.F));
    if (s.phase === 'ride') R = qm(qa(X, -slp / RAD), yaw);
    if (sl) {
      const q = Math.min(1, s.slamT / 0.28);
      com[1] =
        ground(s.z) +
        mix(1, 0.3, q) +
        Math.max(0, Math.sin(Math.min(1, s.slamT / 0.75) * Math.PI * 2) * 0.35 * (1 - s.slamT / 0.75));
      R = qm(yaw, qa(X, -88 * q - (s.slamT < 0.75 ? Math.sin(s.slamT * 9) * 14 : 0)));
    }
    const w = p => va(com, qr(R, p));
    /* board */
    let bp, bq;
    if (sl) {
      if (!loose)
        loose = {
          p: shown.p.slice(),
          q: shown.q.slice(),
          v: [2.4 + Math.random(), 5.5, -SPEED * 0.8],
          w: qa(nm([0.4, 1, 0.7]), 700),
        };
      loose.v[1] -= 16 * dt;
      loose.p = va(loose.p, vk(loose.v, dt));
      const gy = ground(-loose.p[2]) + 0.12;
      if (loose.p[1] < gy) {
        loose.p[1] = gy;
        loose.v[1] *= -0.45;
        loose.v[0] *= 0.7;
        loose.v[2] *= 0.8;
      }
      loose.q = n4(qm(qa(nm([0.4, 1, 0.7]), (ab(loose.v[1]) + 1) * 90 * dt), loose.q));
      bp = loose.p;
      bq = loose.q;
    } else {
      loose = null;
      if (pv) {
        bp = w(pv.p);
        bq = qm(R, pv.q);
      } else {
        bp = w([0, deckY - -0.95 - 0.95, 0]);
        bq = qm(qm(R, qa(Y, s.B)), qm(qa(Y, -s.W), qa(Z, s.roll * s.rs)));
        if (s.phase === 'ride') bq = qm(qa(X, -slp / RAD), qa(Y, -s.W));
      }
      if (s.hand !== wasHand) {
        from = { p: vs(shown.p, com), q: shown.q };
        blend = 0;
        wasHand = s.hand;
      }
      if (blend < 1) {
        blend = Math.min(1, blend + dt / 0.11);
        const e = blend * blend * (3 - 2 * blend);
        bp = vm(va(com, from.p), bp, e);
        bq = slerp(from.q, bq, e);
      }
    }
    shown = { p: bp, q: bq };
    const bm = (p, q = [0, 0, 0, 1], z) => TRS(va(bp, qr(bq, p)), qm(bq, q), z);
    put('deck', bm([0, 0, 0]), [1, 1, 1], { body: 1 });
    for (const e of [-0.33, 0.33]) {
      put('truck', bm([0, -0.03, e]), [1, 1, 1], { body: 1 });
      for (const g of [-1, 1])
        put('wheel', bm([g * 0.1, -0.055, e], qa(Z, -90 * g), [1, 0.07, 1]), [1, 1, 1], { body: 1 });
    }
    /* body */
    const W = {};
    for (const j in J) W[j] = w(J[j]);
    const D = v => qr(R, v);
    const up = nm(vs(W.chest, W.hip)),
      side = D(Z),
      fr = nm(cr(up, side));
    const TM = (o, f = fr, u = up, z = side) => M4(f, u, z, o);
    put('torso', TM(vm(W.hip, W.chest, 0.62)), [1, 1, 1], { body: 1 });
    put('hip', TM(va(W.hip, vk(up, -0.02))), [1, 1, 1], { body: 1 });
    const hu = nm(vs(W.head, W.chest)),
      hd = nm(D(s.hand ? [0.92, 0.0, -0.4] : [0.5, 0, -0.87])),
      hz = nm(cr(hd, hu)),
      hf = cr(hu, hz),
      H = p => va(W.head, va(va(vk(hf, p[0]), vk(hu, p[1])), vk(hz, p[2]))),
      HM = p => M4(hf, hu, hz, H(p));
    put('hood', HM([-0.035, 0.02, 0]), [1, 1, 1], { body: 1 });
    put('face', HM([0.1, 0.0, 0]), [1, 1, 1], { body: 1 });
    for (const e of [-1, 1]) {
      put('eye', HM([0.2, 0.035, e * 0.062]), [1, 1, 1], { body: 1, thin: 1 });
      put('pupil', HM([0.212, 0.03, e * 0.058 + (sl ? 0.0 : -0.008)]), [1, 1, 1], { body: 1, no: 1 });
      put('cup', HM([-0.03, 0.02, e * 0.21]), [1, 1, 1], { body: 1 });
    }
    put('mouth', HM([0.2, -0.065, 0]), [1, 1, 1], { body: 1, no: 1 });
    put('band', HM([-0.03, 0.225, 0]), [1, 1, 1], { body: 1 });
    const shL = va(W.chest, D([0.0, 0.1, -0.24])),
      shR = va(W.chest, D([0.0, 0.1, 0.24]));
    for (const [a, h, p] of [
      [shL, W.hL, D([-0.4, -0.6, -0.5])],
      [shR, W.hR, D([-0.4, -0.6, 0.5])],
    ]) {
      const [e, b] = ik(a, h, 0.36, 0.36, p);
      limb('arm', a, e);
      limb('fore', e, b);
      put('knob', TRS(a, R), [1, 1, 1], { body: 1, no: 1 });
      put('knob', TRS(e, R, [0.82, 0.82, 0.82]), [1, 1, 1], { body: 1, no: 1 });
      put('hand', TRS(b, R), [1, 1, 1], { body: 1 });
    }
    for (const [z, f, p] of [
      [-0.12, W.fL, D([1, 0.25, -0.35])],
      [0.12, W.fR, D([1, 0.25, 0.35])],
    ]) {
      const a = va(W.hip, va(vk(side, z), vk(up, -0.05))),
        an = va(f, D([-0.05, 0.1, 0])),
        [n, b] = ik(a, an, 0.46, 0.46, p);
      limb('thigh', a, n, side);
      limb('shin', n, b, side);
      put('knee', TRS(n, R), [1, 1, 1], { body: 1, no: 1 });
      put(
        'pocket',
        TM(
          va(vm(a, n, 0.6), vk(side, sg(z) * 0.12)),
          nm(vs(n, a)).map((v, i) => D([1, 0, 0])[i]),
          nm(vs(a, n)),
        ),
        [1, 1, 1],
        { body: 1, thin: 1 },
      );
      put('shoe', TRS(va(b, D([0.09, -0.055, 0])), qm(R, qa(Y, z < 0 ? 18 : -6))), [1, 1, 1], { body: 1 });
    }
    return { com, bp, bq };
  }
  function scene(z) {
    const k0 = Math.floor((z - 14) / 14),
      c = COURSES[course];
    const h = n => {
      const v = Math.sin(n * 127.1) * 43758.5;
      return v - Math.floor(v);
    };
    const cols = [hex('#2a62c9'), hex('#16a9c4'), hex('#3f7fe0'), hex('#ff5fae'), hex('#1f4fae'), hex('#ffd96a')];
    for (let i = k0; i < k0 + 11; i++)
      for (const s of [-1, 1]) {
        const a = h(i * 2 + s + 5),
          b = h(i * 3.7 + s),
          H = 8 + a * 17,
          x = s * (17 + b * 5);
        put('box', M4([10, 0, 0], [0, H, 0], [0, 0, 12.4], [x, H / 2, -(i * 14)]), cols[Math.floor(b * 5.99)], {
          mode: 3,
        });
        if (a > 0.62)
          put('box', M4([0.3, 0, 0], [0, 3.6, 0], [0, 0, 6.5], [x - s * 5.4, 5.6, -(i * 14)]), b > 0.5 ? C.sun : C.mag);
      }
    for (let i = Math.floor(z / 16) - 1; i < z / 16 + 8; i++)
      for (const s of [-1, 1]) {
        const zz = -(i * 16 + (s > 0 ? 8 : 0));
        put('box', M4([0.16, 0, 0], [0, 4.6, 0], [0, 0, 0.16], [s * 8.2, 2.3, zz]), C.foam);
        put('box', M4([1.5, 0, 0], [0, 0.16, 0], [0, 0, 0.24], [s * 7.5, 4.55, zz]), C.foam);
        put('box', M4([0.08, 0, 0], [0, 1.7, 0], [0, 0, 0.9], [s * 8.2, 3.1, zz - 0.6]), i % 2 ? C.mag : C.turq);
      }
    for (let q = Math.floor((z - 20) / c.len); q <= Math.floor((z + 140) / c.len); q++)
      for (const r of c.r) {
        const zz = q * c.len + r[0];
        if (zz + r[1] > z - 14 && zz < z + 140) put(r[1] === 6 ? 'r60' : 'r80', M4(X, Y, Z, [0, 0.01, -zz]));
      }
    for (const c of coins) put('coin', TRS(c.p, qa(nm([1, 0.3, 0.2]), c.a), [1, 0.25, 1]));
  }
  /* ---------- frame ---------- */
  let W0 = 0,
    H0 = 0,
    dpr = 1,
    hor = 0.4;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W0 = innerWidth;
    H0 = innerHeight;
    cv.width = W0 * dpr;
    cv.height = H0 * dpr;
    const b = $('bg');
    b.width = Math.min(1600, W0);
    b.height = H0 * 2;
    const g = b.getContext('2d'),
      w = b.width,
      h = b.height,
      m = h / 2;
    let sk = g.createLinearGradient(0, m - H0 * 0.85, 0, m);
    sk.addColorStop(0, '#0fb9cf');
    sk.addColorStop(0.6, '#58dfe0');
    sk.addColorStop(1, '#c9f7ea');
    g.fillStyle = sk;
    g.fillRect(0, 0, w, m + 2);
    g.fillStyle = '#ffd21f';
    g.beginPath();
    g.arc(w * 0.7, m - H0 * 0.27, Math.min(w, H0) * 0.13, 0, 7);
    g.fill();
    g.fillStyle = '#fff3b0';
    g.beginPath();
    g.arc(w * 0.69, m - H0 * 0.28, Math.min(w, H0) * 0.1, 0, 7);
    g.fill();
    const ridge = (pts, y, c1, c2, snow) => {
      g.fillStyle = c1;
      g.beginPath();
      g.moveTo(0, m + 2);
      pts.forEach(([x, k]) => g.lineTo(x * w, m - k * H0 * y));
      g.lineTo(w, m + 2);
      g.fill();
      pts.forEach(([x, k], i) => {
        if (i % 2 === 0 || !pts[i + 1]) return;
        const X0 = x * w,
          Y0 = m - k * H0 * y,
          [nx, nk] = pts[i + 1],
          N = [nx * w, m - nk * H0 * y],
          [px, pk] = pts[i - 1],
          Q = [px * w, m - pk * H0 * y];
        g.fillStyle = c2;
        g.beginPath();
        g.moveTo(X0, Y0);
        g.lineTo(...N);
        g.lineTo(N[0], m + 2);
        g.lineTo(X0 - w * 0.012, m + 2);
        g.lineTo(X0 + w * 0.012, mix(Y0, m, 0.5));
        g.fill();
        if (snow) {
          const t = 0.34;
          g.fillStyle = '#f2fffb';
          g.beginPath();
          g.moveTo(X0, Y0);
          g.lineTo(mix(X0, N[0], t), mix(Y0, N[1], t));
          g.lineTo(mix(X0, N[0], t * 0.45), mix(Y0, N[1], t * 0.95) + H0 * 0.02);
          g.lineTo(X0 + w * 0.002, mix(Y0, m, 0.16));
          g.lineTo(mix(X0, Q[0], t * 0.45), mix(Y0, Q[1], t) + H0 * 0.024);
          g.lineTo(mix(X0, Q[0], t), mix(Y0, Q[1], t));
          g.fill();
        }
      });
    };
    ridge(
      [
        [0, 0.35],
        [0.1, 0.72],
        [0.22, 0.3],
        [0.36, 1],
        [0.52, 0.34],
        [0.64, 0.68],
        [0.77, 0.36],
        [0.9, 0.86],
        [1, 0.4],
      ],
      0.36,
      '#6fc7e6',
      '#4aa9d8',
      true,
    );
    ridge(
      [
        [0, 0.5],
        [0.07, 0.8],
        [0.2, 0.4],
        [0.29, 0.7],
        [0.45, 0.35],
        [0.56, 0.6],
        [0.7, 0.3],
        [0.8, 0.75],
        [1, 0.35],
      ],
      0.17,
      '#3b83cc',
      '#2b6cb8',
      false,
    );
    g.fillStyle = '#c9f7ea';
    g.globalAlpha = 0.55;
    g.fillRect(0, m - H0 * 0.05, w, H0 * 0.05);
    g.globalAlpha = 1;
    g.fillStyle = '#1c5fb0';
    g.fillRect(0, m, w, m);
  }
  const FOG = hex('#7fd3e8');
  function render(dt, t) {
    list = [];
    const r = rider(dt, S, t);
    scene(S.z);
    for (const c of coins) {
      c.v[1] -= 15 * dt;
      c.p = va(c.p, vk(c.v, dt));
      c.a += c.w * dt;
      c.t += dt;
      const g = ground(-c.p[2]) + 0.1;
      if (c.p[1] < g) {
        c.p[1] = g;
        c.v[1] *= -0.5;
      }
    }
    coins = coins.filter(c => c.t < 1.3);
    const asp = W0 / H0,
      wide = Math.min(1, asp / 1.25),
      dist = mix(7.4, 4.5, wide),
      sw = S.phase === 'air' ? 1 : 0;
    const look0 = [0, Math.max(ground(S.z) + 1.25, r.com[1] + (S.hand ? 0.3 : 0.1)), -S.z - 0.6],
      eye0 = [
        mix(1.5, 2.5, wide),
        Math.max(ground(S.z + 0) + 1.5, look0[1] + 0.75 - Math.min(1.1, (S.y - ground(S.z)) * 0.16)),
        -S.z + dist,
      ];
    const kk = 1 - Math.exp(-dt * 9);
    if (!camP) {
      camP = eye0;
      camL = look0;
    }
    camP = [mix(camP[0], eye0[0], kk), mix(camP[1], eye0[1], kk), eye0[2]];
    camL = [0, mix(camL[1], look0[1], 1 - Math.exp(-dt * 18)), look0[2]];
    shake = Math.max(0, shake - dt * 3);
    const e = calm ? camP : va(camP, [Math.sin(t * 61) * shake * 0.09, Math.sin(t * 73) * shake * 0.09, 0]);
    const fov = mix(58, 50, wide) * RAD,
      PV = mul(persp(fov, asp, 0.1, 220), look(e, camL));
    const pitch = Math.atan2(camL[1] - e[1], Math.hypot(camL[0] - e[0], camL[2] - e[2]));
    hor = 0.5 + (Math.tan(pitch) / Math.tan(fov / 2)) * 0.5;
    $('bg').style.transform = 'translateY(' + ((hor - 1) * H0).toFixed(1) + 'px)';
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(U.P, false, PV);
    gl.uniform3fv(U.eye, e);
    gl.uniform3fv(U.fog, FOG);
    gl.uniform1f(U.o, 0);
    gl.uniform3f(U.tint, 1, 1, 1);
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(U.mode, 2);
    gl.uniformMatrix4fv(U.M, false, M4(X, Y, Z, [0, 0, -S.z]));
    drawMesh(meshes.ground);
    for (const d of list) {
      if (d.body || (!d.mode && d.k !== 'coin' && d.k[0] !== 'r' && d.k !== 'box')) continue;
      gl.uniform1f(U.mode, d.mode || 0);
      gl.uniform3fv(U.tint, d.tint);
      gl.uniformMatrix4fv(U.M, false, d.m);
      drawMesh(meshes[d.k]);
    }
    /* flat shadow on the ground under the rider */
    const gy = ground(S.z) + 0.03,
      sl = slope(S.z);
    gl.uniform1f(U.mode, 1);
    gl.uniform3f(U.flat_, 0.02, 0.1, 0.32);
    const L = [0.16, 0, -0.12];
    for (const d of list) {
      if (!d.body || d.no) continue;
      const m = new Float32Array(d.m);
      for (let c = 0; c < 4; c++) {
        const y = m[c * 4 + 1] - (c === 3 ? gy : 0);
        m[c * 4] += L[0] * y;
        m[c * 4 + 2] += L[2] * y;
        m[c * 4 + 1] = c === 3 ? gy : 0;
      }
      if (sl) for (let c = 0; c < 4; c++) m[c * 4 + 1] -= (m[c * 4 + 2] + (c === 3 ? S.z : 0)) * sl;
      gl.uniformMatrix4fv(U.M, false, m);
      drawMesh(meshes[d.k]);
    }
    /* trail */
    const lx = qr(r.bq, X);
    trail.pts.push({
      p: r.bp,
      x: lx,
      c:
        S.phase !== 'air'
          ? null
          : (S.payer === 'body' && (S.yawLeft || S.flipLeft)) || S.flipLeft
            ? C.mag
            : spinning(S)
              ? C.sun
              : null,
    });
    if (trail.pts.length > 46) trail.pts.shift();
    const td = [];
    for (let i = 1; i < trail.pts.length; i++) {
      const a = trail.pts[i - 1],
        b = trail.pts[i];
      if (!b.c) continue;
      const n = trail.pts.length,
        wa = (0.15 * (i - 1)) / n,
        wb = (0.15 * i) / n,
        q = [va(a.p, vk(a.x, -wa)), va(a.p, vk(a.x, wa)), va(b.p, vk(b.x, wb)), va(b.p, vk(b.x, -wb))];
      for (const k of [0, 1, 2, 0, 2, 3]) td.push(...q[k], 0, 1, 0, 0, 1, 0, ...b.c);
    }
    if (td.length) {
      gl.bindVertexArray(trail.gpu.a);
      gl.bindBuffer(gl.ARRAY_BUFFER, trail.gpu.b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(td), gl.DYNAMIC_DRAW);
      gl.uniform1f(U.mode, 4);
      gl.uniformMatrix4fv(U.M, false, M4(X, Y, Z, [0, 0, 0]));
      gl.drawArrays(gl.TRIANGLES, 0, td.length / 12);
    }
    /* rider: ink outline, then colour */
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.uniform1f(U.mode, 1);
    gl.uniform3fv(U.flat_, C.ink);
    for (const d of list) {
      if (!d.body || d.no) continue;
      gl.uniform1f(U.o, d.thin ? 0.012 : 0.024);
      gl.uniformMatrix4fv(U.M, false, d.m);
      drawMesh(meshes[d.k]);
    }
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(U.o, 0);
    gl.uniform1f(U.mode, 0);
    for (const d of list) {
      if (!d.body) continue;
      gl.uniform3fv(U.tint, d.tint);
      gl.uniformMatrix4fv(U.M, false, d.m);
      drawMesh(meshes[d.k]);
    }
    /* meter sits under the rider */
    const c = [r.com[0], r.com[1] - 1.35, r.com[2], 1],
      o = [0, 1, 3].map(i => PV[i] * c[0] + PV[4 + i] * c[1] + PV[8 + i] * c[2] + PV[12 + i]);
    meterAt(((o[0] / o[2]) * 0.5 + 0.5) * W0, (0.5 - (o[1] / o[2]) * 0.5) * H0);
  }
  const el = { m: $('meter'), a: $('mAir'), s: $('mSpin'), w: $('mWho'), n: $('mNum') };
  function meterAt(x, y) {
    const on = S.phase === 'air';
    document.body.classList.toggle('air', on);
    const o = owed(S),
      a = Math.max(0, S.eta),
      span = Math.max(S.air0, o, 0.01);
    el.m.style.opacity = on ? 1 : 0;
    if (!on) return;
    const low = document.body.classList.contains('touch') ? 300 : W0 <= 820 ? 190 : 150;
    el.m.style.transform = `translate(${Math.max(146, Math.min(W0 - 146, x)).toFixed(1)}px,${Math.max(120, Math.min(H0 - low, y)).toFixed(1)}px)`;
    el.a.style.transform = `scaleX(${Math.min(1, a / span)})`;
    el.s.style.transform = `scaleX(${Math.min(1, o / span)})`;
    const you = S.payer === 'body' || S.flipLeft;
    el.s.className = you ? 'you' : '';
    el.m.className = 'hud' + (o > a + 0.02 ? ' over' : '');
    el.w.textContent = !o ? (S.line.length ? 'Paid up' : 'Nothing owed') : you ? 'You owe' : 'Board owes';
    const p = [];
    if (S.flipLeft) p.push('one flip');
    if (S.payer === 'board' && ab(S.rollLeft) > 18) p.push((ab(S.rollLeft) / 360).toFixed(1) + ' roll');
    if (ab(S.yawLeft) > 4) p.push(Math.round(ab(S.yawLeft)) + '°');
    el.n.textContent = p.join(' + ') + (S.mult > 1 ? '  ×' + S.mult : '');
  }
  /* ---------- input ---------- */
  const I = { x: 0, y: 0 },
    K = {},
    E = { sq: 0, ci: 0, ciUp: 0, jump: 0 };
  let ciDown = false,
    padPrev = {},
    padOn = false,
    touch = { x: 0, y: 0 },
    padAxis = [0, 0];
  const oct = (x, y) => {
    if (Math.hypot(x, y) < 0.45) return [0, 0];
    const a = Math.round(Math.atan2(y, x) / (Math.PI / 4));
    return [Math.round(Math.cos((a * Math.PI) / 4)), Math.round(Math.sin((a * Math.PI) / 4))];
  };
  function wake() {
    if (!demo) return;
    demo = false;
    E.sq = E.ci = E.ciUp = E.jump = 0;
    S = newRun();
    trail.pts = [];
    lineDom();
    lesson(0);
    audio();
  }
  function press(k) {
    if (demo) {
      wake();
      return;
    }
    E[k] = 1;
    if (k === 'ci') ciDown = true;
  }
  function up() {
    if (ciDown) {
      ciDown = false;
      E.ciUp = 1;
    }
  }
  const MAP = { KeyJ: 'sq', KeyZ: 'sq', KeyK: 'ci', KeyX: 'ci', Space: 'jump' };
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.code === 'Escape') {
      for (const p of document.querySelectorAll('.panel')) p.hidden = true;
      return;
    }
    if (
      /^(Arrow|Space)/.test(e.code) &&
      !(e.target.tagName === 'BUTTON' && e.code === 'Space' && e.target.closest('.panel'))
    )
      e.preventDefault();
    if (e.repeat) return;
    K[e.code] = 1;
    if (MAP[e.code]) keysUsed = true;
    if (MAP[e.code]) {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      press(MAP[e.code]);
    } else if (/^(Arrow|Key[WASD]$)/.test(e.code)) wake();
    if (e.code === 'KeyH') setSlow(!slow);
  });
  addEventListener('keyup', e => {
    K[e.code] = 0;
    if (MAP[e.code] === 'ci') up();
  });
  addEventListener('blur', () => {
    for (const k in K) K[k] = 0;
    up();
  });
  let keysUsed = false,
    padMsg = '';
  const hot = g => g.buttons.some(b => b.pressed || b.value > 0.4);
  function say(m) {
    if (m === padMsg) return;
    padMsg = m;
    const d = $('demo');
    d.textContent = m;
    d.style.display = m ? '' : 'none';
  }
  function readPad(g) {
    const b = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.4)),
      st = g.mapping === 'standard',
      sony = /054c|sony|dualshock|dualsense|wireless controller/i.test(g.id);
    let ax = oct(g.axes[0] || 0, -(g.axes[1] || 0));
    if (st || !sony) {
      if (b(12) || b(13) || b(14) || b(15)) ax = [(b(15) ? 1 : 0) - (b(14) ? 1 : 0), (b(12) ? 1 : 0) - (b(13) ? 1 : 0)];
      return { sq: b(2), ci: b(1), jump: b(0) || b(7), l1: b(4), ax };
    }
    /* a Sony pad the browser has not remapped: square 0, cross 1, circle 2, d-pad as a hat on axis 9 */
    const h = g.axes[9];
    if (h !== undefined && h >= -1.01 && h <= 1.01 && h !== 0) {
      const k = Math.round((h + 1) * 3.5);
      ax =
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [1, -1],
          [0, -1],
          [-1, -1],
          [-1, 0],
          [-1, 1],
        ][k] || ax;
    }
    return { sq: b(0), ci: b(2), jump: b(1) || b(7), l1: b(4), ax };
  }
  function pads() {
    let all = [],
      blocked = false;
    try {
      all = [...navigator.getGamepads()].filter(p => p && p.connected);
    } catch (e) {
      blocked = true;
    }
    const pol = document.permissionsPolicy || document.featurePolicy;
    try {
      if (pol && !pol.allowsFeature('gamepad')) blocked = true;
    } catch (e) {}
    const cur = padOn && all.find(p => p.index === padOn.index),
      g = all.find(hot) && !(cur && hot(cur)) ? all.find(hot) : cur || all[0];
    const info = blocked
      ? 'This page is not allowed to read controllers here. Open index.html in Chrome.'
      : g
        ? 'Controller: ' + g.id.replace(/\s*\(.*$/, '').slice(0, 40)
        : 'No controller seen. Click the game, then press a button on it.';
    $('padInfo').textContent = info;
    if (document.body.classList.contains('touch')) say(demo ? 'Demo run. Press anything to play.' : '');
    else say(demo ? 'Demo run. ' + info : keysUsed || padOn ? '' : info);
    if (!g) {
      if (ciDown && padPrev.ci) up();
      padAxis = [0, 0];
      padPrev = {};
      padOn = false;
      return;
    }
    const now = readPad(g);
    padAxis = now.ax;
    if (now.sq || now.ci || now.jump || now.ax[0] || now.ax[1] || (padOn && padOn.index === g.index)) {
      if (!padOn) document.body.classList.remove('touch');
      padOn = g;
    }
    for (const k of ['sq', 'ci', 'jump']) if (now[k] && !padPrev[k]) press(k);
    if (!now.ci && padPrev.ci) up();
    if (now.l1 && !padPrev.l1) setSlow(!slow);
    padPrev = now;
  }
  function aim() {
    const kx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0),
      ky = (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0);
    [I.x, I.y] = kx || ky ? [kx, ky] : touch.x || touch.y ? [touch.x, touch.y] : padAxis;
  }
  {
    const st = $('tStick'),
      u = st.firstElementChild;
    let id = null;
    const mv = e => {
      const r = st.getBoundingClientRect(),
        x = ((e.clientX - r.left) / r.width) * 2 - 1,
        y = 1 - ((e.clientY - r.top) / r.height) * 2,
        l = Math.max(1, Math.hypot(x, y));
      [touch.x, touch.y] = oct(x, y);
      u.style.transform = `translate(${(x / l) * 41}px,${(-y / l) * 41}px)`;
    };
    st.addEventListener('pointerdown', e => {
      id = e.pointerId;
      st.setPointerCapture(id);
      wake();
      mv(e);
    });
    st.addEventListener('pointermove', e => {
      if (e.pointerId === id) mv(e);
    });
    for (const k of ['pointerup', 'pointercancel'])
      st.addEventListener(k, () => {
        id = null;
        touch.x = touch.y = 0;
        u.style.transform = '';
      });
    for (const [i, k] of [
      ['tS', 'sq'],
      ['tC', 'ci'],
      ['tJ', 'jump'],
    ]) {
      $(i).addEventListener('pointerdown', e => {
        e.preventDefault();
        $(i).setPointerCapture(e.pointerId);
        press(k);
      });
      if (k === 'ci') for (const q of ['pointerup', 'pointercancel']) $(i).addEventListener(q, up);
    }
    if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
    cv.addEventListener('pointerdown', () => wake());
  }
  /* ---------- sound and rumble ---------- */
  let ac = null;
  function audio() {
    if (!sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
    } catch (e) {}
  }
  function beep(f, f2, d, type, v) {
    if (!ac || !sound || ac.state !== 'running') return;
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + d);
  }
  function hiss(d, v, fq) {
    if (!ac || !sound || ac.state !== 'running') return;
    const n = (ac.sampleRate * d) | 0,
      b = ac.createBuffer(1, n, ac.sampleRate),
      c = b.getChannelData(0);
    for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = fq;
    s.buffer = b;
    g.gain.value = v;
    s.connect(f).connect(g).connect(ac.destination);
    s.start();
  }
  function rumble(d, a) {
    try {
      if (padOn && padOn.vibrationActuator && !demo)
        padOn.vibrationActuator.playEffect('dual-rumble', { duration: d, strongMagnitude: a, weakMagnitude: a * 0.7 });
    } catch (e) {}
  }
  /* ---------- lessons ---------- */
  const AR = { '0,0': '<circle cx="8" cy="8" r="2.4" fill="currentColor"/>' },
    arrow = (x, y) =>
      x || y
        ? `<svg viewBox="0 0 16 16" style="transform:rotate(${Math.atan2(-y, x) / RAD}deg)"><path d="M2 8h11M8.5 3.5L13 8l-4.500 4.500"/></svg>`
        : `<svg viewBox="0 0 16 16">${AR['0,0']}</svg>`;
  const SQ =
      '<span class="k sq"><svg viewBox="0 0 16 16"><rect x="2.500" y="2.500" width="11" height="11"/></svg></span>',
    CI = '<span class="k ci"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg></span>',
    ST = (x, y) => `<span class="k">${arrow(x, y)}</span>`;
  const has = (l, f) => l.some(f),
    LESS = [
      [
        'Kickflip',
        'Jump, then tap square. The board owes one roll and pays it back on its own.',
        SQ,
        l => has(l, q => q.r === 1 && q.y === 0),
      ],
      [
        '360 Flip',
        'Taps add up: a half turn, then a half turn with a roll.',
        ST(1, 0) + SQ + 'then' + ST(1, -1) + SQ,
        l => has(l, q => q.r === 1 && q.y === 2),
      ],
      [
        'You pay',
        'Two half turns, then grab straight away. The turn the board had left turns you.',
        ST(1, 0) + SQ + ST(1, 0) + SQ + CI,
        l => has(l, q => q.type === 'you' && q.deg >= 180),
      ],
      [
        'Boombox',
        'Let the board come most of the way round before you grab. When you catch it picks what you hold.',
        ST(1, -1) + SQ + 'wait' + CI,
        l => has(l, q => q.grab && q.debt && q.name !== 'Indy' && q.name !== 'Steering Wheel'),
      ],
      [
        'Throw',
        'Grab, push the stick, let go. The hand throws the board and it owes again.',
        SQ + CI + 'let go' + ST(-1, 0),
        l => has(l, q => q.throw) && has(l, q => q.type === 'board'),
      ],
      [
        'Stomp',
        'Square with the stick centred, just as the grip comes up. Whatever was left is cancelled.',
        SQ + 'wait' + SQ,
        l => has(l, q => q.stomp),
      ],
      [
        'Unwind',
        'Kicked too much? Tap the other way and the board spins back.',
        ST(1, 0) + SQ + ST(-1, 0) + SQ,
        l => has(l, q => q.unwind),
      ],
      [
        'Back flip',
        'Off a ramp: two rolls, then grab while more than one is left. It takes you over.',
        ST(0, -1) + SQ + ST(0, -1) + SQ + CI,
        l => has(l, q => q.over),
      ],
      [
        'Five in one air',
        'Off the big ramp, reach ×5: every new catch and every stomp adds one.',
        SQ + CI + 'throw' + CI + 'throw',
        (l, m) => m >= 5,
      ],
    ];
  let li = 0;
  function lesson(i) {
    li = (i + LESS.length) % LESS.length;
    const q = LESS[li];
    $('lName').textContent = q[0];
    $('lText').textContent = q[1];
    $('lDo').innerHTML = q[2];
    $('lCount').textContent = li + 1 + ' of ' + LESS.length;
    $('lesson').classList.remove('ok');
  }
  $('lPrev').onclick = () => lesson(li - 1);
  $('lNext').onclick = () => lesson(li + 1);
  /* ---------- words on screen ---------- */
  function lineDom() {
    const L = S.line.slice(-9);
    $('line').innerHTML =
      L.map(q => `<i class="${q.type}">${q.name}</i>`).join('') +
      (L.length && S.mult > 1 ? `<i class="x">×${S.mult}</i>` : '');
  }
  function call(t, c) {
    const e = $('call');
    e.textContent = t;
    e.style.color = c;
    e.classList.remove('go');
    void e.offsetWidth;
    e.classList.add('go');
  }
  function burst(n, p, up) {
    for (let i = 0; i < n; i++)
      coins.push({
        p: va(p, [0, 0.2, 0]),
        v: [(Math.random() - 0.5) * 6, up + Math.random() * 3, -SPEED * (0.75 + Math.random() * 0.4)],
        a: Math.random() * 360,
        w: 500 + Math.random() * 600,
        t: 0,
      });
  }
  function on(e) {
    switch (e.e) {
      case 'pop':
        squash = -0.04;
        hiss(0.12, 0.5, 900);
        beep(160, 90, 0.08, 'square', 0.05);
        rumble(60, 0.4);
        lineDom();
        break;
      case 'kick':
        kickT = 0;
        kickD = [e.x, e.y];
        hiss(0.07, 0.35, 2600);
        beep(420 + (e.x + e.y) * 40, 760, 0.06, 'triangle', 0.08);
        break;
      case 'catch':
        if (e.debt) {
          freeze = calm ? 0 : 0.045;
          shake = 0.5;
          rumble(80, 0.7);
        }
        beep(e.debt ? 260 : 200, e.debt ? 520 : 210, 0.12, 'square', 0.06);
        hiss(0.05, 0.5, 1500);
        break;
      case 'throw':
        beep(300, 900, 0.12, 'sawtooth', 0.04);
        hiss(0.1, 0.35, 2000);
        break;
      case 'stomp':
        freeze = calm ? 0 : 0.05;
        squash = 0.08;
        beep(180, 70, 0.12, 'square', 0.1);
        hiss(0.06, 0.7, 700);
        rumble(90, 0.8);
        break;
      case 'miss':
        beep(130, 90, 0.14, 'sawtooth', 0.05);
        break;
      case 'home':
        beep(620, 640, 0.04, 'triangle', 0.05);
        break;
      case 'line':
        lineDom();
        break;
      case 'land': {
        const w = Math.min(1, e.impact / 14);
        sqV = 5.5 * w + 1.5;
        if (e.slam) {
          call('Broke', '#ff2e93');
          shake = 1.6;
          hiss(0.35, 0.9, 300);
          beep(120, 35, 0.4, 'sawtooth', 0.12);
          rumble(350, 1);
          burst(14, shown.p, 3);
        } else {
          hiss(0.12, 0.6, 500);
          rumble(70, 0.5);
          if (e.line.length) {
            call(e.clean ? 'Paid' : 'Barely paid', e.clean ? '#ffd21f' : '#16d5d2');
            if (e.clean) {
              beep(520, 520, 0.08, 'square', 0.05);
              setTimeout(() => beep(780, 780, 0.14, 'square', 0.05), 80);
              burst(Math.min(18, 3 + e.mult * 2), shown.p, 4);
            }
          }
          if (!demo && LESS[li][3](e.line, e.mult)) {
            const L = $('lesson');
            L.classList.add('ok');
            $('lCount').textContent = 'Landed';
            const n = li;
            setTimeout(() => {
              if (li === n) lesson(li + 1);
            }, 2200);
          }
        }
        $('total').textContent = S.total.toLocaleString();
        $('best').textContent = e.slam
          ? e.why
          : e.got
            ? '+' + e.got.toLocaleString() + ', best line ' + S.best.toLocaleString()
            : 'Best line ' + S.best.toLocaleString();
        break;
      }
      case 'back':
        lineDom();
        break;
    }
  }
  /* ---------- demo rider ---------- */
  const DEMOS = {
    flat: [
      [
        [0.1, 'sq', 1, 0],
        [0.2, 'sq', 1, -1],
      ],
      [
        [0.1, 'sq', 1, 0],
        [0.18, 'sq', 1, 0],
        [0.27, 'ci'],
        [0.95, 'ciUp'],
      ],
      [
        [0.1, 'sq'],
        [0.3, 'ci'],
        [0.55, 'ciUp', -1, 0],
        [0.76, 'ci'],
        [1.0, 'ciUp'],
      ],
    ],
    kick: [
      [
        [0.1, 'sq', 0, -1],
        [0.2, 'sq', 0, -1],
        [0.34, 'ci'],
        [1.3, 'ciUp'],
      ],
      [
        [0.1, 'sq', 1, -1],
        [0.36, 'ci'],
        [0.6, 'ciUp', -1, -1],
        [0.86, 'ci'],
        [1.2, 'ciUp'],
      ],
    ],
    big: [
      [
        [0.1, 'sq', 1, -1],
        [0.32, 'ci'],
        [0.62, 'ciUp', 1, 0],
        [0.8, 'ci'],
        [1.1, 'ciUp', 0, -1],
        [1.36, 'ci'],
        [1.75, 'ciUp'],
      ],
      [
        [0.1, 'sq', 0, -1],
        [0.2, 'sq', 1, -1],
        [0.36, 'ci'],
        [1.2, 'ciUp', -1, 0],
        [1.36, 'ci'],
        [1.7, 'ciUp', 0, 1],
        [1.94, 'ci'],
        [2.1, 'ciUp'],
      ],
    ],
  };
  let dn = { flat: 0, kick: 0, big: 0 },
    dq = null,
    dAim = [0, 0],
    dHold = 0,
    flatWait = 0;
  function drive(dt) {
    dHold -= dt;
    if (dHold < 0) dAim = [0, 0];
    const i = { x: 0, y: 0 };
    if (S.phase === 'ride') {
      dq = null;
      const c = COURSES[course],
        r = c.r.length
          ? Math.min(...c.r.flatMap(q => [q[0] - (S.z % c.len), q[0] - (S.z % c.len) + c.len]).filter(d => d > -9))
          : 99;
      flatWait += dt;
      if (!ramps(S.z) && flatWait > 0.9 && r > 26) i.jump = 1;
    } else if (S.phase === 'air') {
      flatWait = 0;
      if (!dq) {
        const k = S.air0 > 2.1 ? 'big' : S.air0 > 1.5 ? 'kick' : 'flat',
          a = DEMOS[k];
        dq = [...a[dn[k]++ % a.length]];
      }
      if (dq.length && dq[0][0] <= S.airT) {
        const [, a, x = 0, y = 0] = dq.shift();
        i[a] = 1;
        i.x = x;
        i.y = y;
        dAim = [x, y];
        dHold = 0.22;
        if (a === 'ci') ciDown = true;
        if (a === 'ciUp') ciDown = false;
        if (a === 'sq') sqLit = 0.12;
      }
    }
    return i;
  }
  let sqLit = 0;
  /* ---------- loop ---------- */
  let last = 0,
    acc = 0,
    time = 0;
  const DT = 1 / 120;
  function tick(dt) {
    pads();
    aim();
    const sp = slow ? 0.5 : 1;
    if (freeze > 0) {
      freeze -= dt;
      dt = dt * 0.08;
    }
    dt *= sp;
    time += dt;
    kickT += dt;
    sqLit -= dt;
    acc += dt;
    let n = 0;
    while (acc >= DT && n++ < 12) {
      acc -= DT;
      const i = demo ? drive(DT) : { x: I.x, y: I.y, sq: E.sq, ci: E.ci, ciUp: E.ciUp, jump: E.jump };
      if (!demo && E.sq) sqLit = 0.12;
      evs.length = 0;
      if (!demo && E.jump && S.phase === 'air') jBuf = 0.15;
      if (jBuf > 0) {
        jBuf -= DT;
        if (S.phase === 'ride') {
          i.jump = 1;
          jBuf = 0;
        }
      }
      step(S, i, DT, evs);
      if (!demo) E.sq = E.ci = E.ciUp = E.jump = 0;
      for (const e of evs) on(e);
    }
    const a = demo ? dAim : [I.x, I.y];
    $('pS').style.transform = `translate(${a[0] * (a[1] ? 8 : 11)}px,${-a[1] * (a[0] ? 8 : 11)}px)`;
    $('pSq').classList.toggle('on', sqLit > 0);
    $('pCi').classList.toggle('on', ciDown);
    return dt;
  }
  let jBuf = 0,
    held = false;
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    if (!held) {
      const d = tick(dt);
      render(Math.max(d, 0.0001), time);
    }
    requestAnimationFrame(loop);
  }
  /* ---------- panels ---------- */
  function setSlow(v) {
    slow = v;
    $('bSlow').setAttribute('aria-pressed', v);
    $('bSlow').textContent = v ? 'Full speed' : 'Half speed';
  }
  $('bSlow').onclick = () => {
    setSlow(!slow);
    $('bSlow').blur();
  };
  $('bSound').onclick = () => {
    sound = !sound;
    $('bSound').textContent = sound ? 'Sound on' : 'Sound off';
    $('bSound').setAttribute('aria-pressed', sound);
    audio();
    $('bSound').blur();
  };
  $('bRules').onclick = () => {
    $('rules').hidden = !$('rules').hidden;
    $('tune').hidden = true;
  };
  $('bTune').onclick = () => {
    $('tune').hidden = !$('tune').hidden;
    $('rules').hidden = true;
  };
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => (b.closest('.panel').hidden = true);
  $('grid').innerHTML =
    '<tr><th></th><th>No roll</th><th>Down (kick)</th><th>Up (heel)</th></tr>' +
    [
      [0, 'No turn'],
      [1, 'Right ×1'],
      [2, 'Right ×2'],
      [-1, 'Left ×1'],
      [-2, 'Left ×2'],
    ]
      .map(
        ([y, n]) =>
          `<tr><th>${n}</th>` + [0, 1, -1].map(r => `<td>${flipName(r, y) || 'Ollie'}</td>`).join('') + '</tr>',
      )
      .join('');
  $('grabs').innerHTML =
    '<tr><th></th><th>Straight</th><th>Across</th><th>Backwards</th></tr>' +
    ['Grip up', 'On edge', 'Belly up']
      .map((n, i) => `<tr><th>${n}</th>` + GRABS[i].map(g => `<td>${g}</td>`).join('') + '</tr>')
      .join('');

  /* Slider values are remembered in the browser under this name. After changing a default in rules.js, raise the
   number: otherwise the old saved values are used and the new default never shows. */
  const SAVE = 'spin-debt-tuning-1';
  try {
    const v = JSON.parse(localStorage.getItem(SAVE) || '{}');
    for (const k in DEF) if (isFinite(v[k]) && v[k] !== null && v[k] !== '') T[k] = +v[k];
  } catch (e) {}
  function sliders() {
    $('sliders').innerHTML = KEYS.map(
      k =>
        `<label for="r-${k[0].replace('.', '-')}"><span>${k[1]}</span><output id="o-${k[0].replace('.', '-')}"></output><input type="range" id="r-${k[0].replace('.', '-')}" min="${k[3]}" max="${k[4]}" step="${k[5]}" value="${T[k[0]]}"><small>Raise it: ${k[7]}.</small></label>`,
    ).join('');
    for (const k of KEYS) {
      const id = k[0].replace('.', '-'),
        r = $('r-' + id),
        o = () => ($('o-' + id).textContent = +T[k[0]].toFixed(2) + ' ' + k[6]);
      o();
      r.oninput = () => {
        T[k[0]] = +r.value;
        o();
        try {
          localStorage.setItem(SAVE, JSON.stringify(T));
        } catch (e) {}
      };
    }
  }
  sliders();
  $('tReset').onclick = () => {
    T = { ...DEF };
    try {
      localStorage.removeItem(SAVE);
    } catch (e) {}
    sliders();
  };
  $('tCopy').onclick = () => {
    const t = KEYS.map(k => k[0] + ' = ' + T[k[0]]).join('\n'),
      o = $('copyOut');
    o.hidden = false;
    o.value = t;
    o.select();
    if (navigator.clipboard)
      navigator.clipboard
        .writeText(t)
        .then(() => ($('tCopy').textContent = 'Copied'))
        .catch(() => {});
    setTimeout(() => ($('tCopy').textContent = 'Copy values'), 1500);
  };
  function chips() {
    $('course').innerHTML = Object.entries(COURSES)
      .map(([k, c]) => `<button data-c="${k}" aria-pressed="${k === course}">${c.name}</button>`)
      .join('');
    for (const b of $('course').children)
      b.onclick = () => {
        course = b.dataset.c;
        const t = S.total,
          q = S.best;
        S = newRun();
        S.total = t;
        S.best = q;
        trail.pts = [];
        lineDom();
        chips();
      };
  }
  chips();
  /* ---------- go ---------- */
  if (!gl) {
    $('demo').textContent = 'This page needs WebGL 2, and this browser has it switched off.';
  } else {
    initGL();
    size();
    addEventListener('resize', size);
    lesson(0);
    window.lab = {
      get S() {
        return S;
      },
      hold(v) {
        held = v;
      },
      adv(n) {
        for (let i = 0; i < n; i++) {
          const d = tick(1 / 60);
          if (i === n - 1 || n - i < 48) render(d, time);
        }
      },
      wake,
      E,
      I,
      K,
      press,
      up,
      setCourse(c) {
        course = c;
        S = newRun();
        chips();
      },
      pose(f, n = 40) {
        Object.assign(S, { phase: 'air', y: 2.5, vy: 0, eta: 1, air0: 1.3 }, f);
        for (let i = 0; i < n; i++) render(1 / 60, i / 60 + 0.3);
      },
    };
    requestAnimationFrame(loop);
  }
}
