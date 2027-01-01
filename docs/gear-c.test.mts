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

function armed(id,choice='A',rank=20,count=10){
  const g=setup(id,'hero',rank);
  assert.equal(eq.trade(g,45,'equip',{id}),'');
  g.evoCount[id]=count;
  if(rank>=10) assert.equal(eq.trade(g,45,'evolve',{id,option:choice}),'');
  const active={}, combat=eq.combat(active,true);
  let mana=98;
  const fire=(source={},key=id)=>combat.trigger(g,g,45,key,source,n=>mana=Math.min(100,mana+n));
  return {g,combat,active,fire,mana:()=>mana};
}
test('E02 선검증 · 기둥/빈틈/물 위 블링크와 같은 사건 중복 금지',()=>{
  for(const id of ['giant-staff','mill-gloves','marsh-boots']){
    const {g,combat,fire}=armed(id,'A',20,3);
    const source={};
    assert.equal(fire({},id==='mill-gloves'?'giant-staff':'mill-gloves'),'');
    assert.ok(fire(source));
    assert.equal(g.evoCount[id],4);
    assert.equal(combat.hit(source,{},false),0);
    if(id==='marsh-boots') assert.equal(combat.absorb(9),5);
    else assert.equal(combat.hit({},{},false),6);
    g.cooldown={};g.evoCooldown=0;
    assert.equal(fire(source),'');
    assert.equal(g.evoCount[id],4);
  }
});

const relics=table.items.filter(i=>i.family==='relic');
test('E01 9종 등급, +3 발동 방식과 장부 주 능력치',()=>{
  for(const i of relics) {
    for (const [grade,rank,q,duration] of [['rare',3,1,4],['hero',2,2,4],['hero',3,1,8]] as const) {
      const g=setup(i.id,grade,rank), active={};
      g.equipped[i.slot]=i.id;
      const err=eq.trade(g,45,'style',{id:i.id,option:'sustain'});
      assert.equal(!err,duration===8);
      const key=table.passive.effects[i.id].stat;
      assert.ok(eq.activate(g,45,active,i.id));
      assert.equal(active[i.slot],duration);
      assert.equal(eq.totals(g,45,active)[key]-(eq.totals(g,45)[key]||0),4*q);
      assert.equal(g.cooldown[i.slot],12);
    }
  }
  const id='mill-book', g=setup(id,'hero',20);
  g.equipped.offhand=id;
  const change=()=>eq.trade(g,45,'millMain',{id,option:'weather'});
  g.circle=6; assert.ok(change()); assert.ok(eq.bonus(g,45).reaction);
  g.circle=7; assert.equal(change(),'');assert.ok(eq.bonus(g,45).weather);
  const old=R.fresh();R.apply(old,'preview',7);
  for (const k of Object.keys(eq.fields())) delete old[k];
  old.v=4;old.gear[id]=0;old.grade[id]='rare';old.option[id]='A';
  assert.equal(R.clean(old).millMain,'weather');
});
test('E03–04 문턱, 이전 단계 적용, 교체와 재지정',()=>{
  const id='mill-gloves';
  const low=armed(id,'A',9,10);
  assert.ok(eq.trade(low.g,45,'evolve',{id,option:'A'}));
  assert.equal(eq.stage(low.g,id,45),0);
  for(const [rank,count,stage] of [[10,2,0],[10,3,1],[10,6,1],[10,10,1],[15,10,2],[20,10,3]]){
    const {g,fire,combat}=armed(id,'A',rank,count);
    assert.equal(eq.stage(g,id,45),stage);
    const cause={};fire(cause);
    assert.equal(combat.hit({},{},false),[0,6,9,12][stage]);
    assert.equal(g.evoCooldown,12);
    assert.equal(g.evoCount[id],Math.min(10,count+1));
    assert.equal(eq.trade(g,45,'equip',{id}),'');
    assert.equal(g.activeRelic,null);assert.deepEqual(round(g),g);
    eq.trade(g,45,'equip',{id});eq.trade(g,45,'evolve',{id,option:'B'});
    assert.equal(g.evoCooldown,12);
    assert.equal(g.evoChoice[id],'B');assert.equal(g.activeRelic,id);
  }
});
test('E05–06 9 × 2 × 3 효과량, 재귀·같은 시전·재소비·만료·대상',()=>{
  let cases=0;
  for(const {id} of relics) for(const side of ['A','B']) for(const [index,count] of [3,6,10].entries()){
    const {g}=armed(id,side,20,count), fx=table.passive.effects[id][side];
    const active={stagger:0}, c=eq.combat(active,true), cause={}, foe={}, other={};
    const value=({hit:[6,9,12],guard:[4,6,8],mana:[3,4,5],slow:[.6,.9,1.2]})[fx.kind][index];
    let mana=0;
    const fire=()=>{
      g.evoCooldown=0;g.cooldown={};
      assert.equal(c.trigger(g,g,45,id,{},n=>mana+=n),fx.name);
    };
    assert.equal(c.absorb(9),9);
    assert.equal(c.trigger(g,g,45,id,cause,n=>mana+=n),fx.name);
    assert.equal(c.hit(cause,other,false),0);
    c.tick(3.99);
    assert.equal(c.hit({},foe,false),fx.kind==='hit'?value:0);
    assert.equal(c.hit({},other,false),0);
    assert.equal(c.slow(other),1);
    assert.equal(c.slow(foe),fx.kind==='slow'?.8:1);
    if(fx.kind==='slow'){
      c.tick(value-.01);assert.equal(c.slow(foe),.8);
      c.tick(.01);assert.equal(c.slow(foe),1);
      fire();c.hit({},foe,true);assert.equal(active.stagger,value);assert.equal(c.slow(foe),1);
    }
    if(fx.kind==='guard'){
      assert.equal(c.absorb(1),0);assert.equal(c.absorb(10),11-value);assert.equal(c.absorb(10),10);
    }
    assert.equal(mana,fx.kind==='mana'?value:0);
    fire();c.tick(4);
    assert.equal(c.hit({},foe,false),0);assert.equal(c.slow(foe),1);assert.equal(c.absorb(1),1);
    fire();c.clear();assert.equal(c.hit({},foe,false),0);assert.equal(c.absorb(1),1);
    cases++;
  }
  assert.equal(cases,54);
  const full=armed('mill-book','B');full.fire();assert.equal(full.mana(),100);
});

test('F04 두 부위와 발동 효과를 합산한 63·64·65단위',()=>{
  const id='blade-staff', g=setup(id,'legend',18), item=table.items.find(i=>i.id===id)!;
  const gloves='whetstone-gloves';
  g.gear[gloves]=0;g.grade[gloves]='legend';g.option[gloves]='A';g.style[gloves]='focus';g.allocation[gloves]='main';
  g.equipped={staff:id,gloves};
  assert.equal(eq.totals(g,45).cast,63);
  g.gold=1800;g.stones=16;
  assert.equal(eq.preview(g,item,45).gain,true);
  assert.equal(eq.trade(g,45,'forge',{id,rank:18}),'');
  assert.equal(eq.totals(g,45).cast,64);
  assert.equal(eq.preview(g,item,45).gain,false);
  const before=structuredClone(g);
  assert.ok(eq.trade(g,45,'forge',{id,rank:19}));
  assert.deepEqual(g,before);
  assert.equal(eq.trade(g,45,'forge',{id,rank:19,override:true}),'');
  assert.equal(eq.totals(g,45).cast,65);
  const active={};
  eq.activate(g,45,active,'staff');
  assert.equal(eq.totals(g,45,active).cast,73);
  assert.equal(R.stats(g,g,active).cast,8);
  assert.equal(eq.trade(g,45,'option',{id:gloves,option:'B'}),'');
  assert.equal(eq.totals(g,45,active).cast,61);
  assert.equal(R.stats(g,g,active).cast,61*2/16);
});
test('E07 깃든 장비 6종과 유물 병용, 12개 주문의 빈칸만 복귀',()=>{
  for(const [id,{first,second}] of Object.entries(eq.goals)) {
    const g=R.fresh(), relic='giant-robe';
    R.apply(g,'preview',9);eq.sample(g);g.slotRank.robe=20;
    const trade=(action,item)=>{
      assert.equal(eq.trade(g,45,action,{id:item,option:'A'}),'');
      R.refresh(g);
    };
    trade('equip',id);trade('awake',id);
    trade('equip',relic);trade('evolve',relic);
    assert.equal(R.apply(g,'slot',{slot:0,id:first}),'');
    assert.equal(R.apply(g,'slot',{slot:1,id:second}),'');
    trade('equip',id);
    assert.deepEqual(g.bookSlots.slice(0,2),[null,null]);
    assert.equal(g.activeRelic,relic);
    assert.equal(R.apply(g,'slot',{slot:0,id:'s005'}),'');
    trade('equip',id);trade('awake',id);
    assert.deepEqual(g.bookSlots.slice(0,2),['s005',second]);
    assert.deepEqual(round(g),g);
    trade('equip',relic);
    assert.equal(g.activeRelic,null);assert.equal(g.awake,id);
  }
});

test('R06 네 보스 각각 1·21·41·61승, 섞어서 수령하고 재로드',()=>{
  const live=Rules.create(data,table,true), E=live.eq;
  let g=live.fresh();
  for (const b of E.data.boss.monsters) {
    const zone=b.id===table.forest.boss.id?'forest':b.id==='giant'?'meadow':'valley';
    for (let n=1;n<=61;n++){
      let random=0;
      assert.notEqual(E.loot(g,b.id,zone,()=>{random++;return .999;}),null);
      assert.equal(random,(n-1)%20 ? 3 : 0);
      if([1,20,21,40,41,61].includes(n)){
        const expected=[1,21,41,61].filter(i=>i<=n);
        assert.deepEqual(g.pending.filter(p=>p.boss===b.id).map(p=>p.win),expected);
        g=live.clean(g)!;
      }
    }
  }
  assert.equal(g.stones,488);
  for(const win of [61,21,1,41]) for(const b of E.data.boss.monsters){
    const ticket={boss:b.id,win};
    const id=E.choices(g,ticket).ids[0]||'gold';
    assert.equal(E.trade(g,45,'claim',{...ticket,id}),'');
    g=live.clean(g)!;
    assert.ok(E.trade(g,45,'claim',{...ticket,id}));
  }
  assert.deepEqual([g.pending,g.stones,g.promotion],[[],488,'pending']);
});
