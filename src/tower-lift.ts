/* 마탑 이동. 홀, 다른 층의 방, 최근 방문한 방을 고른다. 층을 둘러보는 동안 캐릭터는 이동하지 않는다. */
import R from './mage-tower-rules.ts';
import Icons from './growth-icons.ts';

const skin = `
#tower-lift {
  --gold:#ffda91; --pale:#bfcee2;
  box-sizing:border-box; width:min(96vw,612px); max-width:96vw; max-height:96dvh;
  padding:10px 18px 15px; margin:auto; border:1px solid #e4bd77; border-radius:16px;
  color:#fff3db; font:600 14px/1.35 var(--rpg-font); text-align:center;
  background:radial-gradient(ellipse 100% 80% at 50% -25%,#284976,#111e36 72%,#0b1527);
  box-shadow:inset 0 0 0 3px #10192c,inset 0 0 0 4px #806b49,0 18px 80px #000b;
  overscroll-behavior:contain; touch-action:pan-y; scrollbar-width:thin;
}
#tower-lift::backdrop { background:#020719b0; backdrop-filter:blur(4px) }
#tower-lift * { box-sizing:border-box }
#tower-lift button {
  font:inherit; color:inherit; background:none; cursor:pointer; touch-action:manipulation;
  padding:0; border:1px solid transparent; border-radius:8px; min-width:0;
}
#tower-lift header { display:grid; grid-template-columns:1fr auto 1fr; align-items:center; row-gap:6px }
#tower-lift h2 { margin:0; font-size:21px; color:#ffedcb; letter-spacing:.06em }
#tower-lift h2::before, #tower-lift h2::after { content:"✦"; font-size:14px; color:var(--gold); margin:0 10px; vertical-align:middle }
#tower-lift #lift-circle { justify-self:start; color:var(--gold); font-size:13px; padding-left:3px }
#tower-lift #lift-close { justify-self:end; display:grid; place-items:center; width:44px; height:44px }
#tower-lift [role=tablist] {
  grid-column:1/-1; display:flex; gap:4px; padding:3px; background:#091527; border-radius:10px; box-shadow:0 1px 0 #c3dbff26;
}
#tower-lift [role=tab] { flex:1; display:flex; align-items:center; justify-content:center; gap:8px; min-height:44px; font-size:15px; color:var(--pale) }
#tower-lift [aria-selected=true] { color:var(--gold); background:linear-gradient(180deg,#364762,#243247); border-color:#ccab70 }
#tower-lift kbd { font:600 12px/19px var(--rpg-font); min-width:21px; border-radius:4px; border:1px solid #bad6fa4d }
#tower-lift #lift-note { margin:10px 0; font-size:13px; font-weight:500; color:var(--pale); word-break:keep-all }
#tower-lift #lift-note.blocked { color:var(--gold) }
#tower-lift [role=tabpanel] { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px }
#tower-lift [role=tabpanel] button {
  position:relative; display:grid; align-content:center; justify-items:center; grid-template-columns:minmax(0,1fr);
  gap:4px; padding:10px 3px; min-height:110px; border-color:#90b2df4f; border-radius:10px;
  background:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--tint) 20%,#182742),#111e34);
  box-shadow:inset 0 1px 0 #fff1,0 2px 3px #0004; word-break:keep-all; overflow-wrap:anywhere;
}
#tower-lift [role=tabpanel] span { position:absolute; top:7px; left:9px; font-size:13px; color:var(--tint) }
#tower-lift [role=tabpanel] i { position:absolute; top:7px; right:9px; color:var(--gold); font:600 11px/1.4 var(--rpg-font) }
#tower-lift [role=tabpanel] b { font-size:16px }
#tower-lift [role=tabpanel] small { font-size:13px; font-weight:500; color:var(--pale) }
#tower-lift [role=tabpanel] button>svg { filter:drop-shadow(0 1px 7px color-mix(in srgb,var(--tint) 33%,transparent)) }
#tower-lift [role=tabpanel] [aria-current] { border-color:var(--gold); box-shadow:inset 0 0 24px #eab45b33 }
#tower-lift [aria-current] b { color:var(--gold) }
#tower-lift [role=tabpanel] [aria-disabled] { background:#101c31; border-color:#8298bb44; color:#bfcbdf }
#tower-lift [role=tabpanel] [aria-disabled] span { color:#acb9d2 }
#tower-lift [role=tabpanel] [aria-disabled] small { color:#dfc69e }
#tower-lift [role=tabpanel] [aria-disabled]>svg { filter:saturate(.45); opacity:.65 }
#tower-lift button:focus-visible { outline:2px solid #92edff; outline-offset:1px }
@media (hover:hover) {
  #tower-lift button:hover { filter:brightness(1.2); border-color:var(--tint,#ffdc95) }
}
#tower-lift footer { margin-top:13px; font-size:12px; font-weight:500; color:var(--pale) }
#tower-lift [hidden] { display:none }
#tower-lift [role=tabpanel] .training {
  color:#96f4cd; background:#0d302e; border:1px solid #418373; border-radius:6px;
  padding:1px 5px; font-weight:700; line-height:1.3;
}
#lift-browse { display:flex; align-items:center; justify-content:center; gap:6px; margin:6px 0 }
#tower-lift #lift-browse button, #lift-level {
  min-height:44px; min-width:44px; color:#ffe3ae; border:1px solid #667c99; border-radius:9px;
  background:#172942; font:inherit; cursor:pointer;
}
#tower-lift #lift-browse button { font-size:20px }
#tower-lift #lift-browse button:disabled { opacity:.35; cursor:default }
#lift-level { padding:0 10px; min-width:0; text-align:center; font-size:16px; max-width:65% }
#tower-lift [role=tabpanel]:empty { display:none }
body.touch #tower-lift kbd, body.touch #tower-lift footer { display:none }
@media(max-width:520px) {
  #tower-lift { padding:6px 10px 12px }
  #tower-lift h2 { font-size:18px }
  #tower-lift [role=tab] { font-size:13px; gap:3px }
  #tower-lift [role=tabpanel] .training { top:3px; right:4px; padding:1px 3px; font-size:10px }
  #tower-lift [role=tabpanel] { gap:5px }
  #tower-lift [role=tabpanel] button { min-height:108px; padding:21px 2px 6px; gap:2px }
  #tower-lift [role=tabpanel] span { top:4px; left:6px; font-size:11px }
  #tower-lift [role=tabpanel] i { top:4px; right:6px }
  #tower-lift [role=tabpanel] b { font-size:clamp(12px,3.7vw,15px) }
  #tower-lift [role=tabpanel] small { font-size:11px }
  #tower-lift #lift-note { font-size:12px }
}
@media(max-height:565px) {
  #tower-lift { padding:6px 11px 10px }
  #tower-lift header { grid-template-columns:auto minmax(0,1fr) auto; gap:7px }
  #tower-lift h2, #tower-lift footer { display:none }
  #tower-lift [role=tablist] { grid-column:2; grid-row:1; padding:2px }
  #tower-lift [role=tab] { font-size:14px }
  #tower-lift #lift-browse { margin:3px 0 5px }
  #tower-lift [role=tabpanel] .training { top:auto; right:4px; bottom:4px; padding:0 3px }
  #tower-lift [role=tabpanel] button:has(.training) small { max-width:calc(100% - 46px) }
  #tower-lift #lift-note { margin:5px 0 8px; font-size:12px }
  #tower-lift [role=tabpanel] { gap:5px }
  #tower-lift [role=tabpanel] button {
    grid-template-columns:32px minmax(0,1fr); column-gap:4px; row-gap:2px; justify-items:start;
    min-height:clamp(52px,18dvh,86px); padding:4px 6px; text-align:left;
  }
  #tower-lift [role=tabpanel] button>svg { width:26px; height:26px; grid-row:2; grid-column:1; justify-self:center }
  #tower-lift [role=tabpanel] span { position:static; grid-row:1; justify-self:center; font-size:11px }
  #tower-lift [role=tabpanel] b { font-size:14px; align-self:end }
  #tower-lift [role=tabpanel] small { font-size:11px }
  #tower-lift [role=tabpanel] i { top:4px; right:5px; font-size:10px }
}
@media(max-height:565px) and (max-width:640px) {
  #tower-lift [role=tabpanel] button { grid-template-columns:26px minmax(0,1fr); padding:3px }
  #tower-lift [role=tabpanel] small { font-size:10px }
  #tower-lift [role=tabpanel] b { font-size:13px }
  #tower-lift kbd { display:none }
  #tower-lift [role=tabpanel] i { top:auto; bottom:4px }
}
@media(max-height:565px) and (max-width:480px) {
  #tower-lift [role=tabpanel] button { grid-template-columns:1fr; justify-items:center; padding:4px 1px; text-align:center }
  #tower-lift [role=tabpanel] button>svg { display:none }
  #tower-lift [role=tabpanel] button:has(.training) small { max-width:100% }
  #tower-lift [role=tabpanel] .training { top:3px; bottom:auto }
  #tower-lift [role=tabpanel] span { justify-self:start }
  #tower-lift [role=tabpanel] i { top:4px; bottom:auto }
  #tower-lift [role=tabpanel] b { font-size:12px }
  #tower-lift [role=tab] { font-size:12px }
}
`;

type Tab = 'floor' | 'room' | 'recent';
type Spell = (typeof import('./growth.json'))['spells'][number];
type Room = ReturnType<typeof R.rooms>[number];

function create(travel:(level:number, room:string, via:'recent'|'menu')=>void) {
  const win=document.createElement('dialog');
  win.id='tower-lift';
  win.setAttribute('aria-label','마탑 이동');
  win.innerHTML = `<style>${skin}</style>
    <header>
      <span id="lift-circle"></span>
      <h2 id="tower-lift-title">마탑 이동</h2>
      <button type="button" id="lift-close" aria-label="닫기">${Icons.icon('close',22)}</button>
      <div role="tablist" aria-label="이동할 곳">
        <button type="button" role="tab" id="lift-floor" data-tab="floor" aria-controls="lift-choices">층 이동<kbd>M</kbd></button>
        <button type="button" role="tab" id="lift-room" data-tab="room" aria-controls="lift-choices">방 직행<kbd>R</kbd></button>
        <button type="button" role="tab" id="lift-recent" data-tab="recent" aria-controls="lift-choices">최근 방문<kbd>T</kbd></button>
      </div>
    </header>
    <div id="lift-browse" hidden>
      <button type="button" data-step="-1" aria-label="아래층 방 보기">‹</button>
      <select id="lift-level" aria-label="방을 둘러볼 층"></select>
      <button type="button" data-step="1" aria-label="위층 방 보기">›</button>
    </div>
    <p role="status" id="lift-note"></p>
    <div id="lift-choices" role="tabpanel"></div>
    <footer></footer>`;
  document.body.appendChild(win);
  const tabs=Array.from(win.querySelectorAll<HTMLButtonElement>('[data-tab]'));
  const grid=win.querySelector<HTMLElement>('#lift-choices')!;
  const note=win.querySelector<HTMLElement>('#lift-note')!;
  const browse=win.querySelector<HTMLElement>('#lift-browse')!;
  const selectLevel=win.querySelector<HTMLSelectElement>('#lift-level')!;
  const [prev,next]=browse.querySelectorAll('button');
  let floor=1, room='hall', target=1, mode:Tab='floor';
  let buttons:HTMLButtonElement[]=[];
  // 층과 방의 조합으로 기억한다. 체험에서 다녀온 곳은 본 캐릭터의 목록에 섞지 않는다.
  const visits:Room[][]=[[],[]];
  const history=()=>visits[Growth.sandbox()?1:0];
  function remember(place:Room) {
    if (place.id==='hall') return;
    const list=history(), i=list.indexOf(place);
    if (i!==-1) list.splice(i,1);
    list.unshift(place);
  }
  // 방이 열 곳 이상인 층은 9 다음에 0, - 키를 쓴다.
  const shortcuts = ['1','2','3','4','5','6','7','8','9','0','-'];
  function render(tab:Tab) {
    mode=tab;
    const circle=Growth.state().circle;
    for (const t of tabs) {
      const active=t.dataset.tab===mode;
      t.setAttribute('aria-selected',String(active));
      t.tabIndex=active ? 0 : -1;
      if (active) grid.setAttribute('aria-labelledby',t.id);
    }
    win.querySelector('#lift-circle')!.textContent=circle+'서클';
    const training:Map<string,number>=Growth.training();
    const spells:Spell[]=Growth.data.spells.filter((s:Spell)=>training.has(s.id));
    const total=(level:number)=>spells.filter(s=>s.circle===level).length;
    const recent=history().filter(r=>R.canEnter(circle,r.level,r.id) && (r.level!==floor || r.id!==room)).slice(0,9);
    const choices=mode==='floor' ? R.floors : mode==='room' ? R.rooms(target) : recent;
    browse.hidden=mode!=='room';
    if (mode==='room') {
      selectLevel.innerHTML=R.floors.filter(f=>f.level<=circle).map(f=>
        `<option value="${f.level}">${f.level}층 · ${f.name}${total(f.level)?'  ✦':''}</option>`).join('');
      selectLevel.value=String(target);
      prev.disabled=target<=1;
      next.disabled=target>=circle;
    }
    note.classList.remove('blocked');
    note.hidden=mode==='room';
    note.textContent=mode==='recent' ? (recent.length ? '방을 선택하면 연출 없이 바로 이동합니다.' : '방에 다녀오면 여기서 바로 돌아갈 수 있어요.') :
      training.size ? '강화 숫자는 마력 소모를 줄일 수 있는 주문 수예요.' : '서클이 오르면 다음 층으로 갈 수 있습니다.';
    win.querySelector('footer')!.textContent=!choices.length ? '' : (mode==='room' ? 'Page Up / Down으로 층 선택　·　' : '')+
      '단축키 '+shortcuts.slice(0,choices.length).join(' ')+'로 선택　·　방향키로 이동　·　Esc로 닫기';
    grid.innerHTML=choices.map((item,i)=>{
      const level=item.level;
      const isRoom='id' in item;
      const id=isRoom ? item.id : 'hall';
      const here=level===floor && (!isRoom || id===room);
      const locked=!R.canEnter(circle,level,id);
      const label=isRoom ? shortcuts[i] : level+'층';
      const hint=locked ? level+'서클 필요' : (mode==='recent'?level+'층 · ':'')+item.title;
      const count=locked ? 0 : isRoom ? spells.filter(s=>R.inLesson(item,s)).length : total(level);
      const marker=locked ? Icons.icon('lock',16) : count ? '강화 '+count : here ? '현재' : '';
      return `<button type="button" style="--tint:${item.accent}" ${isRoom?'data-room="'+id+'" data-level="'+level+'"':'data-floor="'+level+'"'}
        ${here?'aria-current="location"':''} ${locked?'aria-disabled="true"':''}
        aria-label="${label} ${item.name} · ${hint}${count?' · 강화 가능 '+count+'개':''}">
        <span>${label}</span>${marker ? '<i'+(count?' class="training"':'')+'>'+marker+'</i>' : ''}
        ${Icons.icon(item.icon,36)}<b>${item.name}</b><small>${hint}</small>
      </button>`;
    }).join('');
    buttons=Array.from(grid.querySelectorAll('button'));
  }
  function focusHere() {
    (buttons.find(b=>b.hasAttribute('aria-current')) || buttons[0] || tabs.find(t=>t.tabIndex===0))?.focus();
  }
  function show(level:number,currentRoom:string,chooseRoom=false,locked=0) {
    if (win.open || !playing) return;
    playing=false; touchJump=false;
    joyReset();
    for (const key of Object.keys(keys)) keys[key]=false;
    document.body.classList.remove('playing');
    floor=target=level; room=currentRoom;
    render(chooseRoom?'room':'floor');
    win.querySelector('#lift-floor kbd')!.textContent=Settings.key('map');
    win.querySelector('#lift-room kbd')!.textContent=Settings.key('reset');
    win.querySelector('#lift-recent kbd')!.textContent=Settings.key('stone');
    win.showModal();
    if (locked) {
      blocked(locked);
      buttons[locked-1].focus();
    } else focusHere();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function blocked(n:number) {
    note.hidden=false;
    note.classList.add('blocked');
    note.textContent=n+'층은 '+n+'서클부터 갈 수 있어요. 시험의 방에서 승급하세요.';
  }
  function close(n=0,resume=true,id='hall') {
    if (!win.open) return;
    if (n && !R.canEnter(Growth.state().circle,n,id)) return blocked(n);
    win.close();
    if (n) travel(n,id,mode==='recent'?'recent':'menu');
    if (resume) beginPlay();
  }
  function select(button:HTMLButtonElement) {
    if (button.dataset.room) close(Number(button.dataset.level),true,button.dataset.room);
    else if (button.dataset.floor) close(Number(button.dataset.floor));
    else close();
  }
  function preview(level:number) {
    if (!R.canEnter(Growth.state().circle,level)) return;
    target=level;
    render('room');
  }
  selectLevel.onchange=()=>preview(Number(selectLevel.value));
  win.onclick=e=>{
    const button=(e.target as HTMLElement).closest('button');
    if (button?.dataset.tab) render(button.dataset.tab as Tab);
    else if (button?.dataset.step) preview(target+Number(button.dataset.step));
    else if (button) select(button);
    else if (e.target===win) {
      const r=win.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
    }
  };
  win.oncancel=e=>{ e.preventDefault(); close(); };
  function key(e:KeyboardEvent) {
    e.stopImmediatePropagation();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tab=({KeyM:'floor',KeyR:'room',KeyT:'recent'} as Record<string,Tab>)[e.code];
    if (tab || e.code==='Escape' || e.code==='Backspace') {
      e.preventDefault();
      if (tab && tab!==mode) { render(tab); focusHere(); }
      else close();
      return;
    }
    const key=/^(Digit|Numpad)[0-9]$/.test(e.code) ? e.code.slice(-1) : ['Minus','NumpadSubtract'].includes(e.code) ? '-' : '';
    const n=shortcuts.indexOf(key)+1;
    if (n) {
      e.preventDefault();
      if (buttons[n-1]) select(buttons[n-1]);
      return;
    }
    if (mode==='room' && (e.code==='PageUp' || e.code==='PageDown')) {
      e.preventDefault();
      preview(target+(e.code==='PageUp'?1:-1));
      focusHere();
      return;
    }
    if (e.target===selectLevel) return;
    const d=({ArrowDown:3,ArrowUp:-3,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[e.code];
    if (!d) return;
    e.preventDefault();
    const focus=document.activeElement as HTMLButtonElement;
    if (tabs.includes(focus) && Math.abs(d)===1) {
      const active=tabs[(tabs.indexOf(focus)+d+tabs.length)%tabs.length];
      render(active.dataset.tab as Tab);
      active.focus();
      return;
    }
    const i=buttons.indexOf(focus);
    if (i<0) { focusHere(); return; }
    // 8칸일 때도 위아래 이동은 같은 열을 유지한다.
    let nextIndex=i+d;
    if (Math.abs(d)===1) nextIndex=(nextIndex+buttons.length)%buttons.length;
    else if (nextIndex>=buttons.length) nextIndex=i%3;
    else if (nextIndex<0) nextIndex=i+Math.floor((buttons.length-1-i)/3)*3;
    buttons[nextIndex].focus();
  }
  return {show,close,key,remember,get open(){return win.open;}};
}

export default { create };
