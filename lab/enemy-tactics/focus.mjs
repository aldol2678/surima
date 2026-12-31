// Optional historical comparison. Pass lab/enemy-tactics from the first #97
// worktree. The normal acceptance suite only needs the current checkout.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { rules } from './runtime.mjs';
import { play, tape, measure, styles } from './experiment.mjs';
import { build, xyz } from './game.mjs';
import { dist, roster } from './arena.mjs';

const prior='995228067913eeddb6d4d4fa8f6710c29f53bbc9';
if(!process.argv[2]) throw Error('이전 '+prior+'의 lab/enemy-tactics 경로 필요');
const before=pathToFileURL(resolve(process.argv[2])+'/');
const read=(name,root=import.meta.url)=>fs.readFileSync(new URL(name,root),'utf8');
const matrix=root=>read('evidence/matrix.jsonl',root).trim().split('\n').map(JSON.parse);
const previous=matrix(before), current=matrix();
for(const file of ['experiment.mjs','runtime.mjs','arena.mjs']) assert.equal(read(file),read(file,before),file);
const old=await import(new URL('experiment.mjs',before));
assert.equal(previous.length,360);
assert.equal(current.length,360);
let identical=0;
for(const [i,{build:revision,...row}] of current.entries()) {
  const {build:version,...other}=previous[i];
  assert.equal(revision,build);
  assert.equal(version,'enemy-3 / 0cb353a8');
  const key=r=>[r.index,r.style,r.seed,r.smart];
  assert.deepEqual(key(row),key(other));
  if(!row.smart) {assert.deepEqual(row,other); identical++;}
}
assert.equal(identical,180);

function passage(run,rows,seed) {
  const row=rows.find(r=>r.smart && r.index===2 && r.style===styles[0] && r.seed===seed);
  let cross=null,last=0,turns=0;
  const changes=[];
  const g=run(rules,{index:2,seed,smart:true},tape(seed,2,0),60,g=>{
    const f=g.foes[2], plan=f.plan;
    if(cross) return;
    if(f.z>=76) cross={tick:g.tick,at:xyz(f)};
    const dir=Math.sign(plan?.go?.x-f.x);
    if(g.tick>=175 && dir && dir!==last) {
      if(last) turns++;
      last=dir;
      changes.push({tick:g.tick,at:xyz(f),go:xyz(plan.go),target:xyz(plan.target),reason:plan.reason});
    }
  });
  assert.equal(g.hash,row.hash);
  return {seed,cross,turns,changes,stalls:row.stalls};
}

function totals(rows) {
  const sum=f=>rows.reduce((a,r)=>a+f(r),0);
  const byId=Object.fromEntries(roster.map(id=>[id,{
    moved:sum(r=>r.per[id].moved),evaded:sum(r=>r.per[id].evaded)
  }]));
  const all=key=>Object.values(byId).reduce((s,r)=>s+r[key],0);
  return {n:rows.length,moved:all('moved'),evaded:all('evaded'),byId,
    hits:sum(r=>r.hits),ticks:sum(r=>r.tick),stalls:sum(r=>r.stalls.length)};
}
function sight(run,all,smart) {
  const rows=all.filter(r=>r.smart===smart && r.style===styles[2]);
  const counts=()=>({moved:0,hits:0});
  const dash={all:counts(),near:counts(),parallel:counts(),parallelAim:counts()};
  for(const {index,seed,hash} of rows) {
    let lock;
    const g=run(rules,{index,seed,smart},tape(seed,index,2),60,g=>{
      for(const e of g.events) {
        if(e.id!==g.foes[0].id) continue;
        if(e.type==='windup') {
          const f=g.foes[0],d=dist(f,g.me);
          // This tape moves on the x axis. Both the geometric bearing and
          // the locked heading are logged after the decision, outside the AI.
          lock={all:true,near:d<2.5,parallel:Math.abs(f.x-g.me.x)>.85*d,
            parallelAim:Math.abs(Math.sin(e.angle))>.85};
        }
        if(e.type==='resolved' && e.moved) {
          for(const [k,v] of Object.entries(lock)) if(v) {
            dash[k].moved++;
            if(e.hit) dash[k].hits++;
          }
        }
      }
    });
    assert.equal(g.hash,hash);
  }
  const result=totals(rows);
  assert.equal(result.byId['001'].moved,dash.all.moved);
  assert.equal(result.byId['001'].evaded,dash.all.moved-dash.all.hits);
  return {...result,dash,maps:[0,1,2].map(i=>totals(rows.filter(r=>r.index===i)))};
}

// Keep exploratory seeds separate from the packet's 360 runs.
const extra={baseline:[],before:[],after:[]};
for(let index=0;index<3;index++) for(let seed=31;seed<=40;seed++) {
  const inputs=tape(seed,index,2);
  for(const [key,run] of [['baseline',measure],['before',old.measure],['after',measure]]) {
    const r=run(rules,{index,seed,style:2,smart:key!=='baseline'},inputs);
    extra[key].push(r);
  }
}
const result={prior,build,identical,
  gate:[16,28].map(seed=>({
    before:passage(old.play,previous,seed),after:passage(play,current,seed)
  })),
  sight:{baseline:sight(play,current,false),before:sight(old.play,previous,true),
    after:sight(play,current,true)},
  extra:Object.fromEntries(Object.entries(extra).map(([k,rows])=>[k,{...totals(rows),
    rows:rows.map(({index,seed,hash,tick,hits,stalls,per})=>{
      const {moved,evaded}=totals([{tick,hits,stalls,per}]);
      return {index,seed,hash,tick,hits,stalls,moved,evaded};
    })}]))
};
fs.writeFileSync(new URL('evidence/focus.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log('matched',identical,'gate',result.gate.map(g=>[g.before.cross.tick,g.after.cross.tick]));
for(const name of ['sight','extra']) for(const [k,v] of Object.entries(result[name]))
  console.log(name,k,v.evaded,v.moved,(100*v.evaded/v.moved).toFixed(2),v.stalls);
