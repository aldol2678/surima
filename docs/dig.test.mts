/* 땅 파임의 규칙과 물리 코어의 높이 지도. 화면 없이 본다: node docs/dig.test.mts
 * 같은 셈을 네이티브 Rust(rust-core/src/terrain.rs의 시험)와 여기의 WASM이 따로 하고, 지문이 같은지 견준다. */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import Core from '../wasm-core.js';
import D, { type Dig, type Keep, type Zone } from '../src/dig-rules.ts';
import CR from '../workshop-rules.js';
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const { exports: x } = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(import.meta.dirname, '../house.wasm'))), {});
const fresh = () => { const w = (Core as any).makeFacade(x); w.clearDig(); w.digDirty(); return w; };
const GOLDEN = 0x1E39BBE9; // terrain.rs의 GOLDEN과 같은 값
function rng(s: number) { return () => (s = s * 48271 % 2147483647) / 2147483647; }
function storm(w: any, times: number, seed: number, wide: number, keep: Keep[]) {
  const g = rng(seed);
  for (let i = 0; i < times; i++) {
    const ax = (g() - 0.5) * wide, az = (g() - 0.5) * wide, r = 0.5 + g() * 4.5, deep = g() * 1.6 - 0.35, lx = (g() - 0.5) * 4, lz = (g() - 0.5) * 4, line = g() < 0.3 ? 1 : 0, kind = Math.floor(g() * 5), rim = g(), soot = g(), worn = g();
    w.dig({ ax, az, bx: ax + lx * line, bz: az + lz * line, r, deep, most: 1.25, rim, kind, soot, sootR: r * 1.4, worn, wornR: r * 1.6 }, keep);
  }
}

test('네이티브 Rust와 WASM이 만든 땅의 지문이 같다', () => { const w = fresh(); storm(w, 300, 2026, 40, [[2, 2, 1.5]]); assert.equal(w.digHash() >>> 0, GOLDEN, '0x' + (w.digHash() >>> 0).toString(16)); });
test('무작위 폭발 10,000번 뒤 모든 칸: 이웃한 두 점의 차이가 0.5 m를 넘지 않고, 1.25 m보다 깊지 않다', () => {
  const w = fresh(); storm(w, 10000, 7, 60, []); assert.ok(w.digSteepest() <= 32, w.digSteepest() + ''); let low = 0, worst = 0, dots = 0;
  for (let z = -40; z <= 40; z += 0.25) for (let q = -40; q <= 40; q += 0.25) { const h = w.digHeight(q, z); low = Math.min(low, h); worst = Math.max(worst, Math.abs(h - w.digHeight(q + 0.25, z)), Math.abs(h - w.digHeight(q, z + 0.25))); dots++; }
  assert.ok(worst <= 0.5 && low >= -1.25, worst + ' ' + low); console.log(`      ${dots}점, 가장 큰 차이 ${worst} m, 가장 깊은 곳 ${-low} m`);
});
test('메우면 처음의 평평한 땅과 비트까지 같다. 조금씩 메워도 끝은 같다', () => {
  const w = fresh(), flat = w.digHash(); storm(w, 40, 5, 30, []); assert.notEqual(w.digHash(), flat); w.clearDig(); assert.equal(w.digHash(), flat); assert.equal(w.digCount(), 0); assert.equal(w.digHeight(1, 1), 0);
  storm(w, 40, 5, 30, []); let k = 0; while (w.digCount() && k++ < 500) { w.healDig(1); assert.ok(w.digSteepest() <= 32); } assert.equal(w.digHash(), flat); assert.ok(k * D.T.heal < 200, k + '');
});

const plan = (prop: string, form = 'erupt') => ({ c: 1, plan: (CR as any).compile((CR as any).recipe(prop, form)) }), HIT = { x: 0, y: 0.05, z: 0 }, one = (prop: string, r = 2.7, size = 1) => D.scars(plan(prop, 'bolt'), HIT, r, size, { x: 0, z: 1 });
const cut = (prop: string, r = 2.7) => { const w = fresh(); for (const d of one(prop, r)) w.dig(d, []); return w; };
test('주문마다 남기는 것이 다르다: 불은 그을린 구덩이, 바위는 길쭉한 홈, 물은 얕은 진흙, 용암은 솟은 검은 돌, 바람은 누운 풀', () => {
  const kind = (w: any, q = 0, z = 0) => w.digLook(q, z) >> 16, soot = (w: any, q = 0, z = 0) => w.digLook(q, z) >> 8 & 255, worn = (w: any, q = 0, z = 0) => w.digLook(q, z) & 255;
  const fire = cut('fire'); assert.ok(fire.digHeight(0, 0) < -0.4); assert.ok(soot(fire) > 150 && soot(fire, 1.5, 0) > 100);
  const rock = cut('earth'); assert.ok(rock.digHeight(0, -0.8) < -0.4 && rock.digHeight(0, -0.8) < rock.digHeight(1.1, -0.8) - 0.35); assert.equal(soot(rock), 0); assert.ok(rock.digHeight(0, 2) < 0, '굴러간 자국');
  const water = cut('water'); assert.equal(kind(water), D.KIND.mud); assert.ok(water.digHeight(0, 0) < -0.08 && water.digHeight(0, 0) > -0.4);
  const lava = cut('lava'); assert.equal(kind(lava), D.KIND.lava); assert.ok(lava.digHeight(0, 0) > 0.15);
  for (const p of ['wind', 'storm']) { const w = cut(p); assert.equal(w.digHeight(0, 0), 0, p); assert.ok(worn(w) > 100); assert.equal(soot(w) > 100, p === 'storm'); }
});
test('모든 속성: 1.25 m를 넘지 않고, 허공에서 터지면 남기지 않으며, 작은 조각은 더 얕다', () => {
  for (const id of Object.keys((CR as any).PROPS)) { assert.ok(D.WAYS[id], id + '의 흔적이 정해지지 않음'); for (const r of [0.8, 2.7, 9]) for (const d of one(id, r)) assert.ok(d.deep <= D.T.deep && d.most === D.T.deep && d.r <= 5); assert.deepEqual(D.scars(plan(id, 'bolt'), { x: 0, y: 6, z: 0 }, 2.7, 1, null), []); }
  assert.ok(one('fire', 2.7, 0.4)[0].deep < one('fire')[0].deep);
  const big = fresh(); for (let i = 0; i < 12; i++) for (const d of one('fire', 10)) big.dig(d, []); assert.equal(big.digHeight(0, 0), -1.25);
});
test('마지막 유성의 분화구: 완전히 충전하면 반지름 14 m에 깊이 11 m다. 덜 충전하면 좁은 만큼 얕고, 튀는 조각은 남기지 않는다', () => {
  const hole = (r: number, size = 1) => D.scars({ c: 1, plan: { prop: 'lava', look: 'lava', form: 'erupt', crater: true } } as any, { x: 0, y: 0.4, z: 0 }, r, size, null), w = fresh(); assert.equal(hole(14, 0.5).length, 0);
  for (const d of hole(14)) w.dig(d, []); assert.equal(w.digHeight(0, 0), -11); assert.ok(w.digHeight(13, 0) < -0.5 && Math.abs(w.digHeight(15, 0)) < 0.5); assert.ok(w.digSteepest() <= 32); assert.ok(Math.abs(w.digHeight(24, 0)) < 0.01, '바깥은 그대로다');
  const less = fresh(); for (const d of hole(8.25)) less.dig(d, []); assert.ok(less.digHeight(0, 0) < -6 && less.digHeight(0, 0) > -7); assert.equal(less.digHeight(9.5, 0) < -0.1, false); assert.equal(D.T.deep, 1.25, '다른 주문의 한도는 그대로다');
});
test('파이지 않는 자리: 닫힌 땅과 서 있는 물건의 밑은 높이도 겉면도 그대로다. 구역의 크기에 매이지 않는다', () => {
  for (const at of [0, 5000]) { // 아주 먼 구역에서도 같다
    const w = fresh(), zone: Zone = { closed: (q) => q > at + 1, solids: () => ({ list: [[at - 2, 0, 0.6, 3]] }) }, d: Dig = { ...one('fire', 5)[0], ax: at, bx: at }; w.dig(d, D.keeps(zone, d, [[at, 2, 0.7]]));
    assert.ok(w.digHeight(at, 0) < -0.3); for (let z = -4; z <= 4; z += 0.5) for (let q = 1.5; q < 5; q += 0.5) assert.equal(w.digHeight(at + q, z), 0); assert.equal(w.digHeight(at - 2, 0), 0); assert.equal(w.digHeight(at, 2), 0); assert.ok(w.digSteepest() <= 32);
  }
});
test('빠진 적: 0.3 m까지는 그대로, 1.25 m에서 절반. 진흙에서는 얕아도 느리다', () => {
  assert.equal(D.slow(0, 0), 1); assert.equal(D.slow(-0.3, 0), 1); assert.ok(Math.abs(D.slow(-1.25, 0) - 0.5) < 1e-9); assert.ok(D.slow(-0.8, 0) < 1 && D.slow(-0.8, 0) > 0.5); assert.equal(D.slow(-0.1, D.KIND.mud << 16), 0.6); assert.equal(D.slow(0.4, D.KIND.lava << 16), 1);
});
test('겨누기: 평평하면 예전 식 그대로, 구덩이에서는 바닥까지 내려간다', () => {
  const o = { x: 0, y: 1.6, z: -6 }, l = Math.hypot(1.6, 6), d = { x: 0, y: -1.6 / l, z: 6 / l }; assert.equal(D.meet(null, o, d, 0.05, 60), (0.05 - o.y) / d.y); const t = D.meet(() => 0, o, d, 0, 60); assert.ok(Math.abs(t - l) < 0.02);
  const pit = (_: number, z: number) => Math.abs(z) < 3 ? -1 : 0, q = D.meet(pit, o, d, 0, 60); assert.ok(o.z + d.z * q > 2.9 && o.z + d.z * q < 3.1, '구덩이의 먼 벽에 닿는다');
});
test('알돌이 정한 둘: 마을에 돌아갈 때 메우고, 가장 깊은 곳은 1.25 m다', () => { assert.equal(D.T.fill, 'home'); assert.equal(D.T.deep, 1.25); });
const heap = (w: any, prop: string, form: string, times = 1, at = { x: 0, z: 0 }, r = form === 'wall' ? 1.6 : 1.7) => { for (let i = 0; i < times; i++) for (const d of D.scars(plan(prop, form), { x: at.x, y: 0.5, z: at.z }, r, form === 'wall' ? 0.5 : 1, { x: 0, z: 1 }, w.digHeight(at.x, at.z))) w.dig(d, []); return w; };
test('쌓기: 흙의 솟음·벽·회오리는 평지에 쌓고, 던지는 흙은 여전히 판다. 다른 속성은 쌓지 않는다', () => {
  for (const id of Object.keys(D.HEAP)) { for (const f of ['erupt', 'wall', 'whirl']) { const w = heap(fresh(), id, f); assert.ok(w.digHeight(0, 0) > 0.1 && w.digHeight(0, 0) < 0.8, id + f + w.digHeight(0, 0)); assert.equal(w.digLook(0, 0) >> 16, D.KIND.dirt); } assert.equal(D.heapOf(plan(id, 'bolt').plan), 0); assert.equal(D.heapOf(plan(id, 'blade').plan), 0); }
  assert.ok(heap(fresh(), 'earth', 'erupt').digHeight(0, 0) > 0.4); assert.ok(cut('earth').digHeight(0, -0.8) < -0.4);
  for (const id of Object.keys((CR as any).PROPS)) if (!D.HEAP[id]) assert.equal(D.heapOf(plan(id).plan), 0, id);
  const w = heap(fresh(), 'earth', 'wall'); assert.ok(w.digHeight(1.5, 0) > 0.3 && w.digHeight(-1.5, 0) > 0.3 && w.digHeight(0, 1.3) < 0.1, '벽은 옆으로 길다');
});
test('쌓기: 아무리 거듭해도 1.25 m를 넘지 않고, 흘러내리는 규칙은 같다', () => {
  for (const f of ['erupt', 'wall', 'whirl']) { const w = heap(fresh(), 'dense-earth', f, 30); let top = 0; for (let z = -8; z <= 8; z += 0.25) for (let q = -8; q <= 8; q += 0.25) top = Math.max(top, w.digHeight(q, z)); assert.equal(top, D.T.heap.high, f); assert.ok(w.digSteepest() <= 32); }
  const w = heap(fresh(), 'lava', 'erupt', 30); assert.ok(w.digHeight(0, 0) <= D.T.heap.high && w.digSteepest() <= 32);
});
test('메우기: 불꽃탄이 판 구덩이는 흙 솟음 두 번이면 평평하고, 평평해질 때까지는 솟지 않는다', () => {
  const w = cut('fire', 4.5), deep = w.digHeight(0, 0); assert.ok(deep < -0.7); heap(w, 'earth', 'erupt'); assert.ok(w.digHeight(0, 0) > deep + 0.4 && w.digHeight(0, 0) <= 0); let n = 1; while (w.digHeight(0, 0) < -D.T.heap.pit && n++ < 9) heap(w, 'earth', 'erupt'); assert.ok(n <= 2, n + ''); heap(w, 'earth', 'erupt'); assert.ok(w.digHeight(0, 0) > 0.3, '그다음부터 쌓인다');
  const m = fresh(); heap(m, 'earth', 'erupt', 5); assert.equal(m.digHeight(0, 0), 1.25); for (const d of one('fire', 4.5)) m.dig(d, []); assert.ok(m.digHeight(0, 0) < 0.8, '쌓은 흙도 다시 파인다'); m.clearDig(); assert.equal(m.digHeight(0, 0), 0);
});
test('쌓기의 값은 제안이다. 한곳(T.heap)에 있다', () => { assert.equal(D.T.heap.high, 1.25); assert.ok(D.T.heap.rise > 0 && D.T.heap.fill > 0); });
console.log(n + '가지 확인');
