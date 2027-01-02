/* 들판 HUD의 공통 프레임과 안전영역을 공유한다. */
import Icons from './growth-icons.ts';

let bar: HTMLElement | null = null;
let lastLayout: any, lastStatus = '', lastCharacter: object | null = null;
let towerKey = 'KeyU', broomKey = 'KeyH', gearKey = 'KeyI';
let lastGold = -1;
function navigate(id: string): boolean {
  if (!FieldView.on || !FieldView.map?.navigate(id)) {
    FieldView.tell('여기에서는 길을 찾을 수 없어요.', 2);
    return false;
  }
  return true;
}

function live() {
  const f = FieldView.field;
  return rule.field && playing && FieldView.on && f?.phase === 'play' && !f.practice &&
    !f.scene && !shop.open && !Journey.busy;
}

function press(action: string) {
  if (!live()) return;
  if (action === 'gear-open') Growth.open('gear');
  else if (action === 'growth-open') Growth.open();
  else if (Growth.state().circle >= 4) FieldView.toggleBroom();
}

function shortcut(e: KeyboardEvent) {
  if (!e.code || e.repeat || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.isComposing ||
      (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return;
  if (!live()) return;
  const action = e.code === gearKey ? 'gear-open' : e.code === towerKey ? 'growth-open' :
    e.code === broomKey ? 'growth-broom' : '';
  if (!action) return;
  e.preventDefault();
  press(action);
}

// 사용자가 U·H·I를 다른 동작에 쓸 때만 빈 글쇠로 옮기고 표시도 함께 바꾼다.
function bindShortcuts(node: HTMLElement) {
  const used = new Set(Object.values(Settings.book.bind));
  const free = ['KeyY', 'KeyL', 'KeyO'].filter(code => !used.has(code));
  function bind(id: string, base: string) {
    const code = used.has(base) ? free.shift() || '' : base;
    const button = node.querySelector('#' + id)!;
    button.querySelector('kbd')!.textContent = code.slice(3);
    if (code) button.setAttribute('aria-keyshortcuts', code.slice(3));
    else button.removeAttribute('aria-keyshortcuts');
    return code;
  }
  towerKey = bind('growth-open', 'KeyU');
  broomKey = bind('growth-broom', 'KeyH');
  gearKey = bind('gear-open', 'KeyI');
}
Settings.hear((id: string) => { if (bar && (id === 'keys' || id === 'all')) bindShortcuts(bar); });

function create() {
  const node = document.createElement('div');
  node.id = 'growth-hud';
  node.innerHTML = `<style>
    #growth-hud { position:fixed; z-index:14; display:flex; gap:4px; pointer-events:none }
    body:not(.field.playing) #growth-hud, body:is(.shopping,.field-scene) #growth-hud,
    #growth-hud[hidden], #growth-hud button[hidden], body.touch #growth-hud kbd, #growth-hud kbd:empty { display:none }
    #growth-hud button { display:flex; align-items:center; justify-content:center; gap:5px;
      border-width:1px; height:44px; padding:0 9px; color:var(--rpg-text); font:700 14px/15px var(--rpg-font);
      white-space:nowrap; touch-action:manipulation; pointer-events:auto; cursor:pointer; -webkit-tap-highlight-color:transparent }
    #growth-hud button:hover, #growth-hud button:focus-visible { border-color:var(--rpg-gold) }
    #growth-hud button:active { filter:brightness(1.2) }
    #growth-hud button:focus-visible { outline:2px solid var(--rpg-jade) }
    #growth-hud kbd { color:var(--rpg-text); font:700 11px/14px var(--rpg-font); background:var(--rpg-bg); padding:0 4px; border:1px solid #52647a; border-radius:4px }
    #growth-hud #growth-open { display:grid; grid-template-columns:auto minmax(0,1fr); grid-template-rows:15px 14px 3px;
      gap:2px 7px; width:196px; align-content:center; min-width:0; font-variant-numeric:tabular-nums }
    body.touch #growth-hud #growth-open { width:176px }
    #growth-open svg { grid-row:1/4; align-self:center }
    #growth-open .short-name { display:none }
    #growth-open b, #growth-open small { display:flex; align-items:center; justify-content:space-between; gap:3px }
    #growth-open small { color:var(--rpg-muted); font:700 12px/14px var(--rpg-font) }
    #growth-open strong, #growth-open.demo b { color:var(--rpg-jade) }
    #growth-open i { display:block; height:3px; border-radius:2px; overflow:hidden; background:#445973 }
    #growth-open i::before { content:''; display:block; height:100%; width:var(--xp); background:var(--rpg-jade) }
    #growth-open.ready small, #growth-broom[aria-pressed=true] { color:var(--rpg-jade) }
    #growth-hud #growth-broom { flex:none }
    #growth-hud #growth-open.ready i::before { background:var(--rpg-gold) }
    #growth-hud #gear-open { display:grid; grid-template-rows:16px 16px; align-content:center; gap:2px; flex:none;
      width:100px; padding:0 3px; color:var(--rpg-text) }
    body.touch #growth-hud #gear-open { width:88px }
    #gear-open b, #growth-gold { display:flex; justify-content:center; align-items:center; gap:3px }
    #gear-open b { font-size:13px }
    #gear-open.pending b::after { content:attr(data-count); min-width:13px; height:13px; border-radius:6px;
      font:700 11px/13px var(--rpg-font); color:white; background:#bf4150; box-shadow:0 0 0 1px #ffd587 }
    #growth-gold { font:700 13px/15px var(--rpg-font); color:var(--rpg-gold); font-variant-numeric:tabular-nums }
    #growth-gold svg { flex:none }
    #growth-hud.compact #gear-open { width:80px; padding-inline:2px }
    body.touch #growth-hud.compact #gear-open { width:68px }
    #growth-hud.compact #growth-gold { font-size:12px; gap:1px }
    #growth-hud.compact #gear-open b { font-size:12px; gap:2px }
    #growth-hud.compact #gear-open b svg { width:14px }
    #growth-hud.compact #gear-open.pending b svg { display:none }
    #growth-hud.short #growth-open { width:70px; padding-inline:3px; grid-template-columns:1fr; grid-template-rows:16px 13px 3px }
    #growth-hud.short #gear-open { width:76px }
    body.touch #growth-hud.short #gear-open { width:68px }
    #growth-hud.narrow { gap:2px }
    body.touch #growth-hud.narrow #growth-open, body.touch #growth-hud.narrow #growth-broom { width:44px; padding:0 }
    body.touch #growth-hud.narrow #growth-broom span { font-size:11px }
    body.touch #growth-hud.narrow #gear-open { width:56px }
    #growth-hud.narrow #gear-open b svg { display:none }
    #growth-hud.narrow #growth-gold { font-size:11px }
    #growth-hud.narrow #growth-gold svg { width:12px }
    #growth-hud.compact #growth-gold svg { width:13px }
    #growth-hud.compact button { padding:0 6px; font-size:12px }
    #growth-hud.compact #growth-open { column-gap:3px }
    #growth-hud.compact #growth-open svg { width:20px }
    #growth-hud.compact #growth-open small { font-size:11px }
    #growth-hud.compact #growth-broom { display:grid; align-content:center; padding-inline:2px; grid-template-rows:18px 14px; gap:0; justify-items:center; width:52px }
    #growth-hud.compact #growth-broom span { grid-row:2; grid-column:1/-1 }
    body:not(.touch) #growth-hud.compact #growth-broom { grid-template-columns:auto auto }
    #growth-hud.compact #growth-broom svg { height:18px }
    #growth-hud #growth-broom[hidden] { display:none }
    #growth-hud.tiny #growth-open svg { display:none }
    #growth-hud.tiny #growth-open { grid-template-columns:minmax(0,1fr) }
    body.touch #growth-hud.short #growth-open { width:52px; grid-template-columns:1fr; grid-template-rows:16px 13px 3px }
    #growth-hud.short #growth-open svg { grid-row:1; height:17px; justify-self:center }
    #growth-hud.short #growth-open small, body.touch #growth-hud.short #growth-open b,
    body:not(.touch) #growth-hud.short #growth-open b span { display:none }
    body:not(.touch) #growth-hud.short #growth-open svg { margin-right:20px }
    body:not(.touch) #growth-hud.short #growth-open b { position:absolute; left:40px; top:8px }
    #growth-hud.short #growth-open .short-name { display:block }
    /* 지역 이름은 의뢰판과 성장 단추 아래에 띄운다. 연출 중의 자막 자리는 그대로 둔다. */
    body.field:not(.field-scene) #den-title { top:max(14%, 125px) }
    body.field:not(.field-scene):has(#growth-hud.lower) #den-title { top:max(13%, calc(164px + env(safe-area-inset-top))) }
    @media (orientation:portrait) {
      body.field.touch:not(.field-scene):has(#growth-hud.lower) #den-title { top:max(20%, calc(154px + env(safe-area-inset-top))) }
    }
    @media (orientation:landscape) and (max-height:480px) {
      body.field.touch:not(.field-scene):has(#growth-hud.lower) #den-title { top:max(calc(50% + 14px), calc(154px + env(safe-area-inset-top))) }
      body.field.touch:not(.field-scene) #den-title::before, body.field.touch:not(.field-scene) #den-title::after { display:none }
      body.field.touch:not(.field-scene) #den-title small { font-size:12px }
      body.field.touch:not(.field-scene) #den-title b { font-size:22px }
      body.field-fight:has(#den-say.on) #growth-hud.lower { visibility:hidden }
    }
    @media (orientation:landscape) and (max-width:520px) {
      body.field.touch:not(.field-scene) #den-title small { display:none }
      body.field.touch:not(.field-scene) #den-title b { font-size:18px; margin-top:26px }
    }
  </style>
  <button id="growth-open" class="hud-board" type="button" aria-haspopup="dialog">
    ${Icons.icon('growth', 26)}<b><span></span><kbd></kbd></b><small><span></span><strong></strong></small><span class="short-name"></span><i aria-hidden="true"></i>
  </button>
  <button id="gear-open" class="hud-board" type="button" aria-haspopup="dialog">
    <b>${Icons.icon('gear',17)}장비<kbd></kbd></b>
    <span id="growth-gold">${Icons.icon('gold',16)}<span></span></span>
  </button>
  <button id="growth-broom" class="hud-board" type="button">${Icons.icon('broom', 22)}<span></span><kbd></kbd></button>`;
  for (const button of node.querySelectorAll('button')) {
    // 조이스틱을 쥔 채 누르면 click이 오지 않는다. 손을 떼는 순간에 듣고, 뒤따르는 click이 새로 열린 창을 누르지 않게 막는다.
    bindTap(button, () => press(button.id));
    button.addEventListener('touchend', e => e.preventDefault(), { passive: false });
  }
  bindShortcuts(node);
  window.addEventListener('keydown', shortcut);
  document.body.appendChild(node);
  return node;
}

function place(node: HTMLElement, L: any) {
  const { stat, name } = L.top;
  const gap = name.x - stat.x - stat.w - 12;
  const top = IS_TOUCH && L.wide && gap >= 195;
  // 작은 화면은 미니맵 옆 의뢰판 아래, 가로로 여유가 있으면 체력 막대 옆에 둔다.
  const right = IS_TOUCH && L.left && L.wide;
  const x = top ? stat.x + stat.w + 6 : right ? L.map.x - 8 : L.map.x + L.map.w + 8;
  const underQuest = !IS_TOUCH && L.w < 750;
  const y = top ? stat.y : L.map.y + (IS_TOUCH || underQuest ? 48 : 0);
  // PC 의뢰판(가로 336px)은 오른쪽에서 12px 띄운다.
  let room = top ? gap : IS_TOUCH ? L.boss.w : L.w - x - 8 - (underQuest ? 0 : 348);
  // 가로 화면에서는 왼손 모드와 부채꼴 단추, 조준점 자리를 함께 고려한다.
  if (IS_TOUCH && L.wide && !top) {
    room = right ? x - stat.x : L.top.menu.x + L.top.menu.w - x;
    if (y + 44 > L.h / 2 - 8) room = Math.min(room, Math.abs(x - L.w / 2) - 8);
    for (const d of [...L.slots, ...L.wild, L.jump, L.blink, L.land]) {
      if (d.y - d.d / 2 < y + 48 && d.y + d.d / 2 > y - 4)
        room = Math.min(room, (right ? x - d.x : d.x - x) - d.d / 2 - 8);
    }
  }
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  node.style.maxWidth = room + 'px';
  node.style.transform = !top && right ? 'translateX(-100%)' : '';
  node.classList.toggle('lower', (IS_TOUCH && !top) || underQuest);
  const mounted = !node.querySelector<HTMLButtonElement>('#growth-broom')!.hidden;
  const available = room - (mounted ? 56 : 0);
  node.classList.toggle('compact', room < (IS_TOUCH ? 366 : 428));
  node.classList.toggle('tiny', IS_TOUCH && available >= 206 && available < 242);
  node.classList.toggle('short', available < (IS_TOUCH ? 206 : 250));
  node.classList.toggle('narrow', IS_TOUCH && available < 126);
  // 지명 표시가 단추 뒤에 반쯤 보이지 않도록 재배치할 때만 경계를 읽는다.
  L.toolbar = node.getBoundingClientRect();
  lastLayout = L;
}

function tick() {
  const L = HUD.L;
  // 세로 화면에서 우두머리 체력과 의뢰판이 두 줄을 모두 쓸 때는 자리를 양보한다.
  if (!L || !live() || (IS_TOUCH && !L.wide && document.getElementById('field-boss')?.classList.contains('on'))) {
    if (bar && !bar.hidden) bar.hidden = true;
    return;
  }
  if (!bar) bar = create();
  if (bar.hidden) bar.hidden = false;
  const g = Growth.state(), { circle, xp10 } = g;
  const demo = Growth.sandbox(), riding = FieldView.mounted();
  // 사냥은 경험치만 누적하고 마탑의 배분은 캐릭터 객체를 교체한다.
  const status = `${g.gold}/${g.pending.length}/${circle}/${xp10}/${demo}/${riding}`;
  if (lastStatus === status && lastCharacter === g && L === lastLayout) return;
  lastStatus = status;
  lastCharacter = g;
  const { level, xp, start, next, required, left } = Growth.level();
  const ready = required !== null && level >= required;
  const title = `${demo ? '체험' : '마탑'} Lv.${level} ${circle}서클`;
  const detail = next === null ? '최고 레벨' : `${+(next - xp).toFixed(1)} XP 남음`;
  const open = bar.querySelector<HTMLButtonElement>('#growth-open')!;
  open.classList.toggle('ready', ready);
  open.classList.toggle('demo', demo);
  open.style.setProperty('--xp', (next === null ? 100 : 100 * (xp - start) / (next - start)) + '%');
  open.querySelector('b span')!.textContent = title;
  open.querySelector('.short-name')!.textContent = ready ? '승급' : '마탑';
  open.querySelector('small span')!.textContent = ready ? '승급 가능' : detail;
  open.querySelector('strong')!.textContent = left ? `+${left}점` : '';
  open.title = `${title} · ${detail} · 남은 스탯 ${left}점${ready ? ' · 승급 시험 가능' : ''}`;
  open.setAttribute('aria-label', '마탑 열기 · ' + open.title);
  const broom = bar.querySelector<HTMLButtonElement>('#growth-broom')!;
  const hidden = circle < 4;
  const layoutChanged = L !== lastLayout || broom.hidden !== hidden;
  broom.hidden = hidden;
  broom.querySelector('span')!.textContent = riding ? '내리기' : '빗자루';
  if (layoutChanged) place(bar, L);
  const gear = bar.querySelector<HTMLButtonElement>('#gear-open')!;
  const money = bar.querySelector<HTMLElement>('#growth-gold')!;
  gear.classList.toggle('pending', g.pending.length > 0);
  gear.querySelector('b')!.dataset.count = g.pending.length > 9 ? '9+' : String(g.pending.length);
  const balance = g.gold.toLocaleString('ko-KR');
  const digits = bar.classList.contains('narrow') ? 4 : bar.classList.contains('compact') ? 5 : 7;
  const label = balance.length <= digits ? balance : String(g.gold).length <= digits ? String(g.gold) :
    g.gold.toLocaleString('ko-KR',{ notation:'compact', maximumFractionDigits:0 });
  money.querySelector('span')!.textContent = label;
  gear.title = '장비 열기 · ' + balance + ' 골드' + (g.pending.length ? ' · 장비 선택 '+g.pending.length+'건' : '');
  gear.setAttribute('aria-label',gear.title);
  if (lastGold>=0 && g.gold>lastGold && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    money.getAnimations().forEach(a=>a.cancel());
    money.animate([{color:'#fff',filter:'brightness(1.9) drop-shadow(0 0 3px #ffb328)'}, {color:'#ffdc86',filter:'none'}],
      {duration:700,easing:'ease-out'});
  }
  lastGold=g.gold;
  broom.setAttribute('aria-pressed', String(riding));
}

let notice:HTMLElement|null=null, noticeTimer=0;
function reward(text:string) {
  if (!notice) {
    notice=document.createElement('div');
    notice.setAttribute('role','status');
    notice.id='equipment-reward';
    notice.style.cssText='position:fixed;z-index:15;left:50%;transform:translateX(-50%);top:30%;width:max-content;max-width:88vw;padding:7px 14px;border-radius:10px;border:1px solid var(--rpg-brass);background:var(--rpg-hud);color:var(--rpg-gold);box-shadow:0 3px 14px #02091855;font:700 15px/1.5 var(--rpg-font);pointer-events:none;text-align:center;word-break:keep-all';
    document.body.append(notice);
  }
  notice.textContent='◆ '+text;
  clearTimeout(noticeTimer);
  noticeTimer=window.setTimeout(()=>{notice?.remove();notice=null;},2800);
}
function exit() {
  clearTimeout(noticeTimer);notice?.remove();notice=null;
  window.removeEventListener('keydown', shortcut);
  bar?.remove();
  bar = lastLayout = lastCharacter = null;
  lastStatus = ''; lastGold = -1;
}
export default { tick, exit, reward, navigate };
