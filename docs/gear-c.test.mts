// #104의 합성 저장만 사용한다. 자동 로드·두 탭은 gear-c.e2e.js에서 확인한다.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import Rules from '../src/growth-rules.ts';
import data from '../src/growth.json' with {type:'json'};
import table from '../src/equipment.json' with {type:'json'};
import fixtures from './gear-c-v4.json' with {type:'json'};
const W=createRequire(import.meta.url)('../workshop-rules.js');
const R=Rules.create(data,table), eq=R.eq;
const round=g=>R.clean(W.fromCode(W.toCode({...W.fresh(),growth:g})).growth);
function setup(id,grade='rare',rank=0) {
  const g=R.fresh(), i=table.items.find(i=>i.id===id);
  g.xp10=160000;
  g.gear[id]=0; g.grade[id]=grade; g.option[id]='A';
  g.allocation[id]='main'; g.style[id]='focus';
  if(i.family==='relic'){g.evoChoice[id]='A';g.evoCount[id]=0;}
  g.slotRank[i.slot]=rank;
  return g;
}
for(const {name,patch,expect} of fixtures.cases) test('S01–02 WS1 · '+name,()=>{
  const old={...fixtures.base,...patch}, before=structuredClone(old), g=round(old);
  assert.deepEqual(old,before);
  if(!expect.commit) return assert.equal(g,null);
  assert.equal(g.v,5);
  assert.equal(g.gold,expect.afterGold);
  assert.deepEqual(g.slotRank,{...R.fresh().slotRank,...expect.nonzeroRanks});
  assert.deepEqual([g.grade,g.equipped,g.pending,g.promotion],[old.grade,old.equipped,old.pending,expect.promotion]);
  assert.ok(Object.values(g.gear).every(n=>n===0));
  assert.deepEqual(round(round(g)),g);
});
test('S03 잘못된 판과 혼합 입력 거부',()=>{
  const g=setup('giant-staff');
  for(const key of Object.keys(eq.fields())) assert.equal(R.clean({...fixtures.base,[key]:g[key]}),null);
  for(const v of [3,4]) assert.equal(R.clean({...fixtures.base,v,gear:{'stone-robe':4},grade:{'stone-robe':'rare'},option:{'stone-robe':'A'}}),null);
  for(const n of [-1,21,1.2,'1']) assert.equal(R.clean({...g,slotRank:{...g.slotRank,staff:n}}),null);
  for(const patch of [{v:6},{gear:{'giant-staff':1}},{stones:-1},{stones:'2'},{activeRelic:'giant-staff'},
    {slotRank:{...g.slotRank,hand:0}},{evoCooldown:NaN},{killRemainder:5},{style:{other:'focus'}}])
    assert.equal(R.clean({...g,...patch}),null);
});
test('F01 39품목 × 20단계 레벨과 두 재화 경계, 중복 요청 불변',()=>{
  for(const {id,slot} of table.items) for(const f of table.forge.slice(1)){
    const rank=f.rank-1, g=setup(id,'rare',rank), args={id,rank};
    const lv=Math.max(f.level,table.items.find(i=>i.id===id).family==='standard'?1:5);
    for(const [level,gold,stones] of [[lv-1,f.gold,f.stones],[lv,f.gold-1,f.stones],[lv,f.gold,f.stones-1]]){
      if(stones<0) continue;
      Object.assign(g,{gold,stones});
      const before=structuredClone(g);
      assert.ok(eq.trade(g,level,'forge',args),id+' +'+f.rank);
      assert.deepEqual(g,before);
    }
    Object.assign(g,{gold:f.gold,stones:f.stones});
    assert.equal(eq.trade(g,lv,'forge',args),'');
    assert.deepEqual([g.slotRank[slot],g.gold,g.stones],[f.rank,0,0]);
    assert.ok(eq.trade(g,45,'forge',args));
    if(f.rank===20) assert.ok(eq.trade(g,45,'forge',{id,rank:20}));
  }
});
test('F02 여섯 부위 누적 비용과 정수 단위',()=>{
  for(const start of [0,3]){
    const g=R.fresh(); g.gold=start?41940:43200;g.stones=396;
    for(const slot of Object.keys(table.slots)){
      const {id}=table.items.find(i=>i.slot===slot);
      g.gear[id]=0;g.grade[id]='common';g.option[id]='A';g.allocation[id]='main';
      g.slotRank[slot]=start;
      for(let rank=start;rank<20;rank++) assert.equal(eq.trade(g,45,'forge',{id,rank}),'');
    }
    assert.deepEqual([g.gold,g.stones,table.forge[3].units,table.forge[20].units],[0,0,12,29]);
  }
});
test('F03–04 가방·교체·배분·상한과 별도 확인',()=>{
  const id='stone-robe', g=setup(id,'rare',20);
  eq.loot(g,'giant','meadow');
  assert.equal(eq.trade(g,45,'claim',{boss:'giant',win:1,id:'giant-robe'}),'');
  g.option['giant-robe']='B';
  for(const item of [id,'giant-robe']){
    assert.equal(eq.trade(g,45,'equip',{id:item}),'');
    assert.equal(R.stats(g).armor,7.03125);
    assert.equal(g.slotRank.staff,0);
  }
  eq.trade(g,45,'equip',{id:'giant-robe'});
  assert.equal(R.stats(g).armor,0);
  eq.trade(g,45,'equip',{id});
  assert.equal(eq.trade(g,45,'allocation',{id,option:'option'}),'');
  assert.equal(R.stats(g).hp,112.5);
  assert.equal(eq.totals(g,17).hp,8);assert.equal(eq.totals(g,20).hp,10);
  g.slotRank.robe=19;g.stats.hp=8;g.stones=10;g.gold=1150;
  assert.ok(eq.trade(g,45,'forge',{id,rank:19}));
  assert.equal(eq.preview(g,table.items.find(i=>i.id===id),45,'main').gain,true);
  assert.equal(eq.trade(g,45,'forge',{id,rank:19,override:true}),'');
});

test('R01–03 만렙 일반 4 → 보스 → 재접속 → 일반, 잘못된 적과 지역',()=>{
  let g=R.fresh();g.xp10=160000;
  for(let n=0;n<4;n++) eq.loot(g,'fox','meadow',()=>.9999);
  assert.deepEqual([g.killRemainder,g.stones,g.dry],[4,0,4]);
  eq.loot(g,'giant','meadow');
  assert.deepEqual([g.killRemainder,g.stones,g.dry],[4,2,4]);
  g=round(g);
  eq.loot(g,'isle-001','valley',()=>0);
  assert.deepEqual([g.killRemainder,g.stones,g.dry],[0,3,0]);
  const old=structuredClone(g);
  for(const [id,zone] of [['fox','forest'],['giant','bad'],['isle-108','forest'],['dummy','valley']])
    assert.equal(eq.loot(g,id,zone),null);
  assert.deepEqual(g,old);
});
test('R04–05 후보 확장, 골드 대체와 한도, 보관 중인 승급권',()=>{
  let g=R.fresh();
  const first={boss:'giant',win:1}, hero={boss:'promotion',win:0};
  for(const b of table.boss.monsters) eq.loot(g,b.id,'valley');
  assert.equal(g.promotion,'pending');
  assert.deepEqual(eq.choices(g,hero),{ids:[],cash:0});
  for(const b of table.boss.monsters){
    for(let i=0;i<3;i++){
      const r=[.9,0,i/3+.01];
      eq.loot(g,b.id,'valley',()=>r.shift());
    }
    if(b.id==='giant') assert.equal(eq.choices(g,first).ids.length,6);
  }
  g=round(g);
  for(const [ticket,gold] of [[first,120],[hero,210]] as const) {
    const args={...ticket,id:'gold'};
    g.gold=Number.MAX_SAFE_INTEGER-gold+1;
    const before=structuredClone(g);
    assert.ok(eq.trade(g,45,'claim',args));
    assert.deepEqual(g,before);g.gold--;
    assert.equal(eq.trade(g,45,'claim',args),'');
    assert.equal(g.gold,Number.MAX_SAFE_INTEGER);
    assert.ok(eq.trade(g,45,'claim',args));
  }
});
test('R05–06 동일 5승·서로 다른 3승 중 먼저 한 번만, 1/21/41/61승 중단 복구',()=>{
  let g=R.fresh();
  const id='giant-robe', hero={boss:'promotion',win:0,id};
  for(let n=1;n<=61;n++){
    let draws=0;
    eq.loot(g,'giant','meadow',()=>{draws++;return 0;});
    assert.equal(draws,(n-1)%20 ? 3 : 0);
    if(n===1) assert.equal(eq.trade(g,45,'claim',{boss:'giant',win:1,id}),'');
    if(n===4) assert.ok(eq.trade(g,45,'claim',hero));
    if(n===5) {
      g.slotRank.robe=20; g.xp10=160000; g.equipped.robe=id;
      assert.equal(eq.trade(g,45,'claim',hero),'');
      assert.deepEqual([g.grade[id],g.slotRank.robe,g.equipped.robe],['hero',20,id]);
    }
    g=round(g);
  }
  assert.equal(g.stones,122);
  for(const win of [41,61,21]) assert.equal(eq.trade(g,45,'claim',{boss:'giant',win,id}),'');
  for(const b of table.boss.monsters.slice(1))eq.loot(g,b.id,'valley');
  assert.equal(g.promotion,'claimed');
  assert.ok(eq.trade(g,45,'claim',hero));
});
