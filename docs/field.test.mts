/* 필드 사냥의 규칙(src/field-rules.ts) 단위 시험. 브라우저 없이: node docs/field.test.mts */
import assert from 'node:assert';
import F from '../src/field-rules.ts';
import I from '../invasion-rules.js';
import W from '../workshop-rules.js';
let n = 0; const test = (name, f) => { Math.random = F.rng(5); f(); n++; console.log('확인  ' + name); };
const DT = 1 / 60;
// 본편과 같은 순서로 도는 판: 필드 규칙 → 적 한 마리씩
function stage(at?) {
  const run = I.createRun(1, { range: true }), field = F.createField(), me = { x: 0, y: 0, z: 0, ...at }, log = [];
  const world = { goal: () => null, strike() {}, integrity: () => 1, crush: () => [], mind: field.mind, move: field.move, knocked: field.knocked };
  field.io.drop = (kind, cause) => W.drop(kind, cause); field.fill(run);
  const g = { run, field, me, log, world, foes: (kind?) => run.foes.filter(f => !f.dead && (!kind || f.kind === kind)),
    go(sec, each?) { for (let t = 0; t < sec; t += DT) { if (each) each(t); field.step(DT, run, me); run.step(DT, world); for (const e of run.events.splice(0)) if (e.type === 'die') field.killed(e.foe, e.cause); for (const e of field.events.splice(0)) log.push(e); } },
    // 한 무리만 남긴다
    only(i) { for (const p of field.packs) if (p.i !== i) { for (const f of p.foes) f.dead = true; p.foes = []; p.gone = 0; } run.foes = run.foes.filter(f => !f.dead); return field.packs[i] ? field.packs[i].foes : []; },
    seen: (type) => log.filter(e => e.type === type).length };
  return g;
}
const near = (g, f, d) => { g.me.x = f.x + d; g.me.z = f.z; };
// 적은 앞을 본다. 적이 보는 쪽으로 d m 앞에 선다 (음수면 등 뒤). 어슬렁거려 돌아서지 않게 붙들어 둔다
const front = (g, f, d) => { f.wander = 99; f.tx = f.x; f.tz = f.z; g.me.x = f.x + Math.sin(f.face) * d; g.me.z = f.z + Math.cos(f.face) * d; };
// 앞으로 d m가 바위나 풀숲에 가리지 않는 쪽으로 돌려 세운 다음 그 앞에 선다. 숨는 자리가 늘어서 아무 데나 서면 가려질 수 있다
const open = (g, f, d) => { for (let k = 0; k < 24; k++) { const a = f.face + k * Math.PI / 12, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; if (F.trace(f.x, 1.2, f.z, x, 1.1, z, 0.02) < 0 && F.grassIn(x, z) < -1 && F.edge(x, z) < -2) { f.face = a; front(g, f, d); return; } } assert.fail('트인 자리가 없다'); };

test('땅: 길·무리·길잡이·시작 자리는 모두 구역 안이고 높이 0이다', () => {
  const spots = [F.START, F.STALL, ...F.PACKS, ...F.PATHS.flat().map(([x, z]) => ({ x, z })), F.MARKS.ring, { x: F.MARKS.ruin.x + 4, z: F.MARKS.ruin.z + 4 }, { x: F.TREE.x - 5, z: F.TREE.z }];
  for (const p of spots) { assert.ok(F.edge(p.x, p.z) < -1, JSON.stringify(p) + F.edge(p.x, p.z)); if (F.streamD(p.x, p.z) > 4) assert.equal(F.groundY(p.x, p.z), 0); }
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
  F.unlock(true); /* 골짜기의 무리는 목이 열려야 닿는다 */
  const C = 1, key = (x, z) => x * 4096 + z, ok = (x, z) => { const s = F.slide(x, z, F.BODY.r, 0); return Math.hypot(s.x - x, s.z - z) < 0.05; }, seen = new Set([key(1, 33)]), q = [[1, 33]];
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[C, 0], [-C, 0], [0, C], [0, -C]]) { const k = key(x + a, z + b); if (seen.has(k) || !ok(x + a, z + b)) continue; seen.add(k); q.push([x + a, z + b]); } }
  for (const [x, z] of [[-33, 157], [46, 143], [8, 264], [0, 10], [13, 100]]) assert.ok(seen.has(key(x, z)), [x, z] + '');
  for (const p of F.PACKS) assert.ok(seen.has(key(p.x, p.z)), '무리 ' + [p.x, p.z]);
  F.unlock(false);
});
test('부서지는 물건: 무리마다 상한 안이고, 나무·바위와 겹치지 않는다', () => {
  for (const s of F.SPOTS) { const list = F.pieces(s.id); assert.ok(list.length > 5 && list.length <= F.MAX_PIECES, s.id + list.length); for (const p of list) { assert.ok(Math.hypot(p.x - s.x, p.z - s.z) < s.r + 2.5, s.id + p.kind); for (const c of F.solids().near(p.x, p.z)) assert.ok(Math.hypot(p.x - c[0], p.z - c[1]) > c[2] + 0.2, s.id + ' ' + p.kind); } }
  // 두 무리가 함께 깨어 있을 일이 없거나, 적어도 저마다의 자리는 겹치지 않는다
  for (const a of F.SPOTS) for (const b of F.SPOTS) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r);
});
/* 아래 셋은 적의 눈이 들어오면서 뜻이 바뀌었다 (docs/SENSE_MAP.md "뜻이 바뀐 시험").
   전에는 거리만 맞으면 온 무리가 곧바로 알아챘다. 지금은 앞에 있어야 보이고, 의심하는 시간이 있고, 못 본 동료는 1.5초 늦다 */
test('무리: 처음에는 가만히 있고, 등 뒤에서는 모르고, 앞으로 가면 의심한 다음 알아채고 덤빈다', () => {
  for (const [i, kind] of [[0, 'fox'], [1, 'horn'], [2, 'spore'], [7, 'giant']] as const) {
    const g = stage({ x: 0, z: 0 }), foes = g.only(i), k = F.KINDS[kind], f = foes[0], m = g.field.sense.of(f); g.me.x = f.x; g.me.z = f.z - k.sight - 9; g.go(3); assert.equal(g.seen('notice'), 0, kind);
    for (const o of foes) if (o !== f) { o.dead = true; } g.field.packs[i].foes = [f]; g.run.foes = [f]; // 먼저 한 마리만 본다
    front(g, f, -5); g.go(3); assert.equal(f.act, 'idle', kind + ' 등 뒤 5 m에 서 있다'); assert.equal(m.mark, ''); assert.equal(g.seen('suspect'), 0);
    front(g, f, k.sight + 2); g.go(3); assert.equal(m.mark, '', kind + ' 보이는 거리 밖');
    front(g, f, k.sight - 2); g.go(0.45); assert.equal(m.mark, '?', kind + ' 의심'); assert.equal(f.act, 'idle'); g.go(0.65); assert.equal(m.mark, '!', kind + ' 알아챔'); assert.equal(f.act, 'notice', kind); assert.equal(g.seen('notice'), 1);
    assert.equal(g.field.stats.hits, 0); g.go(k.notice + 0.6); assert.ok(f.act !== 'idle' && f.act !== 'notice', kind + f.act); assert.equal(g.seen('notice'), 1, '한 번만 놀란다');
  }
  // 무리: 1.5초 뒤에 못 본 동료도 6 m 안이면 깨고, 밖이면 돌아본다. 그래서 3초 뒤에는 모르는 적이 없고, 버티고 있으면 9초 안에 모두 싸움에 낀다
  for (const i of [0, 1, 2, 3, 4, 5, 6]) {
    const g = stage({ x: 0, z: 0 }), foes = g.only(i), f = foes[0], joined = new Set(); open(g, f, F.KINDS[f.kind].sight - 2); g.go(3); assert.ok(foes.every(o => g.field.sense.of(o).state !== 'calm'), i + ' ' + foes.map(o => g.field.sense.of(o).state));
    g.go(6, () => { g.field.hp = 100; for (const o of foes) if (!['idle', 'notice'].includes(o.act)) joined.add(o); }); assert.equal(joined.size, foes.length, i + ' ' + foes.map(o => o.act));
  }
});
test('무리: 멀리서 맞히면 맞은 적이 바로 깨고, 못 본 동료는 1.5초 뒤에 함께 덤빈다', () => {
  const g = stage({ x: 0, z: 0 }), foes = g.only(3), S = g.field.sense; g.me.x = foes[0].x + 22; g.me.z = foes[0].z; g.go(0.5); assert.ok(foes.every(f => f.act === 'idle')); g.run.wound(foes[1], 5, 'fire', 0, 0, 0); g.field.struck(foes[1], 'water');
  assert.equal(foes[1].act, 'notice'); const at = foes.map(() => 0); let t = 0; const blind = foes.filter(f => S.of(f).mark !== '!').length; assert.ok(blind >= 1, '등을 돌린 동료가 있어야 이 시험이 뜻이 있다');
  g.go(4, () => { t += DT; foes.forEach((f, i) => { if (!at[i] && S.of(f).mark === '!') at[i] = t; }); }); assert.ok(at.every(x => x > 0), at + ''); assert.ok(Math.max(...at) > 1.4 && Math.max(...at) < 1.8, '못 본 동료 ' + at); // 22 m 밖은 보이지 않아 쫓다가 한 번 놓친다. 그래도 맞은 쪽을 찾아와서 모두 닿는다
  const least = foes.map(() => 99); g.go(8, () => { g.field.hp = 100; foes.forEach((f, i) => { least[i] = Math.min(least[i], Math.hypot(f.x - g.me.x, f.z - g.me.z)); }); }); assert.ok(least.every(d => d < 4), '찾아온 거리 ' + least.map(d => d.toFixed(1)));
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
  const g = stage(), foes = g.only(2), f = foes[0]; front(g, f, 4); g.go(4); assert.ok(Math.hypot(f.x - g.me.x, f.z - g.me.z) > 6, '물러난 거리'); g.go(5); assert.ok(g.seen('shoot') >= 2); assert.ok(g.field.stats.hits >= 1);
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
test('체력: 피한 직후에는 맞지 않고, 싸움이 끝나야 찬다', () => {
  const g = stage({ x: 0, z: 90 }); g.only(-1); assert.ok(g.field.dodge(1, 0, false)); assert.equal(g.field.hurt(10, '시험'), false); g.go(1); assert.ok(g.field.hurt(50, '시험')); g.go(3); assert.equal(g.field.hp, 50); g.go(6); assert.ok(g.field.hp > 55 && g.field.hp < 75); g.me.z = 10; g.go(3); assert.equal(g.field.hp, 100);
});
test('피하기: 마력이 되면 블링크, 모자라면 짧은 회피. 맞지 않는 시간과 다시 쓰기까지의 시간이 정한 값이다', () => {
  for (const [rich, K, kind] of [[true, F.BLINK, 'blink'], [false, F.STEP, 'step']] as const) for (const dt of [1 / 60, 1 / 30]) {
    const g = stage({ x: 0, z: 90 }), f = g.field; g.only(-1); assert.equal(f.dodge(0, 0, rich, () => 0), null, '방향이 없으면 나가지 않는다'); let asked = null; const o = f.dodge(3, 4, rich, (x, z) => (asked = [x, z])); assert.equal(o.kind, kind); assert.deepEqual(asked, rich ? [0.6, 0.8] : null);
    let x = 0, z = 0, t = 0, safe = 0; while (f.dodgeRest > 0) { const v = f.pushOf(dt); if (v) { x += v[0] * dt; z += v[1] * dt; } f.tick(dt); f.step(dt, g.run, g.me); t += dt; if (f.safe > 0) safe += dt; assert.ok(t < 5); if (f.dodgeRest > 0.001) assert.equal(f.dodge(1, 0, rich, () => 0), null); }
    assert.ok(Math.abs(t - K.rest) < dt * 1.5, kind + ' 쉼 ' + t); assert.ok(Math.abs(safe - K.safe) <= dt + 1e-9, kind + ' 무적 ' + safe); if (!rich) { assert.ok(Math.abs(Math.hypot(x, z) - K.dist) < 1e-6, '거리 ' + Math.hypot(x, z)); assert.ok(Math.abs(x / z - 0.75) < 1e-9); } assert.ok(f.dodge(1, 0, rich, () => 0));
  }
  const g = stage(); g.field.phase = 'down'; assert.equal(g.field.dodge(1, 0, true, () => 0), null);
});
test('딱 맞춘 회피: 0.2초 안에 닿을 공격을 맞힌다. 실제로 맞은 때와 견준다', () => {
  const count = {};
  for (const [pack, kind, d] of [[0, 'fox', 5], [1, 'horn', 9], [2, 'spore', 9], [7, 'giant', 4], [7, 'giant', 12], [7, 'giant', 18]] as const) for (let seed = 0; seed < 4; seed++) {
    Math.random = F.rng(seed + 40); const g = stage(), foes = g.only(pack); near(g, foes[0], d); const say = [], hits = []; let t = 0, was = 0; const x = g.me.x, z = g.me.z; if (seed % 2 && kind === 'giant') foes[0].hp = 400;
    for (; t < 40; t += DT) { if (kind === 'giant') { const a = t * 0.13; g.me.x = foes[0].hx + Math.sin(a) * d; g.me.z = foes[0].hz + Math.cos(a) * d; } else { g.me.x = x; g.me.z = z; } g.field.hp = 100; g.field.hurtRest = 0; const by = g.field.threat(F.SLOW.within); g.go(DT * 0.5); say.push([t, !!by]); if (g.field.stats.hits > was) { was = g.field.stats.hits; hits.push(t); } }
    for (const h of hits) { const k = say.filter(([q]) => q >= h - 0.13 && q <= h - 0.03); assert.ok(k.some(q => q[1]), `${kind} ${d}m ${h.toFixed(2)}초의 공격을 미리 알지 못함`); }
    for (const [q, on] of say) if (on && q < 39.5) assert.ok(hits.some(h => h >= q - 0.02 && h <= q + 0.26), `${kind} ${d}m ${q.toFixed(2)}초: 오지 않은 공격`);
    count[kind] = (count[kind] || 0) + hits.length;
  }
  for (const k of ['fox', 'horn', 'spore', 'giant']) assert.ok(count[k] >= 5, k + ' ' + count[k]); console.log('      맞은 공격 ' + JSON.stringify(count));
});
test('딱 맞춘 회피는 0.4초 느려지고, 5초에 한 번만 일어난다. 너무 이르거나 늦으면 일어나지 않는다', () => {
  const g = stage({ x: 0, z: 90 }), f = g.field; g.only(-1); const rock = (life) => f.shots.push({ kind: 'rock', x: 0, y: 3, z: 90, vx: 0, vy: 0, vz: 0, r: 0.8, damage: 1, life, full: 1, tx: g.me.x, tz: g.me.z, boom: 3, who: '시험' });
  g.go(DT); rock(0.5); assert.equal(f.dodge(1, 0, true, () => 0).perfect, false); assert.equal(f.slow, 0); f.shots.length = 0; f.tick(3); rock(0.15); assert.ok(f.dodge(1, 0, true, () => 0).perfect); assert.equal(f.slow, F.SLOW.time); f.tick(0.39); assert.ok(f.slow > 0); f.tick(0.02); assert.equal(f.slow, 0);
  f.shots.length = 0; f.tick(3); rock(0.15); assert.equal(f.dodge(1, 0, true, () => 0).perfect, false, '5초 안에 두 번'); f.shots.length = 0; f.tick(3); rock(0.15); assert.ok(f.dodge(1, 0, false).perfect, '짧은 회피도 된다');
});
test('딱 맞춰 피한 공격에는 맞지 않는다. 어느 쪽으로 피하든, 멈춰 있든 달리든, 거기서 나온 물결과 바위까지', () => {
  // [무리, 거리, 무엇, 성났나]. 세계 시간으로 1초 동안 지켜본다. 같은 적의 다음 공격은 그 안에 오지 않는다
  const tried = {}, name = (o) => o.pack === undefined ? o.kind : o.act === 'windup' && o.move === 'charge' ? 'dash' : o.move === 'slam' && o.act === 'windup' ? 'slam' : o.act === 'windup' ? 'leap' : o.act;
  for (const [pack, d, want, rage] of [[0, 5, 'leap'], [1, 9, 'dash'], [2, 9, 'spore'], [7, 4, 'slam'], [7, 12, 'dash'], [7, 18, 'rock'], [7, 4, 'slam', true], [7, 18, 'rock', true]] as [number, number, string, boolean?][]) for (const rich of [false, true]) for (const turn of [1, 0.75, 0.5, 0]) for (const run of [0, 6]) for (const dt of [1 / 60, 1 / 30]) for (const late of [0, 0.06, 0.12]) {
    Math.random = F.rng(40 + late * 100); const g = stage(), f = g.only(pack)[0], P = g.me, L = g.field; for (const o of L.packs[pack].foes) if (o !== f) o.dead = true; g.run.foes = [f]; if (rage) f.hp = f.max * 0.4;
    let t = 0, since = -1, by = null; const step = (w) => { L.step(w, g.run, P); g.run.step(w, g.world); g.run.events.length = 0; g.log.push(...L.events.splice(0)); };
    for (; t < 40; t += dt) { if (since < 0) { const a = t * 0.13; P.x = f.hx + Math.sin(a) * d; P.z = f.hz + Math.cos(a) * d; L.hp = 100; L.hurtRest = 0; } by = L.threat(F.SLOW.within); if (since < 0 && by && (by.pack === undefined ? by.kind === want : name(by) === want)) since = 0; if (since >= late - 1e-9 && since >= 0) break; if (since >= 0) since += dt; step(dt); }
    if (!by) continue; const a = Math.atan2(by.x - P.x, by.z - P.z) + Math.PI * turn, ux = Math.sin(a), uz = Math.cos(a), key = want + (rage ? '+' : ''); g.log.length = 0; const o = L.dodge(ux, uz, rich, () => ({})); assert.ok(o.perfect); if (rich) { P.x += o.ux * F.BLINK.dist; P.z += o.uz * F.BLINK.dist; }
    for (let w = 0; w < 1;) { const v = L.pushOf(dt) || [ux * run, uz * run], k = L.slow > 0 ? dt * F.SLOW.rate : dt; P.x += v[0] * dt; P.z += v[1] * dt; L.tick(dt); step(k); w += k; }
    assert.ok(!g.log.some(e => e.type === 'hurt' || e.type === 'down'), `${key} ${rich ? '블링크' : '짧은 회피'} 방향 ${turn} 달리기 ${run} ${late}초 뒤: 피했다고 하고 맞았다`); tried[key] = (tried[key] || 0) + 1;
  }
  assert.equal(Object.keys(tried).length, 7); for (const k in tried) assert.ok(tried[k] >= 60, k + tried[k]); console.log('      피한 공격 ' + JSON.stringify(tried));
});
test('딱 맞춰 피하면 몸이 겹치지 않는다: 여우의 뛰어들기와 두 돌진, 마주 파고들어도', () => {
  const least = {}; for (const [pack, kind, d, act] of [[0, 'fox', 5, 'leap'], [1, 'horn', 9, 'dash'], [7, 'giant', 12, 'dash']] as [number, string, number, string][]) for (const rich of [false, true]) for (const turn of [0, 0.25, 0.5, 0.75, 1]) for (const dt of [1 / 60, 1 / 30]) for (const late of [0, 0.08, 0.16]) for (const from of [0, 2]) {
    Math.random = F.rng(40 + late * 100 + from * 7); const g = stage(), f = g.only(pack).find(f => f.kind === kind), P = g.me, L = g.field; for (const o of L.packs[pack].foes) if (o !== f) o.dead = true; g.run.foes = [f];
    const step = (w) => { L.step(w, g.run, P); g.run.step(w, g.world); g.run.events.length = L.events.length = 0; }; let since = -1, by = null;
    for (let t = 0; t < 40; t += dt) { if (since < 0) { const a = t * 0.13 + from; P.x = f.hx + Math.sin(a) * d; P.z = f.hz + Math.cos(a) * d; L.hp = 100; L.hurtRest = 0; } by = L.threat(F.SLOW.within); if (since < 0 && by === f && f.act === act) since = 0; if (since >= late - 1e-9 && since >= 0) break; if (since >= 0) since += dt; step(dt); }
    if (!by) continue; const a = Math.atan2(f.x - P.x, f.z - P.z) + Math.PI * turn, o = L.dodge(Math.sin(a), Math.cos(a), rich, () => ({})), hits = L.stats.hits; assert.ok(o.perfect); if (rich) { P.x += o.ux * F.BLINK.dist; P.z += o.uz * F.BLINK.dist; }
    let gap = 99; for (let w = 0; w < 1.2;) { const v = L.pushOf(dt) || [0, 0], k = L.slow > 0 ? dt * F.SLOW.rate : dt; P.x += v[0] * dt; P.z += v[1] * dt; L.tick(dt); step(k); w += k; if (f.act === act) gap = Math.min(gap, Math.hypot(f.x - P.x, f.z - P.z) - F.KINDS[kind].radius - F.BODY.r); }
    const key = kind + (rich ? ' 블링크' : ' 짧은 회피'); assert.equal(L.stats.hits, hits, key + ' 맞음'); if (gap > 90) continue; assert.ok(gap > 0.1, `${key} 방향 ${turn} ${late}초 뒤 ${from}: 틈 ${gap.toFixed(2)} m`); const q = least[key] = least[key] || [9, 0]; q[0] = Math.min(q[0], +gap.toFixed(2)); q[1]++;
  }
  assert.equal(Object.keys(least).length, 6); for (const k in least) assert.ok(least[k][1] >= 40, k + least[k][1]); console.log('      가장 좁은 틈(m)과 잰 수 ' + JSON.stringify(least));
});
test('쫓아오는 거리: 덤불여우는 자기 자리에서 28 m까지, 뿔멧은 전처럼 36 m(돌진 중이면 그 끝)까지 따라오고 돌아간다', () => {
  const far = {}; for (const [pack, kind] of [[0, 'fox'], [1, 'horn']] as [number, string][]) for (const turn of [0, 0.7, -0.7]) {
    Math.random = F.rng(7); const g = stage(), f = g.only(pack).find(f => f.kind === kind), P = g.me; for (const o of g.field.packs[pack].foes) if (o !== f) o.dead = true; g.run.foes = [f]; open(g, f, 8); let most = 0, back = false; const a = Math.atan2(-f.hx, 60) * 0.2 + turn;
    g.go(60, () => { g.field.hp = 100; if (f.act === 'back') back = true; if (back || f.act === 'idle' || f.act === 'notice') return; most = Math.max(most, Math.hypot(f.x - f.hx, f.z - f.hz)); const s = Math.hypot(f.x - P.x, f.z - P.z); if (s < 7) { P.x += Math.sin(a) * 6.5 * DT; P.z += Math.cos(a) * 6.5 * DT; } });
    (far[kind] = far[kind] || []).push([+most.toFixed(1), back]);
  }
  console.log('      가장 멀리 온 거리(m)와 돌아갔는가 ' + JSON.stringify(far)); for (const [d, b] of far['fox']) assert.ok(b && d <= 29.5, 'fox ' + d); for (const [d, b] of far['horn']) assert.ok(b && d > 36 && d <= 36 + I.KINDS.horn.dash + 1, 'horn ' + d); assert.ok(far['fox'].every(([d]) => d > 27), JSON.stringify(far));
});
test('덤불여우의 뛰어들기도 28 m를 넘지 않는다: 그 밖에 선 사람은 물리지 않고, 여우는 돌아가 다 낫는다. 안에 있으면 그대로 문다', () => {
  const L = I.KINDS.fox.leash, home = (f, P) => Math.hypot(P.x - f.hx, P.z - f.hz), clear = (f, x, z) => F.edge(x, z) < -2 && F.trace(f.hx, 1.2, f.hz, x, 1.1, z, 0.4) < 0; let far = 0, leaps = 0, most = 0;
  // 한 발 맞히고 가만히 서 있는다. act: 매 틱 주인공을 움직인다
  const play = (pack, i, d, a, sec, act?) => {
    Math.random = F.rng(5); const g = stage(), f = g.only(pack).filter(f => f.kind === 'fox')[i], P = g.me; if (!f) return null; for (const o of g.field.packs[pack].foes) if (o !== f) o.dead = true; g.run.foes = [f];
    const x = f.hx + Math.sin(a) * d, z = f.hz + Math.cos(a) * d; if (!clear(f, x, z)) return null; P.x = x; P.z = z; g.go(0.2); g.run.wound(f, 8, 'fire', 0, 0, 0); g.field.struck(f, 'fire'); const r = { bites: 0, back: false, f, g };
    g.go(sec, (t) => { g.field.hp = 100; if (act) act(t, P, f); if (f.act === 'back') r.back = true; if (f.act === 'leap') most = Math.max(most, Math.hypot(f.x - f.hx, f.z - f.hz)); const n = g.field.stats.hits; if (n > r.bites) { r.bites = n; assert.ok(home(f, P) <= L + 0.2, `${home(f, P).toFixed(2)} m 밖에서 물렸다`); } }); leaps += g.seen('leap'); return r;
  };
  for (const [pack, i] of [[0, 0], [0, 1], [3, 0], [3, 1], [3, 2]]) for (let k = 0; k < 12; k++) for (const d of [28.3, 29, 29.87, 31, 33]) { const r = play(pack, i, d, k * Math.PI / 6, 30); if (!r) continue; far++; assert.equal(r.bites, 0, d + ' m 밖에서 물렸다'); assert.ok(r.back, d + ' m: 돌아가지 않았다'); assert.equal(r.f.act, 'idle'); assert.equal(r.f.hp, r.f.max); }
  assert.ok(far >= 30, '트인 자리가 적다 ' + far); let near = 0, bit = 0, edge = 0;
  for (const [pack, i] of [[0, 0], [0, 1], [3, 0], [3, 1], [3, 2]]) for (let k = 0; k < 12; k++) {
    const r = play(pack, i, 22, k * Math.PI / 6, 14); if (r) { near++; if (r.bites) bit++; } // 안에 가만히 있으면 문다
    const a = k * Math.PI / 6; if (play(pack, i, 27.5, a, 20, (t, P, f) => { const d = 28 + Math.sin(t * 1.7 + k) * 2.4; P.x = f.hx + Math.sin(a) * d; P.z = f.hz + Math.cos(a) * d; })) edge++; // 금을 넘나들어도 밖에서는 물리지 않는다
  }
  console.log(`      밖에 선 판 ${far}, 안에서 물린 판 ${bit}/${near}, 금을 넘나든 판 ${edge}, 뛰어들기 ${leaps}번, 뛰어들어 가장 멀리 간 곳 ${most.toFixed(2)} m`); assert.ok(bit >= near * 0.9 && near >= 10, `안에서도 물지 않는다 ${bit}/${near}`); assert.ok(edge >= 10); assert.ok(most <= L + 0.3, '뛰어들어 넘어간 곳 ' + most);
});
test('딱 맞춰 피한 것은 그 공격뿐이다. 함께 닿으려던 것은 모두 빗나가고, 다음 공격과 딱 맞추지 못한 회피는 그대로 맞는다', () => {
  const g = stage({ x: 0, z: 90 }), f = g.field; g.only(-1); const rock = (life) => { const s = { kind: 'rock', x: 0, y: 3, z: 90, vx: 0, vy: 0, vz: 0, r: 0.8, damage: 10, life, full: 1, tx: 0, tz: 90, boom: 3, who: '시험' }; f.shots.push(s); return s; };
  g.go(DT); rock(0.19); rock(0.17); rock(0.9); assert.ok(f.dodge(1, 0, false).perfect); g.go(0.5); assert.equal(f.hp, 100, '함께 닿으려던 둘은 빗나간다'); g.go(0.5); assert.equal(f.hp, 90, '나중 것은 맞는다');
  f.tick(2); f.hurtRest = 0; f.hp = 100; assert.ok(f.slowRest > 0); rock(0.19); assert.equal(f.dodge(1, 0, false).perfect, false); g.go(0.3); assert.equal(f.hp, 90, '5초 안의 두 번째는 다치지 않는 0.15초뿐이다');
});
test('블링크: 벽·나무·구역 끝을 뚫지 않고, 닿은 자리는 늘 비어 있다 (무작위 10,000번)', () => {
  const R = F.rng(77), S = F.solids(), r = F.BODY.r; let full = 0, zero = 0, n = 0, turned = 0;
  while (n < 10000) {
    const c = S.list[R() * S.list.length | 0], near = R() < 0.6, x = near ? c[0] + (R() - 0.5) * 9 : -90 + R() * 190, z = near ? c[1] + (R() - 0.5) * 9 : -55 + R() * 350, a = R() * 6.2832, p = F.slide(x, z, r); if (p.bump && F.slide(p.x, p.z, r).bump || F.edge(p.x, p.z) > -r) continue; n++;
    const ux = Math.sin(a), uz = Math.cos(a), o = F.blinkTo({ x: p.x, y: 0, z: p.z, ground: true }, ux, uz, null), dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz); assert.ok(l <= F.BLINK.dist + 1e-6 && Math.abs(l - o.d) < 1e-6); assert.ok(Math.abs(o.d * 2 - Math.round(o.d * 2)) < 1e-6);
    if (o.d === 0) { zero++; continue; } if (o.d === F.BLINK.dist) full++; const cos = (dx * ux + dz * uz) / l; assert.ok(cos > Math.cos(0.47)); if (cos < 0.9999) turned++;
    assert.equal(F.slide(o.x, o.z, r).bump, null, '닿은 자리가 막힘'); for (let t = 0; t <= 1.0001; t += 0.01) { const X = p.x + dx * t, Z = p.z + dz * t; assert.ok(F.edge(X, Z) < 0, '구역 밖을 지남'); for (const q of S.near(X, Z)) if (q[3] > 0.9) assert.ok(Math.hypot(X - q[0], Z - q[1]) > q[2], '뚫음 ' + JSON.stringify([p, o, q])); }
  }
  console.log(`      6 m를 다 간 것 ${full}, 비켜 간 것 ${turned}, 제자리 ${zero}`); assert.ok(full > 5000 && turned > 200); assert.ok(zero < 1200, '막힌 곳에 붙거나 구역 끝을 보고 쓴 것 말고는 제자리가 없어야 한다 ' + zero);
});
test('마력: 싸우는 동안 가장 느리고 마을에서 가장 빠르다', () => {
  const g = stage(), foes = g.only(0); g.go(0.1); assert.equal(g.field.manaRate(), F.MANA.home); near(g, foes[0], 8); g.go(2); assert.equal(g.field.manaRate(), F.MANA.fight); assert.ok(F.MANA.fight * 1.5 < 10, '불 탄을 끝까지 모으는 동안 드는 마력보다 적게 찬다');
});
test('재료: 잡은 적마다 떨어지고, 다가가면 주워진다. 우두머리는 네 가지를 모두 준다', () => {
  for (const [i, kind, want] of [[0, 'fox', ['tooth']], [1, 'horn', ['horn', 'tile']], [2, 'spore', ['spore', 'wood']]] as [number, string, string[]][]) { /* 사냥감은 자기 재료를 준다 (B3): 뿔멧은 뿔과 기와, 홀씨는 홀씨주머니와 목재 */ const g = stage(), f = g.only(i)[0]; g.me.x = f.x + 40; g.me.z = f.z; g.go(0.1); const back = g.field.killed({ ...f }, 'fire'); assert.equal(back, F.MANA.kill); assert.ok(g.field.drops.length >= 1 && g.field.drops.every(d => want.includes(d.cat)) && g.field.drops.some(d => d.cat === want[0]), kind); const at = g.field.drops[0]; g.only(-1); g.me.x = at.x; g.me.z = at.z; g.go(3); assert.equal(g.field.drops.length, 0); assert.ok(g.log.filter(e => e.type === 'take').every(e => want.includes(e.cat))); }
  const g = stage(); g.field.killed({ kind: 'giant', x: 8, z: 264 }, 'fire'); assert.equal(new Set(g.field.drops.map(d => d.cat)).size, 5); /* 마을 재료 셋, 이빨, 거인이끼 */ assert.equal(g.seen('victory') + g.field.events.filter(e => e.type === 'victory').length, 1);
});
test('다시 나오기: 마을에 돌아가 있으면 잡은 무리가 다시 채워진다', () => {
  const g = stage(), count = g.foes().length; g.me.z = 90; g.only(-1); g.go(30); assert.equal(g.foes().length, 0); g.me.z = 5; g.go(1); assert.equal(g.foes().length, count);
});
test('다른 모드의 값은 그대로다', () => { const M = I.MODES; assert.equal(M.field.field, true); for (const k of Object.keys(M)) if (k !== 'field') assert.ok(!M[k].field, k); assert.deepEqual(W.drop('den', 'fire'), { tooth: 1 }); assert.deepEqual(W.drop('rammer', 'stone'), { stone: 3 }); assert.equal(W.MANA.regen, 12); });
console.log(`모두 확인 ${n}가지`);
