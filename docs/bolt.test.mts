/* 번개의 규칙. 화면 없이 셈만 본다: node docs/bolt.test.mts */
import assert from 'node:assert';
import B, { type Foe, type Io, type Aim } from '../src/bolt-rules.ts';
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const { T } = B;
type Mob = Foe & { hp: number; wet: boolean; dazed: number };
// 시험용 세계: 적, 젖은 땅(원), 비(원), 벽(x가 wallX인 판)
function world(o: { rain?: [number, number, number]; pool?: [number, number, number]; wallX?: number } = {}) {
  const foes: Mob[] = [], hurts: [number, number, number][] = []; let aim: Aim = { from: { x: 0, y: 1.4, z: 0 }, o: { x: 0, y: 1.4, z: 0 }, d: { x: 0, y: 0, z: 1 }, end: { x: 0, y: 1.4, z: 30 } }; let split = 0;
  const inside = (c: [number, number, number] | undefined, x: number, z: number) => !!c && Math.hypot(x - c[0], z - c[1]) < c[2];
  const io: Io = {
    foes: () => foes, wet: (f) => (f as Mob).wet || inside(o.pool, f.x, f.z) || inside(o.rain, f.x, f.z), wetAt: (x, z) => inside(o.pool, x, z) || inside(o.rain, x, z), raining: (x, z) => inside(o.rain, x, z),
    blocked: (a, b) => o.wallX !== undefined && (a.x - o.wallX) * (b.x - o.wallX) < 0, aim: () => aim,
    hurt: (f, d, from, hop) => { const m = f as Mob; m.hp -= d; hurts.push([f.id, d, hop]); if (m.hp <= 0) m.dead = true; }, daze: (f, s) => { (f as Mob).dazed = s; }, split: () => ++split,
  };
  const add = (x: number, z: number, wet = false, hp = 1000): Mob => { const f: Mob = { id: foes.length + 1, x, y: 0, z, r: 0.5, h: 1.2, hp, wet, dazed: 0 }; foes.push(f); return f; };
  const bolt = B.createBolt(io), at = (f: { x: number; z: number }) => { const l = Math.hypot(f.x, f.z, 0) || 1; aim = { ...aim, d: { x: f.x / l, y: (0.66 - 1.4) / Math.hypot(f.x, f.z) * 0, z: f.z / l }, o: { x: 0, y: 0.66, z: 0 }, end: { x: f.x, y: 0.66, z: f.z } }; };
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) bolt.step(1 / 60); };
  return { foes, hurts, io, add, bolt, at, run, get split() { return split; } };
}
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('번개 화살: 0.4초 외우고, 겨눈 적 하나만 66 다치고 0.4초 멈칫한다. 마른 적에게서는 옮아가지 않는다', () => {
  const w = world(), a = w.add(0, 10), b = w.add(2, 11, true); w.at(a); assert.equal(w.bolt.why('bolt', 10), 'mana'); assert.equal(w.bolt.cast('bolt'), 11); assert.equal(w.bolt.why('bolt', 99), 'busy');
  w.run(0.38); assert.equal(w.hurts.length, 0); w.run(0.04); assert.deepEqual(w.hurts, [[a.id, 66, 0]]); assert.equal(a.dazed, 0.4); w.run(2); assert.equal(w.hurts.length, 1); assert.equal(b.hp, 1000);
  assert.ok(w.bolt.events.some(e => e.type === 'dry')); assert.equal(w.bolt.why('bolt', 99), ''); // 다시 쓰는 시간이 없다
});
test('젖은 적에게 맞으면 6 m 안의 젖은 적 셋에게 가까운 차례로 옮아간다. 마른 적과 먼 적은 건너뛴다', () => {
  const w = world(), a = w.add(0, 10, true), b = w.add(0, 14, true), dry = w.add(1.5, 12), c = w.add(0, 18.5, true), d = w.add(3, 21, true), e = w.add(3, 24, true), far = w.add(-12, 10, true); w.at(a); w.bolt.cast('bolt'); w.run(2);
  assert.deepEqual(w.hurts.map(h => [h[0], h[2]]), [[a.id, 0], [b.id, 1], [c.id, 2], [d.id, 3]]); assert.equal(dry.hp, 1000); assert.equal(e.hp, 1000); assert.equal(far.hp, 1000);
  w.hurts.forEach((h, i) => near(h[1], 66 * T.chain.share ** i)); // 옮아갈 때마다 약해진다
});
test('옮아가는 번개는 0.11초에 하나씩 차례로 닿는다 (한꺼번에 터지지 않는다)', () => {
  const w = world(), a = w.add(0, 10, true); w.add(0, 13, true); w.add(0, 16, true); w.at(a); w.bolt.cast('bolt'); w.run(0.42); assert.equal(w.hurts.length, 1); w.run(T.chain.hop); assert.equal(w.hurts.length, 2); w.run(T.chain.hop); assert.equal(w.hurts.length, 3);
  const hops = w.bolt.events.filter(e => e.type === 'hop') as any[]; assert.deepEqual(hops.map(h => h.n), [1, 2]); assert.deepEqual([hops[0].from.z, hops[1].from.z], [10, 13]); // 줄은 앞의 적에게서 나온다
});
test('비 오는 자리에서는 다섯에게 옮아가고, 비 맞는 적은 1.5배 다친다', () => {
  const w = world({ rain: [0, 20, 30] }), all = [0, 1, 2, 3, 4, 5, 6].map(i => w.add(0, 8 + i * 3)); w.at(all[0]); w.bolt.cast('bolt'); w.run(2);
  assert.equal(w.hurts.length, 1 + T.chain.rain); assert.equal(all[6].hp, 1000); w.hurts.forEach((h, i) => near(h[1], 66 * T.rain.power * T.chain.share ** i));
});
test('비 밖의 젖은 적은 옮아오기는 해도 1.5배가 아니다', () => {
  const w = world({ rain: [0, 10, 3] }), a = w.add(0, 10), b = w.add(0, 15, true); w.at(a); w.bolt.cast('bolt'); w.run(2); near(w.hurts[0][1], 99); near(w.hurts[1][1], 66 * T.chain.share);
});
test('젖은 땅에 선 적도 젖은 것으로 친다 (비가 그친 뒤)', () => { const w = world({ pool: [0, 12, 4] }), a = w.add(0, 10), b = w.add(0, 13); w.at(a); w.bolt.cast('bolt'); w.run(2); assert.deepEqual(w.hurts.map(h => h[0]), [a.id, b.id]); near(w.hurts[0][1], 66); });
test('한 번 맞은 적은 같은 번개에 다시 맞지 않고, 건너가는 사이 쓰러진 적은 건너뛴다', () => {
  const w = world(), a = w.add(0, 10, true), b = w.add(0, 12, true); w.at(a); w.bolt.cast('bolt'); w.run(2); assert.equal(w.hurts.length, 2);
  const v = world(), c = v.add(0, 10, true), d = v.add(0, 12, true), e = v.add(0, 14, true); v.at(c); v.bolt.cast('bolt'); v.run(0.42); d.dead = true; v.run(2); assert.deepEqual(v.hurts.map(h => h[0]), [c.id, e.id]);
});
test('벽 뒤의 적은 맞지 않고, 빗나가면 겨눈 곳까지 줄만 간다', () => {
  const w = world({ wallX: 1 }), a = w.add(4, 10, true); w.at(a); w.bolt.cast('bolt'); w.run(1); assert.equal(w.hurts.length, 0); const e = w.bolt.events.find(e => e.type === 'bolt') as any; assert.equal(e.foe, null); assert.equal(e.to.x, 4);
});
test('겨눈 줄에 걸린 적 가운데 가장 가까운 적이 맞는다. 줄에서 0.35 m 넘게 벗어난 적은 맞지 않는다', () => {
  const w = world(), far = w.add(0, 16), close = w.add(0.3, 9), off = w.add(1.6, 5); w.at({ x: 0, z: 16 }); assert.equal(w.bolt.target(w.io.aim()), close); close.dead = true; assert.equal(w.bolt.target(w.io.aim()), far); far.dead = true; assert.equal(w.bolt.target(w.io.aim()), null); assert.equal(off.hp, 1000);
});
test('미리 보기(planBolt)가 말한 차례 그대로 옮아간다', () => {
  const w = world({ rain: [0, 14, 9] }), fs = [[0, 10], [2, 13], [-1, 16], [3, 18], [-3, 12], [0, 21], [1, 25]].map(([x, z]) => w.add(x, z)); w.at(fs[0]); const p = w.bolt.planBolt(w.io.aim()); w.bolt.cast('bolt'); w.run(2);
  assert.deepEqual(w.hurts.map(h => h[0]), [p.foe!.id, ...p.hops.map(h => h.foe.id)]); assert.ok(p.hops.length >= 3);
});
test('낙뢰: 0.9초 외우고 0.8초 뒤 떨어진다. 한가운데 132, 가장자리로 갈수록 0.6배까지 준다. 다시 쓰기까지 8초', () => {
  const w = world(), a = w.add(0, 12), b = w.add(2.4, 12), out = w.add(4, 12); assert.equal(w.bolt.cast('thunder', { x: 0, z: 0, px: 0, pz: 12 }), 22); w.run(0.9 + 0.7); assert.equal(w.hurts.length, 0); assert.equal(w.bolt.strikes.length, 1); w.run(0.12);
  near(a.hp, 1000 - 132); assert.ok(b.hp < 1000 - 132 * T.thunder.edge + 1e-6 && b.hp > 1000 - 132, '가장자리 ' + b.hp); assert.equal(out.hp, 1000); assert.equal(w.bolt.why('thunder', 99), 'rest'); w.run(8); assert.equal(w.bolt.why('thunder', 99), ''); assert.equal(w.split, 1);
});
test('낙뢰: 멀리 겨누면 22 m까지 당긴다. 비 오는 자리에는 0.4초 만에 떨어지고, 젖은 바닥을 타고 둘레 밖의 젖은 적에게 옮아간다', () => {
  const w = world({ rain: [0, 20, 9] }), a = w.add(0, 22), b = w.add(0, 26.5), c = w.add(2, 28); w.bolt.cast('thunder', { x: 0, z: 0, px: 0, pz: 40 }); w.run(0.9 + 0.42);
  near(a.hp, 1000 - 132 * 1.5); w.run(1); assert.ok(b.hp < 1000 && c.hp < 1000); near(1000 - b.hp, 132 * T.thunder.edge * T.chain.share * 1.5); near(1000 - c.hp, 132 * T.thunder.edge * T.chain.share ** 2 * 1.5);
  const v = world(), d = v.add(0, 12), e = v.add(0, 16, true); v.bolt.cast('thunder', { x: 0, z: 0, px: 0, pz: 12 }); v.run(3); assert.equal(e.hp, 1000); assert.ok(d.hp < 1000); // 마른 자리의 마른 적에게서는 옮아가지 않는다
});
test('외우는 동안 그만두면 아무 일도 없고, clear는 떨어질 낙뢰까지 지운다', () => {
  const w = world(), a = w.add(0, 10, true); w.at(a); w.bolt.cast('bolt'); w.run(0.2); w.bolt.cancel(); w.run(1); assert.equal(w.hurts.length, 0);
  w.bolt.cast('thunder', { x: 0, z: 0, px: 0, pz: 10 }); w.run(1); assert.equal(w.bolt.strikes.length, 1); w.bolt.clear(); w.run(2); assert.equal(w.hurts.length, 0); assert.equal(w.bolt.rest.thunder, 0);
});
test('아무렇게나 2000번: 한 번개가 같은 적을 두 번 치지 않고, 옮아간 수는 정한 수를 넘지 않고, 건넌 거리는 6 m를 넘지 않는다', () => {
  let s = 7; const R = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); let most = 0, sum = 0;
  for (let k = 0; k < 2000; k++) {
    const rain = R() < 0.5, w = world(rain ? { rain: [0, 12, 6 + R() * 10] } : {}); for (let i = 0; i < 2 + R() * 12; i++) w.add((R() - 0.5) * 16, 6 + R() * 16, R() < 0.6); w.at(w.foes[0]); w.bolt.cast('bolt'); w.run(1.5);
    const ids = w.hurts.map(h => h[0]); assert.equal(new Set(ids).size, ids.length); const first = w.bolt.events.find(e => e.type === 'bolt') as any, cap = first.foe && w.io.raining(first.foe.x, first.foe.z) ? T.chain.rain : T.chain.dry; assert.ok(ids.length <= 1 + cap);
    for (const e of w.bolt.events) if (e.type === 'hop') { const h = e as any; assert.ok(Math.hypot(h.foe.x - h.from.x, h.foe.z - h.from.z) - h.foe.r < T.chain.reach + 1e-9); assert.ok(w.io.wet(h.foe)); } most = Math.max(most, ids.length - 1); sum += ids.length - 1;
  }
  console.log(`      가장 많이 옮아간 수 ${most}, 평균 ${(sum / 2000).toFixed(2)}`); assert.equal(most, T.chain.rain);
});
console.log('모두 확인 ' + n + '가지');
