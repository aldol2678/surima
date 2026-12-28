// F1–F3 preview. The player, camera and mana pool belong to the field.
// Persist only stable landing references, never airborne coordinates or combat rewards.
const Flight = (() => {
  const R=FlightRules, key='surima:flight-f123:v1';
  const $=id=>document.getElementById('sky-'+id);
  const pos=()=>({x:player.pos.x,y:player.pos.y-1.7,z:player.pos.z});
  const disk=(p,q)=>R.distance(p,q)<q.r;
  const above=p=>R.islands.find(i=>disk(p,i)&&p.y>=i.y-.02);
  const floor=p=>above(p)?.y ?? ground(p.x,p.z);
  const at=p=>R.islands.findIndex(i=>disk(p,i)&&Math.abs(i.y-p.y)<.02);
  const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
  const show=(node,txt)=>{if(node.textContent!==txt)node.textContent=txt;};
  let ground,land,state=R.fresh(),enabled=false,mode='',axis=0,drag=null,active=0;
  let autoPitch=null,launch=0,spin=0,airSpeed=0,clock=0,lastSave=0,stabilize=0,cast=null;
  let toast='',until=0,hover=null,turn=null,glide=0,thermal=0,peak=0;
  let goal=0,editable=false,resume=false,fromShop=false;
  function report(text,seconds=3){toast=text;until=clock+seconds;}
  function write(next){
    try{localStorage.setItem(key,JSON.stringify(next));return true;}
    catch{report('비행 기록 저장 실패 · 저장 공간을 확인하세요',5);return false;}
  }
  function save(){
    if(!enabled||state.id<0)return;
    state.mp=mana;state.air=!!mode||stabilize>0;
    write(state);lastSave=clock;
  }
  function releaseInput(){drag=null;axis=0;}
  function reset(){
    releaseInput();autoPitch=null;mode='';cast=hover=turn=null;glide=thermal=launch=stabilize=airSpeed=0;
    active=state.mask;peak=0;until=0;
  }
  function home(){
    if(!enabled)return;
    reset();state.anchor=-1;save();
  }
  function place(i,face){
    const p=i<0?R.origin:R.islands[i];
    player.pos.set(p.x,p.y+1.7,p.z);player.vel.set(0,0,0);
    player.onGround=true;player.yaw=face;player.pitch=i<0?.11:-.32;
  }
  function enter(low){
    ground=low;enabled=true;clock=0;lastSave=0;goal=0;
    try{state=R.clean(JSON.parse(localStorage.getItem(key)||'null'));}catch{state=R.fresh();}
    reset();init();
    if(!land)land=FlightLand.create(scene);
    else scene.add(land.group);
    if(state.id>=0 && (state.air || state.anchor>=0)){
      if(state.anchor>=0)place(state.anchor,0);
      else place(-1,Math.PI);
      mana=Math.min(FieldView.maxMana(),state.mp);
      stabilize=.5;goal=state.anchor>=0?-1:0;
      report('마지막 착륙 지점에서 다시 시작',4);
    }
    if(new URLSearchParams(location.search).get('flight')==='1' && state.id<0)
      report('비행 공방에서 바람을 발밑에 걸어 보세요',7);
  }
  function exit(){
    if(!enabled)return;
    document.body.classList.remove('is-flying');save();enabled=false;reset();scene.remove(land.group);
    $('hud').hidden=true;resume=false;if($('dialog').open)$('dialog').close();
  }
  const getCost=()=>Growth.stats()?.cost||0;
  function profile(extra=0){
    return R.profile(state.id,state.tune,R.control(active),getCost(),R.storm(pos()),extra);
  }
  function learn(i){
    if(state.mask&(1<<i))return;
    state.mask|=1<<i;report('익힌 기술 · '+R.skills[i]+'  /  착지 후 제어 +10');
    save();
  }
  function canAct(){
    return enabled && !FieldView.inTower() && playing && !shop.open && !Journey.busy && !Growth.busy && !FieldView.busy() &&
      !FieldView.field.practice && !cleave.on && !$('dialog').open;
  }
  function toggle(){
    if(!canAct())return;
    if(state.id<0){open();return;}
    if(FieldView.field.frozen>0)return;
    const p=pos(),w=R.wind(p);
    if(cleaveMode()){report('기본 주문을 선택한 뒤 이륙하세요');return;}
    if(FieldView.mounted()){report('빗자루에서 내린 뒤 비행하세요');return;}
    if(FieldView.field.inVillage || Math.hypot(p.x,p.z)<52){open();return;}
    if(mode==='power'||(!mode&&(w||(!player.onGround&&mana<=profile().start)))){

      mode='glide';glide=thermal=launch=0;
      report(w?'기류 상승 · 꼭대기에서 다시 눌러 비행':'활공 · 다시 누르면 동력 비행');
    }else{
      const cost=profile().start;
      if(mana<=cost){report('이륙에는 마력 '+cost.toFixed(1)+' 초과가 필요해요');return;}
      const roof=R.islands.some(i=>disk(p,i)&&p.y<i.y-1&&p.y+2.8>i.y-4);
      const check=physEngine.walk(p.x,p.y,p.z,0,1,0,.35,1.8,.02);
      if(roof||check[1]<p.y+.95){report('머리 위에 빈 공간이 필요해요');return;}
      mana-=cost;mode='power';launch=player.onGround?1:0;
      report(IS_TOUCH?'깃털을 위아래로 끌어 높이 조절':'Space 상승 · C 하강 · L 활공');
    }
    if(player.onGround){peak=p.y;airSpeed=0;spin=player.yaw;cast=null;}
    player.onGround=false;stabilize=0;FieldView.field.bridgeEntry=null;save();
  }
  function landOn(p,i){
    const speed=Math.abs(player.vel.y);
    if(mode==='glide'&&glide>=18)learn(4);
    if(peak-p.y>=5 && speed<=2.51 && [R.origin,...R.islands].some(q=>Math.abs(q.y-p.y)<.2&&R.distance(p,q)<=3))learn(1);
    const old=active;
    reset();player.vel.set(0,0,0);player.onGround=true;stabilize=.5;
    if(i>=0 && i<3)state.visited|=1<<i;
    if(i>=0){goal=-1;state.anchor=i;}
    else if(p.y<=ground(p.x,p.z)+.08){goal=0;state.anchor=-1;}
    const gain=R.control(active)-R.control(old);
    const loot=['풍향 리본 · 돌아갈 때 활공하세요','하늘 광석의 흔적을 기록했어요','망원경 너머 거대한 날개를 발견했어요','중간 착륙 · 동쪽 기류를 이용하세요'];
    report((i>=0?R.islands[i].name+' · '+loot[i]:'착지')+(gain?' · 제어 +'+gain:''),5);
    save();
  }
  function train(dt,p,air){
    peak=Math.max(peak,p.y);
    if(air>=3 && mode==='power'){
      if(!hover||R.distance(p,hover)>1.5||Math.abs(p.y-hover.y)>1.5)hover={...p,t:clock};
      if(clock-hover.t>=2)learn(0);
    }else hover=null;
    if(airSpeed>=4){
      if(!turn||clock-turn.t>3)turn={angle:spin,t:clock};
      if(Math.cos(spin-turn.angle)<=1e-6)learn(2);
    }else turn=null;
    if(cast){if(Math.abs(p.y-cast.y)>2)cast=null;else if(clock-cast.t>=2){learn(5);cast=null;}}
  }
  // Field attack areas are planar. During exploration, send practice shots to the halo only.
  function practice(plan){
    if(!sky())return false;
    if(!mode || !['bolt','blade'].includes(plan.form) || plan.skill){
      report('공중 탐험에서는 기본 탄과 칼날만 연습할 수 있어요');return true;
    }
    if(!Growth.canCast(plan))return true;
    mana-=plan.mana;craftRest=CR.REST*plan.cast;wandKick=1;
    cast={y:pos().y,t:clock};castBurst(1);report('공중 연습 시전 · 2초 동안 높이 유지');save();return true;
  }
  function move(dt,mx,mz,up,down){
    if(!enabled || FieldView.inTower() || !dt || !playing)return false;
    clock+=dt;
    const p=pos(),start=at(p);
    if(!mode && start<0)return false;
    if(FieldView.busy())return true;
    const len=Math.hypot(mx,mz),v=Math.min(1,len);
    const desired=v?Math.atan2(-mx,-mz):spin;
    let dy=0,travel=0,free=dt;
    const w=R.wind(p);
    if(!mode){
      spin=desired;travel=dt*v*(down?6.2:10.5);
      if(up){toggle();return true;}
    }else{
      let a=axis||(down?-1:up?1:0);
      if(Math.hypot(p.x,p.z)<52){mode='glide';a=-1;}
      if(launch>0&&a>=0)a=1;else if(a<0)launch=0;
      const diff=Math.atan2(Math.sin(desired-spin),Math.cos(desired-spin));
      const quick=airSpeed>=4&&Math.abs(diff)>Math.PI/2*dt+.001;
      const q=profile((quick?15:0)+(charging||cast&&clock-cast.t<.5?20:0));
      const limitAngle=Math.PI*q.k*dt;
      if(v)spin=airSpeed<.2?desired:spin+limit(diff,-limitAngle,limitAngle);
      if(mode==='power'){
        const m=R.powered(q,dt,mana,a,v);
        dy=m.dy;travel=m.travel;mana=m.mp;free=dt-m.t;
        if(launch>0)launch=Math.max(0,launch-dy);
        if(!v&&!a){
          const stop=Math.min(airSpeed,m.brake*m.t);
          travel=(airSpeed-stop/2)*(stop/m.brake);
          airSpeed-=stop;
        }else airSpeed=m.t>0?travel/m.t:0;
        if(!mana){mode='glide';glide=thermal=launch=0;report('마력이 소진되어 활공 중');}
      }
      if(mode==='glide'){
        if(w&&a>=0){
          const rise=Math.min(3*free,Math.max(0,w.end-p.y-dy));
          dy+=rise;thermal+=rise;if(thermal>=6-1e-5)learn(3);
        }else{thermal=0;dy-=(a<0?4:2)*free;}
        airSpeed=8*v;travel+=airSpeed*free;
      }
    }
    const dx=-Math.sin(spin)*travel,dz=-Math.cos(spin)*travel;
    const o=physEngine.walk(p.x,p.y,p.z,dx,dy,dz,.35,1.8,.02);
    const s=FieldRules.slide(o[0],o[2],.35,o[1]);
    if(FieldRules.forestEnabled&&!FieldView.field.forestOpen()&&s.x< -70&&s.z>=221&&s.z<=292)s.x=-69.7;
    let x=s.x,z=s.z,y=Math.max(o[1],ground(x,z)),bottom=Math.max(o[3],ground(x,z)),index=-1;
    for(const [i,b] of R.islands.entries()){
      if(!disk({x,z},b))continue;
      if(p.y>=b.y-.02){index=i;bottom=Math.max(bottom,b.y);y=Math.max(y,b.y);}
      else if(p.y+1.8<=b.y-4+.001) y=Math.min(y,b.y-5.8);
      else if(!disk(p,b)){x=p.x;z=p.z;}
    }
    if(!mode && index<0){mode='glide';peak=p.y;glide=thermal=0;save();}
    player.pos.set(x,y+1.7,z);player.vel.set((x-p.x)/dt,(y-p.y)/dt,(z-p.z)/dt);
    player.onGround=!mode;
    if(mode==='glide'&&!w)glide+=Math.hypot(x-p.x,z-p.z);
    if(mode){
      // Follow the selected island vertically until the player looks up or down.
      if(autoPitch!==null){
        if(Math.abs(player.pitch-autoPitch)>.002)autoPitch=null;
        else {
          const q=goal<0?R.origin:R.islands[goal];
          const next=limit(Math.atan2(q.y-y-3,Math.max(9,R.distance({x,z},q))),-.42,.36);
          player.pitch=autoPitch+=(next-autoPitch)*(1-Math.exp(-3*dt));
        }
      }
      train(dt,{x,y,z},y-bottom);
      if(y<=bottom+.001 && dy<=0 && !(w&&dy>=0)){
        if(dy<0 && y>=bottom)player.vel.y=Math.max(-2,player.vel.y);
        landOn({x,y,z},index);
      }else if(clock-lastSave>.75)save();
    }
    FieldView.field.tick(dt);
    return true;
  }
  function sky(){return enabled && !FieldView.inTower() && (!!mode||at(pos())>=0);}
  function noRegen(){return enabled && (!!mode||stabilize>0);}
  function heading(){
    const p=pos(),q=goal<0?R.origin:R.islands[goal];
    player.yaw=Math.atan2(p.x-q.x,p.z-q.z);
    player.pitch=limit(Math.atan2(q.y-p.y-3,R.distance(p,q)),-.48,.36);
    if(!mode)spin=player.yaw;autoPitch=player.pitch;
  }
  function open(workshop=false){
    if(!enabled || FieldView.inTower() || $('dialog').open || !workshop&&!canAct())return;
    fromShop=workshop;resume=playing;
    editable=!sky() && (FieldView.field.inVillage || workshop || state.id<0);
    if(!workshop){
      playing=false;charging=false;charge=0;releaseInput();joyReset();
      for(const k in keys)keys[k]=false;
      document.body.classList.remove('playing');
      if(document.pointerLockElement)document.exitPointerLock();
    }
    const s=R.spells[Math.max(0,state.id)];
    $('one').value=s.pair[0];$('two').value=s.pair[1]||'';
    $('tune').value=state.tune;$('route').value=goal;
    $('equip').hidden=!editable;
    $('go').hidden=workshop||!FieldView.field.inVillage||sky();
    $('target').hidden=workshop||!$('go').hidden;
    $('note').textContent=editable?'원소를 골라 내게 걸기 · 공격 칸은 그대로 유지됩니다.':'도안 실험 중 · 장착은 마을 공방에서 가능해요.';
    $('windline').hidden=$('go').hidden;$('dialog').showModal();$('scroll').scrollTop=0;preview();
  }
  function close(){
    $('dialog').close();releaseInput();
    if(resume&&!fromShop){pauseOverlay.classList.add('hidden');beginPlay();}
    resume=false;
  }
  function draft(){
    const pair=[...new Set([$('one').value,$('two').value])].sort().join('');
    return {id:R.spells.findIndex(s=>s.pair===pair),tune:+$('tune').value};
  }
  function preview(){
    const {id,tune}=draft(),s=R.spells[id],c=R.control(state.mask),p=R.profile(id,tune,c,getCost()),i=+$('route').value;
    $('name').textContent=s.name;
    $('stats').textContent='이륙 '+ +p.start.toFixed(1)+'　상승 '+p.up.toFixed(1)+'m/s　순항 '+p.speed.toFixed(1)+'m/s';
    const need=wind=>R.estimate(p,R.islands[i],wind).toFixed(1);
    $('estimate').textContent=i<0?'정원에서 출발대로 · 활공으로 최대 48m 이동':'출발대 기준 예상 마력　직행 '+need(false)+' / 기류 '+need(true);
    $('progress').textContent='제어 '+c+'　·　마력 '+Math.floor(mana)+' / '+FieldView.maxMana()+'　·　섬 '+[1,2,4].filter(b=>state.visited&b).length+'/3';
    $('learn').innerHTML=R.skills.map((k,j)=>'<span>'+((state.mask&(1<<j))?'✓ ':'○ ')+k+'</span>').join('');
    $('go').textContent='장착하고 '+($('wind').checked?'상승기류':'들녘')+'에서 출발';
  }
  function equip(go){
    if(!editable)return;
    const next={...state,...draft(),air:false,anchor:-1,mp:mana};
    if(!write(next)){$('note').textContent='저장 실패 · 기존 도안을 유지했어요. 다시 시도하세요.';return;}
    state=next;goal=+$('route').value;
    if(go){
      if(goal<0)goal=0;
      place(-1,Math.PI);
      if($('wind').checked)player.pos.x=R.columns[0].x;
      FieldView.field.inVillage=false;heading();
      report($('wind').checked?'비행을 누르면 기류 상승 · 24m에서 다시 누르기':'비행을 눌러 이륙 · '+R.islands[goal].y+'m까지 상승하세요',6);
    }else report(R.spells[state.id].name+' 장착 완료');
    close();
  }
  function init(){
    if($('hud'))return;
    const style=document.createElement('style');style.textContent=skin;document.head.append(style);
    const panel=document.createElement('div');
    const options=R.elements.map((k,i)=>'<option value="'+i+'">'+k+'</option>').join('');
    panel.innerHTML=`<div id="sky-hud" hidden>
      <div id="sky-controls"><button id="sky-open" aria-label="비행 공방과 섬 선택">비행 공방</button>
      <button id="sky-fly" aria-label="비행 전환, 위아래로 끌어 고도 조절">비행</button></div>
      <div id="sky-info"><b id="sky-data"></b><span id="sky-hint"></span></div></div>
      <dialog id="sky-dialog" aria-label="비행 공방">
      <header><div><small>하늘의 잔해　 /　 F1–F3</small><h2>비행 공방</h2></div>
      <button id="sky-close">닫기</button></header>
      <div id="sky-scroll">
      <div id="sky-progress"></div>
      <div id="sky-picks"><label>기본 원소<select id="sky-one">${options}</select></label>
      <label>보조 원소<select id="sky-two"><option value="">없음</option>${options}</select></label>
      <label>조율<select id="sky-tune"><option value="0">균형</option><option value="1">절약</option><option value="2">과출력</option></select></label></div>
      <section><strong id="sky-name"></strong><div id="sky-stats"></div>
      <label><select aria-label="비행 목적지" id="sky-route"><option value="0">바람의 정원　12m ↑　42m</option><option value="1">떠도는 광산　30m ↑　90m</option><option value="2">무너진 천문대　54m ↑　120m</option><option value="-1">들녘으로 귀환</option></select></label>
      <div id="sky-estimate"></div></section>
      <label id="sky-windline"><input id="sky-wind" type="checkbox"> 마을에서 출발할 때 기류 아래로 이동</label>
      <p>${IS_TOUCH?'깃털을 짧게 눌러 비행과 활공을 바꿔요. 깃털을 위아래로 끌어 높이를 조절해요.':'L 비행·활공　Space 상승　C 하강　O 비행 공방　Y 목표 바라보기'}<br>섬보다 조금 높게 오른 뒤 전진하세요. 섬 위에서 하강하면 착지해요. 기류에서는 활공으로 올라요.</p>
      <details><summary>제어 기술 · 한 번씩 익히면 각각 +10</summary><div id="sky-learn"></div></details>
      <div id="sky-note" role="status"></div></div>
      <footer><button id="sky-equip">내게 걸기</button><button id="sky-go"></button><button id="sky-target">목표 바라보기</button></footer></dialog>`;
    document.body.append(panel);
    $('dialog').onchange=preview;
    for(const event of ['mousemove','mousedown','mouseup'])panel.addEventListener(event,e=>e.stopPropagation());
    $('dialog').oncancel=e=>{e.preventDefault();close();};
    $('close').onclick=close;$('open').onclick=()=>open();
    $('target').onclick=()=>{goal=+$('route').value;heading();close();};
    $('equip').onclick=()=>equip(false);$('go').onclick=()=>equip(true);
    const fly=$('fly');
    fly.onpointerdown=e=>{
      if(drag || e.button!==0)return;
      e.preventDefault();fly.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,y:e.clientY,x:e.clientX,t:e.timeStamp,moved:false};
    };
    fly.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const d=drag.y-e.clientY;
      if(Math.hypot(d,drag.x-e.clientX)>=8)drag.moved=true;
      axis=Math.abs(d)>9?Math.sign(d):0;
      if(axis&&!mode&&state.id>=0&&!FieldView.field.inVillage)toggle();
    };
    fly.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const tap=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8&&e.timeStamp-drag.t<=250;
      releaseInput();if(tap)toggle();
    };
    fly.onpointercancel=fly.onlostpointercapture=e=>{if(drag?.id===e.pointerId)releaseInput();};
    fly.onclick=e=>{if(!e.detail&&!e.pointerType)toggle();};
    document.addEventListener('keydown',e=>{
      if($('dialog').open){e.stopImmediatePropagation();return;}
      if(!canAct()||e.repeat||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey)return;
      if(document.querySelector('#growth-hud [aria-keyshortcuts="'+e.code.slice(3)+'"]'))return;
      if(e.code==='KeyL')toggle();
      else if(e.code==='KeyO')open();
      else if(e.code==='KeyY')heading();
      else return;
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    document.addEventListener('click',e=>{
      if(e.target.closest?.('#ws-flight')){e.stopImmediatePropagation();open(true);}
    },true);
    const leave=()=>{if(enabled){releaseInput();for(const k in keys)keys[k]=false;save();}};
    window.addEventListener('pagehide',leave);
    window.addEventListener('blur',leave);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();});
  }
  function frame(dt){
    if(!enabled)return;
    if(FieldView.inTower()){
      $('hud').hidden=true;releaseInput();return;
    }
    const p=pos(),f=floor(p),i=at(p);
    if(stabilize>0 && playing && player.onGround && Math.abs(f-p.y)<.09){
      stabilize=Math.max(0,stabilize-dt);if(!stabilize)save();
    }
    if(!mode && i<0 && state.anchor>=0&&player.onGround&&p.y<ground(p.x,p.z)+.1){state.anchor=-1;save();}
    land.update(clock,p,player.yaw,f,mode==='power'?R.spells[state.id].color:0xc1eeff,!!mode);
    $('hud').hidden=!canAct();
    if(!playing)releaseInput();
    document.body.classList.toggle('is-flying',sky());
    if($('hud').hidden)return;
    const village=FieldView.field.inVillage,has=state.id>=0;
    const q=goal<0?R.origin:R.islands[goal];
    const dist=R.distance(p,q),diff=Math.atan2(p.x-q.x,p.z-q.z)-player.yaw;
    const angle=Math.atan2(Math.sin(diff),Math.cos(diff));
    const arrow=dist<q.r?'◎':Math.abs(angle)<.13?'↑':angle>0?'←':'→';
    const line=q.name+' '+arrow+' '+dist.toFixed(0)+'m　'+(q.y>=p.y?'↑':'↓')+Math.abs(q.y-p.y).toFixed(1)+'m';
    $('fly').hidden=village||!has;
    show($('open'),IS_TOUCH?'비행 공방':'O 공방');
    show($('fly'),(IS_TOUCH?'↕ ':'L ')+(mode==='power'?'활공':mode==='glide'?'재점화':'비행'));
    $('fly').classList.toggle('live',!!mode);
    const msg=mode?'고도 '+p.y.toFixed(1)+'m · '+(R.wind(p)?'기류':R.storm(p)?'난기류':mode==='power'?'비행':'활공')+' · 마력 '+Math.floor(mana):i>=0?R.islands[i].name:has&& !village?R.spells[state.id].name:'';
    show($('data'),msg);
    const tip=mode && mana<12 && mode==='power'?'마력 부족 · 활공 준비':mode && R.wind(p)&&p.y>=R.wind(p).end-.01?'기류 끝 · 비행 버튼으로 재점화':'';
    show($('hint'),tip||(clock<until?toast:mode?line:i>=0?'귀환 · 가장자리에서 활공':has&&!village?line:''));
    $('info').hidden=!msg&&clock>=until;
  }
  const skin=`
  body.is-flying #field-act{display:none!important}
  #sky-hud[hidden],#sky-hud [hidden],#sky-dialog [hidden]{display:none!important}
  #sky-hud{position:fixed;inset:0;z-index:42;pointer-events:none;font:600 13px/1.45 system-ui;color:#fff}
  #sky-controls{position:absolute;display:flex;gap:6px;align-items:center;right:12px;top:33%;flex-direction:column}
  #sky-hud button,#sky-dialog button,#sky-dialog select{font:700 14px/1.35 system-ui;color:#fff1c6;background:linear-gradient(#254057,#102033);border:1px solid #c0a15e;border-radius:10px;margin:0;min-height:43px;padding:6px 10px;cursor:pointer;pointer-events:auto;touch-action:manipulation}
  #sky-hud #sky-fly{touch-action:none;width:72px;min-height:56px;padding:3px;color:#b5fff1;border-color:#80decb;border-radius:24px;box-shadow:0 2px 6px #09213480}
  #sky-fly.live{background:linear-gradient(#176f74,#103346)}
  #sky-info{position:absolute;top:calc(20% + 6px);left:50%;transform:translateX(-50%);text-align:center;background:#0e2036e8;border:1px solid #a69563;border-radius:10px;padding:6px 12px;width:max-content;max-width:min(78vw,420px);word-break:keep-all}
  #sky-data{display:block;color:#94eadf}#sky-hint{color:#ffebbc}
  #sky-dialog{color:#edf7f5;font:500 15px/1.55 system-ui;word-break:keep-all;background:linear-gradient(135deg,#193448,#0e2034 55%);border:1px solid #cab37b;border-radius:16px;width:min(480px,95vw);max-width:none;max-height:94dvh;box-sizing:border-box;padding:0;overflow:hidden;margin:auto;box-shadow:0 14px 55px #04111c99;user-select:none}
  #sky-dialog[open]{display:flex;flex-direction:column}
  #sky-dialog::backdrop{background:#070f1bb5}
  #sky-dialog header,#sky-dialog footer{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:12px 16px;background:#08152573}
  #sky-dialog footer button{flex:1;padding-inline:4px}
  #sky-dialog #sky-go,#sky-dialog #sky-target{flex:1.7;background:#88ebd6;color:#113544;border-color:#cefff1}
  #sky-dialog h2{margin:0;color:#fff3ce;font-size:23px;line-height:1.3}
  #sky-dialog small{font-size:11px;letter-spacing:.14em;color:#98dacf}
  #sky-scroll{padding:12px 16px;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
  #sky-picks{display:flex;gap:7px;margin:12px 0}
  #sky-picks label{flex:1;font-size:13px;color:#cddeec}
  #sky-dialog select{display:block;padding:5px;width:100%;min-width:0;margin:3px 0 0;background:#0b1b2d;color:white;border-color:#698593}
  #sky-dialog section{background:#24455688;border:1px solid #578681;padding:12px;border-radius:10px;font-size:13px}
  #sky-dialog strong{color:#96f1dc;font-size:19px}#sky-dialog #sky-route{margin:10px 0}
  #sky-windline{display:block;padding:10px 0 0;font-size:14px}#sky-wind{accent-color:#60cbb1;width:18px;height:18px;vertical-align:middle}
  #sky-dialog p,#sky-learn,#sky-note,#sky-dialog details{font-size:13px;margin:9px 0;color:#c9dce9}
  #sky-note,#sky-estimate{color:#ffe49f}#sky-learn{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  @media(max-width:600px){#sky-controls{right:7px;top:max(32%,178px)}#sky-info{top:max(20%,154px);font-size:12px}#sky-dialog header,#sky-dialog footer,#sky-scroll{padding:9px 11px}}
  @media(max-width:365px) and (min-height:521px){#sky-controls{top:214px}#sky-info{top:154px;padding:4px 8px;font-size:11px;max-width:90vw}}
  @media(max-height:520px){
  body.field.playing:has(#sky-info:not([hidden])) #jn-card{visibility:hidden}
  #sky-controls{right:16%;top:28%;flex-direction:row}#sky-info{top:58px;left:50%;max-width:44vw;font-size:11px}#sky-dialog header,#sky-dialog footer{padding:5px 12px}#sky-dialog h2{font-size:17px}#sky-dialog small{display:none}}`;
  return {enter,exit,home,open,move,frame,sky,noRegen,practice,toggle,
    get mode(){return mode;},get data(){return {...state,control:R.control(active),goal};}};
})();
