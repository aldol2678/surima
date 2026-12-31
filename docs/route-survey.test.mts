/* 2 m 비용과 재조사 경계. 무작위 비교 및 큰 월드는 tools/route-perf에서 별도로 돈다. */
import assert from 'node:assert/strict';
import R, { type Ground, type Grid } from '../src/route-rules.ts';

const area = { x0: -1, z0: -1, x1: 1, z1: 1 };
const line = [[0, 0], [0, 0]], circles: number[][] = [];
let calls = 0, d = -5, locked = false;
const g: Ground = {
  AREA: area, PATHS: [line], GATE: { x: 0, z: 0, half: 2 },
  solids: () => ({ near: () => circles }),
  edge() { calls++; return d; }
};
const cost = () => R.survey(g).cost[0];
for (const delta of [-1e-10, 0, 1e-10]) {
  for (const half of [0, 5]) {
    line[0] = [-half, 2.6 + delta]; line[1] = [half, 2.6 + delta];
    assert.equal(cost(), Math.fround(delta < 0 ? 0.7 : 2));
  }
}
g.PATHS = [];
for (const delta of [-1e-10, 0, 1e-10]) {
  circles[0] = [0.55 + delta, 0, 0];
  assert.equal(cost(), delta < 0 ? 0 : Math.fround(2.8));
  circles[0] = [0, 1.6 + delta, 0];
  assert.equal(cost(), delta < 0 ? Math.fround(2.8) : 2);
}
circles.length = 0;
for (const [v, expected] of [[-1 + 1e-10, 0], [-1, 2.5], [-4 + 1e-10, 2.5], [-4, 2]]) {
  d = v;
  assert.equal(cost(), expected);
}
console.log('확인  도로·점 선분·장애물·지형 경계와 제자리 수정');

calls = 0;
const terrain = { version: '1', lockedAt: () => locked };
const read = () => R.survey(g, terrain);
const original = read();
locked = true; assert.equal(read().cost[0], 0);
locked = false; assert.equal(read().cost[0], 2);
circles.push([0, 0, 1]); assert.equal(read().cost[0], 0);
circles[0][0] = 8; assert.equal(read().cost[0], 2);
assert.equal(calls, 1);
d = 0; terrain.version = '2';
assert.equal(read().cost[0], 0);
d = -5; assert.equal(cost(), 2); // 버전을 모르는 함수는 다시 조사한다.
area.x0 -= 2; terrain.version = '3';
assert.deepEqual([...read().cost], [2, 2]);
g.edge = () => 3;
assert.deepEqual([...read().cost], [0, 0]);
assert.deepEqual([...original.cost], [2]);
console.log('확인  잠금·장애물·버전·영역·함수 교체 뒤 이전 격자와 새 조사 분리');

const small: Grid = { w: 2, h: 2, x0: 0, z0: 0, cost: Float32Array.of(1, 0, 0, 1) };
assert.equal(R.path(R.toward(small, 3, 3)!, 1, 1), null);
assert.equal(R.openNear(small, 3, 1), 0);
assert.equal(R.openNear(small, -17, 1), 0);
assert.equal(R.openNear(small, -19, 1), -1);
console.log('확인  대각선 틈과 동률 순서, 목적지 9칸 보정 범위');
