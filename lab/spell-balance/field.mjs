// Local field input witnesses. The shipped page, rules, canvas handlers and clock are intact.
import B from '../../docs/invasion.bot.js'
import {profile, data, revision, sid} from './profiles.mjs'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const here=import.meta.dirname
const base = await B.serve({fieldOnly:true})
const browser = await B.launch(process.env.CHROME_PATH)
const pairs = process.argv.includes('--pairs')
const rows = []
const only = process.env.ONLY?.split(',').map(Number)
try {
  const p=await B.open(browser,base.url+'?ff=glacier',{fieldOnly:true,timeout:120000,
    vp:{width:1280,height:720}})
  p.on('pageerror',e=>console.error(e.message.slice(0,200)))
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
    if(!Growth.sandbox()) throw Error('격리 실패')
    const field=FieldView.field, group=run.foes.slice(-5), from=player.pos.clone()
    const z=from.z+9
    const aim=FieldView.aimAt
    FieldView.aimAt=()=>({...aim(),foe:group[0]})
    FieldView.spot=()=>new THREE.Vector3(from.x,0,z)
    const mouse=type=>canvas.dispatchEvent(new MouseEvent(type,{button:0,bubbles:true}))
    window.observe = (g,count=5,seed=37) => {
      if(!Growth.quick('glacier',['s165','s166','s171','s172'])||!Growth.valid(g)) throw Error('프로필')
      Growth.demo.growth=g
      clearCrafts()
      Growth.refresh()
      __seed(seed)
      player.pos.copy(from)
      player.vel.set(0,0,0)
      player.yaw=g.bookSlots[0]==='s008' ? Math.PI/2 : Math.PI
      player.pitch=g.bookSlots[0]==='s008' ? -.45 : -.19
      field.shots.length=run.zones.length=0
      Object.assign(field,{hp:57,frozen:0,burn:0,phase:'play',inVillage:false})
      group.forEach((o,i)=>{
        const x=i>=count?26+i*2:[0,-2,2,-3.6,3.6][i],tz=z+(i>2?2:0)
        Object.assign(o,{x,hx:x,z:tz,hz:tz,y:FieldView.low(x,tz),previewPost:true,previewWait:0,
          hp:2000,max:2000,act:'idle',dead:false,hold:false})
        for(const k of ['daze','wet','thaw','chill','nip','burn','frozen','root','blind','kx','ky','kz','tick']) o[k]=0
      })
      mana=FieldView.maxMana()
      craftRest=0
      __T.frames(3)
      for(const type of ['keydown','keyup']) document.dispatchEvent(new KeyboardEvent(type,{code:'Digit1',bubbles:true}))
      const plan=curPlan(), id=g.bookSlots[0]
      if(plan?.skill?.id!==id) throw Error('장착 '+id)
      mouse('mousedown')
      const chargeTicks=Math.ceil(plan.cast*CR.CHARGE*60)+3
      __T.frames(chargeTicks)
      const before=mana, hp=field.hp
      mouse('mouseup')
      const paid=+(before-mana).toFixed(4), rest=Growth.readyIn(plan), cleave=curSpell===CLEAVE_IDX
      const hits=[], states=[], last=group.map(o=>o.hp)
      let prior=''
      for(let t=0;t<=125;t++) {
        if(t) __frame()
        group.forEach((o,i)=>{
          if(o.hp!==last[i]) hits.push([t,o.id,+(last[i]-o.hp).toFixed(4)])
          last[i]=o.hp
        })
        const state=['wet','burn','chill','frozen','root','daze','blind'].filter(k=>group[0][k]>0).join('+')
        if(state!==prior) states.push([t,state])
        prior=state
      }
      return {id,seed,count,chargeTicks,paid,rest,cleave,hits,states,hpDelta:field.hp-hp,zones:run.zones.length,
        sky:FieldView.air.sky,pass: id==='s036'?cleave:Math.abs(paid-plan.mana)<1e-5 && paid>0,
        gl:renderer.getContext().getError()}
    }
  })
  for(const s of data.spells.slice(0,164).sort((a,b)=>Number(b.id==='s008')-Number(a.id==='s008'))) {
    if(pairs){
      if(!['s003','s005'].includes(s.id))continue
      for(const count of [1,5]) for(let seed=11;seed<=40;seed++) {
        rows.push(await p.evaluate(args=>window.observe(...args),[profile([s.id],1),count,seed]))
      }
      console.log(s.id,rows.length)
      continue
    }
    if(only && !only.includes(+s.id.slice(1))) continue
    const row=await p.evaluate(g=>window.observe(g),profile([s.id]))
    rows.push(row)
    if(!row.pass||row.gl||only) console.log(row)
    else if(rows.length%20===0) console.log(rows.length)
  }
  await p.evaluate(()=>__draw())
  assert.deepEqual(p.logs.map(x=>x.slice(0,120)),[])
} finally {
  await browser.close()
  base.close()
}
if(pairs){
  writeFileSync(join(here,'evidence/pairs.json'),JSON.stringify(rows)+'\n')
  assert.equal(rows.length,120)
  assert.ok(rows.every(r=>r.pass && !r.gl))
  process.exit(0)
}
if(!only || only.some(x=>x>=165)){
  // Keep the upstream assertions including early detonation and return cleanup.
  const r=spawnSync(process.execPath,['--import',new URL('./chrome.mjs',import.meta.url).href,
    'docs/frost-flame.e2e.mts'],{encoding:'utf8',env:{...process.env,BALANCE_VP:'1280x720',FF_URL:'',FF_SHOTS:''}})
  assert.equal(r.status,0,r.stderr.slice(-1000))
  for(const line of r.stdout.trim().split(/\r?\n/)) {
    if(line.startsWith('빙결·날씨 ')){
      const storms=JSON.parse(line.slice(line.indexOf(' ')+1))
      assert.equal(storms.length,5)
      if(!only)writeFileSync(join(here,'evidence/reactions.json'),JSON.stringify(storms,null,2)+'\n')
      continue
    }
    const x=JSON.parse(line)
    rows.push({...x,id:sid(x.id),paid:+(x.before-x.after).toFixed(4)})
  }
}
rows.sort((a,b)=>a.id.localeCompare(b.id))
assert.equal(rows.length,only?.length||196)
if(!only) writeFileSync(join(here,'evidence/field.json'),JSON.stringify({
  revision,chrome:browser.version(),seed:37,source:'docs/frost-flame.e2e.mts + field.mjs',
  extra:['s196 early 220 once','return clears fuse'], rows},null,0)+'\n')
assert.deepEqual(rows.filter(r=>!r.pass||r.gl),[])
console.log('필드 입력',rows.length)
