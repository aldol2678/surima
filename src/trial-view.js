globalThis.TrialView = (dialog,leave,links) => {
  'use strict';
  const T=RuneTrials, R=RuneRules, axes=[R.elements,...[R.moves,R.triggers,R.forms].map(list=>list.map(r=>r[0]))];
  const names=['원소','행동','발동 조건','형태'];
  const style=document.createElement('style');
  style.textContent=`
#rl-lab #rl-trials{color:#9ff5da;min-height:44px}
#rl-lab.trials> :is(header,main,footer){display:none}
#rl-lab.trials{overflow:hidden}
#rl-lab #trials{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;height:100%;word-break:keep-all;overflow-wrap:anywhere;touch-action:pan-y;padding:0 22px max(14px,env(safe-area-inset-bottom))}
#rl-lab #trials :is(button,select,summary){min-height:44px;font-size:14px}
#trials summary{cursor:pointer;line-height:1.4;padding:12px 4px;color:#ffdb96;font-weight:bold}
#trials .tr-head{display:flex;align-items:center;gap:14px;border-bottom:1px solid #b2deee30;padding:12px 0;margin-bottom:14px}
#trials .tr-head h2{flex:1}
#trials .tr-sub{color:#b7d2da;margin:10px 0;line-height:1.6}
#trials .tr-cards{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#rl-lab .tr-cards button{position:relative;display:grid;align-items:center;grid-template-columns:90px 1fr;gap:15px;text-align:left;border-radius:14px;padding:19px 14px;background:linear-gradient(120deg,#173846,#112433);border:1px solid #415e68;line-height:1.55}
#rl-lab .tr-cards button:hover{background:#214453;border-color:var(--glow)}
#rl-lab .tr-cards button:last-child{grid-column:1/-1;background:linear-gradient(120deg,#203d41,#122d36)}
#trials .tr-cards svg{width:100%;color:var(--glow)}
#trials .tr-cards b{color:var(--glow);display:block;font-size:19px;margin-bottom:4px}
#trials .tr-cards small{margin-top:6px;color:#bcd5de}
#trials .tr-board{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:16px;align-items:start}
#trials .tr-panel{background:#0c1e2c;border:1px solid #365565;border-radius:13px;padding:14px;min-width:0}
#trials .tr-fields{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#trials .tr-strip{display:flex;align-items:center;gap:6px;margin-bottom:6px}
#trials .tr-strip>*{flex:1}
#trials .tr-strip select{margin:0}
#trials .tr-strip button small{margin-top:2px}
#trials .tr-play,#trials .tr-left{min-width:0}
#trials .tr-play{display:flex;flex-direction:column}
#rl-lab #trials button{min-width:44px}
#trials #tr-controls{order:0}
#trials #tr-live{order:1}
#trials .tr-goal{display:flex;gap:6px;align-items:center;color:#ffe8b4;justify-content:space-between;font-weight:bold;margin-bottom:8px}
#tr-clock{font-variant-numeric:tabular-nums;color:#a5f7de;flex:none}
#tr-map{display:block;position:static;width:100%;height:clamp(220px,38dvh,315px);border:1px solid #47636b;border-radius:12px;touch-action:manipulation;cursor:crosshair}
#tr-map[aria-disabled=true]{cursor:default}
#trials .tr-help,#trials .tr-note{font-size:13px;color:#c0dae1;margin:8px 0;line-height:1.5}
#trials .tr-note{color:#ffdb99}
#trials #tr-warn{color:#ffbe97}
#trials .tr-row{display:flex;gap:6px;align-items:center}
#trials .tr-row .rl-go{flex:1}
#trials .tr-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:10px 0}
#trials .tr-stats div{background:#183747;padding:7px 3px;text-align:center;border-radius:5px}
#trials .tr-stats b{display:block;color:#f9e6b7;font-size:16px}
#trials .tr-result{display:flex;align-items:center;gap:10px;justify-content:space-between}
#trials .tr-result strong{font-size:21px;color:#94ffdc}
#trials #tr-live{color:#a8f9da;font-weight:600;margin:5px 0}
#trials .tr-rule{padding:10px 0;border-top:1px solid #a7d7e433;margin-top:10px;color:#b9d2dc;font-size:13px}

#trials .tr-result+div{margin-top:6px}
#trials .tr-tip{color:#ffdfa5;margin:8px 0}
#trials #tr-setup>summary{padding-top:3px;min-height:32px;list-style:none;pointer-events:none}
#trials .tr-actions{margin:8px 0}
@media(max-width:780px),(max-height:500px){
 #rl-lab #trials{padding:0 10px max(8px,env(safe-area-inset-bottom));font-size:14px}
 #trials .tr-head{padding:5px 0;gap:7px;margin-bottom:6px}
 #trials .tr-head h2{font-size:19px}
 #trials .tr-cards{grid-template-columns:1fr;gap:7px}
 #rl-lab .tr-cards button{grid-template-columns:54px 1fr;padding:9px;gap:9px;font-size:13px}
 #trials .tr-cards b{font-size:16px;margin:0}
 #trials .tr-cards small{margin-top:2px}
 #trials .tr-board{grid-template-columns:minmax(0,1fr);gap:6px}
 #trials .tr-panel{padding:8px}
 #trials #tr-setup>summary{pointer-events:auto;list-style:revert;padding:9px 3px;min-height:44px}
 #trials #tr-setup{padding-block:0}
 #trials #tr-setup[open]{padding-bottom:8px}
 #trials .tr-strip button small{display:none}
 #trials .tr-goal{font-size:13px;margin-bottom:5px}
 #trials .tr-help,#trials .tr-note{margin:5px 0;font-size:12px}
 #trials .tr-row{gap:4px}
 #rl-lab #trials .tr-row button{font-size:13px;padding-inline:6px}
 #tr-map{height:clamp(150px,32dvh,62vw)}
 #trials .tr-stats b{font-size:14px}
 #trials .tr-stats div{padding:4px 2px}
 #trials .tr-result strong{font-size:17px}
 #trials .tr-result{font-size:13px}
 #trials .tr-sub{font-size:13px;margin:5px 0}
}
@media(max-height:500px) and (min-width:610px){
 #trials .tr-board{grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:9px}
 #trials .tr-cards{grid-template-columns:1fr 1fr}
 #tr-map{height:calc(100dvh - 217px);min-height:115px}
 #trials .tr-actions{margin:5px 0}
 #trials #tr-controls{order:0}
 #trials .tr-play{position:sticky;top:0}
 #trials .tr-play:has(#tr-slots:empty) #tr-map,#trials .tr-play:has(#tr-slots[hidden]) #tr-map{height:calc(100dvh - 167px)}
 #trials .tr-help{margin:2px 0}
}
@media(max-width:360px){
 #rl-lab #rl-title{font-size:15px}
 #rl-lab>header{gap:4px;padding-inline:6px}
 #rl-lab>header button{font-size:13px;padding-inline:6px}
 #trials .tr-strip{margin-bottom:4px}
 #rl-lab #trials .tr-head button{min-width:44px}
 #trials .tr-head h2{font-size:16px}
}
`;
  const root=document.createElement('section');
  root.id='trials';root.hidden=true;
  dialog.append(style,root);
  const $=id=>root.querySelector('#tr-'+id);
  const button=(id,title,cls='')=>'<button type="button" id="tr-'+id+'" class="'+cls+'">'+title+'</button>';
  const select=(id,label,items,value)=>'<label>'+label+'<select id="tr-'+id+'">'+items.map(([v,t])=>
    '<option value="'+v+'"'+(v===value?' selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  const opts=(list,fn=v=>v)=>list.map((v,i)=>[v,fn(v,i)]);
  const landscape=matchMedia('(max-height:500px) and (min-width:610px)');
  const compact=matchMedia('(max-width:780px),(max-height:500px)');
  const colors=['#ffb595','#92efdb','#f4d489','#cbb6ff','#a6dbff'];
  const icons=[
    'M40 10V23M40 57V70M10 40H23M57 40H70M18 18L27 27M53 53L62 62M18 62L27 53M53 27L62 18M40 30L50 40L40 50L30 40Z',
    'M22 17V63M58 25L42 40L58 55M44 25L28 40L44 55M61 40H44',
    'M16 49H61M50 40L61 49L50 58M59 38V18L41 24L59 30M23 40V58M34 40V58',
    'M39 23A15 15 0 1 0 39 50M41 30A15 15 0 1 1 41 57M40 19V61M31 40H49',
    'M31 16H49M34 16V32L20 55Q18 61 26 61H54Q62 61 60 55L46 32V16M26 46Q32 42 40 46T54 46M38 36H41'
  ];
  const fmt=n=>String(+n.toFixed(2)), spell=r=>r.map((v,i)=>axes[i][v]).join(' · ');
  let initial,c,slot,plan,run,phase,frameId,generation=0,speed,acc,last,invalid;
  const records=new Map(), wins=new Set(), edits=new Map();
  function stopFrame() {generation++; cancelAnimationFrame(frameId);frameId=0;}
  function clear() {stopFrame();run?.stop();run=null;plan=null;}
  function focus(id) {$(id)?.focus({preventScroll:true});}
  function header(title,back) {
    return '<div class="tr-head">'+button('back','‹ '+back)+'<h2 id="tr-title">'+title+'</h2>'+
      (c?.scene==='free'?button('links','연계 실험','rl-gold'):'')+button('exit','연구실')+'</div>';
  }
  function list() {
    clear();phase='list';c=null;root.scrollTop=0;
    root.innerHTML='<div class="tr-head">'+button('exit','‹ 연구실')+'<h2 id="tr-title">마법 활용 시험장</h2><b class="rl-gold">'+wins.size+' / 4 성공</b></div>'+
      '<div class="tr-sub">이번 방문에 성공한 도전을 표시해요. 대여 룬으로 연습하며 장착과 실제 마력은 그대로예요.</div>'+
      '<div class="tr-cards">'+Object.entries(T.scenes).map(([id,s],i)=>{
        const prev=records.get(id)?.result;
        return '<button data-trial="'+id+'" style="--glow:'+colors[i]+'"><svg viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor"><circle cx="40" cy="40" r="38" opacity=".44"/><circle cx="40" cy="40" r="33" stroke-dasharray="2 5"/><path stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="'+icons[i]+'"/></svg><span><b>'+s.title+(wins.has(id)?' ✓ 성공':'')+'</b>'+s.goal+(prev?'<small>직전 · '+prev.summary+' · 피해 '+fmt(prev.damage)+'</small>':'')+'</span></button>';
      }).join('')+'</div>';
    root.querySelector('[data-trial]').focus({preventScroll:true});
  }
  function enter(r,trial) {
    edits.clear();initial=r.slice();root.hidden=false;dialog.classList.add('trials');
    dialog.setAttribute('aria-labelledby','tr-title');
    history.pushState({...history.state,runeTrial:true},'');
    if (Object.hasOwn(T.scenes,trial)) choose(trial); else list();
  }
  function exit(pop=false) {
    if (root.hidden) return;
    clear();root.replaceChildren();root.hidden=true;phase='closed';
    dialog.classList.remove('trials');dialog.setAttribute('aria-labelledby','rl-title');
    if(!pop && history.state?.runeTrial) history.back();
    leave();
  }
  function reset() {exit();records.clear();wins.clear();edits.clear();}
  function choose(scene) {
    clear();slot='A';speed=1;
    c=structuredClone(edits.get(scene)??T.settings({scene,a:initial}));
    edit(false);
  }
  function form() {
    const b=slot==='B', r=b?c.b:c.a, q=b?c.chargeB:c.charge, env=c.env;
    const free=c.scene==='free';
    $('setup').innerHTML='<summary>룬 설정 · '+spell(r)+'</summary>'+
      '<div class="tr-fields">'+axes.map((a,i)=>select('axis'+i,names[i],a.map((n,v)=>[v,n]),r[i])).join('')+
      select('charge','충전량',opts(T.charges,v=>Math.round(100*v)+'%'),q)+
      (free?select('casts','주문 수',[[1,'한 발'],[2,'두 발']],c.b?2:1):'')+'</div>'+
      '<div class="tr-help">'+[R.moves,R.triggers,R.forms].map((a,i)=>a[r[i+1]][1]).join('<br>')+'</div>'+
      (free?'<div class="tr-rule">자유 설정 · 실험용 모형</div><div class="tr-fields">'+
      select('profile','종류',opts(T.profiles,key=>FieldRules.KINDS[key].name),env.profile)+
      select('count','수량',opts(Array.from({length:32},(_,i)=>i+1),v=>v+'마리'),env.count)+
      select('speed','이동 속도',opts(T.speeds,v=>v?v+'배':'정지'),env.speed)+
      select('layout','배치',opts(T.layouts,(_,i)=>['일렬','밀집','포위'][i]),env.layout)+
      select('weather','환경',[[0,'맑음'],[1,'젖음'],[2,'연소']],env.weather)+
      select('mark','선행 잔흔', ['없음',...R.elements].map((n,i)=>[i-1,n]),env.mark)+'</div>':'')+
      '<div class="tr-rule">대여 룬 · 기준 피해 60 · '+slot+' 마력 '+R.fee(r.slice(1))+'<br>본체 타격과 장비 효과는 제외해요.</div>';
    $('setup').querySelector('summary').tabIndex=compact.matches?0:-1;
    $('slots').innerHTML=c.b?['A','B'].map((k,i)=>'<button id="tr-slot'+k+'" aria-pressed="'+(slot===k)+'">'+k+' · '+R.elements[(i?c.b:c.a)[0]]+'<small>'+ (i?c.aimB:c.aim).map(fmt).join(', ')+' m</small></button>').join('')+
      select('gap','',opts(T.gaps,v=>v/60+'초 뒤'),c.gap):'';
    $('gap')?.setAttribute('aria-label','B 시전 간격');
  }
  function draw() {
    if($('map') && (run||plan)) TrialMap.draw($('map'),c,run||plan,slot);
  }
  function predict() {
    plan=T.forecast(c);edits.set(c.scene,structuredClone(c));
    const points=plan.points.filter(p=>p.ref===slot), r=slot==='B'?c.b:c.a;
    const sky=c.env.weather;
    const issue=[c.a,c.b].find(q=>q && ((q[2]===4 && sky!==1)||(q[2]===5 && sky!==2)));
    const aim=slot==='B'?c.aimB:c.aim;
    $('warn').textContent=issue?R.triggers[issue[2]][0]+' 상태가 없어서 발동하지 않아요.':'';
    $('guide').textContent=(c.b?slot+' · ':'')+'지도 탭으로 조준 ('+aim.map(fmt).join(', ')+') m · '+(points.length?'예상 발동 '+points.length+'곳':'예상 발동 없음')+
      (r[3]===3?' · ◆ 설치점 / 실선 2m 감지 / 점선 4m 폭발':'');
    $('clock').textContent=fmt(plan.limit/60)+'초';
    draw();
  }
  function placeGuide() {
    if(!$('guide'))return;
    if(landscape.matches)root.querySelector('.tr-left').append($('guide'),$('warn'),$('live'));
    else $('controls').before($('guide'),$('warn'),$('live'));
    draw();
  }
  function edit(expand=true) {
    clear();phase='edit';invalid=false;
    root.innerHTML=header(T.scenes[c.scene].title,'목록')+
      '<div class="tr-board"><div class="tr-left"><details id="tr-setup" class="tr-panel"></details></div><section class="tr-play">'+
      '<div class="tr-goal"><span>'+T.scenes[c.scene].goal+'</span><span id="tr-clock"></span></div>'+
      '<div class="tr-strip" id="tr-slots"></div><canvas id="tr-map" tabindex="0" aria-label="시험장 지도. 탭 또는 방향키로 조준, Shift와 방향키로 미세 조정"></canvas>'+
      '<div id="tr-guide" class="tr-help"></div><div id="tr-warn" role="status"></div>'+
      '<div id="tr-controls" class="tr-row tr-actions">'+button('start','도전 시작','rl-go')+button('next','한 단계')+button('rate',speed+'×')+'</div>'+
      '<div id="tr-live" role="status"></div><div class="tr-help" id="tr-previous"></div></section></div>';
    $('setup').open=expand||!compact.matches;
    placeGuide();form();predict();root.scrollTop=0;focus(expand?'axis0':'start');
    const prev=records.get(c.scene)?.result;
    if(prev)$('previous').textContent='직전 · '+prev.summary+' · 피해 '+fmt(prev.damage)+' · '+prev.tip;
  }
  function change(e) {
    e.stopPropagation();
    if(phase!=='edit')return;
    const key=e.target.id.slice(3), value=e.target.value, next=structuredClone(c);
    const b=slot==='B';
    if(key.startsWith('axis')) (b?next.b:next.a)[+key.at(-1)]=+value;
    else if(key==='casts'){
      if(+value===2){next.b=next.a.slice();next.chargeB=c.charge;next.aimB=c.aim.slice();next.gap=60;}
      else{delete next.b;slot='A';}
    }else if(key==='charge') next[b?'chargeB':'charge']=+value;
    else if(key==='gap')next.gap=+value;
    else next.env[key]=['profile','layout'].includes(key)?value:+value;
    try {
      if(!value)throw RangeError('설정 범위를 확인해 주세요.');
      c=T.settings(next);invalid=false;
    }catch(error){
      invalid=true;$('warn').textContent=error.message+' 이전 설정을 유지했어요.';form();
    }
    $('start').disabled=$('next').disabled=invalid;
    if(!invalid){form();predict();}
    focus(key);
  }
  function live() {
    $('clock').textContent=((run.limit-run.tick)/60).toFixed(2)+'초';
    $('live').textContent=T.progress(run)[1]+' · '+fmt(run.damage)+' 피해'+(run.reactions.size?' · '+[...run.reactions].join(', '):'');
    draw();
  }
  function controls() {
    $('pause').textContent=phase==='paused'?'재개':'정지';
    $('rate').textContent=speed+'×';
  }
  function pause() {
    if(phase!=='run')return;
    stopFrame();phase='paused';controls();
  }
  function resume() {
    phase='run';controls();last=performance.now();
    const gen=++generation;
    function frame(now) {
      if(gen!==generation || phase!=='run')return;
      if(document.hidden){pause();return;}
      acc+=Math.max(0,now-last)*.06*speed;last=now;
      while(acc>=1 && !run.done){run.step();acc--;}
      live();
      if(run.done)finish();else frameId=requestAnimationFrame(frame);
    }
    frameId=requestAnimationFrame(frame);
  }
  function step() {
    pause();
    for(let i=0;i<6&&!run.done;i++)run.step();
    live();if(run.done)finish();
  }
  function start(single=false) {
    if(invalid || !['edit','result'].includes(phase))return;
    if(phase==='result')edit(false);
    clear();run=T.create(c);phase='paused';acc=0;
    $('setup').open=!compact.matches;
    $('slots').querySelectorAll('button,select').forEach(el=>el.disabled=true);
    $('setup').querySelectorAll('select').forEach(el=>el.disabled=true);
    $('map').setAttribute('aria-disabled','true');
    $('guide').textContent=c.b?'A → '+c.gap/60+'초 뒤 B · '+spell(c.b):spell(c.a);
    $('previous').textContent='';$('warn').textContent='';
    $('controls').innerHTML=button('pause','정지','rl-go')+button('next','한 단계')+button('rate',speed+'×')+button('edit','중단 · 수정');
    focus(single?'next':'pause');root.scrollTop=0;
    if(single){controls();step();}else{live();resume();}
  }
  function finish() {
    stopFrame();phase='result';
    const r=run.result, prev=records.get(c.scene), key=JSON.stringify([c.env,c.gap,c.aim,c.aimB]);
    if(r.win) wins.add(c.scene);
    records.set(c.scene,{key,result:r});
    const stats=[['고유 적중',r.hit.length+'마리'],['첫 적중',r.firstTick?fmt(r.firstTick/60)+'초':'없음'],['룬 추가 피해',fmt(r.damage)],['순소모 마력',r.net],['밀림 합계',fmt(r.push)+'m'],['감속 합계',fmt(r.slow)+'초']];
    const compare=!prev?'첫 실험':(prev.key===key?'같은 조건':'다른 조건')+' · 직전 대비 피해 '+(r.damage>prev.result.damage?'+':'')+fmt(r.damage-prev.result.damage)+' · 적중 '+prev.result.hit.length+' → '+r.hit.length;
    const result='<div class="tr-panel" role="status" id="tr-result"><div class="tr-result"><strong>'+(r.win==null?'측정 완료':r.win?'성공':'실패')+'</strong><b>'+r.summary+'</b></div>'+
      '<div class="tr-tip">'+r.tip+'</div><div class="tr-row">'+button('retry','같은 조건 재도전','rl-go')+button('edit','조합 수정')+'</div>'+
      '<div class="tr-stats">'+stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'+
      '<div>반응 · '+([...r.reactions].join(', ')||'없음')+' / 회복 '+r.refund+'</div><div class="tr-help">'+compare+'</div>'+
      (r.win===false?'<details><summary>조합 힌트 보기</summary>'+T.scenes[c.scene].hint+'</details>':'')+
      '<div class="tr-rule">'+spell(c.a)+' · '+Math.round(c.charge*100)+'%'+(c.b?'<br>→ '+spell(c.b)+' · '+Math.round(c.chargeB*100)+'%':'')+'</div></div>';
    $('controls').replaceChildren();
    $('setup').outerHTML=result;
    for(const key of ['controls','guide','live','warn','previous','slots']) $(key).hidden=true;
    $('clock').textContent='종료';draw();root.scrollTop=0;focus('retry');
  }
  root.addEventListener('change',change);
  root.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');
    if(e.target===$('map') && phase==='edit' && e.detail>0){
      c[slot==='A'?'aim':'aimB']=TrialMap.aim($('map'),e);form();predict();return;
    }
    if(!b || b.disabled)return;
    if(b.dataset.trial){choose(b.dataset.trial);return;}
    switch(b.id.slice(3)){
      case 'exit':exit();break;
      case 'back':list();break;
      case 'links':pause();links();break;
      case 'slotA':case 'slotB':
        slot=b.id.at(-1);form();predict();focus('slot'+slot);break;
      case 'start':case 'retry':start();break;
      case 'pause':if(phase==='paused')resume();else pause();break;
      case 'rate':speed=speed===1?.25:1;$('rate').textContent=speed+'×';break;
      case 'next':if(phase==='edit')start(true);else step();break;
      case 'edit':edit();break;
    }
  });
  root.addEventListener('keydown',e=>{
    if(phase!=='edit'||e.target!==$('map')||!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const key=slot==='A'?'aim':'aimB', [x,z]=c[key], u=e.shiftKey?.1:1;
    c[key]=T.aimAt([x+u*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),z+u*((e.key==='ArrowDown')-(e.key==='ArrowUp'))]);
    form();predict();
  });
  window.addEventListener('popstate',()=>exit(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  landscape.addEventListener('change',placeGuide);
  window.addEventListener('resize',draw);
  compact.addEventListener('change',()=>{if($('setup')){$('setup').open=!compact.matches;draw();}});
  return {enter,reset,get active(){return !root.hidden;},back(){if(phase==='list')exit();else list();}};
};
