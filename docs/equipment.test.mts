/* node docs/equipment.test.mts — 장비 기획 #64의 경계값과 WS1 왕복 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Rules from '../src/growth-rules.ts';
import data from '../src/growth.json' with {type:'json'};
import table from '../src/equipment.json' with {type:'json'};
import sprite from '../src/equipment-icons.ts';
const W=createRequire(import.meta.url)('../workshop-rules.js');
const R=Rules.create(data,table), eq=R.eq;
const ids=table.items.map(i=>i.id);
assert.equal(new Set(ids).size,39);
for (const id of ids) assert.ok(sprite.includes('id="eq-'+id+'"'));
for (const old of data.items) {
  const item=table.items.find(i=>i.id===old.id)!;
  assert.deepEqual([item.name,item.slot],[old.name,old.slot]);
}
const g=R.fresh();
const trade=(action:string, a:object, ok=true)=>{
  const before=structuredClone(g);
  const error=eq.trade(g,R.level(g).level,action,a);
  if (!ok) {
    assert.ok(error); assert.deepEqual(g,before); return;
  }
  assert.equal(error,'');
  R.refresh(g);
  assert.deepEqual(R.clean(g),g);
};
const robe='stone-robe', id=robe;
const buy={id,grade:'common'};
assert.equal(g.gold,120);
trade('buy',buy);
assert.equal(g.gold,60);
trade('buy',buy,false);
trade('forge',{id,rank:0},false);
g.xp10=180;
trade('forge',{id,rank:0});
assert.equal(g.gold,30);
trade('forge',{id,rank:1},false);
trade('equip',{id});
assert.equal(R.stats(g).armor,1.875);
g.xp10=2655;
trade('buy',{id,grade:'fine',from:'common'},false);
g.gold=480;
trade('buy',{id,grade:'fine',from:'rare'},false);
trade('buy',{id,grade:'fine',from:'common'});
assert.equal(g.gold,360);
trade('buy',{id,grade:'rare',from:'fine'});
assert.equal(g.gold,60);
trade('forge',{id,rank:1});
trade('forge',{id,rank:1},false);
trade('option',{id,option:'B'});
assert.deepEqual([g.gold,R.stats(g).armor,R.stats(g)['resist.earth']],[0,3.75,1.5]);
for (const gold of [undefined,null,NaN,'60',-1,0.01,Number.MAX_SAFE_INTEGER+1])
  assert.equal(R.clean({...g,gold}),null);
assert.equal(R.clean(g)!.gold,0);
assert.equal(R.clean(W.fromCode(W.toCode({...W.fresh(),growth:g})).growth)!.gold,0);
const rich=R.fresh();
rich.gold=1000;
for (const id of ['giant-staff','hand-mirror']) assert.ok(eq.trade(rich,45,'buy',{id,grade:'rare'}));
for(const m of [...table.ordinary.monsters,...table.boss.monsters]) {
  const player=R.fresh();
  eq.loot(player,m.id,'meadow',()=>.999);
  assert.equal(player.gold,120+m.gold);
}
// 적별 등급 경계 10,000칸을 모두 확인한다. 보정은 개별 시험에서만 켠다.
const blank=R.fresh();
for (const z of table.ordinary.zones) {
  const counts=[0,0,0,0,0,0];
  for (let i=0;i<10000;i++) {
    const player={...blank,grade:{},gear:{},option:{}};
    eq.loot(player,'fox',z.id,()=> (i+.5)/10000);
    const grade=Object.values(player.grade)[0];
    counts[table.grades.findIndex(t=>t.id===grade)+1]++;
  }
  assert.deepEqual(counts,[10000-z.gradeBP.reduce((x,y)=>x+y),...z.gradeBP]);
}
const kill=(kind:string,...rolls:number[])=>eq.loot(g,kind,'meadow',()=>rolls.shift()??.999);
for(let k=0;k<11;k++) assert.equal(kill('fox'),'');
assert.equal(kill('summon'),null);
assert.equal(g.gold,110);
kill('giant'); assert.equal(g.dry,11);
assert.equal(g.gold,230);
const {gold,...legacy}=g;
for (const key of Object.keys(eq.fields())) delete legacy[key];
const fromV3=R.clean({...legacy,v:3,gear:{[id]:2}})!;
assert.deepEqual(fromV3,{...g,gold:120,stones:0,killRemainder:0});
assert.deepEqual(R.clean(fromV3),fromV3);
assert.match(eq.loot(g,'isle-002','valley',()=>.999)!,/일반/);
assert.equal(g.dry,0);
const purse=g.gold;
assert.match(kill('horn',.08,.4)!,/\+10 골드/);
assert.equal(g.gold,purse+15+10);
g.dry=11;
assert.match(kill('horn',.1095,.4)!,/영웅/);
assert.equal(eq.tier(g,id,7),2);
assert.deepEqual([g.gear[id],g.slotRank.robe,g.option[id],g.dry],[0,2,'B',0]);
assert.equal(R.stats(g).armor,3.75);
const first={boss:'giant',win:1,id:'giant-staff'};
trade('claim',{...first,id:'mill-book'},false);
kill('isle-101');
for(let i=0;i<19;i++)kill('giant',.999,0,.49);
assert.equal(g.grade['giant-robe'],'legend');
assert.equal(g.pending.length,2);
kill('giant');
assert.deepEqual(g.pending.at(-1),{boss:'giant',win:21});
trade('claim',{...first,win:21,id:'marsh-gloves'},false);
trade('claim',{...first,win:21,id:'erupt-staff'});
trade('claim',first);
trade('claim',first,false);
assert.equal(g.grade['giant-staff'],'rare');
assert.equal(g.grade['erupt-staff'],'legend');
kill('isle-106');
kill('isle-106',.66,.601,0);
assert.equal(g.grade['needle-staff'],'hero');
kill('isle-101',.701,.76,0);
assert.equal(g.grade['bolt-staff'],'hero');
// 각성 전·후와 각성 교체. 같은 부위 장비의 발동 대기는 유지한다.
trade('equip',{id:'needle-staff'});
trade('awake',{id:'needle-staff'},false);
g.xp10=160000;
while (g.circle<4) assert.equal(R.apply(g,'promote'),'');
trade('awake',{id:'needle-staff'});
assert.ok(R.available(g).some(s=>s.id==='s057'));
assert.ok(!R.available(g).some(s=>s.id==='s058'));
assert.equal(eq.progress(g,'top-charm',9),false);
eq.progress(g,'needle-staff',2);
assert.ok(!g.learned.includes('s058'));
eq.progress(g,'needle-staff',1);
assert.equal(R.apply(g,'slot',{slot:0,id:'s058'}),'');
const active:Record<string,number>={};
assert.equal(eq.activate(g,45,active,'staff'),'잔불');
assert.equal(R.stats(g,g,active).cast,R.stats(g).cast+1);
trade('equip',{id:'erupt-staff'});
assert.equal(eq.activate(g,45,active,'staff'),'');
assert.deepEqual([g.awake,g.bookSlots[0],g.returnSlots.s058],[null,null,0]);
trade('equip',{id:'needle-staff'});
trade('awake',{id:'needle-staff'});
assert.equal(g.bookSlots[0],'s058');
const old={...g,v:2,gear:{'needle-staff':3,'bolt-staff':0},equipped:{},awake:null,bookSlots:[null,null,null,null]};
for(const k of Object.keys(eq.empty())) delete old[k];
const migrated=R.clean(old)!;
assert.deepEqual(migrated.grade,{'needle-staff':'rare','bolt-staff':'common'});
assert.deepEqual(migrated.gear,{'needle-staff':0,'bolt-staff':0});
assert.equal(migrated.slotRank.staff,3);
assert.deepEqual(R.clean(migrated),migrated);
// 모든 품목·강화, 누적 미수령 선택권까지 기존 8KiB 확장 칸을 넘겨도 보존한다.
for (const i of table.items) {g.gear[i.id]=0;g.slotRank[i.slot]=3;g.grade[i.id]='legend';
  g.allocation[i.id]='main'; g.style[i.id]='focus';
  if(i.family==='relic'){ g.evoCount[i.id]=0; g.evoChoice[i.id]='A'; }
  g.option[i.id]='B';}
trade('equip',{id:'erupt-staff'});
trade('equip',{id:'marsh-gloves'});
assert.equal(eq.bonus(g,45).stagger,20);
g.stats.stagger=6;
assert.equal(R.stats(g).stagger,40);
for(let i=0;i<3600;i++)kill('giant');
assert.ok(JSON.stringify(g).length>8192);
const save={...W.fresh(),growth:g};
assert.deepEqual(R.clean(W.load(JSON.stringify(save)).growth),g);
assert.deepEqual(R.clean(W.fromCode(W.toCode(save)).growth),g);
for(const bad of [{dry:12},{grade:{}},{grade:{...g.grade,'needle-staff':'fine'}},{pending:[...g.pending,g.pending[0]]},
  {cooldown:{staff:12.1}},{awake:'needle-staff'},{pending:[{boss:'giant',win:2}]},{option:{...g.option,[id]:'C'}}])
  assert.equal(R.clean({...g,...bad}),null);
console.log('장비 검사 통과 · 39종, 확률 구간, 보장, 중복, 거래, 강화 계승, 16Q 상한, 각성, WS1');
