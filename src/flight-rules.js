// Field flight uses the launch surface as zero. No level, class or circle input.
const FlightRules = (() => {
  const elements = ['바람','불','물','흙'];
  // pair, name, ignition, climb, cruise, hover, vertical speed, horizontal speed, load, tint
  const spells = [
    ['0','바람 날개',8,8,4,3,4,10,40,0x89ffe6],
    ['1','화염 추진',10,11,7,6,8,14,55,0xff9250],
    ['2','물방울',6,7,4,2,3,7,30,0x65caff],
    ['3','부유석',12,9,5,1,3,6,35,0xffc875],
    ['01','불새',15,13,8,7,9,22,70,0xff6151],
    ['02','구름 돛',10,7,3,3,2.5,12,45,0xc6eeff],
    ['03','돌깃',11,8,5,3,4,9,40,0xf0bc88],
    ['12','증기 분사',13,9,7,5,9,10,55,0xbedffd],
    ['13','화산탄',4,10,8,7,6,12,50,0xff7943],
    ['23','연잎 배',8,7,4,1.5,3.5,9,30,0xa1f98d]
  ].map(([pair,name,start,lift,go,stop,up,speed,load,color])=>
    ({pair,name,start,lift,go,stop,up,speed,load,color}));
  const tuneNames = ['균형','절약','과출력'];
  const skills = ['3m 위에서 2초 정지','표식에 5m 하강 착지','3초 안에 90° 선회','기류로 6m 오르기','18m 활공 후 착지','공중 시전 후 2초 유지'];
  const origin = {x:1.2,z:62,y:0,r:3,name:'들녘 출발대'};
  function isle(name,x,d,y,r) {
    return {name,x:origin.x+x,z:origin.z+Math.sqrt(d*d-x*x),y,r,d};
  }
  const islands = [isle('바람의 정원',0,42,12,8),isle('떠도는 광산',29,90,30,10),
    isle('무너진 천문대',-32,120,54,10),isle('바람 쉼터',-20,75,31,5)];
  const columns = [{x:-6,z:62,base:0,end:24},{x:17,z:145,base:0,end:29},
    {x:-13,z:133,base:0,end:32},{x:-24,z:148,base:25,end:55}];
  const distance = (p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const wind = p=>columns.find(w=>distance(p,w)<3.4 && p.y>=w.base-.5 && p.y<=w.end+.01);
  const control = mask=>40+skills.filter((_,i)=>mask&(1<<i)).length*10;
  const storm = p=>p.y>34 && p.z>135 && p.z<162;
  function profile(id,tune,c,cost=0,rough=false,extra=0) {
    const s=spells[id], [v,f,k]=[[1,1,0],[.85,.75,-10],[1.35,1.6,15]][tune];
    const load=s.load+k+(rough?(id===6?5:20):0)+extra;
    const scale=add=>Math.min(1,c/Math.max(10,load+add));
    const D=1-Math.max(0,Math.min(cost,30))/100;
    return {start:s.start*D,up:s.up*v*scale(20),speed:s.speed*v*scale(0),
      lift:s.lift*f*D,go:s.go*f*D,stop:s.stop*f*D,k:scale(0),rise:scale(20)};
  }
  const estimate=(p,i,windy)=>p.start+p.lift*Math.max(0,i.y-(windy?24:0))/p.up+p.go*i.d/p.speed+p.stop;
  function fresh(){return {v:1,id:-1,tune:0,mask:0,visited:0,anchor:-1,air:false,mp:100};}
  function clean(raw){
    const o=fresh();
    if (!raw || raw.v!==1) return o;
    for(const [k,lo,hi] of [['id',0,9],['tune',0,2],['mask',0,63],['visited',0,7],['anchor',0,3]])
      if(Number.isInteger(raw[k]) && raw[k]>=lo && raw[k]<=hi)o[k]=raw[k];
    if(o.id>=0 && Number.isFinite(raw.mp)){
      o.air=raw.air===true;
      o.mp=Math.min(148,Math.max(0,raw.mp));
    }
    if(o.id<0 || !(o.visited&(1<<o.anchor)) && o.anchor!==3)o.anchor=-1;
    return o;
  }
  // Cast movement only for the paid fraction of the frame. Remaining time is a glide.
  function powered(p,dt,mp,axis,throttle){
    let u=Math.max(0,axis),v=throttle;
    const denom=Math.max(1,u+v);u/=denom;v/=denom;
    const rate=p.lift*u+p.go*v+p.stop*Math.max(0,1-u-v);
    const t=Math.min(dt,mp/rate);
    return {t,dy:(axis<0?-4:p.up*u)*t,travel:p.speed*v*t,
      mp:Math.max(0,mp-rate*dt),brake:12*p.k};
  }
  // F3.5. An input belongs to the body that was active at press time.
  const jumpTime=.28, airTime=.18;
  const extent={r:.35,h:1.8};
  const magic={id:'magic',fly:true,...extent,step:powered};
  const broom={id:'broom',fly:false,...extent};
  function driver(mount){return mount||magic;}
  function transfer(current,next,velocity,allowed){
    if(current===next || !allowed || !next.fly)
      return {owner:current,velocity,ok:false};
    const size=Math.hypot(velocity.x,velocity.z);
    const k=Math.min(1,(next.maxSpeed??Infinity)/(size||1));
    return {owner:next,velocity:{x:k*velocity.x,z:k*velocity.z,y:velocity.y},ok:true};
  }
  function input(){
    let press=null;
    return {
      begin(id,body,origin,allowed){
        if(press)return false;
        press={id,body,origin,allowed,time:0,done:false,limit:origin==='ground'?jumpTime:airTime};
        return true;
      },
      step(dt,owner){
        if(!press||press.done)return null;
        if(press.body!==owner){press=null;return null;}
        const t=press.limit-press.time;
        press.time+=dt;
        if(t>dt+1e-9)return null;
        press.done=true;
        return {allow:press.allowed,after:Math.max(0,dt-t),origin:press.origin};
      },
      end(id,cancel=false){
        if(!press||press.id!==id)return null;
        const p=press;press=null;
        return cancel?'cancel':p.done?'release':p.origin;
      },
      cancel(){press=null;},
      get fraction(){return press?Math.min(1,press.time/press.limit):0;},
      get id(){return press?.id;}
    };
  }
  const hints=['처음 방향을 익히기 좋아요','짧고 빠르게 치솟아요','느리고 정밀하게 움직여요',
    '제자리에서 마력을 아껴요','직선 속도가 빠르고 제어가 어려워요','기류를 타고 멀리 가요',
    '난기류 속에서 안정적이에요','순간 상승에 강해요','가볍게 뜨지만 유지 비용이 높아요','적은 마력으로 오래 날아요'];
  function recipe(els){
    if(!Array.isArray(els)||!els.length||els.length>2)return -1;
    const ids=els.map(x=>['wind','fire','water','earth'].indexOf(x));
    if(ids.includes(-1))return -1;
    const pair=[...new Set(ids)].sort().join('');
    return spells.findIndex(s=>s.pair===pair);
  }
  function load(v2,v1){
    const valid=x=>x && Number.isInteger(x.id)&&x.id>=0&&x.id<spells.length &&
      Number.isInteger(x.tune)&&x.tune>=0&&x.tune<=2 && Number.isFinite(x.mp);
    const modern=v2?.v===2&&valid(v2);
    const raw=modern?v2:v1?.v===1?v1:null;
    const o=clean(raw && {...raw,v:1});
    if(o.id<0)o.id=0;
    const tunes=spells.map((_,i)=>modern&&[0,1,2].includes(raw.tunes?.[i])?raw.tunes[i]:i===9?1:0);
    tunes[o.id]=o.tune;
    return {...o,v:2,tunes,off:raw?.off===true,learned:modern&&raw.learned===true};
  }
  function landing(p,q,speed,spin,brake){
    if(!q||p.y<q.y-.02||p.y>q.y+2)return false;
    const d=speed*speed/(2*brake);
    return distance(p,q)<q.r-.45 && distance({x:p.x-Math.sin(spin)*d,z:p.z-Math.cos(spin)*d},q)<q.r-.45;
  }
  function projected(p,q){
    const h=jumpTime*(6.93-10*jumpTime);
    return estimate(p,q,false)-Math.min(h,q.y)*p.lift/p.up;
  }
  return {driver,broom,transfer,input,hints,recipe,load,landing,projected,elements,spells,tuneNames,skills,origin,islands,columns,distance,wind,control,storm,
    profile,estimate,fresh,clean,powered};
})();
