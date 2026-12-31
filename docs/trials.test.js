// These CI checks exercise the shipping runner without the external review packet.
const test=require('node:test'),assert=require('node:assert/strict');
global.FieldRules=require('../src/field-rules.ts').default;
require('../src/rune-rules.js');
require('../src/rune-trials.js');
const T=RuneTrials,finish=s=>{while(!s.done)s.step();return s.result;};
test('rear sector stays fixed across aim changes and editing cannot alter an active cast',()=>{
  const input={scene:'surround',a:[0,3,0,4],aim:[9,0]};
  const first=T.create(input);
  input.aim=[0,3];
  const second=T.create(input);
  input.a[1]=2;
  assert.deepEqual(finish(first).hit,[0,1,2,6,7]);
  assert.deepEqual(finish(second).hit,[0,1,2,3,4]);
  assert.equal(first.result.win,false);
  assert.equal(second.result.win,true);
});
test('damage on the crossing tick counts before the defense line, a leak is final',()=>{
  const s=T.create({scene:'chase',a:[0,7,0,3],aim:[2,0]});
  s.foes[0].x=2.04;
  s.step();
  assert(s.foes[0].dead && !s.foes[0].leaked);
  const miss=T.create({scene:'chase',a:[0,0,2,0]});
  miss.foes[0].x=2.04;
  assert(finish(miss).leaked.includes(0));
  assert.equal(miss.foes[0].damage,0);
});
test('B starts on gap+1 and cancellation removes pending casts and marks',()=>{
  const s=T.create({scene:'chain',a:[0,7,0,0],b:[5,7,0,4],gap:60});
  for(let i=0;i<60;i++)s.step();
  assert.equal(s.world.marks.length,1);
  assert.deepEqual(s.points.map(p=>p.ref),['A']);
  s.stop();s.step();
  assert.equal(s.world.marks.length+s.world.areas.length+s.world.shots.length+s.fx.length,0);
  assert.equal(s.result,null);assert.equal(s.tick,60);
  const x=T.create(s.c);
  assert.equal(finish(x).reactionTargets.length,4);
  assert.equal(x.points[1].tick,61);assert.equal(x.tick,300);
});
test('reaction outside all targets is observed but cannot score',()=>{
  const s=T.create({scene:'chain',a:[0,7,0,0],b:[5,7,0,4],aim:[15,0]});
  const r=finish(s);
  assert.deepEqual(r.reactions,['열충격']);
  assert.deepEqual(r.reactionNames,[]);assert.deepEqual(r.reactionTargets,[]);
  assert.equal(r.win,false);assert.equal(r.firstTick,null);
});
test('stationary does not mean immune, invalid quantities are rejected before spawning',()=>{
  const run=profile=>finish(T.create({scene:'free',a:[0,7,0,3],env:{profile,count:1,speed:0}}));
  assert(run('fox').push>0);assert.equal(run('giant').push,0);
  assert.equal(run('fox').win,null);
  for(const count of [NaN,0,1.5,33])assert.throws(()=>T.create({scene:'free',a:[0,7,0,0],env:{count}}),RangeError);
});
