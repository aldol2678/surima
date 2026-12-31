// 전투 시간은 60Hz 정수 틱. 이동·피해는 필드에, 좌표와 상태 확인은 대여 시험과 공유한다.
export type Point = {x:number,z:number};
type Foe = any;
export type Aim = {id:number,from:Point,dir:Point,at:Point,target:Foe,damage:number,side:1|-1};
type Arc = {ticks:number[],covers(x:number,z:number,tick:number):boolean,advance(tick:number):void};
type Env = {
  caster?():Point, foes():Foe[], clear(a:Point,b:Point):boolean, boss(f:Foe):boolean, radius(f:Foe):number,
  hit(f:Foe,n:number,id:number,a:Aim):void, push(f:Foe,x:number,z:number):void,
  cold(f:Foe,react:boolean):void, interrupt(f:Foe):boolean, step(x:number,z:number):void,
  fx(id:number,a:Aim,at?:Point,to?:Point):void
};
const point = ({x,z}:Point) => ({x,z});
const dist = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
const front = (a:Aim,f:Point) => (f.x-a.from.x)*a.dir.x+(f.z-a.from.z)*a.dir.z;
const side = (a:Aim,f:Point) => (f.z-a.from.z)*a.dir.x-(f.x-a.from.x)*a.dir.z;
const retreating = (f:Foe) => f.kind==='fox' && f.act==='rest' && f.t>.35 ||
  f.kind==='horn' && f.act==='chase' && f.t<2.2 && f.retreating ||
  (f.kind==='fox'||f.kind==='horn') && f.act==='back';
function create(e:Env) {
  let time=0, snow:Aim|null=null, mirror:Aim|null=null, mark:Foe=null, bond:Foe=null;
  let wedge:Foe=null, chain:Aim|null=null, active:Arc|null=null;
  let until=0, linked=0, pinned=0, melt=0, crack=0, started=0;
  const chained=new Set<Foe>();
  const delayed:((age:number)=>boolean)[]=[];
  const palaces:{a:Aim,end:number,seen:Set<Foe>}[]=[];
  const live=(f:Foe)=>!!f && e.foes().includes(f);
  const near=(at:Point,r:number,keep:(f:Foe)=>boolean=()=>true)=>
    e.foes().filter(f=>dist(at,f)<=r && keep(f) && e.clear(at,f))
      .sort((a,b)=>dist(at,a)-dist(at,b)||a.id-b.id);
  const schedule=(duration:number,go:(age:number)=>void|boolean)=>{
    const start=time;
    delayed.push(age=>{const t=age-start; return !go(t) && t<duration;});
  };
  const neighbor=(f:Foe)=>near(f,5,o=>o!==f)[0];
  function check(a:Aim):string {
    const f=a.target;
    if ([166,176,177,178,179].includes(a.id) && (!live(f) || !e.clear(a.from,f) ||
        dist(a.from,f) > ([166,177,178].includes(a.id)?16:18))) return '사거리 안의 적을 겨누세요.';
    if ([177,178,179].includes(a.id) && mark!==f) return '먼저 서리 낙인을 새기세요.';
    if (a.id===177 && e.boss(f)) return '중단 면역 · 낙인 화살표로 방향만 확인하세요.';
    if (a.id===177 && f.act!=='windup') return '적이 공격을 준비할 때 고리를 닫으세요.';
    if (a.id===178 && !neighbor(f)) return '5m 안에 연결할 다른 적이 없어요.';
    if (a.id===179 && (e.boss(f)||!retreating(f))) return '물러나는 덤불여우나 뿔멧을 겨누세요.';
    return '';
  }
  function triggerSnow(covers:(p:Point)=>boolean) {
    if (!snow || !covers(snow.at)) return;
    const a=snow; snow=null;
    for (const f of near(a.at,2.5).slice(0,4)) e.cold(f,false);
    e.fx(172,a,a.at);
  }
  function cast(a:Aim, arc?:Arc) {
    const {id,from,dir,at,target:f,damage}=a;
    const seen=new Set<Foe>();
    const hit=(o:Foe,n=damage,ice?:boolean)=>{
      e.hit(o,n,id,a);
      if (!o.dead && ice!==undefined) e.cold(o,ice);
    };
    const lane=(p:Point,l:number,w:number)=>front(a,p)>=0 && front(a,p)<=l && Math.abs(side(a,p))<=w && e.clear(from,p);
    const move=(o:Foe,d:number)=>{if(!e.boss(o))e.push(o,-dir.z*d,dir.x*d);};
    if (arc) {
      active=arc; started=time;
      schedule(arc.ticks.at(-1)!,t=>{
        const i=arc.ticks.indexOf(t);
        if (i<0) return;
        const covers=(p:Point)=>arc.covers(p.x,p.z,t) && e.clear(id===169?from:at,p);
        if (!(id===170 && i===1)) triggerSnow(covers);
        if (id===170 && i===1) chain=a;
        if (id===170 && i===2) { chain=null; chained.clear(); }
        for (const o of near(id===169?from:at,20,covers).slice(0,id===170?3:6)) {
          if (id===169) {
            hit(o,damage/5,seen.has(o)?undefined:true);
            if (!seen.has(o) && !e.boss(o)) o.daze=Math.max(o.daze||0,.25);
            seen.add(o);
          } else if (id===170) {
            if (i===1) chained.add(o);
            else hit(o,[14,0,20,damage-34][i],i===3?undefined:false);
          } else hit(o,i===0?28:damage-28,i===0?false:undefined);
        }
      });
      return;
    }
    e.fx(id,a);
    switch (id) {
      case 165: case 179: {
        const d=id===165?.4:.5;
        schedule(Math.ceil(18/d),t=>{
          const hi=Math.min(18,t*d),lo=hi-d;
          const end={x:from.x+dir.x*hi,z:from.z+dir.z*hi};
          const o=near(from,18,p=> (id===165||p===f) && lane(p,18,e.radius(p)+.13) &&
            front(a,p)>=lo-e.radius(p) && front(a,p)<=hi+e.radius(p))[0];
          if (id===165) triggerSnow(p=>lane(p,18,.25)&&front(a,p)>=lo&&front(a,p)<=hi);
          if (o) {
            hit(o,damage,id===165?true:undefined);
            if (id===179 && !o.dead && o===mark && retreating(o) && !e.boss(o)) {wedge=o;pinned=time+240;}
            e.fx(id,a,o); return true;
          }
          if(!e.clear(from,end)) {e.fx(id,a,end);return true;}
        });
        break;
      }
      case 166:
        schedule(12,t=>{
          const caster=e.caster?.()||from;
          if(t===12 && live(f) && dist(caster,f)<=16 && e.clear(caster,f)){
            triggerSnow(p=>dist(p,f)<.9); hit(f,damage,true);
          }
        }); break;
      case 167: e.step(-3*dir.x,-3*dir.z); break;
      case 168: mirror=a; crack=time+180; break;
      case 171:
        schedule(60,t=>{
          const covers=(p:Point)=>lane(p,t/6,2.5)&&front(a,p)>=(t-1)/6;
          triggerSnow(covers);
          for(const o of near(from,11,p=>!seen.has(p)&&lane(p,10,2.5)&&
              front(a,p)-e.radius(p)<=t/6 && front(a,p)+e.radius(p)>=(t-1)/6).slice(0,4-seen.size)){
            seen.add(o); hit(o);
            if (!o.dead && !e.boss(o)) e.push(o,dir.x*3,dir.z*3);
          }
        }); break;
      case 172: snow=a; melt=time+480; break;
      case 174:
        schedule(27,t=>{
          if (t!==27) return;
          const covers=(p:Point)=>lane(p,16,3);
          triggerSnow(covers);
          for(const o of near(from,17,covers).slice(0,6)){
            const sign=Math.sign(side(a,o)) || (o.id%2?1:-1);
            hit(o); if (!o.dead) move(o,sign*3);
          }
        }); break;
      case 175:
        schedule(144,t=>{
          if (t%36) return;
          const center=[0,-3,3,0][t/36], last=t===144;
          const covers=(p:Point)=>lane(p,18,5) && (last||Math.abs(side(a,p)-center)<=2);
          triggerSnow(covers);
          for(const o of near(from,19,covers).slice(0,8)){
            if(last && (seen.has(o)||seen.size<8)){seen.add(o);hit(o,damage-60);}
            else if(!seen.has(o)&&seen.size<8){
              seen.add(o); hit(o,60,false);
              if(!o.dead) move(o,Math.max(-2,Math.min(2,-side(a,o))));
            }
          }
        }); break;
      case 176: mark=f; until=time+480; break;
      case 177: if(e.interrupt(f)) {mark=null;hit(f);} break;
      case 178: bond=[f,neighbor(f)]; linked=time+360; break;
      case 180: palaces.push({a,end:time+300,seen}); break;
    }
  }
  function windup(f:Foe,movement:boolean){
    if(e.boss(f)) return false;
    if(movement && wedge===f){wedge=null;return true;}
    for(const p of palaces){
      if (p.seen.has(f)||p.seen.size>=8||dist(f,p.a.at)>6||!e.clear(p.a.at,f)) continue;
      p.seen.add(f); e.fx(180,p.a,f); e.hit(f,p.a.damage,180,p.a); return true;
    }
    return false;
  }
  function block(s:Foe,ax:number,az:number){
    if(!mirror||!s.owner||e.boss(s.owner)) return false;
    const a=mirror, line=front(a,a.at), prev=front(a,{x:ax,z:az}),next=front(a,s);
    if(prev<line || next>line || prev===next) return false;
    const k=(prev-line)/(prev-next);
    if(Math.abs(side(a,{x:ax+(s.x-ax)*k,z:az+(s.z-az)*k}))>2.5+(s.r||0)) return false;
    mirror=null; e.fx(168,a,s);return true;
  }
  function tick(){
    time++;
    if(active){active.advance(time-started); if(time-started>=390)active=null;}
    if(melt<=time)snow=null;
    if(crack<=time)mirror=null;
    if(mark && (until<=time||!live(mark)))mark=null;
    if(wedge && (pinned<=time||!live(wedge)))wedge=null;
    while(palaces[0]?.end<=time)palaces.shift();
    for(let i=0;i<delayed.length;)if(delayed[i](time))i++;else delayed.splice(i,1);
    for(const f of chained)if(!live(f)||!chain||dist(f,chain.at)>3.5||!e.clear(f,chain.at))chained.delete(f);
    if(bond){
      const [a,b]=bond;
      if(linked<=time||!live(a)||!live(b)||dist(a,b)>5||!e.clear(a,b))bond=null;
      else if(a.frozen>0||b.frozen>0){e.cold(a.frozen>0?b:a,false);bond=null;}
    }
  }
  // 기존 얼음 주문의 실제 충돌 범위도 눈더미 중심을 덮을 수 있다.
  function contact(p:Point,r:number){triggerSnow(q=>dist(p,q)<=r && e.clear(p,q));}
  return {check,cast,tick,block,windup,contact,slow:(f:Foe)=>chained.has(f)?.65:1,
    state:()=>({snow,mirror,mark,bond,wedge,palaces,chained})};
}
export default {create,dist,front,side,point};
