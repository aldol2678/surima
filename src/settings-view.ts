/* 설정을 읽고, 게임에 알리고, 설정 창의 안쪽을 그린다. 규칙과 저장은 settings-rules.ts, 창의 틀은 journey-view.ts, 그래픽 묶음은 본편의 #gfx-box를 빌려 온다.
   맨 앞에 담긴다: 누른 글쇠를 누구보다 먼저 받아 처음의 글쇠로 바꾸어 넘긴다 */
import R from './settings-rules.ts';
import type { Item, Page, Value, Values } from './settings-rules.ts';

declare const SaveTravel: {
  encode(): string;
  inspect(code: string): unknown;
  confirmed(code: string): boolean;
  warn(code: string): string;
  apply(code: string): { ok: boolean; note: string };
};

const Settings = (() => {
  const touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), store = (() => { try { return window.localStorage; } catch (e) { return null; } })(), read = (k: string) => { try { return JSON.parse((store && store.getItem(k)) || 'null'); } catch (e) { return null; } };
  /* 예전에 흩어져 있던 값: 들판의 조작(hero:v1의 ctl)과 던전 연출(feel) */
  function before(): Values {
    const o: Values = {}, h = read('wizard-sandbox:hero:v1'), c = h && h.ctl, f = read(touch ? 'wizard-sandbox:feel:touch:v1' : 'wizard-sandbox:feel:v1'), put = (id: string, v: unknown) => { if (typeof v === 'boolean') o[id] = v; };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { o['eyes.shake'] = false; o['eyes.flash'] = true; }
    if (f) { put('eyes.shake', f.shake); if (typeof f.flash === 'boolean') o['eyes.flash'] = !f.flash; put('eyes.freeze', f.freeze); put('buzz', f.buzz); } if (c) { if (c.shake === false) o['eyes.shake'] = false; put('eyes.slow', c.slow); put('aim.help', c.help); put('hand.left', c.left); } return o;
  }
  const old = before(), book = R.open(store, touch, old), items = R.itemsOf(touch), of = (id: string) => items.find(o => o.id === id); let table = R.tableOf(book.bind);
  const get = (id: string): any => book.values[id], state = { page: 'sound' as Page, note: '', ask: '', wait: '', code: '' };
  const hears: ((id: string) => void)[] = [], tellAll = (id: string) => { mix(); look(); for (const f of hears) f(id); };
  function set(id: string, v: Value) { const o = of(id); if (!o) return; const n = R.fit(o, v); if (book.values[id] === n) return; book.values[id] = n; R.keep(book, store); tellAll(id); }

  /* ---------------- 소리: 효과음은 모두 이 문을 지나 나간다. 음악은 크기를 따로 물어본다 ---------------- */
  const doors = new Map<BaseAudioContext, GainNode>(), ear = (id: string) => book.values['sound.mute'] ? 0 : Math.pow(get('sound.all') / 100 * get(id) / 100, 1.6);
  function out(ac: BaseAudioContext): GainNode { let g = doors.get(ac); if (!g) { g = ac.createGain(); g.gain.value = ear('sound.sfx') * open; g.connect(ac.destination); doors.set(ac, g); } return g; }
  let open = 1; // 문이 열린 정도. 큰 마법의 정적(src/arc-voice.ts)이 잠깐 닫는다
  const mix = (sec = 0.03) => { for (const [ac, g] of doors) g.gain.setTargetAtTime(ear('sound.sfx') * open, ac.currentTime, sec); }, still = (k: number, sec: number) => { open = k; mix(sec); };
  /* ---------------- 화면: 크기와 진하기는 CSS가 받아 쓴다 ---------------- */
  function look() { const b = document.body; if (!b) return; b.classList.toggle('big-text', get('hud.text') === 'big'); b.classList.toggle('words', !!get('eyes.words')); b.style.setProperty('--hud-see', touch ? String(get('hud.see') / 100) : '1'); }
  if (document.body) look(); else document.addEventListener('DOMContentLoaded', look);

  /* ---------------- 글쇠 ---------------- */
  const typing = (e: Event) => /^(INPUT|TEXTAREA)$/.test(((e.target as HTMLElement) || {}).tagName || '');
  for (const kind of ['keydown', 'keyup'] as const) window.addEventListener(kind, (e) => {
    if (state.wait) { e.preventDefault(); e.stopImmediatePropagation(); if (kind === 'keydown' && !e.repeat) bindTo(e.code); return; }
    if (!table.size || typing(e)) return; const to = R.translate(table, e.code); if (to !== e.code) Object.defineProperty(e, 'code', { value: to });
  }, true);
  function bindTo(code: string) {
    const id = state.wait; if (code === 'Escape') { state.wait = ''; state.note = ''; draw(); return; } const r = R.rebind(book.bind, id, code); if (!r) { state.note = '그 글쇠는 쓸 수 없다. 다른 글쇠를 눌러 보자.'; draw(); return; }
    book.bind = r.bind; table = R.tableOf(book.bind); state.wait = ''; const n = (k: string) => R.KEYS.find(o => o.id === k)!.name; state.note = r.swap ? `‘${n(r.swap)}’와 글쇠를 서로 바꾸었다` : `‘${n(id)}’의 글쇠를 바꾸었다`; R.keep(book, store); tellAll('keys'); draw();
  }
  const key = (id: string) => R.word(R.codeOf(book.bind, id)), moves = () => ['front', 'left', 'back', 'right'].map(key).join(''); // 걷는 글쇠 넷: 처음에는 WASD

  /* ---------------- 창의 안쪽 ---------------- */
  let root: HTMLElement | null = null;
  const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), btn = (what: string, val: string, text: string, more = '') => `<button type="button" class="jn-btn" data-set="${what}" data-val="${val}"${more}>${text}</button>`;
  function control(o: Item) {
    const v = get(o.id); if (o.type === 'switch') return btn('flip', o.id, v ? '켬' : '끔', ` role="switch" aria-checked="${v}" aria-label="${o.name}"`).replace('jn-btn', 'jn-btn st-flip' + (v ? ' on' : ''));
    if (o.type === 'pick') return `<div class="st-pick" role="group" aria-label="${o.name}">` + o.of.map(([k, t]) => btn('pick', o.id + '=' + k, t, ` aria-pressed="${v === k}"`).replace('jn-btn', 'jn-btn' + (v === k ? ' on' : ''))).join('') + '</div>';
    const n = Math.round((o.max - o.min) / o.step), at = Math.round((v - o.min) / o.step); return `<div class="st-level">${btn('down', o.id, '−', ` aria-label="${o.name} 줄이기"${at <= 0 ? ' disabled' : ''}`)}<span class="st-pips" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < at ? ' class="on"' : ''}></i>`).join('')}</span><b>${v}${o.unit}</b>${btn('up', o.id, '+', ` aria-label="${o.name} 키우기"${at >= n ? ' disabled' : ''}`)}</div>`;
  }
  const row = (o: Item) => `<div class="st-row ${o.type}" data-id="${o.id}"><div><h4>${o.name}</h4>${o.help ? `<p>${o.help}</p>` : ''}</div>${control(o)}</div>`;
  const busy = () => !!run && !(FieldView.on && FieldView.atHome()); // 싸우는 도중에 마법이 바뀌지 않게
  function pageHtml(): string {
    const rows = items.filter(o => o.page === state.page).map(row).join(''), again = (p: string, t: string) => `<div class="st-foot">${btn('ask', p, state.ask === p ? '한 번 더 누르면 되돌린다' : t)}</div>`;
    if (state.page === 'gfx') return '<div id="st-gfx"></div>';
    if (state.page === 'keys') return '<div class="st-keys">' + R.KEYS.map(k => `<div class="st-row key${R.codeOf(book.bind, k.id) !== k.base ? ' new' : ''}"><h4>${k.name}</h4>${btn('key', k.id, state.wait === k.id ? '누르세요' : esc(key(k.id)), ` aria-label="${k.name}, 지금 ${esc(key(k.id))}. 눌러서 바꾸기"`).replace('jn-btn', 'jn-btn' + (state.wait === k.id ? ' on' : ''))}</div>`).join('') + '</div><p class="st-tip">쏘기는 왼쪽 버튼, 적 붙들기는 가운데 버튼, 멈춤은 Esc로 정해져 있다.</p>' + again('keys', '글쇠를 처음으로');
    if (state.page === 'save') return `<div class="st-row wide"><div><h4>내보내기</h4><p>재료·마법·의뢰·도감과 지도·염색·날씨·던전 안내·전투 원화 설정을 담는다.</p></div><textarea id="st-out" readonly rows="3" aria-label="내보내기 코드">${esc(state.code)}</textarea>${btn('copy', '', '코드 복사')}</div>
      <div class="st-row wide"><div><h4>불러오기</h4><p>이전 코드에 없는 지도·염색 등은 유지한다. 기기별 조작은 같은 종류의 기기에서만 옮긴다. 직전 백업은 첫 화면의 저장 이전에서 꺼낼 수 있다.</p></div><textarea id="st-in" rows="3" placeholder="WS1.으로 시작하는 코드를 붙여 넣기" aria-label="불러올 코드" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>${btn('load', '', state.ask === 'load' ? '한 번 더 누르면 바꾼다' : '불러오기', busy() ? ' disabled' : '')}${busy() ? '<p class="st-tip">판이 끝나거나 마을에 있을 때 불러올 수 있다.</p>' : ''}</div>
      <div class="st-row wide"><div><h4>설정을 처음으로</h4><p>${touch ? '소리, 눈 편의와 이 폰의 설정' : '소리, 눈 편의와 이 PC의 설정'}을 되돌린다. 재료와 마법은 그대로 남는다.</p></div>${btn('ask', 'all', state.ask === 'all' ? '한 번 더 누르면 되돌린다' : '모든 설정 되돌리기')}</div>`;
    const seat = state.page === 'hud' && touch ? `<div class="st-row"><div><h4>단추 자리</h4><p>시전, 블링크, 뛰기, 마법, 조이스틱을 끌어 옮긴다</p></div>${btn('seat', '', '옮기기')}</div>` : '';
    return rows + seat + (state.page === 'hud' || state.page === 'ctl' ? again(state.page, '이 쪽을 처음으로') : '');
  }
  const tabs = () => R.PAGES.filter(p => p.on === 'both' || !touch), nav = (mine: boolean) => `<div class="st-set"><b>${mine ? (touch ? '이 폰' : '이 PC') : '공통'}</b>${tabs().filter(p => p.own === mine).map(p => `<button type="button" role="tab" data-set="page" data-val="${p.id}" aria-selected="${state.page === p.id}">${p.name}</button>`).join('')}</div>`;
  function draw(top?: boolean) {
    if (!root || !root.isConnected) return; const gfx = document.getElementById('gfx-box')!, home = document.getElementById('gfx-home')!; home.appendChild(gfx); const old = root.querySelector('.st-body'), at = old && !top ? old.scrollTop : 0, focus = document.activeElement as HTMLElement | null, was = focus && root.contains(focus) && focus.dataset.set ? [focus.dataset.set, focus.dataset.val] : null, typed = root.querySelector<HTMLTextAreaElement>('#st-in'), keep = typed ? typed.value : '';
    if (state.page === 'save') state.code = SaveTravel.encode();
    root.innerHTML = `<nav role="tablist" aria-label="설정 갈래">${nav(false)}${nav(true)}</nav><div class="st-body">${pageHtml()}</div>`; if (state.page === 'gfx') { document.getElementById('st-gfx')!.appendChild(gfx); syncSettingsUI(); }
    const body = root.querySelector('.st-body')!; body.scrollTop = at; const box = root.querySelector<HTMLTextAreaElement>('#st-in'); if (box) box.value = keep; if (was) { const b = root.querySelector<HTMLElement>(`[data-set="${was[0]}"][data-val="${was[1]}"]`); if (b) b.focus({ preventScroll: true }); }
    const n = document.getElementById('jn-note'); if (n) n.textContent = state.note || (book.ok ? '' : '이 브라우저에는 저장할 수 없다. 창을 닫으면 설정이 처음으로 돌아간다.');
  }
  function press(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-set]'); if (!b || b.disabled) return; const what = b.dataset.set!, val = b.dataset.val!, o = of(val); let top = false; const ask = state.ask; state.ask = state.note = ''; if (state.wait && what !== 'key') state.wait = '';
    if (what === 'page') { top = state.page !== val; state.page = val as Page; } else if (what === 'flip') set(val, !get(val)); else if (what === 'pick') { const [id, v] = val.split('='); set(id, v); }
    else if ((what === 'up' || what === 'down') && o && o.type === 'level') { const n = get(val) + (what === 'up' ? o.step : -o.step); set(val, n); } else if (what === 'key') { state.wait = state.wait === val ? '' : val; state.note = state.wait ? '새로 쓸 글쇠를 누르세요. Esc를 누르면 그만둔다.' : ''; }
    else if (what === 'ask') { if (ask !== val) state.ask = val; else { R.reset(book, val === 'all' ? undefined : val as Page); table = R.tableOf(book.bind); R.keep(book, store); if (val === 'all') defaultGfx(); tellAll('all'); state.note = '처음 값으로 되돌렸다'; } }
    else if (what === 'seat') { HudSeat.show(() => draw()); return; } else if (what === 'copy') copy(); else if (what === 'load') load(ask);
    SFX.select(); draw(top);
  }
  function copy() { const t = root!.querySelector<HTMLTextAreaElement>('#st-out')!; t.select(); const done = () => { state.note = '코드를 복사했다'; draw(); }, hand = () => { try { if (document.execCommand('copy')) done(); else throw 0; } catch (e) { state.note = '복사하지 못했다. 코드를 길게 눌러 직접 복사하자.'; draw(); } }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(state.code).then(done, hand); else hand(); }
  // 코드에 담기와 코드에서 받기. 공방의 코드 칸도 함께 쓴다
  const pack = () => R.pack(book);
  function take(code: string) { const ok = R.unpack(book, CR.setOf(code)); if (ok) { table = R.tableOf(book.bind); R.keep(book, store); tellAll('all'); } return ok; }
  function load(ask: string) {
    const t = root!.querySelector<HTMLTextAreaElement>('#st-in')!;
    if (busy()) return;
    if (!SaveTravel.inspect(t.value)) {
      state.note = t.value.trim() ? '읽을 수 없는 코드다. 빠진 글자가 없는지 보자.' : '코드를 붙여 넣고 누르자';
      return;
    }
    if (ask !== 'load' || !SaveTravel.confirmed(t.value)) {
      state.ask = 'load';
      state.note = SaveTravel.warn(t.value);
      return;
    }
    const result = SaveTravel.apply(t.value);
    state.note = result.note;
    if (result.ok) t.value = '';
  }
  // 창이 자리를 내주면 그 안에 그린다. 떠날 때는 빌린 그래픽 묶음을 돌려놓는다
  function mount(at: HTMLElement) { root = at; at.classList.add('st-root'); at.addEventListener('click', press); state.note = state.ask = state.wait = ''; draw(true); }
  function leave() { if (!root) return; document.getElementById('gfx-home')!.appendChild(document.getElementById('gfx-box')!); root.removeEventListener('click', press); root = null; state.wait = state.ask = state.note = ''; }
  if (Object.keys(old).length && store) try { if (!store.getItem(R.KEY.both)) R.keep(book, store); } catch (e) { /* 저장이 막힌 브라우저 */ } // 옛 값은 곧 지워질 자리에 있다
  const seats = { get: () => book.seats, set(v: typeof book.seats) { book.seats = R.cleanSeats(v); R.keep(book, store); tellAll('seats'); } };
  return Object.assign(state, { touch, book, get, set, out, still, key, moves, mount, leave, draw, seats, pack, take, music: () => ear('sound.music'), hear: (f: (id: string) => void) => { hears.push(f); } });
})();
export default Settings;
