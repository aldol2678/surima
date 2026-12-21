'use strict';
// 가르기(Cleave) 절단 코어 단위 테스트. index.html의 CLEAVE-CORE 구간을 그대로 잘라 실행한다.
// Plain node, no dependencies. 하나라도 어긋나면 0이 아닌 코드로 끝난다.
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const m = html.match(/\/\* CLEAVE-CORE-BEGIN[\s\S]*?\*\/([\s\S]*?)\/\* CLEAVE-CORE-END \*\//);
if (!m) { console.error('FAIL: CLEAVE-CORE 구간을 찾지 못함'); process.exit(1); }
const C = new Function(m[1] + '\nreturn CleaveCore;')();

let checks = 0;
function ok(cond, msg) { checks++; if (!cond) { console.error('FAIL: ' + msg); process.exit(1); } }
let seed = 20261128;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const key = (p) => p.map(x => (Math.abs(x) < 5e-7 ? 0 : x).toFixed(6)).join();

// 닫힌 면: 모든 유향 변의 반대 방향 변이 정확히 하나씩 있어야 한다
function closed(polys) {
  const e = new Map();
  for (const f of polys) for (let i = 0; i < f.v.length; i++) {
    const a = key(f.v[i]), b = key(f.v[(i + 1) % f.v.length]);
    if (a === b) continue;
    e.set(a + '|' + b, (e.get(a + '|' + b) || 0) + 1);
  }
  for (const [k, n] of e) { const [a, b] = k.split('|'); if ((e.get(b + '|' + a) || 0) !== n) return false; }
  return true;
}
// 이십면체 (나뭇잎·바위와 같은 종류의 입력)
function icosa(r) {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(v => C.norm(v).map(x => x * r));
  const I = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  return C.triPolys(V.flat(), I);
}

// 1) 무작위 절단 3,000회: 부피 보존, 폐곡면, 캡 존재·방향·평면 위, 각 쪽이 평면을 넘지 않음
let worstVol = 0, cuts = 0, miss = 0;
for (let i = 0; i < 3000; i++) {
  const src = i % 3 === 2 ? icosa(rr(0.3, 2)) : C.boxPolys(rr(0.05, 1.5), rr(0.05, 1.5), rr(0.05, 1.5));
  const n = C.norm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]), d = rr(-0.6, 0.6), V = C.volume(src);
  const r = C.split(src, n, d);
  const s = C.uniqueVerts(src).map(p => C.dot(n, p) - d), crosses = Math.min(...s) < -1e-4 && Math.max(...s) > 1e-4;
  if (!r) { miss++; ok(!crosses, `#${i}: 평면이 가로지르는데 잘리지 않음`); continue; }
  cuts++;
  const a = C.volume(r.neg), b = C.volume(r.pos);
  worstVol = Math.max(worstVol, Math.abs(a + b - V) / V);
  ok(a > 0 && b > 0, `#${i}: 음의 부피`);
  ok(Math.abs(a + b - V) / V < 1e-6, `#${i}: 부피 불일치 ${a}+${b} != ${V}`);
  ok(closed(r.neg) && closed(r.pos), `#${i}: 열린 면이 있음`);
  for (const [half, sg] of [[r.neg, 1], [r.pos, -1]]) {
    const caps = half.filter(f => f.cap);
    ok(caps.length === 1, `#${i}: 캡 개수 ${caps.length}`);
    for (const p of caps[0].v) ok(Math.abs(C.dot(n, p) - d) < 2e-6, `#${i}: 캡 꼭짓점이 평면을 벗어남`);
    const c = caps[0].v; let nn = [0, 0, 0];
    for (let k = 0; k < c.length; k++) { const q = C.cross(c[k], c[(k + 1) % c.length]); nn = nn.map((x, j) => x + q[j]); }
    ok(C.dot(nn, n) * sg > 0, `#${i}: 캡이 안쪽을 봄`);
    for (const p of C.uniqueVerts(half)) ok((C.dot(n, p) - d) * sg < 2e-6, `#${i}: 조각이 평면을 넘음`);
  }
  // 잘린 조각을 다시 잘라도 성립 (중첩 절단)
  const n2 = C.norm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]), bb = C.bounds(r.neg), mid = bb.lo.map((x, k) => (x + bb.hi[k]) / 2), r2 = C.split(r.neg, n2, C.dot(n2, mid));
  if (r2) { ok(Math.abs(C.volume(r2.neg) + C.volume(r2.pos) - a) / V < 1e-6, `#${i}: 중첩 절단 부피`); ok(closed(r2.neg) && closed(r2.pos), `#${i}: 중첩 절단이 열림`); }
}
console.log(`split: 절단 ${cuts}회(비껴감 ${miss}회), 부피 상대오차 최대 ${worstVol.toExponential(2)}, 폐곡면·캡 이상 없음`);
ok(cuts > 1500, '절단 표본 부족');

// 2) 물리 상자: 비스듬히 잘린 위아래 상자가 절단 축에서 겹치지 않는다 (겹치면 코어가 튕겨 낸다)
let worstOv = -1, naive = 0, boxes = 0;
for (let i = 0; i < 4000; i++) {
  const h = [rr(0.2, 1.5), rr(0.2, 1.5), rr(0.2, 1.5)], src = C.boxPolys(...h), n = C.norm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]);
  let ax = 0; for (let k = 1; k < 3; k++) if (Math.abs(n[k]) * h[k] > Math.abs(n[ax]) * h[ax]) ax = k;
  const reach = n.reduce((s, x, k) => s + Math.abs(x) * h[k], 0), r = C.split(src, n, rr(-0.95, 0.95) * reach); if (!r) continue;
  const [A, B] = C.fitPair(r.neg, r.pos, ax, n[ax] >= 0 ? 1 : -1, 1), a = C.bounds(r.neg), b = C.bounds(r.pos);
  boxes++;
  worstOv = Math.max(worstOv, (A.h[ax] + B.h[ax] - Math.abs(A.c[ax] - B.c[ax])) / (2 * h[ax]));
  naive += (Math.min(a.hi[ax], b.hi[ax]) - Math.max(a.lo[ax], b.lo[ax])) / (2 * h[ax]);
  for (const q of [A, B]) for (let k = 0; k < 3; k++) ok(q.h[k] > 0.005 && Math.abs(q.c[k]) + q.h[k] <= h[k] + 0.016, `#${i}: 상자가 원본을 벗어나거나 뒤집힘`);
}
ok(worstOv < 1e-9, `상자 겹침 ${worstOv}`);
console.log(`fitPair: ${boxes}쌍, 절단 축 겹침 최대 ${worstOv.toExponential(1)} (그냥 감싼 상자는 평균 ${(naive / boxes * 100).toFixed(0)}% 겹침)`);

// 3) 덩어리 강체
const col = (y0, y1, x = 0) => { const parts = [], verts = []; for (let y = y0; y < y1; y++) { parts.push({ m: 1, c: [x, y + 0.5, 0], h: [1, 0.5, 1] }); for (const X of [-1, 1]) for (const Y of [y, y + 1]) for (const Z of [-1, 1]) verts.push([x + X, Y, Z]); } return { parts, verts }; };
const face = (y, x = 0) => [[x - 1, y, -1], [x + 1, y, -1], [x + 1, y, 1], [x - 1, y, 1]];
function run(b, T) { let t = 0; const E = []; while (t < T) { const r = C.stepBody(b, C.SUBSTEP); t += C.SUBSTEP; for (const v of b.X.concat(b.V, b.Q)) ok(Number.isFinite(v), '강체 상태가 유한하지 않음'); E.push(b.X[1]); if (r !== 'fly') return { r, t, E }; } return { r: 'fly', t, E }; }
{ // 받침 위에 가만히 놓인 덩어리는 미끄러지거나 가라앉지 않는다
  const { parts, verts } = col(5, 9), b = C.makeBody(parts, verts, { n: [0, 1, 0], o: [0, 5, 0], lower: face(5), upper: face(5) }, [0, 0, 0], [0, 0, 0]);
  const q = run(b, 3); ok(q.r === 'rest', '정지 덩어리: ' + q.r); ok(Math.hypot(b.X[0], b.X[1] - 7, b.X[2]) < 0.03, '정지 덩어리가 움직임 ' + b.X);
}
{ // 옆으로 밀린 덩어리는 받침을 벗어나며 기울고 땅에 부딪힌다. 받침 위에 있는 동안은 받침을 뚫지 않는다
  const { parts, verts } = col(5, 9), b = C.makeBody(parts, verts, { n: [0, 1, 0], o: [0, 5, 0], lower: face(5), upper: face(5) }, [2.4, 0, 0], [0, 0, 0]);
  let low = 9; while (b.sup && b.X[0] < 0.9) { C.stepBody(b, C.SUBSTEP); low = Math.min(low, b.X[1]); }
  ok(low > 6.95, '받침을 뚫고 내려감 ' + low);
  const q = run(b, 6); ok(q.r === 'impact', '낙하 결과: ' + q.r); ok(b.X[0] > 1, '밀린 방향으로 떨어지지 않음'); ok(Math.abs(b.Q[2]) > 0.1, '기울지 않고 떨어짐');
}
{ // 비스듬한 절단면(30°): 밀지 않아도 아래쪽으로 미끄러진다
  const n = C.norm([Math.sin(Math.PI / 6), Math.cos(Math.PI / 6), 0]), src = C.boxPolys(1, 3, 1).map(f => ({ v: f.v.map(p => [p[0], p[1] + 6, p[2]]), cap: false }));
  const r = C.split(src, n, C.dot(n, [0, 6, 0])), vs = C.uniqueVerts(r.pos), bb = C.bounds(r.pos), c = bb.lo.map((x, k) => (x + bb.hi[k]) / 2);
  const b = C.makeBody([{ m: 1, c, h: bb.hi.map((x, k) => (x - bb.lo[k]) / 2) }], vs, { n, o: [0, 6, 0], lower: r.section, upper: r.section }, [0, 0, 0], [0, 0, 0]);
  const q = run(b, 6); ok(q.r === 'impact' && b.X[0] > c[0] + 0.8, '비탈 미끄러짐 실패 ' + q.r + ' ' + b.X);
}
{ // 땅을 딛고 벌어지는 덩어리는 넘어가지 않고 멈춘다 (수직 절단)
  const { parts, verts } = col(0, 2), b = C.makeBody(parts, verts, null, [2.1, 0, 0], [0, 0, -0.55]);
  const q = run(b, 4); ok(q.r === 'rest', '벌어진 덩어리: ' + q.r); ok(b.X[0] > 0.15 && b.X[0] < 1.5, '이동 거리 ' + b.X[0]); ok(Math.min(...q.E) > 0.9, '땅에 파묻힘');
}
console.log('stepBody: 정지·미끄러짐 후 낙하·비탈·지면 벌어짐 모두 기대대로');
console.log(`ALL PASS (${checks} checks)`);
