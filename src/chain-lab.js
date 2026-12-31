// The field and the A/B trials remain suspended while this panel owns the lab.
globalThis.ChainLab = (dialog, leave) => {
  'use strict';
  const R=RuneRules, C=ChainRules, F=RuneField, T=ChainTrial;
  const style=document.createElement('style');
  style.textContent=`
#rl-lab.links> :is(header,main,footer,#trials){display:none}
#rl-lab.links{overflow:hidden}
#rl-lab #rl-chain{color:#ffd795;border-color:#8f7450}
#rl-lab>header :is(button,#rl-close),#rl-lab #links :is(button,select,summary){min-height:44px;min-width:44px}
#links{display:flex;flex-direction:column;min-height:0;flex:1;overflow-wrap:anywhere;word-break:keep-all;--aqua:#92f3d3;--gold:#ffda92}
#links .cl-bar{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid #48637185;background:#132b3a}
#links .cl-bar h2{flex:1}
#links #cl-body{overflow:auto;overscroll-behavior:contain;flex:1;scrollbar-width:thin;padding:14px 16px;touch-action:pan-y}
#links .cl-grid{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:14px;align-items:start}
#links .cl-line{display:flex;align-items:center;gap:7px;justify-content:space-between}
#links .cl-even>*{flex:1}
#links .cl-fold,#links details{background:#0e2130;border:1px solid #355360;border-radius:12px;padding:0 12px}
#links summary{display:flex;align-items:center;cursor:pointer;color:var(--gold);font-weight:bold;gap:8px;list-style:none}
#links summary::-webkit-details-marker{display:none}
#links summary::after{content:'＋';margin-left:auto;color:#91dcc9}
#links [open]>summary::after{content:'−'}
#links .cl-note,#links .cl-help{font-size:13px;line-height:1.55;color:#bdd5dc;margin:6px 0}
#links .cl-note{color:#ffcb9a}
#links details[open]{padding-bottom:10px}
#links details+details,#links .cl-settings{margin-top:8px}
#links .cl-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#links .cl-wide{grid-column:1/-1}
#links .cl-slots{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:10px 0}
#links .cl-slots>div{padding:8px;border-radius:7px;background:#183545;border-left:2px solid currentColor;font-size:14px}
#links .cl-slots small{margin-top:2px}
#links .cl-edge{margin-top:10px;padding:10px 0 0;border-top:1px solid #365666}
#links .cl-badge{display:inline-grid;place-items:center;color:#09262a;background:var(--aqua);border-radius:6px;width:24px;height:24px;font-weight:bold;margin-right:5px;flex:none}
#links .cl-info{background:linear-gradient(125deg,#164142,#153042);border:1px solid #477073;border-radius:11px;padding:11px 13px;margin:8px 0;color:#dcfff3}
#links .cl-info b{color:#ffdfa2}
#links #cl-budget{font-size:14px;color:var(--gold);font-weight:bold}
#links #cl-guide{font-size:15px;line-height:1.65}
#links #cl-map{position:static;display:block;cursor:crosshair;touch-action:manipulation;width:100%;border:1px solid #45626c;border-radius:12px;margin:7px 0;aspect-ratio:1.75;max-height:303px}
#links #cl-map[aria-disabled=true]{cursor:default}
#links .cl-view{min-width:0;position:sticky;top:0}
#links #cl-editors{min-width:0}
#links #cl-clock{font-size:14px;color:var(--aqua);font-variant-numeric:tabular-nums}
#links #cl-events{font-size:13px;line-height:1.55;padding:0;margin:7px 0;list-style:none}
#links #cl-events li{padding:5px 0;border-bottom:1px solid #a8c5cc22;display:grid;grid-template-columns:54px 1fr;gap:5px}
#links #cl-events time{color:#a1decf;font-variant-numeric:tabular-nums}
#links #cl-result{display:flex;gap:7px;margin:8px 0}
#links #cl-result>div{flex:1;text-align:center;background:#1b3848;border-radius:6px;padding:6px 0;color:var(--gold);font-weight:bold}
#links #cl-live{color:var(--aqua);font-size:14px}
#links #cl-compare{display:grid;grid-template-columns:1fr 1fr;gap:7px}
#links #cl-compare>div{background:#112c3d;border:1px solid #365666;border-radius:8px;padding:8px}
#links .cl-foot{border-block:1px solid #43606d;flex-wrap:wrap;padding-bottom:max(8px,env(safe-area-inset-bottom))}
#links #cl-start{flex:1}
#links #cl-confirm{position:absolute;inset:0;display:grid;place-items:center;background:#020c18d9;z-index:5;padding:12px}
#links #cl-confirm>div{max-width:410px;border:1px solid #a4926f;border-radius:15px;background:#142c3a;padding:18px;box-shadow:0 12px 40px #0009}
#links #cl-confirm p{margin:8px 0 16px;color:#d0e3e9}
#links .cl-frame{display:flex;flex-direction:column;flex:1;min-height:0}
@media(max-width:780px),(max-height:500px){
 #rl-lab.links{width:100vw;height:100dvh;border:0;border-radius:0}
 #links #cl-body{padding:8px 10px}
 #links .cl-bar{padding:6px 10px;gap:5px}
 #links .cl-foot{padding-bottom:max(6px,env(safe-area-inset-bottom))}
 #links .cl-grid{grid-template-columns:minmax(0,1fr);gap:7px}
 #links .cl-info{padding:8px 10px;margin-block:6px}
 #links #cl-guide{font-size:14px}
 #links .cl-bar h2{font-size:17px}
 #rl-lab #links button{font-size:13px;padding-inline:7px}
 #links .cl-view{position:static}
 #links #cl-map{max-height:32dvh}
 #links #cl-live{font-size:13px}
 #links .cl-note,#links .cl-help{font-size:12px}
 #links #cl-result{margin:5px 0}
 #rl-lab>header{gap:5px}
}
@media(max-width:609px),(max-width:780px) and (min-height:501px){
 #links.cl-active #cl-editors>:not(:first-child){display:none}
 #links.cl-active .cl-view{position:static}
}
@media(max-height:500px) and (min-width:610px){
 #links .cl-grid{grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:10px}
 #links .cl-bar{padding-block:3px}
 #links #cl-map{max-height:calc(100dvh - 160px);margin:3px 0}
 #links .cl-view{position:sticky;top:0}
 #links.cl-active #cl-map{max-height:calc(100dvh - 254px);min-height:105px}
 #links .cl-info{margin:4px 0;padding:5px 8px}
 #links .cl-help{margin:3px 0}
}
@media(max-width:450px){
 #rl-lab>header .rl-seal{display:none}
 #rl-lab>header #rl-title{font-size:16px}
 #rl-lab #links button{padding-inline:5px}
 #rl-lab #links .cl-bar{padding-inline:7px}
 #links .cl-foot #cl-apply{flex-basis:100%}
}
@media(max-width:360px){
 #rl-lab>header #rl-title{font-size:14px}
 #links .cl-bar h2{font-size:15px}
 #rl-lab #links button{font-size:12px}
 #rl-lab #trials #tr-links{font-size:12px;padding-inline:4px}
}
`;
  const root=document.createElement('section');
  root.id='links';root.hidden=true;dialog.append(style,root);
  const $=id=>root.querySelector('#cl-'+id);
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const btn=(id,text,cls='')=>`<button id="cl-${id}" type="button" class="${cls}">${text}</button>`;
  const select=(id,label,opts,value,wide=false)=>`<label class="${wide?'cl-wide':''}">${label}<select id="cl-${id}">${opts.map(([v,t])=>
    `<option value="${v}" ${v===value?'selected':''}>${escape(t)}</option>`).join('')}</select></label>`;
  const focus=(id,scroll=false)=>$(id)?.focus({preventScroll:!scroll});
  const names=['폭풍의 감옥 · 정중앙','폭풍의 감옥 · 빈자리','불길 돌리기','방화선','징검얼음','전도'];
  const skies=[['clear','맑음'],['rain','비'],['dry','가뭄'],['cold','한파']];
  const floors=[['sand','모래판'],['brush','수풀'],['creek','개울'],['mud','진흙']];
  const conditions=[['HIT','적에게 피해를 주면'],['OPEN','룬이 펼쳐지면'],['PAIR','잔흔이 반응하면'],['EMPTY','4초 동안 못 맞히면'],['LAND','땅이 변하면']];
  const fmt=v=>String(+v.toFixed(2));
  const valid=s=>s&&!s.reason&&R.valid(s.runes);
  const element=s=>R.elements[s?.e]||'빈칸';
  const compact=matchMedia('(max-width:780px),(max-height:500px)');
  let opt,own,dirty,lock,phase,trial,previous,comparison,rate,last,acc,sceneLabel,restore,shownEvents;
  function enter(n){
    dialog.classList.add('links');dialog.setAttribute('aria-labelledby','cl-title');root.hidden=false;
    root.innerHTML=`<div class="cl-frame" id="cl-frame">
      <div class="cl-bar">${btn('back','‹ '+(dialog.classList.contains('trials')?'자유 실험전':'연구실'))}
      <h2 id="cl-title">연계 실험</h2>${btn('own','내 주문으로 맞추기','rl-gold')}</div>
      <div id="cl-body"><div class="cl-grid">
      <div id="cl-editors"></div>
      <div class="cl-view">
        <div class="cl-line"><h3 id="cl-scene"></h3><b id="cl-clock"></b></div>
        <canvas id="cl-map" tabindex="0" width="1120" height="640" aria-label="연계 실험 지도. 클릭, 탭 또는 방향키로 조준. Shift와 방향키로 0.1m 조정"></canvas>
        <div id="cl-live" role="status"></div>
        <div id="cl-result"></div>
        <div id="cl-tools" class="cl-line cl-even"></div>
        <div id="cl-summary" class="cl-help"></div>
        <div id="cl-compare"></div>
        <ol id="cl-events"></ol>
      </div></div></div>
      <div class="cl-bar cl-foot">
        ${btn('start','한 번 쏘기','rl-go')}${btn('pause','정지')}${btn('next','6틱 진행')}${btn('rate','1×')}${btn('apply','마을에서 적용','rl-gold')}
      </div></div>
      <div id="cl-confirm" hidden role="alertdialog" aria-modal="true" aria-labelledby="cl-question">
        <div><h3 id="cl-question"></h3><p id="cl-message"></p>
        <div class="cl-line cl-even">${btn('no','취소')}${btn('yes','확인','rl-go')}</div></div>
      </div>`;
    rate=1;previous=comparison=null;restore=null;lock=null;
    load(n,false);focus('start');
  }
  function ask(title,message,yes,no,callback,undo=()=>{}){
    pause();lock={callback,undo,origin:document.activeElement?.id.slice(3)};
    $('question').textContent=title;$('message').textContent=message;
    $('yes').textContent=yes;$('no').textContent=no;
    $('frame').inert=true;$('confirm').hidden=false;focus('no');
  }
  function decide(yes){
    const {callback,undo,origin}=lock;lock=null;
    $('frame').inert=false;$('confirm').hidden=true;
    if(yes)callback();else{undo();focus(origin);}
  }
  function guard(done,undo){
    if(!dirty)return done();
    ask('저장하지 않은 변경이 있어요',own?'적용 전의 주문 설정으로 돌아가요.':'수정한 대여 설정은 이번 실험에서만 쓸 수 있어요.','변경 버리기','계속 편집',done,undo);
  }
  function back(){
    if(lock){decide(false);return;}
    guard(()=>{
      trial?.stop();forecast=[];trial=opt=restore=previous=comparison=lock=null;phase='closed';
      root.hidden=true;root.replaceChildren();dialog.classList.remove('links');
      dialog.setAttribute('aria-labelledby',dialog.classList.contains('trials')?'tr-title':'rl-title');
      leave();
    });
  }
  function load(n,useOwn){
    opt=T.preset(n);own=useOwn;dirty=false;
    const info=own?F.links():null;
    if(own){
      opt.slots=structuredClone(F.slots());
      opt.config=structuredClone(info.config);
    }
    $('own').textContent=own?'대여 체험':'내 주문으로 맞추기';
    $('apply').hidden=!own;
    render(null,true);prepare();$('body').scrollTop=0;
    if(info?.reason)$('status').textContent=info.reason;
    else if(own&&!valid(opt.slots[opt.config.a]))$('status').textContent=(opt.config.a+1)+'번 칸 · '+(opt.slots[opt.config.a]?.reason||'공방 주문과 룬을 장착하세요.');
  }
  const line=(...items)=>'<div class="cl-line cl-even">'+items.join('')+'</div>';
  function source(k){return k==='c'?opt.config.b?.slot:opt.config.a;}
  function possible(key){return C.lands[opt.slots[source(key)]?.e]||[];}
  function caption(k) {
    const edge=opt.config[k];
    return edge.when==='LAND'?edge.land+' 성공 시':conditions.find(([v])=>v===edge.when)?.[1];
  }
  function guide() {
    const {slots,config:c}=opt, a=element(slots[c.a]);
    if(!c.chain || !c.b)return `<b>${c.a+1}번 ${a}</b> 수동 시전 · ${c.chain?'B를 골라 주세요':'연계 꺼짐'}`;
    const first=c.b.when==='HIT'?a+(['바람','얼음','흙','빈칸'].includes(a)?'으로':'로')+' 맞히면':a+' · '+caption('b');
    const target=k=>'<b>'+element(slots[c[k].slot])+'</b> <small style="display:inline">'+fmt(c[k].delay/60)+'초 뒤</small>';
    return first+' → '+target('b')+(c.c?'<br>'+caption('c')+' → '+target('c'):'')+
      (c.d?'<br>'+caption('d')+' → '+target('d'):'');
  }
  function render(id,reset=false){
    const {config:c,slots,weather,floor,charge,mana,n}=opt;
    const open=k=>!reset&&$(k)?$(k).open:k==='settings'&&(own||!compact.matches);
    const fold=(key,title,html)=>`<details id="cl-${key}" ${open(key)?'open':''}><summary>${title}</summary>${html}</details>`;
    const toggle=(k,label)=>`<button id="cl-${k}" type="button" aria-pressed="${c[k]}">${label} · ${c[k]?'켬':'끔'}</button>`;
    const picks=slots.map((s,i)=>[i,(i+1)+'번 '+element(s)+(valid(s)?' · '+s.mana:' · 사용 불가')]);
    const auto=slots.map((s,i)=>[i,(i+1)+'번 '+element(s)+(valid(s)?' · 마력 '+C.fee(s.mana):' · 사용 불가')]);
    function edge(k,label){
      const e=c[k];
      let content=select(k+'-slot',label,[[-1,'연결 안 함'],...auto],e?.slot??-1,!e);
      if(e){
        content+=k==='d'?'<div class="cl-help">A가 4초 동안 못 맞히면 발사해요.</div>':select(k+'-when','연계 조건',conditions,e.when);
        if(e.when==='LAND')content+=select(k+'-land','새로 생긴 지면',possible(k).map(v=>[v,v]),e.land,true);
        content+=select(k+'-delay','기다릴 시간',[[12,'0.2초'],[60,'1초'],[180,'3초']],e.delay)+
          select(k+'-aim','조준', [['point','발생 지점'],['ahead','앞으로 4m']],e.aim);
      }
      return '<div class="cl-fields cl-edge">'+content+'</div>';
    }
    const letters=slots.map((_,i)=>c.a===i?'A':!c.chain?'':['b','c','d'].find(k=>c[k]?.slot===i)?.toUpperCase()||'');
    const cards=slots.map((s,i)=>{
      const clue=valid(s)?[R.moves,R.triggers,R.forms].map((axis,j)=>axis[s.runes[j]][0]).join(' · '):
        (s?.reason||(!s?'공방 주문을 장착하세요.':'룬 세 자리를 장착하세요.'));
      const letter=letters[i]?'<strong class="cl-badge">'+letters[i]+'</strong>':'';
      return `<div style="color:${R.colors[s?.e]||'#b2cbd5'}">${letter}${i+1}번 ${escape(s?.name||element(s))}<small>${escape(clue)}</small></div>`;
    }).join('');
    const setup='<div class="cl-slots">'+cards+'</div>'+
      '<small>각 칸의 룬은 행동 · 발동 조건 · 형태 순서예요.</small>'+
      select('a','A · 수동 시작',picks,c.a)+
      (c.chain?edge('b','A → B · 필수')+(c.b?edge('c','B → C · 선택')+(c.b.when==='HIT'?edge('d','A → D · 대안'):
        '<p class="cl-help">A를 적중 조건으로 고르면 4초 뒤의 대안 D를 추가할 수 있어요.</p>'):''):'')+
      '<div class="cl-help">자동 시전은 장착 룬만 써요. 마력은 60% 올림, 위력은 65%예요.</div>';
    const loan=own?'':fold('loans','대여 룬 바꾸기',slots.map((s,i)=>
      '<div class="cl-fields cl-edge">'+select('loan-'+i+'-e',(i+1)+'번 원소',R.elements.map((name,j)=>[j,name]),s.e)+
      [R.moves,R.triggers,R.forms].map((axis,j)=>select('loan-'+i+'-'+j,['행동','룬 발동 조건','형태'][j],axis.map(([name],v)=>[v,name]),s.runes[j])).join('')+'</div>').join(''));
    const env='<div class="cl-fields">'+select('weather','날씨',skies,weather)+select('floor','지형',floors,floor)+
      select('mana','시작 마력',[28,39,40,60,100,150].map(v=>[v,v]),mana)+
      select('charge','충전량',[1,.9,.89,.5,.12].map(v=>[v,Math.round(v*100)+'%']),charge)+'</div>';
    const why=C.validate(c,slots), budget=C.budget(c,slots);
    $('editors').innerHTML=select('preset',own?'실험 배치 · 내 주문은 그대로':'대여 체험 · 장착과 진행은 그대로',names.map((s,i)=>[i+1,'P'+(i+1)+'  '+s]),n,true)+
      `<div class="cl-info">
        <div class="cl-line"><b>${own?'내 주문':'대여 실험'}</b><span id="cl-budget">${why?'설정 확인':'마력 '+fmt(budget.min)+' · 최대 '+fmt(budget.max)}</span></div>
        <div id="cl-guide">${guide()}</div></div>`+
      line(toggle('chain','연계 사용'),toggle('terrain','지면 사용'))+
      '<div class="cl-note" role="status" id="cl-status">'+escape(why)+'</div>'+
      (c.chain&&c.b?.when==='HIT'&&possible('b').length?line(btn('quick','조건 하나 바꾸기 · '+possible('b')[0],'rl-gold')):'')+
      '<div class="cl-settings">'+fold('settings','네 칸과 연계 조건',setup)+fold('env','날씨 · 지형 · 마력',env)+loan+'</div>';
    if(id)focus(id);
  }
  function adjustLand(c){
    for(const k of ['b','c'])if(c[k]?.when==='LAND'&&!possible(k).includes(c[k].land))
      c[k].land=possible(k)[0]||'';
  }
  function edit(id,change){
    change();adjustLand(opt.config);dirty=true;
    render(id);prepare();
  }
  function change(e){
    e.stopPropagation();
    if(!opt||lock||phase==='run'||phase==='paused')return;
    const id=e.target.id.slice(3), v=e.target.value, [k,field,index]=id.split('-');
    const c=opt.config;
    if(id==='preset'){
      if(own){
        const {n,weather,floor,aim}=T.preset(+v);
        Object.assign(opt,{n,weather,floor,aim});render(id);prepare();
      }else guard(()=>{load(+v,false);focus(id);},()=>{$('preset').value=opt.n;});
      return;
    }
    if(k==='b'&&(field==='when'&&v!=='HIT'&&c.d || field==='slot'&&+v<0&&(c.c||c.d))){
      const clear=field==='slot';
      ask(clear?'뒤의 연결을 함께 지울까요?':'대안 D를 해제할까요?',
        clear?'B를 없애면 C와 D도 해제돼요.':'4초 뒤의 대안은 A의 적중 조건에서만 쓸 수 있어요.',
        '해제하고 변경','취소',()=>{c.d=null;if(clear)c.c=null;update();},()=>render(id));
    }else update();
    function update(){
      edit(id,()=>{
        if(k==='loan'){
          const s=opt.slots[+field], r=s.runes.slice();
          if(index!=='e')r[+index]=+v;
          opt.slots[+field]=T.loan(index==='e'?+v:s.e,+field,r);
        }else if(k==='a') c.a=+v;
        else if(['b','c','d'].includes(k)){
          if(field==='slot') c[k]=+v<0?null:{when:k==='d'?'EMPTY':'HIT',delay:12,aim:'point',land:'',...c[k],slot:+v};
          else {
            c[k][field]=field==='delay'?+v:v;
            if(field==='when')c[k].land=v==='LAND'?possible(k)[0]||'':'';
          }
        }else opt[k]=['weather','floor'].includes(k)?v:+v;
      });
    }
  }
  function quick(){
    const c=opt.config, land=possible('b')[0];
    const done=()=>edit('chain',()=>{c.b.when='LAND';c.b.land=land;c.d=null;c.terrain=true;});
    if(c.d)ask('대안 D를 해제할까요?','지면에서 '+land+' 효과가 생기면 다음 룬을 쏴요. 적중 조건과 대안 D는 함께 해제돼요.','변경하기','취소',done);
    else done();
  }
  function apply(){
    if(!own)return;
    const error=F.apply(structuredClone(opt.config));
    if(!error)dirty=false;
    // Compact result views fold the editor. Keep the save outcome visible there too.
    const status=$('status').offsetWidth?$('status'):$('live');
    status.textContent=error||'마을에서 적용했어요.';
    status.scrollIntoView({block:'nearest'});
  }
  const countHit=events=>events.filter(q=>q.type==='pulse'&&q.after<q.before).length;
  const casts=events=>events.filter(q=>q.type==='cast');
  const ground=events=>events.filter(q=>q.type==='ground');
  const cost=events=>casts(events).reduce((n,q)=>n+q.cost,0);
  const path=events=>casts(events).map(q=>(q.token?.node||(q.slot+1)+'번')+' '+R.elements[q.e]).join(' → ');
  const why=e=>e.land||conditions.find(([id])=>id===e.when)?.[1]||'';
  const explanation=events=>events.filter(q=>q.type==='reserve'||q.type==='stop').map(q=>q.reason||why(q)).join(' · ');
  const resultText=events=>events.filter(q=>q.type==='reaction'||q.type==='ground').map(q=>
    q.name||(q.land?q.land+' '+q.cells.length+'칸'+(q.targets.length?' · '+q.targets.length+'명':''):q.reason)).filter(Boolean).join(' · ');
  let forecast=[];
  function predict(){
    const test=T.create(opt);
    const ok=test.fire();
    if(ok)while(!test.done&&test.tick<1800)test.step();
    forecast=test.log.slice();
    test.stop();
    return ok;
  }
  function prepare(){
    phase='edit';acc=0;shownEvents=0;
    trial?.stop();trial=T.create(opt);
    sceneLabel='P'+opt.n+' '+names[opt.n-1];
    $('scene').textContent=sceneLabel;
    $('clock').textContent='조준 · '+fmt(opt.aim.x)+', '+fmt(opt.aim.z)+' m';
    const ok=predict();
    $('start').disabled=$('next').disabled=!ok;
    $('events').replaceChildren();
    $('result').replaceChildren();
    $('live').textContent=ok?'예상 · '+path(forecast):forecast.at(-1)?.reason;
    $('summary').textContent=['지도를 눌러 조준 · 흰 점선은 예상 경로예요.',resultText(forecast),
      ...ground(forecast).filter(q=>q.land&&q.reason).map(q=>q.reason),forecast.find(q=>q.type==='stop')?.reason].filter(Boolean).join(' ');
    controls();compare();draw();
  }
  function controls(){
    const playing=['run','paused'].includes(phase);
    root.classList.toggle('cl-active',phase!=='edit');
    $('map').setAttribute('aria-disabled',String(playing));
    $('start').textContent=playing?'중단 · 수정':phase==='result'?'같은 조건':'한 번 쏘기';
    $('pause').disabled=!playing;
    $('pause').textContent=phase==='paused'?'재개':'정지';
    $('rate').textContent=rate+'×';
    $('own').disabled=$('apply').disabled=playing;
    $('editors').querySelectorAll('button,select').forEach(el=>el.disabled=playing);
    $('tools').innerHTML=playing?
      opt.slots.map((s,i)=>valid(s)?btn('manual-'+i,(i+1)+' '+element(s)):'').join(''):
      phase==='result'?btn('edit','조합 수정')+(opt.config.chain?btn('disable','연계 끄기'):''):'';
  }
  function compare(){
    const record=(tag,o)=>o?`<div><small>${tag} · ${escape(o.label)}</small>${escape(o.path)}<small>소모 ${o.spent} · 잔량 ${o.mana} · 적중 ${o.hits}<br>${escape(o.why)}<br>${escape(o.land)}</small></div>`:'';
    $('compare').innerHTML=phase==='result'&&comparison?
      record('직전',comparison)+record('이번',previous):
      previous&&phase==='edit'?record('직전',previous)+btn('restore','직전 설정 복원'):'';
  }
  function describe(e){
    const node=e.token?.node, tag=node?node+' · ':'';
    switch(e.type){
      case 'start':case 'auto':return '';
      case 'reserve':return tag+why(e)+' → '+e.due+'틱에 발사 예정';
      case 'cast':return tag+R.elements[e.e]+' 발사 · 충전 '+Math.round(e.charge*100)+'% · −'+fmt(e.cost)+' · 잔량 '+fmt(e.mana);
      case 'pulse':return e.after<e.before?tag+'표적 '+e.foe+' 직접 적중 · HP '+fmt(e.before)+' → '+fmt(e.after):'';
      case 'ground':{
        const end=e.cells[0]?.until;
        const result=e.land?e.land+' 성공 · '+e.cells.length+'칸'+(e.targets.length?' · '+e.targets.length+'명 감속':''):'';
        return tag+[result,e.reason,end?end+'틱에 종료':''].filter(Boolean).join(' · ');
      }
      default:return e.text;
    }
  }
  function live(){
    const {log,tick,foes,mana,pending}=trial, reason=log.findLast(q=>q.type==='stop')?.reason;
    $('clock').textContent=(tick/60).toFixed(2)+'초 · '+tick+'틱';
    const next=pending?(pending.aim?pending.token.node+' 예약':why(pending))+' · '+(Math.max(0,pending.due-tick)/60).toFixed(1)+'초 남음':
      phase==='result'?reason||'완료':'룬 관찰 중';
    $('live').textContent=path(log)+' · '+next;
    if(shownEvents===log.length&&phase!=='result')return;
    shownEvents=log.length;
    const spent=cost(log),hits=countHit(log), damage=foes.reduce((n,f)=>n+1000-f.hp,0);
    $('result').innerHTML=[['소모',fmt(spent)],['잔량',fmt(mana)],['직접 적중',hits],['피해',fmt(damage)]].map(([k,v])=>'<div><small>'+k+'</small>'+v+'</div>').join('');
    const water=opt.floor==='creek'?'개울 6m 통과 '+fmt(trial.travel)+'초':'';
    $('summary').textContent=[phase==='result'?explanation(log):'위의 번호를 누르면 그 주문을 수동 시전해요.',
      resultText(log),water,spent?'마력당 피해 '+fmt(damage/spent):''].filter(Boolean).join(' · ');
    $('events').innerHTML=log.map(q=>{const text=describe(q);return text?'<li><time>'+q.tick+'틱</time><span>'+escape(text)+'</span></li>':'';}).join('');
    if(phase==='result'){
      comparison=previous;
      previous={label:sceneLabel,path:path(log),spent:fmt(spent),hits,mana:fmt(mana),why:explanation(log),land:resultText(log)};
      restore={own,opt:structuredClone(opt)};
      compare();
    }
  }
  function pause(){
    if(phase==='run'){phase='paused';controls();}
  }
  function resume(){
    phase='run';last=performance.now();controls();
  }
  function start(single){
    if(phase==='result')prepare();
    if(phase!=='edit'||$('start').disabled)return;
    if(!trial.fire()){$('live').textContent=trial.log.at(-1)?.text;return;}
    phase='paused';acc=0;controls();compare();
    focus(single?'next':'pause');$('body').scrollTop=0;
    if(compact.matches) $('map').scrollIntoView({block:'nearest'});
    if(single)advance(6);else{resume();live();draw();}
  }
  function advance(steps){
    for(let n=0;n<steps&&!trial.done;n++)trial.step();
    if(trial.done){
      phase='result';controls();
      if(!$('frame').contains(document.activeElement)||document.activeElement.disabled)focus('start');
    }
    live();draw();
  }
  function frame(now){
    if(phase!=='run')return;
    if(document.hidden){pause();return;}
    acc+=Math.min(150,Math.max(0,now-last))*.06*rate;last=now;
    const steps=Math.floor(acc);acc-=steps;
    if(steps)advance(steps);
  }
  function place(x,z){
    if(!['edit','result'].includes(phase))return;
    x=Math.min(16,Math.max(-2,x));z=Math.min(7,Math.max(-7,z));
    const k=Math.max(1,Math.hypot(x,z)/16);
    opt.aim={x:x/k,z:z/k};prepare();
  }
  function revise(){
    const failed=trial.log.findLast(e=>e.type==='stop')?.token?.node;
    prepare();$('settings').open=true;
    const target=({A:'b-when',B:'b-slot',C:'c-slot',D:'d-slot'})[failed];
    focus(target&&$(target)?target:'a',true);
  }
  root.addEventListener('change',change);
  root.addEventListener('click',e=>{
    e.stopPropagation();
    if(e.target===$('map')&&e.detail>0){
      const b=$('map').getBoundingClientRect();
      place(Math.round((e.clientX-b.left)*280/b.width-60)/10,Math.round((e.clientY-b.top)*160/b.height-80)/10);return;
    }
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    const id=b.id.slice(3);
    if(lock){if(id==='yes'||id==='no')decide(id==='yes');return;}
    const c=opt.config;
    switch(id){
      case 'back':back();break;
      case 'own':guard(()=>{load(opt.n,!own);focus('own');});break;
      case 'quick':quick();break;
      case 'disable':case 'chain':edit('chain',()=>{c.chain=!c.chain;});break;
      case 'terrain':
        if(c.terrain&&c.chain&&[c.b,c.c].some(q=>q?.when==='LAND'))
          ask('지면과 연계를 함께 끌까요?','땅이 변하는 조건을 사용하고 있어요.','함께 끄기','취소',()=>edit(id,()=>{c.chain=c.terrain=false;}));
        else edit(id,()=>{c.terrain=!c.terrain;});
        break;
      case 'start':if(phase==='run'||phase==='paused')revise();else start(false);break;
      case 'pause':if(phase==='paused')resume();else pause();break;
      case 'rate':rate=rate===1?.25:1;$('rate').textContent=rate+'×';break;
      case 'next':
        if(phase==='run'||phase==='paused'){pause();advance(6);}
        else start(true);
        break;
      case 'edit':revise();break;
      case 'restore':guard(()=>{
        own=restore.own;opt=structuredClone(restore.opt);dirty=own;
        $('own').textContent=own?'대여 체험':'내 주문으로 맞추기';$('apply').hidden=!own;
        render('preset',true);prepare();$('body').scrollTop=0;
      });break;
      case 'apply':apply();break;
      default:if(id.startsWith('manual-')){trial.fire(+id.at(-1));live();draw();}
    }
  });
  root.addEventListener('keydown',e=>{
    if(e.target!==$('map')||!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const {x,z}=opt.aim, u=e.shiftKey?.1:1;
    place(x+u*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),z+u*((e.key==='ArrowDown')-(e.key==='ArrowUp')));
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  function draw(){
    const g=$('map').getContext('2d'), preview=phase==='edit', events=preview?forecast:trial.log;
    const pt=p=>[120+p.x*20,160+p.z*20];
    function line(x,y,u,v,col,w=1){
      g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    function circle(x,y,r,col,w=1,fill=false){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=w;
      if(fill){g.fillStyle=col;g.fill();}else{g.strokeStyle=col;g.stroke();}
    }
    function label(text,x,y,col='#e4f5ed'){
      g.font='bold 16px sans-serif';g.fillStyle=col;g.fillText(text,x,y);
    }
    function arrow(x,y,u,v,col,w){
      const a=Math.atan2(v-y,u-x);
      line(x,y,u,v,col,w);
      for(const d of [-.57,.57])line(u,v,u-10*Math.cos(a+d),v-10*Math.sin(a+d),col,w);
    }
    const time=trial.tick;
    function cell(x,y,kind,until){
      const col={wet:'#4db4f5',ice:'#a4edff',fire:'#ff984c',earth:'#ffce80',brush:'#8fb45d',creek:'#3d9fcf',mud:'#9d735f'}[kind];
      g.fillStyle=col+(until?'61':'2b');g.fillRect(x-19,y-19,38,38);
      g.strokeStyle=col+(until?'d0':'66');g.lineWidth=until?2:1;g.strokeRect(x-19,y-19,38,38);
      const ink=col+(until?'ff':'99');
      if(kind==='wet'||kind==='creek'){
        for(let j=-9;j<=10;j+=9){
          g.beginPath();g.moveTo(x-16,y+j);g.bezierCurveTo(x-5,y+j-9,x+4,y+j+9,x+16,y+j);g.stroke();
        }
      }else if(kind==='fire'){
        for(const d of [-1,1]){
          line(x,y+11,x+10*d,y+2,ink,3);line(x+10*d,y+2,x+7*d,y-11,ink,3);
          line(x+7*d,y-11,x,y-3,ink,3);
        }
      }else if(kind==='ice'){
        for(let j=-1;j<=1;j++)line(x-10+6*j,y+10+6*j,x+10+6*j,y-10+6*j,ink,2);
        if(until&&until-time<=60){
          line(x-9,y-16,x+3,y,ink,3);line(x+3,y,x-4,y+16,ink,3);label('1초',x-12,y-22);
        }
      }else if(kind==='brush'){
        const shift=((x*3+y*7)%13)-6, h=5+(x+y*3)%5;
        for(let j=-1;j<=1;j++)line(x+shift,y+h,x+shift+7*j,y-h,ink,1.7);
      }else for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)circle(x+10*i,y+10*j,2,ink,1,true);
    }
    g.setTransform(2,0,0,2,0,0);
    const fill=g.createRadialGradient(285,144,8,280,160,315);
    fill.addColorStop(0,'#1b404c');fill.addColorStop(1,'#06131f');
    g.fillStyle=fill;g.fillRect(0,0,560,320);
    for(let x=20;x<560;x+=40)line(x,0,x,320,'#b1e1d723');
    for(let y=20;y<320;y+=40)line(0,y,560,y,'#b1e1d723');
    for(const r of [80,160,240,320])circle(120,160,r,'#9de9e32c');
    for(let x=0;x<560;x+=40)for(let y=0;y<320;y+=40){
      const creek=opt.floor==='creek'&&y===160&&x>=240&&x<=320;
      if(opt.weather==='cold'&&(opt.floor==='mud'||creek))cell(x,y,'ice');
      else if(creek)cell(x,y,'creek');
      else if(opt.floor==='brush'||opt.floor==='mud')cell(x,y,opt.floor);
    }
    for(const q of trial.ground.cells.values())cell(...pt(q),q.kind,q.until);
    g.lineCap='round';
    for(const m of trial.engine.marks)circle(...pt(m),26,R.colors[m.e]+'99',1.5);
    if(preview)g.setLineDash([6,7]);
    for(const a of casts(events)){
      const [x,y]=pt(a);
      arrow(120,160,x,y,preview?'#f8feffdd':R.colors[a.e],preview?2:4);
    }
    for(const q of ground(events)){
      const nodes=q.cells;
      if(preview){
        g.strokeStyle='#f2ffffcc';g.lineWidth=2;
        for(const c of nodes){const [x,y]=pt(c);g.strokeRect(x-18,y-18,36,36);}
      }
      if(q.land==='확산'||q.land==='전도'){
        const col=q.land==='확산'?'#9fffd4':'#dcacff';
        const start=events.find(v=>v.type==='trigger'&&v.id===q.id);
        let p=start||q;
        for(const node of nodes){
          if(node.x!==p.x||node.z!==p.z)arrow(...pt(p),...pt(node),col,3);
          p=node;
        }
      }
      if(q.blocked){
        const [x,y]=pt(q.blocked);
        line(x-10,y-10,x+10,y+10,'#ff8766',3);line(x+10,y-10,x-10,y+10,'#ff8766',3);
      }
    }
    g.setLineDash([]);
    for(const a of trial.engine.areas)circle(...pt(a),a.h===3?40:70,R.colors[a.e]+'a5',2);
    for(const a of trial.engine.shots)circle(...pt(a),7,R.colors[a.e],1,true);
    for(const a of events.filter(e=>e.type==='trigger')){
      const [x,y]=pt(a);
      if(!preview&&time-a.tick<24)circle(x,y,18+(time-a.tick)*2,R.colors[a.e]+'a9',2);
    }
    for(const f of trial.foes){
      const [x,y]=pt(f), slow=trial.ground.slow(f)<1;
      const ink=f.dead?'#79848c':slow?'#d8a1ff':f.root>0?'#a2e8ff':'#ffaf7d';
      circle(x,y,11,'#0b1724',1,true);circle(x,y,11,ink,2);circle(x,y,5,ink,1,true);
      if(slow)label('½',x-6,y-24,ink);
      line(x-11,y+14,x+11,y+14,'#345964',3);line(x-11,y+14,x-11+22*f.hp/1000,y+14,ink,3);
    }
    circle(120,160,15,'#102331',1,true);circle(120,160,15,'#7cf3d7',2);
    const gem=[[120,150],[128,160],[120,170],[112,160],[120,150]];
    for(let i=1;i<gem.length;i++)line(...gem[i-1],...gem[i],'#c3fff1',2);
    label('나',113,198,'#9af5e4');
    const [x,y]=pt(opt.aim);
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      const dx=Math.cos(a),dy=Math.sin(a);line(x+dx*16,y+dy*16,x+dx*23,y+dy*23,'#fff',2.5);
    }
    circle(x,y,18,'#ffffffa8',1);
    g.fillStyle='#071b28df';g.fillRect(0,0,560,35);
    label(skies.find(a=>a[0]===opt.weather)[1]+' · '+floors.find(a=>a[0]===opt.floor)[1],14,23,'#a6d7e6');
    label(preview?'발사 예상':phase==='paused'?'일시정지':'실제 결과',470,23,preview?'#ffdc90':'#99efd4');
  }
  function trialExit(){
    // Browser Back can close the suspended free trial without closing the lab.
    dialog.setAttribute('aria-labelledby','cl-title');
    $('back').textContent='‹ 연구실';
  }
  return {enter,frame,back,trialExit,get active(){return !root.hidden;}};
};
