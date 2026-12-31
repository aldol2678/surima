import {playPack} from './pack-input.mjs'
// Browser witnesses are separate from the collision surrogate used for ranking.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import B from '../../docs/invasion.bot.js'
import {build} from './synergy-plan.mjs'
import {revision} from './profiles.mjs'
import {round} from './measure.mjs'

const here=import.meta.dirname
const root=join(process.env.BALANCE_OUT||join(here,'.runs'),'synergy')
const {meta,sample,coverage}=JSON.parse(readFileSync(join(root,'summary.json')))
const base=await B.serve({fieldOnly:true})
const browser=await B.launch(process.env.CHROME_PATH)
const checks=[], rows=[]
const subset=process.env.ONLY
const fresh=async()=>{
  const p=await B.open(browser,base.url+'?ff=glacier',{fieldOnly:true,timeout:120000,vp:{width:1280,height:720}})
  await p.evaluate(()=>{
    canvas.requestPointerLock=()=>{}
    __seed(37)
    document.getElementById('field-btn').click()
    __T.frames(3)
    locked=playing=started=true
    document.body.classList.add('playing')
    startOverlay.classList.add('hidden')
    pauseOverlay.classList.add('hidden')
    __T.frames(6)
    if(!Growth.sandbox()||!Growth.quick('glacier',['s165','s166','s171','s172']))throw Error('격리 실패')
  })
  return p
}
const close=async p=>{
  assert.deepEqual(p.logs.map(x=>x.slice(0,120)),[])
  await p.context().close()
}

async function verifyBooks(){
  const p=await fresh()
  for(const {path,fieldOnly} of coverage) {
    const batch=[]
    const add=(id,slots,gear)=>batch.push({id,g:build(slots,path,gear)})
    for(const b of sample.filter(b=>b.path===path)){
      for(const v of ['slots','reverse','random'])add(b.id+'.'+v,b[v],b.gear)
      b.swaps?.forEach((slots,i)=>add(b.id+'.swap'+(i+1),slots,b.gear))
    }
    fieldOnly.forEach((slots,i)=>add(path+'.field'+i,slots,''))
    const checked=await p.evaluate(batch=>{
      const ids=new Set()
      for(const {id,g} of batch){
        if(!Growth.valid(g)||new Set(g.bookSlots).size!==4)throw Error('장착 불가 '+id)
        Growth.demo.growth=g
        g.bookSlots.forEach((key,i)=>{
          const plan=Growth.compile(i,null)
          if(plan?.skill?.id!==key||!Growth.known(plan.skill)||Growth.lockCircle(plan))throw Error(id+' '+key)
          ids.add(key)
        })
      }
      return {size:batch.length,ids:[...ids].sort()}
    },batch)
    checks.push({path,...checked})
  }
  await close(p)
  assert.equal(new Set(checks.flatMap(c=>c.ids)).size,196)
  console.log('장착·잠금 검사',checks.reduce((s,r)=>s+r.size,0))
}

// Each HP trial starts in its own browser context, with a fresh world, weather and timers.
async function observe(b,variant,slots,solo=null){
  const p=await fresh()
  const g=build(slots,b.path,b.gear)
  try{
    const result=await p.evaluate(playPack,{g,solo})
    assert.equal(result.gl,0)
    return {variant,slots,...result}
  }finally{await close(p)}
}
try{
  await verifyBooks()
  const selected=sample.filter(b=>b.rank===1&&(!subset||subset===b.path))
  async function witness(b){
    const primary=await observe(b,'slots',b.slots)
    const reverse=await observe(b,'reverse',b.reverse)
    const best=b.dash.controls.slice(1).toSorted((a,b)=>a.delta-b.delta)[0]
    const swap=await observe(b,best.variant,best.slots)
    const singles=[]
    for(const cast of primary.casts)singles.push(await observe(b,'solo'+(cast.i+1),b.slots,cast))
    const complete=singles.length===4 && primary.casts.every(c=>c.ok) &&
      singles.every((r,i)=>r.casts[0]?.ok && r.casts[0].start===primary.casts[i].start)
    const gain=complete?round(primary.damage-singles.reduce((a,r)=>a+r.damage,0)):null
    const row={id:b.id,path:b.path,gear:b.gear,primary,reverse,swap,singles,gain}
    return row
  }
  // Browser contexts are independent. Keep the evidence ordered by path.
  for(let i=0;i<selected.length;i+=4){
    const batch=await Promise.all(selected.slice(i,i+4).map(witness))
    rows.push(...batch)
    for(const r of batch)console.log(r.id,r.primary.casts.map(c=>c.paid).join('/'),r.primary.damage,r.gain,r.swap.damage)
    writeFileSync(join(root,'field-partial.json'),JSON.stringify(rows)+'\n')
  }
  if(!subset){
    assert.equal(rows.length,coverage.length)
    writeFileSync(join(here,'evidence/synergy-field.json'),JSON.stringify({revision,chrome:browser.version(),
      sha256:meta.sha256,seed:37,ticks:600,checks,rows})+'\n')
  }
}finally{await browser.close();base.close()}
