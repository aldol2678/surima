/* node docs/growth-defense.test.mts — 마탑의 스탯이 필드 판정에 쓰이는지 확인한다. */
import assert from 'node:assert/strict';
import F from '../src/field-rules.ts';
import Weather from '../src/weather-rules.ts';
import I from '../invasion-rules.js';
import Growth from '../src/growth-rules.ts';
import equipment from '../src/equipment.json' with { type: 'json' };
import data from '../src/growth.json' with { type: 'json' };

const rules = Growth.create(data,equipment);
function fieldWith(...maxed: string[]) {
  const f = F.createField();
  const g = rules.fresh();
  assert.equal(rules.apply(g, 'preview', 9), '');
  for (const key of maxed) {
    const row = data.attributes.find(a => a.key === key);
    assert.ok(row, key);
    for (let i = 0; i < row.cap; i++) assert.equal(rules.apply(g, 'stat', {key, delta:1}), '');
  }
  const stats = rules.stats(g);
  f.io.bonuses = () => stats;
  return f;
}
function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected);
}

// 같은 몬스터도 공격에 따라 다른 방어를 적용한다. 가뭄·한파에는 세 번째 포자가 바뀐다.
const attacks = {
  earth: F.attackElement('throw'), water: F.attackElement('weave'),
  wind: F.attackElement('spore', 2, 'drought'), lightning: F.attackElement('soak'),
  fire: F.attackElement('spore', 3, 'drought'), ice: F.attackElement('spore', 3, 'cold')
};
for (const [element, actual] of Object.entries(attacks)) {
  assert.equal(actual, element);
  const f = fieldWith('resist.' + element);
  f.hurt(10, '시험', {swing:{element}});
  near(f.hp, 93);
  assert.equal(f.events.at(-1).element, element);
}
{
  const f = fieldWith('armor', 'resist.earth');
  f.hurt(26, '이끼거인', {swing:{element:F.attackElement('slam')}});
  near(f.hp, 100 - 15.6); // 합산 40% 상한
  f.hurtRest = 0;
  f.hurt(26, '이끼거인', {swing:{element:F.attackElement('charge')}});
  near(f.hp, 100 - 15.6 - 19.5); // 무속성에는 방어력만
  f.hurtRest = 0;
  f.hurt(10, '기둥', null, 'crush');
  near(f.hp, 100 - 15.6 - 19.5 - 10);
}
{
  const f = fieldWith('resist.fire', 'armor');
  const air = Weather.createWeather({zone:'dusk'});
  f.io.air = () => air;
  air.hold('drought');
  f.hurt(10, '포자', null, 'fire');
  near(f.burn, 3 * 1.2 * .7);
  const run = I.createRun(1, {range:true});
  f.step(.25, run, {x:0, y:0, z:100});
  near(f.hp, 100 - 6 - .5); // 화상 초당 2에는 방어를 두 번 적용하지 않는다.
}
{
  const f = fieldWith('resist.ice', 'tenacity');
  f.hurt(10, '서리', null, 'ice');
  near(f.frozen, .8 * .6);
  assert.equal(f.dodge(1, 0, false), null);
  f.hurtRest = 0;
  f.frozen = 0;
  f.hurt(10, '서리', null, 'ice');
  near(f.frozen, 0); // 해동 보호 시간
}
{
  const f = fieldWith('hp', 'regen', 'haste');
  assert.equal(f.maxHp(), 164);
  f.calm = 0;
  assert.equal(f.manaRate(), F.MANA.home);
  f.inVillage = false;
  near(f.manaRate(), 6.5);
  f.dodge(1, 0, true, () => ({d:6}));
  near(f.dodgeRest, 2.5 / 1.5);
  f.tick(2);
  f.dodge(1, 0, false);
  near(f.dodgeRest, F.STEP.rest);
  f.practice = {};
  assert.equal(f.maxHp(), F.HERO.hp);
  assert.equal(f.manaRate(), F.MANA.fight);
}
{
  const f = fieldWith('reaction', 'mastery', 'stagger');
  const run = I.createRun(1, {range:true});
  f.fill(run);
  const fox = run.foes.find(x => x.kind === 'fox');
  f.struck(fox, 'water');
  near(fox.wet, 3 * 1.16);
  f.struck(fox, 'ice');
  near(fox.frozen, Weather.T.cold.freeze * 1.4); // 숙련과 반응 중 더 큰 쪽만
  near(fox.thaw, fox.frozen + Weather.T.cold.thaw);
  f.struck(fox, 'fire');
  f.struck(fox, 'water');
  near(fox.wet, 3 * 1.4);
  const boss = {kind:'isle-101', act:'windup', swing:{}, crack:1, stun:0};
  f.react(boss, {prop:'earth'}, {});
  assert.equal(boss.act, 'stun');
  near(boss.stun, 2.5 * 1.4);
}
console.log('필드 스탯 확인 · 여섯 속성 방어, 상태, 블링크와 마력 회복, 원소 반응, 우두머리 빈틈');
