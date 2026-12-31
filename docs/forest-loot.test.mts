/* 금빛 숲은 기존 보상표와 장비를 공유한다. 원본을 변경하지 않고 동시 실행할 수 있어야 한다. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import Rules from '../src/growth-rules.ts';
import growth from '../src/growth.json' with {type:'json'};
import data from '../src/equipment.json' with {type:'json'};
import Bestiary from '../src/bestiary.ts';

const W = createRequire(import.meta.url)('../workshop-rules.js');
const live = Rules.create(growth,data), forest = Rules.create(growth,data,true);
const {zone,monsters,boss} = data.forest;
const eq = forest.eq;

test('숲판은 기존 장비와 드롭을 유지하고 관찰 대상과 잘못된 출생 지역을 제외한다',()=>{
  assert.deepEqual(live.eq.data.ordinary.zones.map(z=>z.id),['meadow','valley']);
  assert.equal(live.eq.data.boss.monsters.length,3);
  assert.equal(eq.data.boss.monsters.length,4);
  assert.equal(eq.data.items.length,39);
  const fresh=live.fresh(), g=forest.fresh();
  for (const m of [...monsters,boss]) {
    assert.equal(Bestiary.forestByKind[m.id].name,m.name);
    assert.equal(live.eq.loot(g,m.id,zone.id),null);
    assert.equal(eq.loot(g,m.id,'valley'),null);
    assert.equal(new Set(m.items).size,m.items.length);
    for (const id of m.items) assert.equal(data.items.find(i=>i.id===id)?.family,m===boss?'relic':'standard');
  }
  for (const id of ['isle-049','fox','giant','isle-101','isle-106','root','summon'])
    assert.equal(eq.loot(g,id,zone.id),null);
  forest.apply(g,'event',{type:'kill',id:'isle-049',n:58});
  assert.deepEqual(g,fresh);
  for (const m of [...data.ordinary.monsters,...data.boss.monsters]) {
    const id=m.id.startsWith('isle-')?'valley':'meadow';
    for (let i=0;i<2;i++) {
      const a=live.eq.loot(fresh,m.id,id,()=>.02), b=eq.loot(g,m.id,id,()=>.02);
      assert.equal(a,b);
    }
  }
  assert.deepEqual(g,fresh);
  assert.deepEqual(forest.clean(fresh),fresh);
});

test('숲 일반 장비의 확률 10,000칸과 12번째 보장, 공격 개체의 경험치와 골드',()=>{
  const g=forest.fresh();
  const counts=[0,0,0,0,0,0];
  for(let i=0;i<10000;i++) {
    const p={...g,gear:{},grade:{},option:{}};
    eq.loot(p,monsters[i%monsters.length].id,zone.id,()=>(i+.5)/10000);
    counts[data.grades.findIndex(t=>t.id===Object.values(p.grade)[0])+1]++;
  }
  assert.deepEqual(counts,[8400,600,550,400,50,0]);
  for(const m of monsters) {
    forest.apply(g,'event',{type:'kill',id:m.id,n:Bestiary.forestByKind[m.id].hp});
    assert.equal(eq.loot(g,m.id,zone.id,()=>.99),'');
  }
  assert.equal(g.xp10,72+78+112+150);
  assert.equal(g.gold,120+15+20+25+30);
  for(let i=4;i<11;i++) eq.loot(g,'fox','meadow',()=>.99);
  assert.equal(g.dry,11);
  assert.match(eq.loot(g,'isle-028','forest',()=>.99)!,/일반/);
  assert.equal(g.dry,0);
});

test('고목의 첫승과 재전 20승 선택권, 다른 보스와 독립된 기록을 WS1에 함께 보존한다',()=>{
  const g=forest.fresh(), id=boss.id;
  forest.apply(g,'event',{type:'kill',id,n:Bestiary.forestByKind[id].hp});
  assert.equal(g.xp10,1500);
  eq.loot(g,'giant','meadow');
  assert.match(eq.loot(g,id,'forest')!,/희귀/);
  assert.equal(g.gold,120+120+180);
  const first={boss:id,win:1};
  assert.deepEqual(g.pending,[{boss:'giant',win:1},first]);
  const shop={...W.fresh(),growth:g,forestReceipts:{'forest.108.first-clear':true}};
  const restored=W.fromCode(W.toCode(shop));
  assert.deepEqual(restored.forestReceipts,shop.forestReceipts);
  assert.deepEqual(forest.clean(restored.growth),g);
  const claim={...first,id:'marsh-gloves'};
  assert.ok(eq.trade(g,45,'claim',{...first,id:'giant-charm'}));
  assert.equal(eq.trade(g,45,'claim',claim),'');
  assert.ok(eq.trade(g,45,'claim',claim));
  assert.equal(g.grade[claim.id],'rare');
  for(const [roll,expected] of [[.64999,'rare'],[.65,'hero'],[.95,'legend']] as const) {
    const rolls=[roll,0,.99];
    eq.loot(g,id,zone.id,()=>rolls.shift()!);
    assert.equal(g.grade['mill-boots'],expected);
  }
  while (g.bossWins[id]<21) eq.loot(g,id,zone.id,()=>0);
  assert.deepEqual(g.pending,[{boss:'giant',win:1},{boss:id,win:21}]);
  assert.equal(eq.trade(g,45,'claim',{boss:id,win:21,id:'giant-staff'}),'');
  assert.equal(g.grade['giant-staff'],'legend');
  assert.deepEqual(forest.clean(W.load(JSON.stringify(shop)).growth),g);
});
