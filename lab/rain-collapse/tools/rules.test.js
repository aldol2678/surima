'use strict';
/* 규칙 시험 (Node, 의존성 없음)
     node lab/rain-collapse/tools/rules.test.js            전부
     node lab/rain-collapse/tools/rules.test.js 방향        이름 일부만 */
const assert = require('node:assert'), R = require('../src/rules.js'), B = require('../src/bots.js'), core = require('./core.js'), { Sim, DT, DEG, TOPPLE, SPELLS } = R;
const only = process.argv[2] || '', tests = [], test = (n, f) => tests.push([n, f]), run = (s, t, each) => { for (let i = Math.round(t / DT); i > 0; i--) { s.step(); if (each) each(s); s.events.length = 0; } };
const aim = (s, x, z) => { const dx = x - s.hero.x, dz = z - s.hero.z, d = Math.hypot(dx, dz) || 1; s.aim = { x, y: 0, z, dx: dx / d, dz: dz / d }; }, off = (e) => R.turn(e.shown[0], e.shown[1], e.fell[0], e.fell[1]) / DEG;

test('방향: 넘어가기 0.6초 전에 보인 쪽과 실제로 넘어간 쪽', () => {
  // 아무 데나 비를 부르고 기둥을 세우고 떠밀고 바위를 던진다. 넘어가는 기둥 앞에 새 기둥을 세우는 못된 경우도 섞는다
  const all = []; let clash = 0, rolled = [], rams = 0, far = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const s = new Sim(core(), seed, { foes: seed % 2 === 0 }), r = R.lcg(seed * 31), later = []; s.hero.hp = 1e9; s.hero.z = 4;
    run(s, 45, () => {
      s.hero.mana = 100; s.hero.rest.rain = Math.min(s.hero.rest.rain, 8); s.hero.rest.push = Math.min(s.hero.rest.push, 0.6); s.hero.rest.pillar = Math.min(s.hero.rest.pillar, 1.2); if (s.tick % 60 === 0) { s.input.mx = r() * 2 - 1; s.input.mz = r() * 2 - 1; }
      if (!s.hero.cast && r() < 0.06) {
        const k = r(), f = s.pillars.find(p => p.state === 'fall'); aim(s, (r() - 0.5) * 24, (r() - 0.6) * 24);
        if (k < 0.2) s.cast('rain'); else if (k < 0.26) { s.hero.rest.bolt = 0; s.cast('bolt'); } else if (k < 0.5) { if (f && r() < 0.6) aim(s, f.x + f.hx * 3, f.z + f.hz * 3); s.cast('pillar'); } else if (k < 0.92) s.cast('push'); else s.cast('rock');
      }
      for (const e of s.events) { if (e.type === 'smash') clash++; if (e.type === 'land') later.push({ t: s.t + 1.5, id: e.id, e: s.log.filter(x => x.id === e.id).pop() }); }
      for (const l of later) if (!l.done && s.t >= l.t) { l.done = true; const p = s.pillars[l.id]; if (p.state !== 'rubble' || [0, 1, 2, 3, 4, 5].some(k => s.spent[l.id * 6 + k])) continue; let x = 0, z = 0; for (let k = 0; k < 6; k++) { x += s.pose[(l.id * 6 + k) * 7] / 6; z += s.pose[(l.id * 6 + k) * 7 + 2] / 6; } l.e.shown && rolled.push(R.turn(l.e.shown[0], l.e.shown[1], x - l.e.x, z - l.e.z) / DEG); }
    });
    all.push(...s.log.filter(e => e.fell)); rams += s.stat.react.ram; far = Math.max(far, s.stat.react.domino);
  }
  const bad = all.filter(e => !e.shown), v = all.filter(e => e.shown).map(off).sort((a, b) => a - b), at = (a, q) => a[Math.min(a.length - 1, Math.floor(q * a.length))]; rolled.sort((a, b) => a - b);
  console.log(`   넘어간 기둥 ${all.length}개 (연쇄 ${all.filter(e => e.chain).length}, 부딪혀 부서짐 ${clash}, 뿔멧이 들이받음 ${rams}, 가장 긴 도미노 ${far}) · 0.6초 전에 보이지 않은 것 ${bad.length} · 어긋남: 가운데 ${at(v, 0.5).toFixed(2)}도, 99% ${at(v, 0.99).toFixed(2)}도, 가장 나쁜 값 ${v[v.length - 1].toFixed(2)}도`);
  console.log(`   참고: 굴러간 뒤(땅에 닿고 1.5초) 토막들의 가운데로 재면 가운데 ${at(rolled, 0.5).toFixed(2)}도, 가장 나쁜 값 ${rolled[rolled.length - 1].toFixed(2)}도 (${rolled.length}개)`);
  assert(all.length > 300 && !bad.length && v[v.length - 1] <= 15); assert(all.some(e => e.chain) && clash > 0 && rams > 20 && far >= 4);
});

test('땅: 비가 그치고 마르면 처음과 같다 (상태 해시)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = new Sim(core(), seed, { foes: false }), r = R.lcg(seed), first = s.groundHash(), wet = new Set(); for (let k = 0; k < 1 + seed % 3; k++) { s.hero.rest.rain = 0; s.hero.mana = 100; aim(s, (r() - 0.5) * 30, (r() - 0.5) * 30); assert.equal(s.cast('rain'), ''); run(s, 3 + r() * 6, () => wet.add(s.groundHash())); }
    assert(s.groundHash() !== first && wet.size > 5, '비가 땅을 바꾸지 않았다'); let t = 0; while (s.rains.length) { s.step(); } while (s.groundHash() !== first) { s.step(); t += DT; assert(t < 20, '마르지 않는다'); }
    run(s, 5); assert.equal(s.groundHash(), first); assert(s.wet.every(w => w === 0) && s.fuel.every(f => f === R.FIRE.full)); if (seed === 1) console.log(`   ${first} → 젖는 동안 ${wet.size}가지 → 비가 그치고 ${t.toFixed(1)}초 뒤 ${s.groundHash()}`);
    // 마른 땅은 다시 단단하다: 새 기둥이 곧게 서고, 떠밀어도 꿈쩍하지 않는다
    s.hero.mana = 100; s.hero.x = 0; s.hero.z = 15; aim(s, 0, 10); assert.equal(s.cast('pillar'), ''); run(s, 3); const p = s.pillars[R.STONES.length]; assert.equal(Math.hypot(p.tx, p.tz), 0); s.hero.rest.push = 0; assert.equal(s.cast('push'), 'nothing');
  }
});
test('불: 바람 쪽으로 번지고, 비에 꺼지고, 풀이 다시 자라 처음으로 돌아온다', () => {
  let most = 0, back = []; const drift = [];
  for (let k = 0; k < 16; k++) {
    const s = new Sim(core(), k + 1, { foes: false }), first = s.groundHash(), a = k * Math.PI / 8, W = [Math.sin(a), Math.cos(a)]; s.hero.x = 0; s.hero.z = 15; s.ignite(s.cell(0.5, 0.5), []); s.gust = { x: W[0], z: W[1], t: 0 }; const hot = new Set();
    run(s, 5, () => s.fire.forEach((f, i) => f && hot.add(i))); let x = 0, z = 0; for (const i of hot) { x += (i % 20 + 0.5) * 2 - 20 - 1; z += ((i / 20 | 0) + 0.5) * 2 - 20 - 1; } drift.push(R.turn(W[0], W[1], x, z) / DEG);
    if (k % 2) { s.rains.push({ x: 0, z: 0, r: 40, t: 0, lead: 0, last: 3 }); const n = s.burning; assert(n > 5); run(s, 1.5); assert.equal(s.burning, 0, '비에 꺼지지 않는다'); assert(s.stat.react.doused > 0); assert.equal(s.cast('bolt'), ''); run(s, 1); assert.equal(s.burning, 0, '젖은 풀에 불이 붙었다'); }
    let t = 0; while (s.groundHash() !== first) { s.step(); s.events.length = 0; most = Math.max(most, s.burning); t += DT; assert(t < 400, '돌아오지 않는다'); } back.push(t); run(s, 3); assert.equal(s.groundHash(), first);
  }
  console.log(`   바람과 번진 쪽의 어긋남: 가장 나쁜 값 ${Math.max(...drift).toFixed(1)}도 · 함께 탄 칸 최대 ${most} (상한 ${R.FIRE.max}) · 처음 땅으로 돌아오기까지 ${Math.min(...back).toFixed(0)}~${Math.max(...back).toFixed(0)}초`); assert(Math.max(...drift) < 30 && most <= R.FIRE.max);
});
test('번개: 이어진 웅덩이의 적만 함께 감전된다. 마른 풀이면 불이 붙는다', () => {
  const s = new Sim(core(), 1, { foes: false }); s.hero.z = 15; s.rains.push({ x: 0, z: 0, r: 7, t: 0, lead: 0, last: 3 }); run(s, 3); for (const x of [-3, -1.5, 0, 1.5, 3, 13]) s.spawn('imp', x, 0); s.step(); aim(s, 0, s.foes[2].z); assert.equal(s.cast('bolt'), ''); run(s, 0.45);
  assert.deepEqual(s.foes.map(f => f.hp < 70), [true, true, true, true, true, false]); assert.equal(s.stat.react.sparkBest, 5); assert.equal(s.burning, 0); assert(s.foes.slice(0, 5).every(f => f.dead || f.act === 'stun'));
  const d = new Sim(core(), 1, { foes: false }); aim(d, 0, 0); d.cast('bolt'); run(d, 0.5); assert(d.burning >= 1);
});
test('도미노: 줄 끝을 밀면 끝의 큰 선돌까지 차례로 넘어간다', () => {
  for (const x of [-10, 10]) { const s = new Sim(core(), 1, { foes: false }), id = R.STONES.findIndex(q => q[0] === x); aim(s, x, 7.6); s.aim.pillar = id; assert.equal(s.cast('push'), ''); run(s, 9); assert.deepEqual(s.log.map(e => e.id), [0, 1, 2, 3, 4].map(k => id + k)); assert.equal(s.stat.react.domino, 5); assert(s.log.every(e => e.shown && off(e) <= 15)); if (x < 0) console.log(`   ${s.log.map(e => e.t.toFixed(1)).join(' → ')}초에 차례로 균형을 잃는다`); }
});
test('돌진: 뿔멧이 들이받은 기둥은 돌진하는 쪽으로 넘어가고, 0.6초 앞서 보인다', () => {
  let worst = 0; for (let k = 0; k < 12; k++) { const s = new Sim(core(), k + 1, { foes: false }), p = s.pillars[0], a = k * Math.PI / 6, f = s.spawn('ram', p.x - Math.sin(a) * 3.4, p.z - Math.cos(a) * 3.4); f.tired = 0; s.hero.x = p.x + Math.sin(a) * 4; s.hero.z = p.z + Math.cos(a) * 4; run(s, 5); const e = s.log[0]; assert(e && e.id === 0 && e.shown, '들이받지 않음 ' + k); worst = Math.max(worst, R.turn(Math.sin(a), Math.cos(a), e.fell[0], e.fell[1]) / DEG); assert(f.hp < R.KINDS.ram.hp && s.stat.react.ram >= 1); } console.log(`   12방향, 돌진한 쪽과 가장 크게 어긋난 값 ${worst.toFixed(2)}도`); assert(worst < 15);
});
test('길: 담과 기둥 둘레 어디에서도 끼지 않고 주인공에게 닿는다', () => {
  let n = 0; for (const kind of ['imp', 'ram', 'brute']) for (const [wx, wz] of R.WALLS) for (let i = -6; i <= 6; i += 2) for (const j of [-2, -1, 1, 2]) for (const [hx, hz] of [[0, 3], [0, -3], [3.4, 0.2], [-3.4, -0.2], [1, -1], [-1, 1]]) {
    const s = new Sim(core(), 1), h = s.hero, f = s.spawn(kind, wx + i * 0.6, wz + j * 0.7); f.tired = 1e9; s.solid(f, R.KINDS[kind].r); h.x = wx + hx; h.z = wz + hz; s.solid(h, R.HERO.r); let k = 0; for (; k < 14 / DT && f.act !== 'windup'; k++) { s.tick++; s.t += DT; s.stepFoes(); } assert(f.act === 'windup', `${kind} 담 (${wx}, ${wz}) 둘레 (${f.x.toFixed(2)}, ${f.z.toFixed(2)})에서 끼었다. 주인공 ${hx}, ${hz}`); n++;
  }
  let still = 0; for (let seed = 1; seed <= 32; seed++) { const s = new Sim(core(), seed), bot = B.make('direct', s, seed), at = new Map(); while (s.phase === 'play') { bot(); s.step(); s.events.length = 0; for (const f of s.foes) { const a = at.get(f.id); if (!a || f.dead || f.act !== 'walk' || Math.hypot(f.x - a[0], f.z - a[1]) > 0.4) at.set(f.id, [f.x, f.z, s.t]); else if (Math.hypot(f.x - s.hero.x, f.z - s.hero.z) > 5) still = Math.max(still, s.t - a[2]); } assert(!s.walls.some(b => b.r && b.up && !s.walls.find(o => o.i === b.i - 1).up), '위 벽돌이 떠 있다'); } }
  assert(still < 4, `판에서 ${still.toFixed(1)}초 서 있었다`); console.log(`   ${n}자리에서 모두 닿음 · 사격 봇 32판에서 5 m 넘게 떨어진 적이 제자리에 머문 가장 긴 시간 ${still.toFixed(1)}초`);
});
test('지형 봇: 체력이 얼마 안 남은 적에게도 마법을 쓴다', () => {
  let n = 0; for (let seed = 1; seed <= 12; seed++) { const s = new Sim(core(), seed, { foes: false }), bot = B.make('terrain', s, seed), f = s.spawn('imp', (seed % 5 - 2) * 2, -9); f.hp = 30; for (let i = 0; i < 40 / DT && !f.dead; i++) { s.hero.hp = 100; bot(); s.step(); s.events.length = 0; } n += f.dead; }
  assert(n >= 10, `체력 30인 적 하나를 12판 중 ${n}판만 잡았다`); console.log(`   체력 30인 적 하나: 12판 중 ${n}판에서 잡음`);
});
test('부서진 돌: 바람 한 번에 여섯까지, 한 돌은 한 번만 날아간다', () => {
  const s = new Sim(core(), 1, { foes: false }); s.hero.z = 9; s.wet.fill(1000); s.pillars[2].push = { x: 1, z: 0, a: s.pillars[2].limit * 1.01, t: 0 }; run(s, 5); let total = 0; for (let k = 0; k < 4; k++) { s.hero.rest.push = 0; s.hero.mana = 100; aim(s, -2, 0); if (s.cast('push')) break; let n = 0; run(s, 2.5, () => { for (const e of s.events) if (e.type === 'fling') n += e.n; }); assert(n <= R.STONE.max); total += n; } assert(total >= 5 && s.stones.length === 0, '날린 돌 ' + total); assert.equal(s.spent.reduce((a, b) => a + b, 0), total);
});
test('마른 땅에서는 아무것도 기울지 않는다', () => { const s = new Sim(core(), 3, { foes: false }), a = s.pillars.map(p => [p.tx, p.tz]), P = s.pose.slice(); run(s, 60); assert.deepEqual(s.pillars.map(p => [p.tx, p.tz]), a); assert.deepEqual(s.pose, P); assert.equal(s.log.length, 0); });
test('비만 와도 스스로 기울다가 넘어간다. 꺾이지 않는다', () => {
  const s = new Sim(core(), 1, { foes: false }); s.hero.z = 8; aim(s, 0, -2); s.cast('rain'); const prev = s.pillars.map(p => [p.tx, p.tz]); let fast = 0, time = [];
  run(s, 25, () => s.pillars.forEach((p, i) => { if (p.state === 'none' || p.state === 'rubble' || p.state === 'gone') return; if (p.state === 'stand') fast = Math.max(fast, Math.hypot(p.tx - prev[i][0], p.tz - prev[i][1]) / DEG); if (p.state === 'fall') { assert(p.ang + 1e-9 >= (p.was || 0)); p.was = p.ang; p.n = (p.n || 0) + 1; } prev[i] = [p.tx, p.tz]; }));
  for (const e of s.log) time.push(s.pillars[e.id].n * DT); console.log(`   ${s.log.length}개가 넘어감. 균형을 잃고 땅에 닿기까지 ${Math.min(...time).toFixed(2)}~${Math.max(...time).toFixed(2)}초, 기우는 동안 한 걸음에 가장 크게 돈 각 ${fast.toFixed(3)}도`); assert(s.log.length >= 4 && Math.min(...time) > 0.8 && fast < 0.3);
});
test('등 떠밀기: 겨눈 쪽으로 넘어간다', () => {
  let worst = 0; for (let k = 0; k < 24; k++) { const s = new Sim(core(), k + 1, { foes: false }), a = k * Math.PI / 12, p = s.pillars[4]; s.hero.x = 0; s.hero.z = 1; aim(s, p.x, p.z); s.cast('rain'); run(s, 4.2); s.aim = { x: p.x, y: 0, z: p.z, dx: Math.sin(a), dz: Math.cos(a), pillar: 4 }; assert.equal(s.cast('push'), ''); run(s, 6); const e = s.log.find(e => e.id === 4 && e.fell); assert(e, '넘어가지 않음 ' + k); worst = Math.max(worst, R.turn(Math.sin(a), Math.cos(a), e.fell[0], e.fell[1]) / DEG); }
  console.log(`   24방향, 겨눈 쪽과 가장 크게 어긋난 값 ${worst.toFixed(2)}도`); assert(worst < 5);
});
test('같은 씨앗은 같은 판이다', () => { const go = () => { const s = new Sim(core(), 9), b = B.make('mix', s, 9); run(s, 50, () => b()); return [JSON.stringify(s.summary()), Buffer.from(s.pose.buffer).toString('base64')]; }; assert.deepEqual(go(), go()); });
test('시전: 마력·재사용·막힌 자리', () => { const s = new Sim(core(), 1, { foes: false }); aim(s, -4.6, 5); assert.equal(s.cast('pillar'), 'blocked'); assert.equal(s.cast('push'), 'nothing'); aim(s, 0, 5); assert.equal(s.cast('rain'), ''); assert.equal(s.cast('rock'), 'busy'); run(s, 1.3); assert.equal(s.cast('rain'), 'rest'); s.hero.mana = 3; assert.equal(s.cast('rock'), 'mana'); });
test('내 기둥은 셋까지, 20초 뒤 무너진다', () => { const s = new Sim(core(), 1, { foes: false }); s.hero.z = 15; for (let k = 0; k < 5; k++) { s.hero.rest.pillar = 0; s.hero.mana = 100; aim(s, -6 + k * 3, 9); assert.equal(s.cast('pillar'), ''); run(s, 1.2); assert(s.pillars.slice(R.STONES.length).filter(p => p.state === 'stand').length <= SPELLS.pillar.max); } run(s, 32); assert(s.pillars.slice(R.STONES.length).every(p => p.state === 'none')); });
test('계산 시간: 비·불·감전·돌진·날리기와 기둥 넷의 붕괴가 겹친다 (이 클라우드 기계의 값이다. 폰 값이 아니다)', () => {
  const ms = []; for (let k = 0; k < 40; k++) { const s = new Sim(core(), k + 1, { foes: false }); s.stage(); run(s, 0.5, () => s.stageStep()); for (let i = 0; i < 360; i++) { const t = performance.now(); s.stageStep(); s.step(); const d = performance.now() - t; if (k > 4) ms.push(d); s.events.length = 0; } if (!k) assert(s.log.length >= 3); }
  ms.sort((a, b) => a - b); console.log(`   한 걸음: 가운데 ${ms[ms.length >> 1].toFixed(3)} ms, 99% ${ms[Math.floor(ms.length * 0.99)].toFixed(3)} ms, 가장 느린 값 ${ms[ms.length - 1].toFixed(2)} ms (${ms.length}번)`);
});
let bad = 0; for (const [n, f] of tests) { if (!n.includes(only)) continue; const t = performance.now(); try { f(); console.log(`확인  ${n}  (${((performance.now() - t) / 1000).toFixed(1)}초)`); } catch (e) { bad++; console.log(`실패  ${n}\n${e.stack}`); } }
process.exit(bad ? 1 : 0);
