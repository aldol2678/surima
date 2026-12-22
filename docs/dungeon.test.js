'use strict';
/* 던전 첫 방의 규칙(dungeon-rules.js) 단위 시험. 브라우저 없이: node docs/dungeon.test.js */
const assert = require('node:assert'), D = require('../dungeon-rules.js'), I = require('../invasion-rules.js');
let n = 0;
const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
const DT = 1 / 60, inside = (p, b, r = 0) => p[0] > b[0] - r && p[0] < b[3] + r && p[1] > b[1] && p[1] < b[4] && p[2] > b[2] - r && p[2] < b[5] + r;
// 떼 노릇만 하는 판: place로 세우고, 죽이는 것은 시험이 한다
const stage = () => { let id = 0; const run = { foes: [], place(kind, x, z) { const f = { id: id++, kind, x, y: 0, z, act: 'walk' }; run.foes.push(f); return f; } }; return run; };
const fight = () => { const r = D.createRoom(), run = stage(); r.begin(run); r.begin(run); r.events.length = 0; return [r, run]; };
const go = (r, run, sec, at = { x: 0, y: 0, z: 13 }) => { for (let t = 0; t < sec; t += DT) r.step(DT, run, at); };

test('방: 부서지는 조각은 상한 안이고, 고정된 것과 겹치지 않는다', () => {
  const list = D.pieces(), solid = D.solids(); assert.ok(list.length <= D.MAX_PIECES, list.length + '개');
  for (const p of list) for (const s of solid) assert.ok(!(Math.abs(p.x - (s[0] + s[3]) / 2) < p.half[0] + (s[3] - s[0]) / 2 - 0.02 && Math.abs(p.y - (s[1] + s[4]) / 2) < p.half[1] + (s[4] - s[1]) / 2 - 0.02 && Math.abs(p.z - (s[2] + s[5]) / 2) < p.half[2] + (s[5] - s[2]) / 2 - 0.02), p.kind + ' ' + [p.x, p.y, p.z]);
});
test('방: 시작 자리와 떼가 서는 자리는 비어 있다', () => {
  const spots = [[D.START.x, D.START.z, D.BODY.r], ...D.PACKS.flatMap(p => p.foes.map(([x, z]) => [x, z, I.KINDS.den.radius]))];
  for (const [x, z, r] of spots) {
    for (const s of D.solids()) assert.ok(!inside([x, 0.8, z], s, r), [x, z] + '');
    for (const p of D.pieces()) assert.ok(Math.abs(p.x - x) > p.half[0] + r - 0.01 || Math.abs(p.z - z) > p.half[2] + r - 0.01 || p.y - p.half[1] > 1.8, p.kind + [x, z]);
  }
});
test('푸른 금이 간 기둥은 둘이고, 아래 세 토막만 약하다', () => {
  const p = D.pillars(), weak = p.map((q, i) => q.weak ? i : -1).filter(i => i >= 0); assert.equal(weak.length, 2);
  for (const q of D.pieces()) if (q.pillar >= 0) assert.equal(q.tough < 50, weak.includes(q.pillar) && q.floor < 3);
});
test('떼는 여덟: 연출 중에는 갈 곳이 없고, 첫 무리가 하나 남으면 다음 넷이 온다', () => {
  const r = D.createRoom(), run = stage(); r.begin(run); assert.equal(r.phase, 'intro'); assert.equal(run.foes.length, 4); assert.equal(D.FOE_COUNT, 8);
  go(r, run, 3); assert.equal(r.goal(0, 0, run.foes[0]), null); r.begin(run); assert.equal(r.phase, 'fight');
  go(r, run, 1); assert.ok(r.goal(0, 0, run.foes[0])); assert.equal(run.foes.length, 4);
  run.foes.slice(0, 2).forEach(f => f.dead = true); go(r, run, 0.1); assert.equal(run.foes.length, 4); run.foes[2].dead = true; go(r, run, 0.1); assert.equal(run.foes.length, 8);
  run.foes.forEach(f => f.dead = true); go(r, run, 0.1); assert.equal(r.phase, 'clear');
});
test('첫 무리를 두고 도망쳐도 25초 뒤에는 다음 무리가 온다', () => { const [r, run] = fight(); go(r, run, 24.5); assert.equal(run.foes.length, 4); go(r, run, 1); assert.equal(run.foes.length, 8); });
test('한꺼번에 덤비는 떼는 셋뿐이다', () => {
  const [r, run] = fight(); run.foes.forEach((f, i) => { f.x = Math.sin(i * 1.5) * 2; f.z = 9 + Math.cos(i * 1.5) * 2; }); const me = { x: 0, y: 0, z: 9 }; go(r, run, 0.1, me);
  assert.equal(run.foes.filter(f => r.goal(f.x, f.z, f).d < 5).length, D.BITERS);
});
test('길: 방 어디에서든 주인공에게 닿고, 막힌 것을 뚫지 않는다', () => {
  const w = D.createWay(0.42), R = D.ROOM;
  for (const [mx, mz] of [[0, 13], [6.8, -3], [-6.5, 2], [0, -4], [4.4, 7.3], [0, -16]]) {
    w.to(mx, mz); w.dist.forEach((d, i) => { if (!w.shut[i]) assert.ok(d < 200, '닿지 않는 칸 ' + i); });
    for (let x = -7; x <= 7; x += 1) for (let z = -17; z <= 15; z += 1) {
      let p = [x, z], k = 0; for (; k < 60 && !D.open(p[0], p[1], mx, mz, 0.4); k++) { const q = w.step(...p); assert.ok(q, '길 없음 ' + p); p = q; } assert.ok(k < 60, '맴돎 ' + [x, z, mx, mz]);
    }
  }
  assert.ok(D.open(0, 0, 0, 5, 0.42)); const b = D.BRAZIERS[0]; assert.ok(!D.open(b.x, b.z - 3, b.x, b.z + 3, 0.42)); assert.ok(R.x === 7.5);
});
test('물리면 8, 바로 이어서는 맞지 않는다', () => {
  const [r, run] = fight(); assert.equal(I.KINDS.den.damage, 8); assert.ok(r.hurt(8, '떼')); assert.equal(r.hp, 92); assert.ok(!r.hurt(8, '떼')); go(r, run, 0.4); assert.ok(r.hurt(8, '떼')); assert.equal(r.hp, 84);
});
test('구르기: 앞부분은 맞지 않고, 정한 거리만큼 가며, 쉬어야 다시 구른다', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const [r, run] = fight(); assert.ok(r.roll(3, 4)); assert.ok(!r.hurt(8, '떼')); let x = 0, z = 0, safe = 0;
    while (r.rolling > 0) { const v = r.pushOf(); x += v[0] * dt; z += v[1] * dt; r.step(dt, run, { x: 0, y: 0, z: 13 }); if (r.rolling > D.ROLL.time - D.ROLL.safe) safe += dt; }
    assert.ok(Math.abs(Math.hypot(x, z) - D.ROLL.dist) < 0.45, 'dt ' + dt + ': ' + Math.hypot(x, z)); assert.ok(Math.abs(x / z - 0.75) < 1e-6); assert.ok(safe > 0.25 && safe < 0.35); assert.ok(!r.roll(1, 0)); go(r, run, D.ROLL.rest + 0.02); assert.ok(r.roll(1, 0));
  }
  const [r] = fight(); assert.ok(!r.roll(0, 0));
});
test('쓰러지면 두 번은 그 방에서, 세 번째에는 공방으로', () => {
  const [r, run] = fight(), seen = [];
  for (let k = 0; k < 3; k++) { r.hurt(999, '떼'); seen.push(r.phase); go(r, run, 1.7); r.events.splice(0).forEach(e => seen.push(e.type)); go(r, run, 2); }
  assert.deepEqual(seen, ['down', 'down', 'revive', 'down', 'down', 'revive', 'out', 'out']); assert.equal(r.phase, 'out'); assert.equal(r.killer, '떼'); assert.equal(r.stats.falls, 3); assert.equal(r.take(), null);
});
test('쓰러져 있는 동안에는 더 맞지 않고 구르지도 못하며, 되살아나면 체력이 찬다', () => { const [r, run] = fight(); r.hurt(999, '떼'); assert.ok(!r.hurt(8, '떼') && !r.roll(1, 0)); go(r, run, 1.7); assert.equal(r.hp, D.HERO.hp); assert.ok(!r.hurt(8, '떼')); });
test('촉매는 방이 비었을 때 한 번만 집는다', () => { const [r, run] = fight(); assert.equal(r.take(), null); run.foes.forEach(f => f.dead = true); go(r, run, 0.1); run.foes.forEach(f => f.dead = true); go(r, run, 0.1); assert.deepEqual(r.take(), D.REWARD); assert.equal(r.take(), null); });
test('연출 설정: 망가진 값은 버리고 기본값으로 채운다', () => { assert.deepEqual(D.cleanFeel(null), D.FEEL); assert.deepEqual(D.cleanFeel({ shake: false, flash: 'x', 엉뚱: 1 }), { ...D.FEEL, shake: false }); });
console.log(n + '가지 확인');
