// Pure 2D footprints shared by the academy and the real field. Distances in metres, time in seconds.
(function (root) {
  'use strict';
  const elements = ['불','물','바람','흙','번개','얼음'];
  const colors = ['#ff8c5c','#68c6ff','#64edc0','#ffc66c','#c0a0ff','#adf3fb'];
  const moves = [
    ['직진','겨눈 지점까지 초당 13m로 이동',0],['추적','가까운 적을 찾아 방향을 수정',2],
    ['왕복','목표 지점에서 시전자에게 돌아옴',1],['공전','시전자 주위 3m 궤도를 한 바퀴',1],
    ['분열','세 갈래로 퍼짐 · 각 피해 40%',3],['부착','목표 부근 적에게 붙어 함께 이동',2],
    ['파동','좌우로 2.4m씩 두 번 굽이침',1],['순간이동','즉시 겨눈 자리에 도착',3]
  ];
  const triggers = [
    ['도착','이동을 마쳤을 때',0],['접촉','적이 1m 안에 닿을 때',0],
    ['시간차','시전 1.2초 뒤',0],['접근','적이 3m 안으로 들어올 때',1],
    ['젖음','3m 안에 젖은 적이 있을 때',0],['연소','3m 안에 불붙은 적이 있을 때',0],
    ['완충','90% 이상 충전 후 도착 · 룬 첫 적중 시 마력 1 회복',0],['잔흔','다른 시전의 잔흔과 겹칠 때',0]
  ];
  const forms = [
    ['광선','앞으로 8m 관통 · 폭 2.4m',3],['부채','전방 110° · 반경 5m',4],
    ['별비','반경 3.2m에 세 번 내려침',5],['지뢰','3초 대기 · 감지 2m · 중심 64%, 외곽 4m까지 32%',4],
    ['마법진','반경 3.6m에서 네 번 감속',5],['사슬','4m 이내의 적을 따라 최대 네 명 전이',5]
  ];
  // unordered pair, display name, additional damage, horizontal push, slow time, flavour
  const pairs = [
    [0,1,'끓는 안개',.30,7,0,'증기가 적을 밀어낸다'],[0,2,'불꽃 소용돌이',.35,-5,0,'주변을 빨아들인다'],
    [0,3,'용암 그물',.35,0,.8,'흐르는 돌이 발목을 잡는다'],[0,5,'열충격',.60,0,0,'온도 차로 단숨에 깨뜨린다'],
    [1,2,'물보라 폭풍',.22,9,0,'거센 물살이 밀쳐낸다'],[1,3,'진흙 수렁',.18,0,1.8,'진흙이 발을 붙든다'],
    [1,4,'뇌우',.48,0,.45,'찌릿한 물줄기가 발을 늦춘다'],[1,5,'빙판',.25,0,1.5,'살얼음에 발이 미끄러진다'],
    [2,3,'모래 회오리',.27,-7,.35,'모래 속으로 끌어당긴다'],[2,5,'칼바람',.32,5,.6,'서리가 밀어내고 늦춘다'],
    [3,4,'자철 폭풍',.40,-6,0,'중심으로 잡아당긴다'],[4,5,'벼락 서리',.38,0,1.1,'얼음 가시가 발을 묶는다']
  ];
  const pair = (a,b) => pairs.find(p=>p[0]===Math.min(a,b)&&p[1]===Math.max(a,b));
  const valid = r => r && [moves,triggers,forms].every((list,i)=>Number.isInteger(r[i])&&!!list[r[i]]) && Array.isArray(r)&&r.length===3;
  const fee = r => moves[r[0]][2]+triggers[r[1]][2]+forms[r[2]][2];
  const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const point = p => ({x:p.x,z:p.z});
  const active = f => !f.dead&&!f.hold;
  const reach = (p,f,r) => active(f)&&dist(p,f)<=r+(f.rad||0);
  function nearest(p, foes, max, ok=()=>true) {
    let best=null, d=Infinity;
    for (const f of foes) if (reach(p,f,max)&&ok(f)&&dist(p,f)<d) {best=f;d=dist(p,f);}
    return best;
  }
  // Multipliers are resolved before knockback, with the same target ordering in the lab and field.
  const mine={sensor:2,blast:4,inner:.64,outer:.32,life:3};
  function targetPower(kind,a,fx,i) {
    if(kind!=='pulse')return fx.power;
    if(a.h===5)return fx.power*.78**i;
    if(a.h===3&&dist(a,fx.targets[i])>mine.sensor)return mine.outer;
    return fx.power;
  }
  function create(emit) {
    let seq=0;
    const shots=[], areas=[], marks=[];
    function cap(list,n,item) { if(list.length>=n) list.shift(); list.push(item); }
    function mark(p,e,id=0) { cap(marks,12,{...point(p),e,id,t:4}); }
    function fire(origin,aim,r,e,body,charge,ref) {
      if(!valid(r)||!elements[e]||!Number.isFinite(body)||body<=0) return false;
      const [m,g,h]=r, id=++seq, shared={refunded:false,announced:false}, len=Math.min(16,dist(origin,aim)), a=Math.atan2(aim.z-origin.z,aim.x-origin.x);
      for(const [branch,turn] of (m===4?[-.28,0,.28]:[0]).entries()){
        const dx=Math.cos(a+turn),dz=Math.sin(a+turn),start=point(origin);
        cap(shots,18,{...start,start,dx,dz,len,m,g,h,e,id,branch,ref,shared,charge,t:0,body:body*(m===4?.4:1),
          end:{x:start.x+len*dx,z:start.z+len*dz}});
      }
      return true;
    }
    function move(s,dt,me,foes) {
      const progress=Math.min(1,s.t*13/Math.max(.01,s.len)), p=s.m===2?Math.min(1,(s.t*13-s.len)/Math.max(.01,s.len)):progress;
      if(s.m===1) {
        const goal=nearest(s,foes,10)||s.end, d=dist(s,goal), f=Math.min(1,dt*13/(d||.001));
        if(d>.01){s.dx=(goal.x-s.x)/d;s.dz=(goal.z-s.z)/d;}
        s.x+=(goal.x-s.x)*f;s.z+=(goal.z-s.z)*f;
        return d<.65||f===1;
      }
      if(s.m===3) {
        const a=Math.atan2(s.dz,s.dx)+Math.PI*2*Math.min(1,s.t/1.6);
        s.x=me.x+3*Math.cos(a);s.z=me.z+3*Math.sin(a);return s.t>=1.6;
      }
      if(s.m===2&&p>=0) {
        s.x=s.end.x+(me.x-s.end.x)*p;s.z=s.end.z+(me.z-s.end.z)*p;
        return p>=1;
      }
      if(s.m===7) { Object.assign(s,s.end);return true; }
      const w=s.m===6?Math.sin(progress*4*Math.PI)*2.4:0;
      s.x=s.start.x+s.dx*s.len*progress-s.dz*w;s.z=s.start.z+s.dz*s.len*progress+s.dx*w;
      if(s.m===5&&progress===1){
        if(!s.anchor) s.anchor=nearest(s,foes,4);
        if(s.anchor&&active(s.anchor)&&foes.includes(s.anchor)) Object.assign(s,point(s.anchor));
      }
      return progress>=1;
    }
    function release(s,foes) {
      const a={...s,life:0,n:0};
      if(s.m===2&&s.t*13>=s.len){a.dx*=-1;a.dz*=-1;}
      emit('trigger',a);
      const prev=nearest(s,marks,2.6,p=>p.id!==s.id&&pair(p.e,s.e));
      if(prev) {
        marks.splice(marks.indexOf(prev),1);
        const rule=pair(prev.e,s.e);
        const targets=foes.filter(f=>reach(s,f,4));
        emit('reaction',a,{name:rule[2],r:4,targets,power:rule[3],push:rule[4],slow:rule[5]});
      }
      mark(s,s.e,s.id);
      cap(areas,18,a);
    }
    function pulse(a,foes) {
      const h=a.h;
      if(h===3&&!nearest(a,foes,mine.sensor)) return a.life>=mine.life;
      if(a.n>0&&a.life<a.n*(h===2?.34:.55)) return false;
      const r=[8,5,3.2,mine.blast,3.6,4][h], targets=[];
      if(h===5) {
        let last=a;
        for(let i=0;i<4;i++) {
          const next=nearest(last,foes,r,f=>!targets.includes(f));
          if(!next) break;
          targets.push(next);last=next;
        }
      } else for(const f of foes) {
        if(!active(f)) continue;
        const x=f.x-a.x,z=f.z-a.z, front=x*a.dx+z*a.dz, side=x*a.dz-z*a.dx, pad=f.rad||0;
        if(h===0 ? front>=-pad&&front<=r+pad&&Math.abs(side)<=1.2+pad :
          reach(a,f,r)&&(h!==1||front+pad>=Math.hypot(x,z)*.57358)) targets.push(f);
      }
      const refund=a.g===6&&targets.length&&!a.shared.refunded?1:0;
      if(refund)a.shared.refunded=true;
      emit('pulse',a,{r,targets,refund,power:[.58,.46,.20,mine.inner,.13,.45][h],push:h===3?5:0,slow:h===4?.6:0});
      return ++a.n>=(h===2?3:h===4?4:1);
    }
    function step(dt,me,foes,wet) {
      if(!(dt>0)) return;
      for(let i=marks.length-1;i>=0;i--) if((marks[i].t-=dt)<=0) marks.splice(i,1);
      for(const s of shots.slice()) {
        s.t+=dt;
        const x=s.x,z=s.z,done=move(s,dt,me,foes);
        if((s.m===3||s.m===6)&&(x!==s.x||z!==s.z)){
          s.travel??={dx:0,dz:0};
          s.travel.dx=s.x-x;s.travel.dz=s.z-z;
        }
        const fireNow= s.g===0?done:s.g===1?nearest(s,foes,1):s.g===2?s.t>=1.2:s.g===3?nearest(s,foes,3):
          s.g===4?nearest(s,foes,3,f=>wet(f)):s.g===5?nearest(s,foes,3,f=>f.burn>0):
          s.g===6?done&&s.charge>=.9:nearest(s,marks,2.6,p=>p.id!==s.id);
        if(fireNow||s.t>=3) {
          shots.splice(shots.indexOf(s),1);
          if(fireNow) release(s,foes);else emit('miss',s);
        }
      }
      for(let i=areas.length-1;i>=0;i--) {
        const a=areas[i];a.life+=dt;
        if(a.m===5&&a.anchor&&active(a.anchor)&&foes.includes(a.anchor))Object.assign(a,point(a.anchor));
        if(pulse(a,foes)) { if(!a.n) emit('miss',a);areas.splice(i,1); }
      }
    }
    function reset(){shots.length=areas.length=marks.length=0;}
    return {fire,mark,step,reset,shots,areas,marks};
  }
  const api={moves,triggers,forms,elements,colors,pairs,pair,valid,fee,create,dist,mine,targetPower};
  root.RuneRules=api;
})(globalThis);
