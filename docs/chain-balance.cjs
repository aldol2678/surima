// node docs/chain-balance.cjs > chain-balance.json
// The loan engine isolates rune damage. Use workshop timings to place the manual
// inputs, since the laboratory lets the experimenter inject them at any tick.
'use strict';
const assert = require('node:assert/strict');
const W = require('../workshop-rules.js');
globalThis.ChainRules = require('../src/chain-rules.ts').default;
globalThis.TerrainRules = require('../src/terrain-rules.ts').default;
require('../src/rune-rules.js');
require('../src/chain-combat.js');
require('../src/chain-trial.js');
const trial = globalThis.ChainTrial;
const ticks = seconds => Math.ceil(seconds * 60 - 1e-9);
const water = W.compile(W.recipe('water', 'bolt'));
const lightning = W.compile(W.recipe('lightning', 'bolt'));
const ready = plan => ticks(W.REST * plan.cast);
const manual = ticks(W.REST * water.cast + W.CHARGE * lightning.cast);
const round = v => +v.toFixed(5);
function castPair(mode, mana) {
  const p = trial.preset(1);
  p.config.chain = mode === 'auto';
  p.mana = mana;
  const s = trial.create(p);
  assert(s.fire());
  s.step(manual);
  const extra = mode === 'manual' && s.fire(1);
  const nextInput = extra ? manual + ready(lightning) : ready(water);
  s.step(600 - manual);
  const used = mana - s.mana, damage = 1000 - s.foes[0].hp;
  const direct = s.log.filter(e => e.type === 'pulse' && e.before > e.after);
  const runeDamage = direct.reduce((n,e) => n + e.before - e.after, 0);
  const casts = s.log.filter(e => e.type === 'cast').map(({tick,slot,body,cost}) => ({tick,slot,body,cost}));
  assert.equal(used, casts.reduce((n,e) => n + e.cost, 0));
  return { mode, mana, casts, used, left:s.mana, damage:round(damage), runeDamage:round(runeDamage),
    reactionDamage:round(damage - runeDamage), damagePerMana:round(damage / used), hits:direct.length,
    nextManualStartTick:nextInput, stop:s.log.find(e => e.type === 'stop')?.reason };
}
function interrupt(tick) {
  const s = trial.create(trial.preset(2));
  assert(s.fire());
  if (tick !== null) {
    s.step(tick);
    assert(s.fire(1));
  }
  s.step(600 - (tick ?? 0));
  const fallback = s.log.find(e => e.type === 'auto' && e.token.node === 'D');
  const reserved = s.log.find(e => e.type === 'reserve' && e.token.node === 'D');
  const stop = s.log.find(e => e.type === 'stop');
  assert.equal(!!fallback, tick === null || tick > 252);
  assert.equal(!!stop, tick !== null && tick <= 252);
  return {manualTick:tick, reservedAt:reserved?.tick, firedAt:fallback?.tick, interrupted:!!stop, reason:stop?.reason, left:s.mana};
}
const p1 = [60, 29].flatMap(mana => ['solo', 'manual', 'auto'].map(mode => castPair(mode, mana)));
const p2 = [null, manual, 150, 210, 239, 240, 241, 252, 253].map(interrupt);
assert(p1[1].damage > p1[2].damage && p1[2].damage > p1[0].damage);
assert(p1[4].stop && !p1[5].stop);
console.log(JSON.stringify({
  setup:'대여 P1·P2 고정 표적, 100% 충전, 600틱, 회복·장비·본체 피해 없음. 슬롯은 0부터 센다.',
  timing:'최초 수동 A는 0틱. 수동 B는 공방 후딜과 완충 시간의 합으로 입력한다. 다음 수동 시작 가능 시각은 마지막 수동 시전 후딜 기준이다.',
  p1, p2,
  sample:'입력 시각을 고른 경계 실험이다. 실제 사용자 취소 빈도는 측정하지 않았다.',
  interrupted:p2.filter(e => e.interrupted).length, manualInputs:p2.length - 1
}, null, 2));
