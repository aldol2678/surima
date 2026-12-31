/* 9서클 "바닥 없는 밤"의 규칙(src/night-rules.ts)을 화면 없이 확인한다: node docs/night.test.mts */
import assert from 'node:assert/strict';
import N from '../src/night-rules.ts';
import D from '../src/dig-rules.ts';
const { T } = N; let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };

test('피해의 몫을 더하면 1이고, 때는 점화 → 흡입 → 압축 → 방출의 차례다', () => {
  assert.equal(T.share.hold + T.share.burst, 1); assert.ok(0 < T.pull && T.pull < T.shut && T.shut < T.burst);
  assert.ok(T.ticks.every((t, i) => t > T.pull && t <= T.shut && (!i || t - T.ticks[i - 1]! >= 1 / 3)), '맞은 적은 하얗게 번쩍인다. 1초에 세 번을 넘지 않는다'); assert.ok(T.burst - T.ticks.at(-1)! >= 1 / 3);
});
test('끌림: 판정 안의 적만 끈다. 우두머리(firm 0), 방앗간, 장면 중이거나 쓰러진 적은 끌지 않는다', () => {
  const at = { x: 0, y: 0.5, z: 0 }, k = { radius: 0.42, height: 1 }, f = { x: 14.4, y: 0, z: 0 };
  assert.ok(N.grips(f, k, at, 14)); assert.ok(!N.grips({ ...f, x: 14.43 }, k, at, 14), '몸의 겉면이 14 m 밖'); assert.ok(!N.grips({ ...f, x: 5, y: 20 }, k, at, 14), '높이 떠 있다');
  assert.ok(!N.grips(f, { ...k, firm: 0 }, at, 14)); assert.ok(N.grips(f, { ...k, firm: 0.3 }, at, 14)); for (const o of [{ dead: true }, { hold: true }, { mill: {} }]) assert.ok(!N.grips({ ...f, ...o }, k, at, 14));
});
test('끌림: 가장자리에서도 압축이 시작되기 전에 한가운데에 닿고, 옆으로 돌며 들어간다. 가까울수록 빠르고, 가운데에서는 고리를 맴돈다', () => {
  const far = N.drag(14, 0, 14, 0, T.shut), l = Math.hypot(...far), turn = Math.atan2(far[0], far[1]) - Math.PI / 2; assert.ok(l < 2, '남은 거리 ' + l); assert.ok(Math.abs(turn) > 0.5, '돈 각 ' + turn);
  for (const d of [0, 0.3, 1.2, 4, 9, 14]) { const e = Math.hypot(...N.drag(d, 0, 14, 0, T.burst)); assert.ok(Math.abs(e - T.drag.ring) < 0.25, `${d} m에서 온 것이 ${e} m에 있다`); }
  const fall = (d: number, r = 14) => (d - Math.hypot(...N.drag(d, 0, r, 2, 2.01))) / 0.01; assert.ok(Math.abs(fall(14) - T.drag.edge) < 0.1 && fall(14) < 4, '가장자리는 걸음보다 느리다 ' + fall(14)); for (let d = 14; d > 5; d--) assert.ok(fall(d - 1) > fall(d), '가까울수록 빠르다 ' + d); assert.ok(fall(3) <= T.drag.most); assert.ok(fall(7, 7) < fall(14), '좁은 밤은 느리다');
  const lap = (t: number) => { const a = N.drag(0, 1.2, 14, t, t + 0.05); return Math.hypot(a[0], a[1] - 1.2) / 0.05; }; assert.ok(lap(4) > lap(3) * 1.4, '압축 동안 더 빠르게 돈다');
  assert.deepEqual(N.drag(5, 6, 14, 0, T.pull), [5, 6], '점화 동안에는 끌지 않는다'); assert.deepEqual(N.drag(5, 6, 14, T.burst, 9), [5, 6], '방출 뒤에는 끌지 않는다');
});
test('끌림은 프레임의 길이에 거의 매이지 않는다: 60·30·15 프레임에서 5 cm 안에서 같다', () => {
  for (const [x, z] of [[14, 0], [-6, 8], [1, 0.4]]) { const ends = [1 / 60, 1 / 30, 1 / 15, 0.05].map(h => { let p: [number, number] = [x!, z!]; for (let t = 0; t < 4.4 - 1e-9; t += h) p = N.drag(p[0], p[1], 14, t, Math.min(4.4, t + h)); return p; }); for (const e of ends) assert.ok(Math.hypot(e[0] - ends[0]![0], e[1] - ends[0]![1]) < 0.05, JSON.stringify(ends)); }
});
test('주인공: 반지름 안에서만, 적의 3분의 1로 곧장 끌린다. 어디서나 걸음(6.2 m/s)보다 느리고, 가만히 있어도 반지름의 절반(7 m)에서 멎는다. 프레임의 길이에 매이지 않는다', () => {
  const v = (d: number, r = 14) => (d - Math.hypot(...N.tug(d, 0, r, 2, 2.01))) / 0.01, foe = (d: number) => (d - Math.hypot(...N.drag(d, 0, 14, 2, 2.01))) / 0.01;
  for (const d of [14, 12, 10, 9]) assert.ok(Math.abs(v(d) / foe(d) - T.hero.hold) < 0.01, `${d} m ${v(d)} ${foe(d)}`); for (let d = 0; d <= 14; d += 0.1) assert.ok(v(d) < 6.2 / 2, `${d} m에서 ${v(d)}`);
  assert.deepEqual(N.tug(14.01, 0, 14, 0, T.burst), [14.01, 0], '밖은 끌지 않는다'); assert.deepEqual(N.tug(3, 4, 14, 0, T.burst), [3, 4], '멎는 자리 안쪽은 끌지 않는다'); assert.deepEqual(N.tug(7, 7, 14, 0, T.pull), [7, 7]); assert.deepEqual(N.tug(7, 7, 14, T.burst, 9), [7, 7]);
  const [x, z] = N.tug(6, 8, 14, 0, T.burst); assert.ok(Math.abs(x / z - 6 / 8) < 1e-9, '옆으로 돌았다'); for (const d of [14, 12, 10, 8, 7.1]) assert.ok(Math.hypot(...N.tug(d, 0, 14, 0, T.burst)) >= T.hero.stop - 1e-6); for (const r of [T.radius[0], 7]) assert.ok(Math.hypot(...N.tug(r, 0, r, 0, T.burst)) >= T.hero.stop * r / 14 - 1e-6);
  const ends = [1 / 60, 1 / 30, 1 / 15, 0.05].map(h => { let p: [number, number] = [12, 0]; for (let t = 0; t < T.burst - 1e-9; t += h) p = N.tug(p[0], p[1], 14, t, t + h); return p[0]; }); for (const e of ends) assert.ok(Math.abs(e - ends[0]!) < 0.02, JSON.stringify(ends));
});
test('덜 충전해 좁아도 고리는 판정 안에 있다', () => { const r = T.radius[0], e = Math.hypot(...N.drag(r, 0, r, 0, T.burst)); assert.ok(e < r * 0.5, '' + e); });
test('땅: 완전히 충전하면 반지름 14 m, 깊이 11 m의 매끈한 그릇이다. 마루가 판정 반지름에 서는 2 m 둑을 두르고 그을음은 없다. 덜 충전하면 좁은 만큼 얕고 낮다. 작은 조각은 남기지 않는다', () => {
  const cast = { c: 1, plan: { prop: 'magnet', look: 'earth', form: 'erupt', night: true } }, at = { x: 3, y: 0.5, z: -2 }, [d, ...more] = D.scars(cast, at, 14, 1, null); assert.equal(more.length, 0);
  assert.deepEqual([d!.r, d!.deep, d!.most, d!.rim, d!.soot, d!.smooth, d!.whole, d!.lip], [14, 11, 11, 0, 0, true, true, 2]); assert.equal(D.scars(cast, at, 14, 0.5, null).length, 0); const half = D.scars(cast, at, 7, 1, null)[0]!; assert.deepEqual([half.deep, half.lip], [5.5, 1]);
});
console.log(n + '가지 확인');
