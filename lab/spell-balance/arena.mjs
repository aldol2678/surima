import B from '../../docs/invasion.bot.js'
import assert from 'node:assert/strict'

export async function arena(browser,url) {
  const p=await B.open(browser,url+'?ff=glacier',{fieldOnly:true,timeout:120000,vp:{width:1280,height:720}})
  await p.evaluate(()=>{
    canvas.requestPointerLock=()=>{}
    __seed(37)
    document.getElementById('field-btn').click()
    __T.frames(3)
    locked=playing=started=true
    document.body.classList.add('playing')
    startOverlay.classList.add('hidden')
    pauseOverlay.classList.add('hidden')
    __T.frames(5)
    if(!Growth.sandbox())throw Error('저장 격리 실패')
  })
  return {
    async trial(input){
      const r=await p.evaluate(play,input)
      assert.deepEqual(p.logs.map(x=>x.slice(0,180)),[])
      return r
    },
    async close(){await p.context().close()}
  }
}

// Executed in the bundled game. Rebuild the field, boss, weather, skill timers and player on each trial.
function play({g,seed,motion,solo=null}){
  const V=FieldView,F=FieldRules
  // A constant binary fraction of a millisecond avoids crossing a cooldown boundary
  // differently at different RAF epochs. Error over 600 frames is below 0.001 ms.
  const frame=()=>__frame(16.666667938232422)
  leaveInvasion()
  if(!Growth.quick('glacier',['s165','s166','s171','s172'])||!Growth.valid(g))throw Error('프로필')
  Growth.demo.growth=g
  __seed(seed)
  if(!V.enter()||!Growth.sandbox())throw Error('본편 진입')
  locked=playing=started=true
  Growth.refresh()
  const field=V.field,boss=field.boss,P=player.pos
  const rng=F.rng(seed),angle=(rng()-.5)*.8
  const distance=7.2+rng()*1.4
  for(const pack of field.packs)if(!pack.foes.includes(boss)){pack.foes=[];pack.gone=0}
  for(const f of run.foes)if(f!==boss)V.dropFoe(f.id)
  run.foes=[boss]
  V.air.hold('clear')
  const x=boss.x+Math.sin(angle)*distance,z=boss.z-Math.cos(angle)*distance
  shake=0
  P.set(x,F.groundY(x,z)+1.7,z)
  player.vel.set(0,0,0)
  Object.assign(boss,{face:Math.PI-angle,act:'chase',t:0,hold:false,n:motion==='move'?1:2})
  field.sense.hit(boss,P)
  field.inVillage=false
  const aim=()=>{
    __T.aim(boss.x,boss.y+1.8,boss.z)
    V.camera(0)
    camera.updateMatrixWorld(true)
  }
  aim()
  frame()
  for(let t=0;t<400&&(field.scene||V.busy()||boss.act!=='chase');t++){if(field.scene)field.skip();frame()}
  if(boss.act!=='chase')throw Error('추격 진입 '+JSON.stringify([boss.act,boss.t,field.scene?.t,field.scene?.len,playing,field.time,V.busy(),P,field.phase,field.inVillage]))
  boss.n=motion==='move'?1:2
  aim()
  __seed(seed)
  const mouse=type=>canvas.dispatchEvent(new MouseEvent(type,{button:0,bubbles:true}))
  const round=x=>+x.toFixed(5),dist=()=>round(Math.hypot(P.x-boss.x,P.z-boss.z))
  const state=()=>[boss.act,boss.move||'',boss.hold?1:0,boss.wet>0?1:0,boss.burn>0?1:0,boss.chill>0?1:0,boss.frozen>0?1:0].join('/')
  const casts=[],hits=[],changes=[],path=[]
  const hp=boss.hp
  let t=0,last=hp,status='',dash=0,held=0,travel=0
  const record=()=>{
    const net=Math.max(0,boss.hp)
    if(last!==net)hits.push([t,round(last-net),boss.act])
    last=net
    const s=state()
    if(s!==status){changes.push([t,s]);status=s}
    path[t]=[round(boss.x-P.x),round(boss.z-P.z)]
  }
  const live=()=>t<600&&!boss.dead&&field.phase==='play'
  const advance=n=>{
    for(let i=0;i<n&&live();i++){
      const x=boss.x,z=boss.z
      if(boss.act==='dash')dash++
      if(boss.hold)held++
      frame()
      t++
      travel+=Math.hypot(boss.x-x,boss.z-z)
      record()
    }
  }
  if(hp!==950||field.scene||charging||craftRest>0||!g.bookSlots.every((id,i)=>
    loadout[i]?.skill?.id===id && Growth.known(loadout[i].skill)&&!Growth.lockCircle(loadout[i])))throw Error('초기화 실패')
  record()
  if(solo)advance(solo.start)
  for(const [i,id] of g.bookSlots.entries()){
    if(solo&&solo.i!==i)continue
    while(craftRest>0&&live())advance(1)
    if(!live())break
    for(const type of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(type,{code:'Digit'+(i+1),bubbles:true}))
    const plan=curPlan(),start=t
    if(plan?.skill?.id!==id)throw Error('장착 '+JSON.stringify({id,active:plan?.skill.id,playing,locked,started,t,scene:field.scene?.kind,act:boss.act,charging,casts,changes,busy:V.busy(),tower:V.inTower(),hp:field.hp,on:V.on,phase:field.phase}))
    aim()
    mouse('mousedown')
    advance(Math.ceil(plan.cast*CR.CHARGE*60)+3)
    aim()
    const before=mana,heldCharge=charge,lockedOn=V.aimAt().foe===boss
    const act=boss.act,d=dist(),wait=Growth.readyIn(plan)
    mouse('mouseup')
    const paid=round(before-mana)
    casts.push({i,id,start,end:t,paid,cost:plan.mana,charge:round(heldCharge),lockedOn,d,act,wait:round(wait),before:round(before)})
    record()
    advance(plan.ff===185?46:plan.ff===181?25:10)
  }
  advance(600-t)
  return {damage:round(hp-last),hp,t,casts,hits,changes,path,dash,held,travel:round(travel),player:round(field.hp),
    outcome:boss.dead?'처치':field.phase!=='play'?'쓰러짐':'미처치',gl:renderer.getContext().getError()}
}
