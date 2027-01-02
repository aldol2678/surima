import Icons from './growth-icons.ts';
import Isle from './bestiary.ts';
import type { Species } from './bestiary.ts';
/* 메뉴 창(가방 · 마법책 · 의뢰 · 지도 · 도감 · 캐릭터 · 설정)과 들판의 진행 표시, 첫 안내. 규칙은 journey-rules.ts, 의뢰는 quests.json, 안내는 guide.json, 이야기 문구는 story.json.
   지도 창은 minimap-view.ts, 설정의 안쪽은 settings-view.ts가 그린다. 들판 밖에서는 설정만 있는 창으로 열린다.
   본편과 field-view.ts는 일어난 일을 Journey.tell로 알리기만 한다. 창을 여는 동안 세계가 멈춘다 (공방처럼 playing을 끈다) */
import J from './journey-rules.ts';
import type { Data, News, Quest, Save } from './journey-rules.ts';
import WeatherView from './weather-view.ts';
import Evidence from './evidence-view.ts';
import MillView from './mill-view.ts';
import QUESTS from './quests.json';
import GUIDE from './guide.json';
import STORY from './story.json';
import PIX from './journey-art.json';
import TITLE from './fonts/Galmuri11-Bold.woff2';
import BODY from './fonts/Galmuri14.woff2';

const Journey = (() => {
  const K = DungeonView.kit, CR = WorkshopRules, F = FieldRules, data: Data = { quests: (QUESTS.quests as unknown as Quest[]).filter(q => Isle.forestMode || q.id !== J.FOREST_QUEST), steps: GUIDE.steps }; // 본편의 CR은 아직 없다. 자바스크립트에서 옮긴 파일(field-rules, hud-*)은 엄격한 검사에 들지 않아 전역으로 읽는다
  const store = (() => { try { return J.rewardStorage(); } catch (e) { return null; } })(), book = J.open(store);
  const get = (id: string) => document.getElementById(id) as HTMLElement, esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const kinds = F.KINDS as Record<string, { name: string }>, names: Record<string, string> = { ruin: F.MARKS.ruin.name, ring: F.MARKS.ring.name, tree: F.MARKS.tree.name };
  for (const k in kinds) names[k] = kinds[k].name; for (const k of CR.MATS) names[k] = CR.CATS[k].name;
  const fill = (t: string) => t.replace(/\{(\w+)\}/g, (_, k) => names[k] || k);
  type Tale = { title: string; text: string; goals: string[]; where: string }; type Tip = { touch: string; pc: string; at?: string; shop?: string };
  const tale = (id: string) => (STORY.quests as Record<string, Tale>)[id], tip = (id: string) => (STORY.guide as unknown as Record<string, Tip>)[id], questOf = (id: string) => data.quests.find(q => q.id === id);
  const save = (): Save => book.save, keep = () => J.keep(book, store), home = () => FieldView.on && FieldView.atHome();
  const rows = PIX.art as Record<string, string[]>, ink = PIX.ink as Record<string, string>;
  const state = { open: false, tab: 'bag', from: 'play', mat: '', sel: 0, note: '', lending: false, book, data, save };
  let win: HTMLElement | null = null, ui: Record<string, HTMLElement> | null = null, after: (() => void) | null = null, endT = 0, flashT = 0, walked = 0, last: number[] | null = null, base = -1, cell: unknown = 0, tick = 0, look = 0, seat = '';

  // 선돌 관문과 실험일지는 원래 기록을 그대로 읽는다. 의뢰가 둘 중 어느 쪽도 열어 주지 않는다.
  const TRACKS = 'q.valley.tracks', NEWT = 'isle-001';
  const valleyReady = () => F.world.open && Evidence.book.save.solved;
  const forestOpen = () => J.forestOpen(Isle.forestMode, Evidence.book.save.solved);
  const forestBossReady = () => J.forestBossReady(save(), questOf(J.FOREST_QUEST), Isle.forestMode, Evidence.book.save.solved);
  const visibleQuest = (q: Quest) => q.id === J.FOREST_QUEST ? forestOpen() : q.id !== TRACKS || valleyReady();
  function forestRecover() {
    const q = questOf(J.FOREST_QUEST);
    return !!q && forestOpen() && J.recoverForestClaim(save(), q, data, shopSave());
  }
  // 공방과 여정의 키를 두 번 쓰는 대신 첫 승리 재료와 영수증을 먼저 공방 한 값에 넣는다.
  // 다른 화면에서 바꾼 공방을 오래된 사본으로 덮지 않는다. 저장이 안 되면 의뢰를 받은 상태로 남긴다.
  function persistForestWorkshop(next: unknown) {
    if (!store) return false;
    const raw = store.getItem(J.WORKSHOP_KEY);
    if (raw !== null) {
      const disk = CR.load(raw);
      if (!disk || JSON.stringify(disk) !== JSON.stringify(CR.clean(shopSave()))) return false;
    }
    store.setItem(J.WORKSHOP_KEY, JSON.stringify(next));
    return true;
  }
  function plantHint() {
    const s = save();
    return valleyReady() && !!(s.research?.[NEWT] || ((s.findings?.[NEWT] || 0) & 1) || s.foes[NEWT] || s.quests[TRACKS]?.state === 'done');
  }
  function millNote() {
    if (!plantHint()) return '';
    const recipe = CR.recipe('plant', 'wall', 'wood');
    const clue = (save().findings?.[NEWT] || 0) & 1 ? '뿌리가 물꼬리를 붙잡았다. ' : '도롱뇽의 발을 묶는 뿌리라면… ';
    const CTA = home() ? '<button type="button" class="jn-btn go" data-do="plant-plan">식물 벽 미리 보기</button>' : '<p>마을 공방에서 조합을 확인하자.</p>';
    return '<div class="jn-mill-note"><b>방앗간에 남은 물길</b><p>' + clue + '“그 뿌리를 길게 세우면, 물길도 붙잡을까?”</p>'
      + '<p>물 + 흙 · 벽 · 먼저 목재 ' + CR.makeNeed(recipe).wood + '개 · 마력 ' + CR.compile(recipe).mana + '</p>' + CTA + '</div>';
  }

  /* ---------------- 일어난 일을 듣는다 ---------------- */
  function tell(type: string, of?: string | number, n?: number) { if (FieldView.field?.practice) return; const news = J.tell(save(), data, type, of, n); if (!news.length) { if (type === 'kill' && (of === 'giant' || of === 'isle-106' || typeof of === 'string' && Isle.byKind[of])) keep(); return; } keep(); /* 거인을 이긴 것은 곧바로 남긴다: 골짜기로 가는 길이 이 기록으로 열린다 */ for (const e of news) hear(e); }
  function hear(e: News) {
    flashT = 0.7;
    // 금빛 숲은 여러 무리를 차례로 찾는다. 사용자가 따로 꽂은 깃발은 그대로 둔다.
    if (e.id === J.FOREST_QUEST && save().track === e.id && playing) {
      const goal = FieldView.map?.goal;
      if (!goal || goal.id === J.FOREST_QUEST) {
        const to = wayTo(questOf(e.id)!);
        if (to) FieldView.map?.go(to);
      }
    }
    if (e.type === 'ready') { K.bell(784, 0.08, 0.05); K.bell(1175, 0.08, 0.17); if (playing) FieldView.tell('의뢰를 마쳤다 · 마을에서 보상을 받자', 2.6, true); }
    else if (e.type === 'step') { K.bell(880, 0.07, 0.02); K.bell(1175, 0.06, 0.12); base = -1; walked = 0; }
    else if (e.type === 'end') { for (const [i, q] of [523, 659, 784, 1047].entries()) K.bell(q, 0.08, i * 0.1); endT = 6; }
  }
  /* 걸은 거리와 무너진 물건은 매 프레임 스스로 본다. 안내가 그것을 묻는 동안에만 */
  const broken = () => { let n = 0; for (const p of pieces) if (p.disturbed || p.chunk || p.den && p.den.hide) n++; return n; };
  function watch() {
    if (FieldView.field?.practice) { last = null; base = -1; return; }
    if (playing && ++look % 15 === 0) { let fresh = false; for (const m of FieldView.field.sense.minds) if (m.mark === '!' && !m.foe.dead && !(m.foe as {trial?:boolean}).trial && J.meet(save(), m.foe.kind)) fresh = true; if (fresh) keep(); }
    const step = J.stepOf(save(), data), P = player.pos; if (!step || !playing) { last = null; return; }
    if (step.type === 'move') { if (last) { const d = Math.hypot(P.x - last[0], P.z - last[1]); if (d < 2) walked += d; } last = [P.x, P.z]; if (walked >= 1) { const n = Math.floor(walked); walked -= n; tell('move', undefined, n); } }
    else if (step.type === 'break' && ++tick % 10 === 0) { if (cell !== FieldView.awake) { cell = FieldView.awake; base = -1; } const n = broken(); if (base >= 0 && n > base) tell('break', undefined, n - base); base = n; }
  }

  /* ---------------- 들판 위의 표시: 진행 한 줄, 메뉴 단추, 가리키는 표시 ---------------- */
  const menuIcon = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M4 6h18M4 13h18M4 20h18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  const add = (tag: string, id: string, html: string, at: HTMLElement) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; at.appendChild(e); return e; };
  // 창은 어디서나 쓴다 (첫 화면의 설정). 처음 열 때 한 번 만든다
  function makeWin() {
    if (win) return win; const st = document.createElement('style'); st.textContent = CSS + Evidence.CSS + skin(); document.head.appendChild(st); if (document.fonts) for (const f of ['700 18px JnTitle', '15px JnBody']) document.fonts.load(f, '가');
    const w = win = add('section', 'jn-win', '<div id="jn-in"><header><div id="jn-tabs" role="tablist" aria-label="메뉴"></div><h2>설정</h2><button type="button" id="jn-x" data-do="close" aria-label="닫기"><i class="px px-x"></i></button></header><div id="jn-body"></div><p id="jn-note" role="status"></p><footer id="jn-foot"></footer></div>', document.body); w.className = 'hidden'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    // 누르는 순간 연 창이다. 그 손가락을 떼며 뒤따르는 click이 막 열린 창의 단추를 누르지 않게, 창은 새로 누른 것부터 듣는다
    w.addEventListener('pointerdown', (e) => { armed = true; if (e.target === w) shut = true; }); w.addEventListener('click', (e) => { if (!armed && e.detail > 0) e.stopImmediatePropagation(); }, true);
    w.addEventListener('click', (e) => { if (e.target === w) { if (shut) close(); shut = false; return; } shut = false; const b = (e.target as HTMLElement).closest('button[data-do]') as HTMLButtonElement | null; if (b && !b.disabled) act(b.dataset.do as string, b.dataset.val || ''); });
    return w;
  }
  function make() {
    makeWin(); const box = K.ui().box as HTMLElement, card = add('div', 'jn-card', '<button type="button" id="jn-line" class="hud-board"><b></b><span></span><em></em><i></i></button>', box), menu = add('button', 'jn-menu', menuIcon, box), mark = add('div', 'jn-mark', '<b></b><u></u>', box); (menu as HTMLButtonElement).type = 'button'; menu.setAttribute('aria-label', '메뉴 열기'); mark.setAttribute('aria-hidden', 'true');
    const pause = add('button', 'jn-pause', '메뉴', document.body) as HTMLButtonElement; pause.type = 'button'; pause.className = 'ghost-btn'; const next = get('shop-pause-btn'); next.parentNode!.insertBefore(pause, next.nextSibling); pause.addEventListener('click', () => open());
    ui = { card, menu, mark, line: get('jn-line'), title: card.querySelector('b') as HTMLElement, text: card.querySelector('span') as HTMLElement, num: card.querySelector('em') as HTMLElement, bar: card.querySelector('i') as HTMLElement, name: mark.querySelector('b') as HTMLElement, far: mark.querySelector('u') as HTMLElement };
    const press = (e: HTMLElement, f: () => void) => { let t = -1e9; e.addEventListener('pointerdown', (v) => { v.preventDefault(); v.stopPropagation(); t = performance.now(); f(); }); e.addEventListener('click', () => { if (performance.now() - t > 700) f(); }); };
    press(menu, () => { if (playing) open(); }); press(ui.line, () => { if (playing) open(FieldView.field?.practice?'foes':'quest'); });
  }
  let armed = false, shut = false;
  function skip() { J.skip(save()); keep(); FieldView.tell('안내를 건너뛰었다 · 의뢰 창에서 다시 볼 수 있다', 2.6); }
  function replay() { J.begin(save(), data); base = -1; walked = 0; endT = 0; keep(); }
  const count = (q: Quest) => { const i = J.goalOf(save(), q); return { i, n: J.gotOf(save(), q, i), of: q.goals[i].n }; };
  // 지금 보여 줄 한 줄: 안내, 따라가는 의뢰, 받을 의뢰의 차례
  function lineOf(): { title: string; text: string; num?: string; bar: number; skip?: boolean } | null {
    const trial = FieldView.field?.practice;
    if (trial) {
      const bits = FieldView.practiceFindings[trial.kind] || 0;
      const progress = (bits&1) + ((bits>>1)&1);
      const result = trial.dead ? '격파' : trial.crack > 0 ? '흙으로 파쇄' : '반응 '+progress+'/2';
      const b = Isle.byKind[trial.kind], now = FieldView.field.time;
      const opening = !trial.dead && trial.openUntil > now;
      const info = opening ? '빈틈 '+Math.ceil(trial.openUntil-now)+'초' : result;
      return {title:(trial.loan?'대여':'모의전')+' · '+b.name,
        text:info+(IS_TOUCH?'':' · 종료 (N)'), num:b.level ? b.circle+'서클 · Lv.'+b.level : '우두머리', bar:Math.max(0,trial.hp/trial.max)};
    }
    const s = save(), step = J.stepOf(s, data), key = IS_TOUCH ? '' : ' · ' + Settings.key('quest'); if (endT > 0) return { title: '첫 안내', text: STORY.guide.end, bar: 1 };
    if (step) return { title: `첫 안내 ${data.steps.indexOf(step) + 1}/${data.steps.length}` + (IS_TOUCH ? '' : ` · ${Settings.key('skip')} 건너뛰기`), text: tip(step.id)[IS_TOUCH ? 'touch' : 'pc'].replace(/\{(\w+)\}/g, (_, k) => k === 'move' ? Settings.moves() : Settings.key(k)), bar: s.guide.got / step.n, skip: true };
    const q = questOf(s.track), ready = data.quests.filter(o => visibleQuest(o) && J.phase(s, o) === 'ready');
    if (q && visibleQuest(q) && J.phase(s, q) === 'on') { const c = count(q); return { title: tale(q.id).title + key, text: fill(tale(q.id).goals[c.i]), num: `${c.n}/${c.of}`, bar: c.n / c.of }; }
    if (ready.length) return { title: tale(ready[0].id).title + key, text: home() ? '보상을 받자' : '마을로 돌아가 보상 받기', bar: 1 };
    if (forestOpen() && !s.quests[J.FOREST_QUEST] && home()) {
      return { title: tale(J.FOREST_QUEST).title + key, text: '의뢰를 받고 호수 남쪽 숲길로', bar: 0 };
    }
    const left = data.quests.filter(o => visibleQuest(o) && J.phase(s, o) === 'open').length; return left ? { title: '부탁판' + key, text: home() ? `받을 수 있는 의뢰 ${left}개` : `마을에 의뢰 ${left}개`, bar: 0 } : null;
  }
  let shown = '';
  function paint() {
    const u = ui!, l = lineOf(), id = l ? [l.title, l.text, l.num, Math.round(l.bar * 100), l.skip ? 1 : 0].join('|') : ''; if (id === shown) return; shown = id; u.card.classList.toggle('on', !!l); if (!l) return;
    u.title.textContent = l.title; u.text.textContent = l.text; u.num.textContent = l.num || ''; u.bar.style.width = Math.min(100, l.bar * 100) + '%'; u.card.classList.toggle('guide', !!l.skip); u.line.setAttribute('aria-label', `${l.title}, ${l.text} ${l.num || ''}. ${FieldView.field?.practice?'도감':'의뢰 창'} 열기`);
  }
  const put = (e: HTMLElement, b: { x: number; y: number; w: number; h: number }) => { e.style.left = b.x + 'px'; e.style.top = b.y + 'px'; e.style.width = b.w + 'px'; e.style.height = b.h + 'px'; };
  function place(boss: boolean) {
    const u = ui!, L = HUD.L; if (!L) return; const talk = L.wide && IS_TOUCH && get('den-say').classList.contains('on'), id = [L.w, L.h, L.boss.x, L.boss.y, L.map.x, boss, talk].join(); if (id === seat) return; seat = id;
    const s = J.seats(L, IS_TOUCH), at = boss ? s.low : s.card; u.card.classList.toggle('off', !at || talk); if (at) put(u.card, at); u.menu.style.display = s.bag ? '' : 'none'; if (s.bag) put(u.menu, s.bag);
  }
  /* 안내가 가리키는 곳. 화면 밖이면 그쪽 가장자리에 붙는다 */
  const PLACES: Record<string, number[]> = { stall: [F.STALL.x, 3.4, F.STALL.z], camp: [F.SPOTS[0].x, 2.4, F.SPOTS[0].z] }, _p = new THREE.Vector3();
  function point() {
    const u = ui!, way = FieldView.map && FieldView.map.goal, step = J.stepOf(save(), data), to = way ? [way.next.x, 1.9, way.next.z] : step && step.at ? PLACES[step.at] : null, far = way ? way.far : to ? Math.hypot(player.pos.x - to[0], player.pos.z - to[2]) : 0, on = !!to && far > (way && way.near || 5); u.mark.classList.toggle('on', on); if (!on || !to) return;
    const W = innerWidth, H = innerHeight, L = HUD.L, map = FieldView.map && FieldView.map.box, under = map ? map.y + map.h + 62 : 150; _p.set(to[0], to[1], to[2]).applyMatrix4(camera.matrixWorldInverse); const back = _p.z > 0, side = _p.x < 0 ? -1 : 1; _p.applyMatrix4(camera.projectionMatrix);
    let lo = IS_TOUCH && L.wide ? L.boss.x + 40 : 48, hi = IS_TOUCH && L.wide ? L.boss.x + L.boss.w - 40 : W - 48; const top = IS_TOUCH ? (L.wide ? L.boss.y + 98 : L.map.y + L.map.h + 62) : under, low = H * (L.wide ? 0.46 : 0.52); if (IS_TOUCH) for (const d of [...L.slots, ...L.wild, L.land]) if (d.y - d.d / 2 < Math.max(top, low)) { if (d.x > W / 2) hi = Math.min(hi, d.x - d.d / 2 - 34); else lo = Math.max(lo, d.x + d.d / 2 + 34); } // 단추를 덮지 않는다
    let x = (_p.x + 1) / 2 * W, y = (1 - _p.y) / 2 * H; const out = back || x < lo || x > hi; if (out) { x = side < 0 ? lo : hi; y = (top + low) / 2; } u.mark.className = 'on' + (way ? ' way' : '') + (out ? side < 0 ? ' left' : ' right' : '');
    const name = way ? way.name : tip(step!.id).at || ''; if (u.name.textContent !== name) u.name.textContent = name; const m = Math.round(far) + 'm'; if (u.far.textContent !== m) u.far.textContent = m; u.mark.style.transform = `translate(${x.toFixed(1)}px,${Math.max(top, Math.min(low, y)).toFixed(1)}px) translate(-50%,-100%)`;
  }
  // 지명 표시(가운데 x, 아래 y)가 진행 표시와 겹치면 그 아래로 내린다. 조준점까지 내려올 만큼이면 숨긴다(-1)
  function signAt(x: number, y: number) { const g = HUD.L.map; if (IS_TOUCH && HUD.L.wide && x < g.x + g.w + 38 && y < g.y + g.h + 46) return -1; if (!ui || !ui.card.classList.contains('on') || ui.card.classList.contains('off')) return y; const c = ui.card, l = c.offsetLeft - 38, r = c.offsetLeft + c.offsetWidth + 38, low = c.offsetTop + c.offsetHeight + 46; return x < l || x > r || y > low ? y : low > innerHeight / 2 - 16 ? -1 : low; }
  // field-view의 frame이 부른다
  function frame(dt: number) {
    if (!ui) return; watch(); if (playing && endT > 0) endT -= dt; if (flashT > 0) { flashT -= dt; } ui.card.classList.toggle('flash', flashT > 0); const boss = get('field-boss').classList.contains('on'); place(boss); paint(); point();
  }

  /* ---------------- 창 ---------------- */
  type Tab = 'bag' | 'book' | 'quest' | 'map' | 'foes' | 'me' | 'set';
  const TABS: [Tab, string, string][] = [['bag', '가방', 'bag'], ['book', '마법책', 'book'], ['quest', '의뢰', 'scroll'], ['map', '지도', 'map'], ['foes', '도감', 'foe'], ['me', '캐릭터', 'me'], ['set', '설정', 'gear']], KEYS: Record<string, Tab> = { KeyB: 'bag', KeyG: 'book', KeyJ: 'quest', KeyM: 'map', KeyP: 'me', KeyN: 'foes' };
  // 어디서 열었나: play(놀던 중) · pause(멈춤 화면) · plain(그 밖. 닫으면 열기 전 그대로)
  function open(tab?: string) {
    if (state.open || !FieldView.on || shop.open || !physReady) return; state.from = playing ? 'play' : pauseOverlay.classList.contains('hidden') ? 'plain' : 'pause'; show(tab || state.tab);
  }
  function show(tab: string) {
    const w = makeWin(); state.open = true; state.tab = tab; state.note = ''; armed = shut = false; const alone = !FieldView.on;
    if (!alone) { playing = false; charging = false; charge = 0; touchJump = false; joyReset(); cleaveCancel(); document.body.classList.remove('playing'); pauseOverlay.classList.add('hidden'); if (document.pointerLockElement) document.exitPointerLock(); }
    w.classList.toggle('alone', alone); w.setAttribute('aria-label', alone ? '설정' : '메뉴'); w.classList.remove('hidden'); draw(true); get('jn-x').focus({ preventScroll: true });
  }
  // 본편의 설정 단추가 부른다. 들판에서는 메뉴의 설정 탭, 그 밖에서는 설정만 있는 창. 닫히면 then을 부른다
  function settings(then: () => void) { if (state.open) return false; after = then; if (FieldView.on) { open('set'); if (!state.open) after = null; return state.open; } state.from = 'plain'; const was = state.tab; show('set'); state.tab = was; get('jn-in').className = 'set'; return true; }
  const hide = () => { state.open = false; Settings.leave(); win!.classList.add('hidden'); };
  // rest: 멈춤 화면으로 (Esc로 닫으면 브라우저가 마우스를 곧바로 다시 붙잡지 못한다)
  function close(rest?: boolean) {
    if (!state.open) return; hide(); const then = after; after = null; if (state.from === 'plain') { if (then) then(); return; } if (then) then(); if (rest || state.from === 'pause') { pauseOverlay.classList.remove('hidden'); return; }
    if (!loadout[craftSel]) craftSel = Math.max(0, loadout.findIndex(Boolean)); beginPlay(); pickCraft(craftSel);
  }
  // 메뉴를 접고 지도 창을 연다. 지도를 닫으면 곧바로 들판이다
  function toMap() { hide(); after = null; state.lending = true; FieldView.map.toggle(true); state.lending = false; if (FieldView.map.open) return; show(state.tab === 'map' ? 'bag' : state.tab); state.note = '지금은 지도를 볼 수 없다'; draw(); }
  const px = (k: string, z = 1) => `<i class="px px-${k}" style="width:${rows[k][0].length * z}px;height:${rows[k].length * z}px"></i>`;
  const mats = (m: Record<string, number>) => CR.MATS.filter((k: string) => m[k]).map((k: string) => `<span class="jn-gift" aria-label="${CR.CATS[k].name} ${m[k]}개">${px(k, 2)}<b>${m[k]}</b></span>`).join('');
  // 어디서 얻는지는 규칙(CR.drop)에 물어본다. 떨어뜨리는 것이 바뀌면 글도 따라 바뀐다
  function whence(cat: string) {
    const all = Object.keys(kinds).map(k => [k, CR.drop(k, null) as Record<string, number>] as const), one = all.filter(([k, d]) => d[cat] && k !== 'giant').map(([k, d]) => `${kinds[k].name} ${d[cat]}개`), lord = all.filter(([k, d]) => d[cat] && k === 'giant').map(([k, d]) => `${kinds[k].name} ${d[cat]}개`);
    const crush = CR.drop('fox', cat)[cat] && !CR.drop('fox', null)[cat] ? [cat === 'stone' ? '돌로 깔아뭉갠 적' : '나무로 깔아뭉갠 적'] : []; const burn = cat === 'char' ? ['불에 타는 채로 쓰러진 적 1개'] : []; return [...one, ...crush, ...burn, ...lord].map(t => `<span>${esc(t)}</span>`).join('');
  }
  /* 가방과 마법책: 왼쪽(폰 세로는 위)은 물건, 오른쪽은 고른 것 하나를 적은 쪽지 */
  function wornItems() {
    const g = Growth.state();
    const gear: typeof import('./equipment.json') = Growth.eq.data;
    const entries = Object.entries(gear.slots);
    const slots = entries.map(([slot, name]) => {
      const item = gear.items.find(i => i.id === g.equipped[slot]);
      const icon = item ? Icons.item(item, 32) : Icons.icon(slot, 32);
      return `<span class="${item ? 'worn' : ''}" title="${item?.name || name}">${icon}${name}</span>`;
    });
    const count = Object.keys(g.equipped).length;
    return `<button type="button" class="jn-rack" data-do="growth" data-val="gear">
      <span class="jn-pack"><b>착용 장비 ${count} / ${entries.length}</b><span>장비창 열기 ${Icons.icon('arrow',16)}</span></span>
      <span class="jn-pieces">${slots.join('')}</span>
    </button>`;
  }
  function drawBag() {
    /* 새 재료(B3)는 달여 보기 전에는 연금술 공방처럼 귀띔만 보인다. 처음 넷은 전처럼 그대로 적는다 */
    const does = (s: { known?: string[] }, k: string, slot: 'path' | 'end') => !CR.CATS[k].since || CR.knows(s, k, slot) ? CR.CATS[k][slot] : '? ' + (CR.CATS[k][slot + 'Hint'] || '달여 봐야 안다');
    const s = shopSave(); if (!CR.MATS.includes(state.mat)) state.mat = CR.MATS[0]; const k = state.mat;
    const pieces = CR.MATS.map((id: string) => {
      const n = s.mats[id], name = CR.CATS[id].name;
      return `<button type="button" class="jn-mat${n ? '' : ' empty'}" data-do="look" data-val="${id}"
        aria-pressed="${k === id}" aria-label="${name} ${n}개">${px(id, 3)}<small>${name}</small><b>${n}</b></button>`;
    });
    return `<div class="jn-sack jn-roll">
      <div class="jn-pack"><h3>공방 재료</h3><span>${Icons.icon('gold',19)}${Growth.state().gold.toLocaleString('ko-KR')} 골드</span></div>
      <div class="jn-mats">${pieces.join('')}</div>${wornItems()}</div>`
      + `<aside class="jn-slip"><div class="jn-who"><span class="jn-face">${px(k, 3)}</span><div><h4>${CR.CATS[k].name}</h4><p>보유 ${s.mats[k]}개</p></div></div><dl><dt>길에 넣으면</dt><dd>${esc(does(s, k, 'path'))}</dd><dt>끝에 넣으면</dt><dd>${esc(does(s, k, 'end'))}</dd><dt>얻는 곳</dt><dd>${whence(k)}</dd></dl><p class="jn-hint more">촉매 한 자리에 ${CR.costOf(k)}개씩 쓴다. 벼리기는 아무 재료나 ${CR.FORGE_COST}개.</p></aside>`;
  }
  function drawBook() {
    const s = shopSave(); if (!CR.find(s, state.sel)) state.sel = (CR.find(s, s.slots[craftSel]) || s.spells[0] || { id: 0 }).id;
    const on = (v: number) => ` aria-pressed="${state.sel === v}"`, medal = (id: number, n: number) => `<i class="jn-medal" data-medal="${id || 0}" data-px="${n}" data-on="${id && state.sel === id ? 1 : 0}"></i>`;
    const active = s.slots.map((id: number, i: number) => loadout[i]?.skill ? 0 : id);
    return '<div class="jn-sack jn-roll"><h3>들고 나갈 마법</h3><div class="jn-belt">' + s.slots.map((id: number, i: number) => {
      if (loadout[i]?.skill) return `<button type="button" data-do="growth" data-val="book" aria-label="${i + 1}번 칸 ${esc(loadout[i].skill.name)}"><i class="jn-medal" data-medal="0" data-px="48" data-growth="${i}"></i><small>${i + 1}</small></button>`;
      const q = CR.find(s, id); return `<button type="button" data-do="sel" data-val="${q ? id : 0}"${q ? on(id) : ' disabled'} aria-label="${i + 1}번 칸 ${q ? esc(CR.nameOf(q)) : '빈 칸'}">${medal(q ? id : 0, 48)}<small>${i + 1}</small></button>`; }).join('')
      + `</div><button type="button" class="jn-btn" data-do="growth" data-val="book">마탑 마법 고르기</button><h3>만든 마법 <small>${s.spells.length}/${CR.KEEP}</small></h3>` + (s.spells.length ? '<div class="jn-spells">' + s.spells.map((q: any) => { const slot = active.indexOf(q.id); return `<button type="button" class="jn-spell" data-do="sel" data-val="${q.id}"${on(q.id)} aria-label="${esc(CR.nameOf(q))}${slot >= 0 ? `, ${slot + 1}번 칸` : ''}">${medal(q.id, 48)}${slot >= 0 ? `<small>${slot + 1}</small>` : ''}</button>`; }).join('') + `<span class="jn-spell jn-hole" aria-hidden="true">${medal(0, 48)}</span>`.repeat(CR.KEEP - s.spells.length) + '</div>' : '<p class="jn-bare">아직 만든 마법이 없다. 마을 공방에서 만들어 보자.</p>')
      + '</div>' + (state.sel ? slip(s) : '');
  }
  const near1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
  function slip(s: any) {
    const k = state.sel, q = CR.find(s, k), slot = s.slots.findIndex((id: number, i: number) => id === k && !loadout[i]?.skill), p = CR.compile(q), need = mats(CR.makeNeed(q)), num = (t: string, v: string) => `<span><small>${t}</small><b>${v}</b></span>`;
    const locked = Growth.lockCircle(p);
    return `<aside class="jn-slip"><div class="jn-who"><span class="jn-face"><i class="jn-medal" data-medal="${k}" data-px="56"></i></span><div><h4>${esc(CR.nameOf(q))}</h4><p>${esc(CR.partsOf(q))}</p></div></div>
      <div class="jn-nums">${num('위력', (p.count > 1 ? p.count + '×' : '') + Math.round(p.damage) + (q.form === 'whirl' ? '/초' : ''))}${num('마력', String(p.mana))}${num(q.form === 'blade' ? '폭' : '반경', near1(CR.radiusAt(p.radius, 1)) + 'm')}${num('한 발에', near1(CR.interval(p, 1)) + '초')}</div><p class="jn-tell">${esc(CR.describe(q))}</p>${need ? `<p class="jn-made"><small>들어간 재료</small>${need}</p>` : ''}`
      + (locked ? `<p class="jn-hint">${locked}서클부터 사용할 수 있다.</p>${slot >= 0 && home() ? '<button type="button" class="jn-btn" data-do="unequip">칸에서 빼기</button>' : ''}`
        : home() ? `<p class="jn-hint">${slot < 0 ? '끼울 칸을 고른다' : `${slot + 1}번 칸에 끼워 두었다`}</p><div class="jn-put">${[0, 1, 2, 3].map(i => `<button type="button" class="jn-btn${slot === i ? ' on' : ''}" data-do="equip" data-val="${i}" aria-pressed="${slot === i}" aria-label="${i + 1}번 칸에 끼우기">${i + 1}</button>`).join('')}<button type="button" class="jn-btn" data-do="unequip"${slot < 0 ? ' disabled' : ''}>빼기</button></div>` : `<p class="jn-hint">${slot < 0 ? '' : `${slot + 1}번 칸에 있다. `}칸은 마을에서 바꿀 수 있다.</p>`) + '</aside>';
  }
  /* 도감: 쓰러뜨릴수록 채워진다. 우두머리는 쓰러뜨리지 않고 이긴다. 만나지 못한 적은 그림자만 보인다 */
  type Beast = { live: string; tale: string; how: string[] };
  let trialPage = false, region = 'valley';
  const regions = [...new Set(Isle.list.map(b => b.region))];
  function study(kind: string) {
    if (!Object.prototype.hasOwnProperty.call(Isle.byKind,kind) || FieldView.field?.practice) return;
    if (Isle.byKind[kind].region === 'forest' && !forestOpen()) return;
    const s = save(), had = !!s.research?.[kind];
    J.meet(s,kind); (s.research ||= {})[kind]=true;
    const news = !had && Isle.byKind[kind].region === 'forest' ? J.tell(s, data, 'observe', kind) : [];
    keep(); for (const e of news) hear(e);
  }
  function discover(kind: string, bit: number) {
    if (!Isle.byKind[kind] || FieldView.field?.practice) return;
    const s = save(), bits = s.findings?.[kind] || 0;
    // 예전에 발견한 융합이라도 의뢰를 받은 뒤에 다시 성공했으면 인정한다.
    if (kind === NEWT && bit === 1 && valleyReady()) tell('root', kind);
    if (bits & bit) return;
    J.meet(s,kind);
    (s.findings ||= {})[kind] = bits | bit;
    keep();
  }
  function routes(skill: string, bits: number, trial: boolean, clues: boolean) {
    return '<div class="isle-routes">'+Isle.counters[skill].map(({bit,spell:q,effect})=>{
      const found = !!(bits & bit), [title, hint] = Isle.effects[effect];
      const type = bit===1 ? '융합' : '공방';
      const prop = CR.PROPS[q.prop];
      const mix = prop.els.map((el:string)=>CR.ELEMENTS[el].name).join(' → ');
      const key = bit===1 ? prop.name+' ('+mix+')' : CR.FORMS[q.form].name+' · '+(q.path?'먼저 ':'나중에 ')+CR.CATS[q.path||q.end!].name;
      const tip = trial || found ? hint : clues ? '맞힌 뒤 반응을 확인하자.' : '가까이서 관찰하면 단서가 보인다.';
      return '<div class="'+(found?'noted':'')+'"><b>'+(trial?bit+' ':'')+type+'</b> '+
        esc(trial||found||clues ? key : '미확인')+'<p>'+(found?'✓ ':'')+(trial||found?'<strong>'+esc(title)+'</strong> · ':'')+esc(tip)+'</p></div>';
    }).join('')+'</div>';
  }
  function profile(b: Species) {
    if (!b.level) return '';
    const hit = b.damage + (b.hits > 1 ? '×'+b.hits : '');
    return '<div class="isle-stats"><b>추천 '+b.circle+'서클</b><b>위험 Lv.'+b.level+'</b>'+
      '<span>체력 '+b.hp+'</span><span>피해 '+hit+'</span><span>예고 '+b.windup+'초</span><span>휴식 '+b.rest+'초</span></div>';
  }
  function loanHint(b: Species) {
    if (!Isle.canLink(b)) return '<p class="isle-tip">3 물 탄 · 4 흙 탄</p>';
    const q = Isle.combined(b);
    const plan = CR.compile(CR.recipe(q.prop,q.form,q.path,q.end));
    return '<p class="isle-tip"><b>3 연계</b> '+esc(CR.PROPS[q.prop].name+' '+CR.FORMS[q.form].name)+
      ' · 마력 '+plan.mana+' · <b>4</b> 흙 탄</p>';
  }
  function packHint() {
    const k = Isle.link;
    return '<p>실전에서 빈틈을 열면 '+k.radius+'m 안의 같은 무리에도 청록색 ‘틈’이 생긴다. '+
      '틈이 생긴 동료는 '+k.duration+'초간 피해를 '+k.flank+'배 받고, 내 주문 충전은 '+k.charge+'배 빨라진다. 완벽 회피와 겹치면 더 빠른 쪽만 적용된다.</p>';
  }
  function drawFoes() {
    const s = save(), trial = FieldView.field.practice;
    const index = regions.indexOf(region), sample = Isle.list.filter(b => b.region===region);
    const all = STORY.foes as Record<string, Beast>;
    const link = (action:string,label:string,val='') => '<button type="button" class="jn-btn" data-do="'+action+'" data-val="'+val+'">'+esc(label)+'</button>';
    const head = !Isle.practiceMode ? '' : '<div class="isle-tabs">' + link('shelf',trialPage?'도감으로':'모의전 25종',trialPage?'field':'trial')
      + (trial ? link('stop-trial','모의전 종료') : '') + '</div>';
    if (trialPage && Isle.practiceMode) {
      const page = '<div class="isle-tabs">'+link('region','이전','-1')+'<b>'+esc(all[sample[0].key].live)+' '+(index+1)+'/'+regions.length+'</b>'+link('region','다음','1')+'</div>';
      return '<div class="jn-roll">'+head+page+'<p class="isle-note">서클은 추천 단계, Lv.는 적의 위험도다. 대여 1·2번을 이어 맞히거나 3번 연계로 빈틈을 열자. 보상과 실전 기록은 남지 않는다.</p>'+
        '<details class="isle-help"><summary>주문 조합과 지형 활용법</summary>'+
        '<p>융합은 원소를 순서대로 넣자. 형태는 자유다. 공방 공략은 형태와 촉매 자리가 맞으면 어느 성질도 된다.</p>'+
        '<p>같은 적에게 '+Isle.link.interval+'초 안에 두 조건을 모두 맞히면 '+Isle.link.duration+'초간 피해 배율이 '+Isle.link.power+'배가 된다. 마력은 시전당 최대 '+Isle.link.mana+' 회복하며 같은 적에게는 '+Isle.link.cooldown+'초 뒤 다시 발동한다. 뒤영벌과 늪왕은 제외한다.</p>'+
        packHint()+
        '<p>일반적인 밀림 뒤에는 공격 준비를 이어 간다. 빙결이나 자세 붕괴로 끊어 보자. 피해는 한 타 기준이며 연타는 ×로 표시한다.</p>'+
        '<p>물 성분은 잔불, 바람은 구름, 흙은 진흙 자국을 걷어 낸다. 비나 물에 젖은 일반 생물에게 번개 성분을 맞히면 1.8초 동안 발이 느려진다.</p></details><div class="jn-list">'+sample.map(b=>{
        const t = all[b.key], result = FieldView.practiceResults[b.key];
        return '<article class="jn-foe"><div class="jn-who"><span class="jn-pic" data-beast="'+b.key+'" data-met="1"></span><div><h4>'+b.id+' '+esc(b.name)+'</h4><p>'+esc(result ? '이번 연습 · '+result : t.tale)+'</p></div></div>'+profile(b)+'<p class="jn-tell">'+esc(t.how[0])+'</p>'+
          routes(b.skill,FieldView.practiceFindings[b.key]||0,true,true)+loanHint(b)+
          (home()?'<div class="isle-actions">'+link('loan','대여 모의전',b.key)+link('trial','내 마법으로',b.key)+'</div>':'<small>마을에서 시작할 수 있다</small>')+'</article>';
      }).join('')+'</div></div>';
    }
    const found = Isle.list.filter(b => (b.region==='valley' || forestOpen() && b.region==='forest') && J.known(s,b.key).met);
    if (forestOpen()) found.sort((a, b) => Number(b.region === 'forest') - Number(a.region === 'forest'));
    const newOnes = found.map(b=>{
      const t = all[b.key], o = J.known(s,b.key,b.id==='101' || b.id==='108'), studied = s.research?.[b.key];
      return '<article class="jn-foe" data-id="'+b.key+'"><div class="jn-who"><span class="jn-pic" data-beast="'+b.key+'" data-met="1"></span><div><h4>'+b.id+' '+esc(b.name)+'</h4><p>격파 '+o.n+' · '+(studied?'관찰 완료':'관찰 전')+'</p></div></div>'+profile(b)+'<p>'+esc(t.tale)+'</p>'+
        (o.drop?(b.id==='108'?'<p>마을 의뢰를 마치면 목재 3개와 거인이끼 1개를 한 번 받는다.</p>':b.loot==='0'?'<p>별도 보상 없음</p>':'<div class="jn-pay">'+mats(CR.drop(Isle.lootKind[b.loot],null))+'</div>'):'')+
        (studied||o.how?'<p class="jn-tell">'+esc(t.how[0])+'</p>':'<p>살아 있을 때 가까이서 관찰하자.</p>')+
        (b.id==='108' ? (o.how ? '<ul>'+t.how.slice(1).map(h=>'<li>'+esc(h)+'</li>').join('')+'</ul>' : '') : routes(b.skill,s.findings?.[b.key]||0,false,!!(studied||o.how)))+(b.key === NEWT ? millNote() : '')+'</article>';
    }).join('');
    const note = FieldView.field.expanded ? '골짜기 '+found.filter(b=>b.region==='valley').length+'/7 · 비가 올 때 못가도 살펴보자. 돌 축대 앞 무리를 정리하면 늪왕에 도전할 수 있다.' : '연구일지를 마치고 마을에 돌아오면 골짜기에 새로운 생물이 나타난다.';
    return '<div class="jn-roll">'+head+'<p class="isle-note">'+note+(Isle.forestMode ? forestOpen() ? ' · 금빛 숲 '+found.filter(b=>b.region==='forest' && b.id!=='108').length+'/5 · 고목 '+(J.known(s,'isle-108',true).met?'기록':'미확인') : ' · 연구일지를 마치면 금빛 숲이 열린다.' : '')+'</p>'+
      (FieldView.field.expanded ? '<details class="isle-help"><summary>무리 공략</summary>'+
        '<p>한 적에게 융합과 공방 조건을 함께 맞히거나 '+Isle.link.interval+'초 안에 이어 맞혀 빈틈을 열자.</p>'+packHint()+'</details>' : '')+
      '<div class="jn-list">'+MillView.card()+newOnes+Object.keys(kinds).filter(k => !Isle.byKind[k] && all[k]).map(k => {
      const t = (STORY.foes as Record<string, Beast>)[k], o = J.known(s, k, k === 'giant'), lock = (text: string) => `<p class="jn-lock">${text}</p>`;
      return `<article class="jn-foe${o.met ? '' : ' none'}" data-id="${k}"><div class="jn-who"><span class="jn-pic" data-beast="${k}" data-met="${o.met ? 1 : 0}"></span><div><h4>${o.met ? esc(kinds[k].name) : '?'}</h4>${o.met ? `<p>${esc(t.live)}</p><p>${k === 'giant' ? '이긴' : '쓰러뜨린'} 수 <b>${o.n}</b></p>` : '<p>아직 만나지 못했다</p>'}</div></div>` + (!o.met ? '' : `<p class="jn-tell">${esc(t.tale)}</p>`
        + `<h5>${k === 'giant' ? '이기면 얻는 것' : '떨어뜨리는 것'}</h5>${o.drop ? `<div class="jn-pay">${mats(CR.drop(k, null))}</div>` : lock(k === 'giant' ? '한 번 이기면 알 수 있다' : '한 마리 쓰러뜨리면 알 수 있다')}<h5>상대하는 법</h5>${o.how ? `<ul>${t.how.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : lock(o.drop ? `${o.left}마리 더 쓰러뜨리면 알 수 있다` : k === 'giant' ? '한 번 이기면 알 수 있다' : '세 마리 쓰러뜨리면 알 수 있다')}`) + '</article>';
    }).join('') + '</div></div>';
  }
  /* 캐릭터: 서클, 옷 색과 지나온 기록 */
  function drawMe() {
    const s = save(), dyes = HeroRules.DYES as Record<string, { name: string; robe: number[]; cape: number[] }>, css = (c: number[]) => `rgb(${c.map(v => Math.round(255 * Math.min(1, Math.pow(v * 1.5, 1 / 2.2))))})`, sum = Object.values(s.foes).reduce((a, b) => a + b, 0), done = data.quests.filter(q => J.phase(s, q) === 'done').length, row = (t: string, v: string) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    return `<div class="jn-stand"><span class="jn-pic" data-hero="1"></span></div><div class="jn-roll jn-wear"><div class="jn-links"><button type="button" class="jn-btn" data-do="growth">${Growth.sandbox() ? '체험 · ' : ''}Lv.${Growth.level().level} · ${Growth.state().circle}서클 · 마탑</button><button type="button" class="jn-btn" data-do="growth" data-val="gear">장비 · ${Growth.state().gold.toLocaleString('ko-KR')} 골드</button></div><h3>옷 색</h3><div class="jn-dyes">${Object.keys(dyes).map(k => `<button type="button" class="jn-btn${HeroView.dyeName === k ? ' on' : ''}" data-do="wear" data-val="${k}" aria-pressed="${HeroView.dyeName === k}"><i style="background:linear-gradient(135deg,${css(dyes[k].robe)} 60%,${css(dyes[k].cape)} 60%)"></i>${dyes[k].name}</button>`).join('')}</div><h3>지나온 길</h3><dl class="jn-past">${row('쓰러뜨린 적', sum + '마리')}${row('마친 의뢰', `${done}/${data.quests.length}`)}${row('만든 마법', `${shopSave().spells.length}/${CR.KEEP}`)}${row('만난 적', `${Object.keys(kinds).filter(k => k in s.foes).length}/${Object.keys(kinds).length}`)}</dl></div>`;
  }
  /* 의뢰 진행에 따라 그림이 하나씩 채워진다. */
  const ORDER = { ready: 0, on: 1, open: 2, done: 3 }, FACE: Record<string, string> = { observe: 'scroll', kill: 'fox', take: 'logs', fell: 'pillar', make: 'spell' }; let stamped = '';
  /* 의뢰가 가리키는 곳: 살아 있는 사냥감의 무리, 기둥이 선 곳, 마을 공방 가운데 가까운 것 */
  function wayTo(q: Quest) {
    const P = player.pos, near = <T extends { x: number; z: number }>(l: T[]) => l.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], stall = { id: 'stall', name: '마을 공방', x: F.STALL.x, z: F.STALL.z }; if (J.phase(save(), q) === 'ready') return stall;
    if (q.id === TRACKS) {
      if (!valleyReady()) return null;
      // 실험일지를 푼 직후에는 아직 창이 열려 있어 첫 교체가 다음 프레임에 일어난다.
      const field = FieldView.field;
      const pack = field.packs.find((p: any) => p.foes.some((f: any) => f.kind === NEWT && !f.dead)
        || (!field.expanded && home() && Isle.valley(p.x, p.z, p.kinds, false).includes(NEWT)));
      return pack ? { id: '', name: '도롱뇽 물길', x: pack.x, z: pack.z } : null;
    }
    if (q.id === J.FOREST_QUEST) {
      if (!forestOpen()) return null;
      const g = q.goals[J.goalOf(save(), q)];
      // 연구일지 풀이 직후 창이 열린 동안에는 아직 다음 프레임의 무리 배치가 일어나지 않았다.
      const field = FieldView.field, pending = !F.world.forestOpen || !field.time || home();
      field.forestOpen();
      if (g.of === F.FOREST_BOSS.key) {
        const { x, z } = F.FOREST_BOSS;
        return { id: q.id, name: '고목 빈터', x, z, near: 9 };
      }
      const packs = (field.packs as any[]).filter(p => p.kinds.includes(g.of));
      const pack = near(packs.filter(p => p.foes.some((f:any) => f.kind === g.of && !f.dead)))
        || (pending && near(packs.filter(p => !p.foes.length)));
      return pack ? { id: q.id, name: (names[g.of!] || '숲의 생물') + ' 서식지', x: pack.x, z: pack.z } : null;
    }
    const g = q.goals[J.goalOf(save(), q)]; if (g.type === 'make') return stall; if (g.type === 'fell') return near((FieldView.columns() as { kind: string; x: number; z: number }[]).map(c => ({ id: '', name: c.kind === 'slab' ? '선돌' : '돌기둥', x: c.x, z: c.z }))) || null;
    const wants = (k: string) => g.type === 'kill' ? k === g.of : g.type === 'take' ? !!CR.drop(k, null)[g.of as string] && k !== 'giant' : k !== 'giant';
    const packs = (FieldView.field.packs as any[]).filter(p => p.foes.some((f: any) => !f.dead && wants(f.kind))).map(p => ({ id: '', name: (names[g.type === 'kill' ? g.of as string : p.kinds.find(wants)] || '사냥감') + ' 무리', x: p.x, z: p.z })); return near(packs) || null;
  }
  // 재료는 새 의뢰나 저장 키를 만들지 않고 사용 중인 지도 깃발 하나로 추적한다.
  function materialTargets(key: string, count: number) {
    const targets: { x: number; z: number; name: string; hint: string }[] = [];
    if (!home() || !CR.MATS.includes(key) || !(count > 0)) return targets;
    const P = player.pos, field = FieldView.field;
    const packs = field.packs.filter((p: any) => (F.world.open || F.zoneOf(p.z).id !== 'valley') && (F.regionAt(p.x,p.z).id !== 'forest' || forestOpen()))
      .sort((a: any, b: any) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    if (key === 'stone') {
      for (const c of FieldView.columns()) {
        targets.push({ x: c.x, z: c.z, name: '돌기둥 · 석재', hint: '기둥을 넘어뜨려 적을 깔자' });
      }
      return targets.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    }
    for (const pack of packs) for (const f of pack.foes) {
      if (f.dead || f.trial || (f.kind === 'giant' && key !== 'moss')) continue;
      const species = Isle.byKind[f.kind];
      const loot = species ? Isle.lootKind[species.loot] : f.kind;
      const drop = CR.drop(loot, key === 'char' ? 'burn' : null)[key];
      if (!drop) continue;
      const name = kinds[f.kind].name, hits = Math.ceil(count / drop);
      const hint = key === 'char' ? '불이 붙은 채로 잡자' : name + ' ' + hits + '마리 직접 잡기';
      targets.push({ x: pack.x, z: pack.z, name: name + ' · ' + CR.CATS[key].name, hint });
      break;
    }
    return targets;
  }
  function traceMaterial(key: string, count: number) {
    for (const { x, z, name, hint } of materialTargets(key, count)) {
      if (!FieldView.map.go({ id: '', name, x, z })) continue;
      closeShop();
      FieldView.tell(CR.CATS[key].name + ' ' + count + '개 부족 · ' + hint, 4);
      return true;
    }
    return false;
  }

  function drawQuests() {
    const s = save(), at = home(), list = data.quests.filter(visibleQuest).sort((a, b) => ORDER[J.phase(s, a)] - ORDER[J.phase(s, b)]
      || Number(b.id === J.FOREST_QUEST) - Number(a.id === J.FOREST_QUEST)
      || Number(b.id === TRACKS) - Number(a.id === TRACKS));
    const valleySky = at && valleyReady() ? FieldView.farForecast()?.list[0] : null;
    const daily = valleySky ? '<p class="jn-hint">' + (valleySky === 'rain' ? '오늘은 비 · 남쪽 못에서 빗등해파리를 찾아보자.' : '오늘은 돌 축대에서 갑충의 옆구리를 노려 보자.') + '</p>' : '';
    const sky = FieldView.forecast(), log = Evidence.card({ home: at, open: F.world.open, px }), first = Evidence.going(); /* 증거를 하나라도 적은 뒤 맞춰 볼 때까지는 맨 앞, 그 밖에는 의뢰 뒤다: 처음 온 사람에게는 첫 의뢰가 먼저 보이고, 맨 위의 띠(lead)가 카드로 데려간다 */ return '<div class="jn-roll"><div class="jn-list">' + Evidence.lead(px) + (Isle.forestMode && !forestOpen() ? '<p class="jn-hint">금빛 숲 · 연구일지의 단서 셋을 마을에서 맞추면 숲길이 열린다.</p>' : '') + (sky.length ? WeatherView.board(sky, e => !!CR.PROPS[e], px, FieldView.farForecast()) : '') + daily + (first ? log : '') + list.map(q => {
      const p = J.phase(s, q), t = tale(q.id), goals = p === 'done' ? '' : q.goals.map((g, i) => { const n = J.gotOf(s, q, i), full = n >= g.n; return `<div class="jn-goal${full ? ' full' : ''}"><span>${esc(fill(t.goals[i]))}</span><b>${p === 'open' ? g.n : n + '/' + g.n}</b>` + (g.n <= 8 ? `<div aria-hidden="true">${Array.from({ length: g.n }, (_, j) => `<span${j < n ? '' : ' class="no"'}>${px('t_' + g.type, 3)}</span>`).join('')}</div>` : '') + '</div>'; }).join('');
      const way = p === 'on' || p === 'ready' && !at ? `<button type="button" class="jn-btn go" data-do="way" data-val="${q.id}">길 찾기</button>` : '', btn = p === 'done' ? '' : p === 'on' ? (s.track === q.id ? '' : `<button type="button" class="jn-btn" data-do="follow" data-val="${q.id}">화면에 띄우기</button>`)
        : p === 'ready' && !at ? '' : `<button type="button" class="jn-btn go" data-do="${p === 'open' ? 'accept' : 'claim'}" data-val="${q.id}"${at ? '' : ' disabled'}>${at ? (p === 'open' ? '받기' : '보상 받기') : '마을에서 받기'}</button>`;
      const forest = q.id === J.FOREST_QUEST;
      const extra = q.id === TRACKS ? millNote() : forest && p === 'done' ? '<p class="jn-hint">두 나무에 같은 계절이 돌아왔다. 빈터에서 고목에 다시 도전할 수 있다.</p>' : '';
      const hint = forest && p === 'on' ? [
        '꽃가루뒤영벌을 공격하지 말고 가까이서 관찰하자.',
        '씨앗이 세 갈래로 날아오면 옆으로 피하자.',
        '앞다리로 두 번 베고 난 직후를 노리자.',
        '고목에서 5~13m 떨어져 도전하자. 뿌리 두 쌍을 무너뜨리면 단면이 드러난다.'
      ][J.goalOf(s, q)] : forest && p === 'ready' ? '마을로 돌아가 보상을 받자.' : fill(t.where);
      const gift = q.id === TRACKS ? '식물 벽 메모' : mats(q.reward);
      return `<article class="jn-quest ${p}${p === 'on' && s.track === q.id ? ' track' : ''}" data-id="${q.id}"><div class="jn-who"><span class="jn-face">${px(forest ? 'ancient' : FACE[q.goals[0].type] || 'scroll', 3)}</span><div><h4>${esc(t.title)}</h4>${p === 'done' ? '' : `<p>${esc(fill(t.text))}</p>`}</div></div>`
        + (p === 'done' ? `<strong class="jn-stamp${stamped === q.id ? ' hit' : ''}">완료</strong>` : `${goals}<p class="jn-hint">${esc(hint)}</p><footer><div class="jn-pay"><small>보상</small>${gift}</div><div class="jn-do">${btn}${way}</div></footer>`) + extra + '</article>';
    }).join('') + `${first ? '' : log}</div><div class="jn-again">${J.stepOf(s, data) ? '<button type="button" class="jn-btn" data-do="skip">첫 안내 건너뛰기</button>' : '<button type="button" class="jn-btn" data-do="replay">첫 안내 다시 보기</button>'}</div></div>`;
  }
  // 어느 탭에서나 아래에 있다. 폰에는 멈춤 화면이 따로 없어 메뉴가 그 일을 한다: 열면 멈추고, 닫으면 이어진다. 싸우는 중에 막는 것은 지도의 '바로 돌아가기'와 같은 규칙이다
  function leaveRow() { const no = FieldView.fighting(); return (state.tab === 'quest' ? Evidence.lead() : '') + (home() ? '<button type="button" class="jn-btn" data-do="shop">공방 열기</button>' : '') + `<button type="button" class="jn-btn" data-do="home"${no ? ' disabled' : ''}>${no ? '싸우는 중에는 못 돌아간다' : '마을로 돌아가기'}</button><button type="button" class="jn-btn" data-do="quit">처음 화면으로</button>`; }
  function draw(top?: boolean) {
    const body = get('jn-body'), roll = () => body.querySelector('.jn-roll') as HTMLElement | null, at = roll() ? roll()!.scrollTop : 0, n = home() ? data.quests.filter(q => visibleQuest(q) && J.phase(save(), q) === 'ready').length : 0; get('jn-in').className = state.tab; Settings.leave();
    get('jn-tabs').innerHTML = win!.classList.contains('alone') ? '' : TABS.map(([k, t, i]) => `<button type="button" role="tab" data-do="tab" data-val="${k}" aria-selected="${state.tab === k}">${px(i, 2)}<span>${t}</span>${k === 'quest' && n ? `<em aria-label="받을 보상 ${n}개">${n}</em>` : ''}</button>`).join('');
    get('jn-foot').innerHTML = IS_TOUCH && !win!.classList.contains('alone') ? leaveRow() : '';
    if (state.tab === 'set') { body.innerHTML = '<div id="jn-set"></div>'; get('jn-note').textContent = ''; Settings.mount(get('jn-set')); return; }
    body.innerHTML = ({ bag: drawBag, book: drawBook, quest: drawQuests, foes: drawFoes, me: drawMe } as Record<string, () => string>)[state.tab](); body.querySelectorAll<HTMLElement>('[data-medal]').forEach(e => { const q = e.dataset.growth !== undefined ? loadout[+e.dataset.growth].recipe : CR.find(shopSave(), +e.dataset.medal!); e.appendChild(HUD.medal(q, +e.dataset.px!, e.dataset.on === '1')); });
    body.querySelectorAll<HTMLElement>('[data-beast]').forEach(e => e.appendChild(FieldView.beastArt(e.dataset.beast, e.dataset.met === '1'))); body.querySelectorAll<HTMLElement>('[data-hero]').forEach(e => e.appendChild(FieldView.heroArt()));
    if (roll()) roll()!.scrollTop = top ? 0 : at; get('jn-note').textContent = state.note || (book.locked ? '지난 진행을 읽지 못했고, 저장할 자리도 없다. 지금 진행은 새로고침하면 사라지니 설정의 ‘저장’에서 코드를 복사해 두자.' : book.broken ? '지난 진행을 읽지 못해 새로 시작했다. 읽지 못한 저장은 지우지 않고 따로 남겨 두었다.' : book.ok ? '' : '이 브라우저에는 저장할 수 없다. 설정의 ‘저장’에서 코드를 복사해 두자.');
  }
  function act(what: string, val: string) {
    const s = save(), q = questOf(val), shopS = shopSave(); state.note = ''; let top = false; if (what !== 'claim') SFX.select();
    if (q && !visibleQuest(q)) return;
    if (what === 'plant-plan') {
      if (home() && plantHint()) { hide(); after = null; openShop('field', true); Workshop.act('plant-plan', '', null); }
      return;
    }
    if (what === 'growth') { if (!FieldView.busy()) { hide(); after = null; Growth.open(val); } return; }
    if (what === 'close') { close(); return; } if (what === 'tab') { if (val === 'map') { toMap(); return; } top = state.tab !== val; state.tab = val; }
    else if (what === 'shelf' && Isle.practiceMode) { trialPage=val==='trial'; top=true; }
    else if (what === 'region') { region=regions[(regions.indexOf(region)+regions.length+Number(val))%regions.length]; top=true; }
    else if ((what === 'trial' || what === 'loan') && home() && FieldView.practice(val,what === 'loan')) { state.from='play'; close(); return; }
    else if (what === 'stop-trial' && FieldView.field.practice && FieldView.field.phase==='play') { FieldView.goHome(); state.from='play'; close(); return; }
    else if (what === 'home') { if (FieldView.fighting()) return; FieldView.goHome(); state.from = 'play'; close(); return; } else if (what === 'quit') { get('quit-btn').click(); return; } else if (what === 'shop') { if (home()) { hide(); after = null; openShop('field', true); } return; }
    else if (what === 'sel') state.sel = +val; else if (what === 'look') state.mat = val; else if (what === 'wear') FieldView.wear(val);
    else if (what === 'way' && q) { const to = wayTo(q); J.follow(s, val); keep(); if (to && FieldView.map.go(to)) { state.from = 'play'; close(); FieldView.tell(`${to.name}까지 길을 표시했다`, 2.4); return; } state.note = to ? '여기에서는 갈 길이 없다' : '지금 들판에 남은 사냥감이 없다. 마을에 들렀다 나오면 다시 나타난다.'; }
    else if (what === 'mill-go') { if (FieldView.map.go(MillView.goal)) { state.from = 'play'; close(); FieldView.tell('방앗간 옆 물레까지 길을 표시했다', 2.4); return; } state.note = '여기에서는 갈 길이 없다'; }
    else if (what === 'log-go') { draw(); Evidence.show(); return; } else if (what === 'log-pick') Evidence.pick(val); else if (what === 'log-check') {
      if (Evidence.check(home())) {
        if (forestRecover()) keep();
        if (forestOpen() && !s.quests[J.FOREST_QUEST]) {
          top = true;
          state.note = '금빛 숲길이 열렸다. 숲 의뢰를 받아 보자.';
        }
      }
    }
    else if (what === 'log-way') { const to = Evidence.wayTo(val); if (to && FieldView.map.go(to)) { state.from = 'play'; close(); FieldView.tell(`${to.name}까지 길을 표시했다`, 2.4); return; } state.note = to ? '여기에서는 갈 길이 없다' : '지금은 갈 곳이 없다'; }
    else if (what === 'equip' && home() && !Growth.lockCircle(CR.find(shopS,state.sel))) { CR.equip(shopS, +val, state.sel); Growth.clearSlot(+val); saveShop(); } else if (what === 'unequip' && home()) { if (CR.unequip(shopS, state.sel)) saveShop(); }
    else if (what === 'accept' && q && home() && J.accept(s, q)) {
      keep(); FieldView.accepted(q); state.note = `‘${tale(q.id).title}’ 의뢰를 받았다`;
      if (q.id === J.FOREST_QUEST) {
        top = true;
        const to = wayTo(q);
        if (to && !FieldView.map.goal && FieldView.map.go(to)) state.note = to.name + '까지 길을 표시했다';
      }
    }
    else if (what === 'claim' && Growth.sandbox()) state.note = '체험을 마친 뒤 보상을 받아 주세요. 원래 캐릭터의 가방에 들어갑니다.';
    else if (what === 'claim' && q && q.id === J.FOREST_QUEST && home() && forestOpen()) {
      const r = J.claimForest(s, q, data, shopS, persistForestWorkshop);
      if (r.ok) {
        const saved = keep();
        stamped = q.id; state.note = saved ? (r.paid ? '첫 승리 보상: ' + CR.listMats(r.reward) : '이미 받은 첫 승리 보상을 확인했다') : '재료는 보관했다. 의뢰 기록을 저장하지 못해 다음에 다시 확인한다.';
        for (const [i, f] of [659, 880, 1319].entries()) K.bell(f, 0.08, i * 0.09);
      } else if (r.why === 'full') state.note = '재료 칸이 가득 찼다. 공방에서 자리를 만든 뒤 받자.';
      else if (r.why === 'store') state.note = '보상을 저장하지 못했다. 저장 공간이나 다른 창의 저장을 확인하고 다시 시도하자.';
    }
    else if (what === 'claim' && q && home()) { const pay = J.claim(s, q, data); if (pay) { if (q.id !== TRACKS) { CR.add(shopS.mats, pay); saveShop(); } keep(); stamped = q.id; state.note = q.id === TRACKS ? '도감에 식물 벽 메모를 남겼다' : '보상을 받았다: ' + CR.listMats(pay); for (const [i, f] of [659, 880, 1319].entries()) K.bell(f, 0.08, i * 0.09); } } // 재료를 먼저 적는다: 두 저장 사이에 꺼져도 보상을 잃지 않는다
    else if (what === 'follow' && J.follow(s, val)) keep(); else if (what === 'skip') { J.skip(s); keep(); state.note = '첫 안내를 건너뛰었다'; } else if (what === 'replay') { replay(); state.from = 'play'; close(); return; }
    draw(top); stamped = ''; // 다시 그려도 키보드 초점이 있던 단추로 돌아간다
    const f = document.querySelector<HTMLElement>(`#jn-win [data-do="${what}"][data-val="${val}"]`); if (f) f.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', (e) => {
    if (state.open) {
      if (e.code === 'Tab') { trap(e); return; } if (e.repeat || HudSeat.open) return; if (e.code === 'Escape') { e.preventDefault(); close(true); return; }
      if (/^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName) || !FieldView.on) return; const tab = KEYS[e.code]; if (tab) { if (state.tab === tab) close(); else act('tab', tab); } return;
    }
    if (!FieldView.on || e.repeat || shop.open || !playing) return; const tab = KEYS[e.code]; if (tab && tab !== 'map') open(tab); else if (e.code === 'KeyK' && J.stepOf(save(), data)) skip(); // M은 지도가 스스로 듣는다
  });
  Evidence.low.addEventListener('change', () => { if (state.open && state.tab === 'quest') draw(); }); // 폰을 돌리면 연구일지 안내의 자리가 바뀐다
  function trap(e: KeyboardEvent) { const l = [...document.querySelectorAll<HTMLElement>('#jn-win button:not(:disabled), #jn-win textarea')].filter(b => b.offsetParent), i = l.indexOf(document.activeElement as HTMLElement), at = e.shiftKey ? 0 : l.length - 1; if (i < 0 || i === at) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } }

  /* ---------------- 본편과 field-view.ts가 부르는 것 ---------------- */
  function enter() { if (forestRecover()) keep(); trialPage=false; region="valley"; if (!ui) make(); seat = shown = ''; last = null; base = -1; walked = 0; endT = 0; if (save().guide.state === 'new') { J.begin(save(), data); keep(); } }
  function leave() { if (state.open) { hide(); after = null; } }
  // 공방이 열릴 때: 안내가 마법 만들기를 기다리고 있으면 무엇을 누를지 알려 준다
  function shopHint() { const step = J.stepOf(save(), data); if (step && step.type === 'make') { shop.tab = 'mix'; shop.note = tip(step.id).shop || ''; } }
  const ids = () => shopSave().spells.map((q: { id: number }) => q.id), pack = () => [...J.pack(save(), ids()) as unknown[], Evidence.pack(), ...(save().research || save().findings ? [save().research || {}] : []), ...(save().findings ? [save().findings] : [])]; // 연구일지는 여섯째 칸(EvidenceRules.SLOT)
  // 코드로 공방을 바꾼 바로 뒤에 부른다. 진행이 담기지 않은 옛 코드면 지금 진행을 그대로 둔다
  function load(more: unknown) { const s = J.unpack(more, ids()); if (s) book.save = s; else J.unlink(save()); book.broken = false; Evidence.load(more); forestRecover(); keep(); return !!s; }
  // 다른 탭이 저장을 바꿨다. 이 탭은 더 저장하지 않으므로 계속 놀면 모두 잃는다. 판을 멈추고 새로 읽게 한다
  function halt() {
    playing = charging = touchJump = false; charge = 0;
    for (const code of Object.keys(keys)) keys[code] = false;
    joyReset(); cleaveCancel(); document.body.classList.remove('playing');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function moved() {
    const d = document.createElement('dialog'); d.id = 'save-moved'; d.setAttribute('aria-labelledby', 'save-moved-title');
    d.innerHTML = `<style>
      #save-moved { width:min(360px,calc(100vw - 32px)); box-sizing:border-box; margin:auto; padding:20px; text-align:center; word-break:keep-all; border:1px solid var(--rpg-brass); border-radius:10px; background:var(--rpg-hud); color:var(--rpg-text); font:14px/1.6 var(--rpg-font) }
      #save-moved::backdrop { background:#050b10cc }
      #save-moved h2 { margin:0 0 8px; font-size:18px; color:var(--rpg-gold) } #save-moved p { margin:0 0 16px }
      #save-moved button { width:100%; min-height:46px; border:1px solid var(--rpg-brass); border-radius:8px; background:#284435; color:#fff; font:700 15px var(--rpg-font); cursor:pointer }
    </style><h2 id="save-moved-title">다른 탭에서 진행이 저장됐어요</h2>
    <p>그 진행을 덮어쓰지 않도록 이 탭은 저장을 멈췄어요. 저장된 진행을 불러와 이어 해 주세요.</p>
    <button type="button">저장된 진행 불러오기</button>`;
    d.addEventListener('cancel', e => e.preventDefault()); d.addEventListener('close', () => d.showModal()); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') e.preventDefault(); }); // Esc나 뒤로 가기로 닫고 계속할 수 없다
    d.querySelector('button')!.onclick = () => location.reload();
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) halt(); }); // 들어가던 중이면 마우스를 놓아 단추를 누를 수 있게 한다
    document.body.appendChild(d); halt(); d.showModal();
  }
  J.onConflict(() => setTimeout(moved)); // 저장하던 중에 불리므로 그 일이 끝난 뒤에 연다
  const stored = () => book.ok && Evidence.stored() && !store?.uncommitted; // 마지막 저장이 기기에 남았는가
  const guiding = () => !!J.stepOf(save(), data);
  const breaking = () => { const step = J.stepOf(save(), data); return !!step && step.type === 'break'; };

  /* 아이콘은 처음 한 번만 작은 도트 그림으로 굽는다. */
  function skin() {
    const art = (k: string) => { const r = rows[k]; const c = document.createElement('canvas'), x = c.getContext('2d') as CanvasRenderingContext2D; c.width = r[0].length; c.height = r.length; r.forEach((l, j) => [...l].forEach((q, i) => { if (ink[q]) { x.fillStyle = ink[q]; x.fillRect(i, j, 1, 1); } })); return `.px-${k} { background-image: url(${c.toDataURL()}); }`; };
    return `@font-face { font-family: JnTitle; font-weight: 700; src: url(data:font/woff2;base64,${TITLE}) format('woff2'); } @font-face { font-family: JnBody; src: url(data:font/woff2;base64,${BODY}) format('woff2'); }\n` + Object.keys(rows).map(art).join('\n');
  }

  const CSS = `
  #jn-card { position: absolute; z-index: 1; display: none; box-sizing: border-box; gap: 8px; transition: opacity .15s; } #jn-card.on { display: flex; } #jn-card.off { opacity: 0; visibility: hidden; }
  #jn-card button { font-family: var(--rpg-font); cursor: pointer; pointer-events: auto; touch-action: none; -webkit-tap-highlight-color: transparent; border-width: 1px; color: var(--rpg-text); } #jn-card.flash #jn-line { border-color: var(--rpg-jade); box-shadow: 0 0 12px #78e2cc77; }
  #jn-line { position: relative; flex: 1; min-width: 0; height: 100%; padding: 0 10px 2px; overflow: hidden; text-align: left; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 6px; align-content: center; } #jn-line b, #jn-line span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #jn-line b { grid-column: 1 / 3; font-size: 12px; line-height: 15px; color: var(--rpg-gold); font-weight: 700; } #jn-line span { font-size: 13px; line-height: 17px; font-weight: 600; letter-spacing: -.02em; } #jn-line em { font-style: normal; font-size: 13px; line-height: 17px; font-weight: 700; color: var(--rpg-jade); font-variant-numeric: tabular-nums; } #jn-line i { position: absolute; left: 0; bottom: 0; height: 3px; max-width: 100%; background: var(--rpg-jade); transition: width .2s; } #jn-card.guide #jn-line i { background: var(--rpg-jade); }
  body.touch #jn-card.guide #jn-line b { display: none; } body.touch #jn-card.guide #jn-line span { white-space: normal; font-size: 12.5px; line-height: 15px; word-break: keep-all; }
  #jn-menu { position: absolute; z-index: 1; display: grid; place-items: center; padding: 0; border-radius: 10px; border: 1px solid var(--rpg-brass); background: var(--rpg-hud); color: var(--rpg-gold); pointer-events: auto; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; } #jn-menu:active svg { transform: scale(.93); }
  #jn-mark { position: absolute; left: 0; top: 0; z-index: 0; opacity: 0; text-align: center; white-space: nowrap; font-size: 13px; color: #fff3da; text-shadow: 0 1px 2px #000, 0 0 6px #000; } #jn-mark.on { opacity: 1; } #jn-mark u { display: block; font-size: 11px; font-weight: 800; text-decoration: none; color: #a9dcff; } #jn-mark::after { content: ''; display: block; width: 0; height: 0; margin: 3px auto 0; border: 8px solid transparent; border-top: 11px solid #7cc6ff; border-bottom: 0; filter: drop-shadow(0 0 1px #10202e) drop-shadow(0 0 1px #10202e); } #jn-mark.left::after { border: 8px solid transparent; border-right: 11px solid #7cc6ff; border-left: 0; } #jn-mark.right::after { border: 8px solid transparent; border-left: 11px solid #7cc6ff; border-right: 0; }
  #jn-mark.way { color: #fff0c4; } #jn-mark.way u { color: #ffd34d; } #jn-mark.way::after { border-top-color: #ffd34d; } #jn-mark.way.left::after { border-right-color: #ffd34d; border-top-color: transparent; } #jn-mark.way.right::after { border-left-color: #ffd34d; border-top-color: transparent; }
  #jn-pause { display: none; } body.field #jn-pause { display: inline-block; }
  body:not(.touch) #jn-line span, body:not(.touch) #jn-line em { font-size: 14px; }
  /* 창과 공통 조작. 도트 그림만 원래 배율로 두고 설명은 본문 글꼴을 쓴다. */
  #jn-win {
    position: fixed; inset: 0; z-index: 23; display: flex; align-items: center; justify-content: center;
    background: rgba(4,10,19,.68);
    padding: calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left));
  }
  #jn-win.hidden { display: none; }
  #jn-win.alone { z-index: 45; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) {
    word-break: keep-all; overflow-wrap: anywhere; font: 15px/1.5 var(--rpg-font);
    color: var(--rpg-text); text-align: left; font-variant-numeric: tabular-nums;
  }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) * { box-sizing: border-box; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) :is(p,h3,h4,dl,dd) { margin: 0; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) button {
    padding: 0; border: 0; border-radius: 8px; background: none; box-shadow: none; color: inherit; font: inherit;
    cursor: pointer; -webkit-tap-highlight-color: transparent;
  }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) button:disabled { cursor: default; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) button:focus-visible { outline: 2px solid var(--rpg-jade); outline-offset: 1px; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) .jn-btn,
  #jn-win #jn-x, #zone-map #zm-x, #ws-win #ws-x, #ws-tabs button, #st-gfx :is(.seg button,.ghost-btn) {
    min-height: 44px; padding: 5px 13px; border: 1px solid var(--rpg-line); border-radius: 8px;
    background: var(--rpg-raised); color: var(--rpg-text); font: 700 15px/1.3 var(--rpg-font);
  }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) .jn-btn.on, #jn-tabs button[aria-selected=true], #ws-tabs button[aria-selected=true],
  #jn-set .st-set button[aria-selected=true], #st-gfx .seg button.on {
    background: #1a4c50; border-color: #4eaca4; color: #dcfff8;
  }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) .jn-btn.go {
    background: linear-gradient(#f9da97,#e4b974); color: var(--rpg-inset); border-color: var(--rpg-gold);
  }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) .jn-btn:disabled {
    background: var(--rpg-inset); color: #8d9aaa; border-color: #314153;
  }
  #jn-win button:not(:disabled):active { transform: translateY(1px); }
  @media (hover: hover) {
    :is(#jn-win, #zone-map) button:not(:disabled):hover { filter: brightness(1.18); }
  }
  .px { display: inline-block; flex: none; background: center / 100% 100% no-repeat; image-rendering: pixelated; }
  #jn-in {
    width: min(100%, 968px); height: min(100%, 660px); display: flex; flex-direction: column; padding: 12px;
    background: var(--rpg-bg); border: 1px solid var(--rpg-brass); border-radius: 12px; box-shadow: var(--rpg-shadow);
  }
  @media (orientation: portrait) { #jn-in { max-height: 860px; height: 100%; } }
  #jn-in header { display: flex; align-items: center; gap: 8px; padding-bottom: 10px; }
  #jn-in h2 { display: none; margin: 0; flex: 1; font: 700 22px/28px var(--rpg-display); color: var(--rpg-gold); }
  .alone #jn-in h2 { display: block; padding-left: 10px; }
  .alone #jn-tabs { display: none; }
  #jn-tabs { flex: 1; min-width: 0; display: flex; gap: 4px; }
  #jn-tabs button {
    position: relative; flex: 1 1 0; min-width: 0; min-height: 46px;
    display: flex; align-items: center; justify-content: center; gap: 7px;
    border: 1px solid transparent; font: 700 15px/20px var(--rpg-font); white-space: nowrap; color: var(--rpg-muted);
  }
  #jn-tabs button:hover, #jn-set nav button:hover { background: var(--rpg-panel); color: var(--rpg-text); }
  #jn-tabs em {
    position: absolute; right: -2px; top: -4px; min-width: 19px; padding: 0 5px; font-style: normal;
    font-size: 12px; line-height: 19px; text-align: center; border-radius: 10px; color: var(--rpg-inset); background: var(--rpg-gold);
  }
  #jn-x, #zm-x { flex: none; width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; }
  #jn-x .px, #zm-x .px { width: 16px; height: 16px; }
  #jn-body { flex: 1; min-height: 0; display: flex; background: var(--rpg-inset); border-radius: 10px; }
  .jn-roll { flex: 1; min-width: 0; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
  #jn-in :is(.jn-roll,.jn-slip,.st-body,nav) { scrollbar-width: thin; scrollbar-color: var(--rpg-line) transparent; }
  #jn-note:not(:empty) { padding: 8px 4px 0; color: var(--rpg-gold); }
  #jn-foot:not(:empty) { display: flex; gap: 6px; padding-top: 8px; }
  #jn-win #jn-foot .jn-btn { flex: 1 1 0; min-width: 0; padding: 1px 4px; font-size: 14px; line-height: 17px; }
  #jn-win #jn-foot [data-do=quit] { background: transparent; color: var(--rpg-muted); }
  @media (max-width: 359px) { #jn-win #jn-foot .jn-btn { font-size: 13px; line-height: 15px; } }

  /* 가방과 마법책 */
  .jn-sack, .jn-wear { padding: 18px; }
  #jn-in h3 { font: 700 18px/24px var(--rpg-display); color: var(--rpg-gold); }
  #jn-in h3:not(:first-child) { margin-top: 16px; }
  .jn-sack h3 small { margin-left: 4px; font: 600 13px/18px var(--rpg-font); color: var(--rpg-muted); }
  .jn-bare { padding-top: 8px; color: var(--rpg-muted); }
  .jn-pack { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .jn-pack span { display: inline-flex; align-items: center; gap: 4px; color: var(--rpg-gold); font-size: 14px; font-weight: 700; }
  #jn-win .jn-rack { width: 100%; min-height: 44px; padding: 10px; background: var(--rpg-panel); border: 1px solid var(--rpg-line); }
  .jn-rack .jn-pack span { color: var(--rpg-jade); }
  .jn-pieces { display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); gap: 4px; margin-top: 8px; }
  .jn-pieces span { display: grid; gap: 4px; justify-items: center; line-height: 17px; color: var(--rpg-muted); font-size: 12px; white-space: nowrap; }
  .jn-pieces span:not(.worn) svg { filter: grayscale(1); opacity: .52; }
  .jn-pieces .worn { color: var(--rpg-jade); }
  @media (orientation: portrait) and (max-width: 700px) {
    .bag .jn-sack { flex: 0 1 auto; min-height: 115px; }
    .bag .jn-slip { flex: 1 1 auto; }
  }
  @media (max-width: 359px), (max-height: 600px) {
    #jn-win .jn-rack { padding: 4px 8px; }
    .jn-rack .jn-pack, .jn-rack .jn-pack span { font-size: 13px; }
    .jn-pieces { display: none; }
  }
  .jn-mats, .jn-belt { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 8px; margin: 12px 0; }
  #jn-win :is(.jn-mat,.jn-belt button,.jn-spell) {
    background: var(--rpg-panel); border: 1px solid var(--rpg-line); position: relative;
  }
  #jn-win :is(.jn-mat,.jn-belt button,.jn-spell)[aria-pressed=true] {
    border-color: var(--rpg-jade); background: linear-gradient(150deg,#1f5559,#15353f);
  }
  .jn-mat { height: 108px; display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center; }
  .jn-mat small { color: var(--rpg-text); font-size: 13px; font-weight: 600; line-height: 16px; }
  .jn-mat b { position: absolute; right: 5px; top: 4px; padding: 0 3px; border-radius: 4px; background: #0c1726ca; color: var(--rpg-gold); font-size: 14px; line-height: 18px; }
  .jn-mat.empty { opacity: .68; }
  .jn-medal { position: absolute; inset: 0; }
  :is(#jn-win, #zone-map, #hud-seat, #ws-win) .hud-cv { transition: none; }
  .jn-belt button, .jn-spell { height: 68px; }
  .jn-belt small, .jn-spell small {
    position: absolute; right: 3px; bottom: 2px; min-width: 18px; font-size: 12px; line-height: 18px;
    text-align: center; color: var(--rpg-gold); background: var(--rpg-inset); border-radius: 4px;
  }
  .jn-belt button:active .hud-cv, .jn-spell:active .hud-cv, .jn-mat:active .px { transform: scale(.93); }
  .jn-hole { opacity: .45; }
  .jn-spells { display: grid; grid-template-columns: repeat(auto-fill,minmax(62px,1fr)); gap: 6px; margin-top: 8px; }
  .jn-slip, .jn-quest, .jn-foe, #jn-body .jn-log {
    position: relative; color: var(--rpg-text); background: var(--rpg-panel);
    border: 1px solid #2b4156; border-radius: 10px; padding: 14px; -webkit-text-stroke: 0;
  }
  .jn-slip { flex: 0 0 45%; align-self: flex-start; max-height: calc(100% - 24px); margin: 12px 12px 12px 0; overflow: hidden auto; }
  .jn-who { display: flex; align-items: center; gap: 12px; }
  .jn-who > div { flex: 1; min-width: 0; }
  #jn-in h4, .jn-who h4 { font-size: 17px; line-height: 22px; color: var(--rpg-text); }
  .jn-face { position: relative; flex: none; width: 60px; height: 60px; display: flex; align-items: center; justify-content: center; }
  .jn-slip .jn-who p, .jn-slip dt { color: var(--rpg-muted); }
  .jn-tell { padding-top: 8px; }
  .jn-hint { padding-top: 8px; color: var(--rpg-muted); font-size: .93em; }
  .jn-slip dl { display: grid; grid-template-columns: auto minmax(0,1fr); gap: 10px 12px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--rpg-line); }
  .jn-slip dt { white-space: nowrap; }
  .jn-slip dd span { display: block; }
  .jn-put { display: grid; grid-template-columns: repeat(4,minmax(44px,1fr)) minmax(60px,1.4fr); gap: 5px; padding-top: 6px; }
  #jn-win .jn-put .jn-btn { padding: 2px 0; }
  .jn-nums { display: grid; grid-template-columns: repeat(4,auto); justify-content: space-between; gap: 2px 8px; padding-top: 8px; }
  .jn-nums span { display: flex; flex-direction: column; }
  .jn-nums small, .jn-made small { font-size: 13px; line-height: 16px; color: var(--rpg-muted); }
  .jn-nums b { font-size: 18px; line-height: 22px; color: var(--rpg-jade); }
  .jn-made { display: flex; align-items: flex-end; gap: 10px; padding-top: 8px; }

  /* 도감과 캐릭터 */
  .jn-foe { min-width: 0; }
  .jn-foe h5 { margin: 12px 0 4px; font: 700 14px/18px var(--rpg-font); color: var(--rpg-gold); }
  .jn-foe ul { margin: 0; padding: 0; list-style: none; }
  .jn-foe li { position: relative; padding: 0 0 4px 13px; }
  .jn-foe li::before { content: ''; position: absolute; left: 1px; top: 9px; width: 5px; height: 5px; transform: rotate(45deg); background: var(--rpg-brass); }
  .jn-lock { color: var(--rpg-muted); }
  .jn-pic { flex: none; width: 96px; height: 96px; display: flex; align-items: center; justify-content: center; }
  .jn-pic canvas { width: 100%; height: 100%; image-rendering: pixelated; }
  .jn-foe.none { opacity: .82; }
  .jn-foe .jn-who p b { color: var(--rpg-jade); }
  .jn-stand { flex: 0 0 38%; display: flex; align-items: center; justify-content: center; background: radial-gradient(ellipse at center, #2c465e, transparent 70%); }
  .jn-stand .jn-pic { width: min(100%, 256px); height: auto; aspect-ratio: 1; }
  .jn-links { display: flex; flex-wrap: wrap; gap: 7px; }
  #jn-win .jn-links .jn-btn { flex: 1 1 auto; color: var(--rpg-gold); }
  .jn-dyes { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px; margin-top: 8px; }
  .jn-dyes .jn-btn { display: flex; align-items: center; gap: 9px; }
  .jn-dyes i { width: 21px; height: 21px; border-radius: 50%; border: 1px solid #ffffff5e; }
  .jn-past { padding-top: 4px; }
  .jn-past div { display: flex; justify-content: space-between; padding: 8px 2px; border-bottom: 1px solid #2b4156; }
  .jn-past dt { color: var(--rpg-muted); }
  .jn-past dd { font-weight: 700; }

  /* 설정 */
  #jn-set, #jn-set .st-body { flex: 1; min-width: 0; min-height: 0; }
  #jn-set { display: flex; }
  #jn-set nav { flex: 0 0 154px; padding: 12px 0 12px 12px; overflow: hidden auto; }
  #jn-set .st-body { overflow: hidden auto; overscroll-behavior: contain; padding: 12px; }
  .st-set { display: grid; gap: 5px; }
  .st-set + .st-set { margin-top: 18px; }
  .st-set b { font-size: 13px; line-height: 18px; color: var(--rpg-gold); }
  #jn-set .st-set button { min-height: 44px; font-weight: 700; color: var(--rpg-muted); border: 1px solid transparent; }
  .st-row, #st-gfx #gfx-box {
    display: flex; align-items: center; justify-content: space-between; gap: 6px 12px; flex-wrap: wrap;
    padding: 12px 14px; border-radius: 8px; background: var(--rpg-panel); color: var(--rpg-text);
  }
  .st-row > div:first-child { flex: 1 1 150px; min-width: 0; }
  .st-row p { color: var(--rpg-muted); font-size: .94em; }
  .st-row + .st-row { margin-top: 6px; }
  #jn-win .st-flip { min-width: 86px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 2px; }
  .st-flip::before { content: ''; width: 30px; height: 16px; border-radius: 12px; background: radial-gradient(circle at 8px 8px,var(--rpg-muted) 5px,transparent 6px) var(--rpg-inset); }
  .st-flip.on::before { background: radial-gradient(circle at 22px 8px,var(--rpg-inset) 5px,transparent 6px) var(--rpg-jade); }
  .st-pick { display: flex; gap: 4px; flex-wrap: wrap; }
  .st-level { display: flex; align-items: center; gap: 6px; }
  #jn-win .st-level .jn-btn { width: 44px; padding: 0; font-size: 19px; }
  .st-level b { min-width: 48px; font-size: 16px; text-align: center; }
  .st-pips { display: flex; gap: 2px; }
  .st-pips i { width: 6px; height: 16px; border-radius: 2px; background: var(--rpg-line); }
  .st-pips .on { background: var(--rpg-jade); }
  .st-row.wide { display: block; }
  .st-row.wide > .jn-btn { margin-top: 6px; }
  .st-row textarea {
    display: block; width: 100%; margin-top: 8px; padding: 9px; resize: none; border: 1px solid var(--rpg-line);
    border-radius: 6px; background: var(--rpg-inset); color: var(--rpg-text); font: 16px/20px monospace; word-break: break-all;
  }
  .st-row textarea:focus-visible { outline: 2px solid var(--rpg-jade); }
  .st-tip, .st-foot { padding: 10px 6px 4px; }
  .st-keys { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(236px, 100%), 1fr)); gap: 6px; }
  .st-keys .st-row { margin: 0; flex-wrap: nowrap; padding-block: 7px; }
  #jn-in .st-keys .st-row h4 { flex: 1; font-size: 15px; }
  .st-keys .jn-btn { min-width: 84px; }
  #jn-in .st-row.new h4 { color: var(--rpg-gold); }
  #st-gfx #gfx-box { display: block; }
  #st-gfx :is(.gfx-sub, .gfx-help) { color: var(--rpg-muted); font: 14px/20px var(--rpg-font); }
  #st-gfx .gfx-label { color: var(--rpg-text); font: 700 16px/22px var(--rpg-font); }
  #st-gfx .seg button small { color: var(--rpg-muted); font: 12px/16px var(--rpg-font); }
  #st-gfx .seg button.on small { color: var(--rpg-jade); }

  /* 의뢰와 실험 일지 */
  #jn-in .jn-log .jn-clue { border-color: var(--rpg-line); }
  #jn-in .jn-log :is(h4 small, .jn-clue p) { color: var(--rpg-muted); }
  #jn-in .jn-log .jn-clue.got p, #jn-in .jn-log h5 { color: var(--rpg-text); font-family: var(--rpg-font); }
  #jn-in .jn-log h5 em { color: var(--rpg-jade); }
  #jn-in .jn-log .jn-hint.say { color: #ffac9a; }
  #jn-win #jn-in .jn-lead { color: var(--rpg-text); border: 1px solid var(--rpg-brass); border-radius: 8px; background: var(--rpg-panel); box-shadow: none; }
  #jn-body :is(.jn-log,.jn-quest) > .px-pin { display: none; }

  .big-text :is(#jn-win, #zone-map, #hud-seat, #ws-win) { font-size: 17px; line-height: 23px; } .big-text .jn-foe h5, .big-text :is(#jn-win, #zone-map, #hud-seat, #ws-win) small { font-size: 15px; line-height: 18px; } .big-text #jn-line span, .big-text #jn-line em { font-size: 15px !important; } .big-text #jn-line b { font-size: 13px; }
  #jn-win .wt-far { grid-column: 1 / -1; margin: 0; padding: 4px 10px; background: var(--rpg-panel); border-radius: 8px; font-size: 14px; line-height: 18px; color: var(--rpg-text); } #jn-win .wt-far span { white-space: nowrap; }
  .wt-board { grid-column: 1 / -1; order: -2; display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin: 0; color: var(--rpg-text);  } .wt-day { display: grid; grid-template-columns: auto minmax(0, 1fr); align-content: start; gap: 2px 8px; min-width: 0; padding: 8px 10px; background: var(--rpg-panel); border-radius: 8px; } .wt-day .px { grid-row: 1 / 3; align-self: center; } #jn-win .wt-day b { font-size: 18px; line-height: 20px; color: var(--rpg-text); } #jn-win .wt-day small { display: block; font-size: 12px; line-height: 14px; color: var(--rpg-muted); } .wt-day p { grid-column: 2; font-size: 14px; line-height: 18px; } .wt-day em { margin-right: 4px; font-style: normal; white-space: nowrap; } .wt-day .up { color: var(--rpg-jade); } .wt-day .low { color: #ffac9a; } .wt-day span { display: block; color: var(--rpg-muted); }
  @media (orientation: portrait) and (max-width: 560px) { .wt-board { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .wt-day:first-child { grid-column: 1 / 3; } }
  @media (max-height: 600px) { .wt-day { padding: 4px 8px; } .wt-day em + span { display: none; } } @media (orientation: landscape) and (max-width: 640px) { .wt-board { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  /* 아주 낮은 화면: 첫 의뢰가 단추까지 보이는 것이 먼저다. 예보는 그 바로 아래 */ @media (max-height: 340px) { .wt-board { order: -1; margin: 0; } .wt-board + :is(.jn-quest, .jn-log) { order: -2; } }
  .jn-list { display: grid; gap: 12px; padding: 14px; } .jn-quest { display: flex; flex-direction: column; min-width: 0; } .jn-quest .jn-who { align-items: flex-start; } .jn-quest .jn-who p { padding-top: 3px; }
  .jn-goal { display: grid; grid-template-columns: 1fr auto; gap: 5px 8px; padding-top: 9px; } .jn-goal b { font-size: 18px; } .jn-goal > div { grid-column: 1 / 3; display: flex; flex-wrap: wrap; gap: 6px; } .jn-goal > div span { height: 24px; } .jn-goal .no { opacity: .44; filter: grayscale(1); } .jn-goal.full b { color: var(--rpg-jade); }
  .jn-quest footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 8px; } .jn-pay { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 2px 10px; } .jn-pay small { flex: 0 0 100%; font-size: 12px; line-height: 16px; color: var(--rpg-muted); } .jn-do { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; } .jn-quest.track { border-color: var(--rpg-jade); box-shadow: inset 3px 0 var(--rpg-jade); } .jn-gift { display: inline-flex; align-items: flex-end; } .jn-gift b { margin-left: 1px; font-size: 18px; line-height: 18px; } .jn-tag { padding-bottom: 6px; color: var(--rpg-muted); text-align: right; }
  .jn-quest[data-id="q.forest.seasons"] .jn-who h4 { color:var(--rpg-gold); }
  .jn-quest[data-id="q.forest.seasons"] .jn-goal { grid-template-columns:minmax(0,1fr) auto auto; align-items:center; gap:5px; }
  .jn-quest[data-id="q.forest.seasons"] .jn-goal > div { grid-column:2; grid-row:1; gap:2px; }
  .jn-quest[data-id="q.forest.seasons"] .jn-goal b { grid-column:3; font-size:15px; }
  .jn-quest[data-id="q.forest.seasons"] .jn-goal.full > span { color:var(--rpg-jade); }
  .jn-mill-note { margin: 9px 0 3px; padding: 10px; border-left: 4px solid #438457; background: #17393d; color: var(--rpg-jade); }
  .jn-mill-note p { margin: 5px 0; } #jn-body .jn-mill-note .jn-btn { width: 100%; min-height: 46px; padding: 2px; font-size: 16px; }
  .jn-quest.done { align-self: start; } .jn-quest.done .jn-who { align-items: center; padding-right: 86px; opacity: .75; } .jn-stamp { position: absolute; right: 10px; top: 12px; padding: 4px 9px; font-size: 16px; line-height: 22px; color: var(--rpg-gold); border: 1px solid var(--rpg-brass); border-radius: 8px; } .jn-stamp.hit { animation: jn-stamp .24s cubic-bezier(.3,0,.6,1); } @keyframes jn-stamp { from { transform: rotate(-2deg) scale(2.1); opacity: 0; } 70% { transform: rotate(-9deg) scale(.94); opacity: 1; } } @media (prefers-reduced-motion: reduce) { .jn-stamp.hit { animation: none; } }
  .isle-tabs { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; padding:6px 8px; gap:6px; color:var(--rpg-text); text-align:center; }
  .isle-note { padding:5px 14px; margin:0; color:var(--rpg-muted); font-size:14px; line-height:1.55; }
  .isle-tabs b { font-size:14px; }
  .isle-help { margin:0 14px; color:var(--rpg-muted); font-size:14px; line-height:1.5; word-break:keep-all; }
  .isle-help summary { min-height:44px; line-height:44px; cursor:pointer; text-decoration:underline; }
  .isle-help p { margin:0 0 8px; }
  .isle-routes { margin:8px 0; font-size:14px; line-height:1.45; word-break:keep-all; overflow-wrap:anywhere; }
  .isle-routes > div { padding:6px 8px; border-left:3px solid var(--rpg-line); background:var(--rpg-inset); }
  .isle-routes > div + div { margin-top:5px; border-color:#466458; }
  .isle-routes b { color:var(--rpg-gold); margin-right:4px; }
  .isle-routes .noted { background:#17393d; color:var(--rpg-jade); }
  #jn-win .isle-routes p { margin:2px 0 0; line-height:1.5; }
  .isle-stats { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 8px; margin:6px 0; padding:7px 8px; border-block:1px solid var(--rpg-line); background:var(--rpg-inset); color:var(--rpg-text); font-size:13px; line-height:1.45; font-variant-numeric:tabular-nums; }
  .isle-stats b { color:var(--rpg-jade); }
  #jn-win .isle-tip { margin:6px 0 10px; color:var(--rpg-muted); font-size:14px; line-height:1.5; word-break:keep-all; }
  .isle-actions { display:flex; flex-wrap:wrap; gap:6px; }
  #jn-win .isle-tabs button, #jn-win .isle-actions button { min-height:44px; }
  #jn-win .isle-actions button { flex:1 0 auto; padding:4px 7px; font-size:14px; }
  .jn-again { padding: 12px 14px 16px; text-align: center; } @media (min-width: 620px) { .jn-list { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
  @media (orientation: portrait) and (max-width: 700px) { :is(.bag, .book, .me) #jn-body { flex-direction: column; } #jn-tabs { flex-wrap: wrap; }  #jn-in header { position: relative; } #jn-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); } #jn-tabs button { min-height: 48px; flex-direction: column; gap: 1px; font-size: 12px; line-height: 14px; } #jn-win:not(.alone) #jn-x { position: absolute; right: 0; top: 52px; width: calc((100% - 12px) / 4); height: 48px; } .jn-stand { flex: 0 0 auto; padding-top: 6px; } .jn-stand .jn-pic { width: 192px; } #jn-set { flex-direction: column; } #jn-set nav { flex: none; padding: 8px 8px 0; display: grid; gap: 6px; } .st-set { grid-template-columns: 44px repeat(3, minmax(0, 1fr)); align-items: center; } .st-set + .st-set { margin-top: 0; } .st-set button { font-size: 15px !important; } #jn-set .st-body { padding: 8px; } .jn-slip { flex: 1 1 auto; max-width: none; max-height: 54%; min-height: 186px; margin: 0 8px 8px; align-self: stretch; } }
  @media (max-width: 359px) { .book .jn-slip { min-height: 0; margin: 0 2px 4px; } .jn-put { grid-template-columns: repeat(5, minmax(44px, 1fr)); gap: 4px; } .book .jn-face, .book .jn-tell + .jn-hint, .book .jn-hint:has(+ .jn-put) { display: none; } }
  @media (max-width: 359px), (orientation: landscape) and (max-width: 700px) { .book .jn-slip { display: flex; flex-direction: column; } .book .jn-slip > * { flex: none; } .book .jn-slip :is(.jn-tell, .jn-made) { order: 9; } }
  @media (orientation: landscape) and (max-width: 700px) { .jn-put { grid-template-columns: repeat(4, 1fr); } .jn-put [data-do=unequip] { grid-column: 1 / 5; } }
  @media (orientation: landscape) and (max-width: 700px) { .jn-list { padding-top: 14px; } .jn-goal { grid-template-columns: auto 1fr auto; align-items: center; } .jn-goal > div { grid-column: 2; grid-row: 1; justify-content: flex-end; } .jn-goal > b { grid-column: 3; } }
  @media (max-width: 359px), (orientation: landscape) and (max-width: 700px) { .jn-quest.done .jn-face { display: none; } .jn-quest.done { min-height: 80px; justify-content: center; } }
  @media (orientation: landscape) and (max-width: 700px) { .jn-slip { flex-basis: 47%; } .jn-slip .jn-face, .book .jn-hint:has(+ .jn-put) { display: none; } }
  @media (orientation: landscape) and (max-width: 960px) { #jn-tabs button { flex-direction: column; gap: 1px; font-size: 12px; line-height: 14px; } }
  @media (orientation: landscape) and (max-height: 600px) { #jn-set nav { flex-basis: 128px; padding: 6px 0 6px 6px; } }
  @media (orientation: landscape) and (max-height: 360px) { #jn-in.quest { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) auto; } .quest header, .quest #jn-note { grid-column: 1 / 3; } #jn-win .quest #jn-foot:not(:empty) { grid-area: 2 / 2; flex-direction: column; width: 86px; padding: 0 0 0 6px; } #jn-win .quest #jn-foot .jn-btn { flex: 0 1 64px; font-size: 14px; word-break: keep-all; } } /* 낮은 화면의 의뢰: 아래 줄이 첫 의뢰를 가리지 않게 옆에 세운다. 다른 탭은 옆이 좁아 아래에 둔다 */
  @media (max-height: 600px) and (max-width: 359px) { .jn-mats { gap: 4px 8px; } #jn-win .jn-mat { height: 46px; } #jn-win .jn-mat .px { zoom: .75; } } /* 재료 두 줄(B3)이 설명 쪽지에 가리지 않게 */
  @media (max-height: 600px) { .jn-stand .jn-pic { width: min(100%, 192px); } .jn-slip .jn-hint.more { display: none; } .jn-sack { padding-top: 8px; } .jn-sack h3:not(:first-child) { margin-top: 8px !important; } .jn-mats, .jn-belt { margin-top: 4px; } .jn-mat { height: 62px; } #jn-in header { padding-bottom: 5px; } #jn-foot:not(:empty) { padding-top: 5px; } }
  @media (max-width: 800px), (max-height: 600px) {
    #jn-in { padding: 7px; }
    .jn-sack, .jn-wear, .jn-slip, .jn-list, .jn-quest, #jn-body .jn-log, .st-row, #st-gfx #gfx-box { padding: 9px; }
    .jn-mats, .jn-belt { gap: 5px; margin-top: 6px; }
    .jn-mat { height: 82px; gap: 4px; }
    .jn-mat small { font-size: 12px; }
    .jn-mat .px { zoom: .8; }
    .jn-mat b { font-size: 12px; top: 2px; right: 2px; line-height: 16px; }
    .jn-list { gap: 8px; }
    .jn-slip dl { gap: 6px; margin-top: 6px; padding-top: 6px; }
    .jn-belt button { height: 57px; }
    .st-level { gap: 4px; }
    .st-pips i { width: 4px; }
  }
  @media (max-height: 600px), (max-width: 359px) {
    .jn-mat small { display: none; }
    .jn-mat { height: 56px; }
    .jn-slip, .jn-quest, .jn-foe { font-size: 14px; line-height: 19px; }
    .jn-list { padding: 8px; }
    .jn-stand .jn-pic { width: min(100%, 140px); }
  }
  @media (max-height: 360px), (max-width: 359px) and (max-height: 600px) {
    .bag .jn-sack { padding-block: 4px; }
    .bag .jn-mats { margin: 4px 0; }
    .bag .jn-mat { height: 44px; }
  }
  @media (max-height: 500px) and (orientation: portrait) {
    .jn-slip { min-height: 100px; }
    .jn-stand .jn-pic { width: 100px; }
  }
  `;
  Object.defineProperty(state, 'busy', { get: () => state.open || HudSeat.open || !!(FieldView.on && FieldView.map && FieldView.map.open) }); // 메뉴·지도·단추 옮기기 가운데 하나라도 떠 있다
  return Object.assign(state, { forestOpen, forestBossReady, plantHint, materialTargets, traceMaterial, discover, study, settings, wayTo, tell, keep, frame, show: open, close, enter, leave, shopHint, px, skinOn: makeWin, art: (k: string) => !!rows[k], pack, load, stored, guiding, breaking, lineOf, signAt });
})();
export default Journey;
