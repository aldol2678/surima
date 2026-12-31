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
    const result=await p.evaluate(({g,solo})=>{
      Growth.demo.growth=g
      clearCrafts()
      Growth.refresh()
      const field=FieldView.field, group=run.foes.slice(-5), from=player.pos.clone()
      const z=from.z+9,aim=FieldView.aimAt
      FieldView.aimAt=()=>({...aim(),foe:group[0]})
      FieldView.spot=()=>new THREE.Vector3(from.x,0,z)
      FieldView.air.hold('clear')
      const mouse=type=>canvas.dispatchEvent(new MouseEvent(type,{button:0,bubbles:true}))
      __seed(37)
      player.vel.set(0,0,0)
      player.yaw=Math.PI
      player.pitch=-.19
      field.shots.length=run.zones.length=0
      Object.assign(field,{hp:57,frozen:0,burn:0,phase:'play',inVillage:false})
      group.forEach((o,i)=>{
        const x=[0,-2,2,-3.6,3.6][i],tz=z+(i>2?2:0)
        Object.assign(o,{x,hx:x,z:tz,hz:tz,y:FieldView.low(x,tz),previewPost:true,previewWait:0,
          hp:2000,max:2000,act:'idle',dead:false,hold:false})
        for(const k of ['daze','wet','thaw','chill','nip','burn','frozen','root','blind','kx','ky','kz','tick'])o[k]=0
      })
      mana=FieldView.maxMana()
      craftRest=0
      __T.frames(3)
      let t=0
      const hits=[], casts=[], last=group.map(o=>o.hp)
      const advance=n=>{
        for(let i=0;i<n;i++){
          __frame()
          t++
          group.forEach((o,j)=>{
            const hp=Math.max(0,o.hp)
            if(hp!==last[j]) hits.push([t,o.id,+(last[j]-hp).toFixed(5)])
            last[j]=hp
          })
        }
      }
      if(solo)advance(solo.start)
      for(const [i,id] of g.bookSlots.entries()){
        if(solo&&solo.i!==i)continue
        while(craftRest>0&&t<600)advance(1)
        if(t>=600)break
        for(const type of ['keydown','keyup'])
          document.dispatchEvent(new KeyboardEvent(type,{code:'Digit'+(i+1),bubbles:true}))
        const plan=curPlan(),start=t
        if(plan?.skill?.id!==id)throw Error('장착 '+id+' '+plan?.skill?.id)
        mouse('mousedown')
        advance(Math.min(600-t,Math.ceil(plan.cast*CR.CHARGE*60)+3))
        const before=mana
        mouse('mouseup')
        const paid=+(before-mana).toFixed(5)
        casts.push({i,id,start,end:t,paid,cost:plan.mana,ok:paid>0&&Math.abs(paid-plan.mana)<1e-4})
        advance(Math.min(600-t,plan.ff===185?46:plan.ff===181?25:10))
      }
      advance(600-t)
      __draw()
      return {casts,hits,damage:+hits.reduce((a,x)=>a+x[2],0).toFixed(5),gl:renderer.getContext().getError()}
    },{g,solo})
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
