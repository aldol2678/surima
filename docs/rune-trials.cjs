// Usage: node docs/rune-trials.cjs PATH_TO_PACKET OUTPUT_DIR
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
global.FieldRules=require('../src/field-rules.ts').default;
require('../src/rune-rules.js');
require('../src/rune-trials.js');
const T=RuneTrials, folder=path.resolve(process.argv[2],'qa'), out=path.resolve(process.argv[3]);
const write=(name,rows)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(rows,null,2)+'\n');
function play(c) {
  const s=T.create(c);
  for (let n=0;n<s.limit;n++) {assert(!s.done);s.step();}
  assert(s.done);assert(s.result);
  s.step();assert.equal(s.tick,s.limit);
  assert.equal(s.world.shots.length+s.world.areas.length+s.world.marks.length+s.fx.length,0);
  return s;
}
const rows=require(path.join(folder,'cases.json')).map(({win,id,...input})=>{
  const s=play(input);
  assert.deepEqual(s.result,play(input).result);
  assert.equal(s.result.win,win,id);
  return {id,...s.result};
});
write('actual',rows);
const config=env=>({scene:'free',env,a:[0,4,0,4],b:[1,4,0,3]});
const matrix=fs.readFileSync(path.join(folder,'free-matrix.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(line=>{
  const [id,profile,n,v,layout]=line.split(','), count=+n, speed=+v;
  const input=config({profile,count,speed,layout}), s=play(input);
  assert.equal(s.foes.length,count);assert.equal(new Set(s.foes.map(f=>f.id)).size,count);
  assert.equal(s.limit,420);assert.equal(s.result.win,null);
  assert.deepEqual(s.result,play(input).result);
  assert(s.foes.every(f=>Number.isFinite(f.x+f.z)));
  return {id,...input.env,hits:s.hit.size,damage:s.damage,repeat:true};
});
assert.equal(matrix.length,144);write('matrix-free',matrix);
const boundaries=require(path.join(folder,'free.json')).map(({id,set})=>{
  const input={scene:'free',a:[0,7,0,0],env:set};
  if (+id.slice(1)>=5) {
    const prev=T.settings(config(T.defaults)), copy=structuredClone(prev);
    const issue=T.validate({...prev.env,...set});
    assert(issue);assert.throws(()=>T.create({...prev,env:set}),RangeError);assert.deepEqual(prev,copy);
    return {id,issue};
  }
  const s=play(input);
  assert.equal(s.result.win,null);
  if (id==='E1') assert.deepEqual([s.foes[0].x,s.foes[0].z],[9,0]);
  if (id==='E2') {
    assert.equal(new Set(s.foes.map(f=>f.id)).size,32);
    assert.equal(T.forecast(input).foes.length,32);assert.deepEqual(play(input).result,s.result);
  }
  if (id==='E3') {
    const q=T.create(input);
    for(let i=0;i<60;i++) q.step();
    assert.equal(q.damage,0);
    for(const f of q.foes) assert(Math.abs(Math.hypot(f.x,f.z)-1.9)<1e-8);
    return {id,distance:3.5-Math.hypot(q.foes[0].x,q.foes[0].z)};
  }
  if (id==='E4') for (const h of [3,4]) {
    const t=play({...input,a:[0,7,0,h]});
    assert(t.damage>0);assert.equal(t.foes[0].rad,1.7);assert(t.foes[0].x<9);
    assert.equal(t.push+t.slow,0);
  }
  return {id,count:s.foes.length,x:s.foes[0].x,rad:s.foes[0].rad,slow:s.slow,push:s.push};
});
write('boundaries',boundaries);
console.log('Runner',rows.length,'Free',matrix.length,'Boundaries',boundaries.length);
