/* 마지막 유성의 연출 규칙(src/arc-meteor-rules.ts, src/arc-meteor-act.ts)을 화면 없이 확인한다: node --test docs/arc-meteor.test.mts
 * 그림이 제대로 그려지는지, 게임의 시계와 맞는지는 arc-meteor.e2e.mts가 본다. */
import assert from 'node:assert/strict';
import test from 'node:test';
import Act from '../src/arc-meteor-act.ts';
import R from '../src/arc-meteor-rules.ts';
import type { Grade, Stage } from '../src/arc-meteor-rules.ts';

const { T, GRADES } = R, hill = (x: number, z: number): number => 2 * Math.sin(x / 9) + z / 30, GRADE = ['low', 'mid', 'high'] as Grade[];
const make = (o: { r?: number; dist?: number; grade?: Grade; aspect?: number; pitch?: number; turn?: number; seed?: number; clear?: any } = {}): Stage => {
  const d = o.dist ?? 22, a = o.turn ?? 0.4, from = { x: 5, y: hill(5, 40) + 1.35, z: 40 }, x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d;
  return R.stage({ seed: o.seed ?? 7, grade: o.grade ?? 'high', from, target: { x, y: hill(x, z), z }, r: o.r ?? 14, view: { fov: 74, aspect: o.aspect ?? 16 / 9, pitch: o.pitch ?? -0.1, eye: { x: from.x - Math.sin(a) * 4, y: from.y + 1.6, z: from.z - Math.cos(a) * 4 } }, ground: hill, clear: o.clear });
};
const ALL = GRADE.flatMap(grade => [4, 22, 40].flatMap(dist => [16 / 9, 9 / 19].flatMap(aspect => [2.5, 8.25, 14].map(r => make({ grade, dist, aspect, r, turn: dist })))));

test('시각: 별 → 고리 → 정적 → 유성 → 착탄 4초 → 여운이 차례로 온다. 정적은 0.3초가 넘는다', () => {
  const order = [T.gather, ...T.locks, T.hush, T.wake, T.fall, T.day, T.rest, T.end]; assert.deepEqual(order, [...order].sort((a, b) => a - b)); assert.equal(T.fall, 4); assert.ok(T.wake - T.hush > 0.3); assert.ok(T.shards[1] < T.hush && T.shards[0] > T.gather);
  const names = make().score.cues.map((c: any) => c.name); assert.deepEqual(names, ['begin', 'lock', 'lock', 'lock', 'hush', 'wake', 'fall', 'rain']);
});
test('물결과 둘레의 돌은 판정 반지름에서 끝난다. 덜 충전하면 그만큼 작다', () => {
  for (const s of ALL) {
    assert.ok(Math.abs(R.crest(T.fall + T.wave, s.r) - s.r) < 1e-9 && R.crest(T.fall + 9, s.r) === s.r && R.crest(T.fall, s.r) === 0); for (const u of [0, 0.2, 0.5, 0.9, 1]) assert.ok(Math.abs(R.crest(R.reached(u * s.r, s.r), s.r) - u * s.r) < 1e-6);
    for (const c of s.crown) { assert.ok(Math.abs(Math.hypot(c.at.x - s.target.x, c.at.z - s.target.z) - s.r) < 1e-9); assert.equal(c.at.y, hill(c.at.x, c.at.z)); assert.ok(c.t >= T.shards[0] && c.t < T.hush); } assert.ok(s.body < s.r);
  }
});
test('유성은 고리를 차례로 꿰뚫고 4초에 겨눈 자리에 닿는다. 뒤로 갈수록 빠르다', () => {
  for (const s of ALL) {
    const at = R.where(s, T.fall); assert.ok(Math.hypot(at.x - s.target.x, at.z - s.target.z) < 1e-9 && at.y > s.target.y && at.y < s.target.y + s.body); const times = s.hoops.map((_, i) => R.through(s, i)); for (const [i, t] of times.entries()) { assert.ok(t > T.wake && t < T.fall, `${t}`); if (i) assert.ok(t > times[i - 1]!); }
    for (const h of s.hoops) { const v = { x: h.at.x - s.path.end.x, y: h.at.y - s.path.end.y, z: h.at.z - s.path.end.z }, l = v.x * s.path.n.x + v.y * s.path.n.y + v.z * s.path.n.z; assert.ok(Math.hypot(v.x - s.path.n.x * l, v.y - s.path.n.y * l, v.z - s.path.n.z * l) < 1e-6, '고리가 길 위에 있다'); }
    const step = (t: number): number => { const a = R.where(s, t), b = R.where(s, t + 0.02); return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }; assert.ok(step(3.95) > 1.5 * step(3.0)); assert.ok(s.path.n.y > 0, '하늘에서 온다');
  }
});
test('별이 모이는 자리는 화면 안의 하늘이다. 가리면 트인 자리로 옮기고, 어디나 막혀도 멈추지 않는다', () => {
  for (const aspect of [16 / 9, 9 / 19]) for (const dist of [8, 22, 38]) {
    const s = make({ aspect, dist }), e = { x: 5 - Math.sin(0.4) * 4, y: hill(5, 40) + 2.95, z: 40 - Math.cos(0.4) * 4 }, v = { x: s.seat.at.x - e.x, y: s.seat.at.y - e.y, z: s.seat.at.z - e.z }, d = v.x * s.ahead.x + v.z * s.ahead.z, x = (v.x * s.right.x + v.z * s.right.z) / d, up = Math.atan2(v.y, d) + 0.1, half = 37 * Math.PI / 180;
    assert.ok(Math.abs(x) + s.seat.r / d < Math.tan(half) * aspect * 1.15, `옆으로 벗어난다 ${x}`); assert.ok(up > 0 && up < half, `위로 벗어난다 ${up}`); assert.ok(s.seat.r / d >= 0.13, `고리가 작다 ${s.seat.r / d}`);
  }
  const right = make(), left = make({ clear: (_: any, b: any) => (b.x - 5) * right.right.x + (b.z - 40) * right.right.z < -0.5 }), dot = (s: Stage): number => (s.seat.at.x - 5) * right.right.x + (s.seat.at.z - 40) * right.right.z; assert.ok(dot(right) > 1 && dot(left) < -0.5); assert.ok(Number.isFinite(make({ clear: () => false }).seat.at.x));
  let strict = 0; make({ clear: (_a: any, _b: any, s: boolean) => { if (s) strict++; return !s; } }); assert.ok(strict > 3, '나무까지 피하는 자리를 먼저 찾는다');
});
test('품질: 낮아도 별과 고리와 유성은 남고, 높을수록 많다', () => {
  for (const k of Object.keys(GRADES.low) as (keyof typeof GRADES.low)[]) assert.ok(GRADES.low[k] <= GRADES.mid[k] && GRADES.mid[k] <= GRADES.high[k], k); assert.ok(GRADES.low.stars >= 40 && GRADES.low.hoops >= 2 && GRADES.low.crown >= 16); assert.deepEqual(GRADE.map(g => GRADES[g].motes), [100, 400, 1200]); assert.ok(GRADES.low.stars < GRADES.low.motes);
});
test('몸짓과 울림: 정적에는 흔들리지 않고, 울림은 작게 시작해 떨어질 때 가장 크며, 끝나면 0이다', () => {
  const s = make(), size = (t: number): number => { const j = Act.jolt(s, t); return Math.abs(j.pitch) + Math.abs(j.yaw) + Math.abs(j.roll); }; for (let t = T.hush + 0.25; t < T.wake + 0.25; t += 0.01) assert.ok(size(t) < 5e-4, `정적의 울림 ${t}`); let top = 0, when = 0; for (let t = 0; t < T.end; t += 0.005) { const v = size(t); assert.ok(Number.isFinite(v)); if (v > top) { top = v; when = t; } } assert.ok(when > T.fall && when < T.fall + 0.35 && top < 0.09, `${when} ${top}`); assert.equal(size(T.end), 0);
  for (let t = 0; t < T.end; t += 0.02) { const a: any = Act.act(s, t); for (const v of [...a.hand, ...a.staff, a.hold, a.lean, a.up, a.gust, a.sway, a.charge]) assert.ok(Number.isFinite(v)); assert.ok(a.hold >= 0 && a.hold <= 1); } assert.equal((Act.act(s, T.day) as any).hold, 0, '끝나기 전에 몸을 돌려준다');
});
