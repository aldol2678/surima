import F from '../../src/field-rules.ts'
import Frost from '../../src/frost-rules.ts'
import Flame from '../../src/flame-rules.ts'
import {hooks,magic,setup} from './runtime.mjs'
import {arc} from './arc.mjs'
import {control,split,round,summary} from './measure.mjs'
import {profile,rules,revision,special,sid,spells,role} from './profiles.mjs'

const dt=1/60
const large=id=>[169,170,173].includes(id)
const status=['wet','burn','frozen','chill','daze','blind','root','thaw']
const point=({x,z})=>({x,z})
const dist=Frost.dist
export const route=(type,t,offset)=>{
  const s=t/60+offset
  if(type==='move') return {x:6*Math.sin(s*1.1),z:133+2*Math.cos(s)}
  // 6 second cycle. Telegraph, 14 m/s charge, turn, return.
  const u=s%6
  return {x:2*Math.sin(s),z:137-14*Math.min(1,Math.max(0,u-1),Math.max(0,(5-u)/3))}
}

export function battle(spec) {
  const previous=Math.random
  Math.random=F.rng(spec.seed)
  try {return simulate(spec)}
  finally { Math.random=previous }
}
function simulate({caseId,seed,slots,circle=9,gear='',count=1,spread=false,motion='still',
  terrain='dry',ticks=1800,hp=2000,once=false,sequence,early=false,reaction=0,path='',startAt=0,replay=null}) {
  if(slots.some(id=>special.includes(id))) throw Error('필드 전용 입력은 field.mjs에서 실행')
  const g=profile(slots,circle,gear,reaction,path),boss=motion!=='still'
  const {a,pos,air,run,field,targets,plans,rng,view}=setup(g,seed,count,boss,hp,spread,terrain)
  const offset=6*rng(), actions=[], scheduled=new Map(), initial=targets.map(f=>[f.id,f.kind,f.x,f.z,hp])
  const order=sequence||slots
  const m={requests:0,casts:0,failures:0,mp:0,regen:0,killMana:0,hits:0,damage:0,excess:0,
    burn:0,hasteTicks:0,controlTicks:0,immuneTicks:0,markTicks:0,slowTicks:0,wetTicks:0,thawTicks:0,
    heal:0,overheal:0,travel:0,avoided:0,blocked:0,impulse:0,overlap:0,misses:0,
    skyTicks:0,enemyRegen:0,lastKill:null}
  let t=0, mp=a.mana, ready=0, pending=null, index=0, busy=0, reason='', rainUntil=0
  const log=(...ev)=>actions.push([t,...ev])
  const after=(delay,fn)=>{
    if(!scheduled.has(t+delay))scheduled.set(t+delay,[])
    scheduled.get(t+delay).push(fn)
  }
  const live=()=>targets.filter(f=>!f.dead&&!f.hold)
  const seen=new WeakMap()
  const direct=(f,n,id,cast)=>{
    if(f.dead||f.hold) return
    const skill=spells[sid(id)]
    const plan={skill,prop:FrostFlame.property(skill),ff:id,form:skill.form}
    const factor=air.power(CR.PROPS[plan.prop].els)*hooks.multiplier(f,{plan},f)
    if(!seen.has(cast))seen.set(cast,new Set())
    if(seen.get(cast).has(f))m.overlap++
    seen.get(cast).add(f)
    run.wound(f,n*factor,'craft',0,0,0)
  }
  const env={
    foes:live,boss:f=>F.KINDS[f.kind].firm===0,clear:()=>true,water:()=>terrain==='creek',
    caster:()=>pos, radius:f=>F.KINDS[f.kind].radius,hit:direct,
    push(f,x,z){if(!boss){f.x+=x;f.z+=z;m.impulse+=Math.hypot(x,z)}},
    step(x,z){pos.x+=x;pos.z+=z;m.travel+=Math.hypot(x,z)},
    cold(f,react){
      if(react&&!boss)field.struck(f,'ice')
      else f.chill=Math.max(f.chill||0,3*(1+a.mastery*.005))
    },
    burn:f=>field.struck(f,'fire'),
    interrupt:f=>!boss&&f.act==='windup'&&field.dazed(f,.4),fx:()=>{}
  }
  const ice=Frost.create(env),fire=Flame.create(env)
  FrostFlame.contact=ice.contact
  field.io.spellWet=fire.wet
  field.io.rain=()=>t<rainUntil
  view.pour=()=>{rainUntil=t+180;log('소나기',rainUntil)}
  view.tell=why=>{reason=why}
  for(const f of targets) {
    if(terrain==='wet'||terrain==='frozen')field.struck(f,'water')
    if(terrain==='burn')field.struck(f,'fire')
    if(terrain==='frozen')field.struck(f,'ice')
  }

  // One contact surrogate for legacy trajectories. Actual hurt, falloff, response and pulse.
  function legacy(plan,spot,foe) {
    const cast={plan,c:1,body:CR.bodyAt(plan,1)}
    const r=CR.radiusAt(plan.radius,1)
    const at=plan.homing?point(foe):spot
    const before=targets.map(f=>f.hp)
    const n=run.hurt(at.x,.5,at.z,r,cast.body,'craft',plan.push,null,{
      lift:plan.lift,mult:f=>air.power(CR.PROPS[plan.prop].els)*hooks.multiplier(f,cast,at)})
    if(cast.body>0 && !targets.some((f,i)=>f.hp<before[i]))m.misses++
    targets.forEach((f,i)=>{
      if(f.dead||f.hp>=before[i])return
      const wet=f.wet>0
      field.struck(f,plan.prop)
      field.react(f,plan,cast,wet)
    })
    const healing=role(plan.skill)==='회복'
    const old=field.hp
    hooks.contact(cast,at,n)
    if(healing){
      m.heal+=field.hp-old
      m.overheal+=Math.max(0,5+2*plan.skill.circle-(field.hp-old))
      log('회복',round(field.hp-old),round(field.hp))
    }
    for(const f of targets) {
      m.impulse+=Math.hypot(f.kx,f.ky,f.kz)
      f.kx=f.ky=f.kz=0
    }
  }
  function cast(p) {
    const id=p.id,ff=p.ff, all=live()
    const foe=(ff===192?all.find(f=>fire.mark(f)==='ember'):null)||all[0]
    if(!foe)return '표적 없음'
    const from=point(pos),target=point(foe),d=dist(from,target)||1
    const dir={x:(target.x-from.x)/d,z:(target.z-from.z)/d}
    const reach=({168:10,170:18,172:14,173:22,180:16,188:14,189:16,190:16,191:18,195:18,196:18})[ff]
    const at=reach&&d>reach?{x:from.x+dir.x*reach,z:from.z+dir.z*reach}:target
    const aim={id:ff,from,at,dir,target:foe,damage:p.damage,side:1}
    const engine=ff>180?fire:ice
    if(mp+1e-8<p.mana)return '마력 부족'
    if(ff) {
      if(large(ff)&&busy>t)return '대형 빙결 연출 중'
      if([170,173].includes(ff)&&d<2)return '최소 거리'
      const why=engine.check(aim)
      if(why)return why
    }
    if(!hooks.canCast(p))return reason||'잠금'
    const shot={spot:new THREE.Vector3(at.x,0,at.z)}
    mp-=p.mana
    m.mp+=p.mana
    m.casts++
    const regular=hooks.onCast(p,1,shot)
    log('확정',id,p.mana,round(mp),round(hooks.readyIn(p)))
    if(ff){
      if(large(ff))busy=t+390
      engine.cast(aim,large(ff)?arc(aim,seed):undefined)
      if(ff===196&&early)after(21,()=>{fire.trigger();log('조기 기폭',id)})
      if(ff===167||ff===183) {
        // Identical incoming circle centred on the starting point, radius 2 m.
        after(15,()=>{if(dist(pos,from)>2)m.avoided++})
      }
    } else if(regular) {
      let spot=point(shot.spot)
      const bolt=p.form==='bolt'||p.form==='blade'
      if(bolt && terrain==='gale'){
        const b=air.bend(dir)
        spot={x:from.x+d*b.x,z:from.z+d*b.z}
      }
      after(bolt?Math.max(1,Math.ceil(d*60/24)):1,()=>legacy(p,spot,foe))
    }
    if(role(p.skill)==='방어')after(12,()=>{
      const shot={kind:'spore',x:from.x+dir.x*2,z:from.z+dir.z*2,y:1.1,r:.55,damage:11,owner:foe}
      if(ff===168?ice.block(shot,at.x+dir.x,at.z+dir.z):hooks.gearBlock(shot)){
        m.blocked+=shot.damage
        log('피격 감소',shot.damage)
      }
    })
    ready=t+Math.max(ff===185?45:ff===181?24:0,Math.ceil((ff?(large(ff)?.6:.12):CR.REST*p.cast)*60))
    return ''
  }

  const states=targets.map(()=>''), ids=new Map(targets.map((f,i)=>[f,i]))
  const left=targets.map(()=>hp)
  let next=startAt
  function attempt(){
    // Timing counterfactual only. Try the observed releases, retaining model costs,
    // cooldowns, target checks and contact physics. Never copy observed damage.
    if(replay?.casts){
      const c=replay.casts[index]
      if(!c)return
      if(t===c.start){m.requests++;log('요청',c.id,c.end)}
      if(t===c.end){
        const p=plans[c.i]
        if(p.id!==c.id)throw Error('실측 칸 불일치')
        const error=t<ready?'후딜':cast(p)
        if(error){m.failures++;log('실패',p.id,error)}
        index++
      }
      return
    }
    if(pending && pending.end<=t) {
      const p=pending.p, error=cast(p)
      if(error){
        m.failures++
        log('실패',p.id,error)
        ready=t+12
        // Confirm the field's five-second class warning by charging a second time.
        if(error.includes('원소의 길')){pending=null;return}
      }
      pending=null
      index++
    }
    if(pending || t<ready || t<next || once&&index>=order.length) return
    const p=plans[slots.indexOf(order[index%order.length])]
    const wait=hooks.readyIn(p)
    // Wait for the selected slot. Keep rotation order and full charge fixed.
    if(wait>0){
      log('대기',p.id,round(wait))
      next=t+Math.max(1,Math.ceil(wait*60-1e-7))
      return
    }
    m.requests++
    pending={p,end:t+Math.max(1,Math.ceil(p.cast*CR.CHARGE*60-1e-8))}
    log('요청',p.id,pending.end)
  }
  for(t=0;t<=ticks;t++) {
    if(boss){
      const f=targets[0]
      if(replay?.path){
        const [x,z]=replay.path[t]
        Object.assign(f,{x:pos.x+x,z:pos.z+z})
      }else Object.assign(f,route(motion,t,offset))
      f.hold=!replay?.vulnerable && motion==='dash' && (t/60+offset)%6<.25
      if(f.hold&&t<ticks)m.immuneTicks++
    }
    if(t){
      magic.tick(dt)
      air.step(dt,true)
      field.time=t*dt
      const regen=Math.min(a.mana-mp,field.manaRate()*dt)
      m.regen+=regen
      mp+=regen
      for(const f of targets)if(!f.dead){
        field.mind(f,dt)
        // Preview posts skip the normal AI timers.
        if(f.daze>0)f.daze=Math.max(0,f.daze-dt)
        if(f.root>0)f.root=Math.max(0,f.root-dt)
      }
      if(run.zones.length)run.zones=run.zones.filter(z=>(z.life-=dt)>0)
      ice.tick()
      fire.tick()
      if(hooks.gearSpeed()>1)m.hasteTicks++
      if(air.sky!=='clear'||t<rainUntil)m.skyTicks++
    }
    if(scheduled.has(t))for(const fn of scheduled.get(t))fn()
    if((t<ticks||pending||replay?.casts)&&targets.some(f=>!f.dead))attempt()
    for(const e of run.events) {
      if(!['hurt','die'].includes(e.type))continue
      const i=ids.get(e.foe)
      const [net,extra]=split(left[i],e.damage)
      left[i]-=net
      m.damage+=net
      m.excess+=extra
      m.hits++
      if(e.cause==='burn')m.burn+=net
      log('적중',e.foe.id,round(net),round(extra),e.cause)
      if(e.type==='die'){
        m.lastKill=t
        const gain=Math.min(a.mana-mp,F.MANA.kill)
        mp+=gain
        m.killMana+=gain
        log('처치',e.foe.id)
      }
    }
    run.events.length=0
    for(let i=0;i<targets.length;i++){
      const f=targets[i]
      if(f.dead)continue
      const mark=fire.mark(f)||(ice.state().mark===f?'seal':'')
      const slow=ice.slow(f)<1||run.zones.some(z=>dist(z,f)<=z.r+F.KINDS[f.kind].radius)
      if(t<ticks){
        if(!f.hold&&control(f,slow))m.controlTicks++
        if(mark)m.markTicks++
        if(slow)m.slowTicks++
        if(f.wet>0)m.wetTicks++
        if(f.thaw>0)m.thawTicks++
      }
      const state=status.filter(k=>f[k]>0).concat(mark||[],slow?['zone']:[]).join('+')
      if(state!==states[i]){states[i]=state;log('상태',f.id,state||'만료')}
    }
    if(targets.every(f=>f.dead))break
  }
  if(pending){log('종료 전 미완료',pending.p.id);m.failures++}
  const metrics=summary(m,ticks,targets)
  const outcome=!m.casts?'실패':metrics.uncleared?'미처치':'처치'
  return {revision,caseId,seed,profile:{circle,job:g.job,branch:g.branch,reaction,level:rules.level(g).level},
    gear:g.equipped,slots,actions,targets:{initial,motion,offset:boss?offset:0,spread,resist:0},
    terrain,ticks,outcome,evidenceLevel:!boss&&plans.every(p=>p.ff)&&!spread?'공유 규칙':'근사 모형',metrics}
}
