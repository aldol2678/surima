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
  return {elements,spells,tuneNames,skills,origin,islands,columns,distance,wind,control,storm,
    profile,estimate,fresh,clean,powered};
})();
