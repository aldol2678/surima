// Actual FieldRules, InvasionRules, and WASM terrain. Isolated arena, scripted positions/impacts;
// no browser input or natural-play claim. Run with node docs/forest-boss.test.mts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Core from '../wasm-core.js';
import I from '../invasion-rules.js';
import W from '../workshop-rules.js';
import D from '../src/dig-rules.ts';
(globalThis as any).document={querySelector:(s:string)=>s.includes('surima-region')?{}:null};
const {default:F}=await import('../src/field-rules.ts');
const A=F.FOREST_BOSS,DT=1/60;
const wasm=new WebAssembly.Module(fs.readFileSync(new URL('../house.wasm',import.meta.url)));
function scene(open=true,ready=true) {
 const run:any=I.createRun(7,{range:true}),field:any=F.createField(),
   core=(Core as any).makeFacade(new WebAssembly.Instance(wasm,{}).exports);
 const low=(x:number,z:number)=>F.landBase(x,z)+core.digHeight(x,z);
 const me:any={x:A.x+8,z:A.z,y:low(A.x+8,A.z),gait:'still'};
 const events:any[]=[],die:any[]=[];
 const world={goal:()=>null,strike(){},integrity:()=>1,crush:()=>[],mind:field.mind,move:field.move,knocked:field.knocked};
 field.io={forestOpen:()=>open,forestBossReady:()=>ready,low,drop:W.drop};
 field.fill(run); // isolate boss / bat, keeping field's actual pack and encounter APIs
 function keep(pred:(f:any)=>boolean){for(const p of field.packs){for(const f of p.foes)if(!pred(f)){f.dead=true;field.sense.remove(f);}p.foes=p.foes.filter(pred);}run.foes=run.foes.filter(pred);}
 function go(sec:number,each?:()=>void){for(let t=0;t<sec-1e-9;t+=DT){each?.();me.y=low(me.x,me.z);field.step(DT,run,me);run.step(DT,world);for(const e of run.events.splice(0))if(e.type==='die'){die.push(e);field.killed(e.foe,e.cause);}events.push(...field.events.splice(0));}}
 function start(){
  // The first open-forest step fills empty packs. Isolate the arena after that step
  // so a roaming pack cannot restart the calm timer during the retreat test.
  go(DT);keep(()=>false);
  assert.equal(run.foes.length,0);
  assert.equal(field.canForestBoss(),true);assert.equal(field.forestChallenge(),true);return field.ancient;
 }
 function attack(f:any,damage=32){run.wound(f,damage*field.forestPower(f),'spell',0,0,0);go(DT);}
 function move(x:number,z:number){me.x=x;me.z=z;me.y=low(x,z);}
 return {run,field,core,low,me,events,die,go,move,start,attack,keep,setOpen(v:boolean){open=v;},setReady(v:boolean){ready=v;}};
}
test('forest gate, quest prerequisites, and distinct arena collision',()=>{
 const g=scene(false,false);
 assert.equal(F.world.forestOpen,false);assert.equal(g.field.canForestBoss(),false);
 for(let z=221;z<=292;z+=.5)assert.equal(g.field.aside(-95,z)?.x,-69.7);
 g.setOpen(true);g.go(DT);assert.equal(F.world.forestOpen,true);assert.equal(g.field.canForestBoss(),false);
 g.setReady(true);const f=g.start();assert.equal(f.hp,A.hp);assert.ok(g.field.aside(f.x,f.z));
 for(const q of F.forestRoots(f.x,f.z))for(const sign of [-1,1])assert.ok(g.field.aside(q.x+sign*.48*Math.cos(q.a),q.z-sign*.48*Math.sin(q.a)));
});
test('ordinary spell damage, one telegraphed pulse, dodge and win without roots',()=>{
 const g=scene(),f=g.start();const hp=f.hp;g.attack(f);assert.ok(Math.abs(f.hp-(hp-32*A.guardFactor))<1e-7);
 g.go(A.guard);assert.equal(f.rootPhase,'windup');const health=g.field.hp;g.go(A.windup+.1);
 assert.equal(g.field.hp,health-A.damage);assert.equal(f.pulse,1);assert.equal(f.exposedBy,'pulse');
 const exposedHp=f.hp;g.attack(f);assert.equal(f.hp,exposedHp-32);
 let elapsed=0;while(!f.dead&&elapsed<100){if(f.rootPhase==='windup')g.move(A.x+8,A.z+(f.az>A.z? -8:8));else if(f.rootPhase==='exposed')g.attack(f);g.go(.3);elapsed+=.3;}
 assert.ok(f.dead);assert.equal(g.die.filter(e=>e.foe.kind===A.key).length,1);assert.equal(g.events.filter(e=>e.type==='forestVictory').length,1);
 assert.equal(g.events.filter(e=>e.type==='forestRoot').length,0);assert.equal(g.field.drops.length,0);
 console.log('ordinary win actual wound calls, simulated',elapsed.toFixed(1),'sec after first pulse');
});
test('actual WASM dug earth support exposes boss, recovered roots require fresh cuts',()=>{
 const g=scene(),f=g.start(), roots=F.forestRoots(f.x,f.z);
 const cast={c:1,plan:(W as any).compile((W as any).recipe('fire','bolt')),body:32};
 for(const q of roots.slice(0,2)){
   for(let i=0;i<5;i++){const at={x:q.x,z:q.z,y:g.low(q.x,q.z)+.05};
    for(const d of D.scars(cast,at,2.7,1,{x:0,z:1},g.low(q.x,q.z),g.core.digHeight(q.x,q.z)))g.core.dig(d,D.keeps({closed:(x,z)=>F.edge(x,z)>-1.2||F.streamD(x,z)<F.STREAM_HALF+1.2||F.grassIn(x,z)>-.8,solids:F.solids},d,[]));}
   assert.ok(F.landBase(q.x,q.z)-g.low(q.x,q.z)>=A.dip,'WASM terrain depth at root');
 }
 g.go(.1);assert.equal(f.rootPhase,'exposed');assert.equal(f.exposedBy,'roots');assert.equal(f.pulse,0);assert.equal(f.roots.filter(v=>v===0).length,2);
 assert.equal(g.field.aside(roots[0].x,roots[0].z),null);
 g.go(A.exposed+A.rest+.2);assert.equal(f.rootPhase,'guard');g.go(.1);assert.equal(f.rootPhase,'guard');assert.equal(f.roots.filter(v=>v===0).length,0);
 // Fresh spell contacts break support, one cast once per root (including repeat collision).
 const at={...roots[0],y:g.low(roots[0].x,roots[0].z)+.05};const c={...cast,body:60};
 g.field.forestImpact(c,at,1,1);const left=f.roots[0];g.field.forestImpact(c,at,1,1);assert.equal(f.roots[0],left);
 g.field.forestImpact({...c},at,1,1);assert.equal(f.roots[0],0);
 const other={...roots[1],y:g.low(roots[1].x,roots[1].z)+.05};
 g.field.forestImpact({...c},other,1,1);g.field.forestImpact({...c},other,1,1);
 assert.equal(f.exposedBy,'roots');assert.equal(f.pulse,0);
 while(!f.dead&&f.rootPhase==='exposed')g.attack(f,36);
 assert.ok(f.dead);assert.equal(g.die.length,1);assert.equal(g.field.drops.length,0);
 console.log('terrain win, root depth',roots.slice(0,2).map(q=>-g.core.digHeight(q.x,q.z)));
});
test('retreat, down, re-challenge and reconnect create a fresh boss with no reward',()=>{
 const g=scene(),f=g.start();g.attack(f);g.move(A.x+25,A.z);g.go(.1);assert.equal(g.field.ancient,null);assert.equal(g.die.length,0);
 g.move(A.x+8,A.z);g.go(3);const second=g.start();assert.notEqual(f,second);assert.equal(second.hp,A.hp);
 g.field.hurt(1000,'test');g.go(.1);assert.equal(g.field.ancient,null);assert.equal(g.die.length,0);
 const reconnected=scene();assert.equal(reconnected.start().hp,A.hp);assert.equal(reconnected.die.length,0);
});
test('027 spawns and drops real seed projectile then wind clears seed patch',()=>{
 const g=scene();const bat=g.run.foes.find(f=>f.kind==='isle-027');assert.ok(bat);g.keep(f=>f===bat);
 g.move(bat.x+5,bat.z);g.field.sense.hit(bat,g.me);
 let seed:any;for(let t=0;t<20;t+=DT){g.go(DT);seed=g.field.shots.find(s=>s.seed);if(seed)break;}
 assert.ok(seed);assert.ok(seed.y-g.low(seed.x,seed.z)>5);
 g.go(.7);const patch=g.field.trails.find(t=>t.type==='seed');assert.ok(patch);
 g.field.sweep('wind',patch.x,patch.z,3);assert.equal(g.field.trails.filter(t=>t.type==='seed').length,0);
});
