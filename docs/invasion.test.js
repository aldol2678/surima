'use strict';
/* 침략 규칙(invasion-rules.js) 단위 시험. 브라우저 없이: node docs/invasion.test.js */
const assert = require('node:assert'), R = require('../invasion-rules.js');
let n = 0;
const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
// 부서지지 않는 상자 집 하나만 있는 세상
const world = (o) => ({
  hits: [], house: 1, squash: 0,
  goal(x, z) { if (this.house <= 0) return null; const gx = Math.max(-13.5, Math.min(-6.5, x)), gz = Math.max(-17, Math.min(-11, z)); return { x: gx, y: 1, z: gz, d: Math.hypot(gx - x, gz - z) }; },
  strike(...a) { this.hits.push(a); }, integrity() { return this.house; }, crush(t) { return t.map(() => this.squash); }, ...o,
});
const go = (run, w, sec, each) => { const log = []; for (let i = 0; i < sec * 60; i++) { run.step(1 / 60, w); for (const e of run.events.splice(0)) log.push(e); if (each) each(run); } return log; };
const kill = (r) => { for (const f of r.foes) r.hurt(f.x, 0.5, f.z, 0.1, 999, 'fire'); };

test('웨이브 구성: 8 / 12+1 / 12+2, 길은 북서와 북동', () => {
  const sum = (k) => R.WAVES.map(w => Object.values(w).reduce((a, c) => a + (c[k] || 0), 0));
  assert.deepEqual([sum('swarm'), sum('rammer')], [[8, 12, 12], [0, 1, 2]]);
  assert.ok(R.WAVES.every(w => Object.keys(w).sort().join() === 'ne,nw') && R.PATHS.nw.x < 0 && R.PATHS.ne.x > 0 && R.PATHS.nw.z < -20 && R.PATHS.ne.z < -20);
});
test('준비 20초 뒤에 웨이브가 시작된다', () => {
  const r = R.createRun(1), w = world(); go(r, w, 19.9); assert.equal(r.phase, 'prep'); assert.equal(r.foes.length, 0);
  go(r, w, 0.2); assert.equal(r.phase, 'wave'); assert.equal(r.left > 52, true);
});
test('같은 시드는 같은 침략, 다른 시드는 다른 침략', () => {
  const play = (s) => { const r = R.createRun(s), w = world(); go(r, w, 40); return JSON.stringify(r.foes) + JSON.stringify(w.hits); };
  assert.equal(play(5), play(5)); assert.notEqual(play(5), play(6));
});
test('다 쓰러뜨리면 웨이브가 일찍 끝나고, 셋을 넘기면 이긴다', () => {
  const r = R.createRun(2), log = go(r, world(), 120, kill);
  assert.equal(r.phase, 'won'); assert.deepEqual([r.stats.survived, r.stats.kills], [3, 35]);
  assert.deepEqual(log.filter(e => ['prep', 'wave', 'won'].includes(e.type)).map(e => e.type + (e.wave || '')), ['wave1', 'prep2', 'wave2', 'prep3', 'wave3', 'won']);
});
test('시간이 다 되면 다음 준비로 넘어가고, 남은 적은 계속 싸운다', () => {
  const r = R.createRun(2), w = world(); go(r, w, 20 + R.waveTime(1) + 1);
  assert.deepEqual([r.phase, r.wave, r.foes.length], ['prep', 2, 8]);
  const k = w.hits.length; go(r, w, 5); assert.ok(w.hits.length > k, '준비 시간에 공격이 멈췄다');
});
test('집 온전도가 40% 아래로 내려가야 진다. 끝난 판은 멈춘다', () => {
  const r = R.createRun(1), w = world(); w.house = 0.4; go(r, w, 1); assert.equal(r.phase, 'prep');
  w.house = 0.399; const log = go(r, w, 0.2); assert.equal(r.phase, 'lost'); assert.equal(log.filter(e => e.type === 'lost').length, 1);
  const t = r.stats.time; go(r, w, 1); assert.equal(r.stats.time, t);
});
test('떼는 초당 6, 들이받기는 준비 동작 1초 뒤 돌진해 120', () => {
  const r = R.createRun(3), w = world(); r.wave = 2; go(r, w, 20 + 40);
  const ram = w.hits.filter(h => h[4] === 120), bite = w.hits.filter(h => h[4] === 6);
  assert.ok(ram.length >= 1 && bite.length > 50 && ram.length + bite.length === w.hits.length);
  const k = R.KINDS.swarm; assert.equal(k.damage / (k.windup + k.rest), 6); assert.equal(R.KINDS.rammer.windup, 1);
});
test('주문 피해 식: 몸 D×(0.35+0.65c), 구조 S×(0.1+0.9c²). 몸 피해는 가장자리로 갈수록 준다', () => {
  assert.equal(R.bodyDamage('fire', 1), 60); assert.ok(Math.abs(R.bodyDamage('fire', 0.5) - 40.5) < 1e-9); assert.ok(Math.abs(R.structDamage('fire', 0.5) - 60 * 0.325) < 1e-9);
  const r = R.createRun(1); go(r, world(), 20.1); const f = r.foes[0], hp = f.hp;
  r.hurt(f.x + 3.42, 0.5, f.z, 6, 10, 'fire'); assert.ok(Math.abs(hp - f.hp - 7) < 1e-6, String(hp - f.hp)); // 겉면까지 3 m = 반경의 절반 → 0.7배
  assert.equal(r.hurt(f.x + 40, 0.5, f.z, 6, 10, 'fire'), 0);
});
test('깔린 적은 깔림으로 센다', () => {
  const r = R.createRun(1), w = world(); go(r, w, 25); const n = r.foes.length; assert.ok(n > 0); w.squash = 50;
  const log = go(r, w, 0.05); assert.equal(r.stats.crushed, n); assert.ok(log.filter(e => e.type === 'die').every(e => e.cause === 'crush'));
});
test('가르기 게이지: 가득 차서 시작, 쓰면 0, 떼 10마리로 다시 찬다', () => {
  const r = R.createRun(1); assert.equal(r.spendCleave(), true); assert.equal(r.gauge, 0); assert.equal(r.spendCleave(), false);
  const w = world(); go(r, w, 40, kill); assert.ok(Math.abs(r.gauge - 0.8) < 1e-9, String(r.gauge)); // 1웨이브 8마리
  go(r, w, 25, kill); assert.equal(r.gauge, 1); assert.equal(r.spendCleave(), true);
});
test('재건은 준비 시간에, 한 판에 한 번', () => {
  const r = R.createRun(1), w = world(); assert.equal(r.canRebuild(), true); go(r, w, 21); assert.equal(r.canRebuild(), false);
  go(r, w, 30, kill); assert.equal(r.phase, 'prep'); assert.equal(r.canRebuild(), true); r.markRebuilt(); assert.equal(r.canRebuild(), false);
});
test('가장 큰 붕괴: 0.8초 안에 이어진 조각을 한 번으로 센다', () => {
  const r = R.createRun(1), w = world(); r.fell(10); go(r, w, 0.5); r.fell(5); go(r, w, 1); r.fell(12); assert.equal(r.stats.biggest, 15);
});
test('자유 모드의 규칙 값은 예전 그대로', () => {
  assert.deepEqual(R.MODES.free, { waves: false, durability: false, ownGuard: 1, cleaveGauge: false, reset: 'rewind', pauseStops: false, start: null });
  assert.equal(R.MODES.invasion.ownGuard, 0.25);
});
console.log(n + '개 모두 확인');
