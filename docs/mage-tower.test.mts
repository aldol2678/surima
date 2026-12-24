/* 마탑의 치수와 자리(src/mage-tower-rules.ts) 단위 시험. 브라우저 없이: node docs/mage-tower.test.mts
   설계는 docs/PLAN_TOWER.md. 들판의 규칙(field-rules.ts)과 맞물리는 곳도 여기서 본다. */
import assert from 'node:assert';
import R from '../src/mage-tower-rules.ts';
import F from '../src/field-rules.ts';
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };

test('아홉 단이 24 m에서 220 m까지 이어지고, 위로 갈수록 낮고 좁다', () => {
  assert.equal(R.TIERS.length, 9); assert.equal(R.TIERS[0].y0, 24); assert.deepEqual(R.TIERS.map(t => t.y1), [52.6, 79.2, 103.9, 126.9, 148.3, 168.2, 186.7, 203.9, 219.9]);
  R.TIERS.forEach((t, i) => { if (!i) return; const b = R.TIERS[i - 1]; assert.equal(t.y0, b.y1); assert.ok(t.y1 - t.y0 < b.y1 - b.y0 && t.half < b.half); });
  assert.equal(R.TIERS[0].half * 2, 36); assert.ok(Math.abs(R.TIERS[8].half * 2 - 23.2) < 1e-9);
});
test('목은 가늘고 관은 다시 벌어지며, 꼭대기가 300 m다', () => {
  assert.ok(R.NECK.r < R.TIERS[8].half && R.CROWN.r > R.TIERS[8].half); assert.equal(R.NECK.y1, R.CROWN.y0); assert.equal(R.CROWN.y1, 270); assert.equal(R.HIGH, 300);
  assert.ok(R.ORB.y + R.ORB.r * 1.5 <= R.HIGH && R.ORB.y - R.ORB.r * 1.5 >= R.CROWN.y1); assert.ok(R.CLOUD.y0 >= R.TIERS[8].y1 && R.CLOUD.y1 <= R.CROWN.y0, '구름 띠는 고리 위, 관 아래');
});
test('탑은 걷는 땅 밖에 서고, 층계 문은 걷는 땅 안에 선다', () => {
  for (const [dx, dz] of [[0, 0], [-26, 26], [26, 26], [0, 26]]) assert.ok(F.edge(R.AT.x + dx, R.AT.z + dz) > 0);
  for (const [x, z] of R.posts()) assert.ok(F.edge(x, z) < -1, `기둥 (${x}, ${z})`);
  assert.ok(F.edge(R.GATE.x, R.STAIRS.z0) > -0.5, '큰 층계는 걷는 땅의 끝에서 시작한다');
});
test('큰 층계는 걷는 땅이 끝난 곳에서 솟고, 어디서나 산자락의 땅보다 높다. 몸이 디딤돌 속으로 들어가지 못한다', () => {
  let low = 99, near = 99; const S = R.STAIRS, feet: number[] = [];
  for (let a = R.GATE.x - S.half; a < R.GATE.x + S.half - 0.01; a += S.strip) { const start = R.foot(a, a + S.strip, F.edge); feet.push(start); assert.ok(start <= S.z0);
    for (let x = a; x <= a + S.strip; x += 0.5) { for (let z = start; z >= S.z1; z -= 0.25) low = Math.min(low, R.stairY(z) - F.groundY(x, z));
      let z = R.GATE.z; for (let i = 0; i < 400; i++) { const s = F.slide(x, z - 0.05, 0.4); if (s.z >= z - 1e-6 || Math.abs(s.x - x) > 1e-3) break; z = s.z; } near = Math.min(near, z - 0.4 - start); } }
  console.log('      띠마다 시작하는 z ' + feet.join(' ') + ', 땅과의 가장 좁은 틈 ' + low.toFixed(2) + ' m, 몸과 밑동의 가장 좁은 틈 ' + near.toFixed(2) + ' m');
  assert.ok(low > 0.25, '땅과의 틈 ' + low.toFixed(2)); assert.ok(near > 0.15, '몸과의 틈 ' + near.toFixed(2)); assert.equal(R.stairY(S.z1), R.PLINTH[2][2]); assert.equal(R.stairY(S.z0), S.flights[0][1]);
});
test('몸이 닿는 것은 층계 문의 기둥 둘뿐이다', () => {
  const posts = R.posts(); assert.equal(posts.length, 2); const list = F.solids().list;
  for (const p of posts) assert.ok(list.some((c: number[]) => c[0] === p[0] && c[1] === p[1] && c[2] === p[2]));
  assert.ok(!list.some((c: number[]) => c[1] < R.STAIRS.z0 - 1 && Math.abs(c[0] - R.GATE.x) < 30 && c[1] > R.AT.z - 30 && R.covers(c[0], c[1])), '탑과 층계에는 부딪히는 것이 없다');
  const s = F.slide(R.GATE.x - R.GATE.half + 0.2, R.GATE.z, 0.4); assert.ok(Math.hypot(s.x - posts[0][0], s.z - posts[0][1]) >= R.GATE.post + 0.39, '기둥 속에 서지 못한다');
  const mid = F.slide(R.GATE.x, R.GATE.z, 0.4); assert.ok(Math.abs(mid.x - R.GATE.x) < 1e-6 && Math.abs(mid.z - R.GATE.z) < 1e-6, '기둥 사이는 지나간다');
});
test('나무 목록은 그대로이고, 탑·층계·문이 덮는 자리의 나무만 그리지도 부딪히지도 않는다', () => {
  const { trees, rocks } = F.scenery(); assert.equal(trees.length, 1571); /* 첫 들판 859그루에 골짜기가 더해졌다 */ const hid = trees.filter((t: { x: number; z: number }) => R.covers(t.x, t.z));
  console.log('      가리는 나무 ' + hid.length + '그루, 그 가운데 부딪히던 것 ' + hid.filter((t: { solid?: boolean }) => t.solid).length + '그루, 바위 ' + rocks.filter((r: { x: number; z: number }) => R.covers(r.x, r.z)).length);
  assert.ok(hid.length >= 28 && hid.length < 60); assert.equal(rocks.filter((r: { x: number; z: number }) => R.covers(r.x, r.z)).length, 0);
  for (const t of hid) assert.ok(!F.solids().list.some((c: number[]) => c[0] === t.x && c[1] === t.z));
  for (const m of Object.values(F.MARKS) as { x: number; z: number }[]) assert.ok(!R.covers(m.x, m.z)); assert.ok(!R.covers(F.STALL.x, F.STALL.z) && !R.covers(F.TOWER.x, F.TOWER.z) && !R.covers(F.START.x, F.START.z));
});
test('깊이: 그리는 거리의 85%까지는 다른 물체와 같고, 그 뒤로는 끝없이 멀어져도 잘리지 않으며 차례가 지켜진다', () => {
  const near = 0.1, far = 400, plain = (d: number) => (far + near) / (far - near) - 2 * far * near / (far - near) / d;
  for (const d of [1, 30, 200, 339]) assert.ok(Math.abs(R.depth(d, near, far) - plain(d)) < 1e-12);
  let last = -2; for (const d of [0.5, 5, 100, 339, 340, 341, 399, 400, 401, 800, 2000, 20000, 1e7]) { const z = R.depth(d, near, far); assert.ok(z > last && z < 1, d + ' m → ' + z); last = z; }
  // 깊이 24비트(폰)에서 가를 수 있는 두 면의 틈: 지금 들판에서 꼭대기까지 가장 먼 곳(490 m)과 그 너머 700 m까지 5 m, 1.3 km에서 25 m
  const split = (d: number, gap: number) => (R.depth(d + gap, near, far) - R.depth(d, near, far)) / (2 / 2 ** 24);
  for (const d of [400, 490, 700]) assert.ok(split(d, 5) > 1.5, d + ' m: ' + split(d, 5).toFixed(2)); assert.ok(split(1300, 25) > 1.5, '1300 m: ' + split(1300, 25).toFixed(2));
});
test('흐림은 밑에서 60%, 꼭대기에서 35%로 멈춘다', () => { assert.equal(R.hazeCap(0), 0.6); assert.ok(Math.abs(R.hazeCap(300) - 0.35) < 1e-9); assert.ok(R.hazeCap(150) < 0.6 && R.hazeCap(150) > 0.35); assert.ok(Math.abs(R.hazeCap(900) - 0.35) < 1e-9); });
console.log(n + '가지 확인');
