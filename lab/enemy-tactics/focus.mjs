// Optional historical comparison. Pass lab/enemy-tactics from the enemy-4
// worktree. The normal acceptance suite only needs the current checkout.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { rules } from './runtime.mjs';
import { play, tape, measure, styles } from './experiment.mjs';
import { active, build, xyz } from './game.mjs';
import { roster } from './arena.mjs';

const prior='d74619aa516ff6baa7133468093e47f795798339';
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
  assert.equal(version,'enemy-4 / 0cb353a8');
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
    hits:sum(r=>r.hits),ticks:sum(r=>r.tick),stalls:sum(r=>r.stalls.length),
    timeouts:sum(r=>+(r.end==='timeout')),violations:sum(r=>r.violations),
    stuckAtTimeout:sum(r=>+(r.end==='timeout' && r.stuck))};
}
const versions=['baseline','before','after'];
const result={prior,build,identical,gate:[16,28].map(seed=>({
  before:passage(old.play,previous,seed),after:passage(play,current,seed)
})),groups:[]};
const archive=[];
function data(style,lo,hi) {
  if(lo===11) {
    const select=(rows,smart)=>rows.filter(r=>r.style===styles[style] && r.smart===smart);
    return {baseline:select(current,false),before:select(previous,true),after:select(current,true)};
  }
  const rows={baseline:[],before:[],after:[]};
  for(let index=0;index<3;index++) for(let seed=lo;seed<=hi;seed++) {
    const inputs=tape(seed,index,style);
    for(const version of versions) {
      const run=version==='before'?old.measure:measure;
      const row=run(rules,{index,seed,style,smart:version!=='baseline'},inputs);
      rows[version].push(row);
      const {positions,...record}=row;
      archive.push(JSON.stringify({version,...record}));
    }
  }
  return rows;
}

// All labels are computed *after* each tick. None of the input, actual
// hero coordinates or attack outcome is visible to the decision maker.
function attackGroups(run,rows) {
  const stats={};
  for(const {seed,index,style,smart,hash} of rows) {
    const locks=new Map(),history=Array(12).fill({x:0,z:81});
    let lost=0;
    const g=run(rules,{seed,index,smart},tape(seed,index,styles.indexOf(style)),60,g=>{
      const {foes,me}=g, from=history.shift();
      history.push({x:me.x,z:me.z});
      const jet=foes[4],s=g.field.sense;
      if(!jet.dead && !(s.of(jet).sees &&
          s.canSee(jet,me.x,0,me.z,s.rules.chest,g.field.hidden?s.rules.grass:1))) lost=g.tick;
      for(const e of g.events) {
        if(!e.id) continue;
        const f=foes[e.id-1], id=g.kind(f).id;
        if(e.type==='windup') {
          const dx=f.x-me.x,dz=f.z-me.z,d=Math.hypot(dx,dz);
          const vx=me.x-from.x,vz=me.z-from.z,speed=Math.hypot(vx,vz);
          const slope=(vx*dx+vz*dz)/(speed*d);
          const groups=['all'];
          if(speed<.25) groups.push('still');
          else {
            groups.push(slope>.35?'closing':slope<-.35?'receding':'across');
            if(Math.abs(vx*Math.sin(f.face)+vz*Math.cos(f.face))>.85*speed)
              groups.push('aligned');
            if(id==='029') {
              const side=Math.abs((f.ax-me.x)*vz-(f.az-me.z)*vx)/speed;
              groups.push(side<.8?'onRoute':'offRoute');
            }
          }
          if(id==='058') groups.push(g.tick-lost<24?'recent':'stable');
          if(id==='058') groups.push(Math.abs(Math.cos(Math.atan2(-dx,-dz)-f.face))>.965?
            'center':'edge');
          // A projectile may outlive recovery. Track each swing, then
          // match the same completed action as game.collect in insertion order.
          const queue=locks.get(e.id) || [];
          queue.push({swing:f.swing,groups});
          locks.set(e.id,queue);
        }
        if(e.type==='resolved') {
          const queue=locks.get(e.id);
          const done=queue.findIndex(({swing})=>!(!f.dead && active(f) && f.swing===swing)
            && !g.field.shots.some(p=>p.swing===swing));
          assert.ok(done>=0);
          const [{groups}]=queue.splice(done,1);
          if(e.moved) for(const group of groups) {
            const entry=(stats[id]??={})[group]??={moved:0,hits:0};
            entry.moved++;
            if(e.hit) entry.hits++;
          }
        }
      }
    });
    assert.equal(g.hash,hash);
  }
  for(const [id,r] of Object.entries(totals(rows).byId)) {
    assert.deepEqual(stats[id].all,{moved:r.moved,hits:r.moved-r.evaded});
  }
  return stats;
}

// 41–60 revealed an occupied corner. Use 61–80 as the final holdout.
for(const [lo,hi] of [[11,30],[31,40],[41,60],[61,80]]) for(const style of [1,2]) {
  const all=data(style,lo,hi);
  const group={style:styles[style],lo,hi};
  const detail=(style===1 && lo===11) || (style===2 && lo===31);
  for(const version of versions) {
    const rows=all[version];
    const summary=totals(rows);
    if(detail) summary.attacks=attackGroups(version==='before'?old.play:play,rows);
    summary.maps=[0,1,2].map(i=>totals(rows.filter(r=>r.index===i)));
    group[version]=summary;
    console.log(group.style,lo,version,summary.evaded,summary.moved,
      (100*summary.evaded/summary.moved).toFixed(2),'stalls',summary.stalls);
  }
  for(const version of ['baseline','before']) {
    const paired={up:0,same:0,down:0,missing:0};
    for(const [i,row] of all.after.entries()) {
      const other=all[version][i];
      assert.deepEqual([row.index,row.seed,row.style],[other.index,other.seed,other.style]);
      const x=totals([row]),y=totals([other]);
      if(!x.moved || !y.moved) paired.missing++;
      else {
        const delta=x.evaded*y.moved-y.evaded*x.moved;
        paired[delta>0?'up':delta<0?'down':'same']++;
      }
    }
    group[version].pairedAfter=paired;
  }
  result.groups.push(group);
}
assert.equal(archive.length,900);
fs.writeFileSync(new URL('evidence/extension.jsonl',import.meta.url),archive.join('\n')+'\n');
fs.writeFileSync(new URL('evidence/focus.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
