globalThis.RuneLab=(()=>{
  'use strict';
  const R=RuneRules,F=RuneField, $=id=>document.getElementById('rl-'+id);
  const style=`
#rl-lab{position:fixed;inset:0;width:min(1050px,97vw);max-width:none;max-height:none;height:min(738px,97dvh);margin:auto;padding:0;background:linear-gradient(145deg,#122837,#091824 65%);border:1px solid #957c53;border-radius:19px;color:#f6efd9;box-shadow:0 20px 80px #0009;font:15px/1.45 var(--rpg-font,sans-serif);text-align:left;user-select:text;touch-action:pan-y;pointer-events:auto}
#rl-lab::backdrop{background:#030c18cd;backdrop-filter:blur(4px)}
#rl-lab,#rl-lab *{box-sizing:border-box}
#rl-lab[open]{display:flex;flex-direction:column}
#rl-lab :is(button,select){touch-action:manipulation;min-width:0;min-height:40px;font:600 14px/1.24 var(--rpg-font,sans-serif);letter-spacing:0;color:#ede9da;background:#192f3d;border:1px solid #385466;border-radius:9px;padding:6px 8px;cursor:pointer;box-shadow:none;text-shadow:none;white-space:normal}
#rl-lab button:hover,#rl-lab select:hover{border-color:#d2c397}
#rl-lab :focus-visible{outline:2px solid #fada86;outline-offset:-3px}
#rl-lab button:disabled{opacity:.47;cursor:default}
#rl-lab [aria-pressed=true]{color:#abffdf;background:#174444;border-color:#6ac9b1}
#rl-lab .rl-go{color:#072e2c;background:linear-gradient(115deg,#b3f3d2,#62d3be);border-color:#aaf9e4;font-weight:800}
#rl-lab .rl-gold{color:#ffd99a}
#rl-lab header,#rl-lab footer{display:flex;align-items:center;gap:8px;padding:12px 19px}
#rl-lab header{border-bottom:1px solid #46595c}
#rl-lab h2,#rl-lab h3{margin:0;font-weight:700;letter-spacing:0;color:#fff0c8}
#rl-lab h2{font:700 24px/1.2 var(--rpg-display,serif);flex:1}
#rl-lab h3{font-size:16px}
#rl-lab .rl-seal{color:#e7c882;width:38px;height:38px}
#rl-lab #rl-close{font-size:22px;width:42px}
#rl-lab main{padding:14px 19px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;flex:1;touch-action:pan-y}
#rl-lab .rl-grid{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:15px;align-items:start}
#rl-lab .rl-card{border:1px solid #355060;border-radius:13px;padding:13px;background:#0e1f2e;min-width:0}
#rl-lab .rl-line{display:flex;align-items:center;justify-content:space-between;gap:6px}
#rl-lab .rl-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#rl-lab #rl-slots{grid-template-columns:repeat(4,minmax(0,1fr));margin:0 0 12px}
#rl-lab #rl-slots button{display:flex;align-items:center;gap:8px;text-align:left;overflow:hidden;padding:8px 10px}
#rl-lab #rl-slots span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rl-lab #rl-slots i{border:1px solid currentColor;border-radius:50%;width:26px;display:grid;place-items:center;flex-shrink:0;font-style:normal;height:26px}
#rl-lab #rl-steps{margin:11px 0}
#rl-lab #rl-steps button{min-height:60px;font-size:16px}
#rl-lab small{display:block;font-size:12px;font-weight:500;line-height:1.42;color:#b3c9d3}
#rl-lab #rl-options{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
#rl-lab #rl-options button{min-height:62px;padding:6px 2px}
#rl-lab #rl-options svg{width:23px;height:23px;display:block;margin:0 auto 4px;stroke:currentColor}
#rl-lab #rl-tip{margin:10px 0;color:#abebda;min-height:39px;font-size:14px}
#rl-lab #rl-map{display:block;width:100%;border-radius:10px;margin:8px 0;cursor:crosshair;background:#081521;touch-action:manipulation}
#rl-lab .rl-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;margin:9px 0}
#rl-lab .rl-stats b{display:block;font-size:18px;color:#fae3b6;font-variant-numeric:tabular-nums}
#rl-lab .rl-stats div{text-align:center;background:#142d3a;padding:6px 1px}
#rl-lab #rl-sim{flex:1}
#rl-lab select{width:100%;font-size:13px;padding-inline:4px;min-height:38px}
#rl-lab label{font-size:12px;color:#b3c9d3;min-width:0}
#rl-lab label select{margin-top:3px}
#rl-lab #rl-env{grid-template-columns:1fr 1fr;gap:8px}
#rl-lab #rl-score{color:#acdfd7;font-size:14px;min-height:21px}
#rl-lab #rl-compare{margin-top:4px}
#rl-lab #rl-guide{border-left:2px solid #78e4cf;padding-left:8px;margin:6px 0 10px;word-break:keep-all;font-size:13px;line-height:1.5;color:#c0e1e7}
#rl-lab #rl-guide b{color:#ffd38c;font-weight:600}
#rl-lab footer{background:#102736;border-top:1px solid #416172;flex-wrap:wrap}
#rl-lab #rl-message{flex:1;font-size:14px;word-break:keep-all}
#rl-lab #rl-equip{padding:9px 22px}
#rl-lab #rl-list{margin-top:10px;grid-template-columns:repeat(3,1fr);gap:10px}
#rl-lab #rl-list button{text-align:left;padding:12px;line-height:1.55}
#rl-lab #rl-list b{color:#ffdaa1;font-size:16px;display:block}
#rl-lab [hidden]{display:none!important}
@media(max-width:780px){#rl-lab{height:100dvh;width:100vw;border:0;border-radius:0}#rl-lab header,#rl-lab footer{padding:8px 12px}#rl-lab main{padding:9px 10px}#rl-lab .rl-grid{grid-template-columns:minmax(0,1fr);gap:10px}#rl-lab #rl-list{grid-template-columns:1fr 1fr}#rl-lab #rl-slots button{padding:7px 4px;gap:3px;justify-content:center;font-size:13px}#rl-lab #rl-slots i{border:0;width:12px;height:19px}#rl-lab .rl-card{padding:10px}#rl-lab #rl-options button{min-height:53px}#rl-lab #rl-steps{margin:6px 0}#rl-lab #rl-steps button{min-height:48px}#rl-lab #rl-tip{min-height:20px;margin:7px 0}#rl-lab #rl-env{grid-template-columns:1fr 1fr}#rl-lab h2{font-size:20px}#rl-lab #rl-message{font-size:12px}#rl-lab #rl-equip{padding:7px 10px}#rl-lab #rl-map{max-height:34vh;object-fit:fill}#rl-lab footer{padding-bottom:max(8px,env(safe-area-inset-bottom))}}
@media(max-height:480px){#rl-lab header,#rl-lab footer{padding:3px 10px}#rl-lab .rl-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)}#rl-lab #rl-map{max-height:none}#rl-lab #rl-options button{font-size:12px}#rl-lab #rl-list{grid-template-columns:1fr 1fr}}
@media(max-width:360px){#rl-lab .rl-seal{display:none}#rl-lab #rl-slots i{display:none}#rl-lab #rl-message{flex-basis:42%}#rl-lab #rl-equip{padding-inline:6px}}
`;
  const paths=[
    ['M3 12h18m-7-7 7 7-7 7','M3 20C6 18 4 5 16 6m-4-4 5 4-5 4 M17 14a4 4 0 1 0 .1 0','M4 7h11a5 5 0 1 1 0 10H4m5-5-5 5 5 5','M18 6a9 9 0 1 0 2 3m-6-4 5 2-2-5 M12 10a2 2 0 1 0 .1 0','M2 12h19M7 12l10-9M7 12l10 9','M7 12a6 6 0 1 0 0-.1M10 12a3 3 0 1 0 0-.1 M2 3l6 5','M2 12Q7-5 12 12t10 0','M2 4h7l-5 8h7l-5 8m10-16h6l-6 8h6l-6 8'],
    ['M4 12h15m-5-5 5 5-5 5M21 4v16','M3 3l18 18M21 3 3 21M12 2v20M2 12h20','M4 12a8 8 0 1 0 0-.1M12 6v6l4 3','M2 12h7l-3-3m3 3-3 3m16-3h-7l3-3m-3 3 3 3M12 3v18','M12 2Q0 16 9 20Q24 23 12 2M8 15l2 2','M13 2Q3 10 7 19Q22 25 18 8L14 12Z','M13 2 4 14h7l-1 8 10-12h-8Z','M9 7a6 6 0 1 0 .1 0M16 5a6 6 0 1 0 .1 0'],
    ['M2 9h20M2 15h20M6 5v14','M3 12 19 3Q23 12 19 21Z','M6 4 2 16m11-13L7 21m14-16-4 12','M4 18h16M6 16a6 6 0 0 1 12 0M12 3v4M3 6l3 3m15-3-3 3','M3 12a9 9 0 1 0 0-.1M12 3l8 14H4ZM12 21 4 8h16Z','M8 12 3 17l4 4 6-6M16 12l5-5-4-4-6 6M8 16l8-8']
  ];
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const opts=arr=>arr.map((x,i)=>`<option value="${i}">${x}</option>`).join('');
  const axes=[R.moves,R.triggers,R.forms], labels=['행동','발동 조건','형태'];
  let links,trials,openTrials,d,slot,p,r,tab,aim,back,sim,previous,raf,paused,speed,ctx,catalog;
  const ledger=[];
  const button=(id,label,extra='')=>`<button type="button" id="rl-${id}" class="${extra}">${label}</button>`;
  function init(){
    d=document.createElement('dialog');d.id='rl-lab';d.setAttribute('aria-labelledby','rl-title');
    d.innerHTML=`<style>${style}</style>
    <header><svg class="rl-seal" viewBox="0 0 40 40" stroke="currentColor" fill="none"><circle cx="20" cy="20" r="18"/><path d="M20 2 35 29H5ZM20 38 5 11H35Z"/><circle cx="20" cy="20" r="5"/></svg><h2 id="rl-title">마법 연구실</h2>${button('chain','연계')}${button('trials','시험장')}${button('book','반응 도감','rl-gold')}${button('close','×')}</header>
    <main id="rl-main"><div id="rl-editor"><div id="rl-slots" class="rl-row"></div>
    <div class="rl-grid"><section class="rl-card"><div class="rl-line"><h3 id="rl-heading">룬 조합</h3><small id="rl-cost"></small></div>
    <div class="rl-row" id="rl-steps"></div><div id="rl-options" class="rl-row"></div><div id="rl-tip"></div>
    <div class="rl-row" id="rl-env">
    ${[['foes','실험 표적',['단일 표적','이동 무리','밀집 무리','다가오는 적','사방 포위']],['weather','환경',['맑음','비 · 젖음','연소 중']],['charge','충전량',['100%','50%','즉시 시전','90%','89%']],['mark','선행 잔흔',['없음',...R.elements]]].map(([id,l,a])=>`<label>${l}<select id="rl-${id}">${opts(a)}</select></label>`).join('')}
    </div>
    <label style="display:block;margin-top:8px">최근 실험 · 최대 5회<select id="rl-record"><option>기록 없음</option></select></label>
    </section>
    <section class="rl-card" id="rl-practice"><div class="rl-line"><h3>실험 마법진</h3><small>지도를 눌러 조준 · 최대 16m</small></div>
    <canvas id="rl-map" width="960" height="480" aria-label="왼쪽 마법사에서 오른쪽 표적을 향한 실험 지도"></canvas>
    <small id="rl-guide"></small>
    <div class="rl-line">${button('sim','시험 시전','rl-go')}${button('pause','정지')}${button('next','한 단계')}${button('speed','1×')}</div>
    <div class="rl-stats">${['추가 피해','마력당 피해','밀림 거리','감속 누계'].map((x,i)=>`<div><small>${x}</small><b id="rl-n${i}">0</b></div>`).join('')}</div>
    <div id="rl-score" role="status"></div><small id="rl-compare"></small>
    <small>룬만 측정해요. 원래 주문 피해와 적 방어는 제외돼요.</small>
    </section></div></div>
    <section id="rl-catalog" hidden><h3>원소 반응 12종</h3><p>룬이 펼쳐진 곳에 잔흔이 4초간 남아요. 다른 시전의 룬을 2.6m 안에서 펼치면 순서에 관계없이 반응해요. 아래에서 골라 무료로 시험해 보세요.</p><div id="rl-list" class="rl-row"></div></section></main>
    <footer><div id="rl-message" role="status"></div>${button('remove','해제')}${button('equip','룬 장착','rl-go')}</footer>`;
    document.body.append(d);ctx=$('map').getContext('2d');
    links=ChainLab(d,()=>{
      if(trials.active){document.getElementById('tr-links')?.focus({preventScroll:true});return;}
      if(sim.running)raf=requestAnimationFrame(sim.frame);
      $('chain').focus({preventScroll:true});
    });
    const openLinks=n=>{
      paused=true;controls();cancelAnimationFrame(raf);
      links.enter(n);
    };
    $('chain').onclick=()=>openLinks(1);
    trials=TrialView(d,()=>{
      if(links.active){links.trialExit();return;}
      if(sim.running)raf=requestAnimationFrame(sim.frame);
      $('trials').focus({preventScroll:true});
    },()=>openLinks(1));
    openTrials=scene=>{
      paused=true;controls();cancelAnimationFrame(raf);
      trials.enter([sim.element,...r],scene);
    };
    $('trials').onclick=()=>openTrials();
    $('close').setAttribute('aria-label','연구실 닫기');
    $('list').innerHTML=R.pairs.map(([a,b,name,k,p,t,desc],i)=>`<button data-pair="${i}"><span style="color:${R.colors[a]}">${R.elements[a]}</span> + <span style="color:${R.colors[b]}">${R.elements[b]}</span><b>${name}</b><small>${desc}<br>추가 ${Math.round(100*k)}% · ${p?'충격 '+p+' ':''}${t?'감속 '+t+'초':''}</small></button>`).join('');
    d.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.slot!=null)select(+b.dataset.slot);
      if(b.dataset.step!=null){tab=+b.dataset.step;render();if(sim?.element!==el())prepare();}
      if(b.dataset.option!=null){r[tab]=+b.dataset.option;render();prepare();}
      for(const k of ['slot','step','option'])if(b.dataset[k]!=null)d.querySelector('[data-'+k+'="'+b.dataset[k]+'"]')?.focus({preventScroll:true});
      if(b.dataset.pair!=null){
        const [a,b2]=R.pairs[+b.dataset.pair];toggle(false);$('mark').value=a+1;
        $('foes').value=2;aim={x:9,z:0};r=[7,0,4];render();start(b2);
        $('message').textContent='도감 대여 · '+R.elements[b2]+' 속성으로 실험 중이에요. 장착에는 원래 주문 속성을 써요.';
        $('equip').disabled=true;
      }
    });
    d.addEventListener('change',ev=>{
      if(ev.target===$('record')){
        const q=ledger[+$('record').value];if(!q)return;
        select(q.slot);aim={...q.aim};r=[...q.r];
        ['foes','weather','charge','mark'].forEach((id,i)=>$(id).value=q.env[i]);
        render();start(q.element);return;
      }
      render();prepare();
    });
    d.addEventListener('keydown',e=>e.stopPropagation());
    d.oncancel=e=>{e.preventDefault();if(links.active)links.back();else if(trials.active)trials.back();else close();};
    $('map').onclick=e=>{
      const b=$('map').getBoundingClientRect();
      aim={x:(e.clientX-b.left)*24/b.width-4,z:(e.clientY-b.top)*12/b.height-6};
      const k=Math.max(1,Math.hypot(aim.x,aim.z)/16);aim.x/=k;aim.z/=k;
      render();prepare();
    };
    $('close').onclick=close;$('book').onclick=()=>toggle(!catalog);
    $('sim').onclick=()=>{render();start();};
    $('speed').onclick=()=>{speed=speed===1?.25:1;$('speed').textContent=speed+'×';};
    $('pause').onclick=()=>{if(!sim?.running)return;paused=!paused;controls();};
    $('next').onclick=()=>{if(!sim?.running)start();paused=true;for(let i=0;i<6&&sim.running;i++)tick();paint();controls();};
    $('equip').onclick=()=>save(r);$('remove').onclick=()=>save(null);
  }
  function toggle(on){
    catalog=on;$('catalog').hidden=!on;$('editor').hidden=on;$('book').textContent=on?'조합으로':'반응 도감';
    $('main').scrollTop=0;d.querySelector('footer').hidden=on;
    if(on){paused=true;controls();}
  }
  function open(from){
    if(!d)init();if(d.open)return;
    back=from;speed=1;$('speed').textContent='1×';previous=null;
    for(const el of d.querySelectorAll('select'))el.selectedIndex=0;records();
    aim={x:9,z:0};toggle(false);select(Math.min(3,Math.max(0,craftSel)));
    d.showModal();$('main').scrollTop=0;
    const scene=new URLSearchParams(location.search).get('trial');
    if(from==='entry' && scene==='links'){
      const n=Number(new URLSearchParams(location.search).get('p'));
      links.enter(Number.isInteger(n)&&n>=1&&n<=6?n:1);
    }else if(from==='entry' && Object.hasOwn(RuneTrials.scenes,scene))openTrials(scene);
  }
  function close(){trials.reset();cancelAnimationFrame(raf);d.close();if(back==='entry')beginPlay('lab');}
  function save(q) {
    const error=F.equip(slot,p,q);
    if(error){$('message').textContent=error;return;}
    p=loadout[slot];render();if(sim?.element!==el())prepare();
    $('message').textContent=(slot+1)+'번 '+(q?'룬 장착 완료 · 시전당 마력 '+p.mana:'룬 해제 완료 · 원래 주문으로 돌아왔어요.');
  }
  function select(i){slot=i;p=loadout[i];r=p?.runes?[...p.runes]:[1,0,4];tab=0;render();prepare();}
  const el=()=>Math.max(0,F.element(p));
  function render(){
    $('slots').innerHTML=Array.from({length:4},(_,i)=>{
      const s=loadout[i],name=s?.recipe?WorkshopRules.nameOf(s.recipe):'빈칸';
      return `<button data-slot="${i}" aria-pressed="${i===slot}"><i style="color:${R.colors[F.element(s)]||'#b8c4c9'}">${i+1}</i><span>${s?.runes?'✦ ':''}${esc(name)}</span></button>`;
    }).join('');
    $('steps').innerHTML=axes.map((a,i)=>`<button data-step="${i}" aria-pressed="${i===tab}"><small>${labels[i]}</small>${a[r[i]][0]}</button>`).join('');
    $('options').innerHTML=axes[tab].map(([name],i)=>`<button data-option="${i}" aria-pressed="${r[tab]===i}"><svg viewBox="0 0 24 24" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="${paths[tab][i]}"/></svg>${name}</button>`).join('');
    const chosen=axes[tab][r[tab]];
    $('tip').textContent=chosen[1]+' · 마력 +'+chosen[2];
    $('heading').textContent=p?.recipe?WorkshopRules.nameOf(p.recipe):'연습용 불꽃';
    const base=(p?.mana||0)-(p?.runes?R.fee(p.runes):0);
    $('cost').textContent=R.elements[el()]+' · 마력 '+(+base.toFixed(2))+' + '+R.fee(r)+' = '+(+(base+R.fee(r)).toFixed(2));
    const why=F.reason(p);
    $('equip').disabled=!!why;$('remove').disabled=!!why||!p?.runes;
    $('message').textContent=why||((p.runes?'장착 중 · '+p.runes.map((v,i)=>axes[i][v][0]).join(' / '):'기존 주문에 룬 마법이 한 번 더 나가요.')+'  장착은 무료예요.');
  }
  const me={x:0,z:0};
  function prepare(element=el()){
    cancelAnimationFrame(raf);paused=false;
    const mode=+$('foes').value, sky=+$('weather').value, charge=[1,.5,.12,.9,.89][+$('charge').value];
    const layout=[[[9,0]],[[7,1],[10,-2],[12,2]],[[9,0],[9,2],[9,-2],[11,.8],[12,-1.1]],[[9,0]],[[3,0],[0,3],[-3,0],[0,-3]]][mode];
    const foes=layout.map(([x,z],id)=>({x,z,z0:z,id,rad:.45,burn:sky===2?1:0,slow:0,kx:0,kz:0,flash:0}));
    const s=sim={mode,sky,element,charge,foes,time:0,refund:0,dmg:0,slow:0,push:0,hits:0,fired:0,reaction:'',trace:[],fx:[],running:false,fee:R.fee(r),name:R.elements[element]+' '+r.map((v,i)=>axes[i][v][0]).join('·')};
    s.world=R.create((kind,a,fx)=>{
      if(kind==='miss')return;
      if(kind==='trigger'){s.fired++;return;}
      if(kind==='reaction')s.reaction=fx.name;
      s.refund+=fx.refund||0;
      s.fx.push({...a,h:kind==='reaction'?-1:a.h,radius:fx.r,targets:fx.targets.map(f=>({...f})),life:.6});
      fx.targets.forEach((f,i)=>{
        f.flash=.25;s.hits++;
        s.dmg+=a.body*R.targetPower(kind,a,fx,i);
        f.slow=Math.max(f.slow,fx.slow);
        const l=R.dist(f,a);
        f.kx+=(l?(f.x-a.x)/l:a.dx)*fx.push;f.kz+=(l?(f.z-a.z)/l:a.dz)*fx.push;
      });
    });
    if(+$('mark').value)s.world.mark(aim,+$('mark').value-1);
    $('compare').textContent=previous?'직전 '+previous.name+' · 피해 '+previous.dmg.toFixed(1):'';
    s.preview=predict(s);
    const help=[];
    if(r[0]===2)help.push('금빛 화살표는 귀환 방향이에요. 도착하면 내 등 뒤로 펼쳐져요.');
    if(r[0]===3)help.push('내 주위 3m를 돌아요. 사방 포위 표적으로 시험해 보세요.');
    if(r[2]===3){
      help.push('<b>◆ 설치점 · 실선 2m 감지 · 점선 4m 폭발</b> · 중심 64% / 외곽 32%');
      if([3,4,5].includes(r[1]))help.push('3m에서 설치돼요. 다가오는 적을 노리세요.');
    }
    if(r[1]===6)help.push('90% 이상 충전하고 룬이 맞으면 시전당 마력 1을 돌려받아요.');
    $('guide').innerHTML=help.join(' ')||'점선은 예상 경로예요. 지도를 눌러 조준점을 옮겨 보세요.';
    $('score').textContent=s.preview.points.length?'예상 발동 '+s.preview.points.length+'곳 · 시험 시전으로 확인하세요.':'예상 발동 없음 · '+R.triggers[r[1]][1];
    controls();paint();
  }
  function advanceTarget(f,s,time,dt) {
    if(s.mode===1)f.z+=Math.cos(time*1.7+f.id)*dt*(f.slow>0?.8:2.5);
    if(s.mode===3)f.x=Math.max(0,f.x-dt*(f.slow>0?.32:1));
  }
  // A short, isolated simulation on selection/aim changes. No field state is touched.
  function predict(s) {
    const points=[],paths=[],foes=s.foes.map(f=>({...f})),dt=1/60;
    const test=R.create((k,a)=>{if(k==='trigger')points.push({...a});});
    if(+$('mark').value)test.mark(aim,+$('mark').value-1);
    test.fire(me,aim,r,s.element,1,s.charge);
    const routes=new Map(test.shots.map(a=>[a,[{...me}]]));
    for(let n=1;n<=182&&test.shots.length;n++){
      for(const f of foes)advanceTarget(f,s,n*dt,dt);
      const moving=test.shots.slice();
      test.step(dt,me,foes,()=>s.sky===1);
      for(const a of moving)if(n%3===0||!test.shots.includes(a))routes.get(a).push({x:a.x,z:a.z});
    }
    for(const route of routes.values())paths.push(route);
    return {points,paths};
  }
  function records(){
    $('record').innerHTML='<option value="-1">'+(ledger.length?'이전 설정 불러오기':'아직 기록이 없어요')+'</option>'+ledger.map((o,i)=>`<option value="${i}">${i+1}. ${o.name} · ${o.dmg.toFixed(1)}</option>`).join('');
  }
  function start(element=el()){
    prepare(element);const s=sim;
    s.world.fire(me,aim,r,element,WorkshopRules.bodyAt(p?.damage?p:{damage:40},s.charge),s.charge);
    if(element!==el()){
      $('equip').disabled=true;
      $('message').textContent='도감 대여 · '+R.elements[element]+' 속성 실험 중. 시험 시전을 누르면 원래 속성으로 돌아와요.';
    }
    if(matchMedia('(max-width:780px)').matches)$('practice').scrollIntoView({block:'nearest'});
    s.running=true;controls();let last=performance.now(),acc=0;
    function frame(t){
      if(!d.open||s!==sim)return;
      if(!paused){acc+=Math.min(.12,Math.max(0,(t-last)*.001))*speed;
        while(acc>=1/60&&s.running){tick();acc-=1/60;}paint();}
      last=t;if(s.running)raf=requestAnimationFrame(frame);
    }
    s.frame=frame;
    raf=requestAnimationFrame(frame);
  }
  function controls(){
    $('pause').disabled=!sim?.running;$('pause').textContent=paused&&sim?.running?'재생':'정지';
    $('sim').textContent=sim?.running?'다시 시전':'시험 시전';
  }
  function tick(){
    const s=sim,w=s.world,dt=1/60;s.time+=dt;
    for(const f of s.foes){
      f.flash-=dt;
      advanceTarget(f,s,s.time,dt);
      f.x+=f.kx*dt;f.z+=f.kz*dt;s.push+=Math.hypot(f.kx,f.kz)*dt;
      f.kx*=.89;f.kz*=.89;s.slow+=Math.max(0,Math.min(dt,f.slow));f.slow-=dt;
    }
    s.fx=s.fx.filter(f=>(f.life-=dt)>0);
    for(const a of w.shots)s.trace.push({x:a.x,z:a.z});
    w.step(dt,me,s.foes,()=>s.sky===1);
    $('score').textContent=(s.reaction||'실험 중')+' · '+s.time.toFixed(1)+'초 · '+s.hits+'회 적중';
    if(!w.shots.length&&!w.areas.length&&!s.fx.length&&!s.foes.some(f=>f.slow>0||Math.hypot(f.kx,f.kz)>.05)){
      s.running=false;controls();
      $('score').textContent=(s.reaction?s.reaction+' · ':'')+(s.hits?s.fired+'회 발동 · '+s.hits+'회 적중':s.fired?(r[2]===3?'설치 후 3초 안에 적이 감지 범위로 들어오지 않았어요.':'발동했지만 빗나갔어요. 표적 가까이 겨눠 보세요.'):'미발동 · '+R.triggers[r[1]][1])+(s.refund?' · 마력 1 회복 (예상)':'');
      $('compare').textContent=previous?'직전 '+previous.name+' · 피해 '+previous.dmg.toFixed(1)+' → '+s.dmg.toFixed(1)+' ('+(s.dmg>=previous.dmg?'+':'')+(s.dmg-previous.dmg).toFixed(1)+')':'첫 기록 · 조합을 바꿔 시전하면 피해를 비교해요.';
      previous={name:s.name,dmg:s.dmg,slot,aim:{...aim},element:s.element,r:[...r],env:['foes','weather','charge','mark'].map(id=>$(id).value)};
      ledger.unshift(previous);ledger.length=Math.min(5,ledger.length);records();
    }
  }
  function paint(){
    const s=sim,c=ctx,col=R.colors[s.element],pi=Math.PI, tau=pi*2;
    [s.dmg,s.dmg/(s.fee-s.refund),s.push,s.slow].forEach((v,i)=>$('n'+i).textContent=v.toFixed(1)+['','','m','초'][i]);
    c.setTransform(2,0,0,2,0,0);const grad=c.createRadialGradient(258,120,5,258,120,260);
    grad.addColorStop(0,'#1b404d');grad.addColorStop(1,'#071520');c.fillStyle=grad;c.fillRect(0,0,480,240);
    function line(x,z,u,v,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.stroke();}
    function circle(x,z,r,color,w=1,fill=false){c.lineWidth=w;c.beginPath();c.arc(x,z,r,0,tau);if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.stroke();}}
    const X=p=>80+20*p.x,Y=p=>120+20*p.z;
    for(let i=0;i<=480;i+=20)line(i,0,i,240,'#93b1ae12');
    for(let j=0;j<=240;j+=20)line(0,j,480,j,'#93b1ae12');
    for(const n of [48,83,90,110])circle(260,120,n,'#92c7bf28');
    for(let i=0;i<24;i++){
      const x=Math.cos(tau*i/24),z=Math.sin(tau*i/24);
      line(260+90*x,120+90*z,260+96*x,120+96*z,'#a6eada58');
    }
    function arrow(x,y,angle){
      for(const d of [-.55,.55])line(x,y,x-9*Math.cos(angle+d),y-9*Math.sin(angle+d),'#ffcf78',2.5);
    }
    function mine(p,alpha){
      const u=X(p),v=Y(p);
      c.save();c.globalAlpha=alpha;
      c.setLineDash([5,4]);circle(u,v,R.mine.blast*20,'#a9effc',1.5);c.setLineDash([]);
      circle(u,v,R.mine.sensor*20,'#ffcb7533',1,true);circle(u,v,R.mine.sensor*20,'#ffd38c',1.8);
      c.translate(u,v);c.rotate(Math.PI/4);c.fillStyle='#ffd38c';c.fillRect(-5,-5,10,10);
      c.restore();
    }
    if(!s.running){
      for(const path of s.preview.paths){
        c.setLineDash([4,5]);
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i];line(X(a),Y(a),X(b),Y(b),col+'a0',1.5);
        }
        c.setLineDash([]);
        if(r[0]===2||r[0]===3){
          const parts=r[0]===2?[.7,.86]:[.17,.47,.8];
          for(const k of parts){
            const i=Math.max(1,Math.floor((path.length-1)*k)),a=path[i-1],b=path[i];
            if(a&&b&&R.dist(a,b)>.01)arrow(X(b),Y(b),Math.atan2(b.z-a.z,b.x-a.x));
          }
        }
      }
      for(const p of s.preview.points){
        if(r[2]===3)mine(p,.88);
        else circle(X(p),Y(p),16,'#ffcf78',1.5);
        if(r[2]===0||r[2]===1){
          const x=X(p)+p.dx*43,y=Y(p)+p.dz*43;
          line(X(p),Y(p),x,y,'#ffcf78',2);arrow(x,y,Math.atan2(p.dz,p.dx));
        }
      }
    }
    for(const m of s.world.marks){circle(X(m),Y(m),26,R.colors[m.e],1.5);circle(X(m),Y(m),22,R.colors[m.e]+'44',1,true);}
    for(const f of s.fx){
      const x=X(f),y=Y(f),a=Math.atan2(f.dz,f.dx),rad=f.radius*20;
      c.globalAlpha=Math.min(1,f.life*3);
      if(f.h===0){line(x,y,x+rad*f.dx,y+rad*f.dz,col+'55',45);line(x,y,x+rad*f.dx,y+rad*f.dz,col,4);}
      else if(f.h===1){c.fillStyle=col+'66';c.beginPath();c.moveTo(x,y);c.arc(x,y,rad,a-.96,a+.96);c.fill();}
      else if(f.h===5){let last=f;for(const b of f.targets){line(X(last),Y(last),X(b),Y(b),col,4);last=b;}}
      else{circle(x,y,rad,col+'38',1,true);circle(x,y,rad,col,2);if(f.h===2)for(let k=0;k<7;k++)line(x+Math.sin(k)*45,y-60*f.life,x+Math.sin(k)*45-5,y+20-60*f.life,col,3);}
      c.globalAlpha=1;
    }
    for(const a of s.world.areas)if(a.h===3)mine(a,1);else circle(X(a),Y(a),a.h===4?72:64,col,1.5);
    for(const t of s.trace)circle(X(t),Y(t),1.8,col+'ba',1,true);
    for(const f of s.foes){
      const x=X(f),y=Y(f),k=f.flash>0?'#fff5b3':f.slow>0?'#7cfcdf':['#f4be8b','#70c8fa','#ff755f'][s.sky];
      circle(x,y,10,k,2);circle(x,y,5,k,1,true);line(x-15,y,x+15,y,k);line(x,y-15,x,y+15,k);
    }
    for(const a of s.world.shots){c.shadowColor=col;c.shadowBlur=20;circle(X(a),Y(a),6,col,1,true);c.shadowBlur=0;}
    circle(80,120,14,col,2);circle(80,120,8,col,1,true);
    c.font='bold 13px sans-serif';c.fillStyle='#dfede5';c.fillText('나',74,151);
    const x=X(aim),y=Y(aim);circle(x,y,19,'#ffffff99');line(x-6,y,x+6,y,'#fff');line(x,y-6,x,y+6,'#fff');
    if(!s.running&&r[2]===3)for(const p of s.preview.points){
      c.save();c.translate(X(p),Y(p));c.rotate(Math.PI/4);c.fillStyle='#ffce79';c.fillRect(-4,-4,8,8);c.restore();
    }
    c.fillStyle=col;c.fillText(s.name,13,21);c.fillStyle='#c0d8d7';c.fillText(R.dist(me,aim).toFixed(1)+' m',418,21);
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-rune-lab],#rune-pause-btn')){e.preventDefault();e.stopImmediatePropagation();open('menu');}
  },true);
  return {open,frame(now){if(links?.active)links.frame(now);},get active(){return !!d?.open;}};
})();
