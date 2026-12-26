/* 새 속성(F4)의 규칙을 본다: node docs/workshop-elements.test.mts
 * 번개(다섯째 기본 원소), 섞음 여섯(식물·구름·빛·거품·소리·자력), 짙어짐 다섯, 겹침 둘. 수치는 src/workshop-parts.json */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../workshop-rules.js'); let n = 0;
const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const OLD = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'], BASE = ['fire', 'water', 'wind', 'earth', 'lightning', 'ice'], LATER = ['fire+ice', 'earth+ice']; // LATER: 압력(불+얼음)과 수정(흙+얼음)은 아직 없다

test('원소는 여섯, 속성은 29가지: 옛 일곱 + 번개, 얼음 + 섞음 여섯 + 짙음 여섯 + 겹침 여덟', () => {
  assert.deepEqual(Object.keys(W.ELEMENTS), BASE); assert.deepEqual(Object.keys(W.PROPS).slice(0, 7), OLD); assert.equal(Object.keys(W.PROPS).length, 29);
  const g = (k: string) => Object.keys(W.PROPS).filter(p => W.PROPS[p].group === k);
  assert.deepEqual(g('basic'), BASE); assert.deepEqual(g('mix'), ['steam', 'storm', 'lava', 'plant', 'cloud', 'light', 'bubble', 'sound', 'magnet']); assert.equal(g('deep').length, 14);
});
test('기본 여섯 가운데 둘을 고르면 (압력과 수정을 뺀 서른두 가지가) 모두 속성 하나로 정해진다 (기획의 표). 순서를 바꿔 달라지는 것은 겹침뿐이다', () => {
  const want: Record<string, string> = { 'fire+water': 'steam', 'fire+wind': 'storm', 'fire+earth': 'lava', 'fire+lightning': 'light', 'water+wind': 'cloud', 'water+earth': 'plant', 'water+lightning': 'bubble', 'wind+lightning': 'sound', 'earth+lightning': 'magnet' };
  for (const a of BASE) for (const b of BASE) {
    if (LATER.includes([a, b].sort((p, q) => BASE.indexOf(p) - BASE.indexOf(q)).join('+'))) { assert.equal(W.mixOf([a, b]), null); assert.equal(W.pickElement(a, b).prop, b); assert.ok(W.pickElement(a, b).no); continue; }
    const got = W.mixOf([a, b]); assert.ok(got, a + '+' + b);
    if (a === b) { assert.equal(got, 'dense-' + a); assert.equal(W.PROPS[got].dense, a); continue; }
    const k = want[a + '+' + b] || want[b + '+' + a];
    if (k) assert.equal(got, k, a + '+' + b); else { assert.deepEqual(W.PROPS[got].over, [a, b]); assert.equal(W.PROPS[got].look, W.PROPS[a].look, '겹침은 앞의 것이 몸이다'); assert.notEqual(got, W.mixOf([b, a])); }
  }
});
test('짙어짐: 더 크고(반경 1.25배) 아프고(1.25배) 마력이 1.5배 들고 느리다(쏘는 틈 1.25배)', () => {
  for (const k of BASE) { const a = W.compile(W.recipe(k, 'bolt')), d = W.compile(W.recipe('dense-' + k, 'bolt'));
    assert.ok(Math.abs(d.radius[0] / a.radius[0] - 1.25) < 0.03, k); assert.ok(Math.abs(d.damage / a.damage - 1.25) < 0.02, k); assert.ok(Math.abs(d.mana / a.mana - 1.5) < 0.1, k); assert.equal(d.cast / a.cast, 1.25); assert.equal(d.look, a.look); }
});
test('새 속성마다 하는 일이 다르다: 번개는 옮아가고, 식물과 구름은 자리를 남기고, 빛은 꿰뚫고, 거품은 높이 띄우고, 자력은 끌어당긴다', () => {
  const P = W.PROPS; assert.deepEqual(P.lightning.fx, { chain: 2, reach: 6, share: 0.5 }); assert.ok(P.plant.fx.zone.slow < P.cloud.fx.zone.slow && P.cloud.fx.zone.life > P.plant.fx.zone.life); assert.equal(P.light.fx.pierce, true);
  assert.ok(P.bubble.lift >= 2 * Math.max(...OLD.map(k => P[k].lift))); assert.ok(P.magnet.push < 0); assert.equal(P.plant.push, 0);
  assert.ok(P.cloud.range > P.steam.range && P.cloud.damage < P.steam.damage, '구름은 증기보다 넓고 약하다'); assert.ok(P.light.range < P.fire.range, '빛은 좁다'); assert.ok(P.sound.struct > P.wind.struct, '소리는 벽에 금을 낸다');
  // 수치와 하는 일이 같은 속성이 둘 없다
  const sig = Object.keys(P).map(k => [P[k].damage, P[k].mana, P[k].range, P[k].struct, P[k].push, P[k].lift, P[k].look, JSON.stringify(P[k].fx), P[k].cast].join()); assert.equal(new Set(sig).size, 29);
  for (const k of Object.keys(P)) { assert.ok(OLD.includes(P[k].look), k); assert.ok(P[k].does.length > 4); }
});
test('새 속성은 모든 형태·촉매·불과 섞인다: 34,945가지(재료 여덟)가 모두 수치가 되고 글이 있다. 자취와 벽의 성질은 look의 것을 빌린다', () => {
  const all = W.allHeats(); assert.equal(all.length, 29 * 5 * 241);
  for (const r of all) { const p = W.compile(r); assert.ok([p.mana, p.cast, p.damage, p.struct, ...p.radius].every((x: number) => Number.isFinite(x) && x > 0), JSON.stringify(r)); assert.ok(p.mana < W.MANA.max, JSON.stringify(r) + ' 마력 ' + p.mana); assert.ok(W.describe(r).length > 8); }
  assert.equal(W.compile(W.recipe('cloud', 'wall')).wall.name, W.compile(W.recipe('steam', 'wall')).wall.name); assert.ok(W.compile(W.recipe('magnet', 'wall')).wall.block);
  assert.equal(W.compile(W.recipe('plant', 'bolt', 'stone', null, null, '', 'low')).trail.name, W.compile(W.recipe('earth', 'bolt', 'stone', null, null, '', 'low')).trail.name);
});
test('얼음: 얼음이 든 여덟 가지는 모두 서리를 남기고 맞은 벽을 무르게 한다. 번개와 겹치면 옮아가기도 한다', () => {
  const P = W.PROPS, l = Object.keys(P).filter(k => P[k].els.includes('ice')); assert.equal(l.length, 8); for (const k of l) { assert.ok(P[k].fx.frail.mult > 1 && P[k].fx.zone.slow < 1, k); assert.equal(!!P[k].fx.chain, P[k].els.includes('lightning'), k); assert.ok(!P[k].ignite); }
  for (const k of Object.keys(P)) if (!l.includes(k)) assert.ok(!P[k].fx || !P[k].fx.frail, k);
});
test('옛 저장에 새 속성 마법을 더해 공유 코드로 옮겨도 그대로 돌아온다', () => {
  const s = W.fresh(); for (const k of W.MATS) s.mats[k] = 40; W.make(s, W.recipe('dense-lightning', 'wall', 'stone', 'tooth'), '', true); W.make(s, W.recipe('wind-earth', 'whirl'), '먼지', true);
  const t = W.fromCode(W.toCode(s)); assert.ok(t); const back = (t.save || t).spells.slice(-2).map((q: any) => [q.prop, q.form, q.path, q.end, q.name]);
  assert.deepEqual(back, [['dense-lightning', 'wall', 'stone', 'tooth', ''], ['wind-earth', 'whirl', null, null, '먼지']]);
});
console.log(`${n}개 모두 확인`);
