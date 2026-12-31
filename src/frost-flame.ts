// 필드와 시험이 공유하는 주문 입력. spellId는 성장표의 영구 ID 끝 세 자리다.
import Frost from './frost-rules.ts';
import Flame from './flame-rules.ts';
import IceView from './frost-view.ts';
import FireView from './flame-view.ts';
import type {Aim, Point} from './frost-rules.ts';

const {point,dist}=Frost;
// 준비한 주문과 지연 타격이 같은 속성을 쓴다. 블리자드의 얼음·바람도 공방 조합표를 따른다.
const property=(skill:{elements:string[]})=>CR.mixOf(skill.elements)??skill.elements[0];
const large=(id:number)=>id===169||id===170||id===173;
const lock=[166,176,177,178,179,182,184,186,187,192,194];
const area:Record<number,number>={168:10,170:18,172:14,173:22,180:16,188:14,189:16,190:16,191:18,195:18,196:18};
const radius:Record<number,number>={168:2.5,169:3.35,170:3.5,172:2.5,173:5.5,180:6,182:2.5,188:5,189:4,190:6,191:8,192:2.5,194:3,195:6,196:5};
const reach=(id:number)=>area[id]??({171:10,174:16,185:14,193:12} as Record<number,number>)[id]??
  (lock.includes(id)&&id!==176&&id!==179?16:18);
const label=['직선 18m','잠금 16m · 0.2초 후','후퇴 3m · 감속 해제','폭 5m · 3초','전방 18m · 5회','반경 3.5m · 사슬 감속',
  '전방 10m · 폭 5m','반경 2.5m · 8초','반경 5.5m · 2회','전방 16m · 폭 6m','전방 18m · 세 능선',
  '잠금 18m · 8초','준비 중인 적 16m','낙인 16m · 이웃 5m','후퇴 중인 적 18m','반경 6m · 5초',
  '직선 18m · 불씨 8초','반경 2.5m','횡이동 3m · 연소 해제','잠금 16m · 연소 2.4초','부채 14m · 70°','잠금 16m · 1개',
  '이웃 5m','길이 10m · 10초','반경 4m · 5명','양쪽 6m · 폭발 3m','반경 8m · 8명',
  '6초 후 반경 2.5m','전방 12m · 폭 3m','심지 둘 · 반경 3m','흡수 6m · 폭발 3m','반경 5m · 재입력 220'];
function describe(id:number) {return label[id-165];}
function aim(id:number,from:Point,at:Point,target:any,damage:number,side:1|-1=1):Aim {
  const l=dist(from,at)||1;
  return {id,from:point(from),at:point(at),dir:{x:(at.x-from.x)/l,z:(at.z-from.z)/l},target,damage,side};
}

function trial(list:any[],event:(type:string,f:any,id:number)=>void){
  const foes=()=>list.filter(f=>!f.dead);
  let lastHitId=0;
  const common={
    foes,clear:()=>true,water:()=>false,boss:(f:any)=>!!f.boss,radius:()=>.55,step:()=>{},burn:()=>{},
    hit:(f:any,_n:number,id:number)=>{lastHitId=id;event('hit',f,id);},
    push:(f:any,x:number,z:number)=>{f.x+=x;f.z+=z;event('push',f,fireTrial?193:171);},
    fx:(id:any)=>{if(id===172 && snowSet) event('snow',list[0],id);},
    cold:(f:any,react:boolean)=>{
      if(react && !f.thaw && !f.boss && (f.wet>0||f.nip>.5)){
        f.wet=0;f.frozen=1.8;f.thaw=6.8;event('freeze',f,lastHitId);
      }
      f.chill=3;
    },
    interrupt:(f:any)=>{if(f.act!=='windup')return false; f.act='rest';event('interrupt',f,177);return true;}
  };
  let fireTrial=false,snowSet=false;
  const ice=Frost.create(common), fire=Flame.create(common);
  function cast(id:number,from:Point,at:Point,target?:any) {
    const a=aim(id,from,at,target,Growth.data.spells.find((s:any)=>s.id==='s'+id)?.damage||0);
    if(area[id] && dist(from,at)>reach(id))return '사거리를 벗어났어요.';
    fireTrial=id>180;
    const err=fireTrial?fire.check(a):ice.check(a);
    if(err)return err;
    if(fireTrial)fire.cast(a);
    else {if(id===172)snowSet=false;ice.cast(a);if(id===172)snowSet=true;}
    return '';
  }
  function tick(){
    for(const f of foes()){
      f.nip=f.chill>0?((f.nip||0)*60+1)/60:0;
      for(const key of ['frozen','thaw','chill'])f[key]=Math.max(0,(f[key]||0)-1/60);
    }
    ice.tick();fire.tick();
  }
  return {cast,tick,mark:fire.mark,seed:fire.seed};
}

const boss=(f:any)=>!!f.mill||InvasionRules.KINDS[f.kind]?.firm===0||f.kind==='giant'||f.kind===FieldRules.FOREST_BOSS.key;
const eligible=(f:any)=>!f.dead&&!f.hold&&f.hp>0&&dist(player.pos,f)<45;
const foes=()=>run.foes.filter(eligible);
const clear=(a:Point,b:Point)=>FieldView.spellSight(a,b);
const water=(a:Point,b:Point)=>FieldView.spellWater(a,b);
function push(f:any,dx:number,dz:number) {
  if(boss(f)||f.dead)return;
  const n=Math.ceil(Math.hypot(dx,dz)/.2);
  for(let i=0;i<n;i++){
    const to={x:f.x+dx/n,z:f.z+dz/n};
    if(!clear(f,to)||Math.abs(FieldView.low(to.x,to.z)-FieldView.low(f.x,f.z))>.48)break;
    FieldView.field.move(f,dx/n,0,dz/n);
  }
}
function session(){
  const field=FieldView.field, casts=new WeakMap<object,any>();
  const env={
    foes,boss,clear,water,push,
    hit(f:any,n:number,id:number,a:object){
      if(n<=0||f.dead||f.hold)return;
      let cast=casts.get(a);
      if(!cast){
        const skill=Growth.data.spells.find((s:any)=>s.id==='s'+id);
        cast={plan:{skill,ff:id,prop:property(skill),form:skill.form}};
        casts.set(a,cast);
      }
      const power=FieldView.weak(f,cast.plan.prop)*Growth.multiplier(f,cast,f);
      FieldView.watch(cast,()=>run.wound(f,n*power,'craft',0,0,0));
    },
    step:(x:number,z:number)=>{slide={x:x/12,z:z/12,left:12};},
  };
  const ice=Frost.create({...env,
    caster:()=>player.pos, radius:f=>InvasionRules.KINDS[f.kind].radius, fx:IceView.fx,
    cold(f,react){
      if(react&&!boss(f))field.struck(f,'ice');
      else f.chill=Math.max(f.chill||0,3*(1+Growth.stats().mastery*.005));
      FieldView.struckBy(f,'ice');
    },
    step(x,z){field.drag=1; field.frostStep=.2; env.step(x,z);},
    interrupt:f=>!boss(f)&&f.act==='windup'&&field.dazed(f,.4)
  });
  const fire=Flame.create({...env,fx:FireView.fx,
    burn(f){field.struck(f,'fire');FieldView.struckBy(f,'fire');},
    step(x,z){field.burn=0;env.step(x,z);}
  });
  return {ice,fire,field,key:owner()};
}
let current:ReturnType<typeof session>|null=null, balance=0, slide:{x:number,z:number,left:number}|null=null;
const owner=()=>{const g=Growth.state();return g.job+'/'+g.branch+'/'+(FieldView.field.practice?.key||'');};
function reset(){
  cancelPrime();
  ArcField.clear();FireView.reset();IceView.reset();
  current=null;slide=null;balance=0;held=null;prepared=0;
}
function dispose(){
  closePreview();
  reset();
  FireView.dispose();IceView.dispose();
}
function valid(){
  const f=FieldView.field;
  if(!f||f.phase!=='play'||!run||f.inVillage&&!f.practice||FieldView.inTower()||f.hp<=0)return false;
  return true;
}
function tick(dt:number){
  // 누르는 순간에 전부 만들지 않고, 차지 중에는 그리지 않는 틱에서도 한 단계만 진행한다.
  if(charging&&held?.ff&&playing&&valid())prime(held.ff);
  if(!current)return;
  if(!valid()||current.field!==FieldView.field||current.key!==owner()){reset();return;}
  if(!playing||current.field.scene||dt<=0)return;
  balance+=dt*60;
  while(balance>=1-1e-8){
    balance-=1;
    if(slide){
      if(current.field.frozen>0||!FieldView.spellStep(slide.x,slide.z)||!--slide.left)slide=null;
    }
    current.ice.tick();current.fire.tick();
    IceView.tick();FireView.tick();
  }
}
function targetPlan(p:any) {
  const id=p.ff, from=point(player.pos), range=reach(id);
  const self=id===167||id===183, direct=lock.includes(id)||id===165||id===181;
  // 선·부채꼴은 땅을 겨눈 한 번의 광선으로 충분하다. 원형 조준선의 표적 고리와 고정 주문만 정밀 조준한다.
  const hit=direct||area[id]&&id!==168&&id!==188?FieldView.aimAt().foe:null;
  let target=hit&&eligible(hit)?hit:null, at=self?from:point(FieldView.spot({form:'erupt'}));
  if(self||dist(from,at)<.1)at={x:from.x-Math.sin(player.yaw)*range,z:from.z-Math.cos(player.yaw)*range};
  const a=aim(id,from,at,target,p.damage,keys.KeyA||joyVec.x<-.15?-1:1);
  if(direct) {
    // 직접 겨눈 적 우선. 빈 십자선은 전방의 유효한 표적만 좁게 보정한다.
    if(!target){
      const score=(f:any)=>Math.abs(Frost.side(a,f))/(dist(from,f)||1);
      const candidates=foes().filter((f:any)=>Frost.front(a,f)>0&&dist(from,f)<=range&&score(f)<.28&&clear(from,f));
      candidates.sort((u:any,v:any)=>score(u)-score(v)||dist(from,u)-dist(from,v)||u.id-v.id);
      target=candidates.find((f:any)=>{
        if(id>=177&&id<=179)return current?.ice.state().mark===f;
        const m=current?.fire.mark(f);
        return id===194?m==='fuse':id===182?!!m:[184,186,187,192].includes(id)?m==='ember':true;
      })||candidates[0]||null;
    }
    if(target)return aim(id,from,target,target,p.damage);
  }
  const d=area[id]?Math.min(range,dist(from,at)):range;
  a.at={x:from.x+a.dir.x*d,z:from.z+a.dir.z*d};
  return a;
}
let held:any=null, prepared=0, detail=-1, cancelIdle:(()=>void)|null=null;
function cancelPrime(){
  cancelIdle?.();
  cancelIdle=null;
}
function prime(id:number){
  if(gfx.particles!==detail){detail=gfx.particles;prepared=0;}
  if(id===prepared||ArcField.busy())return;
  if(large(id)&&!ArcField.prime(id))return;
  if(id>180)FireView.prepare();
  prepared=id;
}
// 화면을 건너뛴 프레임에는 셰이더 준비를 한 단계 진행한다. 모두 그리는 기기는 유휴 시간을 쓴다.
function prepare(p:any){
  if(!p?.ff||!valid()||document.hidden)return;
  cancelPrime();
  prime(p.ff);
}
// 선택한 주문 하나만 데운다. 퇴장·구역 변경 때 아직 안 돈 콜백도 취소한다.
function schedule(id:number){
  if(playing&&!charging&&!cancelIdle&&!ArcField.busy()&&(id!==prepared||detail!==gfx.particles)){
    const step=()=>{
      cancelIdle=null;
      if(!document.hidden&&playing&&!charging&&valid()&&Growth.state().bookSlots[craftSel]==='s'+id)prime(id);
    };
    if(typeof requestIdleCallback==='function'){
      const key=requestIdleCallback(budget=>{if(budget.timeRemaining()>2)step();else cancelIdle=null;});
      cancelIdle=()=>cancelIdleCallback(key);
    }else{
      const key=requestAnimationFrame(step);
      cancelIdle=()=>cancelAnimationFrame(key);
    }
  }
}
function begin(p:any){
  held=null;
  if(!p?.ff)return false;
  if (current&&(!valid()||current.key!==owner()))reset();
  if(p.ff===196&&current?.fire.heart()){
    if(valid()&&!FieldView.busy()&&!Growth.lockCircle(p))current.fire.trigger();
    return true;
  }
  cancelPrime();
  held=p;
  return false;
}
function commit(p:any,c:number){
  function fail(reason:string){FieldView.tell(reason,1.6);return false;}
  if(held&&held.skill.id!==p.skill.id)return fail('시전 도중 주문이 바뀌었어요.');
  held=null;
  if(!valid()||!playing||FieldView.busy()||p.skill.id!==Growth.state().bookSlots[craftSel])return fail('들판에서 움직일 수 있을 때 시전하세요.');
  if(craftRest>0||p.cast>0&&c<.999)return fail('고리가 다 찰 때까지 시전 버튼을 눌러 주세요.');
  if(current && (current.field!==FieldView.field||current.key!==owner()))reset();
  current??=session();
  const a=targetPlan(p),id=a.id;
  if(![a.dir.x,a.dir.z,a.at.x,a.at.z].every(Number.isFinite))return fail('조준점을 확인하세요.');
  if(area[id] && (!clear(a.from,a.at)||((id===170||id===173)&&dist(a.from,a.at)<2)))return fail('가까운 장애물이나 사거리를 확인하세요.');
  const why=id>180?current.fire.check(a):current.ice.check(a);
  if(why)return fail(why);
  if(large(id)&&ArcField.busy())return fail('큰 빙결 마법이 끝날 때까지 '+ArcField.busy().toFixed(1)+'초');
  if(!Growth.canCast(p))return false;
  const arc=large(id)?ArcField.begin(id,a.from,a.at,Math.atan2(a.dir.x,a.dir.z),Math.floor(Math.random()*2147483647)):null;
  if(large(id)&&!arc)return fail('빙결 효과를 준비하지 못했어요.');
  if(large(id))prepared=id;
  // 이후는 중간 입력이 끼어들지 않는 동기 처리. 준비 실패가 MP, 룬, 전직 이력을 바꾸지 않는다.
  const shot=FieldView.shot(p,1);
  mana-=p.mana;craftRest=large(id)?.6:.12;
  RuneField.cancel(); Growth.onCast(p,1,shot);
  if(id>180)current.fire.cast(a);else current.ice.cast(a,arc);
  return true;
}
function draw(p:any){
  if(!current&&!p?.ff){IceView.hide();return;}
  const aim=p?.ff&&valid()?targetPlan(p):null;
  if(aim&&aim.id>180)prime(aim.id);
  else if(aim&&large(aim.id))schedule(aim.id);
  IceView.draw(aim,current?.ice.state());
  FireView.draw();
}
const modes:Record<string,number[]>={glacier:[165,169,170,173],seal:[176,177,178,165],wildfire:[181,188,187,189],detonation:[185,192,194,196],ember:[181,182,184,186]};
let restorePreview:(()=>void)|null=null;
function closePreview(){
  restorePreview?.();
  restorePreview=null;
}
function quick(){
  if(!ffMode||!Object.hasOwn(modes,ffMode))return;
  const path=ffMode==='seal'?'rime-seal':ffMode==='ember'?'detonation':ffMode;
  if(!Growth.quick(path,modes[ffMode].map(id=>'s'+id)))throw Error('체험 자격을 만들지 못했습니다.');
  Growth.refresh(); pickCraft(0);mana=FieldView.maxMana();
  FieldView.previewGroup(ffMode);
  closePreview();
  const banner=document.createElement('button');
  banner.textContent='저장 안 됨 · 체험 종료 ×';
  const guide=document.getElementById('jn-card');
  const display=guide?.style.getPropertyValue('display'), priority=guide?.style.getPropertyPriority('display');
  guide?.style.setProperty('display','none','important');
  restorePreview=()=>{
    banner.onclick=null;
    banner.remove();
    if(display)guide?.style.setProperty('display',display,priority);
    else guide?.style.removeProperty('display');
  };
  banner.id='ff-exit';
  banner.style.cssText='position:fixed;top:calc(53px + env(safe-area-inset-top));right:8px;z-index:22;background:#132639ea;border:1px solid #dab562;border-radius:9px;color:#ffe7a5;padding:6px 10px;font:600 12px sans-serif';
  banner.onclick=()=>location.replace(location.pathname);
  document.body.append(banner);
}
export default {property,large,describe,radius,trial,tick,reset,dispose,prepare,begin,commit,draw,quick,
  contact:(at:Point,r:number)=>current?.ice.contact(at,r),
  wet:(f:any)=>current?.fire.wet(f),block:(s:any,x:number,z:number)=>current?.ice.block(s,x,z)??false,
  slow:(f:any)=>current?.ice.slow(f)??1,windup:(f:any,m:boolean)=>current?.ice.windup(f,m)??false,
  mark:(f:any)=>current?.fire.mark(f)??null};
