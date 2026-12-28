/* 마탑 이동. 층을 고르면 해당 층의 홀로, 방을 고르면 같은 층 안에서 이동한다. */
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
body.touch #tower-lift kbd, body.touch #tower-lift footer { display:none }
@media(max-width:520px) {
  #tower-lift { padding:6px 10px 12px }
  #tower-lift h2 { font-size:18px }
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
  #tower-lift [role=tab] { min-height:40px; font-size:14px }
  #tower-lift #lift-note { margin:5px 0 8px; font-size:12px }
  #tower-lift [role=tabpanel] { gap:5px }
  #tower-lift [role=tabpanel] button {
    grid-template-columns:32px minmax(0,1fr); column-gap:4px; row-gap:2px; justify-items:start;
    min-height:clamp(54px,20dvh,86px); padding:4px 6px; text-align:left;
  }
  #tower-lift [role=tabpanel] button>svg { width:26px; height:26px; grid-row:2; grid-column:1; justify-self:center }
  #tower-lift [role=tabpanel] span { position:static; grid-row:1; justify-self:center; font-size:11px }
  #tower-lift [role=tabpanel] b { font-size:14px; align-self:end }
  #tower-lift [role=tabpanel] small { font-size:11px }
  #tower-lift [role=tabpanel] i { top:4px; right:5px; font-size:10px }
}
@media(max-height:565px) and (max-width:640px) {
  #tower-lift [role=tabpanel] b { font-size:13px }
  #tower-lift [role=tabpanel] i { top:auto; bottom:4px }
}
@media(max-height:565px) and (max-width:480px) {
  #tower-lift [role=tabpanel] button { grid-template-columns:1fr; justify-items:center; padding:4px 1px; text-align:center }
  #tower-lift [role=tabpanel] button>svg, #tower-lift kbd { display:none }
  #tower-lift [role=tabpanel] i { top:4px; bottom:auto }
  #tower-lift [role=tabpanel] b { font-size:12px }
  #tower-lift [role=tab] { font-size:12px }
}
`;

function create(travel:(level:number,room?:string)=>void) {
  const win = document.createElement('dialog');
  win.id = 'tower-lift';
  win.setAttribute('aria-labelledby','tower-lift-title');
  win.innerHTML = `<style>${skin}</style>
    <header>
      <span id="lift-circle"></span>
      <h2 id="tower-lift-title">마탑 이동</h2>
      <button type="button" id="lift-close" aria-label="닫기">${Icons.icon('close',22)}</button>
      <div role="tablist" aria-label="이동할 곳">
        <button type="button" role="tab" id="lift-floor" data-tab="floor" aria-controls="lift-choices">층 이동<kbd>M</kbd></button>
        <button type="button" role="tab" id="lift-room" data-tab="room" aria-controls="lift-choices">이 층의 방<kbd>R</kbd></button>
      </div>
    </header>
    <p role="status" id="lift-note"></p>
    <div id="lift-choices" role="tabpanel"></div>
    <footer></footer>`;
  document.body.appendChild(win);
  const tabs = Array.from(win.querySelectorAll<HTMLButtonElement>('[data-tab]'));
  const grid = win.querySelector<HTMLElement>('#lift-choices')!;
  const note = win.querySelector<HTMLElement>('#lift-note')!;
  let floor = 1, room = 'hall', choosingRoom = false;
  let buttons:HTMLButtonElement[] = [];

  function render(rooms:boolean) {
    choosingRoom = rooms;
    const circle = Growth.state().circle, active = tabs[rooms ? 1 : 0];
    tabs.forEach(tab=>{
      tab.setAttribute('aria-selected',String(tab===active));
      tab.tabIndex = tab===active ? 0 : -1;
    });
    grid.setAttribute('aria-labelledby',active.id);
    win.querySelector('#lift-circle')!.textContent = circle+'서클';
    note.classList.remove('blocked');
    note.textContent = rooms ? floor+'층 · 이동할 방을 선택하세요.' : '서클이 오르면 다음 층으로 갈 수 있습니다.';
    const choices = rooms ? R.rooms(floor) : R.floors;
    win.querySelector('footer')!.textContent = '숫자 1–'+choices.length+'로 선택　·　방향키로 이동　·　Esc로 닫기';
    grid.innerHTML = choices.map((item,i)=>{
      const level = item.level;
      const id = 'id' in item ? item.id : 'hall';
      const here = rooms ? id===room : level===floor;
      const locked = !R.canEnter(circle,level,id);
      const label = rooms ? String(i+1) : level+'층';
      const hint = locked ? level+'서클 필요' : item.title;
      const marker = locked ? Icons.icon('lock',16) : here ? '현재' : '';
      return `<button type="button" style="--tint:${item.accent}" ${rooms ? 'data-room="'+id+'"' : 'data-floor="'+level+'"'}
        ${here ? 'aria-current="location"' : ''} ${locked ? 'aria-disabled="true"' : ''}
        aria-label="${label} ${item.name} · ${hint}">
        <span>${label}</span>${marker ? '<i>'+marker+'</i>' : ''}
        ${Icons.icon(item.icon,36)}<b>${item.name}</b><small>${hint}</small>
      </button>`;
    }).join('');
    buttons = Array.from(grid.querySelectorAll('button'));
  }
  function focusHere() {
    (buttons.find(b=>b.hasAttribute('aria-current')) || buttons[0]).focus({preventScroll:true});
  }
  function show(level:number,currentRoom:string,chooseRoom=false,locked=0) {
    if (win.open || !playing) return;
    playing = false; touchJump = false;
    joyReset();
    for (const key of Object.keys(keys)) keys[key] = false;
    document.body.classList.remove('playing');
    floor = level; room = currentRoom;
    render(chooseRoom);
    win.querySelector('#lift-floor kbd')!.textContent=Settings.key('map');
    win.querySelector('#lift-room kbd')!.textContent=Settings.key('reset');
    win.showModal();
    if (locked) {
      blocked(locked);
      buttons[locked-1].focus();
    } else focusHere();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function blocked(n:number) {
    note.classList.add('blocked');
    note.textContent = n+'층은 '+n+'서클부터 갈 수 있어요. 시험의 방에서 승급하세요.';
  }
  function close(n=0,resume=true,id='hall') {
    if (!win.open) return;
    if (n && !R.canEnter(Growth.state().circle,n,id)) return blocked(n);
    win.close();
    if (n) travel(n,id);
    if (resume) beginPlay();
  }
  function select(button:HTMLButtonElement) {
    if (button.dataset.room) close(floor,true,button.dataset.room);
    else if (button.dataset.floor) close(Number(button.dataset.floor));
    else close();
  }
  win.onclick = e=>{
    const button = (e.target as HTMLElement).closest('button');
    if (button?.dataset.tab) render(button.dataset.tab==='room');
    else if (button) select(button);
    else if (e.target === win) {
      const r = win.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
    }
  };
  win.oncancel = e=>{ e.preventDefault(); close(); };
  function key(e:KeyboardEvent) {
    e.stopImmediatePropagation();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = /^(Digit|Numpad)[1-9]$/.test(e.code) ? Number(e.code.slice(-1)) : 0;
    if (n) {
      e.preventDefault();
      if (buttons[n-1]) select(buttons[n-1]);
      return;
    }
    if (['KeyM','KeyR','Escape','Backspace'].includes(e.code)) {
      e.preventDefault();
      if (e.code===(choosingRoom ? 'KeyM' : 'KeyR')) {
        render(!choosingRoom); focusHere();
      } else close();
      return;
    }
    const d = ({ArrowDown:3,ArrowUp:-3,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[e.code];
    if (!d) return;
    e.preventDefault();
    const focus = document.activeElement as HTMLButtonElement;
    if (tabs.includes(focus) && Math.abs(d)===1) {
      render(!choosingRoom);
      tabs[choosingRoom ? 1 : 0].focus();
      return;
    }
    const i = buttons.indexOf(focus);
    if (i<0) { focusHere(); return; }
    // 8칸일 때도 위아래 이동은 같은 열을 유지한다.
    let next = i+d;
    if (Math.abs(d)===1) next = (next+buttons.length)%buttons.length;
    else if (next>=buttons.length) next = i%3;
    else if (next<0) next = i + Math.floor((buttons.length-1-i)/3)*3;
    buttons[next].focus();
  }
  return {show,close,key,get open(){return win.open;}};
}

export default { create };
