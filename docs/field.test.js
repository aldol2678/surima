'use strict';
/* 필드 사냥의 규칙(field-rules.js) 단위 시험. 브라우저 없이: node docs/field.test.js */
const assert = require('node:assert'), F = require('../field-rules.js'), I = require('../invasion-rules.js'), W = require('../workshop-rules.js');
let n = 0; const test = (name, f) => { Math.random = F.rng(5); f(); n++; console.log('확인  ' + name); };
const DT = 1 / 60;
// 본편과 같은 순서로 도는 판: 필드 규칙 → 적 한 마리씩
function stage(at) {
  const run = I.createRun(1, { range: true }), field = F.createField(), me = { x: 0, y: 0, z: 0, ...at }, log = [];
  const world = { goal: () => null, strike() {}, integrity: () => 1, crush: () => [], mind: field.mind, move: field.move, knocked: field.knocked };
  field.io.drop = (kind, cause) => W.drop(kind, cause); field.fill(run);
  const g = { run, field, me, log, foes: (kind) => run.foes.filter(f => !f.dead && (!kind || f.kind === kind)),
    go(sec, each) { for (let t = 0; t < sec; t += DT) { if (each) each(t); field.step(DT, run, me); run.step(DT, world); for (const e of run.events.splice(0)) if (e.type === 'die') field.killed(e.foe, e.cause); for (const e of field.events.splice(0)) log.push(e); } },
    // 한 무리만 남긴다
    only(i) { for (const p of field.packs) if (p.i !== i) { for (const f of p.foes) f.dead = true; p.foes = []; p.gone = 0; } run.foes = run.foes.filter(f => !f.dead); return field.packs[i] ? field.packs[i].foes : []; },
    seen: (type) => log.filter(e => e.type === type).length };
  return g;
}
const near = (g, f, d) => { g.me.x = f.x + d; g.me.z = f.z; };

test('땅: 길·무리·길잡이·시작 자리는 모두 구역 안이고 높이 0이다', () => {
  const spots = [F.START, F.STALL, ...F.PACKS, ...F.PATHS.flat().map(([x, z]) => ({ x, z })), F.MARKS.ring, { x: F.MARKS.ruin.x + 4, z: F.MARKS.ruin.z + 4 }, { x: F.TREE.x - 5, z: F.TREE.z }];
  for (const p of spots) { assert.ok(F.edge(p.x, p.z) < -1, JSON.stringify(p) + F.edge(p.x, p.z)); if (F.toLine(F.STREAM, p.x, p.z) > 4) assert.equal(F.groundY(p.x, p.z), 0); }
});
test('땅: 끝은 어디나 비탈이나 물이다. 보이지 않는 벽이 없다', () => {
  let n = 0, flat = [];
  for (let x = -110; x <= 110; x += 2) for (let z = -100; z <= 312; z += 2) { const d = F.edge(x, z); if (d < 3.5 || d > 5.5) continue; n++; const y = F.groundY(x, z); if (y > F.WATER - 0.1 && y < 0.7) flat.push([x, z, +y.toFixed(2)]); }
  assert.ok(n > 200); assert.ok(flat.length < n * 0.02, `${flat.length}/${n} ` + flat.slice(0, 6).join(' | '));
});
test('땅: 어디서 어디로 밀어도 구역 밖으로 나가거나 나무에 박히지 않는다', () => {
  const R = F.rng(9); let x = F.START.x, z = F.START.z, far = 0;
  for (let i = 0, a = 0; i < 60000; i++) { if (i % 40 === 0) a = R() * 7; const s = F.slide(x + Math.sin(a) * 0.23, z + Math.cos(a) * 0.23, F.BODY.r, 0); x = s.x; z = s.z; far = Math.max(far, z); assert.ok(F.edge(x, z) < 0.05, [x, z] + ''); }
  for (const [cx, cz, r] of F.solids().list) if (F.edge(cx, cz) < -2) { const s = F.slide(cx + 0.01, cz, 0.35, 0); assert.ok(F.edge(s.x, s.z) < 0.05); }
});
test('길: 마을에서 세 길잡이까지 걸어서 이어진다', () => {
  const C = 1, key = (x, z) => x * 4096 + z, ok = (x, z) => { const s = F.slide(x, z, F.BODY.r, 0); return Math.hypot(s.x - x, s.z - z) < 0.05; }, seen = new Set([key(1, 33)]), q = [[1, 33]];
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[C, 0], [-C, 0], [0, C], [0, -C]]) { const k = key(x + a, z + b); if (seen.has(k) || !ok(x + a, z + b)) continue; seen.add(k); q.push([x + a, z + b]); } }
  for (const [x, z] of [[-33, 157], [46, 143], [8, 264], [0, 10], [13, 100]]) assert.ok(seen.has(key(x, z)), [x, z] + '');
  for (const p of F.PACKS) assert.ok(seen.has(key(p.x, p.z)), '무리 ' + [p.x, p.z]);
});
test('부서지는 물건: 무리마다 상한 안이고, 나무·바위와 겹치지 않는다', () => {
  for (const s of F.SPOTS) { const list = F.pieces(s.id); assert.ok(list.length > 5 && list.length <= F.MAX_PIECES, s.id + list.length); for (const p of list) { assert.ok(Math.hypot(p.x - s.x, p.z - s.z) < s.r + 2.5, s.id + p.kind); for (const c of F.solids().near(p.x, p.z)) assert.ok(Math.hypot(p.x - c[0], p.z - c[1]) > c[2] + 0.2, s.id + ' ' + p.kind); } }
  // 두 무리가 함께 깨어 있을 일이 없거나, 적어도 저마다의 자리는 겹치지 않는다
  for (const a of F.SPOTS) for (const b of F.SPOTS) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r);
});
test('무리: 처음에는 가만히 있고, 가까이 가면 알아챈 다음에 덤빈다', () => {
  for (const [i, kind] of [[0, 'fox'], [1, 'horn'], [2, 'spore'], [7, 'giant']]) {
    const g = stage({ x: 0, z: 0 }), foes = g.only(i), k = F.KINDS[kind], f = foes[0]; g.me.x = f.x; g.me.z = f.z - k.sight - 9; g.go(3); assert.equal(g.seen('notice'), 0, kind);
    near(g, f, -(k.sight - 2)); g.go(k.notice * 0.8); assert.ok(foes.every(o => o.act === 'notice'), kind + foes.map(o => o.act)); assert.ok(g.seen('notice') >= 1); assert.equal(g.field.stats.hits, 0);
    g.go(1.2); assert.ok(foes.every(o => o.act !== 'idle' && o.act !== 'notice'), kind);
  }
});
test('무리: 멀리서 맞히면 떼가 함께 덤빈다', () => {
  const g = stage({ x: 0, z: 0 }), foes = g.only(3); g.me.x = foes[0].x + 28; g.me.z = foes[0].z; g.go(0.5); assert.ok(foes.every(f => f.act === 'idle')); g.run.wound(foes[1], 5, 'fire', 0, 0, 0); g.field.struck(foes[1], 'water'); g.go(2); assert.ok(foes.every(f => !['idle', 'notice'].includes(f.act)));
});
test('무리: 멀리 달아나면 그만두고 제자리로 돌아가 다 낫는다', () => {
  for (const i of [0, 1, 2]) { const g = stage(), foes = g.only(i), f = foes[0]; near(g, f, 8); g.go(2.5); g.run.wound(f, 10, 'fire', 0, 0, 0); g.me.x = 0; g.me.z = 20; g.go(0.5); g.go(2); assert.ok(g.seen('lose') >= 1); g.go(14); for (const o of foes) { assert.equal(o.act, 'idle'); assert.ok(Math.hypot(o.x - o.hx, o.z - o.hz) < 6); assert.equal(o.hp, o.max); } }
});
test('덤불여우: 몸을 낮춘 다음 뛰어들고, 옆으로 비키면 맞지 않는다', () => {
  const g = stage(), foes = g.only(0); near(g, foes[0], 6); g.go(8); assert.ok(g.seen('leap') >= 2 && g.seen('land') >= 2, '뛰어들기 ' + g.seen('leap')); assert.ok(g.field.stats.hits >= 1, '가만히 있으면 맞는다'); let top = 0; g.go(6, () => { for (const f of foes) top = Math.max(top, f.y); }); assert.ok(top > 1 && top < 1.5, '높이 ' + top);
  const h = stage(), two = h.only(0); near(h, two[0], 6); let side = null; h.go(12, () => { const f = two.find(o => o.act === 'leap'); if (f) { if (!side) side = [Math.cos(f.face), -Math.sin(f.face)]; h.me.x += side[0] * 5.4 * DT; h.me.z += side[1] * 5.4 * DT; } else side = null; }); assert.ok(h.field.stats.hits <= 2, '비켰는데 ' + h.field.stats.hits);
});
test('뿔멧: 한 줄로 내달리고, 나무에 부딪히면 어질어질하다', () => {
  const g = stage(), foes = g.only(1); near(g, foes[0], 9); g.go(9); assert.ok(g.seen('dash') >= 2); assert.ok(g.field.stats.hits >= 1);
  const h = stage(), [f] = h.only(1), t = F.solids().list.find(c => c[2] < 0.5 && Math.hypot(c[0] - f.x, c[1] - f.z) < 40 && F.edge(c[0], c[1]) < -8); h.field.packs[1].foes = [f]; f.x = t[0] + 6; f.z = t[1]; f.hx = f.x; f.hz = f.z; h.me.x = t[0] - 5; h.me.z = t[1]; Object.assign(f, { act: 'dash', t: 0, face: -Math.PI / 2 }); h.go(0.8); assert.equal(f.act, 'stun'); assert.equal(h.seen('stun'), 1);
});
test('떠돌이 홀씨: 다가가면 물러나고, 느린 포자를 쏜다', () => {
  const g = stage(), foes = g.only(2), f = foes[0]; near(g, f, 4); g.go(4); assert.ok(Math.hypot(f.x - g.me.x, f.z - g.me.z) > 6, '물러난 거리'); g.go(5); assert.ok(g.seen('shoot') >= 2); assert.ok(g.field.stats.hits >= 1);
});
test('이끼거인: 세 가지 공격을 모두 쓰고, 반피 아래에서 거세진다', () => {
  const g = stage(), [f] = g.only(7); g.me.x = f.x + 9; g.me.z = f.z; const moves = new Set(); g.go(40, () => { g.field.hp = 100; if (f.act === 'windup') moves.add(f.move); const a = Math.atan2(g.me.x - f.x, g.me.z - f.z) + 0.02; g.me.x = f.x + Math.sin(a) * 11; g.me.z = f.z + Math.cos(a) * 11; const s = F.slide(g.me.x, g.me.z, 0.35, 0); g.me.x = s.x; g.me.z = s.z; });
  assert.ok(moves.has('throw') && moves.has('charge'), [...moves] + ''); f.hp = 400; g.me.x = f.x + 4; g.me.z = f.z; g.go(8, () => { g.field.hp = 100; if (f.act === 'windup') moves.add(f.move); if (Math.hypot(g.me.x - f.x, g.me.z - f.z) > 5) { g.me.x = f.x + 4; g.me.z = f.z; } }); assert.ok(moves.has('slam')); assert.ok(f.rage); assert.ok(g.seen('rage') === 1);
});
test('이끼거인: 선돌을 들이받으면 어질어질하고 크게 다친다. 원소로는 비틀거리지 않는다', () => {
  const g = stage(), [f] = g.only(7); g.field.io.topple = () => true; g.field.io.walk = (x, y, z, dx, dz) => ({ x: x + dx, z: z + dz, floor: 0, bump: f.act === 'dash' && f.t > 0.5 }); g.me.x = f.x; g.me.z = f.z + 12; Object.assign(f, { act: 'dash', t: 0, face: 0, move: 'charge' }); g.go(0.8);
  assert.equal(f.act, 'stun'); assert.equal(f.stun, F.KINDS.giant.stun); assert.equal(f.hp, 950 - 70); g.field.struck(f, 'earth'); assert.equal(f.daze, 0);
});
test('원소마다 반응이 다르다: 불은 타고, 물은 느려지고 불을 끄고, 흙은 비틀거리고, 증기는 겨누지 못한다', () => {
  const g = stage(), [f] = g.only(1); near(g, f, 12); g.go(1.5); const hp = f.hp; g.field.struck(f, 'fire'); g.go(1.5); assert.ok(f.hp < hp - 4 && f.burn > 0); g.field.struck(f, 'water'); assert.ok(f.burn === 0 && f.wet > 0); g.field.struck(f, 'earth'); assert.ok(f.daze > 0); g.field.struck(f, 'steam'); assert.ok(f.blind > 0);
});
test('체력: 쓰러지면 마을에서 일어나고, 적은 모두 제자리에서 다 나아 있다', () => {
  const g = stage(), foes = g.only(0); near(g, foes[0], 3); g.go(3); g.field.hp = 1; g.field.hurtRest = 0; g.go(6, () => { if (g.field.phase === 'play') g.field.hp = Math.min(g.field.hp, 1); }); assert.ok(g.field.falls >= 1); g.go(3, () => { if (g.log.some(e => e.type === 'wake')) { g.me.x = F.START.x; g.me.z = F.START.z; } }); assert.ok(g.seen('wake') >= 1); g.go(2); assert.equal(g.field.phase, 'play'); assert.equal(g.field.hp, 100); assert.ok(g.foes().every(f => f.act === 'idle' && f.hp === f.max));
});
test('체력: 구르는 앞부분에는 맞지 않고, 싸움이 끝나야 찬다', () => {
  const g = stage({ x: 0, z: 90 }); g.only(-1); assert.ok(g.field.roll(1, 0)); assert.equal(g.field.hurt(10, '시험'), false); g.go(1); assert.ok(g.field.hurt(50, '시험')); g.go(3); assert.equal(g.field.hp, 50); g.go(6); assert.ok(g.field.hp > 55 && g.field.hp < 75); g.me.z = 10; g.go(3); assert.equal(g.field.hp, 100);
});
test('마력: 싸우는 동안 가장 느리고 마을에서 가장 빠르다', () => {
  const g = stage(), foes = g.only(0); g.go(0.1); assert.equal(g.field.manaRate(), F.MANA.home); near(g, foes[0], 8); g.go(2); assert.equal(g.field.manaRate(), F.MANA.fight); assert.ok(F.MANA.fight * 1.5 < 10, '불 탄을 끝까지 모으는 동안 드는 마력보다 적게 찬다');
});
test('재료: 잡은 적마다 떨어지고, 다가가면 주워진다. 우두머리는 네 가지를 모두 준다', () => {
  for (const [i, kind, want] of [[0, 'fox', 'tooth'], [1, 'horn', 'tile'], [2, 'spore', 'wood']]) { const g = stage(), f = g.only(i)[0]; g.me.x = f.x + 40; g.me.z = f.z; g.go(0.1); const back = g.field.killed({ ...f }, 'fire'); assert.equal(back, F.MANA.kill); assert.ok(g.field.drops.length >= 1 && g.field.drops.every(d => d.cat === want), kind); const at = g.field.drops[0]; g.only(-1); g.me.x = at.x; g.me.z = at.z; g.go(3); assert.equal(g.field.drops.length, 0); assert.ok(g.log.filter(e => e.type === 'take').every(e => e.cat === want)); }
  const g = stage(); g.field.killed({ kind: 'giant', x: 8, z: 264 }, 'fire'); assert.equal(new Set(g.field.drops.map(d => d.cat)).size, 4); assert.equal(g.seen('victory') + g.field.events.filter(e => e.type === 'victory').length, 1);
});
test('다시 나오기: 마을에 돌아가 있으면 잡은 무리가 다시 채워진다', () => {
  const g = stage(), count = g.foes().length; g.me.z = 90; g.only(-1); g.go(30); assert.equal(g.foes().length, 0); g.me.z = 5; g.go(1); assert.equal(g.foes().length, count);
});
test('다른 모드의 값은 그대로다', () => { const M = I.MODES; assert.equal(M.field.field, true); for (const k of Object.keys(M)) if (k !== 'field') assert.ok(!M[k].field, k); assert.deepEqual(W.drop('den', 'fire'), { tooth: 1 }); assert.deepEqual(W.drop('rammer', 'stone'), { stone: 3 }); assert.equal(W.MANA.regen, 12); });
console.log(`모두 확인 ${n}가지`);
