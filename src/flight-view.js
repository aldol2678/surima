// F3.5 — one jump input, one movement owner. The field owns the camera and mana.
const Flight = (() => {
  const R=FlightRules, key='surima:flight:v2', legacy='surima:flight-f123:v1';
  const $=id=>document.getElementById('sky-'+id);
  const pos=()=>({x:player.pos.x,y:player.pos.y-1.7,z:player.pos.z});
  const disk=(p,q)=>R.distance(p,q)<q.r;
  const above=p=>R.islands.find(i=>disk(p,i)&&p.y>=i.y-.02);
  const floor=p=>above(p)?.y ?? ground(p.x,p.z);
  const at=p=>R.islands.findIndex(i=>disk(p,i)&&Math.abs(i.y-p.y)<.02);
  const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
  const show=(node,txt)=>{if(node.textContent!==txt)node.textContent=txt;};
  const input=R.input(), jumpBtn=()=>document.getElementById('btn-jump');
  const body=()=>R.driver(FieldView.mounted()?R.broom:null);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let ground,land,state=R.load(),enabled=false,mode='',ascending=false,active=0;
  let spin=0,airSpeed=0,clock=0,lastSave=0,stabilize=0,cast=null;
  let toast='',until=0,hover=null,turn=null,glide=0,thermal=0,peak=0;
  let queued=false,hop=null,ignore=null,pending=null,transient=false;
  let goal=null,candidate=null,dwell=0,noted=false,mountHint=false;
  let savedOK=true;
  function report(text,seconds=3){toast=text;until=clock+seconds;}
  function read(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}}
  function write(next){
    try{
      const raw=JSON.stringify(next);
      localStorage.setItem(key,raw);
      if(localStorage.getItem(key)!==raw)throw Error();
      savedOK=true;return true;
    }catch{
      if(savedOK)report('비행 기록 저장 실패 · 저장 공간을 확인하세요',5);
      savedOK=false;return false;
    }
  }
  function save(){
    if(!enabled)return;
    state.mp=mana;state.air=!!(mode||hop||pending||transient);
    write(state);lastSave=clock;
  }
  function releaseInput(){
    input.cancel();ascending=queued=false;
    jumpBtn().classList.remove('held');
  }
  function reset(){
    releaseInput();mode='';cast=hover=turn=hop=ignore=pending=null;
    glide=thermal=stabilize=airSpeed=0;transient=false;
    active=state.mask;peak=0;until=0;goal=candidate=null;dwell=0;
  }
  function home(){
    if(!enabled)return;
    reset();state.anchor=-1;save();
  }
  function enter(low){
    ground=low;enabled=true;clock=lastSave=0;noted=mountHint=false;
    const previous=read(key);
    state=R.load(previous,read(legacy));
    reset();init();
    if(!land)land=FlightLand.create(scene);
    else scene.add(land.group);
    if(state.air||state.anchor>=0){
      const i=state.anchor,p=i<0?R.origin:R.islands[i];
      player.pos.set(p.x,p.y+1.7,p.z);player.vel.set(0,0,0);
      player.onGround=true;player.yaw=i<0?Math.PI:0;player.pitch=i<0?.11:-.32;
      mana=Math.min(FieldView.maxMana(),state.mp);
      pending={index:i,initial:true};stabilize=.5;
      report('마지막 착륙 지점에서 다시 시작',4);
    }
    // Never remove the legacy record, even on unavailable storage.
    if(!previous||JSON.stringify(state)!==JSON.stringify(previous))write(state);
  }
  function exit(){
    if(!enabled)return;
    document.body.classList.remove('is-flying');save();enabled=false;reset();scene.remove(land.group);
    $('hud').hidden=true;clearJump();if($('dialog').open)$('dialog').close();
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
  const allowed=()=>canAct() && !state.off && !cleaveMode() && !FieldView.field.inVillage &&
    !(FieldView.field.frozen>0) && Math.hypot(player.pos.x,player.pos.z)>=52;
  function coast(message){
    mode='glide';ascending=false;glide=thermal=0;
    if(message)report(message,2);
    save();
  }
  function depart(p){
    if(!mode){peak=p.y;airSpeed=0;spin=player.yaw;cast=null;}
    hop=pending=null;stabilize=0;transient=false;
    player.onGround=false;FieldView.field.bridgeEntry=null;
  }
  function ignite(p,owner,origin){
    if(!owner.fly){
      if(!mountHint){report('빗자루에서 내리면 마법으로 날 수 있어요');mountHint=true;}
      return false;
    }

    if(origin==='ground'&&R.wind(p)){
      depart(p);ignore=null;coast('기류로 상승 · 꼭대기에서 다시 꾹');return false;
    }
    const cost=profile().start;
    if(mana<=cost){report('이륙하려면 마력 '+ +cost.toFixed(1)+' 초과가 필요해요');return false;}
    const roof=R.islands.some(i=>disk(p,i)&&p.y<i.y-1&&p.y+owner.h+1>i.y-4);
    const check=physEngine.walk(p.x,p.y,p.z,0,1,0,owner.r,owner.h,.02);
    if(roof||check[1]<p.y+.95){report('머리 위가 막혔어요');return false;}
    depart(p);ignore=null;mana-=cost;mode='power';SFX.cast();
    if(!state.learned){
      state.learned=true;
      report(R.spells[state.id].name+' · 떼면 높이 유지 · 톡 누르면 내려와요',4);
    }else report(R.spells[state.id].name,.85);
    save();return true;
  }
  function begin(id){
    if(!canAct()||input.id!==undefined)return;
    const owner=body(),origin=mode||(player.onGround?'ground':'jump');
    const valid=allowed();
    input.begin(id,owner,origin,valid);
    if(origin==='ground')queued=true;
    else if(origin==='jump'&&valid&&owner.fly&&player.vel.y<=0){
      depart(pos());coast();
    }
    jumpBtn().classList.add('held');
  }
  function end(id,cancel=false){
    const command=input.end(id,cancel);
    if(!command)return;
    ascending=false;jumpBtn().classList.remove('held');
    if(cancel||!canAct()){queued=false;return;}
    if(command==='power'&&mode==='power')coast();
    else if(command==='glide'&&mode==='glide')ignore=R.wind(pos())||null;
  }
  function jump(raw){
    if(!enabled||FieldView.inTower()||FieldView.field.practice)return raw;
    const doJump=queued;queued=false;return doJump;
  }
  function landed(dt,p,i){
    if(transient&&player.onGround&&Math.abs(floor(p)-p.y)<.09){
      transient=false;pending={index:i};stabilize=.5;
    }
    if(!pending)return;
    if(mode||hop||!player.onGround||i!==pending.index||Math.abs(floor(p)-p.y)>.09){
      pending=null;stabilize=0;return;
    }
    stabilize=Math.max(0,stabilize-dt);
    if(stabilize>1e-7)return;
    const {initial}=pending;
    pending=null;stabilize=0;
    const gain=R.control(state.mask)-R.control(active);
    active=state.mask;state.anchor=i;
    if(i>=0&&i<3)state.visited|=1<<i;
    if(!initial)report((i<0?'착지':R.islands[i].name+' · 착지')+(gain?' · 제어 +'+gain:''),2);
    save();
  }
  function landOn(p,i,speed){
    if(mode==='glide'&&glide>=18)learn(4);
    if(peak-p.y>=5 && speed<=2.51 && [R.origin,...R.islands].some(q=>Math.abs(q.y-p.y)<.2&&R.distance(p,q)<=3))learn(1);
    const earned=active;
    reset();active=earned;player.vel.set(0,0,0);player.onGround=true;
    transient=Math.abs(floor(p)-p.y)>.09;
    if(!transient){stabilize=.5;pending={index:i};}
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
  function move(dt,mx,mz,down){
    if(!enabled || FieldView.inTower() || !dt || !playing)return false;
    clock+=dt;
    const p=pos(),start=at(p),owner=body();
    if(!canAct()){
      releaseInput();
      return !!(mode||hop||start>=0);
    }
    if(!owner.fly&&mode){
      // A forced hand-off to a ground mount must never continue paid flight.
      releaseInput();FieldView.field.broom=false;coast();
      return true;
    }
    if(owner.fly)mountHint=false;
    if(queued&&start>=0){
      queued=false;hop={v:6.93};player.onGround=false;
    }
    const edge=input.step(dt,owner);
    let poweredTime=dt;
    if(edge&&edge.allow&&allowed()){
      if(mode==='glide'||(!mode&&(hop||!player.onGround))){
        ascending=ignite(p,owner,edge.origin);
        if(ascending)poweredTime=edge.after;
      }else if(mode==='power')ascending=true;
    }
    if(!mode&&!hop&&start<0)return false;
    const len=Math.hypot(mx,mz),v=Math.min(1,len);
    const desired=v?Math.atan2(-mx,-mz):spin;
    let dy=0,travel=0,free=dt,descent=0;
    const wind=R.wind(p);
    if(wind!==ignore)ignore=null;
    const w=ignore?null:wind;
    if(!mode){
      spin=desired;travel=dt*v*(down?6.2:10.5);
      if(hop){hop.v-=20*dt;dy=hop.v*dt;}
    }else{
      let a=down?-1:ascending?1:0;
      if(Math.hypot(p.x,p.z)<52){
        if(mode!=='glide')coast();
        a=-1;
      }
      const diff=Math.atan2(Math.sin(desired-spin),Math.cos(desired-spin));
      const quick=airSpeed>=4&&Math.abs(diff)>Math.PI/2*dt+.001;
      const q=profile((quick?15:0)+(charging||cast&&clock-cast.t<.5?20:0));
      const limitAngle=Math.PI*q.k*dt;
      if(v)spin=airSpeed<.2?desired:spin+limit(diff,-limitAngle,limitAngle);
      if(mode==='power'){
        const m=owner.step(q,poweredTime,mana,a,v);
        dy=m.dy;travel=m.travel;mana=m.mp;free=poweredTime-m.t;
        if(!v&&!a){
          const stop=Math.min(airSpeed,m.brake*m.t);
          travel=(airSpeed-stop/2)*(stop/m.brake);
          airSpeed-=stop;
        }else airSpeed=m.t>0?travel/m.t:0;
        if(!mana)coast('마력 소진 · 활공 중');
      }
      if(mode==='glide'){
        if(w&&a>=0){
          const rise=Math.min(3*free,Math.max(0,w.end-p.y-dy));
          dy+=rise;thermal+=rise;if(thermal>=6-1e-5)learn(3);
        }else{thermal=0;dy-=(a<0?4:2)*free;}
        airSpeed=8*v;travel+=airSpeed*free;
      }
      descent=Math.max(0,-dy/dt);
      if(descent>2.5&&R.landing(p,above(p)||R.origin,airSpeed,spin,12*q.k))dy=-2.5*dt;
    }
    const dx=-Math.sin(spin)*travel,dz=-Math.cos(spin)*travel;
    const o=physEngine.walk(p.x,p.y,p.z,dx,dy,dz,owner.r,owner.h,.02);
    const s=FieldRules.slide(o[0],o[2],owner.r,o[1]);
    if(FieldRules.forestEnabled&&!FieldView.field.forestOpen()&&s.x< -70&&s.z>=221&&s.z<=292)s.x=-69.7;
    let x=s.x,z=s.z,y=Math.max(o[1],ground(x,z)),bottom=Math.max(ground(x,z),o[3]),index=-1;
    for(const [i,b] of R.islands.entries()){
      if(!disk({x,z},b))continue;
      if(p.y>=b.y-.02){
        index=i;bottom=Math.max(bottom,b.y);y=Math.max(y,b.y);
      }else if(p.y+owner.h<=b.y-4+.001)y=Math.min(y,b.y-4-owner.h);
      else if(!disk(p,b)){x=p.x;z=p.z;}
    }
    if(!mode&&index<0){
      hop=null;pending=null;stabilize=0;peak=p.y;coast();
    }
    player.pos.set(x,y+1.7,z);player.vel.set((x-p.x)/dt,(y-p.y)/dt,(z-p.z)/dt);
    if(hop&&y<=bottom+.001&&hop.v<0){hop=null;releaseInput();}
    player.onGround=!mode&&!hop;
    if(mode==='glide'&&!w)glide+=Math.hypot(x-p.x,z-p.z);
    if(mode){
      train(dt,{x,y,z},y-bottom);
      if(y<=bottom+.001 && dy<=0 && !(w&&dy>=0))landOn({x,y,z},index,descent);
      else if(clock-lastSave>.75)save();
    }
    FieldView.field.tick(dt);
    return true;
  }
  function sky(){return enabled&&!FieldView.inTower()&&!!(mode||hop||at(pos())>=0);}
  function noRegen(){return enabled&&!!(mode||hop||pending||transient);}
  function addRecipe(card,els){
    const id=R.recipe(els);
    if(!enabled||id<0)return;
    const el=document.createElement('button');
    el.type='button';el.id='ws-self';
    el.textContent='내게 걸기 · '+R.spells[id].name;
    el.addEventListener('click',e=>{
      e.stopPropagation();
      if(equip(id,state.tunes[id],false))el.textContent='✓ '+R.spells[id].name+' · 적용됨';
      else el.textContent='저장 실패 · 기존 비행 유지';
    });
    card.appendChild(el);
  }
  function draft(){
    const els=[$('one').value,$('two').value].filter(x=>x!=='').map(i=>['wind','fire','water','earth'][+i]);
    return R.recipe(els);
  }
  function preview(resetTune=false){
    const id=draft();
    if(id<0)return;
    if(resetTune)$('tune').value=state.tunes[id];
    const tune=+$('tune').value,c=R.control(active),p=R.profile(id,tune,c,getCost());
    show($('name'),R.spells[id].name+' · '+R.tuneNames[tune]);
    show($('desc'),R.hints[id]);
    show($('stats'),'이륙 '+ +p.start.toFixed(1)+'　상승 '+p.up.toFixed(1)+'m/s　순항 '+p.speed.toFixed(1)+'m/s');
    show($('estimate'),'예상 마력 · 정원 '+R.projected(p,R.islands[0]).toFixed(1)+' / 광산 '+R.projected(p,R.islands[1]).toFixed(1));
    show($('progress'),'제어 '+c+'　·　마력 '+Math.floor(mana)+'　·　섬 '+[1,2,4].filter(b=>state.visited&b).length+'/3');
    $('learn').innerHTML=R.skills.map((k,j)=>'<span>'+((state.mask&(1<<j))?'✓ ':'○ ')+k+'</span>').join('');
    show($('equip'),$('off').checked?'비행 끄기':'내게 걸기 · '+R.spells[id].name);
    show($('note'),'공격 주문과 재료는 그대로 유지돼요.');
  }
  function open(){
    if(!enabled||!shop.open||mode||hop||FieldView.inTower()||$('dialog').open)return;
    releaseInput();
    const s=R.spells[state.id];
    $('one').value=s.pair[0];$('two').value=s.pair[1]||'';
    $('off').checked=state.off;$('more').open=false;
    $('dialog').showModal();$('scroll').scrollTop=0;preview(true);
  }
  function equip(id,tune,off){
    if(!enabled||!shop.open||!player.onGround||mode||hop||!R.spells[id]||![0,1,2].includes(tune))return false;
    const tunes=state.tunes.slice();tunes[id]=tune;
    const next={...state,id,tune,tunes,off,mp:mana};
    if(!write(next))return false;
    state=next;noted=false;report(off?'일반 점프만 사용해요':R.spells[id].name+' 장착 완료');
    return true;
  }
  function init(){
    if($('hud'))return;
    const style=document.createElement('style');style.textContent=skin;document.head.append(style);
    const panel=document.createElement('div');
    const options=R.elements.map((k,i)=>'<option value="'+i+'">'+k+'</option>').join('');
    panel.innerHTML=`<div id="sky-hud" hidden><div id="sky-info"><b id="sky-data"></b><span id="sky-hint"></span></div></div>
      <dialog id="sky-dialog" aria-label="비행 마법">
      <header><h2>비행 마법</h2><button id="sky-close">닫기</button></header>
      <div id="sky-scroll">
      <div id="sky-progress"></div>
      <div id="sky-picks"><label>첫 원소<select id="sky-one">${options}</select></label>
      <label>둘째 원소<select id="sky-two"><option value="">없음</option>${options}</select></label></div>
      <section><strong id="sky-name"></strong><div id="sky-desc"></div></section>
      <p>들녘에서 점프를 꾹 누르면 날아요.<br>떼면 높이 유지 · 톡 누르면 활공</p>
      <details id="sky-more"><summary>자세히 · 조율과 비행 설정</summary>
      <label>조율<select id="sky-tune"><option value="0">균형</option><option value="1">절약</option><option value="2">과출력</option></select></label>
      <div id="sky-stats"></div><div id="sky-estimate"></div>
      <small>맑은 날 출발대에서 중심까지 직진하고 1초 정지한 값이에요.</small>
      <label id="sky-offline"><input id="sky-off" type="checkbox"> 점프를 길게 눌러도 마법 이륙 끄기</label>
      <div id="sky-learn"></div></details>
      <div id="sky-note" role="status"></div></div>
      <footer><button id="sky-equip"></button></footer></dialog>`;
    document.body.append(panel);
    const dialog=$('dialog');
    dialog.onchange=e=>preview(e.target===$('one')||e.target===$('two'));
    for(const event of ['mousemove','mousedown','mouseup'])panel.addEventListener(event,e=>e.stopPropagation());
    $('close').onclick=()=>dialog.close();
    $('equip').onclick=()=>{
      if(equip(draft(),+$('tune').value,$('off').checked))dialog.close();
      else show($('note'),'저장 실패 · 기존 도안을 유지했어요.');
    };
    document.addEventListener('click',e=>{
      if(e.target.closest?.('#ws-flight')){e.stopImmediatePropagation();open();}
    },true);
    const button=jumpBtn();
    button.addEventListener('pointerdown',e=>{
      if(!enabled||FieldView.inTower()||FieldView.field.practice||!playing)return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.button!==0||input.id!==undefined)return;
      try{button.setPointerCapture(e.pointerId);}catch{}
      begin(e.pointerId);
    },true);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{
      if(!enabled||FieldView.inTower()||input.id!==e.pointerId)return;
      e.stopImmediatePropagation();end(e.pointerId,event!=='pointerup');
    },true);
    document.addEventListener('keydown',e=>{
      if(dialog.open){e.stopImmediatePropagation();return;}
      if(!enabled||FieldView.inTower()||FieldView.field.practice||!playing||e.code!=='Space'||shop.open||Journey.busy||Growth.busy)return;
      if(Stage.intro)return;
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)begin('key');
    },true);
    document.addEventListener('keyup',e=>{if(e.code==='Space')end('key');},true);
    const leave=()=>{if(enabled){releaseInput();for(const k in keys)keys[k]=false;save();}};
    window.addEventListener('pagehide',leave);
    window.addEventListener('blur',leave);
    window.addEventListener('orientationchange',leave);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();});
  }
  function clearJump(){
    const b=jumpBtn();
    delete b.dataset.fly;b.style.removeProperty('--held-angle');b.removeAttribute('aria-label');
  }
  function focus(p,dt){
    const angle=q=>{
      const d=R.distance(p,q),a=Math.atan2(p.x-q.x,p.z-q.z)-player.yaw;
      const pitch=Math.atan2(q.y-p.y,d);
      return Math.acos(limit(Math.cos(a)*Math.cos(pitch)*Math.cos(player.pitch)+Math.sin(pitch)*Math.sin(player.pitch),-1,1))*180/Math.PI;
    };
    const sight=q=>{
      const distance=R.distance(p,q);
      if(distance<q.r)return false;
      if(physEngine.ray(p.x,p.y+1.7,p.z,q.x,q.y+1.7,q.z,.05)[0]>=0)return false;
      return !R.islands.some(k=>{
        if(k===q||disk(p,k))return false;
        const t=((k.x-p.x)*(q.x-p.x)+(k.z-p.z)*(q.z-p.z))/(distance*distance);
        const h=p.y+1.7+(q.y-p.y)*t;
        return t>0&&t<1&&h<k.y&&h>k.y-4&&disk({x:p.x+t*(q.x-p.x),z:p.z+t*(q.z-p.z)},k);
      });
    };
    if(goal&&angle(goal)<=35&&sight(goal))return;
    goal=null;
    const selected=[...R.islands,R.origin].filter(q=>angle(q)<=25&&sight(q)).sort((a,b)=>R.distance(p,a)-R.distance(p,b))[0];
    if(!selected){candidate=null;dwell=0;return;}
    if(selected!==candidate){candidate=selected;dwell=0;}
    if((dwell+=dt)>=.3)goal=selected;
  }
  function frame(dt){
    if(!enabled)return;
    if(FieldView.inTower()){
      $('hud').hidden=true;releaseInput();clearJump();return;
    }
    const p=pos(),f=floor(p),i=at(p);
    if(playing&&canAct())landed(dt,p,i);
    if(!mode&&!pending&&!hop&&i<0&&state.anchor>=0&&player.onGround&&p.y<ground(p.x,p.z)+.1){state.anchor=-1;save();}
    const safe=!!mode&&R.landing(p,above(p)||R.origin,airSpeed,spin,12*profile().k);
    land.update(clock,p,player.yaw,f,mode==='power'?R.spells[state.id].color:0xc1eeff,!!mode,safe,reduced.matches);
    $('hud').hidden=!canAct();
    if($('hud').hidden){releaseInput();clearJump();return;}
    document.body.classList.toggle('is-flying',sky());
    const b=jumpBtn(),village=FieldView.field.inVillage;
    const label=!mode?'':ascending?'상승 ↑':mode==='power'?'톡 ↓':'꾹 ↑';
    if(label){b.dataset.fly=label;b.setAttribute('aria-label',label==='톡 ↓'?'짧게 눌러 활공':'길게 눌러 상승');}
    else if(b.dataset.fly)clearJump();
    b.style.setProperty('--held-angle',Math.round(input.fraction*360)+'deg');
    if(!noted&&!village&&allowed()&&!mode&&!state.learned&&i<0&&!FieldView.mounted()){
      noted=true;report('점프를 꾹 눌러 '+R.spells[state.id].name+' 타기',6);
    }
    if(!village&&(mode||i>=0||R.distance(p,R.origin)<30)&&!state.off&&!FieldView.mounted())focus(p,dt);
    else goal=candidate=null;
    const w=R.wind(p),wind=w&&w!==ignore;
    let tip='';
    if(safe&&mode==='power'&&!ascending)tip='● 착지 가능 · 점프 톡';
    else if(safe&&mode==='glide'&&!wind)tip='● 착지 중';
    else if(mode==='glide'&&wind)tip=p.y>=w.end-.01?'기류 끝 · 다시 꾹 눌러 비행':'기류 상승 · 톡 누르면 내려와요';
    else if(mode==='power'&&mana<12)tip='마력이 낮아요 · 활공 가능';
    else if(clock<until)tip=toast;
    else if(i>=0&&!mode)tip='섬 끝으로 걸으면 자동 활공';
    else if(!mode&&wind&&!state.off&&!FieldView.mounted())tip='점프를 꾹 눌러 기류 타기';
    else if(goal)tip=goal.name+'  '+Math.round(R.distance(p,goal))+'m'+(goal.y>p.y?' · '+(goal.y-p.y).toFixed(1)+'m 더 올라요':'');
    else if(mode==='power')tip='점프 톡 · 활공';
    const name=mode?((mode==='power'?ascending?'상승':'비행':wind?'기류':'활공')+' · '+p.y.toFixed(1)+'m'+(R.storm(p)?' · 난기류':'')):i>=0?R.islands[i].name:'';
    show($('data'),name);show($('hint'),tip);$('info').hidden=!name&&!tip;
  }
  const skin=`
  body.is-flying #field-act{display:none!important}
  #sky-hud[hidden],#sky-hud [hidden],#sky-dialog [hidden]{display:none!important}
  #sky-hud{position:fixed;inset:0;z-index:42;pointer-events:none;font:600 13px/1.45 system-ui;color:#fff}
  #sky-dialog button,#sky-dialog select{font:700 14px/1.35 system-ui;color:#fff1c6;background:linear-gradient(#254057,#102033);border:1px solid #c0a15e;border-radius:10px;margin:0;min-height:43px;padding:6px 10px;cursor:pointer;pointer-events:auto;touch-action:manipulation}
  #sky-info{position:absolute;top:calc(20% + 6px);left:50%;transform:translateX(-50%);text-align:center;background:#0e2036e8;border:1px solid #a69563;border-radius:10px;padding:6px 12px;width:max-content;max-width:min(78vw,420px);word-break:keep-all}
  #sky-data{display:block;color:#94eadf}#sky-hint{color:#ffebbc}
  #sky-dialog{color:#edf7f5;font:500 15px/1.55 system-ui;word-break:keep-all;background:linear-gradient(135deg,#193448,#0e2034 55%);border:1px solid #cab37b;border-radius:16px;width:min(480px,95vw);max-width:none;max-height:94dvh;box-sizing:border-box;padding:0;overflow:hidden;margin:auto;box-shadow:0 14px 55px #04111c99;user-select:none}
  #sky-dialog[open]{display:flex;flex-direction:column}
  #sky-dialog::backdrop{background:#070f1bb5}
  #sky-dialog header,#sky-dialog footer{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:12px 16px;background:#08152573}
  #sky-dialog footer button{flex:1;padding-inline:4px}
  #sky-dialog h2{margin:0;color:#fff3ce;font-size:23px;line-height:1.3}
  #sky-dialog small{font-size:11px;letter-spacing:.14em;color:#98dacf}
  #sky-scroll{padding:12px 16px;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
  #sky-picks{display:flex;gap:7px;margin:12px 0}
  #sky-picks label{flex:1;font-size:13px;color:#cddeec}
  #sky-dialog select{display:block;padding:5px;width:100%;min-width:0;margin:3px 0 0;background:#0b1b2d;color:white;border-color:#698593}
  #sky-dialog section{background:#24455688;border:1px solid #578681;padding:12px;border-radius:10px;font-size:13px}
  #sky-dialog strong{color:#96f1dc;font-size:19px}
  #sky-offline{display:block;padding:10px 0 0;font-size:14px}#sky-off{accent-color:#60cbb1;width:18px;height:18px;vertical-align:middle}
  #sky-dialog p,#sky-learn,#sky-note,#sky-dialog details{font-size:13px;margin:9px 0;color:#c9dce9}
  #sky-note,#sky-estimate{color:#ffe49f}#sky-learn{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  @media(max-width:365px) and (min-height:521px){#sky-info{top:154px;padding:4px 8px;font-size:11px;max-width:90vw}}
  #ws-win #ws-self{display:block;margin:5px auto 2px;min-height:40px;padding:5px 12px;border:1px solid #73c6c1;border-radius:10px;background:#164448;color:#b5ffe6;font:700 14px/1.3 system-ui;cursor:pointer}
  #sky-dialog #sky-equip{color:#112c35;background:linear-gradient(#acf1d9,#78cbbd);width:100%;border-color:#7cdeca}
  #sky-more summary{padding:10px 0;cursor:pointer;color:#ffdda5}
  #sky-desc{margin-top:3px;color:#c9dce9}
  #sky-name{font-size:17px}
  #btn-jump[data-fly]::after{content:attr(data-fly);position:absolute;inset:0;display:grid;place-items:center;border-radius:50%;color:#fff6d7;background:#11383eeb;box-shadow:inset 0 0 0 2px #8ae3d6;font:700 12px/1 system-ui;pointer-events:none}
  #btn-jump.held::before{content:'';position:absolute;inset:-3px;z-index:1;border-radius:50%;background:conic-gradient(#ffda8c var(--held-angle),transparent 0);mask:radial-gradient(closest-side,transparent 91%,black 92%);pointer-events:none}
  @media(max-width:600px){#sky-info{top:max(20%,154px);font-size:12px}#sky-dialog header,#sky-dialog footer,#sky-scroll{padding:9px 11px}}
  @media(max-height:520px){
  body.field.playing:has(#sky-info:not([hidden])) #jn-card{visibility:hidden}
  #sky-info{top:58px;left:50%;max-width:44vw;font-size:11px}#sky-dialog header,#sky-dialog footer{padding:5px 12px}#sky-dialog h2{font-size:17px}}`;
  return {enter,exit,home,addRecipe,move,frame,sky,noRegen,practice,jump,
    get mode(){return mode;},get data(){return {...state,tunes:[...state.tunes],control:R.control(active),goal:goal?.name};}};
})();
