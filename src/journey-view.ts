/* 들판의 가방 · 의뢰 · 첫 안내 화면. 규칙은 journey-rules.ts, 의뢰는 quests.json, 안내는 guide.json, 이야기 문구는 story.json
   본편과 field-view.ts는 일어난 일을 Journey.tell로 알리기만 한다. 창을 여는 동안 세계가 멈춘다 (공방처럼 playing을 끈다) */
import J from './journey-rules.ts';
import type { Data, News, Quest, Save } from './journey-rules.ts';
import QUESTS from './quests.json';
import GUIDE from './guide.json';
import STORY from './story.json';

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
  const state = { open: false, tab: 'bag', from: 'play', sel: 0, note: '', book, data, save };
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
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); const box = K.ui().box as HTMLElement, add = (tag: string, id: string, html: string, at: HTMLElement) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; at.appendChild(e); return e; };
    const card = add('div', 'jn-card', '<button type="button" id="jn-line" class="hud-board"><b></b><span></span><em></em><i></i></button><button type="button" id="jn-skip" class="hud-board">건너<br>뛰기</button>', box), bag = add('button', 'jn-bag', '', box), mark = add('div', 'jn-mark', '<b></b><u></u>', box); (bag as HTMLButtonElement).type = 'button'; bag.setAttribute('aria-label', '가방 열기'); bagArt(bag); mark.setAttribute('aria-hidden', 'true');
    const win = add('section', 'jn-win', '<div id="jn-in" class="hud-board"><header><div id="jn-tabs" role="tablist"></div><button type="button" id="jn-x" data-do="close" aria-label="닫기">✕</button></header><div id="jn-body"></div><p id="jn-note" role="status"></p></div>', document.body); win.className = 'hidden'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-label', '가방과 의뢰');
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
  const dot = (r: { prop: string }) => { const e = CR.PROPS[r.prop].els.map((k: string) => CR.ELEMENTS[k].css); return 'background:' + (e[1] ? `linear-gradient(135deg,${e[0]} 50%,${e[1]} 50%)` : e[0]); };
  const mats = (m: Record<string, number>) => CR.MATS.filter((k: string) => m[k]).map((k: string) => `<em style="--c:${CR.CATS[k].css}">${CR.CATS[k].name} ${m[k]}</em>`).join('');
  // 어디서 얻는지는 규칙(CR.drop)에 물어본다. 떨어뜨리는 것이 바뀌면 글도 따라 바뀐다
  function whence(cat: string) {
    const all = Object.keys(kinds).map(k => [k, CR.drop(k, null) as Record<string, number>] as const), one = all.filter(([, d]) => d[cat] && Object.keys(d).length === 1).map(([k, d]) => `${kinds[k].name} ${d[cat]}개`), lord = all.filter(([, d]) => d[cat] && Object.keys(d).length > 1).map(([k, d]) => `${kinds[k].name} ${d[cat]}개`);
    const crush = CR.drop('fox', cat)[cat] && !CR.drop('fox', null)[cat] ? [cat === 'stone' ? '돌로 깔아뭉갠 적' : '나무로 깔아뭉갠 적'] : []; return [...one, ...crush, ...lord].map(t => `<span>${esc(t)}</span>`).join(' · ');
  }
  function drawBag() {
    const s = shopSave(), at = home(); return `<div class="jn-two"><div><h3>재료</h3><p class="jn-hint">공방에서 마법의 ‘길’이나 ‘끝’에 ${CR.MAKE}개를 넣으면 아래 힘이 붙는다. 벼리기에는 아무 재료나 ${CR.FORGE_COST}개.</p>`
      + CR.MATS.map((k: string) => `<div class="jn-mat" style="--c:${CR.CATS[k].css}"><b>${CR.CATS[k].name}<strong>${s.mats[k]}</strong></b><p><u>길</u>${esc(CR.CATS[k].path)}</p><p><u>끝</u>${esc(CR.CATS[k].end)}</p><p><u>얻기</u><q>${whence(k)}</q></p></div>`).join('')
      + `</div><div><h3>들판에 가져온 네 칸</h3><div class="jn-slots">`
      + s.slots.map((id: number, i: number) => { const q = CR.find(s, id); return `<button type="button" data-do="pick" data-val="${id || 0}"${q ? '' : ' class="none"'} aria-label="${i + 1}번 칸 ${q ? esc(CR.nameOf(q)) : '빈 칸'}"><small>${i + 1}</small><i style="${q ? dot(q) : ''}"></i><span>${q ? esc(CR.nameOf(q)) : '빈 칸'}</span></button>`; }).join('')
      + `</div><h3>만든 마법 <small>${s.spells.length}/${CR.KEEP}</small></h3>` + (s.spells.map((q: any) => {
        const on = state.sel === q.id, slot = s.slots.indexOf(q.id); return `<div class="jn-spell${on ? ' on' : ''}"><button type="button" data-do="sel" data-val="${q.id}" aria-expanded="${on}"><i style="${dot(q)}"></i><span><b>${esc(CR.nameOf(q))}</b><small>${esc(CR.partsOf(q))}</small></span>${slot >= 0 ? `<u>${slot + 1}번 칸</u>` : ''}</button>`
          + (on ? `<div><p>${esc(CR.describe(q))}</p>` + (at ? `<div class="jn-put">${[0, 1, 2, 3].map(i => `<button type="button" class="jn-btn${slot === i ? ' on' : ''}" data-do="equip" data-val="${i}" aria-pressed="${slot === i}" aria-label="${i + 1}번 칸에 끼우기">${i + 1}</button>`).join('')}<button type="button" class="jn-btn" data-do="unequip"${slot < 0 ? ' disabled' : ''}>빼기</button></div>` : '<p class="jn-hint">칸은 마을에서 바꿀 수 있다.</p>') + '</div>' : '') + '</div>';
      }).join('') || '<p class="jn-hint">아직 만든 마법이 없다. 마을 공방에서 만들어 보자.</p>') + '</div></div>';
  }
  const ORDER = { ready: 0, on: 1, open: 2, done: 3 };
  function drawQuests() {
    const s = save(), at = home(), list = data.quests.slice().sort((a, b) => ORDER[J.phase(s, a)] - ORDER[J.phase(s, b)]);
    return '<div class="jn-list">' + list.map(q => {
      const p = J.phase(s, q), t = tale(q.id), bars = p === 'done' ? '' : q.goals.map((g, i) => { const n = J.gotOf(s, q, i); return `<div class="jn-goal${n >= g.n ? ' full' : ''}"><span>${esc(fill(t.goals[i]))}</span><b>${p === 'open' ? g.n : n + '/' + g.n}</b><i><u style="width:${n / g.n * 100}%"></u></i></div>`; }).join('');
      const btn = p === 'done' ? '<span class="jn-tag">마친 의뢰</span>' : p === 'on' ? (s.track === q.id ? '<span class="jn-tag">화면에 띄우는 중</span>' : `<button type="button" class="jn-btn" data-do="follow" data-val="${q.id}">화면에 띄우기</button>`)
        : `<button type="button" class="jn-btn go" data-do="${p === 'open' ? 'accept' : 'claim'}" data-val="${q.id}"${at ? '' : ' disabled'}>${at ? (p === 'open' ? '받기' : '보상 받기') : p === 'open' ? '마을에서 받기' : '마을에서 보상 받기'}</button>`;
      return `<article class="jn-quest ${p}" data-id="${q.id}"><h3>${esc(t.title)}</h3>` + (p === 'done' ? '' : `<p>${esc(fill(t.text))}</p>${bars}<p class="jn-hint">${esc(fill(t.where))}</p>`) + `<footer><div class="jn-pay"><small>보상</small>${mats(q.reward)}</div>${btn}</footer></article>`;
    }).join('') + `</div><div class="jn-again">${J.stepOf(s, data) ? '<button type="button" class="jn-btn" data-do="skip">첫 안내 건너뛰기</button>' : '<button type="button" class="jn-btn" data-do="replay">첫 안내 다시 보기</button>'}</div>`;
  }
  function draw(top?: boolean) {
    const body = get('jn-body'), at = body.scrollTop, n = home() ? data.quests.filter(q => J.phase(save(), q) === 'ready').length : 0; get('jn-tabs').innerHTML = [['bag', '가방'], ['quest', '의뢰' + (n ? `<em aria-label="받을 보상 ${n}개">${n}</em>` : '')]].map(([k, t]) => `<button type="button" role="tab" data-do="tab" data-val="${k}" aria-selected="${state.tab === k}">${t}</button>`).join('');
    body.innerHTML = state.tab === 'bag' ? drawBag() : drawQuests(); body.scrollTop = top ? 0 : at; get('jn-note').textContent = state.note || (book.broken ? '지난 진행을 읽지 못해 새로 시작했다. 읽지 못한 저장은 지우지 않고 따로 남겨 두었다.' : book.ok ? '' : '이 브라우저에는 저장할 수 없다. 공방의 ‘옮기기’에서 코드를 복사해 두자.');
  }
  function act(what: string, val: string) {
    const s = save(), q = questOf(val), shopS = shopSave(); state.note = ''; let top = false; if (what !== 'claim') SFX.select();
    if (what === 'close') { close(); return; } if (what === 'tab') { top = state.tab !== val; state.tab = val; }
    else if (what === 'sel') state.sel = state.sel === +val ? 0 : +val; else if (what === 'pick') { if (+val) state.sel = +val; }
    else if (what === 'equip' && home()) { CR.equip(shopS, +val, state.sel); saveShop(); } else if (what === 'unequip' && home()) { if (CR.unequip(shopS, state.sel)) saveShop(); }
    else if (what === 'accept' && q && home() && J.accept(s, q)) { keep(); FieldView.accepted(q); state.note = `‘${tale(q.id).title}’ 의뢰를 받았다`; }
    else if (what === 'claim' && q && home()) { const pay = J.claim(s, q, data); if (pay) { CR.add(shopS.mats, pay); saveShop(); keep(); state.note = '보상을 받았다: ' + CR.listMats(pay); for (const [i, f] of [659, 880, 1319].entries()) K.bell(f, 0.08, i * 0.09); } } // 재료를 먼저 적는다: 두 저장 사이에 꺼져도 보상을 잃지 않는다
    else if (what === 'follow' && J.follow(s, val)) keep(); else if (what === 'skip') { J.skip(s); keep(); state.note = '첫 안내를 건너뛰었다'; } else if (what === 'replay') { replay(); close(); return; }
    draw(top); if (what === 'pick' && +val) { const e = document.querySelector('.jn-spell.on'); if (e) e.scrollIntoView({ block: 'nearest' }); } // 다시 그려도 키보드 초점이 있던 단추로 돌아간다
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

  const CSS = `
  #jn-card { position: absolute; z-index: 1; display: none; box-sizing: border-box; gap: 8px; transition: opacity .15s; } #jn-card.on { display: flex; } #jn-card.off { opacity: 0; visibility: hidden; }
  #jn-card button { font-family: inherit; cursor: pointer; pointer-events: auto; touch-action: none; -webkit-tap-highlight-color: transparent; border-width: 6px; color: #ffeccb; } #jn-card.flash #jn-line { box-shadow: 0 0 14px 1px #ffd98a; }
  #jn-line { position: relative; flex: 1; min-width: 0; height: 100%; padding: 0 5px 2px; text-align: left; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 6px; align-content: center; } #jn-line b, #jn-line span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #jn-line b { grid-column: 1 / 3; font-size: 11px; line-height: 13px; color: #ffd98a; font-weight: 800; } #jn-line span { font-size: 13px; line-height: 17px; font-weight: 800; letter-spacing: -.02em; } #jn-line em { font-style: normal; font-size: 13px; line-height: 17px; font-weight: 800; font-variant-numeric: tabular-nums; } #jn-line i { position: absolute; left: 0; bottom: -1px; height: 3px; max-width: 100%; background: #9be27a; transition: width .2s; } #jn-card.guide #jn-line i { background: #7cc6ff; }
  #jn-skip { display: none; flex: 0 0 44px; height: 100%; padding: 0; font-size: 11px; line-height: 13px; font-weight: 800; } body.touch #jn-card.guide #jn-skip { display: block; } body.touch #jn-card.guide #jn-line b { display: none; } body.touch #jn-card.guide #jn-line span { white-space: normal; font-size: 12.5px; line-height: 15px; word-break: keep-all; }
  #jn-bag { position: absolute; z-index: 1; padding: 0; border: 0; background: none; pointer-events: auto; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; } #jn-bag:active .hud-cv { transform: scale(.93); }
  #jn-mark { position: absolute; left: 0; top: 0; z-index: 0; opacity: 0; text-align: center; white-space: nowrap; font-size: 13px; color: #fff3da; text-shadow: 0 1px 2px #000, 0 0 6px #000; } #jn-mark.on { opacity: 1; } #jn-mark u { display: block; font-size: 11px; font-weight: 800; text-decoration: none; color: #a9dcff; } #jn-mark::after { content: ''; display: block; width: 0; height: 0; margin: 3px auto 0; border: 8px solid transparent; border-top: 11px solid #7cc6ff; border-bottom: 0; filter: drop-shadow(0 0 1px #10202e) drop-shadow(0 0 1px #10202e); } #jn-mark.left::after { border: 8px solid transparent; border-right: 11px solid #7cc6ff; border-left: 0; } #jn-mark.right::after { border: 8px solid transparent; border-left: 11px solid #7cc6ff; border-right: 0; }
  #jn-pause { display: none; } body.field #jn-pause { display: inline-block; }
  body:not(.touch) #jn-line span, body:not(.touch) #jn-line em { font-size: 14px; } #jn-win { position: fixed; inset: 0; z-index: 23; display: flex; align-items: center; justify-content: center; background: rgba(10,6,4,.6); padding: calc(8px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left)); word-break: keep-all; } #jn-win.hidden { display: none; }
  #jn-in { width: 100%; max-width: 900px; height: 100%; max-height: 700px; border-image-slice: 54; background: rgba(46,28,18,.97); background-clip: padding-box; display: flex; flex-direction: column; color: #ffeccb; text-align: left; } #jn-win * { box-sizing: border-box; } #jn-win button { font-family: inherit; -webkit-tap-highlight-color: transparent; cursor: pointer; } #jn-win button:disabled { cursor: default; } #jn-win button:focus-visible { outline: 3px solid #9fd0ff; outline-offset: 1px; }
  @media (orientation: portrait) { #jn-in { max-height: none; } }
  #jn-in header { display: flex; align-items: stretch; gap: 10px; border-bottom: 2px solid #6b4a28; } #jn-tabs { flex: 1; display: flex; gap: 4px; } #jn-tabs button { flex: 0 1 130px; min-height: 46px; font-size: 16px; font-weight: 800; color: #b9a07a; background: none; border: 0; border-bottom: 4px solid transparent; } #jn-tabs button[aria-selected=true] { color: #ffeccb; border-bottom-color: #ffd98a; } #jn-tabs em { display: inline-block; min-width: 19px; margin-left: 6px; padding: 0 5px; font-style: normal; font-size: 12px; line-height: 19px; color: #2a1206; background: #ffd98a; }
  #jn-x { width: 46px; min-height: 46px; font-size: 18px; font-weight: 800; color: #ffeccb; background: #3a2417; border: 2px solid #6b4a28; }
  #jn-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 4px 6px 12px; } #jn-note { margin: 0; font-size: 13px; font-weight: 700; line-height: 1.4; color: #9be27a; } #jn-note:not(:empty) { padding: 7px 6px 3px; border-top: 1px solid #6b4a28; }
  #jn-win h3 { margin: 12px 0 7px; font-size: 14px; font-weight: 800; color: #ffd98a; } #jn-win h3 small { margin-left: 5px; font-size: 12px; font-weight: 600; color: #cbb48c; } #jn-win p { margin: 0; font-size: 13px; line-height: 1.45; } #jn-win h3 + .jn-hint { margin: -3px 0 9px; } #jn-win .jn-hint { margin-top: 6px; font-size: 12.5px; color: #cbb48c; }
  .jn-two { display: grid; gap: 0 22px; } @media (min-width: 620px) { .jn-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .jn-list { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
  .jn-mat { padding: 8px 10px 9px 12px; margin-bottom: 7px; background: rgba(24,13,8,.62); border-left: 4px solid var(--c); } .jn-mat > b { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; } .jn-mat strong { font-size: 19px; font-variant-numeric: tabular-nums; } .jn-mat p { display: flex; gap: 8px; color: #e9d5b0; } .jn-mat q { quotes: none; } .jn-mat q span { white-space: nowrap; } .jn-mat u { flex: 0 0 26px; text-decoration: none; font-size: 12px; font-weight: 800; line-height: 19px; color: #cbb48c; }
  .jn-slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; } .jn-slots button { position: relative; min-height: 62px; padding: 19px 3px 5px; font-size: 12.5px; line-height: 1.2; font-weight: 800; color: #ffeccb; background: #3a2417; border: 2px solid #6b4a28; } .jn-slots small { position: absolute; left: 6px; top: 3px; font-size: 11px; color: #cbb48c; } .jn-slots i { position: absolute; right: 6px; top: 6px; width: 11px; height: 11px; transform: rotate(45deg); } .jn-slots .none { color: #a8957a; border-style: dashed; background: none; } .jn-slots span { overflow-wrap: anywhere; }
  .jn-spell { margin-bottom: 8px; background: rgba(24,13,8,.62); border: 2px solid #55391f; } .jn-spell.on { border-color: #ffd98a; } .jn-spell > button:focus-visible { outline-offset: -3px !important; } .jn-spell > button { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 50px; padding: 6px 11px; color: inherit; text-align: left; background: none; border: 0; } .jn-spell i { flex: none; width: 13px; height: 13px; transform: rotate(45deg); box-shadow: 0 0 0 1.5px #150a05; } .jn-spell span { flex: 1; min-width: 0; } .jn-spell b { font-size: 15px; } .jn-spell small { display: block; font-size: 12px; color: #cbb48c; } .jn-spell u { flex: none; text-decoration: none; font-size: 12px; font-weight: 800; color: #ffd98a; } .jn-spell > div { padding: 0 11px 11px; }
  .jn-put { display: grid; grid-template-columns: repeat(4, 1fr) 1.5fr; gap: 8px; margin-top: 8px; } .jn-btn { min-height: 46px; padding: 6px 14px; font-size: 14px; font-weight: 800; color: #ffeccb; background: #3a2417; border: 2px solid #8a6a3c; } .jn-put .jn-btn { padding: 6px 2px; } @media (max-width: 359px) { .jn-put { grid-template-columns: repeat(4, 1fr); } .jn-put [data-do=unequip] { grid-column: 1 / 5; } } .jn-btn.on { background: #6b3f16; border-color: #ffd98a; } .jn-btn.go { color: #3a1e0a; background: linear-gradient(180deg, #ffd98a, #d8953a); border-color: #5a3616; } .jn-btn:disabled { color: #a8957a; background: #2b1a10; border-color: #55391f; }
  .jn-list { display: grid; gap: 10px; margin-top: 10px; } .jn-quest { display: flex; flex-direction: column; padding: 11px 13px 12px; background: rgba(24,13,8,.62); border: 2px solid #55391f; } #jn-win .jn-quest h3 { margin: 0 0 3px; font-size: 16px; color: #ffeccb; } .jn-quest.on { border-color: #b9873f; } .jn-quest.ready { border-color: #9be27a; } .jn-quest.done { opacity: .72; }
  .jn-goal { display: grid; grid-template-columns: 1fr auto; gap: 3px 8px; margin-top: 8px; font-size: 13.5px; font-weight: 700; } .jn-goal b { font-variant-numeric: tabular-nums; } .jn-goal i { grid-column: 1 / 3; height: 7px; background: #150a05; border: 1px solid #55391f; } .jn-goal i u { display: block; height: 100%; background: #ffc23c; } .jn-goal.full { color: #9be27a; } .jn-goal.full i u { background: #9be27a; }
  .jn-quest footer { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 10px; } .jn-pay { flex: 1; min-width: 0; font-size: 13px; font-weight: 700; } .jn-pay small { display: block; font-size: 11.5px; color: #cbb48c; } .jn-pay em { display: inline-block; margin-right: 10px; font-style: normal; white-space: nowrap; } .jn-pay em::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 6px; background: var(--c); transform: rotate(45deg); } .jn-tag { flex: none; font-size: 12.5px; font-weight: 800; color: #cbb48c; } .jn-again { margin-top: 12px; text-align: center; }
  @media (max-height: 480px) { #jn-tabs button, #jn-x { min-height: 44px; } }
  `;
  return Object.assign(state, { tell, frame, show: open, close, enter, leave, shopHint, pack, load, guiding, lineOf, signAt });
})();
export default Journey;
