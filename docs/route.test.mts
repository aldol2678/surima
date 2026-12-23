/* 길찾기의 규칙을 화면 없이 확인한다: node docs/route.test.mts */
import assert from 'node:assert';
import F from '../src/field-rules.ts';
import M from '../src/minimap-rules.ts';
import R from '../src/route-rules.ts';
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const G = { ...F, AREA: M.AREA } as any, t0 = performance.now(), grid = R.survey(G), t1 = performance.now(), START = { x: F.START.x, z: F.START.z };
const PLACES: Record<string, { x: number; z: number }> = { stall: F.STALL, ruin: F.MARKS.ruin, tree: F.MARKS.tree, ring: F.MARKS.ring, camp: F.SPOTS[0] };
const dry = (s: { x: number; z: number }) => F.edge(s.x, s.z) < 0;
test('모든 이름난 곳으로 마을에서 길이 이어진다. 구역 밖(호수와 비탈)을 지나지 않는다', () => {
  for (const [id, p] of Object.entries(PLACES)) { const f = R.toward(grid, p.x, p.z)!, r = R.path(f, START.x, START.z)!; assert.ok(f && r, id); const end = r.points.at(-1)!; assert.ok(Math.hypot(end.x - p.x, end.z - p.z) < 12, id + ' ' + JSON.stringify(end)); assert.ok(r.points.every(dry), id); const flat = Math.hypot(p.x - START.x, p.z - START.z); assert.ok(r.length >= flat - 12 && r.length < flat * 1.7 + 20, `${id} ${r.length} / ${flat}`); }
});
test('길은 나무와 바위를 지나지 않는다', () => { const r = R.path(R.toward(grid, F.MARKS.ring.x, F.MARKS.ring.z)!, START.x, START.z)!; let hit = 0; for (let i = 1; i < r.points.length; i++) for (let t = 0; t < 1; t += 0.25) { const a = r.points[i - 1], b = r.points[i], x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; for (const c of F.solids().near(x, z)) if (Math.hypot(x - c[0], z - c[1]) < c[2]) hit++; } assert.equal(hit, 0); });
test('마을을 나설 때는 문을 지난다', () => { const r = R.path(R.toward(grid, F.MARKS.tree.x, F.MARKS.tree.z)!, START.x, START.z)!, at = r.points.findIndex(p => p.z > F.GATE.z), p = r.points[at]; assert.ok(at > 0 && Math.abs(p.x - F.GATE.x) < F.GATE.half + 2, JSON.stringify(p)); });
test('막힌 곳을 누르면 가까운 갈 수 있는 곳으로 간다. 너무 먼 곳은 거절한다', () => { const f = R.toward(grid, F.TREE.x, F.TREE.z)!; assert.ok(f && Math.hypot(f.to.x - F.TREE.x, f.to.z - F.TREE.z) < 7); assert.equal(R.toward(grid, 900, 900), null); });
test('가까워질수록 남은 거리가 준다. 앞의 점은 길 위에 있다', () => { const f = R.toward(grid, F.MARKS.ruin.x, F.MARKS.ruin.z)!; let last = 1e9, p = START; for (let i = 0; i < 12; i++) { const r = R.path(f, p.x, p.z)!; assert.ok(r.length < last + 0.5, i + ' ' + r.length); last = r.length; p = R.ahead(r.points, 10); } assert.ok(last < 60); const a = R.ahead([{ x: 0, z: 0 }, { x: 4, z: 0 }], 99); assert.deepEqual(a, { x: 4, z: 0 }); });
test('빠르기: 땅을 살피는 데 0.4초, 목적지 하나에 0.1초를 넘지 않는다', () => { const a = performance.now(); R.toward(grid, 8, 264); const b = performance.now() - a; console.log('      땅 ' + (t1 - t0).toFixed(0) + 'ms, 목적지 ' + b.toFixed(1) + 'ms'); assert.ok(t1 - t0 < 400 && b < 100); });
console.log(n + '가지 확인');
