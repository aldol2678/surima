/* node docs/growth.test.mts — 실제 기획표와 WS1을 사용한다. 화면 없이 실행. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Icons from '../src/growth-icons.ts';
import Rules from '../src/growth-rules.ts';
import data from '../src/growth.json' with { type: 'json' };
const W = createRequire(import.meta.url)('../workshop-rules.js');
// 마법·장비 목록에서는 같은 SVG가 반복되지 않고 이름을 단추가 읽는다.
for (const list of [data.spells.map(s => Icons.spell(s)), data.items.map(i => Icons.item(i))]) {
  assert.equal(new Set(list).size, list.length);
  for (const art of list) {
    assert.match(art, /^<svg .*aria-hidden="true".*<\/svg>$/);
    assert.doesNotMatch(art, /undefined|NaN| id="/);
  }
}
const R = Rules.create(data, W.quote);
let g = R.fresh();
const has = (id: string) => R.available(g).some(s => s.id === id);
function act(action: string, arg?: any, mats?: any) {
  assert.equal(R.apply(g, action, arg, mats), '', action + ' ' + JSON.stringify(arg));
  assert.deepEqual(R.clean(g), g);
}
function reject(action: string, arg?: any, mats?: any) {
  const before = structuredClone({g, mats});
  assert.ok(R.apply(g, action, arg, mats));
  assert.deepEqual({g, mats}, before);
}
const event = (type: string, id?: string, n = 1) => act('event', {type, id, n});

// 이끼거인까지 265.5점. 시험을 미뤄도 소수점과 누적값을 유지한다.
assert.deepEqual(R.available(g).map(s => s.id), ['s001','s003','s005','s007']);
for (const id of ['mill-post','root','isle-049','summon']) event('kill', id, 100);
act('event', { type:'kill', id:'giant', n:1500, trial:true });
assert.equal(g.xp10, 0);
event('kill', 'fox', 1199);
reject('promote');
event('kill', 'fox', 1);
act('promote');
assert.equal(g.xp10, 1200);
reject('promote');
reject('job', 'gravity-mage');
g = R.fresh(true);
for (let lap = 0; lap < 2; lap++) {
  for (let i = 0; i < 7; i++) event('kill','fox',45);
  for (let i = 0; i < 5; i++) { event('kill','horn',130); event('kill','spore',38); }
  event('kill','giant',1500);
}
assert.equal(g.xp10, 5310);
reject('equip','rock-boots');
act('promote');
act('promote');
assert.equal(g.circle, 3);
assert.equal(R.next(g), 1000);
assert.equal(g.job, null);
assert.ok(g.legacyParts);
for (const key of ['hp','hp','mana','cast']) act('stat',{key,delta:1});
reject('stat',{key:'cast',delta:1});
assert.equal(R.stats(g).hp,116);
assert.equal(R.stats(g).mana,106);
act('reset');
assert.equal(R.stats(g).hp,100);

// 공통 특기 선행과 동시 판정. 부모 효과는 따로 장착하지 않는다.
event('hop'); event('chain'); event('wet'); event('wet');
assert.deepEqual(g.techniques, []);
event('wet', '', 2); event('fell'); event('perfect');
event('chain'); event('crushMulti'); event('perfectHorn'); event('perfectHorn'); event('step');
event('freeze', 'dry'); assert.equal(g.progress.rime, undefined);
event('freeze', 'wet', 3); event('hop'); event('hop');
reject('tech','spark');
event('hop');
act('tech','aftershock'); act('tech','spark');
assert.equal(g.active,'spark');
assert.equal(g.techniques.length,9);

// 대장간은 공방의 대체 비용과 같은 자원을 쓴다. 뿔은 기와로 대납할 수 없다.
const mats = { stone:0, wood:2, tile:20, horn:0 };
assert.deepEqual(R.quote(g, 'ledger', mats)?.pay, {wood:2, tile:4});
act('upgrade','ledger',mats);
reject('upgrade','ledger',mats);
assert.equal(mats.tile,16);
const full = {wood:9, stone:9, horn:6};
for (let i = 0; i < 3; i++) act('upgrade','rock-boots',full);
assert.deepEqual(full, {wood:0,stone:0,horn:0});
reject('upgrade','rock-boots',mats);
event('hand'); act('equip','stone-robe'); act('equip','rock-boots');
for (let i = 0; i < 3; i++) act('upgrade','stone-robe',{wood:10,stone:10,horn:10});
const stats = R.stats(g);
assert.equal(stats.armor,25);
assert.equal(stats['resist.earth'],30);
assert.equal(26 * Math.max(.6, (1 - stats.armor/100)*(1-stats['resist.earth']/100)),15.6);
act('equip','brace-charm'); event('spent','brace-charm'); act('equip','brace-charm');
assert.deepEqual(g.spent,['brace-charm']);
event('home');
assert.deepEqual(g.spent,[]);

// 30종은 체험을 거치지 않고도 획득할 수 있다.
for (const form of ['bolt','whirl','blade','erupt','wall']) for (let i=0; i<10; i++) event('cast',form);
for (const type of ['hidden','valley','counter','stream','mill','clearFire','ruin','craft','crush']) event(type,'',3);
event('kill','isle-101',1500); event('kill','isle-106',1500);
for (let i=0; i<80; i++) event('kill','giant',1500);
assert.equal(g.xp10,115000);
act('job','gravity-mage'); act('promote');
event('cast','shower');
act('promote');
assert.equal(g.progress['cast-shower-staff'],undefined);
const used = structuredClone(g);
act('event',{ type:'castClass', trial:true });
act('promote','meteor');
assert.ok(g.originOpen);
assert.equal(Object.keys(g.gear).length,30);
act('promote'); act('promote'); act('promote');
reject('promote');
for (let i=0; i<8; i++) act('stat',{key:'cast',delta:1});
reject('stat',{key:'cast',delta:1});
for (const id of ['bolt-staff','scribe-gloves']) {
  act('equip',id);
  for (let i=0; i<3; i++) act('upgrade',id,{wood:4,stone:4,horn:4});
}
assert.equal(R.stats(g).cast,30);
assert.equal(R.stats(g).form,'bolt');
assert.equal(R.stats(g).cost,0);
act('equip','needle-staff'); act('awake','needle-staff'); act('slot',{id:'s057',slot:1});
act('equip','spring-boots'); act('awake','spring-boots');
assert.equal(g.bookSlots[1],null);
act('awake','needle-staff');
assert.equal(g.bookSlots[1],'s057');
act('slot',{id:'s148',slot:0}); act('job','tide');
assert.equal(g.circle,9);
assert.ok(has('s042') && !has('s148') && !has('s149'));
act('slot',{id:'s003',slot:0}); act('job','meteor');
assert.equal(g.bookSlots[0],'s003');
assert.ok(has('s148'));
act('job','time-mage'); act('job','gravity-mage');
assert.equal(g.branch,'meteor');
for (const b of data.branches) {
  act('job',b.class); act('job',b.id); act('master');
  assert.equal(R.available(g).length,78);
}
act('job','origin'); act('master');
assert.equal(R.available(g).length,73);
assert.ok(has('s158') && !has('s042'));
for (const item of data.gear) {
  if (!Object.values(g.equipped).includes(item.id)) act('equip',item.id);
  if (g.awake !== item.id) act('awake',item.id);
}
assert.equal(g.learned.length,158);
const code = W.toCode({...W.fresh(),growth:g});
assert.deepEqual(R.clean(W.fromCode(code).growth),g);
for (const change of [{v:2},{xp10:-2},{xp10:115001},{stats:{...g.stats,hp:9}}, {job:'time-mage',branch:'meteor'},
  {equipped:{staff:'rock-boots'}},{gear:{}},{active:'unknown'},{progress:{spark:-1}},{bookSlots:['s001']},
  {techniques:['spark']},{masters:['unknown']},{originOpen:false},{learned:['s999']}]) {
  assert.equal(R.clean({...g,...change}),null);
}
g = used;
event('castClass');
reject('promote','origin'); reject('promote','recall');
act('promote','tide');
reject('job','origin');
g = R.fresh();
g.xp10 = 115000;
for (let i=1; i<9; i++) act('promote');
assert.equal(g.job,'origin');
for (let i=1; i<=9; i++) { act('preview',i); assert.equal(g.circle,i); }
console.log('성장 검사 통과 · 9서클, 특기 9개, 장비 30종, 마법 158종, 전직과 WS1 복구');
