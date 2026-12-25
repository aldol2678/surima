/* 설정: 무엇을 바꿀 수 있는지, 값의 범위, 저장, 글쇠 바꾸기. 화면은 모른다 (시험은 docs/settings.test.mts)
   공통으로 쓰는 값, 폰의 값, PC의 값을 서로 다른 이름으로 저장한다. id는 저장에 남으니 바꾸지 않는다 */
export type Where = 'both' | 'touch' | 'pc';
export type Page = 'sound' | 'eyes' | 'save' | 'gfx' | 'hud' | 'ctl' | 'keys';
export type Item = { id: string; page: Page; on: Where; name: string; help?: string } & ({ type: 'level'; def: number; min: number; max: number; step: number; unit: string } | { type: 'switch'; def: boolean } | { type: 'pick'; def: string; of: [string, string][] });
export type Value = number | boolean | string;
export type Values = Record<string, Value>;
export type Seat = [number, number]; // 단추를 기본 자리에서 옮긴 만큼(px). 오른손 배치로 적는다
export type Seats = { port: Record<string, Seat>; land: Record<string, Seat> };
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const SettingsRules = (() => {
  const KEY = { both: 'wizard-sandbox:settings:v1', touch: 'wizard-sandbox:settings:touch:v1', pc: 'wizard-sandbox:settings:pc:v1' } as const;
  const level = (id: string, page: Page, on: Where, name: string, def: number, help?: string, min = 0, max = 100, step = 10): Item => ({ id, page, on, name, help, type: 'level', def, min, max, step, unit: '%' });
  const flip = (id: string, page: Page, on: Where, name: string, def: boolean, help?: string): Item => ({ id, page, on, name, help, type: 'switch', def });
  const pick = (id: string, page: Page, on: Where, name: string, def: string, of: [string, string][], help?: string): Item => ({ id, page, on, name, help, type: 'pick', def, of });
  const ITEMS: Item[] = [
    level('sound.all', 'sound', 'both', '전체 소리', 100), level('sound.music', 'sound', 'both', '음악', 100), level('sound.sfx', 'sound', 'both', '효과음', 100, '마법, 발소리, 바람과 새소리'), flip('sound.mute', 'sound', 'both', '모두 끄기', false),
    flip('eyes.shake', 'eyes', 'both', '화면 흔들림', true, '터지고 무너질 때'), flip('eyes.flash', 'eyes', 'both', '번쩍임 줄이기', false, '터지는 빛을 약하게 한다'), flip('eyes.slow', 'eyes', 'both', '느린 순간', true, '딱 맞춰 피했을 때 느려진다'), flip('eyes.freeze', 'eyes', 'both', '맞는 순간 멈춤', true, '크게 맞히면 아주 잠깐 멈춘다'), flip('eyes.words', 'eyes', 'both', '색 대신 글자', false, '속성과 재료에 첫 글자를 함께 적는다'),
    pick('hud.size', 'hud', 'touch', '단추 크기', 'mid', [['small', '작게'], ['mid', '보통'], ['big', '크게']], '작은 화면에서는 들어갈 만큼만 커진다'), pick('hud.text', 'hud', 'both', '글자 크기', 'mid', [['mid', '보통'], ['big', '크게']]), level('hud.see', 'hud', 'touch', '단추 진하기', 100, undefined, 40), flip('hud.map', 'hud', 'both', '미니맵', true, '꺼도 메뉴에서 지도를 볼 수 있다'),
    level('look.touch', 'ctl', 'touch', '시점 빠르기', 100, undefined, 40, 200, 20), level('look.mouse', 'ctl', 'pc', '마우스 빠르기', 100, undefined, 20, 300, 20), flip('look.flip', 'ctl', 'both', '위아래 뒤집기', false, '위로 끌면 아래를 본다'), flip('aim.help', 'ctl', 'touch', '조준 도움', true, '적과 기둥에 붙는다'), flip('hand.left', 'ctl', 'touch', '왼손잡이', false, '단추를 좌우로 뒤집는다'), flip('buzz', 'ctl', 'touch', '진동', true, '아이폰에서는 진동하지 않는다'),
  ];
  // 두 벌로 나누어 보여 준다: 어디서나 같은 것, 이 기기에서만 쓰는 것
  const PAGES: { id: Page; name: string; own: boolean; on: Where }[] = [
    { id: 'sound', name: '소리', own: false, on: 'both' }, { id: 'eyes', name: '눈 편의', own: false, on: 'both' }, { id: 'save', name: '저장', own: false, on: 'both' },
    { id: 'gfx', name: '그래픽', own: true, on: 'both' }, { id: 'hud', name: '화면', own: true, on: 'both' }, { id: 'ctl', name: '조작', own: true, on: 'both' }, { id: 'keys', name: '글쇠', own: true, on: 'pc' },
  ];
  // '화면'과 '조작'은 기기마다 알맞은 값이 다르다. 두 기기에 다 있는 항목이라도 기기의 저장에 둔다
  const own = (o: Item) => o.page !== 'sound' && o.page !== 'eyes';
  const itemsOf = (touch: boolean) => ITEMS.filter(o => o.on === 'both' || o.on === (touch ? 'touch' : 'pc'));
  const defaults = (touch: boolean): Values => Object.fromEntries(itemsOf(touch).map(o => [o.id, o.def]));

  function fit(o: Item, v: unknown): Value {
    if (o.type === 'switch') return typeof v === 'boolean' ? v : o.def;
    if (o.type === 'pick') return typeof v === 'string' && o.of.some(([k]) => k === v) ? v : o.def;
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(o.min, Math.min(o.max, Math.round((v - o.min) / o.step) * o.step + o.min)) : o.def;
  }

  /* ---------------- PC의 글쇠 ----------------
     게임은 늘 처음의 글쇠(base)로 듣는다. 누른 글쇠를 처음의 글쇠로 바꾸어 넘기므로, 듣는 쪽은 바뀐 것을 모른다 */
  const KEYS: { id: string; name: string; base: string }[] = [
    { id: 'front', name: '앞으로', base: 'KeyW' }, { id: 'back', name: '뒤로', base: 'KeyS' }, { id: 'left', name: '왼쪽', base: 'KeyA' }, { id: 'right', name: '오른쪽', base: 'KeyD' }, { id: 'jump', name: '뛰기', base: 'Space' }, { id: 'blink', name: '블링크', base: 'ShiftLeft' }, { id: 'sneak', name: '살금살금', base: 'KeyC' },
    { id: 's1', name: '마법 1', base: 'Digit1' }, { id: 's2', name: '마법 2', base: 'Digit2' }, { id: 's3', name: '마법 3', base: 'Digit3' }, { id: 's4', name: '마법 4', base: 'Digit4' }, { id: 'cleave', name: '가르기', base: 'KeyF' }, { id: 'rain', name: '소나기', base: 'KeyQ' }, { id: 'stone', name: '돌기둥', base: 'KeyT' }, { id: 'push', name: '등 떠밀기', base: 'KeyV' }, { id: 'bolt', name: '번개 화살', base: 'KeyX' }, { id: 'thunder', name: '낙뢰', base: 'KeyZ' }, { id: 'reset', name: '되돌리기', base: 'KeyR' }, { id: 'use', name: '열기 · 살펴보기', base: 'KeyE' },
    { id: 'bag', name: '가방', base: 'KeyB' }, { id: 'book', name: '마법책', base: 'KeyG' }, { id: 'quest', name: '의뢰', base: 'KeyJ' }, { id: 'map', name: '지도', base: 'KeyM' }, { id: 'me', name: '캐릭터', base: 'KeyP' }, { id: 'skip', name: '안내 건너뛰기', base: 'KeyK' },
  ];
  const BASE = new Map(KEYS.map(k => [k.id, k.base]));
  const twin = (code: string) => code === 'ShiftRight' ? 'ShiftLeft' : code; // 왼쪽과 오른쪽 Shift는 같은 글쇠로 친다
  // Esc와 Tab은 창을 닫고 옮겨 다니는 데 쓴다. F로 시작하는 글쇠와 Ctrl·Alt·Meta는 브라우저의 것이다
  const usable = (code: string) => /^(Key[A-Z]|Digit\d|Space|ShiftLeft|ShiftRight|Arrow(Up|Down|Left|Right)|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Backslash|Minus|Equal|Backquote|CapsLock|Enter|Numpad\d)$/.test(code);
  type Bind = Record<string, string>; // 바꾼 것만 적는다
  const codeOf = (b: Bind, id: string) => b[id] || BASE.get(id)!;
  // 다른 일에 쓰던 글쇠면 서로 바꾼다. 바뀐 상대의 id를 돌려준다
  function rebind(b: Bind, id: string, code: string): { bind: Bind; swap: string } | null {
    if (!BASE.has(id) || !usable(code)) return null; code = twin(code); const old = codeOf(b, id), other = KEYS.find(k => k.id !== id && codeOf(b, k.id) === code), next = { ...b, [id]: code }; if (other) next[other.id] = old;
    for (const k of KEYS) if (next[k.id] === k.base) delete next[k.id]; return { bind: next, swap: other ? other.id : '' };
  }
  function tableOf(b: Bind): Map<string, string> { const t = new Map<string, string>(); if (!Object.keys(b).length) return t; for (const k of KEYS) t.set(k.base, ''); for (const k of KEYS) t.set(codeOf(b, k.id), k.base); return t; }
  const translate = (t: Map<string, string>, code: string) => { const v = t.get(t.size ? twin(code) : code); return v === undefined ? code : v; };
  function cleanBind(d: unknown): Bind { let b: Bind = {}; if (d && typeof d === 'object' && !Array.isArray(d)) for (const k of KEYS) { const c = (d as Record<string, unknown>)[k.id]; if (typeof c === 'string' && usable(c)) b[k.id] = twin(c); } const seen = new Set(KEYS.map(k => codeOf(b, k.id))); return seen.size === KEYS.length ? b : {}; } // 두 일이 한 글쇠에 겹치면 처음으로
  const WORDS: Record<string, string> = { Space: 'Space', ShiftLeft: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps', Enter: 'Enter' };
  const word = (code: string) => WORDS[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

  /* ---------------- 폰 단추의 자리 ---------------- */
  const SEATS = ['blink', 'jump', 'slots', 'joy'], MOST = 2000, PLAN = 2; // PLAN: 처음 자리의 배치를 크게 바꿀 때마다 올린다
  // 옮긴 만큼(px)은 그때의 처음 자리에서 잰 것이다. 배치가 바뀌기 전에 저장한 것은 새 배치에서 뜻이 없어, 자리가 그대로인 조이스틱만 이어받는다
  function cleanSeats(d: unknown, plan = PLAN): Seats {
    const o: Seats = { port: {}, land: {} }; if (!d || typeof d !== 'object') return o;
    for (const way of ['port', 'land'] as const) { const m = (d as Record<string, unknown>)[way]; if (m && typeof m === 'object') for (const k of plan === PLAN ? SEATS : ['joy']) { const v = (m as Record<string, unknown>)[k]; if (Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= MOST)) o[way][k] = [Math.round(v[0]), Math.round(v[1])]; } } return o;
  }

  /* ---------------- 저장 ---------------- */
  type Book = { values: Values; bind: Bind; seats: Seats; ok: boolean; touch: boolean };
  // 읽지 못한 저장은 처음 값으로 덮어쓰기 전에 옆(…:broken)에 남긴다
  const read = (store: Store | null, key: string): Record<string, unknown> | null => {
    const t = store && store.getItem(key); if (!t) return null; try { const d = JSON.parse(t); if (d && d.v === 1 && d.set && typeof d.set === 'object') return d; } catch (e) { /* 깨졌다 */ }
    try { for (let i = 1; i <= 99; i++) { const k = key + ':broken' + (i > 1 ? i : ''), was = store!.getItem(k); if (was === null) store!.setItem(k, t); if (was === null || was === t) break; } } catch (e) { /* 자리가 없다 */ } return null;
  };
  function take(o: Book, both: Record<string, unknown> | null, mine: Record<string, unknown> | null) {
    for (const i of itemsOf(o.touch)) { const from = own(i) ? mine : both, set = from && from.set as Record<string, unknown>; if (set && set[i.id] !== undefined) o.values[i.id] = fit(i, set[i.id]); }
    if (mine) { o.bind = cleanBind(mine.keys); o.seats = cleanSeats(mine.seats, mine.plan === undefined ? 1 : mine.plan as number); }
  }
  // old: 이 설정이 생기기 전에 흩어져 저장된 값. 새 저장이 아직 없을 때만 이어받는다
  function open(store: Store | null, touch: boolean, old?: Values): Book {
    const o: Book = { values: { ...defaults(touch) }, bind: {}, seats: { port: {}, land: {} }, ok: !!store, touch };
    if (old) for (const i of itemsOf(touch)) if (old[i.id] !== undefined) o.values[i.id] = fit(i, old[i.id]);
    try { take(o, read(store, KEY.both), read(store, touch ? KEY.touch : KEY.pc)); } catch (e) { o.ok = false; } return o;
  }
  const dump = (o: Book, mine: boolean) => { const set: Values = {}; for (const i of itemsOf(o.touch)) if (own(i) === mine) set[i.id] = o.values[i.id]; return mine ? { v: 1, set, keys: o.bind, plan: PLAN, seats: o.seats } : { v: 1, set }; };
  function keep(o: Book, store: Store | null) { try { if (!store) throw 0; store.setItem(KEY.both, JSON.stringify(dump(o, false))); store.setItem(o.touch ? KEY.touch : KEY.pc, JSON.stringify(dump(o, true))); o.ok = true; } catch (e) { o.ok = false; } return o.ok; }
  /* 백업 코드에 담기. 공통 값은 어느 기기에서나 읽고, 기기의 값은 같은 기기에서만 읽는다 */
  const pack = (o: Book) => ({ a: dump(o, false), [o.touch ? 't' : 'p']: dump(o, true) });
  function unpack(o: Book, d: unknown): boolean { if (!d || typeof d !== 'object') return false; const m = d as Record<string, any>, ok = (q: any) => q && q.v === 1 && q.set && typeof q.set === 'object' ? q : null, a = ok(m.a), b = ok(m[o.touch ? 't' : 'p']); if (!a && !b) return false; take(o, a, b); return true; }
  function reset(o: Book, page?: Page) { for (const i of itemsOf(o.touch)) if (!page || i.page === page) o.values[i.id] = i.def; if (!page || page === 'keys') o.bind = {}; if (!page || page === 'hud') o.seats = { port: {}, land: {} }; }
  return { KEY, ITEMS, PAGES, KEYS, SEATS, own, itemsOf, defaults, fit, codeOf, rebind, tableOf, translate, usable, cleanBind, cleanSeats, word, open, keep, pack, unpack, reset };
})();
export type SettingsBook = ReturnType<typeof SettingsRules.open>;
export default SettingsRules;
