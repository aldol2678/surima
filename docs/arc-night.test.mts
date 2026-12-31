/* 바닥 없는 밤의 연출 규칙(src/arc-night-rules.ts, src/arc-night-act.ts)을 화면 없이 확인한다: node --test docs/arc-night.test.mts
 * 그림이 제대로 그려지는지, 게임의 시계와 맞는지는 arc-night.e2e.mts가 본다. */
import assert from 'node:assert/strict';
import test from 'node:test';
import Act from '../src/arc-night-act.ts';
import R from '../src/arc-night-rules.ts';
import N from '../src/night-rules.ts';
import type { Grade } from '../src/arc-meteor-rules.ts';
import type { Stage } from '../src/arc-night-rules.ts';

const { T, GRADES } = R, hill = (x: number, z: number): number => 2 * Math.sin(x / 9) + z / 30, GRADE = ['low', 'mid', 'high'] as Grade[];
const make = (o: { r?: number; dist?: number; grade?: Grade; turn?: number; seed?: number } = {}): Stage => { const d = o.dist ?? 22, a = o.turn ?? 0.4, from = { x: 5, y: hill(5, 40) + 1.35, z: 40 }, x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d; return R.stage({ seed: o.seed ?? 7, grade: o.grade ?? 'high', from, target: { x, y: hill(x, z), z }, r: o.r ?? 14, ground: hill }); };
const ALL = GRADE.flatMap(grade => [4, 22, 40].flatMap(dist => [2.5, 8.25, 14].map(r => make({ grade, dist, r, turn: dist })))), size = (s: Stage, t: number): number => { const j = Act.jolt(s, t); return Math.abs(j.pitch) + Math.abs(j.yaw) + Math.abs(j.roll); };

test('시각: 판정의 때를 그대로 쓴다. 점화 → 흡입 → 압축 → 방출 → 여운이 차례로 오고, 압축은 1초다', () => {
  assert.deepEqual([T.pull, T.shut, T.burst], [N.T.pull, N.T.shut, N.T.burst]); const order = [T.snuff[0], T.open, T.pull, T.snuff[1], T.shut, T.close, T.burst, T.home, T.day, T.rest, T.end]; assert.deepEqual(order, [...order].sort((a, b) => a - b)); assert.ok(Math.abs(T.burst - T.shut - 1) < 1e-9);
  assert.deepEqual(make().score.cues.map((c: any) => [c.name, c.t]).slice(0, 4), [['begin', 0], ['pull', N.T.pull], ['hush', N.T.shut], ['burst', N.T.burst]]);
});
test('방출의 물결은 판정 반지름에서 멎는다. 덜 충전하면 구멍도 물결도 그만큼 작다', () => {
  for (const s of ALL) { assert.ok(Math.abs(R.crest(T.burst + T.wave, s.r) - s.r) < 1e-9 && R.crest(T.burst + 9, s.r) === s.r && R.crest(T.burst, s.r) === 0); for (const u of [0, 0.2, 0.5, 0.9, 1]) assert.ok(Math.abs(R.crest(R.reached(u * s.r, s.r), s.r) - u * s.r) < 1e-6); assert.ok(s.hole.r * 2 < s.r, '구멍은 끌림보다 훨씬 작다'); }
  const [a, b] = [make({ r: 2.5 }), make()]; assert.ok(a.hole.r < b.hole.r && a.torn.length < b.torn.length); assert.equal(b.hole.r, 1); assert.equal(b.hole.y - b.target.y, 3);
});
test('땅의 나선은 게임이 적을 끄는 바로 그 길이다', () => {
  for (const r of [7, 14]) for (const [d, w] of [[r * 0.95, 0.4], [r * 0.6, 2.2], [r * 0.4, -1]] as const) for (const k of [0.2, 0.5, 0.7]) {
    const need = k * R.span(d, r), from = N.T.pull + N.T.drag.ease, x = Math.sin(w) * d, z = Math.cos(w) * d, [e, u] = R.flow(d, w, k); if (e < N.T.drag.edge * r / N.T.drag.most || from + need > N.T.shut) continue; // 게임은 걸음을 다 끄는 데 0.35초를 쓰고, 가운데 가까이에서는 빠르기를 묶는다
    const at = N.drag(x, z, r, from, from + need), seen = [Math.sin(u) * e, Math.cos(u) * e], off = Math.hypot(at[0] - seen[0]!, at[1] - seen[1]!); assert.ok(off < 0.06 * d, `r ${r}, ${d} m에서 ${k}만큼: ${off.toFixed(2)} m 어긋난다`); }
});
test('뜯긴 땅은 판정 안에서만 뜯기고, 끌림이 시작된 뒤에 떠나 압축이 시작되기 전에 구멍에 든다', () => {
  for (const s of ALL) { assert.ok(s.torn.length > 5); for (const c of s.torn) { const d = Math.hypot(c.at.x - s.target.x, c.at.z - s.target.z); assert.ok(d < s.r && c.at.y === hill(c.at.x, c.at.z)); assert.ok(c.t >= T.pull - 0.06 && c.t + c.span <= T.shut + 1e-9 && c.span > 0, `${c.t} ${c.span}`); } }
  const near = make().torn.slice(0, 40), far = make().torn.slice(-40), mean = (l: any[]): number => l.reduce((a, c) => a + c.t, 0) / l.length; assert.ok(mean(near) < mean(far) - 0.3, '가까운 것부터 차례로 끌려간다');
});
test('구멍: 점에서 열리고, 삼키는 동안 부풀고, 압축에서 작아지다가 방출 앞에서 닫힌다. 붙들린 것은 압축에서 더 빨리 돈다', () => {
  assert.equal(R.gape(0), 0); assert.equal(R.gape(T.burst), 0); assert.ok(R.gape(3.3) > 1 && R.gape(T.close - 0.05) < 0.65 * R.gape(3.3) && R.gape(T.burst - 0.01) < 0.1); for (let t = 0; t < T.end; t += 0.01) assert.ok(Math.abs(R.gape(t + 0.01) - R.gape(t)) < 0.12, `${t}초에 구멍이 튄다`);
  const turn = (t: number): number => R.whirl(t + 0.05) - R.whirl(t); assert.ok(turn(4) > 1.8 * turn(3) && turn(5) === 0); assert.ok(R.tight(T.burst) < R.tight(3));
});
test('품질: 낮아도 빛줄기와 고리와 뜯긴 땅은 남고, 높을수록 많다. 입자의 상한은 유성과 같다', () => {
  for (const k of Object.keys(GRADES.low) as (keyof typeof GRADES.low)[]) assert.ok(GRADES.low[k] <= GRADES.mid[k] && GRADES.mid[k] <= GRADES.high[k], k); assert.ok(GRADES.low.strands >= 30 && GRADES.low.torn >= 30 && GRADES.low.rays >= 8 && GRADES.low.lanes >= 30); assert.deepEqual(GRADE.map(g => GRADES[g].motes), [100, 400, 1200]);
});
test('몸짓과 울림: 압축에는 흔들리지 않고, 흡입에서 점점 커지며, 방출에서 가장 크고, 끝나면 0이다', () => {
  const s = make(); for (let t = T.shut + 0.08; t < T.burst; t += 0.01) assert.ok(size(s, t) < 1e-9, `압축의 울림 ${t}`); const most = (a: number, b: number): number => { let m = 0; for (let t = a; t < b; t += 0.005) m = Math.max(m, size(s, t)); return m; }; assert.ok(most(2.8, 3.4) > 2 * most(1.4, 2)); assert.ok(most(T.burst, T.burst + 0.35) > 4 * most(0, T.burst) && most(0, T.end) < 0.09 && most(T.burst + 0.35, T.end) < most(T.burst, T.burst + 0.35)); assert.equal(size(s, T.end), 0);
  for (let t = 0; t < T.end; t += 0.02) { const a: any = Act.act(s, t); for (const v of [...a.hand, ...a.staff, a.hold, a.lean, a.up, a.gust, a.sway, a.charge]) assert.ok(Number.isFinite(v)); assert.ok(a.hold >= 0 && a.hold <= 1); } assert.equal(Act.act(s, T.day).hold, 0, '끝나기 전에 몸을 돌려준다'); assert.ok(Act.act(s, 3).gust < -4 && Act.act(s, T.burst + 0.2).gust > 4, '옷자락은 앞으로 빨려 들다가 뒤로 젖혀진다');
});
