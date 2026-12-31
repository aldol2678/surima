// This same browser function is used by the original 15 witnesses and the expanded sample.
export function playPack({g,solo,reset=false}){
  if(reset){
    window.initialTargeting??={aimAt:FieldView.aimAt,spot:FieldView.spot}
    Object.assign(FieldView,window.initialTargeting)
    leaveInvasion()
    if(!Growth.quick('glacier',['s165','s166','s171','s172']))throw Error('격리 실패')
    __seed(37)
    if(!FieldView.enter()||!Growth.sandbox())throw Error('필드 진입')
    locked=playing=started=true
    FieldView.previewGroup('glacier')
    shake=0
    __T.frames(6)
  }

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
  if(!reset)__draw()
  return {casts,hits,damage:+hits.reduce((a,x)=>a+x[2],0).toFixed(5),gl:renderer.getContext().getError()}
}
