import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {guard,execute} from './run.mjs'
import {inventory} from './inventory.mjs'
import {battle} from './battle.mjs'
import {round,paired} from './measure.mjs'
import {revision} from './profiles.mjs'
import {seeds,unseen} from './plan.mjs'
import {books,paths,coverage,spec,swaps} from './synergy-plan.mjs'

const dir=join(process.env.BALANCE_OUT||join(import.meta.dirname,'.runs'),'synergy')
const file=name=>join(dir,name)
const args=process.argv.slice(2)
const resume=args.includes('--resume')
const hash=()=>createHash('sha256')
const map=new Map(), inputs=new Map()
const game=guard()
inventory()
const stamp=hash().update(game).update(process.version)
for(const f of ['inventory','battle','measure','profiles','arc','runtime','plan','run','synergy-plan','synergy'])
  stamp.update(readFileSync(join(import.meta.dirname,f+'.mjs')))
const version=stamp.digest('hex')
const variants=['slots','reverse','random']
const challenge=['slots','reverse','swap1','swap2','swap3','swap4']
const dev=books.flatMap(b=>variants.map(v=>spec(b,v)))
const plan={paths:paths.length,books:books.length,sample:dev.length,champions:paths.length*3,
  moveSeeds:seeds,dashSeeds:unseen,maxRuns:books.length*7+paths.length*3*(seeds.length+unseen.length)*10}
console.log(plan)
if(args.includes('--plan'))process.exit(0)
mkdirSync(dir,{recursive:true})
if(resume||args.includes('--case'))assert.equal(readFileSync(file('stamp'),'utf8'),version,'실행기 변경')
else writeFileSync(file('stamp'),version)
if(args.includes('--case')){
  const id=args[args.indexOf('--case')+1]
  const input=JSON.parse(readFileSync(file('inputs.json'))).find(s=>s.caseId===id)
  assert.ok(input,id)
  console.log(JSON.stringify(battle(input),null,2))
  process.exit(0)
}
async function stage(name,specs){
  console.log(name,specs.length)
  const rows=await execute(specs,file(name),4,resume)
  rows.forEach((r,i)=>{
    const input=specs[i]
    assert.ok(!map.has(r.caseId))
    assert.equal(r.caseId,input.caseId)
    assert.equal(r.profile.branch||r.profile.job,input.path)
    assert.deepEqual(r.slots,input.slots)
    map.set(r.caseId,r)
    inputs.set(r.caseId,input)
  })
}
const get=(...a)=>map.get(spec(...a).caseId)
function solos(b,seed,motion) {
  const r=get(b,'slots',seed,motion)
  if(r.metrics.casts!==4)return []
  return b.slots.map((id,i)=>{
    const [t]=r.actions.find(a=>a[1]==='요청'&&a[2]===id)
    return spec(b,'slots',seed,motion,{i,t})
  })
}
const sum=a=>a.reduce((s,x)=>s+x,0)
const mean=a=>a.length?round(sum(a)/a.length):null
function compare(b,seed,motion) {
  const r=get(b,'slots',seed,motion)
  const singles=solos(b,seed,motion).map(s=>map.get(s.caseId))
  const costs=sum(singles.map(r=>r.metrics.mp))
  const paid=singles.length===4 && singles.every(r=>r.metrics.casts===1) && Math.abs(costs-r.metrics.mp)<1e-4
  const solo=singles.length?round(sum(singles.map(r=>r.metrics.damage))):null
  const gain=paid?round(r.metrics.damage-solo):null
  return {seed,damage:r.metrics.damage,casts:r.metrics.casts,mp:r.metrics.mp,control:r.metrics.controlSec,
    solo,gain,reason:paid?'':singles.length?'단독 조건·비용 차이':'네 칸 미완료'}
}
const sample=books.map(b=>({...b}))
await stage('sample',dev)
await stage('isolated',sample.flatMap(b=>solos(b,37,'still')))
for(const b of sample){
  b.test=compare(b,37,'still')
  for(const v of variants.slice(1)){
    const {damage,mp,casts}=get(b,v).metrics
    b.test[v]={damage,mp,casts}
  }
}
// Selection is sealed before any moving or charging boss runs.
const leaders=paths.flatMap(({path})=>sample.filter(b=>b.path===path && b.test.gain!==null)
  .sort((a,b)=>b.test.gain-a.test.gain||a.id.localeCompare(b.id)).slice(0,3))
assert.equal(leaders.length,plan.champions)
for(const b of leaders){
  b.swaps=swaps(b)
  b.rank=leaders.filter(x=>x.path===b.path).indexOf(b)+1
}
writeFileSync(file('leaders.json'),JSON.stringify(leaders)+'\n')
const series=[['move',seeds],['dash',unseen]]
assert.ok(!seeds.some(s=>unseen.includes(s)))
for(const [motion,group] of series){
  await stage(motion,leaders.flatMap(b=>group.flatMap(seed=>challenge.map(v=>spec(b,v,seed,motion)))))
  await stage(motion+'Solo',leaders.flatMap(b=>group.flatMap(seed=>solos(b,seed,motion))))
  for(const b of leaders){
    const rows=v=>group.map(seed=>get(b,v,seed,motion))
    const initial=rows('slots')
    const samples=group.map(seed=>compare(b,seed,motion))
    const gains=samples.map(r=>r.gain).filter(x=>x!==null)
    const controls=challenge.slice(1).map(v=>{
      const other=rows(v)
      const diff=paired(initial,other)
      const matched=other.filter((r,i)=>r.metrics.casts===4&&initial[i].metrics.casts===4)
      return {variant:v,slots:other[0].slots,...diff,
        damage:mean(other.map(r=>r.metrics.damage)),mp:mean(other.map(r=>r.metrics.mp)),
        full:other.filter(r=>r.metrics.casts===4).length,matched:matched.length,
        matchedDelta:mean(matched.map(r=>get(b,'slots',r.seed,motion).metrics.damage-r.metrics.damage))}
    })
    b[motion]={samples,controls,damage:mean(samples.map(r=>r.damage)),mp:mean(samples.map(r=>r.mp)),
      control:mean(samples.map(r=>r.control)),full:samples.filter(r=>r.casts===4).length,
      gain:mean(gains),positive:gains.filter(x=>x>0).length,valid:gains.length}
  }
}
const digest=hash()
writeFileSync(file('runs.jsonl'),'')
for(const r of map.values()){
  const line=JSON.stringify(r)+'\n'
  digest.update(line)
  appendFileSync(file('runs.jsonl'),line)
}
writeFileSync(file('inputs.json'),JSON.stringify([...inputs.values()])+'\n')
const gameAfter=guard()
assert.equal(gameAfter,game)
const meta={...plan,version,revision,game,gameAfter,node:process.version,count:map.size,sha256:digest.digest('hex')}
const traces=leaders.map(b=>{
  const c=b.dash.controls.slice(1).toSorted((a,b)=>a.delta-b.delta)[0]
  const at=b.dash.samples.toSorted((a,z)=>(a.gain??Infinity)-(z.gain??Infinity))[0].seed
  return {id:b.id,slot:c.variant,seed:at,rows:[get(b,'slots'),get(b,'slots',at,'dash'),get(b,c.variant,at,'dash')]}
})
writeFileSync(file('summary.json'),JSON.stringify({meta,paths,coverage,sample,traces})+'\n')
console.log(meta)
