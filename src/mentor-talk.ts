/* 직업의 방에서만 열리는 대화. 캐릭터 변경과 시험은 성장 창과 같은 경로로 처리한다. */
import type { Growth as Character } from './growth-rules.ts';
import Tower from './mage-tower-rules.ts';
import Icons from './growth-icons.ts';

type Data = typeof import('./growth.json');
type Topic = 'greeting' | 'path' | 'magic';
let current: { dlg:HTMLDialogElement; theme:number; result:(err:string,master:boolean)=>void } | null = null;
function hide() {
  if (!current) return;
  current.dlg.close();
  current.dlg.remove();
  current = null;
}

// 실제 방에 있는 스승의 옷과 지팡이를 그대로 초상화에 담는다.
function portrait(canvas:HTMLCanvasElement) {
  const actor=FieldView.towerScene.getObjectByName('tower-mentor').clone();
  actor.position.set(0,0,0);
  actor.rotation.y=.18;
  actor.visible=true;
  const scene=new THREE.Scene();
  scene.add(actor);
  const lens=new THREE.OrthographicCamera(-1.12,1.12,1.12,-1.12,.01,10);
  lens.position.set(0,1.65,5);
  const n=canvas.width, target=new THREE.WebGLRenderTarget(n,n);
  target.texture.colorSpace=THREE.SRGBColorSpace;
  const before=renderer.getRenderTarget(), color=renderer.getClearColor(new THREE.Color()), alpha=renderer.getClearAlpha();
  const pixels=new Uint8Array(n*n*4);
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.render(scene,lens);
    renderer.readRenderTargetPixels(target,0,0,n,n,pixels);
  } finally {
    renderer.setRenderTarget(before);
    renderer.setClearColor(color,alpha);
    target.dispose();
  }
  const ctx=canvas.getContext('2d')!, image=ctx.createImageData(n,n);
  for(let y=0;y<n;y++) image.data.set(pixels.subarray((n-y-1)*4*n,(n-y)*4*n),y*4*n);
  ctx.putImageData(image,0,0);
}

function show(api:any,theme:number) {
  hide();
  Journey.skinOn();
  const data:Data=api.data;
  const f=Tower.themes[theme-1], teacher=Tower.mentors[theme];
  const level=FieldView.towerLevel();
  const job=data.classes.find(j=>j.id===f.job)!;
  const lesson=data.spells.find(s=>s.class===job.id && s.access==='mentor')!;
  const syllabus=data.spells.filter(s=>s.class===job.id && s.circle===level && s.access!=='mentor');
  const branches=data.branches.filter(b=>b.class===job.id);
  const dlg=document.createElement('dialog');
  dlg.id='mentor-talk';
  dlg.setAttribute('aria-labelledby','mt-name');
  dlg.setAttribute('aria-describedby','mt-line');
  dlg.style.setProperty('--tint',f.accent);
  dlg.innerHTML=`<style>${skin}</style>
    <header>${Icons.icon(f.icon,26)}<strong>${level}층 · ${f.name}</strong>
      <small></small><button data-talk="close" aria-label="대화 끝내기" title="대화 끝내기 (Esc)">${Icons.icon('close',22)}</button></header>
    <main><section class="mt-speaker">
      <div class="mt-art"><canvas aria-hidden="true" width="256" height="256"></canvas></div>
      <div><h2 id="mt-name">${teacher.name}</h2><b>${job.name} 스승</b></div>
    </section>
    <section class="mt-reply">
      <p id="mt-line" aria-live="polite"></p>
      <div id="mt-options"></div><div id="mt-note" role="status"></div>
    </section></main>
    <footer><button data-talk="back">${Icons.icon('back',18)} 처음으로</button>
      <button data-talk="all">${Icons.icon('book',20)} 직업 마법책</button></footer>`;
  const options=dlg.querySelector<HTMLElement>('#mt-options')!;
  const line=dlg.querySelector<HTMLElement>('#mt-line')!;
  const note=dlg.querySelector<HTMLElement>('#mt-note')!;
  const back=dlg.querySelector<HTMLButtonElement>('[data-talk=back]')!;
  const badge=dlg.querySelector('header small')!;
  const choice=(key:string,label:string,sub='',art='',id='',gold=false)=>
    `<button data-talk="${key}" data-id="${id}" class="${gold?'mt-gold':''}">${art}<span>${label}${sub?`<small>${sub}</small>`:''}</span>${Icons.icon('arrow',17)}</button>`;
  const pathName=(g:Character)=>branches.find(b=>b.id===g.branch)?.name || job.name;
  function discussPath(g:Character) {
    const blocked=job.hidden && (g.circle>=6 ? !g.originOpen : g.usedClass);
    const speech=teacher.advice;
    if (blocked) {
      line.textContent='이미 직업 마법을 시전했구나. 아쉽지만 이번 여정에서는 원소의 길로 들어설 수 없네.';
      return choice('magic','어떤 주문인지 보여 주세요.');
    }
    if (g.circle<job.circle) {
      line.textContent=speech;
      const guidance=job.hidden ? '6서클 승급 때 원소의 길 선택' : job.circle+'서클부터 전직 가능';
      return choice('growth','승급 조건 보기',guidance,Icons.icon('growth',30));
    }
    if (g.job!==job.id) {
      const returning=g.passed.includes(job.id);
      const next=branches.find(b=>b.id===g.lastBranch[job.id]) || branches[0];
      const hint=g.circle>=6 && next ? '통과 후 갈래 · '+next.name : '통과하면 기본 직업 마법도 배웁니다.';
      line.textContent=speech;
      return choice('job',job.name+' '+(returning?'복귀':g.job?'변경':'전직')+' 시험',hint,Icons.icon(f.icon,33),job.id,true);
    }
    line.textContent=speech;
    let actions='';
    if(g.circle===9 && !g.masters.includes(g.branch || job.id)) {
      actions+=choice('master','스승과 겨루기',pathName(g)+' · 9서클 대마법',Icons.icon('mastery',32),'',true);
    }
    if(branches.length && g.circle<6)
      actions+=choice('growth','갈래 선택 조건 보기','6서클 승급 때 선택',Icons.icon('growth',29));
    if(g.circle>=6) for (const b of branches) {
      if(b.id===g.branch) continue;
      actions+=choice('job',b.name+' '+(g.passed.includes(b.id)?'복귀':'변경')+' 시험','현재 갈래 · '+pathName(g),Icons.icon(b.element,30),b.id);
    }
    return actions+choice('magic','전용 마법을 보고 싶어요.',lesson.name,Icons.spell(lesson,31));
  }
  function discussMagic(g:Character) {
    const known=g.learned.includes(lesson.id);
    const info=api.spellInfo(lesson);
    const active=g.job===job.id;
    line.textContent=teacher.lesson;
    const card=`<div class="mt-spell">${Icons.spell(lesson,43)}<div><strong>${lesson.name}</strong>
      <small>마력 ${+info.mana.toFixed(2)} · 충전 ${info.cast}초 · 재사용 ${info.rest}초</small></div></div>`;
    if(!active) return card+choice('path',known?'다시 이 길을 걷고 싶어요.':'전직에 대해 알려 주세요.',
      job.circle+'서클 · '+job.name+(known?' 복귀 후 장착 가능':' 전직 후 전수 가능'));
    if(!known && (g.circle<lesson.circle || (lesson.circle>job.circle && level<lesson.circle))) {
      const hint=g.circle<lesson.circle ? lesson.circle+'서클에 올라야 배울 수 있어요.' : lesson.circle+'층 이상의 '+f.name+'에서 다시 이야기해요.';
      return card+choice('growth','전수 조건 보기',hint,Icons.icon('lock',29));
    }
    if(!known) return card+choice('learn', lesson.name+' 배우기','마법책에 새 주문 기록','','',true);
    const craft:string[]=api.craftNames();
    const buttons=g.bookSlots.map((id,i)=>{
      const title=data.spells.find(s=>s.id===id)?.name || craft[i] || '빈 칸';
      // 공방에서 직접 지은 이름은 HTML로 삽입하지 않는다.
      const slot=document.createElement('button');
      slot.dataset.talk='slot'; slot.dataset.id=String(i);
      slot.setAttribute('aria-pressed',String(id===lesson.id));
      slot.innerHTML=`<b>${i+1}</b><span></span>`;
      slot.querySelector('span')!.textContent=title;
      return slot.outerHTML;
    });
    return card+'<div class="mt-instruction">습득 완료 · 장착할 칸을 고르세요.</div><div class="mt-slots">'+buttons.join('')+'</div>';
  }
  let topic:Topic='greeting';
  function draw(next:Topic, message='', error=false) {
    topic=next;
    const g:Character=api.state(), own=g.job===job.id;
    badge.textContent=(api.sandbox()?'체험 · ':'')+g.circle+'서클';
    back.hidden=topic==='greeting';
    if(topic==='greeting') {
      line.textContent=teacher.greeting;
      const learned=g.learned.includes(lesson.id);
      const path=own?(g.circle===9 && !g.masters.includes(g.branch || job.id)?'스승과 겨루고 싶어요.':branches.length?'두 갈래에 대해 알려 주세요.':'원소의 길이 궁금해요.'):'전직하고 싶어요.';
      options.innerHTML=choice('path',path,own ? pathName(g) : job.name+' · '+job.circle+'서클부터',Icons.icon(f.icon,32))+
        choice('book',level+'서클 수업을 듣고 싶어요.',syllabus.map(s=>s.name).join(' · '),Icons.icon('book',32))+
        choice('magic',learned?'배운 마법을 다시 볼게요.':'마법을 가르쳐 주세요.',lesson.name+' · '+(learned?'습득 완료':lesson.circle+'서클 전수'),Icons.spell(lesson,32));
    } else options.innerHTML=topic==='path'?discussPath(g):discussMagic(g);
    note.textContent=message;
    note.classList.toggle('mt-error',error);
    dlg.scrollTop=0;
    const selected=options.querySelector<HTMLButtonElement>('button[aria-pressed=true]');
    (selected || options.querySelector('button'))?.focus({preventScroll:true});
  }
  dlg.onclick=e=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-talk]');
    if (!b || !dlg.open) return;
    const {talk,id}=b.dataset;
    if (talk==='close') return api.close();
    if (talk==='back') return draw('greeting');
    if (talk==='path' || talk==='magic') return draw(talk);
    if (talk==='book') return api.open('lesson',job.id);
    if (talk==='all') return api.open('job',job.id);
    if (talk==='growth') return api.open('growth');
    if (!talk || !['slot','job','master','learn'].includes(talk)) return;
    const arg=talk==='slot'?{slot:Number(id),id:lesson.id}:talk==='learn'?lesson.id:id||undefined;
    const err=api.act(talk,arg);
    if(err) return draw(topic,err,true);
    if(talk==='learn') draw('magic',lesson.name+' 습득!'+(job.hidden || api.state().usedClass || api.state().circle>=6?'':' 6서클 전에 시전하면 원소의 길이 닫힙니다.'));
    if(talk==='slot') draw('magic',(Number(id)+1)+'번 칸에 '+lesson.name+' 장착 완료');
  };
  dlg.onkeydown=e=>{
    e.stopPropagation();
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      const buttons=Array.from(dlg.querySelectorAll<HTMLButtonElement>('button:not([hidden])'));
      const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault(); buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
    }
  };
  dlg.oncancel=e=>{ e.preventDefault(); api.close(); };
  current={theme,dlg,result(err,master){
    if(err) return draw(topic,err,true);
    const g:Character=api.state();
    const ultimate=data.spells.find(s=>s.circle===9 && s.class===g.job && s.branch===g.branch);
    draw('magic','시험 통과 · '+(master ? (ultimate?.name || '대마법')+' 습득' : pathName(g)+' 전직 완료'));
  }};
  document.body.appendChild(dlg);
  draw('greeting');
  dlg.showModal();
  options.querySelector('button')!.focus({preventScroll:true});
  portrait(dlg.querySelector('canvas')!);
}
export default {show,hide,get theme(){return current?.theme || 0;},result(err:string,master=false){current?.result(err,master);}};

const skin=`
#mentor-talk {
  width:min(720px,95vw); max-width:none; max-height:94dvh; box-sizing:border-box; margin:auto;
  color:#fff1d4; background:linear-gradient(145deg,#1b2c48,#0f192e 66%); border:1px solid #e6bb74;
  box-shadow:inset 0 0 0 3px #11192b,inset 0 0 0 4px #866849,0 18px 60px #040719c2;
  border-radius:16px; padding:6px; font:500 16px/1.6 var(--rpg-font); text-align:left;
  word-break:keep-all; overflow-wrap:anywhere; overscroll-behavior:contain; touch-action:pan-y;
}
#mentor-talk::backdrop{background:#02081794;backdrop-filter:blur(2px)}
#mentor-talk *{box-sizing:border-box;min-width:0}
#mentor-talk :is(header,footer,button,.mt-spell){display:flex;align-items:center;gap:10px}
#mentor-talk :is(header,footer){padding:4px 8px 4px 15px;color:#ffe1a9}
#mentor-talk header small {margin-left:auto;color:var(--tint)}
#mentor-talk button {cursor:pointer; font:inherit; color:inherit; padding:6px; border:1px solid transparent;
  background:transparent;border-radius:8px;min-height:44px;touch-action:manipulation;justify-content:center}
#mentor-talk button[hidden]{display:none}
#mentor-talk button svg{flex:none}
#mentor-talk button[data-talk=close]{width:44px}
#mentor-talk main {display:grid;grid-template-columns:34% 1fr;border-block:1px solid #90724b9e;min-height:294px}
#mentor-talk .mt-speaker {background:radial-gradient(ellipse,color-mix(in srgb,var(--tint) 28%,#16203c),#0b162b 82%);
  display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center; gap:10px;
  box-shadow:inset -1px 0 0 #ae905554;padding:15px 8px}
#mentor-talk .mt-art{width:min(92%,188px);aspect-ratio:1;position:relative;border:2px solid #edc16f;border-radius:50%;
  box-shadow:0 0 0 4px #172235,0 0 0 5px #c0934c88,inset 0 0 26px #0006;
  background:repeating-conic-gradient(#fff1 0deg 1deg,transparent 1deg 15deg),linear-gradient(#0b163204,#152746)}
#mentor-talk .mt-art canvas{width:100%;height:100%;position:absolute;inset:0;border-radius:50%;image-rendering:pixelated}
#mentor-talk h2{font-size:24px;color:#ffe1a7;margin:0;letter-spacing:.08em}
#mentor-talk h2::before,#mentor-talk h2::after{content:"✦";color:#cb9758;font-size:13px;vertical-align:middle;margin:0 9px}
#mentor-talk .mt-speaker b{font-size:14px;color:var(--tint)}
#mentor-talk .mt-reply{display:flex;flex-direction:column;justify-content:center;gap:15px;padding:24px}
#mt-line{margin:0;line-height:1.78;color:#fff5de;white-space:pre-line}
#mt-options{display:grid;gap:10px}
#mt-options button {background:linear-gradient(130deg,#253c5e,#172842);border-color:#57708c;
  text-align:left;font-weight:700;padding:10px 12px;justify-content:flex-start}
#mt-options button>svg:last-child{margin-left:auto;color:#ffda8e}
#mt-options small {display:block; font-size:13px; color:#bfd0e9; font-weight:500}
#mt-options button.mt-gold{background:linear-gradient(#ffe59d,#efb957);border-color:#fff0b3;color:#312013}
#mt-options button.mt-gold small{color:#69441b}
#mt-options button.mt-gold>svg:last-child{color:#5e3916}
#mentor-talk .mt-spell{border-top:1px solid #bbd0f338;padding-top:10px;}
#mentor-talk .mt-spell svg{flex:none}
#mentor-talk .mt-spell strong{color:var(--tint);font-size:18px}
#mentor-talk .mt-instruction{font-size:14px;color:#ffe2ad}
#mentor-talk .mt-slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
#mentor-talk .mt-slots button{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;align-content:center;gap:2px;text-align:center;padding:4px 3px;font-size:13px}
#mentor-talk .mt-slots b{color:var(--tint);font-size:15px}
#mentor-talk .mt-slots button[aria-pressed=true]{border-color:#7ef1d7;background:#134144;color:#acffed}
#mt-note{font-size:14px;color:#98ffde}
#mt-note:empty{display:none}
#mt-note.mt-error{color:#ffad9d}
#mentor-talk footer{font-size:14px;color:#d2dced;padding-block:2px}
#mentor-talk [data-talk=all]{margin-left:auto}
#mentor-talk button:hover,#mentor-talk button:focus-visible {outline:2px solid var(--tint);outline-offset:1px;filter:brightness(1.15)}
@media(max-width:600px){
  #mentor-talk{font-size:15px}
  #mentor-talk main{display:block}
  #mentor-talk .mt-speaker{flex-direction:row;gap:20px;padding:14px 8px;box-shadow:none}
  #mentor-talk .mt-art{width:94px}
  #mentor-talk .mt-reply{padding:14px;gap:11px}
  #mentor-talk h2{font-size:22px}
  #mt-options button{padding:8px}
  #mentor-talk :is(header,footer){padding:1px 4px 1px 9px;gap:6px;font-size:14px}
  #mt-line{line-height:1.58}
}
@media(max-width:370px){
  #mentor-talk .mt-art{width:76px}
  #mentor-talk .mt-reply{padding:10px;font-size:14px}
  #mt-options small,#mentor-talk .mt-slots button{font-size:12px}
  #mentor-talk button{gap:5px}
}
@media(max-height:500px) and (min-width:550px){
  #mentor-talk{font-size:14px}
  #mentor-talk main{display:grid;grid-template-columns:28% 1fr;min-height:0}
  #mentor-talk .mt-speaker{flex-direction:column;gap:4px}
  #mentor-talk .mt-art{width:110px}
  #mentor-talk h2{font-size:17px}
  #mentor-talk .mt-reply{gap:6px;padding:9px 18px}
  #mt-options{gap:6px}
  #mt-options button{padding:5px 9px}
  #mentor-talk :is(header,footer){padding-block:0}
}`;
