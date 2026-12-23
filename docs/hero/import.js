'use strict';
/* 주인공의 움직임과 소리를 받아 온 파일에서 뽑아 hero-motion.js로 줄여 적는다.
 *
 *   node docs/hero/import.js <KayKit Mage.glb> <Kenney Starter-Kit-FPS 폴더> <Kenney Starter-Kit-3D-Platformer 폴더>
 *
 * 출처와 이용 허락은 docs/HERO.md에 있다. 모두 CC0이다. 소리를 풀 때 ffmpeg을 쓴다.
 * 움직임은 뼈가 놀던 각도만 가져온다. 뼈의 길이와 생김새는 우리 것이다(BODY). 발이 땅에 닿는 높이는 우리 몸에 맞게 다시 잰다.
 */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const [glb, fps, plat] = process.argv.slice(2); if (!glb || !fps || !plat) { console.error('쓰는 법: node docs/hero/import.js <Mage.glb> <Starter-Kit-FPS> <Starter-Kit-3D-Platformer>'); process.exit(2); }

/* ---------------- 쿼터니언 ---------------- */
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]], spin = (q, v) => mul(mul(q, [...v, 0]), inv(q)).slice(0, 3), add = (a, b) => a.map((v, i) => v + b[i]);
const norm = (q) => { const l = Math.hypot(...q); return q.map(v => v / l); };

/* ---------------- glb 읽기 ---------------- */
const buf = fs.readFileSync(glb), jl = buf.readUInt32LE(12), doc = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8')), bin = buf.subarray(28 + jl);
const nodes = doc.nodes, up = {}; nodes.forEach((n, i) => (n.children || []).forEach(c => { up[c] = i; }));
const floats = (i) => { const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0); return { n, v: Array.from({ length: a.count * n }, (_, k) => bin.readFloatLE(o + k * 4)) }; };
const id = (name) => { const i = nodes.findIndex(n => n.name === name); if (i < 0) throw Error('뼈가 없다: ' + name); return i; };
const rest = () => nodes.map(n => ({ t: n.translation || [0, 0, 0], q: n.rotation || [0, 0, 0, 1] }));
const world = (P) => { const W = []; const go = (i) => { if (W[i]) return W[i]; const p = up[i] === undefined ? { t: [0, 0, 0], q: [0, 0, 0, 1] } : go(up[i]); return (W[i] = { t: add(p.t, spin(p.q, P[i].t)), q: mul(p.q, P[i].q) }); }; nodes.forEach((_, i) => go(i)); return W; };
const tracks = {}; for (const a of doc.animations) tracks[a.name] = { long: Math.max(...a.samplers.map(s => doc.accessors[s.input].max[0])), ch: a.channels.filter(c => c.target.path !== 'scale').map(c => ({ node: c.target.node, k: c.target.path === 'rotation' ? 'q' : 't', T: floats(a.samplers[c.sampler].input).v, V: floats(a.samplers[c.sampler].output) })) };
const pose = (name, t) => {
  const P = rest(); for (const { node, k, T, V } of tracks[name].ch) {
    let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++; const j = Math.min(i + 1, T.length - 1), u = j === i ? 0 : Math.max(0, Math.min(1, (t - T[i]) / (T[j] - T[i]))), a = V.v.slice(i * V.n, i * V.n + V.n), b = V.v.slice(j * V.n, j * V.n + V.n), s = V.n === 4 && a.reduce((n, v, q) => n + v * b[q], 0) < 0 ? -1 : 1;
    const r = a.map((v, q) => v + (b[q] * s - v) * u); P[node][k] = V.n === 4 ? norm(r) : r;
  } return P;
};

/* ---------------- 우리 뼈대 (m). 팔을 옆으로 벌리고 +z를 본다. 오른쪽은 -x ---------------- */
const BODY = { hips: [null, [0, 0.82, 0]], spine: ['hips', [0, 0.14, 0]], chest: ['spine', [0, 0.2, 0]], head: ['chest', [0, 0.27, 0]] };
for (const [s, x] of [['R', -1], ['L', 1]]) Object.assign(BODY, { ['arm' + s]: ['chest', [x * 0.2, 0.17, 0]], ['fore' + s]: ['arm' + s, [x * 0.25, 0, 0]], ['hand' + s]: ['fore' + s, [x * 0.24, 0, 0]], ['leg' + s]: ['hips', [x * 0.1, -0.03, 0]], ['shin' + s]: ['leg' + s, [0, -0.35, 0]], ['foot' + s]: ['shin' + s, [0, -0.35, 0]] });
const FROM = { hips: 'hips', spine: 'spine', chest: 'chest', head: 'head' }; for (const [s, l] of [['R', '.r'], ['L', '.l']]) Object.assign(FROM, { ['arm' + s]: 'upperarm' + l, ['fore' + s]: 'lowerarm' + l, ['hand' + s]: 'hand' + l, ['leg' + s]: 'upperleg' + l, ['shin' + s]: 'lowerleg' + l, ['foot' + s]: 'foot' + l });
const NAMES = Object.keys(BODY), W0 = world(rest()), SOLE = 0.09;

/* ---------------- 가져올 움직임. [원래 이름, 초당 장면 수, 되풀이, 엉덩이가 앞뒤로 가는 정도] ---------------- */
const CLIPS = {
  idle: ['Idle', 8, 1, 1], walk: ['Walking_A', 15, 1, 1], run: ['Running_A', 20, 1, 1], left: ['Running_Strafe_Left', 20, 1, 1], right: ['Running_Strafe_Right', 20, 1, 1], back: ['Walking_Backwards', 15, 1, 1],
  jump: ['Jump_Start', 20, 0, 1], air: ['Jump_Idle', 10, 1, 1], land: ['Jump_Land', 20, 0, 1], gather: ['Spellcasting', 15, 1, 1], shoot: ['Spellcast_Shoot', 20, 0, 1], hit: ['Hit_A', 20, 0, 1], down: ['Death_A', 20, 0, 1.4],
  dodgeF: ['Dodge_Forward', 30, 0, 0.6], dodgeB: ['Dodge_Backward', 30, 0, 0.6], dodgeL: ['Dodge_Left', 30, 0, 0.6], dodgeR: ['Dodge_Right', 30, 0, 0.6],
};
const low = (P, soles, balls) => Math.min(...soles.map(([p, q, h]) => Math.min(p[1] + spin(q, [0, -h, -0.06])[1], p[1] + spin(q, [0, -h, 0.13])[1])), ...balls.map(([p, r]) => p[1] - r));
const data = [], clips = {}; let at = 0;
for (const [k, [name, rate, loop, slide]] of Object.entries(CLIPS)) {
  const long = tracks[name].long, n = Math.round(long * rate) + 1, foot = [];
  for (let f = 0; f < n; f++) {
    const W = world(pose(name, long * f / (n - 1))), D = {}, X = {};
    for (const b of NAMES) D[b] = mul(W[id(FROM[b])].q, inv(W0[id(FROM[b])].q));
    const feetK = ['.r', '.l'].map(s => { const w = W[id('foot' + s)], d = mul(w.q, inv(W0[id('foot' + s)].q)); return [w.t, d, 0.145]; });
    const clear = Math.max(0, low(W, feetK, [[W[id('hips')].t, 0.13], [W[id('head')].t, 0.33], [W[id('chest')].t, 0.13]])); // 원래 몸이 땅에서 뜬 높이
    const hip = W[id('hips')].t; X.hips = [hip[0] * 1.3 * slide, 0.82, hip[2] * 1.3 * slide];
    for (const b of NAMES) if (BODY[b][0]) X[b] = add(X[BODY[b][0]], spin(D[BODY[b][0]], BODY[b][1]));
    const drop = low(X, ['R', 'L'].map(s => [X['foot' + s], D['foot' + s], SOLE]), [[X.hips, 0.13], [add(X.head, spin(D.head, [0, 0.16, 0])), 0.2], [X.chest, 0.14]]) - clear * 1.35;
    X.hips[1] -= drop; for (const s of ['R', 'L']) X['foot' + s][1] -= drop; foot.push([X.footR, X.footL]);
    for (const v of X.hips) data.push(Math.round(v * 8192));
    for (const b of NAMES) { const q = norm(BODY[b][0] ? mul(inv(D[BODY[b][0]]), D[b]) : D[b]), s = q[3] < 0 ? -1 : 1; for (const v of q) data.push(Math.round(v * s * 32767)); }
  }
  // 땅을 디딘 발이 뒤로 가는 빠르기 = 이 움직임이 자연스러운 속도. 왼발이 가장 앞(옆)에 있는 때를 박자의 처음으로 맞춘다
  let v = 0, m = 0, lead = 0, best = -9; const ax = k === 'left' || k === 'right' ? 0 : 2, sg = k === 'right' || k === 'back' ? -1 : 1;
  if (loop) for (let f = 0; f < n - 1; f++) { for (const s of [0, 1]) { const a = foot[f][s], b = foot[f + 1][s]; if ((a[1] + b[1]) / 2 < 0.135) { const d = -(b[ax] - a[ax]) * sg * (n - 1) / long; if (d > 0.2) { v += d; m++; } } } if (foot[f][1][ax] * sg > best) { best = foot[f][1][ax] * sg; lead = f / (n - 1); } }
  clips[k] = { at, n, s: +long.toFixed(3), loop, v: m ? +(v / m).toFixed(2) : 0, lead: +lead.toFixed(3) }; at = data.length;
}
const motion = Buffer.alloc(data.length * 2); data.forEach((v, i) => motion.writeInt16LE(Math.max(-32768, Math.min(32767, v)), i * 2));

/* ---------------- 소리: 한 줄로 합쳐 16 kHz, 뮤 법칙 8비트로 줄인다. 푸는 데 코덱이 필요 없다 (iPhone Safari는 Ogg를 못 푸는 판이 있다) ---------------- */
const RATE = 16000, pcm = (f) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const mulaw = (x) => { const s = x < 0 ? 1 : 0, v = Math.log(1 + 255 * Math.min(1, Math.abs(x))) / Math.log(256); return (s << 7) | Math.min(127, Math.round(v * 127)); };
const cut = (a, from, to) => { const o = a.slice(Math.max(0, from | 0), Math.min(a.length, to | 0)); let p = 0; for (const v of o) p = Math.max(p, Math.abs(v)); const n = o.length, e = Math.min(n >> 2, 640); return Array.from(o, (v, i) => v / p * 0.95 * Math.min(1, i / 24, (n - i) / e)); };
const sounds = {}, waves = []; let wa = 0; const put = (name, a) => { sounds[name] = [wa, a.length]; for (const v of a) waves.push(mulaw(v)); wa += a.length; };
{ // 발소리: 긴 녹음에서 걸음마다 자른다
  const a = pcm(path.join(fps, 'sounds/walking.ogg')), w = 160, e = []; for (let i = 0; i + w <= a.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += a[i + k] ** 2; e.push(Math.sqrt(s / w)); }
  const top = Math.max(...e), on = []; for (let i = 0; i < e.length; i++) if (e[i] > top * 0.3 && (!on.length || i - on[on.length - 1] > 25) && (i < 4 || Math.max(...e.slice(i - 4, i)) < top * 0.12)) on.push(i);
  on.slice(0, 5).forEach((i, k) => put('step' + k, cut(a, (i - 1) * w, (i + 21) * w)));
  put('jump', cut(pcm(path.join(fps, 'sounds/jump_b.ogg')), 0, 1e9)); put('dash', cut(pcm(path.join(fps, 'sounds/jump_a.ogg')), 0, 1e9)); put('roll', cut(pcm(path.join(fps, 'sounds/jump_c.ogg')), 0, 1e9)); put('land', cut(pcm(path.join(plat, 'sounds/land.ogg')), 0, 1e9));
}
const out = `/* 주인공의 움직임과 소리 (만들어진 파일: docs/hero/import.js로 다시 만든다. 손으로 고치지 않는다)
 * 움직임: KayKit - Character Pack: Adventurers 1.0, Kay Lousberg (www.kaylousberg.com), CC0 1.0
 * 소리: Kenney Starter Kit FPS / 3D Platformer, Kenney (www.kenney.nl), CC0 1.0
 * 자세한 출처와 줄인 방법은 docs/HERO.md
 */
(function (root) {
  root.HeroMotion = {
    rig: ${JSON.stringify(BODY)},
    clips: ${JSON.stringify(clips)},
    rate: ${RATE}, sounds: ${JSON.stringify(sounds)},
    motion: '${motion.toString('base64')}',
    waves: '${Buffer.from(waves).toString('base64')}',
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(__dirname, '../../hero-motion.js'), out);
console.log(clips, sounds, '움직임', motion.length, 'B  소리', waves.length, 'B  파일', out.length, 'B');
