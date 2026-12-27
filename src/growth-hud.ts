/* 들판 HUD의 기존 나무판과 안전영역을 공유한다. */
import Icons from './growth-icons.ts';

let bar: HTMLElement | null = null;
let lastLayout: any, lastStatus = '', lastCharacter: object | null = null;
let towerKey = 'KeyU', broomKey = 'KeyH';

function live() {
  const f = FieldView.field;
  return rule.field && playing && FieldView.on && f?.phase === 'play' && !f.practice &&
    !f.scene && !shop.open && !Journey.busy;
}

function press(tower: boolean) {
  if (!live()) return;
  if (tower) Growth.open();
  else if (Growth.state().circle >= 4) FieldView.toggleBroom();
}

function shortcut(e: KeyboardEvent) {
  if (!e.code || e.repeat || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.isComposing ||
      (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return;
  if (e.code === towerKey || e.code === broomKey) press(e.code === towerKey);
}

// 사용자가 U나 H를 다른 동작에 쓸 때만 빈 글쇠로 옮기고 표시도 함께 바꾼다.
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
      border-width:6px; height:44px; padding:0 5px; color:#ffe09e; font:700 14px/15px JnBody,sans-serif;
      white-space:nowrap; touch-action:manipulation; pointer-events:auto; cursor:pointer; -webkit-tap-highlight-color:transparent }
    #growth-hud button:active { filter:brightness(1.4) }
    #growth-hud button:focus-visible { outline:2px solid #ffe4a9 }
    #growth-hud kbd { color:#ffeecf; font:700 12px/14px JnBody,sans-serif; background:#160c07; padding:0 4px; border-bottom:1px solid #a46a3c }
    #growth-hud #growth-open { display:grid; grid-template-columns:auto minmax(0,1fr); grid-template-rows:15px 14px 3px;
      gap:0 5px; width:196px; min-width:0; font-variant-numeric:tabular-nums }
    body.touch #growth-hud #growth-open { width:176px }
    #growth-open svg { grid-row:1/4 }
    #growth-open .short-name { display:none }
    #growth-open b, #growth-open small { display:flex; align-items:center; justify-content:space-between; gap:3px }
    #growth-open small { color:#fff1d4; font:700 12px/14px JnBody,sans-serif }
    #growth-open strong, #growth-open.demo b { color:#9fe5ff }
    #growth-open i { display:block; height:3px; background:#150b08; box-shadow:0 1px #74422a }
    #growth-open i::before { content:''; display:block; height:100%; width:var(--xp); background:#85e9d4 }
    #growth-open.ready small, #growth-broom[aria-pressed=true] { color:#a9f3a3 }
    #growth-hud #growth-broom { flex:none }
    #growth-hud.compact button { padding:0 3px; font-size:12px }
    #growth-hud.compact #growth-open { column-gap:2px }
    #growth-hud.compact #growth-open svg { width:20px }
    #growth-hud.compact #growth-open small { font-size:11px }
    #growth-hud.compact #growth-broom { display:grid; grid-template-rows:18px 14px; gap:0; justify-items:center; width:52px }
    #growth-hud.compact #growth-broom span { grid-row:2; grid-column:1/-1 }
    body:not(.touch) #growth-hud.compact #growth-broom { grid-template-columns:auto auto }
    #growth-hud.compact #growth-broom svg { height:18px }
    #growth-hud.tiny #growth-open svg { display:none }
    #growth-hud.tiny #growth-open { grid-template-columns:minmax(0,1fr) }
    body.touch #growth-hud.short #growth-open { width:52px; grid-template-columns:1fr; grid-template-rows:16px 13px 3px }
    #growth-hud.short #growth-open svg { grid-row:1; height:17px; justify-self:center }
    #growth-hud.short #growth-open :is(b,small) { display:none }
    #growth-hud.short #growth-open .short-name { display:block }
    /* 지역 이름은 의뢰판과 성장 단추 아래에 띄운다. 연출 중의 자막 자리는 그대로 둔다. */
    body.field:not(.field-scene) #den-title { top:max(13%, 114px) }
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
  <button id="growth-broom" class="hud-board" type="button">${Icons.icon('broom', 22)}<span></span><kbd></kbd></button>`;
  node.querySelector('#growth-open')!.addEventListener('click', () => press(true));
  node.querySelector('#growth-broom')!.addEventListener('click', () => press(false));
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
  node.classList.toggle('compact', room < (IS_TOUCH ? 272 : 320));
  node.classList.toggle('tiny', IS_TOUCH && room >= 190 && room < 208);
  node.classList.toggle('short', IS_TOUCH && room < 190);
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
  if (L !== lastLayout) place(bar, L);
  const g = Growth.state(), { circle, xp10 } = g;
  const demo = Growth.sandbox(), riding = FieldView.mounted();
  // 사냥은 경험치만 누적하고 마탑의 배분은 캐릭터 객체를 교체한다.
  const status = `${g.pending.length}/${circle}/${xp10}/${demo}/${riding}`;
  if (lastStatus === status && lastCharacter === g) return;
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
  open.querySelector('small span')!.textContent = g.pending.length ? '장비 선택 '+g.pending.length : ready ? '승급 가능' : detail;
  open.querySelector('strong')!.textContent = left ? `+${left}점` : '';
  open.title = `${title} · ${detail} · 남은 스탯 ${left}점${ready ? ' · 승급 시험 가능' : ''}`;
  if (g.pending.length) open.title+=' · 장비 선택 '+g.pending.length+'건';
  open.setAttribute('aria-label', '마탑 열기 · ' + open.title);
  const broom = bar.querySelector<HTMLButtonElement>('#growth-broom')!;
  broom.hidden = circle < 4;
  broom.setAttribute('aria-pressed', String(riding));
  broom.querySelector('span')!.textContent = riding ? '내리기' : '빗자루';
}

let notice:HTMLElement|null=null, noticeTimer=0;
function reward(text:string) {
  if (!notice) {
    notice=document.createElement('div');
    notice.setAttribute('role','status');
    notice.id='equipment-reward';
    notice.style.cssText='position:fixed;z-index:15;left:50%;transform:translateX(-50%);top:30%;width:max-content;max-width:88vw;padding:7px 14px;border-radius:10px;border:1px solid #d2a05d;background:#21170fed;color:#ffe3a4;font:700 15px/1.5 JnBody,sans-serif;pointer-events:none;text-align:center;word-break:keep-all';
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
  lastStatus = '';
}
export default { tick, exit, reward };
