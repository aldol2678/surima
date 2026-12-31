import assert from 'node:assert/strict';
import fs from 'node:fs';
import FieldRules from '../../src/field-rules.ts';
import InvasionRules from '../../invasion-rules.js';
import EnemySense from '../../src/enemy-sense.ts';
import TerrainRules from '../../src/terrain-rules.ts';
import Bestiary from '../../src/bestiary.ts';
import { rules, changes } from './runtime.mjs';
import { active, build, game, xyz } from './game.mjs';
import { tape, play, aggregate } from './experiment.mjs';
import { dist, point, pos, roster } from './arena.mjs';
import { squad } from './tactics.mjs';

const native={FieldRules,InvasionRules,EnemySense,TerrainRules,Bestiary};
const read=file=>fs.readFileSync(new URL('evidence/'+file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file));
const lines=file=>read(file).trim().split('\n').map(JSON.parse);
const results={build};
function check(id,fn) {
  try {
    const detail=fn();results[id]={pass:true,detail};console.log(id,'PASS');
  } catch(e) {
    results[id]={pass:false,error:e.message};console.error(id,e);process.exitCode=1;
  }
}
function until(g,test,limit=600,input=()=>({})) {
  for(let i=0;i<limit && !g.end;i++) {
    g.step(input(i));if(test(g.foes[0])) return g.tick;
  }
  throw Error('조건 미충족 '+g.tick+' '+g.foes[0].act+' '+test);
}
const solo=(id,options={})=>game(rules,{ids:[id],...options});
const steps=(g,n,input={})=>{for(let i=0;i<n;i++) g.step(input);};
const wound=f=>f.act==='windup';

function observed(skill,x,z) {
  const g=solo(roster.find(id=>Bestiary.byKind['isle-'+id].skill===skill));
  const k=g.kind(g.foes[0]);
  const state={id:1,self:point(x,z),home:point(x,z),skill,hpRatio:1,radius:k.radius,
    leash:k.leash,mates:[],seen:true,age:2,tick:120,sample:2,spot:point(-1,81)};
  return patch=>g.team.decide({...state,...patch});
}
const next={age:2.2,tick:132,sample:2.2,spot:point(0,81)};


check('C01',()=>{
  const hashes=[];
  for(let index=0;index<3;index++) for(let style=0;style<3;style++) {
    const opts={index,seed:11,smart:false},inputs=tape(11,index,style);
    const before=play(native,opts,inputs), after=play(rules,opts,inputs);
    assert.equal(before.hash,after.hash);
    assert.equal(before.tick,after.tick);
    hashes.push({index,style,before:before.hash,after:after.hash,ticks:after.tick});
  }
  return {hashes,changes};
});
check('C02',()=>{
  const reference=json('reference.json');
  assert.equal(rules.FieldRules.ATTACKERS,reference.attackers);
  assert.equal(rules.FieldRules.FIRST_GAP,reference.firstGap);
  assert.equal(rules.TerrainRules.limit,reference.terrainLimit);
  const g=game(rules);
  assert.deepEqual(g.foes.map(f=>g.kind(f).id),roster);
  for(const ref of reference.roster) {
    const k=rules.FieldRules.KINDS[ref.key];
    assert.deepEqual(k,Bestiary.byKind[ref.key]);
    for(const [key,value] of Object.entries(ref)) assert.equal(k[key],value);
    assert.deepEqual(g.field.sense.rules.kinds[ref.key],Bestiary.eyes[ref.key]);
  }
  return reference;
});
check('C03',()=>{
  const g=game(rules),f=g.foes[0];
  const flank=until(g,()=>f.plan?.reason.includes('측면'));
  const target=g.team.claims.get(f.id).point;
  assert.ok(Math.abs(target.x-g.me.x)>2);
  g.run.wound(f,55,'test',0,0,0);
  const retreat=until(g,()=>f.plan?.reason.includes('이탈'));
  const back=until(g,()=>f.plan && !f.plan.reason.includes('이탈'));
  assert.ok(back-retreat<=48);
  const far=dist(g.me,f);steps(g,18);
  assert.ok(dist(g.me,f)<far);
  const attack=f.act==='windup'?g.tick:until(g,wound,240);
  for(let i=0;i<250;i++) {g.step();assert.ok(!f.plan?.reason.includes('이탈'));}
  // Reproduce closing along the player's track without exposing the tape.
  const team=squad(g.map);
  const sample={tick:6,id:1,self:point(-7,81),skill:'weave',age:.6,seen:true,
    sample:.1,spot:point(-1,81),mates:[],home:point(-7,81),radius:g.kind(f).radius,
    hpRatio:1,leash:g.kind(f).leash};
  assert.ok(team.decide(sample).attack);
  const parallel={...sample,tick:18,sample:.3,spot:point(0,81),age:.8};
  const side=team.decide(parallel);
  assert.ok(!side.attack && Math.abs(side.target.z-81)>2);
  const stale=team.decide({...parallel,tick:54,sample:.9,age:1.4});
  assert.ok(stale.attack && !stale.go);
  const close={...parallel,tick:60,sample:1,self:point(-3,81),age:1.5};
  assert.ok(!team.decide(close).attack);
  assert.ok(team.decide({...close,age:1.8,tick:78,sample:1.3}).attack);
  const locked=[false,true].map(smart=>{
    const trial=solo('001',{smart}),foe=trial.foes[0];
    const warn=until(trial,wound);
    const aim=[foe.face,foe.ax,foe.az];
    const dash=until(trial,()=>{
      assert.deepEqual([foe.face,foe.ax,foe.az],aim);
      return foe.act==='dash';
    },90,()=>({x:1}));
    assert.equal(dash-warn,Math.round(60*Bestiary.byKind[foe.kind].windup));
    steps(trial,100,{x:1});
    assert.equal(trial.field.stats.hits,0);
    return {smart,warn,dash,aim,hits:trial.field.stats.hits};
  });
  return {flank,target,retreat,back,attack,side:side.target,locked};
});
check('C04',()=>{
  const g=solo('029',{spawns:[[0,75]]}),f=g.foes[0];
  g.map.ground.apply(0,g.me);
  const warn=until(g,wound);
  const locked=point(f.ax,f.az);
  assert.equal(g.map.surface(g.me),'fire');
  assert.notEqual(g.map.surface(locked),'fire');
  const land=until(g,()=>{
    assert.deepEqual([f.ax,f.az],[locked.x,locked.z]);
    assert.ok(!g.map.blocked(f.x,f.z,g.kind(f).radius-.001));return f.act==='rest';
  },160,()=>({x:1}));
  assert.equal(g.field.stats.hits,0);
  assert.ok(dist(f,locked)<.15 && dist(f,g.me)>2);
  const wall=solo('029',{index:2,spawns:[[0,73]]});
  until(wall,wound);wall.step({gate:2});
  until(wall,o=>{assert.ok(o.z<75);return o.act==='rest';});
  const choose=observed('hop',0,76);
  choose({});
  const lateral=choose(next);
  assert.ok(lateral.attack && lateral.aim.x>0 && lateral.aim.x<1);
  assert.ok(lateral.aim.z<80 && dist(lateral.aim,next.spot)<1.55);
  return {warn,locked,land,at:xyz(f),hero:xyz(g.me),closedGate:xyz(wall.foes[0]),
    lateral:lateral.aim};
});
check('C05',()=>{
  const setup=()=>solo('057',{index:1,spawns:[[-2,73]]});
  const g=setup(),f=g.foes[0];
  assert.ok(!f.covered);
  const at=until(g,()=>f.covered);
  assert.ok(g.map.rubble(f.x,f.z));
  const power=Bestiary.power(f,g.me.x,g.me.z);
  assert.ok(power>0 && power<1);
  g.field.struck(f,'water');
  assert.ok(f.exposed>0 && !f.covered);
  const exposed=Bestiary.power(f,g.me.x,g.me.z);
  for(let i=0;i<110;i++) {g.step();assert.ok(!f.covered);}
  const b=setup();
  until(b,o=>o.covered);
  b.step({clear:point(-2,76)});steps(b,8);
  assert.ok(!b.foes[0].covered && !b.map.rubble(b.foes[0].x,b.foes[0].z));
  // Crossing the gate in time is required even if the plan goes idle
  // (an idle agent by itself would not trip the movement stall counter).
  const passage=[16,28].map(seed=>{
    const inputs=tape(seed,2,0);
    const gate=game(rules,{index:2,seed,smart:true});
    const shrimp=gate.foes.find(o=>gate.kind(o).id==='057');
    const tick=until(gate,()=>shrimp.z>=76,300,i=>inputs[i]);
    assert.ok(Math.abs(shrimp.x)+gate.kind(shrimp).radius<2);
    return {seed,tick,at:xyz(shrimp)};
  });
  const occupied=[37,47].map(seed=>{
    const gate=game(rules,{index:2,seed,smart:true});
    const shrimp=gate.foes.find(o=>gate.kind(o).id==='057');
    const inputs=tape(seed,2,1);
    const bypass=until(gate,()=>shrimp.plan?.reason.includes('모서리 양보'),380,i=>inputs[i]);
    const cross=until(gate,()=>shrimp.z>=76,150,()=>inputs[gate.tick]);
    assert.ok(cross<470);
    return {seed,bypass,cross};
  });
  const hold=observed('cover',2.25,81);
  hold({});
  const guard=hold(next);
  assert.ok(!guard.attack && !guard.go);
  assert.ok(hold({...next,age:2.7,tick:162,sample:2.7}).attack);
  return {at,power,exposed,afterRemoval:b.foes[0].plan?.reason,passage,occupied,guard:guard.reason};
});
check('C06',()=>{
  const off=solo('031');off.me.eye.has=()=>false;
  steps(off,300);assert.equal(off.foes[0].n,0);
  const wall=solo('031',{index:2});wall.step({gate:2});steps(wall,240);
  assert.equal(wall.foes[0].n,0);
  const g=solo('031');
  steps(g,112);g.step({cast:{...point(0,72),spell:'fire'}});
  const warn=until(g,wound);
  assert.ok(g.casting && g.foes[0].plan.reason.includes('견제'));
  g.step({cancel:true,x:1});
  assert.equal(g.casting,null);
  const shoot=until(g,()=>g.events.some(e=>e.type==='shoot'),160,()=>({x:1}));
  steps(g,65);
  assert.equal(g.field.stats.hits,0);
  return {offScreen:off.foes[0].n,blocked:wall.foes[0].n,warn,shoot,hero:xyz(g.me),hits:0};
});
check('C07',()=>{
  const g=solo('058'),f=g.foes[0],start=pos(f);
  const warn=until(g,wound), angle=f.face, shots=[];
  for(let i=0;i<225;i++) {
    g.step({x:i<83?1:0});
    assert.deepEqual(pos(f),start);
    if(g.events.some(e=>e.type==='shoot')) {
      const s=g.field.shots.at(-1);
      const offset=Math.atan2(s.vx,s.vz)-angle;
      assert.ok(Math.abs(offset-[-.4,0,.4][shots.length])<1e-6);
      shots.push([g.tick,offset]);
    }
  }
  assert.equal(shots.length,3);assert.equal(g.field.stats.hits,0);
  const quit=solo('058',{spawns:[[-8,78]]});
  until(quit,wound);quit.me.x=12;quit.step();
  assert.equal(quit.foes[0].act,'back');assert.equal(quit.field.shots.length,0);
  const select=observed('jet',0,72);
  assert.ok(!select({}).attack);
  assert.ok(!select({tick:126,age:2.1}).attack);
  const moving=select(next);
  assert.ok(moving.attack && !moving.go);
  assert.ok(Math.abs(Math.atan2(moving.aim.x,moving.aim.z-72)-.4)<1e-6);
  assert.ok(!select({...next,seen:false,tick:138,sample:null}).attack);
  assert.ok(!select({...next,tick:144,sample:2.4}).attack);
  assert.ok(select({...next,tick:156,sample:2.6}).attack);
  return {start,warn,angle,shots,exit:xyz(g.me),leash:quit.foes[0].act,edge:moving.aim};
});
check('C08',()=>{
  function hidden(id,x) {
    const decisions=[];
    const g=solo(id,{index:2,trace:e=>{if(e.type==='decision' && e.tick>100) decisions.push(e);}});
    steps(g,100);g.me.x=x;g.step({gate:2});steps(g,108);
    assert.ok(decisions.length>10 && decisions.every(e=>!e.observation.seen && !e.attack));
    return decisions;
  }
  return roster.map(id=>{
    const a=hidden(id,-5),b=hidden(id,5);
    assert.deepEqual(a,b);
    return {id,hiddenX:[-5,5],identical:a.length,first:a[0],last:a.at(-1)};
  });
});
check('C09',()=>{
  const g=game(rules),first=[],signals=[],reservations=[];
  let peak=0;
  for(let i=0;i<480;i++) {
    g.step();peak=Math.max(peak,g.foes.filter(active).length);
    for(const e of g.events) if(e.type==='windup' && e.first) first.push([e.id,g.foes[e.id-1].rhythm.next]);
    signals.push(g.team.signals.size);
    const r=[...g.team.claims.values()];
    for(let j=0;j<r.length;j++) for(const v of r.slice(j+1)) assert.ok(dist(r[j].point,v.point)>=1.6);
    reservations.push(r.length);
  }
  for(let j=1;j<first.length;j++) assert.ok(first[j][1]-first[j-1][1]>=.7-1e-8);
  assert.ok(first.length>=3 && peak===2 && Math.max(...signals)>0 && Math.max(...reservations)>1);
  const isolated=solo('029',{index:2});steps(isolated,96);
  assert.ok(isolated.team.signals.size>0);
  isolated.step({gate:2});steps(isolated,35);
  assert.equal(isolated.team.signals.size+isolated.team.claims.size,0);
  assert.ok(g.team.cancelled>0);
  return {peak,first,signals:Math.max(...signals),reservations:Math.max(...reservations),
    cancelled:g.team.cancelled,afterLoss:isolated.team.signals.size};
});
check('C10',()=>{
  const a=game(rules);steps(a,82);
  assert.equal(a.map.surface(point(0,76)),'fire');
  assert.equal(a.map.surface(point(4,78)),'ice');
  steps(a,181);assert.equal(a.map.surface(point(0,76)),undefined);
  steps(a,120);assert.equal(a.map.surface(point(4,78)),undefined);
  const skid=solo('058');skid.map.ground.apply(1,skid.me);skid.map.ground.apply(5,skid.me);
  steps(skid,7,{x:1});const start=skid.me.x;skid.step();assert.ok(skid.me.x>start);
  const g=solo('029',{index:2});steps(g,96);g.step({gate:1});assert.equal(g.map.walls.length,5);
  g.step({gate:2});steps(g,92);assert.equal(g.map.walls.length,7);
  assert.ok(!g.foes[0].plan?.attack);
  g.step({gate:0});const recovered=until(g,wound,210);
  const search=solo('029',{index:2});steps(search,100);
  search.step({gate:2});
  const state=()=>search.field.sense.of(search.foes[0]).state;
  const miss=until(search,()=>state()==='search');
  const home=until(search,()=>state()==='back',850);
  return {fireUntil:262,iceUntil:382,skidDistance:skid.me.x-start,recovered,miss,home};
});
check('C12',()=>{
  const hashes=[];
  for(const smart of [false,true]) for(let index=0;index<3;index++) {
    const inputs=tape(12,index,2);
    const values=[30,60,120,60].map(hz=>play(rules,{index,smart,seed:12},inputs,hz).hash);
    assert.equal(new Set(values).size,1);
    hashes.push({index,smart,values});
  }
  const replay=json('replay.json');
  assert.equal(replay.build,build);assert.equal(replay.matches,360);
  assert.deepEqual(replay.failed,[]);
  return {hz:[30,60,120,60],hashes,matrix:replay.matches};
});
check('C13',()=>{
  const rows=lines('matrix.jsonl'),duels=lines('duels.jsonl');
  assert.equal(rows.length,360);assert.equal(duels.length,30);
  assert.equal(new Set(rows.map(r=>[r.index,r.style,r.smart,r.seed].join())).size,360);
  for(const r of rows) {
    assert.ok(r.seed>=11 && r.seed<=30 && r.tick<=3600 && r.peak<=2 && !r.violations);
    assert.ok(r.build===build && r.positions.length && r.end && !(r.end==='timeout' && r.stuck));
    assert.deepEqual(Object.keys(r.per).sort(),[...roster].sort());
  }
  const summary=aggregate(rows);
  assert.deepEqual(json('summary.json'),summary);
  const base=summary['시야 끊기 기존'],candidate=summary['시야 끊기 개선'];
  assert.equal(base.n,60);assert.equal(candidate.n,60);
  assert.ok(base.moved && candidate.moved);
  assert.ok(candidate.evaded*base.moved>=base.evaded*candidate.moved);
  const side=[summary['횡이동 기존'],summary['횡이동 개선']];
  assert.ok(side.every(row=>row.n===60 && row.moved));
  assert.ok(side[1].evaded*side[0].moved>=side[0].evaded*side[1].moved);
  assert.equal(summary['전체 개선'].stalls,0);
  return {runs:rows.length,duels:duels.length,stalls:summary['전체 개선'].stalls,
    sight:[base,candidate].map(({evaded,moved})=>({evaded,moved})),
    strafe:side.map(({evaded,moved})=>({evaded,moved}))};
});
check('C14',()=>{
  const load=json('load.json');
  for(const n of [1,5,10]) {
    const r=load[n];assert.ok(r.samples && r.runs===11 && r.hashes.length===1);
    assert.deepEqual(r.starts,['0,'+n+','+n+',0,0,0,0,0']);
  }
  return load;
});
fs.writeFileSync(new URL('evidence/tests.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
