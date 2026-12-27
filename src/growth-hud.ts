/* 들판 HUD의 기존 나무판과 안전영역을 공유한다. 마탑과 빗자루는 각각 U, H. */
let bar: HTMLElement | null = null;
let lastLayout: any, lastStatus = '';

function live() {
  const f = FieldView.field;
  return rule.field && playing && FieldView.on && f?.phase === 'play' && !f.practice &&
    !f.scene && !shop.open && !Journey.busy;
}

function press(code: string) {
  if (!live()) return;
  if (code === 'KeyU') Growth.open();
  if (code === 'KeyH' && Growth.state().circle >= 4) FieldView.toggleBroom();
}

function shortcut(e: KeyboardEvent) {
  if (e.repeat || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.isComposing ||
      (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return;
  if (e.code === 'KeyU' || e.code === 'KeyH') press(e.code);
}

function create() {
  const node = document.createElement('div');
  node.id = 'growth-hud';
  node.innerHTML = `<style>
    #growth-hud { position:fixed; z-index:14; display:flex; gap:5px; pointer-events:none }
    body:not(.field.playing) #growth-hud, body:is(.shopping,.field-scene) #growth-hud,
    #growth-hud[hidden], #growth-hud button[hidden] { display:none }
    #growth-hud button { display:grid; place-content:center; justify-items:center; gap:1px; border-width:6px;
      height:44px; padding:0 6px; color:#ffdc95; font:700 13px/15px JnBody,sans-serif; white-space:nowrap;
      touch-action:manipulation; pointer-events:auto; cursor:pointer; -webkit-tap-highlight-color:transparent }
    #growth-hud button:active { filter:brightness(1.4) }
    #growth-hud button:focus-visible { outline:2px solid #ffe4a9 }
    #growth-hud #growth-open { min-width:102px }
    #growth-hud small { color:#fff1d4; font-size:11px; line-height:13px }
    #growth-hud .ready small, #growth-broom[aria-pressed=true] b { color:#a9f3a3 }
    #growth-hud .demo b { color:#9ddfff }
    #growth-hud kbd { color:#ffeecf; font:700 12px JnBody,sans-serif; margin-right:5px; background:#160c07; padding:1px 4px }
    body.touch #growth-hud kbd { display:none }
    #growth-hud.compact button { padding:0 2px; font-size:12px }
    #growth-hud.compact #growth-open { min-width:88px }
    #growth-hud.compact small { font-size:10px }
  </style>
  <button id="growth-open" class="hud-board" type="button" aria-keyshortcuts="U"><b><kbd>U</kbd><span></span></b><small></small></button>
  <button id="growth-broom" class="hud-board" type="button" aria-keyshortcuts="H"><b><kbd>H</kbd><span></span></b></button>`;
  node.querySelector('#growth-open')!.addEventListener('click', () => press('KeyU'));
  node.querySelector('#growth-broom')!.addEventListener('click', () => press('KeyH'));
  window.addEventListener('keydown', shortcut);
  document.body.appendChild(node);
  return node;
}

function place(node: HTMLElement, L: any) {
  const { stat, name } = L.top;
  const gap = name.x - stat.x - stat.w - 12;
  const top = IS_TOUCH && L.wide && gap >= 180;
  // 작은 화면은 미니맵 옆 의뢰판 아래, 가로로 여유가 있으면 체력 막대 옆에 둔다.
  const right = IS_TOUCH && L.left && L.wide;
  const x = top ? stat.x + stat.w + 6 : right ? L.map.x - 8 : L.map.x + L.map.w + 8;
  const y = top ? stat.y : L.map.y + (IS_TOUCH ? 50 : L.w < 770 ? 48 : 0);
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  node.style.transform = !top && right ? 'translateX(-100%)' : '';
  node.classList.toggle('compact', IS_TOUCH && (top ? gap < 210 : L.wide || L.boss.w < 202));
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
  const { circle, xp10 } = Growth.state();
  const demo = Growth.sandbox(), riding = FieldView.mounted();
  const status = `${circle}/${xp10}/${demo}/${riding}`;
  if (lastStatus === status) return;
  lastStatus = status;
  const need = Growth.next() * 10 - xp10, ready = circle < 9 && need <= 0;
  const open = bar.querySelector<HTMLButtonElement>('#growth-open')!;
  open.classList.toggle('ready', ready);
  open.classList.toggle('demo', demo);
  open.querySelector('span')!.textContent = `마탑 · ${circle}서클${demo ? ' 체험' : ''}`;
  open.querySelector('small')!.textContent = circle === 9 ? '최고 서클' : ready ? '승급 가능' : `${need / 10} XP 남음`;
  const broom = bar.querySelector<HTMLButtonElement>('#growth-broom')!;
  broom.hidden = circle < 4;
  broom.setAttribute('aria-pressed', String(riding));
  broom.querySelector('span')!.textContent = riding ? '내리기' : '빗자루';
}

function exit() {
  window.removeEventListener('keydown', shortcut);
  bar?.remove();
  bar = lastLayout = null;
  lastStatus = '';
}
export default { tick, exit };
