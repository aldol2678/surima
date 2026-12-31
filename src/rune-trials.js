// Isolated rehearsal. The field provides descriptions, never roots, actors or mana.
globalThis.RuneTrials = (() => {
  'use strict';
  const R = RuneRules, origin = {x:0, z:0}, dt = 1/60;
  const scenes = {
    surround: {title:'포위전', goal:'8마리 중 5마리 이상 적중 · 후방 1마리 포함', ticks:144,
      hint:'왕복 · 도착 · 마법진으로 돌아오는 순간에 내 주변을 덮어 보세요.'},
    chase: {title:'추격전', goal:'방어선 전에 3마리 모두 저지 · 각 피해 18 이상', ticks:240,
      hint:'직진 · 접근 · 지뢰로 적이 도착할 길목에 먼저 설치해 보세요.'},
    pierce: {title:'돌파전', goal:'5마리 중 4마리 이상 적중 · 마지막 깃발 포함', ticks:120,
      hint:'직진 · 도착 · 광선으로 첫 적을 겨누거나, 순간이동 · 도착 · 사슬로 깃발부터 노려 보세요.'},
    chain: {title:'원소 연쇄전', goal:'B로 A의 잔흔을 터뜨려 3마리 이상 반응 적중', after:240,
      hint:'불과 얼음으로 같은 위치에 순간이동 · 도착을 1초 간격으로 시도해 보세요.'},
    free: {title:'자유 실험전', goal:'표적과 환경을 바꿔 룬 효과 비교 · 승패 없음', after:360}
  };
  const profiles = ['fox','horn','spore','giant'], layouts = ['row','pack','ring'];
  const defaults = {profile:'fox', count:8, speed:1, layout:'pack', weather:0, mark:-1};
  const gaps = [30,60,120,300], charges = [.12,.5,.89,.9,1], speeds = [0,.5,1,2];
  function validate(env) {
    if (!Number.isInteger(env.count) || env.count<1 || env.count>32) return '수량은 1~32 사이의 정수로 정해 주세요.';
    if (!profiles.includes(env.profile)) return '알 수 없는 종류예요.';
    if (!layouts.includes(env.layout)) return '알 수 없는 배치예요.';
    if (!speeds.includes(env.speed)) return '속도는 0, 0.5, 1, 2배 중 선택해 주세요.';
    if (![0,1,2].includes(env.weather) || !Number.isInteger(env.mark) || env.mark < -1 || env.mark >= R.elements.length)
      return '환경과 선행 잔흔을 확인해 주세요.';
    return '';
  }
  function aimAt([x,z]) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw RangeError('조준 좌표 오류');
    const scale = Math.max(1,Math.hypot(x,z)/16);
    return [x/scale,z/scale];
  }
  const point = ([x,z]) => ({x,z});
  function settings(c) {
    const {scene} = c;
    if (!Object.hasOwn(scenes,scene)) throw RangeError('시험 종류 오류');
    const free = scene==='free', two = scene==='chain' || (free && !!c.b);
    const env = {...defaults,...(free ? c.env : {})};
    const error = validate(env);
    if (error) throw RangeError(error);
    const aim = aimAt(c.aim ?? (scene==='pierce' ? [5,0] : [9,0]));
    const gap = two ? c.gap ?? 60 : 0;
    if (two && !gaps.includes(gap)) throw RangeError('시전 간격 오류');
    function spell(r,q=1) {
      if (!Array.isArray(r) || !Number.isInteger(r[0]) || !R.elements[r[0]] || !R.valid(r.slice(1)) || !charges.includes(q))
        throw RangeError('룬과 충전량을 확인해 주세요.');
      return r.slice();
    }
    return {scene, env, aim, gap, a:spell(c.a,c.charge), charge:c.charge??1,
      ...(two ? {b:spell(c.b??c.a,c.chargeB), aimB:aimAt(c.aimB??aim), chargeB:c.chargeB??1} : {})};
  }
  function spawn({scene,env}) {
    const free = scene==='free', k = free ? FieldRules.KINDS[env.profile] : null;
    const count = free ? env.count : 8;
    const coords = scene==='chase' ? [[9,-.9],[10,0],[11,.9]] :
      scene==='pierce' ? [[5,0],[7,0],[9,0],[11,0],[13,0]] :
      scene==='chain' ? [[9,-1],[9,1],[10,0],[8,0]] :
      Array.from({length:count},(_,i)=>{
        if (free && env.layout==='row') return [count===1?9:3+12*i/(count-1),0];
        if (free && env.layout==='pack') {
          const w=Math.ceil(Math.sqrt(count)), row=Math.floor(i/w), cols=Math.min(w,count-row*w);
          return [9+(i%w-(cols-1)/2)*1.4,(row-(Math.ceil(count/w)-1)/2)*1.4];
        }
        const a=i*2*Math.PI/count, r=free?3.5:3.35;
        return [r*Math.cos(a),r*Math.sin(a)];
      });
    return coords.map(([x,z],id)=>({x,z,id,rad:k?.radius??.45, firm:k?.firm??1,
      speed:free ? k.speed*env.speed : scene==='surround' ? .85 : 0,
      rear:scene==='surround' && id>=3 && id<=5, flag:scene==='pierce' && id===4,
      burn:env.weather===2?1:0, kx:0,kz:0,slow:0,damage:0,flash:0}));
  }
  function move(s,f) {
    const t=dt*(f.slow>0?.32:1);
    if (s.c.scene==='chase') f.x-=2.4*t;
    if (f.speed) {
      const d=Math.hypot(f.x,f.z), stop=s.c.scene==='free'?1.5:1.65;
      if (d>stop) {
        const step=Math.min(f.speed*t,d-stop);
        f.x-=step*f.x/d;
        f.z-=step*f.z/d;
      }
    }
    f.x+=f.kx*dt; f.z+=f.kz*dt;
    s.push+=Math.hypot(f.kx,f.kz)*dt;
    f.kx*=.89; f.kz*=.89;
    s.slow+=Math.min(dt,f.slow);
    f.slow=Math.max(0,f.slow-dt);
  }
  function progress(s) {
    const n=s.hit.size, rear=s.foes.filter(f=>f.rear && f.damage>0).length;
    const stopped=s.foes.filter(f=>f.dead&&!f.leaked).length, leaked=s.foes.filter(f=>f.leaked).length;
    switch(s.c.scene) {
      case 'surround': return [n>=5 && rear>0, n+'마리 적중 · 후방 '+rear+'마리'];
      case 'chase': return [stopped===3, stopped+'마리 저지 · '+leaked+'마리 돌파'];
      case 'pierce': return [n>=4 && s.hit.has(4), n+'마리 적중 · 깃발 '+(s.hit.has(4)?'명중':'미적중')];
      case 'chain': return [s.reacted.size>=3, '반응 적중 '+s.reacted.size+'마리 · 목표 3마리'];
      case 'free': return [null,n+' / '+s.foes.length+'마리 적중'];
    }
  }
  function advice(s,win) {
    const {scene,a,b,charge,chargeB}=s.c;
    if (win) return scenes[scene].title+' 성공! 다른 형태로 같은 목표에 도전해 보세요.';
    if (scene==='free') return '같은 조합으로 수량을 바꿔 피해를 비교해 보세요.';
    for (const [slot,r,q] of [['A',a,charge],['B',b,chargeB]]) {
      if (!r || s.points.some(p=>p.ref===slot)) continue;
      if ([4,5].includes(r[2])) return '맑은 날에는 '+R.triggers[r[2]][0]+' 상태가 없어요. 발동 조건을 바꿔 보세요.';
      if (r[2]===6 && q<.9) return '완충이 발동하지 않았어요. 90% 이상 충전해 보세요.';
      return (b?slot+' ':'')+'룬이 펼쳐지지 않았어요. '+R.triggers[r[2]][1]+' 발동해요.';
    }
    if (scene==='chain') {
      if (s.reactions.size) return s.reacted.size ? '반응이 일부에만 닿았어요. B를 무리 가운데로 옮겨 보세요.' : '반응은 일어났지만 빗나갔어요. 두 조준점을 적 가까이 옮겨 보세요.';
      if (a[0]===b[0]) return '같은 원소끼리는 반응하지 않아요. B의 원소를 바꿔 보세요.';
      if (!R.pair(a[0],b[0])) return '이 원소 쌍은 반응이 없어요. 도감의 다른 쌍을 골라 보세요.';
      const first=s.points.filter(p=>p.ref==='A'), second=s.points.filter(p=>p.ref==='B');
      if (second.at(-1).tick<first[0].tick) return 'B가 먼저 펼쳐졌어요. 시전 간격을 늘려 보세요.';
      if (second[0].tick-first.at(-1).tick>240) return 'B가 펼쳐지기 전에 잔흔이 사라졌어요. 간격을 줄여 보세요.';
      return '발동 지점이 멀어요. A의 잔흔 2.6m 안에 B를 펼쳐 보세요.';
    }
    if (scene==='surround') return s.foes.some(f=>f.rear&&f.damage) ?
      '앞쪽 적도 닿도록 범위를 넓혀 보세요.' : '뒤쪽 적을 놓쳤어요. 조준 방향을 옆으로 돌려 보세요.';
    if (scene==='chase') {
      if (a[3]===3 && !s.hit.size) return '지뢰가 적을 놓쳤어요. 방어선과 적 사이에 설치해 보세요.';
      return s.foes.some(f=>f.leaked) ? '방어선을 넘었어요. 더 일찍 발동하도록 조건을 바꿔 보세요.' : '피해가 부족해요. 한 마리당 18 이상을 노려 보세요.';
    }
    return s.hit.has(4) ? '앞줄을 더 맞히도록 시작점을 당겨 보세요.' : '마지막 깃발에 닿지 않았어요. 더 멀리 겨눠 보세요.';
  }
  function result(s) {
    const [win,summary]=progress(s), ids=set=>[...set].sort((a,b)=>a-b);
    return {win, summary, tip:advice(s,win), hit:ids(s.hit), firstTick:s.firstTick, damage:s.damage,
      refund:s.refund, net:s.cost-s.refund, slow:s.slow, push:s.push, reactions:[...s.reactions],
      reactionTargets:ids(s.reacted), reactionNames:[...s.names], leaked:s.foes.filter(f=>f.leaked).map(f=>f.id)};
  }
  function create(input,preview=false) {
    const c=settings(input), scene=scenes[c.scene];
    const s={c,tick:0,limit:scene.ticks??c.gap+scene.after,foes:spawn(c),points:[],paths:new Map(),fx:[],
      damage:0,refund:0,cost:0,push:0,slow:0,hit:new Set(),reacted:new Set(),names:new Set(),
      reactions:new Set(),firstTick:null,done:false,result:null};
    const world=s.world=R.create((kind,a,fx)=>{
      if (kind==='trigger') {
        const {x,z,e,dx,dz,ref,h}=a;
        s.points.push({x,z,e,dx,dz,ref,h,tick:s.tick});
        return;
      }
      if (kind==='miss') return;
      const reaction=kind==='reaction';
      if (reaction) s.reactions.add(fx.name);
      if (!preview) s.fx.push({x:a.x,z:a.z,e:a.e,h:reaction?-1:a.h,dx:a.dx,dz:a.dz,
        targets:a.h===5?fx.targets.map(({x,z})=>({x,z})):[],r:fx.r,tick:s.tick});
      s.refund+=fx.refund||0;
      fx.targets.forEach((f,i)=>{
        const damage=a.body*R.targetPower(kind,a,fx,i);
        if (!(damage>0)) return;
        s.firstTick??=s.tick;
        f.damage+=damage; s.damage+=damage; f.flash=s.tick+12;
        s.hit.add(f.id);
        if (reaction && a.ref==='B') {s.reacted.add(f.id);s.names.add(fx.name);}
        const d=R.dist(f,a), k=fx.push*f.firm;
        f.kx+=k*(d?(f.x-a.x)/d:a.dx); f.kz+=k*(d?(f.z-a.z)/d:a.dz);
        if (f.firm) f.slow=Math.max(f.slow,fx.slow);
        if (c.scene==='chase' && f.damage+1e-9>=18) f.dead=true;
      });
    });
    if (c.env.mark>=0) world.mark(point(c.aim),c.env.mark);
    function cast([e,...r],aim,q,ref) {
      s.cost+=R.fee(r);
      world.fire(origin,point(aim),r,e,60*(.35+.65*q),q,ref);
      if (preview) for (const a of world.shots) if (a.ref===ref) s.paths.set(a,{ref,e,points:[origin]});
    }
    function stop() {
      s.done=true; world.reset(); s.fx.length=0; s.paths.clear();
    }
    function step() {
      if (s.done) return;
      if (!s.tick) cast(c.a,c.aim,c.charge,'A');
      if (c.b && s.tick===c.gap) cast(c.b,c.aimB,c.chargeB,'B');
      s.tick++;
      for (const f of s.foes) if (!f.dead) move(s,f);
      const moving=preview && world.shots.slice();
      world.step(dt,origin,s.foes,()=>c.env.weather===1);
      if (preview) for (const a of moving) s.paths.get(a).points.push({x:a.x,z:a.z});
      if (c.scene==='chase') for (const f of s.foes) if (!f.dead && f.x<=2+1e-9) f.dead=f.leaked=true;
      while (s.fx.length && s.tick-s.fx[0].tick>30) s.fx.shift();
      if (s.tick===s.limit) {
        if (!preview) {s.result=result(s);stop();}
        else s.done=true;
      }
    }
    return Object.assign(s,{step,stop});
  }
  function forecast(input) {
    const sim=create(input,true);
    const foes=sim.foes.map(f=>({...f}));
    while (!sim.done && (sim.tick<=sim.c.gap || sim.world.shots.length)) sim.step();
    const paths=[...sim.paths.values()];
    sim.stop();
    return {foes,paths,points:sim.points,limit:sim.limit};
  }
  return {scenes,profiles,layouts,charges,gaps,speeds,defaults,settings,validate,create,forecast,aimAt,progress};
})();
