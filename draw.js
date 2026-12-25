/* Spin Debt · drawing: vector maths, the meshes (all built in code), and the WebGL 2 renderer.
 * No rules in here. rules.js loads before this file, game.js after it.
 */
/* ---------- maths and meshes ---------- */
const RAD = Math.PI / 180,
  V = (x, y, z) => [x, y, z],
  va = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  vs = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  vk = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = a => Math.hypot(...a),
  nm = a => {
    const l = len(a) || 1;
    return vk(a, 1 / l);
  },
  mix = (a, b, t) => a + (b - a) * t,
  vm = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const qa = (ax, d) => {
    const h = (d * RAD) / 2,
      k = Math.sin(h);
    return [ax[0] * k, ax[1] * k, ax[2] * k, Math.cos(h)];
  },
  qm = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  qr = (q, v) => {
    const u = [q[0], q[1], q[2]],
      t = vk(cr(u, v), 2);
    return va(va(v, vk(t, q[3])), cr(u, t));
  };
const slerp = (a, b, t) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) {
      b = vk4(b, -1);
      d = -d;
    }
    if (d > 0.9995) return n4(a.map((v, i) => mix(v, b[i], t)));
    const o = Math.acos(d),
      k = Math.sin(o),
      x = Math.sin((1 - t) * o) / k,
      y = Math.sin(t * o) / k;
    return a.map((v, i) => v * x + b[i] * y);
  },
  vk4 = (a, k) => a.map(v => v * k),
  n4 = a => vk4(a, 1 / Math.hypot(...a));
const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1];
const M4 = (x, y, z, p) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]);
const TRS = (p, q, s = [1, 1, 1]) => M4(vk(qr(q, X), s[0]), vk(qr(q, Y), s[1]), vk(qr(q, Z), s[2]), p);
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let k = 0;
      for (let i = 0; i < 4; i++) k += a[i * 4 + r] * b[c * 4 + i];
      o[c * 4 + r] = k;
    }
  return o;
};
const persp = (f, a, n, r) => {
  const t = 1 / Math.tan(f / 2);
  return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0]);
};
const look = (e, c) => {
  const z = nm(vs(e, c)),
    x = nm(cr(Y, z)),
    y = cr(z, x);
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, e),
    -dot(y, e),
    -dot(z, e),
    1,
  ]);
};
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const C = {
  ink: hex('#0b1238'),
  ocean: hex('#0d3b8c'),
  deep: hex('#0a2c6e'),
  turq: hex('#16d5d2'),
  mag: hex('#ff2e93'),
  plum: hex('#b3116a'),
  sun: hex('#ffd21f'),
  foam: hex('#f2fffb'),
  pant: hex('#e9f6e4'),
  skin: hex('#b9784a'),
  grey: hex('#8fa3c4'),
  wood: hex('#f0a35a'),
};
/* mesh: pos3 nor3 smooth3 col3 */
function Mesh() {
  this.d = [];
}
Mesh.prototype.v = function (p, n, s, c) {
  this.d.push(...p, ...n, ...s, ...c);
};
Mesh.prototype.tri = function (a, b, c, col, sa, sb, sc) {
  const n = nm(cr(vs(b, a), vs(c, a)));
  this.v(a, n, sa || n, col);
  this.v(b, n, sb || n, col);
  this.v(c, n, sc || n, col);
};
Mesh.prototype.quad = function (a, b, c, d, col) {
  const n = nm(cr(vs(b, a), vs(c, a)));
  const m = vk(va(va(a, b), va(c, d)), 0.25);
  for (const p of [a, b, c, a, c, d]) this.v(p, n, nm(va(vk(n, 0.2), vs(p, m))), col);
};
function rbox(w, h, d, b, col, n = 4) {
  const m = new Mesh(),
    H = [w / 2, h / 2, d / 2],
    pt = (a, u, v, s) => {
      const p = [0, 0, 0];
      p[a] = s;
      p[(a + 1) % 3] = u;
      p[(a + 2) % 3] = v;
      const e = p.map((k, i) => k * H[i]),
        q = e.map((k, i) => Math.max(-(H[i] - b), Math.min(H[i] - b, k)));
      let nn = nm(vs(e, q));
      if (!len(vs(e, q))) {
        nn = [0, 0, 0];
        nn[a] = s;
      }
      return { p: va(q, vk(nn, b)), n: nn };
    };
  const g = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1;
    g.push(sg(t) * Math.pow(ab(t), 0.55));
  }
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          let q = [
            pt(a, g[i], g[j], s),
            pt(a, g[i + 1], g[j], s),
            pt(a, g[i + 1], g[j + 1], s),
            pt(a, g[i], g[j + 1], s),
          ];
          if (s < 0) q.reverse();
          for (const k of [0, 1, 2, 0, 2, 3])
            m.v(q[k].p, q[k].n, q[k].n, typeof col === 'function' ? col(q[k].p, q[k].n) : col);
        }
  return m;
}
function tube(r0, r1, col, n = 12, c0 = col) {
  const m = new Mesh();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI,
      b = ((i + 1) / n) * 2 * Math.PI,
      p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r],
      N = t => [Math.cos(t), 0, Math.sin(t)];
    const q = [
      [p(a, r0, 0), N(a)],
      [p(a, r1, 1), N(a)],
      [p(b, r1, 1), N(b)],
      [p(b, r0, 0), N(b)],
    ];
    for (const k of [0, 1, 2, 0, 2, 3]) m.v(q[k][0], q[k][1], q[k][1], k === 0 || k === 3 ? c0 : col);
    m.v([0, 1, 0], Y, Y, col);
    m.v(p(b, r1, 1), Y, nm(va(N(b), Y)), col);
    m.v(p(a, r1, 1), Y, nm(va(N(a), Y)), col);
    const D = [0, -1, 0];
    m.v([0, 0, 0], D, D, c0);
    m.v(p(a, r0, 0), D, nm(va(N(a), D)), c0);
    m.v(p(b, r0, 0), D, nm(va(N(b), D)), c0);
  }
  return m;
}
function deck() {
  const m = new Mesh(),
    L = 0.62,
    W = 0.165,
    N = 22,
    th = 0.05,
    ys = z => {
      const k = Math.max(0, ab(z) - 0.36) / 0.26;
      return 0.11 * k * k;
    },
    w = z => {
      const k = Math.max(0, ab(z) - 0.42) / 0.2;
      return W * Math.sqrt(Math.max(0, 1 - k * k)) + 0.004;
    };
  for (let i = 0; i < N; i++) {
    const f = i => -L * Math.cos((Math.PI * i) / N),
      a = f(i),
      b = f(i + 1),
      ya = ys(a),
      yb = ys(b),
      wa = w(a),
      wb = w(b),
      mid = (a + b) / 2;
    const top = ab(mid) < 0.05 ? C.turq : C.ink,
      bot = ab(ab(mid) - 0.2) < 0.07 ? C.mag : mid < -0.44 ? C.foam : C.sun,
      up = (p, s) => nm([p[0] * 4, s, p[2]]);
    const q = (p, s, col, flip) => {
      const n = nm(cr(vs(p[1], p[0]), vs(p[2], p[0])));
      for (const k of [0, 1, 2, 0, 2, 3]) m.v(p[k], n, up(p[k], s), col);
    };
    q(
      [
        [-wa, ya + th, a],
        [-wb, yb + th, b],
        [wb, yb + th, b],
        [wa, ya + th, a],
      ],
      1,
      top,
    );
    q(
      [
        [-wa, ya, a],
        [wa, ya, a],
        [wb, yb, b],
        [-wb, yb, b],
      ],
      -1,
      bot,
    );
    q(
      [
        [wa, ya, a],
        [wa, ya + th, a],
        [wb, yb + th, b],
        [wb, yb, b],
      ],
      0.2,
      C.wood,
    );
    q(
      [
        [-wa, ya, a],
        [-wb, yb, b],
        [-wb, yb + th, b],
        [-wa, ya + th, a],
      ],
      0.2,
      C.wood,
    );
  }
  return m;
}
function wedge(L, H, W, n = 16) {
  const m = new Mesh(),
    f = u => H * u * u;
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n,
      A = [-W, f(a), -a * L],
      B = [W, f(a), -a * L],
      D = [W, f(b), -b * L],
      E = [-W, f(b), -b * L];
    const col = i >= n - 1 ? C.sun : i % 4 === 3 ? C.foam : C.turq;
    m.quad(A, B, D, E, col);
    m.quad([W, 0, -a * L], [W, 0, -b * L], D, B, C.mag);
    m.quad([-W, 0, -b * L], [-W, 0, -a * L], A, E, C.mag);
  }
  m.quad([W, 0, -L], [-W, 0, -L], [-W, H, -L], [W, H, -L], C.plum);
  return m;
}
/* ---------- renderer ---------- */
const cv = document.getElementById('gl'),
  gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec3 s;in vec3 c;uniform mat4 M,P;uniform float o;uniform vec3 eye;out vec3 vn,vc,wp;void main(){vec4 w=M*vec4(p,1.);mat3 R=mat3(normalize(M[0].xyz),normalize(M[1].xyz),normalize(M[2].xyz));if(o>0.){float d=distance(w.xyz,eye);w.xyz+=normalize(R*s)*o*clamp(d*.16,.5,2.2);}vn=R*n;vc=c;wp=w.xyz;gl_Position=P*w;}`;
const FS = `#version 300 es
precision highp float;in vec3 vn,vc,wp;uniform vec3 eye,flat_,fog,tint;uniform float mode;out vec4 f;
float ln(float x,float w){float a=fwidth(x);float d=abs(fract(x-.5)-.5);return 1.-smoothstep(w-a,w+a,d);}
void main(){vec3 c=vc*tint;float d=distance(wp,eye);
if(mode==1.){f=vec4(mix(flat_,fog,smoothstep(45.,130.,d)),1.);return;}
if(mode==2.){vec3 a=vec3(.05,.235,.56);float road=step(abs(wp.x),7.);a=mix(vec3(.03,.17,.44),a,road);
 float tile=step(.5,fract(floor(wp.z/8.)*.5+floor((wp.x+7.)/3.5)*.5));a=mix(a,a*1.13,tile*road);
 a=mix(a,vec3(.09,.84,.82),max(ln((wp.x-7.)/14.,.006),0.));
 float dash=step(.45,fract(wp.z/8.));a=mix(a,vec3(.95,1.,.98),dash*(1.-smoothstep(.05,.05+fwidth(wp.x),abs(abs(wp.x)-3.5))));
 vec2 q=vec2(wp.x,mod(wp.z,56.)-28.);float r=length(q-vec2(-3.,4.))+.35*sin(atan(q.y-4.,q.x+3.)*7.);a=mix(a,vec3(1.,.18,.58),(1.-smoothstep(1.4,1.4+fwidth(r),r))*road);
 float r2=length(q-vec2(4.4,-15.))+.3*sin(atan(q.y+15.,q.x-4.4)*5.);a=mix(a,vec3(1.,.82,.12),(1.-smoothstep(1.,1.+fwidth(r2),r2))*road);
 f=vec4(mix(a,fog,smoothstep(45.,130.,d)),1.);return;}
if(mode==4.){f=vec4(vc,1.);return;}
vec3 N=normalize(vn);if(!gl_FrontFacing)N=-N;float l=dot(N,normalize(vec3(-.45,.8,.55)));float k=l>.35?1.:l>-.15?.78:.56;vec3 sh=mix(vec3(.35,.45,.95),vec3(1.),k);
if(mode==3.){vec2 g=abs(N.x)>.5?wp.zy:wp.xy;vec2 w=fract(g/vec2(1.6,2.1));float win=step(.28,w.x)*step(w.x,.74)*step(.3,w.y)*step(w.y,.76)*step(abs(N.y),.5);float h=fract(sin(dot(floor(g/vec2(1.6,2.1)),vec2(12.9,78.2)))*43758.5);c=mix(c,h>.8?vec3(1.,.82,.12):c*.62,win);}
c*=sh;f=vec4(mix(c,fog,smoothstep(45.,130.,d)),1.);}`;
let prog,
  U = {},
  meshes = {};
function sh(t, s) {
  const o = gl.createShader(t);
  gl.shaderSource(o, s);
  gl.compileShader(o);
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
  return o;
}
function upload(m) {
  const b = gl.createBuffer(),
    a = gl.createVertexArray();
  gl.bindVertexArray(a);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.d), gl.STATIC_DRAW);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12);
  }
  return { a, b, n: m.d.length / 12 };
}
function initGL() {
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  ['p', 'n', 's', 'c'].forEach((k, i) => gl.bindAttribLocation(prog, i, k));
  gl.linkProgram(prog);
  for (const k of ['M', 'P', 'o', 'eye', 'flat_', 'fog', 'tint', 'mode']) U[k] = gl.getUniformLocation(prog, k);
  const g = new Mesh();
  g.quad([-90, 0, 20], [90, 0, 20], [90, 0, -160], [-90, 0, -160], C.ocean);
  const shoe = rbox(0.33, 0.15, 0.15, 0.055, p => (p[1] < -0.03 ? C.foam : p[0] > 0.1 ? C.foam : C.turq));
  Object.assign(meshes, {
    ground: g,
    deck: deck(),
    truck: rbox(0.2, 0.05, 0.05, 0.015, C.grey, 2),
    wheel: tube(0.055, 0.055, C.foam, 10),
    shoe,
    torso: rbox(
      0.42,
      0.6,
      0.57,
      0.17,
      p => (p[1] < -0.21 ? C.plum : p[0] > 0.14 && ab(p[2]) < 0.13 && p[1] < 0 && p[1] > -0.17 ? C.plum : C.mag),
      6,
    ),
    hood: rbox(0.38, 0.4, 0.38, 0.17, C.mag, 6),
    face: rbox(0.2, 0.24, 0.27, 0.09, C.skin, 5),
    eye: rbox(0.03, 0.085, 0.06, 0.012, C.foam, 2),
    pupil: rbox(0.03, 0.05, 0.035, 0.01, C.ink, 2),
    mouth: rbox(0.02, 0.025, 0.1, 0.008, C.ink, 2),
    cup: rbox(
      0.12,
      0.14,
      0.08,
      0.035,
      p => (ab(p[2]) > 0.03 && ab(p[0]) < 0.035 && ab(p[1]) < 0.045 ? C.ink : C.sun),
      5,
    ),
    band: rbox(0.05, 0.05, 0.42, 0.02, C.sun, 3),
    hip: rbox(0.32, 0.26, 0.4, 0.11, C.pant, 4),
    arm: tube(0.095, 0.08, C.mag),
    fore: tube(0.08, 0.09, C.mag, 12),
    hand: rbox(0.13, 0.13, 0.13, 0.055, C.skin, 3),
    knob: rbox(0.2, 0.2, 0.2, 0.1, C.mag, 4),
    knee: rbox(0.27, 0.27, 0.27, 0.13, C.pant, 4),
    thigh: tube(0.13, 0.125, C.pant),
    shin: tube(0.12, 0.165, C.pant),
    pocket: rbox(0.09, 0.19, 0.17, 0.03, hex('#c5d9c8'), 2),
    box: rbox(1, 1, 1, 0.02, [1, 1, 1], 2),
    coin: tube(0.12, 0.12, C.sun, 12),
    r60: wedge(6, 1.7, 3.4),
    r80: wedge(8, 3, 3.4),
  });
  for (const k in meshes) meshes[k] = upload(meshes[k]);
  trail.gpu = upload({ d: new Array(48).fill(0) });
  gl.useProgram(prog);
}
let list = [];
const put = (k, m, tint = [1, 1, 1], x = {}) => list.push({ k, m, tint, ...x });
function drawMesh(g) {
  gl.bindVertexArray(g.a);
  gl.drawArrays(gl.TRIANGLES, 0, g.n);
}
const trail = { pts: [], gpu: null };
