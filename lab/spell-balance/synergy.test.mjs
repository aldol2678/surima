import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {books,paths,coverage,build,perPath,pools,swaps,spec} from './synergy-plan.mjs'
import {spells,special,rules,data,revision} from './profiles.mjs'
import {round,paired} from './measure.mjs'
import {seeds,unseen} from './plan.mjs'
import {battle} from './battle.mjs'

const dir=join(process.env.BALANCE_OUT||join(import.meta.dirname,'.runs'),'synergy')
const read=name=>readFileSync(join(dir,name),'utf8')
const {sample,meta,traces}=JSON.parse(read('summary.json'))
const rows=read('runs.jsonl')
assert.equal(createHash('sha256').update(rows).digest('hex'),meta.sha256)
assert.equal(meta.revision,revision)
assert.equal(meta.game,meta.gameAfter)
const raw=new Map(rows.trim().split('\n').map(line=>{
  const r=JSON.parse(line)
  return [r.caseId,r]
}))
const inputs=JSON.parse(read('inputs.json'))
assert.equal(meta.count,raw.size)
assert.deepEqual([...raw.keys()],inputs.map(i=>i.caseId))
assert.equal(inputs.length,rows.trim().split('\n').length)
assert.equal(paths.length,15)
assert.equal(new Set(paths.map(p=>p.job)).size,8)
assert.deepEqual(new Set(paths.map(p=>p.path)),new Set([...data.branches.map(b=>b.id),'origin']))
assert.deepEqual(sample.map(b=>b.id),books.map(b=>b.id))
assert.equal(new Set(sample.map(b=>b.slots.toSorted().join())).size,perPath*paths.length)
assert.deepEqual(new Set(sample.flatMap(b=>b.slots)),new Set(Object.keys(spells).filter(id=>!special.includes(id))))
for(const ids of [
  ['s097','s099','s001','s005'],  // conflicting branches
  ['s097','s165','s001','s005'],  // conflicting jobs
  ['s097','s057','s059','s005'],  // conflicting awakenings
  ['s097','s001','s001','s005']   // duplicate slots
])assert.throws(()=>build(ids,'meteor'))
assert.throws(()=>build(['s001','s005','s057','s097'],'meteor','hand-mirror'))
assert.throws(()=>build(['s001','s005','s003','s097'],'origin'))
assert.throws(()=>build(['s001','s005','s003','s097'],'tide'))
const all=new Map(books.map(b=>[b.id,b]))
const groups=Object.groupBy(sample,b=>b.path)
for(const {path,anchors} of coverage){
  const set=groups[path]
  assert.equal(set.length,perPath)
  assert.deepEqual(new Set(set.flatMap(b=>b.slots)),new Set([...pools.get(path).values()].flat()))
  for(const b of set){
    const {slots,gear}=b
    assert.deepEqual(slots,all.get(b.id).slots)
    assert.ok(slots.some(id=>anchors.includes(id)))
    assert.deepEqual(b.reverse,slots.toReversed())
    assert.deepEqual(b.random.toSorted(),slots.toSorted())
    assert.equal(new Set([slots,b.reverse,b.random].map(String)).size,3)
    for(const variant of ['slots','reverse','random']){
      const g=build(b[variant],path,gear)
      assert.deepEqual(g.bookSlots,b[variant])
      assert.equal(g.branch||g.job,path)
      assert.ok(rules.clean(g))
      if(gear)assert.equal(g.awake,gear)
      const r=raw.get(spec(b,variant).caseId)
      assert.equal(r.metrics.damage,(variant==='slots'?b.test:b.test[variant]).damage)
    }
  }
  const sorted=set.filter(b=>b.test.gain!=null).sort((a,b)=>b.test.gain-a.test.gain||a.id.localeCompare(b.id))
  assert.deepEqual(set.filter(b=>b.rank).sort((a,b)=>a.rank-b.rank),sorted.slice(0,3))
}
console.log('PASS 8 jobs / 15 paths / 190 supported / 1920 distinct books / invalid loadouts rejected')

function checkTrial(b,motion,s){
  const r=raw.get(spec(b,'slots',s.seed,motion).caseId)
  assert.equal(r.metrics.damage,s.damage)
  if(s.casts!==4){
    assert.equal(s.gain,null)
    return
  }
  const singles=b.slots.map((id,i)=>{
    const t=r.actions.find(a=>a[1]==='요청'&&a[2]===id)[0]
    const one=raw.get(spec(b,'slots',s.seed,motion,{i,t}).caseId)
    assert.equal(one.actions.find(a=>a[1]==='요청')[0],t)
    assert.deepEqual(one.gear,r.gear)
    assert.deepEqual(one.profile,r.profile)
    assert.deepEqual(one.targets,r.targets)
    return one
  })
  assert.equal(s.solo,round(singles.reduce((n,z)=>n+z.metrics.damage,0)))
  const paid=singles.every(z=>z.metrics.casts===1)&&Math.abs(singles.reduce((n,z)=>n+z.metrics.mp,0)-s.mp)<1e-4
  assert.equal(s.gain,paid?round(s.damage-s.solo)+0:null)
}
const mean=values=>values.length?round(values.reduce((a,b)=>a+b,0)/values.length)+0:null
for(const b of sample){
  checkTrial(b,'still',b.test)
  if(!b.rank)continue
  assert.deepEqual(swaps(b),b.swaps)
  b.swaps.forEach((slots,i)=>{
    assert.deepEqual(slots.filter((v,j)=>v!==b.slots[j]),[slots[i]])
    const g=build(slots,b.path,b.gear)
    if(b.gear)assert.equal(g.awake,b.gear)
  })
  assert.ok(!unseen.some(n=>seeds.includes(n)||n===37))
  for(const [motion,group] of [['move',seeds],['dash',unseen]]){
    const x=b[motion]
    assert.deepEqual(x.samples.map(s=>s.seed),group)
    for(const s of x.samples)checkTrial(b,motion,s)
    const gains=x.samples.filter(s=>s.gain!==null).map(s=>s.gain)
    assert.equal(x.gain,mean(gains))
    assert.equal(x.valid,gains.length)
    assert.equal(x.positive,gains.filter(g=>g>0).length)
    assert.deepEqual(x.controls.map(c=>c.variant),['reverse','swap1','swap2','swap3','swap4'])
    const runs=v=>group.map(seed=>raw.get(spec(b,v,seed,motion).caseId))
    const original=runs('slots')
    for(const c of x.controls){
      const other=runs(c.variant), matched=[]
      for(const [i,r] of original.entries()){
        assert.deepEqual(r.profile,other[i].profile)
        assert.deepEqual(r.gear,other[i].gear)
        assert.deepEqual(r.targets,other[i].targets)
        assert.deepEqual(c.slots,other[i].slots)
        if(r.metrics.casts===4&&other[i].metrics.casts===4)matched.push(r.metrics.damage-other[i].metrics.damage)
      }
      assert.equal(c.matchedDelta,mean(matched))
      assert.equal(c.matched,matched.length)
      for(const [k,v] of Object.entries(paired(original,other)))assert.equal(c[k],v+0)
    }
  }
}
assert.equal(traces.length,45)
const specs=new Map(inputs.map(s=>[s.caseId,s]))
for(const {rows} of traces)for(const r of rows)
  assert.deepEqual(JSON.parse(JSON.stringify(battle(specs.get(r.caseId)))),r)
console.log('PASS',raw.size,'unique runs / isolated casts / 45 x 2 x 30 paired tests / 135 exact replays')

if(!process.argv.includes('--model')){
  const field=JSON.parse(readFileSync(join(import.meta.dirname,'evidence','synergy-field.json')))
  assert.equal(field.sha256,meta.sha256)
  assert.equal(field.revision,revision)
  assert.equal(field.rows.length,paths.length)
  assert.equal(field.checks.length,paths.length)
  assert.deepEqual(new Set(field.checks.flatMap(c=>c.ids)),new Set(Object.keys(spells)))
  for(const [i,p] of paths.entries()){
    const check=field.checks[i], b=groups[p.path].find(b=>b.rank===1)
    assert.equal(check.path,p.path)
    assert.equal(check.size,perPath*3+3*4+2)
    assert.deepEqual(new Set(check.ids),new Set([...groups[p.path].flatMap(b=>b.slots),...special]))
    const f=field.rows.find(r=>r.id===b.id)
    assert.deepEqual(f.primary.slots,b.slots)
    assert.deepEqual(f.reverse.slots,b.reverse)
    assert.deepEqual(f.swap.slots,b.dash.controls.slice(1).sort((a,b)=>a.delta-b.delta)[0].slots)
    for(const r of [f.primary,f.reverse,f.swap,...f.singles]){
      assert.equal(r.gl,0)
      assert.equal(round(r.hits.reduce((s,x)=>s+x[2],0)),r.damage)
      assert.ok(r.hits.every(x=>x[0]<=600))
      for(const cast of r.casts)assert.equal(cast.id,r.slots[cast.i])
    }
    assert.equal(f.singles.length,4)
    assert.deepEqual(f.primary.casts.map(c=>c.start),f.singles.map(r=>r.casts[0].start))
    const paid=[f.primary,...f.singles].every(r=>r.casts.every(c=>c.ok))
    assert.equal(f.gain,paid?round(f.primary.damage-f.singles.reduce((s,r)=>s+r.damage,0)):null)
  }
  console.log('PASS 5970 equipped / 196 known / 15 x 7 field inputs')
}
