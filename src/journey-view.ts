/* 들판의 가방 · 의뢰 · 첫 안내 화면. 규칙은 journey-rules.ts, 의뢰는 quests.json, 안내는 guide.json, 이야기 문구는 story.json
   본편과 field-view.ts는 일어난 일을 Journey.tell로 알리기만 한다. 창을 여는 동안 세계가 멈춘다 (공방처럼 playing을 끈다) */
import J from './journey-rules.ts';
import type { Data, News, Quest, Save } from './journey-rules.ts';
import QUESTS from './quests.json';
import GUIDE from './guide.json';
import STORY from './story.json';
import PIX from './journey-art.json';
import TITLE from './fonts/Galmuri11-Bold.woff2';
import BODY from './fonts/Galmuri14.woff2';

const Journey = (() => {
  const K = DungeonView.kit, CR = WorkshopRules, F = FieldRules, U = HudRules,  data: Data = { quests: QUESTS.quests as unknown as Quest[], steps: GUIDE.steps }; // 본편의 CR은 아직 없다. 자바스크립트에서 옮긴 파일(field-rules, hud-*)은 엄격한 검사에 들지 않아 전역으로 읽는다
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })(), book = J.open(store);
  const get = (id: string) => document.getElementById(id) as HTMLElement, esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const kinds = F.KINDS as Record<string, { name: string }>, names: Record<string, string> = { ruin: F.MARKS.ruin.name, ring: F.MARKS.ring.name, tree: F.MARKS.tree.name };
  for (const k in kinds) names[k] = kinds[k].name; for (const k of CR.MATS) names[k] = CR.CATS[k].name;
  const fill = (t: string) => t.replace(/\{(\w+)\}/g, (_, k) => names[k] || k);
  type Tale = { title: string; text: string; goals: string[]; where: string }; type Tip = { touch: string; pc: string; at?: string; shop?: string };
  const tale = (id: string) => (STORY.quests as Record<string, Tale>)[id], tip = (id: string) => (STORY.guide as unknown as Record<string, Tip>)[id], questOf = (id: string) => data.quests.find(q => q.id === id);
  const save = (): Save => book.save, keep = () => { J.keep(book, store); }, home = () => FieldView.on && FieldView.atHome();
  const rows = PIX.art as Record<string, string[]>, ink = PIX.ink as Record<string, string>;
  const state = { open: false, tab: 'bag', from: 'play', sel: '' as string | number, note: '', book, data, save };
  let ui: Record<string, HTMLElement> | null = null, endT = 0, flashT = 0, walked = 0, last: number[] | null = null, base = -1, cell: unknown = 0, tick = 0, seat = '';

  /* ---------------- 일어난 일을 듣는다 ---------------- */
  function tell(type: string, of?: string | number, n?: number) { const news = J.tell(save(), data, type, of, n); if (!news.length) return; keep(); for (const e of news) hear(e); }
  function hear(e: News) {
    flashT = 0.7;
    if (e.type === 'ready') { K.bell(784, 0.08, 0.05); K.bell(1175, 0.08, 0.17); if (playing) FieldView.tell('의뢰를 마쳤다 · 마을에서 보상을 받자', 2.6); }
    else if (e.type === 'step') { K.bell(880, 0.07, 0.02); K.bell(1175, 0.06, 0.12); base = -1; walked = 0; }
    else if (e.type === 'end') { for (const [i, q] of [523, 659, 784, 1047].entries()) K.bell(q, 0.08, i * 0.1); endT = 6; }
  }
  /* 걸은 거리와 무너진 물건은 매 프레임 스스로 본다. 안내가 그것을 묻는 동안에만 */
  const broken = () => { let n = 0; for (const p of pieces) if (p.disturbed || p.chunk || p.den && p.den.hide) n++; return n; };
  function watch() {
    const step = J.stepOf(save(), data), P = player.pos; if (!step || !playing) { last = null; return; }
    if (step.type === 'move') { if (last) { const d = Math.hypot(P.x - last[0], P.z - last[1]); if (d < 2) walked += d; } last = [P.x, P.z]; if (walked >= 1) { const n = Math.floor(walked); walked -= n; tell('move', undefined, n); } }
    else if (step.type === 'break' && ++tick % 10 === 0) { if (cell !== FieldView.awake) { cell = FieldView.awake; base = -1; } const n = broken(); if (base >= 0 && n > base) tell('break', undefined, n - base); base = n; }
  }

  /* ---------------- 들판 위의 표시: 진행 한 줄, 가방 단추, 가리키는 표시 ---------------- */
  const BAG = ['....ddddd....', '....d...d....', '..ddddddddd..', '.dwmmmmmmmsd.', '.dmmmmmmmmsd.', '.ddddddddddd.', 'ddwmmdwdmmsdd', 'dsdmmdddmmdsd', 'dsdmmmmmmmdsd', 'dsdmmmmmmsdsd', '.ddssssssssd.', '..ddddddddd..'];
  function bagArt(at: HTMLElement) {
    const n = U.dots(44), W = n + U.PAD * 2, c = document.createElement('canvas'), x = c.getContext('2d') as CanvasRenderingContext2D; c.width = c.height = W; c.className = 'hud-cv'; c.style.cssText = `width:${W * U.DOT}px;height:${W * U.DOT}px;margin:${-W * U.DOT / 2}px 0 0 ${-W * U.DOT / 2}px`;
    const img = x.createImageData(W, W); img.data.set(U.plate('bolt', n, { base: '#c9a063', deep: '#35241a' }).rgba); x.putImageData(img, 0, 0); const ink: Record<string, string> = { d: '#150a05', m: '#d08a3e', s: '#8f5424', w: '#ffe9b8' }, X = Math.floor(W / 2 - 6.5), Y = Math.floor(W / 2 - 6.5);
    BAG.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (ink[r[i]]) { x.fillStyle = ink[r[i]]; x.fillRect(X + i, Y + j, 1, 1); } }); at.appendChild(c);
  }
  function make() {
    const st = document.createElement('style'); st.textContent = CSS + skin(); document.head.appendChild(st); if (document.fonts) for (const f of ['700 18px JnTitle', '15px JnBody']) document.fonts.load(f, '가'); const box = K.ui().box as HTMLElement, add = (tag: string, id: string, html: string, at: HTMLElement) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; at.appendChild(e); return e; };
    const card = add('div', 'jn-card', '<button type="button" id="jn-line" class="hud-board"><b></b><span></span><em></em><i></i></button><button type="button" id="jn-skip" class="hud-board">건너<br>뛰기</button>', box), bag = add('button', 'jn-bag', '', box), mark = add('div', 'jn-mark', '<b></b><u></u>', box); (bag as HTMLButtonElement).type = 'button'; bag.setAttribute('aria-label', '가방 열기'); bagArt(bag); mark.setAttribute('aria-hidden', 'true');
const win = add('section', 'jn-win', '<div id="jn-in"><header><div id="jn-tabs" role="tablist"></div><button type="button" id="jn-x" data-do="close" aria-label="닫기"><i class="px px-x"></i></button></header><div id="jn-body"></div><p id="jn-note" role="status"></p></div>', document.body); win.className = 'hidden'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-label', '가방과 의뢰');
    const pause = add('button', 'jn-pause', '가방 · 의뢰', document.body) as HTMLButtonElement; pause.type = 'button'; pause.className = 'ghost-btn'; const after = get('shop-pause-btn'); after.parentNode!.insertBefore(pause, after.nextSibling); pause.addEventListener('click', () => open('bag'));
    ui = { card, bag, mark, win, line: get('jn-line'), skip: get('jn-skip'), title: card.querySelector('b') as HTMLElement, text: card.querySelector('span') as HTMLElement, num: card.querySelector('em') as HTMLElement, bar: card.querySelector('i') as HTMLElement, name: mark.querySelector('b') as HTMLElement, far: mark.querySelector('u') as HTMLElement };
    // 누르는 순간 연다. 손가락을 떼며 뒤따르는 click이 막 열린 창의 단추를 누르지 않게, 창은 그 손가락이 떨어진 뒤부터 듣는다
    const press = (e: HTMLElement, f: () => void) => { let t = -1e9; e.addEventListener('pointerdown', (v) => { v.preventDefault(); v.stopPropagation(); t = performance.now(); f(); }); e.addEventListener('click', () => { if (performance.now() - t > 700) f(); }); };
    press(bag, () => { if (playing) open('bag'); }); press(ui.line, () => { if (playing) open('quest'); }); press(ui.skip, () => { if (playing) skip(); });
    win.addEventListener('pointerdown', (e) => { armed = true; if (e.target === win) shut = true; }); win.addEventListener('click', (e) => { const fresh = !armed && e.detail > 0; if (fresh) return; if (e.target === win) { if (shut) close(); shut = false; return; } shut = false; const b = (e.target as HTMLElement).closest('button[data-do]') as HTMLButtonElement | null; if (b && !b.disabled) act(b.dataset.do as string, b.dataset.val || ''); });
  }
  let armed = false, shut = false;
  function skip() { J.skip(save()); keep(); FieldView.tell('안내를 건너뛰었다 · 의뢰 창에서 다시 볼 수 있다', 2.6); }
  function replay() { J.begin(save(), data); base = -1; walked = 0; endT = 0; keep(); }
  const count = (q: Quest) => { const i = J.goalOf(save(), q); return { i, n: J.gotOf(save(), q, i), of: q.goals[i].n }; };
  // 지금 보여 줄 한 줄: 안내, 따라가는 의뢰, 받을 의뢰의 차례
  function lineOf(): { title: string; text: string; num?: string; bar: number; skip?: boolean } | null {
    const s = save(), step = J.stepOf(s, data), key = IS_TOUCH ? '' : ' · J'; if (endT > 0) return { title: '첫 안내', text: STORY.guide.end, bar: 1 };
    if (step) return { title: `첫 안내 ${data.steps.indexOf(step) + 1}/${data.steps.length}` + (IS_TOUCH ? '' : ' · K 건너뛰기'), text: tip(step.id)[IS_TOUCH ? 'touch' : 'pc'], bar: s.guide.got / step.n, skip: true };
    const q = questOf(s.track), ready = data.quests.filter(o => J.phase(s, o) === 'ready');
    if (q && J.phase(s, q) === 'on') { const c = count(q); return { title: tale(q.id).title + key, text: fill(tale(q.id).goals[c.i]), num: `${c.n}/${c.of}`, bar: c.n / c.of }; }
    if (ready.length) return { title: tale(ready[0].id).title + key, text: home() ? '보상을 받자' : '마을로 돌아가 보상 받기', bar: 1 };
    const left = data.quests.filter(o => J.phase(s, o) === 'open').length; return left ? { title: '부탁판' + key, text: home() ? `받을 수 있는 의뢰 ${left}개` : `마을에 의뢰 ${left}개`, bar: 0 } : null;
  }
  let shown = '';
  function paint() {
    const u = ui!, l = lineOf(), id = l ? [l.title, l.text, l.num, Math.round(l.bar * 100), l.skip ? 1 : 0].join('|') : ''; if (id === shown) return; shown = id; u.card.classList.toggle('on', !!l); if (!l) return;
    u.title.textContent = l.title; u.text.textContent = l.text; u.num.textContent = l.num || ''; u.bar.style.width = Math.min(100, l.bar * 100) + '%'; u.card.classList.toggle('guide', !!l.skip); u.line.setAttribute('aria-label', `${l.title}, ${l.text} ${l.num || ''}. 의뢰 창 열기`);
  }
  const put = (e: HTMLElement, b: { x: number; y: number; w: number; h: number }) => { e.style.left = b.x + 'px'; e.style.top = b.y + 'px'; e.style.width = b.w + 'px'; e.style.height = b.h + 'px'; };
  function place(boss: boolean) {
    const u = ui!, L = HUD.L; if (!L) return; const talk = L.wide && IS_TOUCH && get('den-say').classList.contains('on'), id = [L.w, L.h, L.boss.x, L.boss.y, L.map.x, boss, talk].join(); if (id === seat) return; seat = id;
    const s = J.seats(L, IS_TOUCH), at = boss ? s.low : s.card; u.card.classList.toggle('off', !at || talk); if (at) put(u.card, at); u.bag.style.display = s.bag && !(s.away && (boss || talk)) ? '' : 'none'; if (s.bag) put(u.bag, s.bag);
  }
  /* 안내가 가리키는 곳. 화면 밖이면 그쪽 가장자리에 붙는다 */
  const PLACES: Record<string, number[]> = { stall: [F.STALL.x, 3.4, F.STALL.z], camp: [F.SPOTS[0].x, 2.4, F.SPOTS[0].z] }, _p = new THREE.Vector3();
  function point() {
    const u = ui!, step = J.stepOf(save(), data), to = step && step.at ? PLACES[step.at] : null, far = to ? Math.hypot(player.pos.x - to[0], player.pos.z - to[2]) : 0, on = !!to && far > 5; u.mark.classList.toggle('on', on); if (!on || !to || !step) return;
    const W = innerWidth, H = innerHeight, L = HUD.L, map = FieldView.map && FieldView.map.box, under = map ? map.y + map.h + 62 : 150; _p.set(to[0], to[1], to[2]).applyMatrix4(camera.matrixWorldInverse); const back = _p.z > 0, side = _p.x < 0 ? -1 : 1; _p.applyMatrix4(camera.projectionMatrix);
    let lo = IS_TOUCH && L.wide ? L.boss.x + 40 : 48, hi = IS_TOUCH && L.wide ? L.boss.x + L.boss.w - 40 : W - 48; const top = IS_TOUCH ? (L.wide ? L.boss.y + 98 : L.map.y + L.map.h + 62) : under, low = H * (L.wide ? 0.46 : 0.52); if (IS_TOUCH) for (const d of L.slots) if (d.y - d.d / 2 < Math.max(top, low)) { if (d.x > W / 2) hi = Math.min(hi, d.x - d.d / 2 - 34); else lo = Math.max(lo, d.x + d.d / 2 + 34); } // 단추를 덮지 않는다
    let x = (_p.x + 1) / 2 * W, y = (1 - _p.y) / 2 * H; const out = back || x < lo || x > hi; if (out) { x = side < 0 ? lo : hi; y = (top + low) / 2; } u.mark.className = 'on' + (out ? side < 0 ? ' left' : ' right' : '');
    const name = tip(step.id).at || ''; if (u.name.textContent !== name) u.name.textContent = name; const m = Math.round(far) + 'm'; if (u.far.textContent !== m) u.far.textContent = m; u.mark.style.transform = `translate(${x.toFixed(1)}px,${Math.max(top, Math.min(low, y)).toFixed(1)}px) translate(-50%,-100%)`;
  }
  // 지명 표시(가운데 x, 아래 y)가 진행 표시와 겹치면 그 아래로 내린다. 조준점까지 내려올 만큼이면 숨긴다(-1)
  function signAt(x: number, y: number) { if (!ui || !ui.card.classList.contains('on') || ui.card.classList.contains('off')) return y; const c = ui.card, l = c.offsetLeft - 38, r = c.offsetLeft + c.offsetWidth + 38, low = c.offsetTop + c.offsetHeight + 46; return x < l || x > r || y > low ? y : low > innerHeight / 2 - 16 ? -1 : low; }
  // field-view의 frame이 부른다
  function frame(dt: number) {
    if (!ui) return; watch(); if (playing && endT > 0) endT -= dt; if (flashT > 0) { flashT -= dt; } ui.card.classList.toggle('flash', flashT > 0); const boss = get('field-boss').classList.contains('on'); place(boss); paint(); point();
  }

  /* ---------------- 창 ---------------- */
  function open(tab?: string) {
    if (state.open || !FieldView.on || shop.open || !physReady) return; state.from = playing ? 'play' : 'pause'; state.open = true; state.tab = tab || state.tab; state.note = ''; armed = shut = false;
    playing = false; charging = false; charge = 0; touchJump = false; joyReset(); cleaveCancel(); document.body.classList.remove('playing'); pauseOverlay.classList.add('hidden'); if (document.pointerLockElement) document.exitPointerLock();
    ui!.win.classList.remove('hidden'); draw(true); get('jn-x').focus({ preventScroll: true });
  }
  // rest: 멈춤 화면으로 (Esc로 닫으면 브라우저가 마우스를 곧바로 다시 붙잡지 못한다)
  function close(rest?: boolean) {
    if (!state.open) return; state.open = false; ui!.win.classList.add('hidden'); if (rest || state.from === 'pause') { pauseOverlay.classList.remove('hidden'); return; }
    if (!loadout[craftSel]) craftSel = Math.max(0, loadout.findIndex(Boolean)); beginPlay(); pickCraft(craftSel);
  }
  const px = (k: string, z = 1) => `<i class="px px-${k}" style="width:${rows[k][0].length * z}px;height:${rows[k].length * z}px"></i>`;
  const mats = (m: Record<string, number>) => CR.MATS.filter((k: string) => m[k]).map((k: string) => `<span class="jn-gift" aria-label="${CR.CATS[k].name} ${m[k]}개">${px(k, 2)}<b>${m[k]}</b></span>`).join('');
  // 어디서 얻는지는 규칙(CR.drop)에 물어본다. 떨어뜨리는 것이 바뀌면 글도 따라 바뀐다
  function whence(cat: string) {
    const all = Object.keys(kinds).map(k => [k, CR.drop(k, null) as Record<string, number>] as const), one = all.filter(([, d]) => d[cat] && Object.keys(d).length === 1).map(([k, d]) => `${kinds[k].name} ${d[cat]}개`), lord = all.filter(([, d]) => d[cat] && Object.keys(d).length > 1).map(([k, d]) => `${kinds[k].name} ${d[cat]}개`);
    const crush = CR.drop('fox', cat)[cat] && !CR.drop('fox', null)[cat] ? [cat === 'stone' ? '돌로 깔아뭉갠 적' : '나무로 깔아뭉갠 적'] : []; return [...one, ...crush, ...lord].map(t => `<span>${esc(t)}</span>`).join('');
  }
  /* 가방: 왼쪽(폰 세로는 위)은 물건, 오른쪽은 고른 것 하나를 적은 쪽지 */
  function drawBag() {
    const s = shopSave(), own = typeof state.sel === 'number' ? CR.find(s, state.sel) : null; if (!own && !CR.MATS.includes(state.sel)) state.sel = (CR.find(s, s.slots[craftSel]) || s.spells[0] || { id: CR.MATS[0] }).id;
    const on = (v: unknown) => state.sel === v ? ' aria-pressed="true"' : ' aria-pressed="false"', medal = (id: number, n: number) => `<i class="jn-medal" data-medal="${id || 0}" data-px="${n}" data-on="${id && state.sel === id ? 1 : 0}"></i>`;
    return '<div class="jn-sack jn-roll"><h3>재료</h3><div class="jn-mats">' + CR.MATS.map((k: string) => `<button type="button" class="jn-mat" data-do="look" data-val="${k}"${on(k)} aria-label="${CR.CATS[k].name} ${s.mats[k]}개">${px(k, 3)}<b>${s.mats[k]}</b></button>`).join('')
      + '</div><h3>들고 나갈 마법</h3><div class="jn-belt">' + s.slots.map((id: number, i: number) => { const q = CR.find(s, id); return `<button type="button" data-do="pick" data-val="${q ? id : 0}"${q ? on(id) : ' disabled'} aria-label="${i + 1}번 칸 ${q ? esc(CR.nameOf(q)) : '빈 칸'}">${medal(q ? id : 0, 48)}<small>${i + 1}</small></button>`; }).join('')
      + `</div><h3>만든 마법 <small>${s.spells.length}/${CR.KEEP}</small></h3>` + (s.spells.length ? '<div class="jn-spells">' + s.spells.map((q: any) => { const slot = s.slots.indexOf(q.id); return `<button type="button" class="jn-spell" data-do="sel" data-val="${q.id}"${on(q.id)} aria-label="${esc(CR.nameOf(q))}${slot >= 0 ? `, ${slot + 1}번 칸` : ''}">${medal(q.id, 48)}${slot >= 0 ? `<small>${slot + 1}</small>` : ''}</button>`; }).join('') + `<span class="jn-spell jn-hole" aria-hidden="true">${medal(0, 48)}</span>`.repeat(CR.KEEP - s.spells.length) + '</div>' : '<p class="jn-bare">아직 만든 마법이 없다. 마을 공방에서 만들어 보자.</p>')
      + '</div>' + slip(s);
  }
  function slip(s: any) {
    const k = state.sel; if (typeof k === 'string') return `<aside class="jn-slip"><div class="jn-who"><span class="jn-face">${px(k, 3)}</span><div><h4>${CR.CATS[k].name}</h4><p>${s.mats[k]}개 있다</p></div></div><dl><dt>길에 넣으면</dt><dd>${esc(CR.CATS[k].path)}</dd><dt>끝에 넣으면</dt><dd>${esc(CR.CATS[k].end)}</dd><dt>얻는 곳</dt><dd>${whence(k)}</dd></dl><p class="jn-hint more">공방에서 마법 하나에 ${CR.MAKE}개씩 쓴다. 벼리기는 아무 재료나 ${CR.FORGE_COST}개.</p></aside>`;
    const q = CR.find(s, k), slot = s.slots.indexOf(k); return `<aside class="jn-slip"><div class="jn-who"><span class="jn-face"><i class="jn-medal" data-medal="${k}" data-px="56"></i></span><div><h4>${esc(CR.nameOf(q))}</h4><p>${esc(CR.partsOf(q))}</p></div></div><p class="jn-tell">${esc(CR.describe(q))}</p>`
      + (home() ? `<p class="jn-hint">${slot < 0 ? '끼울 칸을 고른다' : `${slot + 1}번 칸에 끼워 두었다`}</p><div class="jn-put">${[0, 1, 2, 3].map(i => `<button type="button" class="jn-btn${slot === i ? ' on' : ''}" data-do="equip" data-val="${i}" aria-pressed="${slot === i}" aria-label="${i + 1}번 칸에 끼우기">${i + 1}</button>`).join('')}<button type="button" class="jn-btn" data-do="unequip"${slot < 0 ? ' disabled' : ''}>빼기</button></div>` : `<p class="jn-hint">${slot < 0 ? '' : `${slot + 1}번 칸에 있다. `}칸은 마을에서 바꿀 수 있다.</p>`) + '</aside>';
  }
  /* 의뢰: 마을 게시판에 꽂힌 종이. 진행은 그림이 하나씩 채워진다 */
  const ORDER = { ready: 0, on: 1, open: 2, done: 3 }, FACE: Record<string, string> = { kill: 'fox', take: 'logs', fell: 'pillar', make: 'spell' }; let stamped = '';
  function drawQuests() {
    const s = save(), at = home(), list = data.quests.slice().sort((a, b) => ORDER[J.phase(s, a)] - ORDER[J.phase(s, b)]);
    return '<div class="jn-roll"><div class="jn-list">' + list.map(q => {
      const p = J.phase(s, q), t = tale(q.id), goals = p === 'done' ? '' : q.goals.map((g, i) => { const n = J.gotOf(s, q, i), full = n >= g.n; return `<div class="jn-goal${full ? ' full' : ''}"><span>${esc(fill(t.goals[i]))}</span><b>${p === 'open' ? g.n : n + '/' + g.n}</b>` + (g.n <= 8 ? `<div aria-hidden="true">${Array.from({ length: g.n }, (_, j) => `<span${j < n ? '' : ' class="no"'}>${px('t_' + g.type, 3)}</span>`).join('')}</div>` : '') + '</div>'; }).join('');
      const btn = p === 'done' ? '' : p === 'on' ? (s.track === q.id ? '<span class="jn-tag">화면에 띄우는 중</span>' : `<button type="button" class="jn-btn" data-do="follow" data-val="${q.id}">화면에 띄우기</button>`)
        : `<button type="button" class="jn-btn go" data-do="${p === 'open' ? 'accept' : 'claim'}" data-val="${q.id}"${at ? '' : ' disabled'}>${at ? (p === 'open' ? '받기' : '보상 받기') : p === 'open' ? '마을에서 받기' : '마을에서 보상 받기'}</button>`;
      return `<article class="jn-quest ${p}" data-id="${q.id}"><i class="px px-pin"></i><div class="jn-who"><span class="jn-face">${px(FACE[q.goals[0].type] || 'scroll', 3)}</span><div><h4>${esc(t.title)}</h4>${p === 'done' ? '' : `<p>${esc(fill(t.text))}</p>`}</div></div>`
        + (p === 'done' ? `<strong class="jn-stamp${stamped === q.id ? ' hit' : ''}">완료</strong>` : `${goals}<p class="jn-hint">${esc(fill(t.where))}</p><footer><div class="jn-pay"><small>보상</small>${mats(q.reward)}</div>${btn}</footer>`) + '</article>';
    }).join('') + `</div><div class="jn-again">${J.stepOf(s, data) ? '<button type="button" class="jn-btn" data-do="skip">첫 안내 건너뛰기</button>' : '<button type="button" class="jn-btn" data-do="replay">첫 안내 다시 보기</button>'}</div></div>`;
  }
  function draw(top?: boolean) {
    const body = get('jn-body'), roll = () => document.querySelector('.jn-roll') as HTMLElement | null, at = roll() ? roll()!.scrollTop : 0, n = home() ? data.quests.filter(q => J.phase(save(), q) === 'ready').length : 0; get('jn-in').className = state.tab; get('jn-tabs').innerHTML = [['bag', '가방', 'bag'], ['quest', '의뢰' + (n ? `<em aria-label="받을 보상 ${n}개">${n}</em>` : ''), 'scroll']].map(([k, t, i]) => `<button type="button" role="tab" data-do="tab" data-val="${k}" aria-selected="${state.tab === k}">${px(i, 2)}<span>${t}</span></button>`).join('');
    body.innerHTML = state.tab === 'bag' ? drawBag() : drawQuests(); body.querySelectorAll<HTMLElement>('[data-medal]').forEach(e => { const q = CR.find(shopSave(), +e.dataset.medal!); e.appendChild(HUD.medal(q, +e.dataset.px!, e.dataset.on === '1')); }); if (roll()) roll()!.scrollTop = top ? 0 : at; get('jn-note').textContent = state.note || (book.broken ? '지난 진행을 읽지 못해 새로 시작했다. 읽지 못한 저장은 지우지 않고 따로 남겨 두었다.' : book.ok ? '' : '이 브라우저에는 저장할 수 없다. 공방의 ‘옮기기’에서 코드를 복사해 두자.');
  }
  function act(what: string, val: string) {
    const s = save(), q = questOf(val), shopS = shopSave(); state.note = ''; let top = false; if (what !== 'claim') SFX.select();
    if (what === 'close') { close(); return; } if (what === 'tab') { top = state.tab !== val; state.tab = val; }
    else if (what === 'sel' || what === 'pick') state.sel = +val; else if (what === 'look') state.sel = val;
    else if (what === 'equip' && home()) { CR.equip(shopS, +val, state.sel); saveShop(); } else if (what === 'unequip' && home()) { if (CR.unequip(shopS, state.sel)) saveShop(); }
    else if (what === 'accept' && q && home() && J.accept(s, q)) { keep(); FieldView.accepted(q); state.note = `‘${tale(q.id).title}’ 의뢰를 받았다`; }
    else if (what === 'claim' && q && home()) { const pay = J.claim(s, q, data); if (pay) { CR.add(shopS.mats, pay); saveShop(); keep(); stamped = q.id; state.note = '보상을 받았다: ' + CR.listMats(pay); for (const [i, f] of [659, 880, 1319].entries()) K.bell(f, 0.08, i * 0.09); } } // 재료를 먼저 적는다: 두 저장 사이에 꺼져도 보상을 잃지 않는다
    else if (what === 'follow' && J.follow(s, val)) keep(); else if (what === 'skip') { J.skip(s); keep(); state.note = '첫 안내를 건너뛰었다'; } else if (what === 'replay') { replay(); close(); return; }
draw(top); stamped = ''; // 다시 그려도 키보드 초점이 있던 단추로 돌아간다
    const f = document.querySelector<HTMLElement>(`#jn-win [data-do="${what}"][data-val="${val}"]`); if (f) f.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', (e) => {
    if (!FieldView.on || e.repeat || shop.open) return; if (state.open) { if (e.code === 'Escape') { e.preventDefault(); close(true); } else if (e.code === 'KeyB' || e.code === 'KeyI' || e.code === 'KeyJ') { const tab = e.code === 'KeyJ' ? 'quest' : 'bag'; if (state.tab === tab) close(); else act('tab', tab); } else if (e.code === 'Tab') trap(e); return; }
    if (!playing) return; if (e.code === 'KeyB' || e.code === 'KeyI') open('bag'); else if (e.code === 'KeyJ') open('quest'); else if (e.code === 'KeyK' && J.stepOf(save(), data)) skip();
  });
  function trap(e: KeyboardEvent) { const l = [...document.querySelectorAll<HTMLElement>('#jn-win button:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLElement), at = e.shiftKey ? 0 : l.length - 1; if (i < 0 || i === at) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } }

  /* ---------------- 본편과 field-view.ts가 부르는 것 ---------------- */
  function enter() { if (!ui) make(); seat = shown = ''; last = null; base = -1; walked = 0; endT = 0; if (save().guide.state === 'new') { J.begin(save(), data); keep(); } }
  function leave() { if (state.open) { state.open = false; ui!.win.classList.add('hidden'); } }
  // 공방이 열릴 때: 안내가 마법 만들기를 기다리고 있으면 무엇을 누를지 알려 준다
  function shopHint() { const step = J.stepOf(save(), data); if (step && step.type === 'make') { shop.tab = 'mix'; shop.note = tip(step.id).shop || ''; } }
  const ids = () => shopSave().spells.map((q: { id: number }) => q.id), pack = () => J.pack(save(), ids());
  // 코드로 공방을 바꾼 바로 뒤에 부른다. 진행이 담기지 않은 옛 코드면 지금 진행을 그대로 둔다
  function load(more: unknown) { const s = J.unpack(more, ids()); if (s) book.save = s; else J.unlink(save()); book.broken = false; keep(); return !!s; }
  const guiding = () => !!J.stepOf(save(), data);

  /* ---------------- 가죽, 안감, 나무판, 종이: 도트로 찍어 아홉 조각으로 늘여 쓴다 ---------------- */
  function skin() {
    const Z = 4, sheet = (w: number, h: number, at: (i: number, j: number) => string) => { const c = document.createElement('canvas'), x = c.getContext('2d') as CanvasRenderingContext2D; c.width = w * Z; c.height = h * Z; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = at(i, j); if (q) { x.fillStyle = q; x.fillRect(i * Z, j * Z, Z, Z); } } return `url(${c.toDataURL()})`; };
    const rnd = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
    // 모서리를 깎은 네모의 가장자리에서 몇 도트 안쪽인가. up: 빛을 받는 위와 왼쪽
    const frame = (n: number, cut: number, at: (d: number, up: boolean, i: number, j: number) => string) => sheet(n, n, (i, j) => { const a = Math.min(i, n - 1 - i), b = Math.min(j, n - 1 - j), d = Math.min(a, b, a + b - cut); return d < 0 ? '' : at(d, i + j < n - 1, i, j); });
    const DARK = '#1c0f0a', hide = (i: number, j: number) => { const v = rnd(i, j); return v > 0.86 ? '#8a5530' : v < 0.16 ? '#683a1e' : '#774626'; };
    const leather = frame(24, 2, (d, up, i, j) => d === 0 ? DARK : d === 1 ? (up ? '#b97d47' : '#4a2814') : d === 4 && (Math.min(i, 23 - i) > Math.min(j, 23 - j) ? i : j) % 4 < 2 ? '#e9c784' : d === 7 ? '#3a1e0f' : hide(i, j));
    const beam = frame(24, 1, (d, up, i, j) => d === 0 || d === 7 ? DARK : d === 1 ? (up ? '#c08a4c' : '#5b371b') : d === 6 ? '#5b371b' : rnd(Math.min(i, 23 - i) > Math.min(j, 23 - j) ? j : i, 3) > 0.6 ? '#8a5a2e' : '#976635');
    const planks = sheet(64, 32, (i, j) => { const k = j >> 4, y = j & 15, x = (i + k * 27) & 63; return y === 15 || x === 0 ? '#3b2210' : y === 0 ? '#80522a' : (x === 3 || x === 60) && y === 7 ? '#2a170b' : rnd(x >> 3, y + k * 20) > 0.72 ? '#5e3a1c' : '#6b4422'; });
    const STAR = ['..x..', '..x..', 'xxoxx', '..x..', '..x..'], MOON = ['..xx.', '.xx..', '.xx..', '.xxx.', '..xxx'], marks: [string[], number, number][] = [[STAR, 6, 5], [MOON, 29, 21]], lone = [[21, 11], [40, 7], [14, 27], [45, 33], [4, 40], [25, 41]];
    const lining = sheet(48, 48, (i, j) => { for (const [m, x, y] of marks) { const q = m[j - y] && m[j - y][i - x]; if (q === 'x') return '#8f7a3e'; if (q === 'o') return '#e2c25e'; } return lone.some(([x, y]) => x === i && y === j) ? '#7f86b8' : (i + j) % 2 && rnd(i, j) > 0.5 ? '#1e2857' : '#1a234d'; });
    // 종이: 가장자리가 조금씩 뜯겨 있다
    const TEAR = [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0], paper = sheet(32, 32, (i, j) => { const e = [j - TEAR[i & 15], 30 - j - TEAR[(i + 5) & 15], i - TEAR[(j + 9) & 15], 31 - i - TEAR[(j + 3) & 15]], d = Math.min(...e, Math.min(i, 31 - i) + Math.min(j, 30 - j) - 2), low = Math.min(j - 1 - TEAR[i & 15], 31 - j - TEAR[(i + 5) & 15], e[2], e[3]); return d < 0 ? (low >= 0 ? 'rgba(12,6,3,.55)' : '') : d === 0 ? '#6e4720' : d === 1 ? '#c79b58' : d === 2 && rnd(i, j) > 0.4 ? '#d6af6c' : rnd(i, j) > 0.94 ? '#dab573' : '#e2c081'; });
    const key = (hi: string, lo: string, up1: string, up2: string) => frame(12, 1, (d, up, i, j) => d === 0 ? DARK : d === 1 ? (j < 6 ? hi : lo) : j < 6 ? up1 : up2), hole = (rim: string[]) => frame(12, 1, (d, up) => d === 0 ? DARK : d === 1 ? rim[up ? 0 : 1] : d === 2 ? rim[up ? 2 : 3] : '#121a3d');
    const set = (sel: string, img: string, slice: number, w: number, how: string) => `${sel} { border: ${w}px solid transparent; border-image: ${img} ${slice * Z} fill / ${w}px ${how}; }\n`;
    const art = (k: string) => { const r = rows[k]; const c = document.createElement('canvas'), x = c.getContext('2d') as CanvasRenderingContext2D; c.width = r[0].length; c.height = r.length; r.forEach((l, j) => [...l].forEach((q, i) => { if (ink[q]) { x.fillStyle = ink[q]; x.fillRect(i, j, 1, 1); } })); return `.px-${k} { background-image: url(${c.toDataURL()}); }`; };
    return `@font-face { font-family: JnTitle; font-weight: 700; src: url(data:font/woff2;base64,${TITLE}) format('woff2'); } @font-face { font-family: JnBody; src: url(data:font/woff2;base64,${BODY}) format('woff2'); }\n` + Object.keys(rows).map(art).join('\n')
      + set('\n#jn-in', leather, 8, 12, 'round') + set('#jn-in.quest', beam, 8, 12, 'round') + `#jn-body { background: ${lining} 0 0 / 72px; } .quest #jn-body { background: ${planks} 0 0 / 96px; }\n` + set('.jn-belt', leather, 8, 12, 'round') + set('.jn-slip, .jn-quest', paper, 8, 12, 'round')
      + set('.jn-mat', hole(['#0a0f28', '#4a5aa6', '#0e1533', '#1b2656']), 3, 4.5, 'stretch') + set('.jn-mat[aria-pressed=true]', hole(['#fff0c4', '#c98f3e', '#e3ac4e', '#83541f']), 3, 4.5, 'stretch')
      + set('#jn-win .jn-btn, #jn-x, #jn-tabs button', key('#b97d47', '#43230f', '#7d4a27', '#6b3d1f'), 2, 3, 'stretch') + set('#jn-win .jn-btn.go, #jn-win .jn-btn.on, #jn-tabs button[aria-selected=true]', key('#fff3cd', '#9a6424', '#f4c86c', '#e0a546'), 2, 3, 'stretch') + set('#jn-win .jn-btn:disabled', key('#c9a162', '#b48a4c', '#cfa865', '#c89f5c'), 2, 3, 'stretch');
  }

  const CSS = `
  #jn-card { position: absolute; z-index: 1; display: none; box-sizing: border-box; gap: 8px; transition: opacity .15s; } #jn-card.on { display: flex; } #jn-card.off { opacity: 0; visibility: hidden; }
  #jn-card button { font-family: inherit; cursor: pointer; pointer-events: auto; touch-action: none; -webkit-tap-highlight-color: transparent; border-width: 6px; color: #ffeccb; } #jn-card.flash #jn-line { box-shadow: 0 0 14px 1px #ffd98a; }
  #jn-line { position: relative; flex: 1; min-width: 0; height: 100%; padding: 0 5px 2px; text-align: left; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 6px; align-content: center; } #jn-line b, #jn-line span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #jn-line b { grid-column: 1 / 3; font-size: 11px; line-height: 13px; color: #ffd98a; font-weight: 800; } #jn-line span { font-size: 13px; line-height: 17px; font-weight: 800; letter-spacing: -.02em; } #jn-line em { font-style: normal; font-size: 13px; line-height: 17px; font-weight: 800; font-variant-numeric: tabular-nums; } #jn-line i { position: absolute; left: 0; bottom: -1px; height: 3px; max-width: 100%; background: #9be27a; transition: width .2s; } #jn-card.guide #jn-line i { background: #7cc6ff; }
  #jn-skip { display: none; flex: 0 0 44px; height: 100%; padding: 0; font-size: 11px; line-height: 13px; font-weight: 800; } body.touch #jn-card.guide #jn-skip { display: block; } body.touch #jn-card.guide #jn-line b { display: none; } body.touch #jn-card.guide #jn-line span { white-space: normal; font-size: 12.5px; line-height: 15px; word-break: keep-all; }
  #jn-bag { position: absolute; z-index: 1; padding: 0; border: 0; background: none; pointer-events: auto; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; } #jn-bag:active .hud-cv { transform: scale(.93); }
  #jn-mark { position: absolute; left: 0; top: 0; z-index: 0; opacity: 0; text-align: center; white-space: nowrap; font-size: 13px; color: #fff3da; text-shadow: 0 1px 2px #000, 0 0 6px #000; } #jn-mark.on { opacity: 1; } #jn-mark u { display: block; font-size: 11px; font-weight: 800; text-decoration: none; color: #a9dcff; } #jn-mark::after { content: ''; display: block; width: 0; height: 0; margin: 3px auto 0; border: 8px solid transparent; border-top: 11px solid #7cc6ff; border-bottom: 0; filter: drop-shadow(0 0 1px #10202e) drop-shadow(0 0 1px #10202e); } #jn-mark.left::after { border: 8px solid transparent; border-right: 11px solid #7cc6ff; border-left: 0; } #jn-mark.right::after { border: 8px solid transparent; border-left: 11px solid #7cc6ff; border-right: 0; }
  #jn-pause { display: none; } body.field #jn-pause { display: inline-block; }
  body:not(.touch) #jn-line span, body:not(.touch) #jn-line em { font-size: 14px; }
  #jn-win { position: fixed; inset: 0; z-index: 23; display: flex; align-items: center; justify-content: center; background: rgba(10,6,4,.6); padding: calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left)); word-break: keep-all; font: 15px/20px JnBody, sans-serif; color: #ffeccb; text-align: left; } #jn-win.hidden { display: none; }
  #jn-win * { box-sizing: border-box; } #jn-win p, #jn-win h3, #jn-win h4, #jn-win dl, #jn-win dd { margin: 0; } #jn-win button { padding: 0; border-radius: 0; background: none; box-shadow: none; color: inherit; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; } #jn-win button:disabled { cursor: default; } #jn-win button:focus-visible { outline: 3px solid #9fd0ff; outline-offset: 1px; }
  #jn-win h3, #jn-win h4, #jn-win .jn-btn, #jn-tabs button, #jn-win b, #jn-win small, .jn-stamp { font-family: JnTitle, sans-serif; font-weight: 700; }
  .px { display: inline-block; flex: none; background: center / 100% 100% no-repeat; image-rendering: pixelated; }
  #jn-in { width: 100%; max-width: 860px; height: 100%; max-height: 640px; display: flex; flex-direction: column; image-rendering: pixelated; } @media (orientation: portrait) { #jn-in { max-height: 860px; } }
  #jn-in header { display: flex; align-items: center; gap: 8px; padding: 0 0 8px; background: #774626; } .quest header { background: #976635 !important; } #jn-tabs { flex: 1; display: flex; gap: 6px; }
  #jn-tabs button { flex: 0 1 138px; min-height: 46px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 18px; line-height: 22px; color: #ecd2a0; } #jn-tabs button[aria-selected=true] { color: #3b1d0a; } #jn-tabs span { display: flex; align-items: center; } #jn-tabs em { min-width: 21px; margin-left: 6px; padding: 0 5px; font-style: normal; font-size: 12px; line-height: 21px; text-align: center; color: #fff; background: #a32018; }
  #jn-x { width: 48px; height: 46px; display: flex; align-items: center; justify-content: center; } #jn-x .px { width: 16px; height: 16px; }
  #jn-body { flex: 1; min-height: 0; display: flex; box-shadow: inset 0 0 0 3px #1c0f0a, inset 0 9px 0 -3px rgba(5,4,14,.45); } .jn-roll { flex: 1; min-width: 0; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
  #jn-note:not(:empty) { padding: 8px 4px 0; color: #ffe08a; background: #774626; } .quest #jn-note { background: #976635; color: #fff3cd; }
  .jn-sack { padding: 12px 14px 14px; } .jn-sack h3 { font-size: 18px; line-height: 22px; color: #ffe2a0; text-shadow: 0 0 3px #1a234d, 0 0 3px #1a234d, 0 0 3px #1a234d; } .jn-sack h3:not(:first-child) { margin-top: 14px !important; } .jn-sack h3 small { margin-left: 4px; font-size: 12px; color: #aeb6e0; } .jn-bare { padding-top: 8px; color: #c9cff0; }
  .jn-mats { display: grid; grid-template-columns: repeat(4, minmax(0, 76px)); gap: 8px; margin-top: 8px; } .jn-mat { position: relative; height: 72px; display: flex; align-items: center; justify-content: center; } .jn-mat .px { margin: -8px 0 0 -6px; } .jn-mat b { position: absolute; right: 2px; bottom: 0; font-size: 18px; line-height: 20px; color: #fff; text-shadow: 1.5px 0 #121a3d, -1.5px 0 #121a3d, 0 1.5px #121a3d, 0 -1.5px #121a3d; }
  .jn-medal { position: absolute; inset: 0; } #jn-win .hud-cv { transition: none; } .jn-belt { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: 328px; margin: 8px -4px 0; } .jn-belt button, .jn-spell { position: relative; height: 60px; border: 0; } .jn-belt small, .jn-spell small { position: absolute; left: calc(50% + 8px); bottom: 1px; min-width: 18px; font-size: 12px; line-height: 18px; text-align: center; color: #ffe9b8; background: #1c0f0a; } .jn-belt button:active .hud-cv, .jn-spell:active .hud-cv, .jn-mat:active .px { transform: scale(.93); }
  .jn-hole { opacity: .3; } .jn-spells { display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 4px; margin: 6px -4px 0; }
  .jn-slip, .jn-quest { position: relative; color: #3b2110; -webkit-text-stroke: .35px; } .jn-slip { flex: 0 0 44%; max-width: 360px; align-self: flex-start; max-height: calc(100% - 20px); margin: 10px 10px 10px 0; padding: 2px 6px 4px; overflow: hidden auto; } .jn-who { display: flex; align-items: center; gap: 12px; } .jn-who > div { flex: 1; min-width: 0; } .jn-who h4 { font-size: 18px; line-height: 22px; color: #3b1d0a; } .jn-face { position: relative; flex: none; width: 60px; height: 60px; display: flex; align-items: center; justify-content: center; }
  .jn-slip .jn-who p { color: #5b3516; } .jn-tell { padding-top: 8px; } .jn-hint { padding-top: 8px; color: #5b3516; } .jn-slip dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; padding-top: 8px; } .jn-slip dt { color: #5b3516; white-space: nowrap; } .jn-slip dd span { display: block; }
  #jn-win .jn-btn { min-height: 46px; padding: 2px 14px; font-size: 18px; line-height: 20px; color: #ffe9c0; } #jn-win .jn-btn.go, #jn-win .jn-btn.on { color: #3b1d0a; } #jn-win .jn-btn:disabled { color: #7d5a30; } #jn-win .jn-btn:not(:disabled):active { transform: translateY(2px); } .jn-put { display: grid; grid-template-columns: repeat(4, minmax(44px, 1fr)) minmax(60px, 1.4fr); gap: 5px; padding-top: 6px; } #jn-win .jn-put .jn-btn { padding: 2px 0; }
  .jn-list { display: grid; gap: 18px 14px; padding: 18px 14px 4px; } .jn-quest { display: flex; flex-direction: column; min-width: 0; padding: 4px 6px 3px; } .jn-quest > .px-pin { position: absolute; left: calc(50% - 10px); top: -21px; width: 21px; height: 21px; } .jn-quest .jn-who { align-items: flex-start; } .jn-quest .jn-who p { padding-top: 3px; }
  .jn-goal { display: grid; grid-template-columns: 1fr auto; gap: 5px 8px; padding-top: 9px; } .jn-goal b { font-size: 18px; } .jn-goal > div { grid-column: 1 / 3; display: flex; flex-wrap: wrap; gap: 6px; } .jn-goal > div span { height: 24px; } .jn-goal .no { opacity: .26; filter: grayscale(1); } .jn-goal.full b { color: #2f6b22; }
  .jn-quest footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 8px; } .jn-pay { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 2px 10px; } .jn-pay small { flex: 0 0 100%; font-size: 12px; line-height: 16px; color: #5b3516; } .jn-gift { display: inline-flex; align-items: flex-end; } .jn-gift b { margin-left: 1px; font-size: 18px; line-height: 18px; } .jn-tag { padding-bottom: 6px; color: #5b3516; text-align: right; }
  .jn-quest.done { align-self: start; } .jn-quest.done .jn-who { align-items: center; padding-right: 86px; opacity: .5; } .jn-stamp { position: absolute; right: 10px; top: 14px; padding: 5px 9px 7px; font-size: 24px; line-height: 26px; color: #b3271c; border: 4.5px double #b3271c; transform: rotate(-9deg); opacity: .88; } .jn-stamp.hit { animation: jn-stamp .24s cubic-bezier(.3,0,.6,1); } @keyframes jn-stamp { from { transform: rotate(-2deg) scale(2.1); opacity: 0; } 70% { transform: rotate(-9deg) scale(.94); opacity: 1; } } @media (prefers-reduced-motion: reduce) { .jn-stamp.hit { animation: none; } }
  .jn-again { padding: 12px 14px 16px; text-align: center; } @media (min-width: 620px) { .jn-list { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
  @media (orientation: portrait) and (max-width: 700px) { .bag #jn-body { flex-direction: column; } .jn-slip { flex: 0 0 auto; max-width: none; max-height: 58%; min-height: 226px; margin: 0 8px 8px; align-self: stretch; } }
  @media (max-width: 359px), (orientation: landscape) and (max-width: 700px) { .jn-put { grid-template-columns: repeat(4, 1fr); } .jn-put [data-do=unequip] { grid-column: 1 / 5; } .jn-quest.done .jn-face { display: none; } .jn-quest.done { min-height: 80px; justify-content: center; } }
  @media (orientation: landscape) and (max-width: 700px) { .jn-slip { flex-basis: 47%; } .jn-slip .jn-face, .jn-slip .jn-tell + .jn-hint:has(+ .jn-put) { display: none; } }
  @media (max-height: 600px) { .jn-slip .jn-hint.more { display: none; } .jn-sack { padding-top: 8px; } .jn-sack h3:not(:first-child) { margin-top: 8px !important; } .jn-mats, .jn-belt { margin-top: 4px; } .jn-mat { height: 62px; } #jn-in header { padding-bottom: 5px; } }
  `;
  return Object.assign(state, { tell, frame, show: open, close, enter, leave, shopHint, pack, load, guiding, lineOf, signAt });
})();
export default Journey;
