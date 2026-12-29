// Run with Node 22.18+. Replays the six elements, the actual rune timeline,
// and protected field coordinates. The browser companion exercises movement.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import T from '../src/terrain-rules.ts';
import F from '../src/field-rules.ts';
import ChainRules from '../src/chain-rules.ts';
const require = createRequire(import.meta.url);
Object.assign(globalThis, { ChainRules });
require('../src/rune-rules.js');
require('../src/chain-combat.js');
const { RuneRules, ChainCombat } = globalThis as any;
const A = {x:8,z:0,dx:1,dz:0};
const who = (id=1,x=8,z=0) => ({id,x,z,burn:0,hp:1000});
const tile = (x=8,z=0) => ({...A,x,z});
const dry = () => ({brush:true});
const kinds = g => [...g.cells.values()].map(c => [c.x,c.z,c.kind,c.until]);
const check = (id:string, action:()=>unknown) => console.log(id, JSON.stringify(action()));

check('C01', () => {
  const g=T.create(dry), xs=[-1.001,-1,.999,1];
  const actual=xs.map(x=>g.apply(1,tile(x)).x/2);
  assert.deepEqual(actual,[-1,0,0,1]);
  assert.equal(g.cells.size,3);
  return actual;
});
check('C02', () => {
  const refs=[[0,0],[8,330],[-44.5,146],[9,480],[12,501],[-42,169],[5000,90]];
  const before=refs.map(([x,z])=>F.groundY(x,z));
  const g=T.create((x,z)=>({blocked:!F.terrainAllowed(x,z)}));
  for(const [x,z] of refs) assert.equal(g.apply(1,tile(x,z)).land,'');
  F.unlock(true);
  assert.equal(g.apply(1,tile(12,501)).land,''); // still protected with the pass open
  F.unlock(false);
  assert.deepEqual(refs.map(([x,z])=>F.groundY(x,z)),before);
  assert.equal(g.cells.size,0);
  // Either point being forbidden vetoes the entire cell.
  for(const blocked of [8,8.6]) {
    const world=T.create((x)=>({blocked:x===blocked}));
    assert.equal(world.apply(1,tile(8.6)).land,'');
  }
  return {refs,cells:g.cells.size,heights:before};
});
function timeline(runes?: number[]) {
  const combat=ChainCombat.create(), g=T.create(dry), engine=RuneRules.create(combat.emit);
  const foe=who(), foes=[foe], origin={x:0,z:0};
  if(runes) engine.fire(origin,A,runes,1,20,1,{token:null});
  for(let tick=0;tick<210;tick++) {
    g.step(tick,foes);
    if(tick===65) foe.x=12;
    engine.step(1/60,origin,foes,()=>false);
    combat.finish(g,foes);
  }
  return {events:combat.log.filter(e=>e.type==='ground').length, cells:kinds(g)};
}
check('C03',()=>{
  const split=timeline([4,0,4]), attached=timeline([5,0,4]), area=timeline([7,0,4]);
  for(const run of [split,attached,area]) {
    assert.equal(run.events,1);
    assert.equal(run.cells.length,1);
  }
  assert.equal(split.cells[0][1],-2);
  assert.deepEqual(attached.cells[0].slice(0,2),[8,0]);
  return {split,attached,area};
});
check('C04',()=>{
  const missed=timeline([7,5,4]), noRune=timeline();
  for(const run of [missed,noRune]) assert.deepEqual(run,{events:0,cells:[]});
  return {missed,noRune};
});
check('C05 C06 C07 C08',()=>{
  const g=T.create(dry), f=who();
  assert.equal(g.apply(1,A).land,'젖음');
  assert.equal(g.at(8,0)?.until,360);
  g.step(100);
  assert.equal(g.apply(1,A).land,'');
  assert.equal(g.at(8,0)?.until,460);
  assert.ok(g.wet(f.x,f.z));
  f.x=9;
  assert.ok(!g.wet(f.x,f.z));
  g.step(459); assert.equal(g.cells.size,1);
  g.step(460); assert.equal(g.cells.size,0);
  for(const base of [{creek:true},{wet:true}]) {
    const w=T.create(()=>base);
    assert.equal(w.apply(1,A).land,'');
    assert.equal(w.cells.size,0);
  }
  return {until:460,originalFoe:f};
});
check('C09 C10 C11',()=>{
  const g=T.create(dry);
  g.apply(1,A); g.apply(5,A);
  g.step(299);
  assert.deepEqual(kinds(g),[[8,0,'ice',300]]);
  assert.ok(!g.wet(8,0));
  g.step(300);
  assert.equal(g.cells.size,0);
  assert.equal(g.apply(5,A).land,'');
  g.apply(1,A);
  assert.deepEqual(kinds(g),[[8,0,'wet',660]]);
  const cold=T.create(()=>({ice:true,creek:true}));
  for(const e of [0,3]) assert.equal(cold.apply(e,A).land,'');
  assert.equal(cold.cells.size,0);
  return {wetIce:'ice@299, empty@300',iceWet:kinds(g)};
});
check('C12 C13 C14',()=>{
  const g=T.create(()=>({creek:true}));
  assert.equal(g.apply(5,A).land,'결빙');
  assert.deepEqual(kinds(g).map(c=>c[0]),[8,10,6,12,4]);
  assert.equal(g.apply(5,A).land,'');
  const side=T.create(x=>({creek:true,blocked:x===10}));
  assert.deepEqual(side.apply(5,A).cells.map(c=>c.x),[8,6,4]);
  const warning=[];
  for(const tick of [239,240,300]) {g.step(tick);warning.push((g.at(8,0)?.until||0)-tick);}
  assert.deepEqual(warning,[61,60,-300]);assert.equal(g.cells.size,0);
  const still=T.create(()=>({creek:true}));
  still.apply(5,{x:8,z:0});
  assert.equal(still.cells.size,1);
  assert.equal(still.apply(5,A).land,'결빙'); // centre refresh plus new neighbours
  return {blocked:kinds(side),warning,cells:kinds(still)};
});
check('C15 C16 C17',()=>{
  const g=T.create(dry); g.apply(1,A); g.apply(5,A);
  assert.equal(g.apply(0,A).land,'해빙');
  assert.deepEqual(kinds(g),[[8,0,'wet',180]]);
  assert.equal(g.apply(0,A).land,'');
  assert.equal(g.cells.size,0);
  const stream=T.create(x=>({creek:x===8}));
  stream.apply(5,A); assert.equal(stream.apply(0,A).land,'해빙');
  assert.equal(stream.cells.size,0);
  return {dried:g.cells.size,thawedStream:stream.cells.size};
});
check('C18 C19 C20',()=>{
  const g=T.create(dry), a=who(1),b={...who(2),burn:2},foes=[a,b];
  assert.equal(g.apply(0,A).land,'점화');
  assert.equal(g.at(8,0)?.until,180);
  g.step(1,foes);
  assert.equal(a.burn,1);assert.equal(b.burn,2);
  a.x=10; a.burn=0; g.step(20,foes);
  assert.equal(g.apply(0,A).land,'');
  a.x=8; g.step(21,foes);
  assert.equal(a.burn,0);
  g.step(200,foes);assert.equal(g.fireCount,0);
  g.apply(0,A);g.step(201,foes);
  assert.equal(a.burn,1);assert.equal(a.hp,1000);
  return {foes,active:g.fireCount};
});
check('C21 C22 C23',()=>{
  const blocked=[];
  for(const b of [{wet:true},{rain:true},{wild:true},{ice:true},{mud:true},{creek:true}]) {
    const base=Object.freeze({...b,brush:true});
    const g=T.create(()=>base);
    const r=g.apply(0,A);
    assert.equal(r.land,'');assert.ok(r.reason);blocked.push(r.reason);
  }
  for(const e of [1,3]) {
    const g=T.create(dry);g.apply(0,A);
    g.apply(e,A);
    assert.equal(g.at(8,0)?.kind,e===1?'wet':'earth');
    assert.equal(g.fireCount,0);
    assert.equal(g.apply(0,A).land,'');
  }
  return blocked;
});
check('C24 C25 C26 C27 C28',()=>{
  const g=T.create(dry);
  assert.equal(g.apply(2,A).land,'');g.apply(0,A);g.step(20);
  const before=kinds(g), view=g.preview(2,A);
  assert.deepEqual(kinds(g),before);
  const spread=g.apply(2,A);
  assert.deepEqual(spread,view);assert.equal(spread.land,'확산');assert.equal(spread.x,10);
  assert.deepEqual(kinds(g),[[8,0,'fire',180],[10,0,'fire',140],[12,0,'fire',140]]);
  g.step(139); assert.equal(g.cells.size,3);g.step(140);assert.deepEqual(kinds(g),before);
  const wild=T.create(()=>({brush:true,wild:true}));assert.equal(wild.apply(2,A).land,'');
  for(const sign of [1,-1]){
    const w=T.create(dry);w.apply(0,A);
    assert.deepEqual(w.apply(2,{...A,dx:sign,dz:1}).cells.map(c=>c.x),[8+sign*2,8+sign*4]);
  }
  for(const e of [0,1,3,-1]){
    const w=T.create(x=>({brush:true,blocked:e===-1&&x===10}));w.apply(0,A);
    if(e>=0) w.apply(e,tile(10));
    const r=w.apply(2,A);
    assert.equal(r.land,'');assert.equal(r.blocked?.x,10);assert.equal(w.at(12,0),undefined);
  }
  return spread;
});
check('C29 C30',()=>{
  const g=T.create(()=>({mud:true,wet:true}));
  assert.equal(g.apply(3,A).land,'다짐');
  g.step(359);assert.equal(g.at(8,0)?.kind,'earth');assert.ok(!g.wet(8,0));
  g.step(360);assert.equal(g.cells.size,0);assert.ok(g.wet(8,0));
  g.apply(3,A);assert.equal(g.apply(1,A).land,'젖음');
  assert.equal(g.at(8,0)?.until,720);
  return kinds(g);
});
check('C31 C32 C33',()=>{
  const g=T.create(dry), foes=[who(5,8,-2),who(4,6),who(3,8,2),who(2,10),who()];
  for(const f of foes)g.apply(1,f);
  assert.equal(g.apply(4,A).land,'');assert.equal(g.cells.size,5);
  const view=g.preview(4,A,foes);
  assert.equal(g.cells.size,5);assert.equal(g.conductCount,0);
  const r=g.apply(4,A,foes);
  assert.deepEqual(view,r);assert.equal(r.land,'전도');
  assert.deepEqual(r.cells.map(c=>[c.x,c.z]),[[8,0],[10,0],[8,2],[6,0]]);
  assert.deepEqual(r.targets.map(f=>f.id),[1,2,3]);
  assert.deepEqual(kinds(g),[[8,-2,'wet',360]]);
  for(const e of [3,5,-1]){
    const w=T.create(dry);w.apply(1,A);w.apply(1,tile(12));
    if(e>=0){ w.apply(1,tile(10));w.apply(e,tile(10)); }
    assert.equal(w.apply(4,A,[who(3,12)]).land,'');
    assert.equal(w.at(12,0)?.kind,'wet');
  }
  return r;
});
check('C34 C35 C36',()=>{
  const g=T.create(dry);
  const foes=[{...who(2),boss:true},{...who(3),immune:true},{...who(4),dead:true},{...who(5),hold:true},
    {...who(6),root:2},who(9,8.6),who(7,8.25),who(1,7.75)];
  g.apply(1,A);assert.equal(g.apply(4,A,[foes[4]]).land,'');
  assert.equal(g.cells.size,1);
  const r=g.apply(4,A,foes);
  assert.deepEqual(r.targets.map(f=>f.id),[1,7,9]);
  const speed=[];
  for(const t of [0,35,36]) {g.step(t,foes);speed.push(g.slow(foes[7]));}
  assert.deepEqual(speed,[.5,.5,1]);assert.equal(g.conductCount,0);
  assert.ok(foes.every(f=>f.hp===1000));
  return {speed,targets:r.targets};
});
check('C37',()=>{
  const source:any={brush:true},g=T.create(()=>source);
  for(const weather of ['rain','ice','wild']) {
    g.apply(0,A);assert.equal(g.fireCount,1);
    source[weather]=true;assert.equal(g.step(g.tick+1),undefined);
    assert.equal(g.cells.size,0);assert.equal(g.fireCount,0);delete source[weather];
  }
  return {active:g.cells.size};
});
check('C38 C39 C40',()=>{
  const g=T.create(dry);
  for(let i=0;i<46;i++)g.apply(1,tile(i*2,6));
  g.apply(0,A);assert.equal(g.cells.size,47);
  const r=g.apply(2,A);
  assert.equal(r.land,'확산');assert.equal(r.x,10);
  assert.equal(r.cells.length,1);assert.equal(g.cells.size,48);
  assert.equal(g.apply(1,tile(18)).land,'');
  g.step(1);g.apply(1,tile(0,6));assert.equal(g.at(0,6)?.until,361);
  g.apply(3,tile(6,6));assert.equal(g.at(6,6)?.kind,'earth');
  const f=who(1,0,6);
  g.apply(4,f,[f]);
  assert.equal(g.conductCount,1);
  for(let i=0;i<100;i++) {
    g.clear();
    assert.deepEqual([g.cells.size,g.conductCount,g.fireCount,g.slow(f)],[0,0,0,1]);
    g.apply(0,A);
    g.apply(1,f);g.apply(4,f,[f]);g.preview(1,tile(14));
  }
  g.clear();
  return {atLimit:r,afterReset:[g.cells.size,g.fireCount,g.conductCount]};
});
