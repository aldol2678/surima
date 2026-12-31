import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {revision} from './profiles.mjs'
import {round} from './measure.mjs'
import {build} from './synergy-plan.mjs'
import {guard} from './run.mjs'

const root=process.env.BALANCE_OUT||join(import.meta.dirname,'.runs')
const read=(...p)=>JSON.parse(readFileSync(join(root,...p)))
const evidence=name=>join(import.meta.dirname,'evidence',name)
const {summary:s,data}=read('field-comparison','comparison.json')
const {meta,sample}=read('synergy','summary.json')
const leaders=sample.filter(b=>b.rank)
const diff=(a,b)=>Math.abs(a-b)
assert.equal(guard(),s.game)
assert.equal(s.revision,revision)
assert.equal(s.source,meta.sha256)
assert.deepEqual(s.seeds,[101,114,120])
assert.equal(s.threshold,5)
assert.equal(s.boss.trials,1350)
assert.equal(s.boss.swaps,1080)
assert.equal(s.still.trials,225)
assert.equal(s.still.reverse,45)
assert.deepEqual(leaders.map(b=>b.id),data.map(b=>b.id))
for(const [name,rows] of [['field-pairs.csv',1260],['field-trials.csv',1575],['field-observations.jsonl',45]]){
  const text=readFileSync(evidence(name),'utf8').trim()
  assert.equal(text.split('\n').length,rows+Number(name.endsWith('.csv')))
  if(name.endsWith('jsonl'))assert.deepEqual(text.split('\n').map(JSON.parse),data)
}
assert.deepEqual(JSON.parse(readFileSync(evidence('field-summary.json'))),s)
assert.deepEqual(s.still.outcomes,{})
assert.equal(s.boss.singles,1080)
assert.equal(s.still.singles,180)
const groups=['move','dash','still']
const stages=['model','exposed','tracked','timed','actual']
const flip=(a,b)=>a>=5&&b<=-5||a<=-5&&b>=5
const raw={boss:createHash('sha256'),pack:createHash('sha256')}
for(const [i,b] of data.entries()){
  const plan=leaders[i]
  const origin=read('boss',b.id+'.json')
  const pack=read('pack',b.id+'.json')
  for(const [k,h] of Object.entries(raw))h.update(readFileSync(join(root,k,b.id+'.json')))
  assert.deepEqual(b.summary.map(g=>g.motion),groups)
  assert.equal(b.rows.length,7)
  for(const [j,r] of b.rows.entries()){
    const actual=j===6?pack:origin.rows[j]
    const still=r.motion==='still'
    assert.equal(r.seed,actual.seed)
    assert.equal(r.motion,actual.motion||'still')
    const p=r.primary
    assert.equal(p.actual,actual.primary.damage)
    assert.deepEqual(p.slots,plan.slots)
    assert.equal(r.changes.length,4)
    assert.equal(r.controls.length,4)
    if(p.pairable){
      assert.equal(p.paid,4)
      assert.equal(p.modelCasts,4)
      assert.equal(actual.singles.length,4)
      assert.deepEqual(actual.primary.casts.map(c=>c.start),actual.singles.map(x=>x.casts[0].start))
      assert.ok(diff(p.actual-p.solo.reduce((a,b)=>a+b,0),p.fieldGain)<1e-4)
      assert.equal(p.gainFlip,flip(p.modelGain,p.fieldGain))
    }
    const verifies=(r,a)=>{
      if(!still){
        assert.deepEqual(actual.primary.path[0],a.path[0])
        assert.ok(a.dash>=0&&a.held===0&&a.travel>0)
        if(a.t===600)assert.ok([r.tracked,r.timed,r.exposed].every(Number.isFinite))
        else assert.ok([r.tracked,r.timed,r.exposed].every(x=>x===null))
        assert.equal(r.range.length,Math.floor(a.t/15)+1)
      }
      assert.ok(diff(r.actualHits.reduce((s,x)=>s+x,0),r.actual)<.01)
      assert.ok(diff(r.modelHits.reduce((s,x)=>s+x,0),r.model)<.01)
      const g=build(r.slots,plan.path,plan.gear)
      assert.deepEqual(g.bookSlots,r.slots)
      if(plan.gear)assert.equal(g.awake,plan.gear)
    }
    verifies(p,actual.primary)
    for(const [k,c] of r.changes.entries()){
      const swap=r.controls[k]
      verifies(swap,actual.controls[k])
      assert.equal(swap.actual,actual.controls[k].damage)
      assert.deepEqual(swap.slots,plan.swaps[k])
      assert.equal(c.slot,k+1)
      assert.equal(c.to,swap.slots[k])
      assert.equal(c.from,p.slots[k])
      assert.ok(c.from!==c.to)
      for(const key of stages){
        const valid=Number.isFinite(p[key])&&Number.isFinite(swap[key])
        if(valid)assert.ok(diff(p[key]-swap[key],c[key])<1e-4)
        else assert.equal(c[key],null)
      }
      assert.equal(c.flip,flip(c.model,c.actual))
      if(!c.flip)assert.equal(c.stage,'')
      else if(c.timed==null)assert.equal(c.stage,still?'still':'censored')
      else{
        const n=stages.indexOf(c.stage)
        assert.ok(n>0)
        assert.ok(stages.slice(n).every(key=>flip(c.model,c[key])))
        assert.ok(!flip(c.model,c[stages[n-1]]))
      }
    }
  }
}
for(const [k,h] of Object.entries(raw))assert.equal(s.hashes[k],h.digest('hex'))
console.log('PASS 45 books / 180 valid replacements / 1575 inputs + 45 reverse / 1260 paired contrasts')
for(const motion of [...groups,'boss']){
  const rows=data.flatMap(b=>b.rows).filter(r=>motion==='boss'?r.motion!=='still':r.motion===motion)
  const pairs=rows.flatMap(r=>r.changes)
  const x=s[motion]
  const paired=pairs.filter(c=>c.bothDash)
  assert.equal(x.bothDash,paired.length)
  assert.equal(x.bothDashFlips,paired.filter(c=>c.flip).length)
  const sets=Object.values(Object.groupBy(pairs,c=>[c.id,c.motion,c.slot].join('.')))
  assert.equal(x.stable,sets.filter(a=>a.length===3&&a.every(c=>c.flip&&c.model*a[0].model>0)).length)
  assert.equal(x.fullyCastFlips,pairs.filter(c=>c.flip&&c.complete).length)
  assert.equal(rows.filter(r=>r.primary.gainFlip).length,x.gainFlips)
  assert.equal(pairs.filter(r=>r.flip).length,x.swapFlips)
  assert.equal(Object.values(x.stages).reduce((a,b)=>a+b,0),x.swapFlips)
  assert.equal(x.sensitive.find(r=>r.hp===5).flips,x.swapFlips)
  assert.ok(x.sensitive[0].flips>=x.swapFlips&&x.swapFlips>=x.sensitive[2].flips)
}
const probes=read('boss','probes.json')
assert.equal(probes.rows.length,30)
for(const p of probes.rows){
  assert.equal(p.left.cast.start,p.right.cast.start)
  const b=data.find(b=>b.id===p.id).rows.find(x=>x.seed===p.seed&&x.motion===p.motion)
  const change=b.changes[p.slot-1]
  assert.equal(change.from,p.left.cast.id)
  assert.equal(change.to,p.right.cast.id)
  assert.equal(change.actual,p.fullDelta)
  if(p.timing)assert.equal(p.timing[0].cast.id,p.timing[1].cast.id)
}
console.log('PASS paired seeds / reversal thresholds / observed trace stages / 30 isolated probe pairs')

const trace=read('boss','trace.json')
assert.deepEqual(trace,JSON.parse(readFileSync(evidence('field-trace.json'))))
assert.equal(trace.rows.length,18)
assert.equal(new Set(trace.rows.map(t=>[t.id,t.seed,t.spell].join('.'))).size,18)
for(const t of trace.rows){
  const row=data.find(b=>b.id===t.id).rows.find(r=>r.seed===t.seed&&r.motion===t.motion)
  const change=row.changes[t.slot-1]
  assert.ok([change.from,change.to].includes(t.spell))
  // Allow sub-HP renderer timing noise, but fail for a material shift on a traced repeat.
  assert.ok(Math.abs(t.gap)<1)
  if(t.id==='inkwork-062'){
    const stopped=t.actions.some(a=>a.source==='knocked'&&a.before==='windup'&&a.after==='rest'&&a.move==='charge')
    assert.equal(stopped,t.spell==='s002')
    assert.equal(stopped,(change.from===t.spell?change.primaryDash:change.replacementDash)===0)
  }
  for(const d of Object.values(t.direct)){
    assert.ok(d.calls>0&&d.damage>=d.first&&d.first>0)
    if(d.calls===1)assert.equal(d.damage,d.first)
  }
}
const lava=trace.rows.find(t=>t.id==='meteor-107'&&t.seed===120&&t.spell==='s126').direct.s126
assert.equal(lava.prop,'lava')
assert.ok(lava.calls>1&&lava.damage>lava.first)
console.log('PASS 18 instrumented repeats / HP loss by spell / interrupted charge')

// A fresh browser replay, using a previously selected book. Retain measured differences,
// including renderer timing noise, rather than silently overwriting the original trials.
const original=read('boss','meteor-107.json'),again=read('boss','meteor-107.replay.json')
assert.equal(original.stamp,again.stamp)
const flatten=r=>r.rows.flatMap(x=>[x.primary,...x.controls,...x.singles])
const before=flatten(original),after=flatten(again)
assert.equal(before.length,after.length)
const deltas=after.map((r,i)=>{
  const a=before[i]
  assert.deepEqual(a.casts.map(c=>c.id),r.casts.map(c=>c.id))
  return {i,damage:round(r.damage-a.damage),sameTiming:a.casts.every((c,j)=>c.start===r.casts[j].start&&c.end===r.casts[j].end),
    samePath:JSON.stringify(r.path)===JSON.stringify(a.path)}
})
const replay={id:again.id,count:deltas.length,exact:before.filter((x,i)=>JSON.stringify(x)===JSON.stringify(after[i])).length,
  maxDamageDiff:Math.max(...deltas.map(x=>Math.abs(x.damage))),sameTiming:deltas.filter(x=>x.sameTiming).length,
  samePath:deltas.filter(x=>x.samePath).length,deltas}
writeFileSync(evidence('field-replay.json'),JSON.stringify(replay,null,2)+'\n')
console.log('Replay',replay.count,'exact',replay.exact,'max HP delta',replay.maxDamageDiff,'same timing',replay.sameTiming)
