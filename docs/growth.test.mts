/* node docs/growth.test.mts — 실제 기획표와 WS1을 사용한다. 화면 없이 실행. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Icons from '../src/growth-icons.ts';
import Rules from '../src/growth-rules.ts';
import equipment from '../src/equipment.json' with { type: 'json' };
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
const R = Rules.create(data,equipment);
let g = R.fresh();
const has = (id: string) => R.available(g).some(s => s.id === id);
function act(action: string, arg?: any) {
  assert.equal(R.apply(g, action, arg), '', action + ' ' + JSON.stringify(arg));
  assert.deepEqual(R.clean(g), g);
}
function reject(action: string, arg?: any) {
  const before = structuredClone(g);
  assert.ok(R.apply(g, action, arg));
  assert.deepEqual(g, before);
}
const event = (type: string, id?: string, n = 1) => act('event', {type, id, n});

// 이끼거인까지 265.5점. 시험을 미뤄도 소수점과 누적값을 유지한다.
assert.deepEqual(R.available(g).map(s => s.id), ['s001','s003','s005','s007']);
for (const id of ['mill-post','root','isle-049','summon']) event('kill', id, 100);
act('event', { type:'kill', id:'giant', n:1500, trial:true });
assert.equal(g.xp10, 0);
event('kill', 'fox', 1199);
assert.deepEqual([R.level(g).level, R.level(g).left, g.circle], [4,3,1]);
reject('promote');
event('kill', 'fox', 1);
assert.equal(R.level(g).level,5);
act('stat',{key:'armor',delta:1});
const beforeTest = R.level(g);
act('promote');
assert.equal(g.xp10, 1200);
assert.equal(R.level(g).left,beforeTest.left);
assert.equal(R.level(g).level,beforeTest.level);
assert.ok(!has('s009') && !has('s030'));
reject('slot',{id:'s009',slot:0});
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
assert.deepEqual([R.level(g).level,R.level(g).next,R.level(g).required],[10,540,15]);
assert.equal(g.job, null);
assert.ok(g.legacyParts);
for (const key of ['hp','hp','mana','cast']) act('stat',{key,delta:1});
assert.equal(R.level(g).left,5);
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

// 이전 사냥·승급 업적으로는 지급하지 않는다. 실제 전리품은 별도로 시험한다.
for (const type of ['hidden','valley','counter','stream','mill','clearFire','ruin','craft','crush']) event(type,'',3);
event('kill','isle-101',1500); event('kill','isle-106',1500);
for (let i=0; i<110; i++) event('kill','giant',1500);
assert.equal(g.xp10,160000);
assert.deepEqual([R.level(g).level,R.level(g).next,R.level(g).left,g.circle],[45,null,44,3]);
assert.ok(!has('s036') && !has('s030') && !has('s009'));
assert.equal(data.attributes.length,24);
for (const a of data.attributes) {
  act('reset');
  const base = R.stats(g)[a.key];
  for (let i=0; i<a.cap; i++) act('stat',{key:a.key,delta:1});
  assert.equal(R.stats(g)[a.key],base+a.step*a.cap);
  reject('stat',{key:a.key,delta:1});
}
act('reset');
for (const a of data.attributes) {
  for (let i=0; i<a.cap && R.level(g).left; i++) act('stat',{key:a.key,delta:1});
}
reject('stat',{key:'resist.water',delta:1});
act('reset');
assert.equal(R.level(g).left,44);
for (const a of data.attributes) assert.equal(g.stats[a.key],0);
act('job','gravity-mage'); act('promote');
assert.ok(has('s009') && has('s010') && has('s025') && !has('s020') && !has('s030'));
act('promote');
assert.ok(['s020','s024','s026','s029','s030','s041','s072'].every(has) && !has('s036'));
const used = structuredClone(g);
act('event',{ type:'castClass', trial:true });
act('promote','meteor');
assert.ok(g.originOpen && has('s036') && !has('s121'));
act('promote');
assert.ok(has('s121'));
act('promote'); act('promote');
reject('promote');
assert.deepEqual(g.gear,{});
for (const action of ['equip','upgrade','awake']) reject(action,'needle-staff');
assert.equal(has('s057'),false);
assert.deepEqual(['push','stone','bolt','thunder','rain','cleave'].map(R.required),[1,1,4,5,5,6]);
for (const [prop, info] of Object.entries<any>(W.PROPS)) {
  const need = ['dense-lightning','cloud','wind-ice','ice-wind'].includes(prop) ? 5 : info.els.includes('lightning') ? 4 : 1;
  assert.equal(R.castCircle({prop},info.els),need,prop);
}
assert.equal(R.castCircle({skill:{id:'s042'},prop:'magnet'},['earth','lightning']),3);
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
  assert.equal(R.available(g).length,76);
}
act('job','origin'); act('master');
assert.equal(R.available(g).length,71);
assert.ok(has('s158') && !has('s042'));
assert.equal(g.learned.filter(id=>id<='s164').length,146);
assert.equal(g.learned.length,176);
const code = W.toCode({...W.fresh(),growth:g});
assert.deepEqual(R.clean(W.fromCode(code).growth),g);
for (const change of [{v:5},{xp10:-2},{xp10:160001},{stats:{...g.stats,hp:9}}, {job:'time-mage',branch:'meteor'},
  {equipped:{staff:'rock-boots'}},{gear:{invalid:0}},{active:'unknown'},{progress:{spark:-1}},{bookSlots:['s001']},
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
// 구버전의 낮은 서클에서 배운 주문과 장비는 보관하되 지금 사용할 수 없다.
const old = { ...R.fresh(),v:1,circle:4,xp10:10000,
  stats:{hp:2,mana:1,cast:0,mastery:0},gear:{'needle-staff':2},equipped:{staff:'needle-staff'},
  awake:'needle-staff',progress:{'cast-blade-staff':3},
  learned:['s001','s003','s005','s007','s009','s030','s036','s057'],
  bookSlots:['s030','s036','s057','s009'] };
const oldCode = W.toCode({...W.fresh(),growth:old});
g = R.clean(W.fromCode(oldCode).growth)!;
assert.equal(g.v,4);
assert.deepEqual(R.clean(g),g);
assert.deepEqual([R.level(g).level,R.level(g).left,g.circle,R.stats(g).hp],[15,11,4,116]);
assert.deepEqual(g.gear,old.gear);
assert.deepEqual(g.equipped,{});
assert.equal(R.stats(g).reach,0);
assert.deepEqual(g.bookSlots,[null,null,null,'s009']);
assert.deepEqual(g.returnSlots,{s030:0,s036:1,s057:2});
act('slot',{id:'s001',slot:1});
event('kill','fox',23000);
act('promote'); act('promote');
assert.deepEqual(g.bookSlots,['s030','s001',null,'s009']);
assert.equal(R.clean({...old,stats:{...old.stats,hp:7}}),null);
assert.equal(R.clean({...old,bookSlots:['s148',null,null,null]}),null);

// 직업 스승의 주문은 승급이나 전직으로 자동 습득하지 않는다.
const teachers = ['gravity-mage','time-mage','space-mage','shadow-mage','word-mage','origin','frost-mage','flame-mage'];
const lessons = data.spells.filter(s => s.access === 'mentor');
assert.equal(lessons.length, teachers.length);
for (const [i,job] of teachers.entries()) {
  const id = 's' + [159,160,161,162,163,164,170,186][i];
  const lesson = lessons.find(s => s.id === id);
  assert.ok(lesson && lesson.class === job, job+' 스승의 전용 주문');
  const other = job === 'gravity-mage' ? 'time-mage' : 'gravity-mage';
  g = R.fresh();
  g.xp10 = 160000;
  assert.equal(R.clean({...g, learned:[...g.learned,id]}),null);
  for (let circle=1; circle<lesson.circle; circle++) {
    if (g.circle === 3 && job !== 'origin') act('job',job);
    reject('learn',id);
    act('promote');
  }
  if (g.job !== job) act('job',job);
  assert.equal(R.castCircle({skill:{id}}),g.circle);
  assert.ok(!has(id) && !g.learned.includes(id));
  reject('slot',{id,slot:2});
  act('job',other);
  reject('learn',id);
  act('job',job);
  reject('learn','s001');
  reject('learn','s057');
  reject('learn','s999');
  const before = structuredClone(g);
  act('learn',id);
  assert.deepEqual(g.learned,[...before.learned,id]);
  assert.ok(has(id));
  assert.deepEqual(g.bookSlots,before.bookSlots);
  assert.equal(g.usedClass,before.usedClass);
  reject('learn',id);
  act('slot',{id,slot:2});
  assert.deepEqual(R.clean(W.fromCode(W.toCode({...W.fresh(),growth:g})).growth),g);

  // 직업을 바꾸면 습득 이력은 남고, 복귀할 때 비어 있는 칸에만 돌아온다.
  act('job',other);
  assert.ok(g.learned.includes(id) && !has(id));
  assert.equal(g.bookSlots[2],null);
  assert.equal(g.returnSlots[id],2);
  reject('slot',{id,slot:2});
  act('job',job);
  assert.ok(has(id));
  assert.equal(g.bookSlots[2],id);
  reject('learn',id);
  act('job',other);
  act('slot',{id:'s003',slot:2});
  act('job',job);
  assert.equal(g.bookSlots[2],'s003');
  assert.ok(has(id));
}
// 수업의 마력 절약 미리보기는 남은 점수와 장비를 반영하고, 실제 배분 전에는 저장을 건드리지 않는다.
g=R.fresh();
act('preview',2);
const oldLesson=structuredClone(g);
assert.equal(R.training(g).size,10);
assert.equal(R.training(g).get('s001'),9.7);
assert.equal(R.training(g,29).get('s001'),7);
assert.equal(R.training(g,30).size,0);
assert.deepEqual(g,oldLesson);
for (const a of data.attributes.slice(0,2))
  for (let i=0;i<a.cap && R.level(g).left;i++) act('stat',{key:a.key,delta:1});
assert.equal(R.training(g).size,0);
act('preview',9);
assert.ok(!R.training(g).has('s036')); // 가르기는 마력을 쓰지 않는다.
assert.ok(!R.training(g).has('s159')); // 스승에게 배우기 전
act('learn','s159');
assert.ok(R.training(g).has('s159'));
act('job','time-mage');
assert.ok(!R.training(g).has('s159'));
for (let i=0;i<10;i++) {
  const expected=R.training(g).get('s001');
  act('stat',{key:'cost',delta:1});
  assert.equal(Rules.manaCost(10,R.stats(g).cost),expected);
}
assert.equal(R.training(g).size,0);
assert.deepEqual(R.clean(W.fromCode(W.toCode({...W.fresh(),growth:g})).growth),g);
console.log('성장 검사 통과 · 45레벨, 9서클, 24스탯, 상위 마법 잠금, 특기 9개, 자동 습득 마법 176종, 스승의 주문 8종, 전직과 WS1 이전');
