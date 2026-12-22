'use strict';
/* 물리 코어 회귀 테스트 (Node, 의존성 없음): house.wasm의 결과를 저장된 기준값(docs/baseline/core.*)과 비교한다.
     node docs/regression.test.js
     node docs/regression.test.js --record /기준본/폴더    기준값 다시 저장 (JS 덩어리 강체가 남아 있던 babf763 폴더가 필요하다)
   시나리오는 Rust ↔ JS 패리티 테스트와 같다: 집 110블록 300스텝, 탑 12블록 120스텝, 들판 441블록 60스텝.
   여기에 가르기 덩어리 강체의 궤적을 더했다. 허용 오차 1e-6. 하나라도 넘으면 0이 아닌 코드로 끝난다. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const store = require('./baseline/store.js');
const REC = process.argv[2] === '--record' ? path.resolve(process.argv[3]) : null;
const ROOT = REC || path.join(__dirname, '..');
const DT = 1 / 60, SEED = 20261128, NF = 17;

function fail(msg) { console.error('FAIL: ' + msg); process.exit(1); }
function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---- 1) 코어 시나리오 ---- */
const CORE = [
  { name: 'house', kind: 1, steps: 300, moved: 10, rotated: 3, script: [
    { at: 60, type: 'explode', a: [0, 1, 0, 4, 8] }, { at: 120, type: 'knockback', a: [1, 0.2, 0.3, 5] },
    { at: 180, type: 'erupt', a: [4.5, -0.5, 3, 7] }, { at: 240, type: 'impulse' }] },
  { name: 'tower', kind: 0, steps: 120, moved: 1, rotated: 0, script: [{ at: 60, type: 'impulse' }] },
  { name: 'field441', kind: 2, steps: 60, moved: 10, rotated: 0, script: [{ at: 30, type: 'explode', a: [0, 1, 0, 6, 9] }] },
];
function grab(e) {
  const n = e.blockCount(), a = new Float64Array(n * NF);
  for (let i = 0; i < n; i++) for (let f = 0; f < NF; f++) a[i * NF + f] = e.blockGet(i, f) + 0;
  return a;
}
function runCore(e, sc) {
  const points = [], h = [1, 2], rand = lcg(SEED + sc.kind);
  const point = (at, keep) => { const s = grab(e); store.hashStep(h, s); if (keep) points.push({ at, hash: store.hex(h), data: s }); return s; };
  e.layout(sc.kind);
  const start = point('init', true);
  let last = start;
  for (let step = 0; step < sc.steps; step++) {
    for (const ev of sc.script) {
      if (ev.at !== step) continue;
      if (ev.type === 'impulse') { const i = Math.floor(rand() * e.blockCount()), vx = (rand() - 0.5) * 8, vy = 2 + rand() * 5, vz = (rand() - 0.5) * 8; e.impulse(i, vx, vy, vz); }
      else e[ev.type](...ev.a);
    }
    e.step(DT);
    last = point(step + 1, (step + 1) % 10 === 0);
  }
  let moved = 0, rotated = 0;
  for (let i = 0; i < e.blockCount(); i++) {
    if ([0, 1, 2].some(k => Math.abs(last[i * NF + k] - start[i * NF + k]) > 0.05)) moved++;
    if (Math.abs(last[i * NF + 6] - 1) > 0.001) rotated++;
  }
  // 아무것도 움직이지 않은 시나리오는 검사가 비어 있는 것이다
  if (moved < sc.moved) fail(`${sc.name}: 움직인 블록 ${moved}개`);
  if (rotated < sc.rotated) fail(`${sc.name}: 회전한 블록 ${rotated}개`);
  e.reset();
  point('reset', true);
  return { name: sc.name, cols: NF, points };
}

/* ---- 2) 가르기 덩어리 강체 ---- */
// 기준값을 저장할 때만 입력을 만든다. 입력도 기준값과 함께 저장해, 뒤의 구현이 똑같은 입력을 받는다
function bodyInputs(C) {
  const rnd = lcg(SEED), rr = (a, b) => a + (b - a) * rnd(), out = [];
  const col = (y0, y1) => { const parts = [], verts = []; for (let y = y0; y < y1; y++) { parts.push({ m: 1, c: [0, y + 0.5, 0], h: [1, 0.5, 1] }); for (const X of [-1, 1]) for (const Y of [y, y + 1]) for (const Z of [-1, 1]) verts.push([X, Y, Z]); } return { parts, verts }; };
  const face = (y) => [[-1, y, -1], [1, y, -1], [1, y, 1], [-1, y, 1]], O = [0, 0, 0];
  const top = { n: [0, 1, 0], o: [0, 5, 0], lower: face(5), upper: face(5) };
  out.push({ name: '받침 위 정지', ...col(5, 9), sup: top, V: O, W: O });
  out.push({ name: '밀려서 낙하', ...col(5, 9), sup: top, V: [2.4, 0, 0], W: O });
  out.push({ name: '벌어진 뒤 정지', ...col(0, 2), sup: null, V: [2.1, 0, 0], W: [0, 0, -0.55] });
  for (let k = 0; k < 30; k++) {
    // 기울어진 평면으로 자른 기둥의 위쪽: 가르기 장면과 같은 종류의 입력
    const hx = rr(0.4, 2), hz = rr(0.4, 2), y = rr(1.5, 7), H = rr(1.5, 4), tilt = rr(0, 1.1), yaw = rr(0, 6.28);
    const n = C.norm([Math.sin(tilt) * Math.cos(yaw), Math.cos(tilt), Math.sin(tilt) * Math.sin(yaw)]);
    const src = C.boxPolys(hx, H, hz).map(f => ({ v: f.v.map(p => [p[0], p[1] + y + H * 0.5, p[2]]), cap: false }));
    const r = C.split(src, n, C.dot(n, [0, y, 0]));
    if (!r) continue;
    const parts = [], cnt = 2 + Math.floor(rnd() * 8), b = C.bounds(r.pos);
    for (let i = 0; i < cnt; i++) { const lo = b.lo[1] + (b.hi[1] - b.lo[1]) * i / cnt, hi = b.lo[1] + (b.hi[1] - b.lo[1]) * (i + 1) / cnt; parts.push({ m: rr(0.2, 3), c: [rr(-0.3, 0.3) * hx, (lo + hi) / 2, rr(-0.3, 0.3) * hz], h: [hx, (hi - lo) / 2, hz] }); }
    out.push({ name: '무작위 ' + k, parts, verts: C.uniqueVerts(r.pos), sup: k % 5 === 4 ? null : { n, o: [0, y, 0], lower: r.section, upper: r.section }, V: [rr(-2, 2), rr(-1, 0), rr(-2, 2)], W: k % 3 ? O : [rr(-1, 1), rr(-1, 1), rr(-1, 1)] });
  }
  return out;
}
// make(입력) → { step(h) → 0|1|2, get() → [X3, Q4, V3, W3, impact] }
function runBodies(inputs, make) {
  return inputs.map(inp => {
    const b = make(inp), points = [], h = [1, 2];
    let r = 0, n = 0;
    const point = (at, info) => points.push({ at, hash: store.hex(h), info, data: Float64Array.from(b.get(), x => x + 0) });
    while (!r && n < 960) { r = b.step(1 / 120); n++; store.hashStep(h, Float64Array.from(b.get(), x => x + 0)); if (n % 40 === 0 && !r) point(n); }
    point('끝', { result: r, steps: n });
    return { name: inp.name, cols: 14, input: inp, points };
  });
}
// 저장된 입력을 게임과 같은 길로 넣는다: 조각을 등록하고 → 덩어리로 묶고 → 한 스텝씩 움직인다
function rustBodies(e) {
  return (inp) => {
    e.clearPieces();
    inp.parts.forEach((p, i) => { const at = [...p.c, 0, 0, 0, 1]; e.setPiece(i, [...at, ...p.h, p.m, 1, 1, 1, ...at, 0, 0, 0, 0, 0, 0]); });
    const id = e.newChunk(inp.parts.map((p, i) => i), inp.verts, inp.sup, inp.V, inp.W);
    return { step: (h) => { e.stepChunks(h); return e.chunkGet(id, 14); }, get: () => Array.from({ length: 14 }, (_, f) => e.chunkGet(id, f)) };
  };
}
// 기준값을 저장할 때만 쓴다: babf763의 index.html에 있던 JS 강체
function jsBodies(dir) {
  const m = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/\/\* CLEAVE-CORE-BEGIN[\s\S]*?\*\/([\s\S]*?)\/\* CLEAVE-CORE-END \*\//);
  const C = new Function(m[1] + '\nreturn CleaveCore;')(), result = { fly: 0, impact: 1, rest: 2 };
  return { C, make: (i) => { const b = C.makeBody(i.parts, i.verts, i.sup, i.V, i.W); return { step: (h) => result[C.stepBody(b, h)], get: () => [...b.X, ...b.Q, ...b.V, ...b.W, b.impact] }; } };
}

(async () => {
  const file = path.join(ROOT, 'house.wasm'), bytes = fs.readFileSync(file);
  const { makeFacade, EXPECTED } = require(path.join(ROOT, 'wasm-core.js'));
  if (bytes.toString('hex', 0, 4) !== '0061736d') fail('house.wasm에 WASM 머리말이 없음');
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const e = makeFacade(instance.exports);
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');

  if (REC) {
    const core = CORE.map(s => runCore(e, s)), js = jsBodies(ROOT), bodies = runBodies(bodyInputs(js.C), js.make);
    const meta = { commit: 'babf76377a51bf37ed611fc244f62ec7692cc06e', wasm: sha, node: process.version, tolerance: store.TOL };
    console.log('저장', store.save('core', meta, core), store.save('body', meta, bodies), '강체 결과', bodies.map(b => b.points.at(-1).info.result).join(''));
    return;
  }

  // 파사드: 잘못된 모듈은 거부하고, 범위 밖 읽기는 0이다
  if (e.mode !== 'RUST_WASM') fail('엔진 이름 ' + e.mode);
  let rejected = 0;
  try { makeFacade({ ...instance.exports, tw_abi_version: () => 99 }); } catch { rejected++; }
  for (const name of EXPECTED) try { makeFacade({ ...instance.exports, [name]: undefined }); } catch { rejected++; }
  if (rejected !== EXPECTED.length + 1) fail(`파사드가 잘못된 모듈을 받아들임 (${rejected}/${EXPECTED.length + 1})`);
  if (e.blockGet(99999, 0) !== 0 || e.blockGet(0, 99) !== 0) fail('범위 밖 읽기는 0이어야 한다');

  let bad = 0;
  const report = (label, list) => {
    const s = { worst: 0, values: 0, same: 0, total: 0 };
    for (const r of list) { for (const f of r.fails) { bad++; console.error('FAIL: ' + f); } s.worst = Math.max(s.worst, r.worst); s.values += r.values; s.same += r.same; s.total += r.total; }
    console.log(`${label}: 비교 ${s.values}개 값, 최대 차이 ${s.worst}, 매 스텝 누적 해시 일치 ${s.same}/${s.total}`);
  };
  const base = store.load('core');
  for (const sc of CORE) report(sc.name, [store.compare(base.scenarios.find(b => b.name === sc.name), runCore(e, sc))]);
  const body = store.load('body');
  const now = runBodies(body.scenarios.map(s => s.input), rustBodies(e));
  report(`덩어리 강체 ${now.length}개`, body.scenarios.map((b, i) => store.compare(b, now[i])));
  if (bad) fail(`${bad}건이 기준값과 다름`);
  console.log(`기준값과 일치 (허용 오차 ${store.TOL}, house.wasm ${bytes.length} B ${sha.slice(0, 8)}…, export ${EXPECTED.length}개)`);
})().catch(err => fail(err.stack || String(err)));
