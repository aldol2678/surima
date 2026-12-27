/* 층 이동 창. 마우스를 놓고, 목적지를 고르거나 닫을 때 플레이 조작을 돌려준다. */
import R from './mage-tower-rules.ts';
import Icons from './growth-icons.ts';

const skin = `
#tower-lift {
  --line:#99754a; --paper:#fff1cf; --pale:#c2cede;
  color:var(--paper); box-sizing:border-box; width:min(94vw,612px); max-height:94dvh;
  background:radial-gradient(ellipse 90% 85% at 50% -28%,#294972,#111e36 70%,#0b1527);
  padding:18px 20px 16px; margin:auto; border:1px solid #e4bd77; border-radius:16px;
  box-shadow:inset 0 0 0 3px #10192c,inset 0 0 0 4px #7f6848,0 18px 80px #000b;
  text-align:center; font:600 14px/1.4 var(--rpg-font); overscroll-behavior:contain; touch-action:pan-y;
}
#tower-lift::backdrop { background:#020719ad; backdrop-filter:blur(4px) }
#tower-lift * { box-sizing:border-box }
#tower-lift h2 { margin:0; font-size:22px; letter-spacing:.08em; color:#ffe7b4 }
#tower-lift h2::before, #tower-lift h2::after { content:"✦"; font-size:15px; color:#dba85c; margin:0 12px; vertical-align:middle }
#tower-lift p { font-size:13px; margin:4px 0 14px; color:var(--pale); font-weight:500 }
#tower-lift nav { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px }
#tower-lift button { cursor:pointer; color:inherit; background:none; font:inherit; border:none; touch-action:manipulation }
#tower-lift [data-floor] {
  position:relative; display:grid; justify-items:center; justify-content:center; align-content:center; gap:3px;
  border:1px solid #9ab7da4f; border-radius:9px; min-height:108px; padding:10px 1px;
  background:linear-gradient(180deg,#24344fb3,#111b2d2e), radial-gradient(ellipse at 50% 10%,color-mix(in srgb,var(--tint) 21%,#142138),#101b31);
  box-shadow:inset 0 1px 0 #fff1,0 2px 3px #0004;
}
#tower-lift [data-floor] span { font-size:12px; color:var(--tint); position:absolute; top:8px; left:10px }
#tower-lift [data-floor] b { font-size:16px; line-height:1.3 }
#tower-lift [data-floor] svg { filter:drop-shadow(0 1px 7px color-mix(in srgb,var(--tint) 35%,transparent)) }
#tower-lift [data-floor] small { color:#b8c6da; font-size:13px; font-weight:500; white-space:nowrap }
#tower-lift [aria-current] { border-color:#ffcd76; box-shadow:inset 0 0 24px #eab45b2e }
#tower-lift [aria-current] span, #tower-lift [aria-current] small { color:#ffdc99 }
#tower-lift button:focus-visible,#tower-lift button:hover { outline:2px solid var(--tint,#ffffdf); outline-offset:1px; filter:brightness(1.18) }
#tower-lift #lift-close { position:absolute; display:grid; place-items:center; top:9px; right:9px; width:44px; height:44px; border-radius:50% }
#tower-lift footer { margin-top:14px; color:#bacadd; font-size:12px }
body.touch #tower-lift footer { display:none }
@media(max-width:520px) {
  #tower-lift {padding:17px 10px 12px} #tower-lift nav {gap:5px}
  #tower-lift [data-floor] {min-height:112px; padding-top:21px}
  #tower-lift [data-floor] span {left:6px; top:4px; font-size:11px}
  #tower-lift [data-floor] b {font-size:clamp(12px,3.7vw,15px)}
  #tower-lift [data-floor] small {font-size:11px}
  #tower-lift p {font-size:12px} #tower-lift h2 { font-size:19px }
}
@media(max-height:530px) {
  #tower-lift {padding:9px 13px 12px} #tower-lift nav {gap:5px}
  #tower-lift p, #tower-lift footer {display:none}
  #tower-lift h2 {font-size:17px; margin-bottom:7px}
  #tower-lift #lift-close {top:0; right:4px}
  #tower-lift [data-floor] {grid-template-columns:auto auto; justify-content:start; text-align:left; column-gap:8px; padding:4px 2px 4px 10px; min-height:clamp(54px,20dvh,85px)}
  #tower-lift [data-floor] svg {grid-row:1/4; height:28px; width:28px}
  #tower-lift [data-floor] span {position:static; grid-column:2; justify-self:start}
  #tower-lift [data-floor] b {font-size:14px; justify-self:start}
  #tower-lift [data-floor] { row-gap:0 }
  #tower-lift [data-floor] small {font-size:11px; grid-column:2; justify-self:start}
}
@media(max-height:330px), (max-height:530px) and (max-width:460px) {
  #tower-lift [data-floor] small {display:none}
}`;

function create(travel:(n:number)=>void) {
  const win = document.createElement('dialog');
  win.id = 'tower-lift';
  win.setAttribute('aria-labelledby','tower-lift-title');
  win.innerHTML = `<style>${skin}</style>
    <h2 id="tower-lift-title">마탑 층 이동</h2>
    <p>둘러볼 층을 선택하세요. 모든 층에 갈 수 있습니다.</p>
    <nav aria-label="목적지">${R.floors.map(f=>`
      <button type="button" style="--tint:${f.accent}" data-floor="${f.level}" aria-label="${f.level}층 ${f.name} · ${f.title}">
        <span>${f.level}층</span>${Icons.icon(f.icon,36)}<b>${f.name}</b><small>${f.title}</small>
      </button>`).join('')}</nav>
    <button type="button" id="lift-close" aria-label="닫기">${Icons.icon('close',22)}</button>
    <footer>숫자 1–9로 선택　·　닫은 뒤 Page Up / Page Down으로 한 층씩 이동</footer>`;
  document.body.appendChild(win);
  const buttons = Array.from(win.querySelectorAll<HTMLButtonElement>('[data-floor]'));
  function show(level:number) {
    if (win.open || !playing) return;
    playing = false; touchJump = false;
    joyReset();
    for (const key of Object.keys(keys)) keys[key] = false;
    document.body.classList.remove('playing');
    buttons.forEach((button,i)=>{
      const here = i+1 === level;
      if (here) button.setAttribute('aria-current','location'); else button.removeAttribute('aria-current');
      setText(button.querySelector('span')!, (i+1)+'층'+(here ? ' · 현재' : ''));
    });
    win.showModal();
    buttons[level-1].focus({preventScroll:true});
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function close(n = 0, resume = true) {
    if (!win.open) return;
    win.close();
    if (n) travel(n);
    if (resume) beginPlay();
  }
  win.onclick = e=>{
    const button = (e.target as HTMLElement).closest('button');
    if (button) close(Number(button.dataset.floor)||0);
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
    if (n || ['KeyM','Escape','Backspace'].includes(e.code)) {
      e.preventDefault(); close(n); return;
    }
    const d = ({ArrowDown:3,ArrowUp:-3,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[e.code];
    if (d) {
      e.preventDefault();
      const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i+d+9)%9].focus();
    }
  }
  return {show,close,key,get open(){return win.open;}};
}

export default { create };
