// node docs/bestiary.test.mts
import assert from 'node:assert/strict';
import B from '../src/bestiary.ts';
import F from '../src/field-rules.ts';
import I from '../invasion-rules.js';
import W from '../workshop-rules.js';
import J from '../src/journey-rules.ts';
import E from '../src/evidence-rules.ts';
import A from '../src/weather-rules.ts';
import story from '../src/story.json' with { type:'json' };
let count=0;
function test(name:string, fn:()=>void) {
  F.unlock(false);
  try { fn(); count++; console.log('확인  '+name); } finally { F.unlock(false); }
}
function scene() {
  const run=I.createRun(11,{range:true}), field=F.createField();
  field.io.drop=W.drop;
  field.fill(run);
  const step=(x=0,z=0)=>field.step(1/60,run,{x,z,y:0});
  return {run,field,step};
}
const native=(a)=>a.filter(p=>p.z>300 && !p.single).flatMap(p=>p.kinds);
const economy=(kinds,by)=>{
  const out={};
  for(const kind of kinds) {
    const b=B.byKind[kind];
    const source=b?B.lootKind[b.loot]:kind;
    for (const [k,n] of Object.entries(W.drop(source,by))) out[k]=(out[k]||0)+Number(n);
  }
  return out;
};

test('고정 번호, 서식처, 공격, 도감 문구가 25종에 모두 있다',()=>{
  const ids='002 001 013 003 014 015 025 026 049 028 029 057 031 058 018 034 064 066 022 044 070 074 045 087 101';
  assert.equal(B.list.map(b=>b.id).join(' '),ids);
  assert.equal(new Set(B.list.map(b=>b.skill)).size,25);
  assert.equal(new Set(B.list.map(b=>b.region)).size,7);
  for(const b of B.list){
    assert.equal(F.KINDS[b.key].name,b.name);
    assert.ok(b.habitat.startsWith(b.region+'.h'));
    assert.ok(story.foes[b.key].how[0] && story.foes[b.key].live);
    assert.ok(!E.BEASTS.includes(b.key));
  }
});
test('잠긴 들판과 기존 무리는 그대로이고 마을에서 한 번만 바뀐다',()=>{
  const {field,run,step}=scene(), size=run.foes.length, boss=field.boss;
  assert.equal(field.expand(),false); F.unlock(true); step(0,100);
  assert.equal(field.expand(),false); step();
  assert.equal(field.expand(),true); assert.equal(field.expand(),false);
  assert.equal(run.foes.length,size); assert.equal(field.sense.minds.length,size);
  assert.equal(field.boss,boss);
  assert.deepEqual(field.packs.slice(0,8).map(p=>p.kinds),F.PACKS.slice(0,8).map(p=>p.kinds));
  assert.equal(native(field.packs).filter(k=>B.byKind[k]).length,5);
});
test('골짜기 15마리의 맑음·비·불·압사별 재료 합계와 공방 원본을 보존한다',()=>{
  const old=native(F.PACKS);
  assert.deepEqual(economy(old,null),{horn:10,tile:5,tooth:12,spore:8,wood:4});
  for(const rain of [false,true]){
    const {field}=scene(); F.unlock(true); field.io.rain=()=>rain; field.expand();
    const now=native(field.packs);
    assert.equal(now.length,15); assert.equal(now.includes('isle-015'),rain);
    for (const by of [null,'burn','stone','wood']) assert.deepEqual(economy(now,by),economy(old,by));
    for(const b of B.list) {
      field.drops.length=0;
      field.killed({kind:b.key},'burn');
      assert.deepEqual(field.drops.map(d=>d.cat).sort(),Object.entries(economy([b.key],'burn')).flatMap(([k,n])=>Array(Number(n)).fill(k)).sort());
    }
    assert.deepEqual(native(F.PACKS),old);
  }
});
test('골짜기의 날씨로 못가를 바꾸되 일부 처치한 무리는 되살리지 않는다',()=>{
  const {field,step,run}=scene(); F.unlock(true);
  const air=A.createWeather({zone:'dusk',day:0});
  field.io.air=()=>air; field.expand(); step();
  const pond=field.packs.find(p=>p.z===530);
  for(let i=0;i<8;i++){
    step(); assert.equal(pond.kinds.includes('isle-015'),A.today('valley',air.day)==='rain');
    assert.equal(field.sense.minds.length,run.foes.length); air.pass();
  }
  pond.foes[1].dead=true; step(); air.pass(); step(); assert.equal(pond.foes.length,2);
});
test('모의전은 중복 시작·파밍을 막고 체력과 게이지를 돌려준다',()=>{
  const {field,run}=scene(), size=run.foes.length;
  field.hp=61; run.gauge=.2;
  assert.equal(field.encounter('constructor',true),false);
  for(const b of B.list) {
    assert.ok(field.encounter(b.key,true)); assert.equal(field.encounter(b.key,true),false);
    assert.equal(run.foes.length,size+1); assert.equal(field.hp,100);
    run.wound(field.practice,5000,'craft',0,0,0); field.killed(field.practice,null);
    field.clearPractice();
    assert.equal(run.foes.length,size); assert.equal(field.sense.minds.length,size);
    assert.equal(field.drops.length,0); assert.equal(run.gauge,.2); assert.equal(run.stats.kills,0); assert.equal(field.hp,61);
  }
});
test('늪왕은 축대 무리를 치우고 선택해야만 나타나며 거인 처리를 타지 않는다',()=>{
  const {field,step}=scene(), key='isle-101';
  F.unlock(true); field.expand(); assert.equal(field.encounter(key,false),false);
  step(-37,398); assert.equal(field.encounter(key,false),false);
  for(const f of field.packs.find(p=>p.z===386).foes) f.dead=true;
  step(-37,398); assert.ok(field.encounter(key,false)); assert.equal(field.encounter(key,false),false);
  field.killed({kind:key},null); assert.equal(field.stats.boss,0);
  assert.equal(field.drops.length,0); assert.ok(F.world.open);
  assert.equal(field.events.some(e=>e.type==='victory'),false);
});
test('정면 방어·측면 공략·숨기·엄폐 해제·허상 노출·불 끄기',()=>{
  const {field}=scene();
  for (const id of ['002','066','101','057']){
    field.encounter('isle-'+id,true); const f=field.practice;
    assert.ok(B.power(f,f.x,f.z-1)<B.power(f,f.x,f.z+1));
    if(id==='057') { field.struck(f,'water'); assert.ok(!f.covered && B.power(f,f.x,f.z-1)>1); }
    field.clearPractice();
  }
  field.encounter('isle-013',true); const snail=field.practice;
  field.struck(snail,'earth'); assert.ok(B.power(snail,0,68)<.5); field.clearPractice();
  for(const id of ['018','074','087']){
    field.encounter('isle-'+id,true); const f=field.practice;
    field.trails.push({x:f.x,z:f.z,type:'fire',life:1,r:1}); field.struck(f,'water');
    if(id!=='087') assert.ok(f.exposed>0);
    assert.equal(field.trails.length,0); field.clearPractice();
  }
});
test('예전 저장과 120개 시험 키를 공방 코드로 왕복하고 6번째 실험일지 칸을 보존한다',()=>{
  const s=J.fresh(), log=E.fresh(); s.foes={fox:9,horn:4,spore:2,giant:1};
  const old=J.pack(s,[]) as unknown[];
  assert.deepEqual(J.unpack(old,[]),s);
  for(let i=1;i<=120;i++){
    const key='isle-'+String(i).padStart(3,'0');
    s.foes[key]=i; (s.research||={})[key]=true;
  }
  const code=W.toCode(W.fresh(),[...J.pack(s,[]) as unknown[],E.pack(log),s.research]);
  const data=W.moreOf(code);
  assert.deepEqual(E.unpack(data),log); assert.deepEqual(J.unpack(data,[]),s);
});
test('배회 반경을 포함해도 기록판과 물때 돌에서 새 무리가 먼저 공격하지 않는다',()=>{
  for (const wet of [false,true]) {
    const {field,run}=scene(); F.unlock(true); field.io.rain=()=>wet; field.expand();
    for (const spot of [E.BOARD,...Object.values(E.STONES)]) {
      for (const f of run.foes) {
        const clearance=Math.hypot(spot.x-f.hx,spot.z-f.hz)-4.5-F.KINDS[f.kind].sight;
        assert.ok(clearance>0,f.kind+' '+clearance);
      }
    }
  }
});
console.log(count+'가지 확인');
