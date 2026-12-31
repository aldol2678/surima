import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {battle,route} from './battle.mjs'
import {round} from './measure.mjs'
import {spec,build} from './synergy-plan.mjs'
import {revision,spells} from './profiles.mjs'
import {guard} from './run.mjs'

const root=process.env.BALANCE_OUT||join(import.meta.dirname,'.runs')
const read=(...args)=>JSON.parse(readFileSync(join(root,...args)))
const {sample,meta}=read('synergy','summary.json')
const books=sample.filter(b=>b.rank)
const preview=process.argv.includes('--preview')
const out=join(root,preview?'preview':'field-comparison')
mkdirSync(out,{recursive:true})
const scenarios=['move','dash','still']
const seeds=[101,114,120]
const threshold=5
const total=xs=>round(xs.reduce((n,x)=>n+x,0))
const avg=xs=>xs.length?round(total(xs)/xs.length):null
const paired=(x,y)=>x!==null&&y!==null
const invert=(a,b,k=threshold)=>paired(a,b)&&Math.min(Math.abs(a),Math.abs(b))>=k&&a*b<0
const delta=(a,b)=>paired(a,b)?round(a-b):null
const spent=c=>c.paid>0&&Math.abs(c.paid-c.cost)<1e-3
const mp=r=>total(r.casts.map(c=>c.paid))
const complete=r=>r.casts.length===4&&r.casts.every(spent)
const game=guard()
assert.equal(meta.game,game)
assert.equal(meta.revision,revision)
const fieldFiles={boss:createHash('sha256'),pack:createHash('sha256')}
const stamps={},chrome=new Set()
const data=[],trials=[],contrasts=[]
const getField=(kind,b)=>{
  const file=join(root,kind,b.id+'.json')
  if(preview&&!existsSync(file))return null
  const bytes=readFileSync(file)
  fieldFiles[kind].update(bytes)
  const row=JSON.parse(bytes)
  stamps[kind]??=row.stamp
  chrome.add(row.chrome)
  assert.equal(row.stamp,stamps[kind])
  assert.equal(row.revision,revision)
  assert.equal(row.game,game)
  assert.equal(row.id,b.id)
  return row
}

function validate(r,slots,still,solo=null){
  assert.equal(r.gl,0)
  const t=still?600:r.t
  if(!still){
    assert.equal(r.hp,950)
    assert.ok(t<=600&&t>0&&r.travel>0)
    assert.equal(r.path.length,t+1)
    assert.equal(r.held,0,'실제 무적 구간이 있으면 재생 경로에 포함해야 함')
    assert.ok(r.path.every(p=>p.every(Number.isFinite)))
    assert.ok(Math.abs(total(r.hits.map(h=>h[1]))-r.damage)<.01)
    assert.ok(t===600||r.outcome!=='미처치')
  }else{
    assert.deepEqual(r.slots,slots)
    assert.ok(Math.abs(total(r.hits.map(h=>h[2]))-r.damage)<.01)
  }
  assert.ok(r.hits.every(h=>h[0]<=t))
  for(const [i,c] of r.casts.entries()){
    assert.equal(c.i,solo?.i??i)
    assert.equal(c.id,slots[c.i])
    assert.ok(c.start<=c.end&&c.end<=t)
    if(solo)assert.equal(c.start,solo.start)
  }
  if(solo)assert.ok(r.casts.length<=1)
  if(t===600)assert.equal(r.casts.length,solo?1:4)
}

function fieldGain(r){
  const {primary:p,singles}=r
  return complete(p)&&singles.length===4&&singles.every((x,i)=>
    x.casts.length===1&&spent(x.casts[0])&&Math.abs(mp(x)-p.casts[i].paid)<.001)?
    round(p.damage-total(singles.map(s=>s.damage))):null
}
function modelGain(s,r){
  if(r.metrics.casts!==4)return null
  const singles=s.slots.map(id=>{
    const t=r.actions.find(a=>a[1]==='요청'&&a[2]===id)[0]
    return battle({...s,sequence:[id],startAt:t})
  })
  if(singles.some(x=>x.metrics.casts!==1)||Math.abs(total(singles.map(x=>x.metrics.mp))-r.metrics.mp)>.001)return null
  return round(r.metrics.damage-total(singles.map(x=>x.metrics.damage)))
}
function bins(hits,idx){
  const a=Array(10).fill(0)
  for(const h of hits)a[Math.min(9,Math.floor(h[0]/60))]+=h[idx]
  return a.map(round)
}

// All diagnostic stages start from the same game rules. Only replace the named inputs.
// Boss death or player defeat censors a trajectory. Never extrapolate that trace.
function measure(b,obs,v,field){
  const {seed,motion}=obs,still=motion==='still'
  const s={...spec(b,v,seed,motion),hp:still?2000:950}
  build(s.slots,b.path,b.gear)
  validate(field,s.slots,still)
  const base=battle(s)
  const full=!still&&field.t===600
  const rerun=replay=>battle({...s,replay}).metrics.damage
  const first=still?null:field.changes.find(c=>c[1].startsWith('windup/'))?.[1].split('/')[1]
  const r={
    variant:v,slots:s.slots,model:base.metrics.damage,
    exposed:full?(motion==='dash'?rerun({vulnerable:true}):base.metrics.damage):null,
    tracked:full?rerun({vulnerable:true,path:field.path}):null,
    timed:full?rerun({vulnerable:true,path:field.path,casts:field.casts}):null,
    actual:field.damage,fieldMP:mp(field),modelMP:base.metrics.mp,
    paid:field.casts.filter(spent).length,hitFrames:new Set(field.hits.map(x=>x[0])).size,modelCasts:base.metrics.casts,first,
    outcome:field.outcome??null,travel:field.travel??null,dash:field.dash??null,player:field.player??null,
    modelHits:bins(base.actions.filter(a=>a[1]==='적중'),3),actualHits:bins(field.hits,still?2:1),
    casts:field.casts.map(c=>{
      const a=base.actions.find(x=>x[1]==='확정'&&x[2]===c.id)
      return {id:c.id,start:c.start,end:c.end,paid:c.paid,ready:c.wait,cost:c.cost,charge:c.charge,
        modelTick:a?.[0]??null,modelPaid:a?.[3]??0,act:c.act,locked:c.lockedOn,distance:c.d}
    })
  }
  if(!still){
    const offset=base.targets.offset
    r.range=field.path.flatMap(([x,z],t)=>{
      if(t%15)return []
      const m=route(motion,t,offset)
      return [[round(Math.hypot(m.x,m.z-123)),round(Math.hypot(x,z))]]
    })
    r.events=field.changes.filter((c,i,a)=>!i||c[1].split('/')[0]!==a[i-1][1].split('/')[0])
    r.immune=base.metrics.immuneSec
  }
  if(v==='slots'){
    assert.equal(field.casts.length,obs.singles.length)
    obs.singles.forEach((x,i)=>validate(x,s.slots,still,field.casts[i]))
    r.modelGain=modelGain(s,base)
    r.fieldGain=fieldGain(obs)
    r.solo=obs.singles.map(x=>x.damage)
    r.pairable=paired(r.modelGain,r.fieldGain)&&Math.abs(r.modelMP-r.fieldMP)<.001
    r.gainFlip=r.pairable&&invert(r.modelGain,r.fieldGain)
    if(still)assert.equal(r.modelGain,b.test.gain)
  }
  const {model,exposed,tracked,timed,actual,fieldMP,modelMP,paid,modelCasts,outcome,dash,travel,modelGain:mg,fieldGain:fg}=r
  trials.push({caseId:[b.id,motion,seed,v].join('.'),id:b.id,path:b.path,rank:b.rank,motion,seed,variant:v,
    hitFrames:r.hitFrames,slots:s.slots.join('/'),names:s.slots.map(id=>spells[id].name).join(' → '),gear:b.gear,model,exposed,tracked,timed,actual,
    fieldMP,modelMP,paid,modelCasts,outcome,dash,travel,first,modelGain:mg,fieldGain:fg})
  return r
}

const stages=['model','exposed','tracked','timed','actual']
function contrast(b,motion,seed,p,c){
  const row={id:b.id,path:b.path,rank:b.rank,motion,seed,slot:+c.variant.slice(-1),
    from:p.slots[+c.variant.slice(-1)-1],to:c.slots[+c.variant.slice(-1)-1]}
  for(const k of stages)row[k]=delta(p[k],c[k])
  row.flip=invert(row.model,row.actual)
  row.complete=[p,c].every(r=>r.modelCasts===4&&r.paid===4)
  row.bothDash=motion==='still'?null:p.dash>0&&c.dash>0
  row.primaryDash=p.dash
  row.replacementDash=c.dash
  row.primary=p.actual
  row.replacement=c.actual
  row.originalHits=p.hitFrames
  row.replacementHits=c.hitFrames
  row.mpGap=delta(p.fieldMP,c.fieldMP)
  row.stage=''
  if(row.flip){
    if(row.timed===null)row.stage=motion==='still'?'still':'censored'
    else{
      // First stage from which the observed sign stays beyond the dead band.
      row.stage=stages.find((k,i)=>stages.slice(i).every(j=>invert(row.model,row[j])))
    }
  }
  return row
}
function collect(b,obs){
  const {motion,seed}=obs
  const primary=measure(b,obs,'slots',obs.primary)
  const controls=obs.controls.map((r,i)=>measure(b,obs,'swap'+(i+1),r))
  const changes=controls.map(c=>contrast(b,motion,seed,primary,c))
  if(motion==='still'){
    validate(obs.reverse,b.reverse,true)
    primary.reverse=obs.reverse.damage
  }
  contrasts.push(...changes)
  return {motion,seed,primary,controls,changes}
}
function grouped(xs,k){
  return Object.entries(Object.groupBy(xs.filter(r=>r[k]!=null),r=>r[k])).map(([key,group])=>[key,group.length])
}
function aggregate(b,rows,motion){
  const set=rows.filter(r=>r.motion===motion)
  const pairedGains=set.filter(r=>r.primary.pairable)
  const swaps=b.swaps.map((slots,i)=>{
    const a=set.map(r=>r.changes[i])
    const model=avg(a.map(r=>r.model)),actual=avg(a.map(r=>r.actual))
    return {slot:i+1,to:slots[i],model,actual,flip:invert(model,actual),
      flipped:a.filter(r=>r.flip).length,consistent:a.length===3&&a.every(r=>r.flip&&r.model*a[0].model>0),wins:a.filter(r=>r.actual>0).length,
      complete:a.filter(r=>r.complete).length}
  })
  const modelGain=avg(pairedGains.map(r=>r.primary.modelGain))
  const fieldGain=avg(pairedGains.map(r=>r.primary.fieldGain))
  return {motion,model:avg(set.map(r=>r.primary.model)),actual:avg(set.map(r=>r.primary.actual)),
    modelGain,fieldGain,valid:pairedGains.length,gainFlip:invert(modelGain,fieldGain),
    full:set.filter(r=>r.primary.paid===4).length,swaps}
}
for(const b of books){
  const d=getField('boss',b),p=getField('pack',b)
  if(!(d||p))continue
  const rows=[]
  if(d){
    assert.deepEqual(d.slots,b.slots)
    assert.deepEqual(d.swaps,b.swaps)
    assert.equal(d.path,b.path)
    assert.equal(d.gear,b.gear)
    assert.deepEqual(d.rows.map(x=>[x.seed,x.motion]),seeds.flatMap(s=>[[s,'move'],[s,'dash']]))
    for(const obs of d.rows)rows.push(collect(b,obs))
  }
  if(p)rows.push(collect(b,{...p,motion:'still'}))
  const summary=scenarios.filter(m=>rows.some(r=>r.motion===m)).map(m=>aggregate(b,rows,m))
  data.push({id:b.id,summary,rows})
}

function stats(motions){
  const filter=r=>motions.includes(r.motion)
  const rows=data.flatMap(b=>b.rows).filter(filter)
  const runs=rows.flatMap(r=>[r.primary,...r.controls])
  const changes=contrasts.filter(filter)
  const flips=changes.filter(r=>r.flip)
  const summaries=data.flatMap(b=>b.summary).filter(filter)
  const groups=summaries.flatMap(r=>r.swaps)
  const gains=rows.filter(r=>r.primary.pairable)
  return {motions,originals:rows.length,trials:runs.length,swaps:changes.length,
    singles:rows.reduce((n,r)=>n+r.primary.solo.length,0),reverse:rows.filter(r=>r.motion==='still').length,
    complete:runs.filter(r=>r.paid===4).length,pairedGains:gains.length,
    gainFlips:gains.filter(r=>r.primary.gainFlip).length,
    modelPositive:gains.filter(r=>r.primary.modelGain>0).length,
    positive:gains.filter(r=>r.primary.fieldGain>0).length,
    swapFlips:flips.length,stages:Object.fromEntries(grouped(flips,'stage')),
    modelPreferred:flips.filter(r=>r.model>0).length,fullyCast:changes.filter(c=>c.complete).length,
    fullyCastFlips:flips.filter(r=>r.complete).length,
    sensitive:[1,5,10].map(hp=>({hp,flips:changes.filter(r=>invert(r.model,r.actual,hp)).length})),
    bothDash:changes.filter(c=>c.bothDash).length,
    bothDashFlips:flips.filter(c=>c.bothDash).length,
    mixedDash:changes.filter(c=>c.bothDash!==null&&((c.primaryDash>0)!==(c.replacementDash>0))).length,
    mixedDashFlips:flips.filter(c=>c.bothDash!==null&&((c.primaryDash>0)!==(c.replacementDash>0))).length,
    longerHitSeries:flips.filter(r=>r.actual*(r.originalHits-r.replacementHits)>0&&Math.abs(r.originalHits-r.replacementHits)>=20).length,
    allLongerHitSeries:changes.filter(r=>r.actual*(r.originalHits-r.replacementHits)>0&&Math.abs(r.originalHits-r.replacementHits)>=20).length,
    meanFlips:groups.filter(r=>r.flip).length,groups:groups.length,stable:groups.filter(r=>r.consistent).length,
    first:Object.fromEntries(grouped(runs,'first')),charged:runs.filter(r=>r.dash>0).length,
    outcomes:Object.fromEntries(grouped(runs,'outcome'))}
}
const summary={revision,game,source:meta.sha256,chrome:[...chrome],stamps,seeds,threshold,
  hashes:Object.fromEntries(Object.entries(fieldFiles).map(([k,h])=>[k,h.digest('hex')])),
  boss:stats(['move','dash']),...Object.fromEntries(scenarios.map(m=>[m,stats([m])]))}
assert.equal(new Set(trials.map(r=>r.caseId)).size,trials.length)
if(!preview){
  assert.equal(chrome.size,1)
  assert.deepEqual(summary.move.first,{slam:675})
  assert.deepEqual(summary.dash.first,{charge:675})
  assert.equal(summary.boss.swaps,1080)
  assert.equal(summary.still.swaps,180)
  assert.equal(data.length,45)
  assert.equal(guard(),game)
}
const save=(name,body)=>writeFileSync(join(out,name),body)
const csv=rows=>rows.length?'\ufeff'+[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).map(x=>
  '"'+String(x??'').replaceAll('"','""')+'"').join(','))].join('\n')+'\n':''
save('comparison.json',JSON.stringify({summary,data})+'\n')
save('trials.csv',csv(trials))
save('pairs.csv',csv(contrasts))
if(!preview){
  const evidence=(name,body)=>writeFileSync(join(import.meta.dirname,'evidence',name),body)
  const probes=read('boss','probes.json')
  assert.equal(probes.game,game)
  assert.equal(probes.rows.length,30)
  const trace=read('boss','trace.json')
  assert.equal(trace.game,game)
  assert.equal(trace.chrome,probes.chrome)
  assert.equal(trace.rows.length,18)
  evidence('field-trace.json',JSON.stringify(trace,null,2)+'\n')
  evidence('probes.json',JSON.stringify(probes,null,2)+'\n')
  evidence('field-summary.json',JSON.stringify(summary,null,2)+'\n')
  evidence('field-pairs.csv',csv(contrasts).slice(1))
  evidence('field-trials.csv',csv(trials).slice(1))
  evidence('field-observations.jsonl',data.map(b=>JSON.stringify(b)).join('\n')+'\n')
}
console.log(JSON.stringify(summary,null,2))
