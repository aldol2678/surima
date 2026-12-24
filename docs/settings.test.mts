/* 설정의 규칙: 값의 범위, 폰과 PC로 나눈 저장, 글쇠 바꾸기, 단추 자리. 화면 없이 셈만 본다: node docs/settings.test.mts */
import assert from 'node:assert';
import R from '../src/settings-rules.ts';
import U from '../src/hud-rules.ts';
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const box = (o: Record<string, string> = {}) => ({ o, getItem: (k: string) => k in o ? o[k] : null, setItem: (k: string, v: string) => { o[k] = v; } });

test('id는 저장에 남으니 바꾸지 않는다. 쪽마다 항목이 있고, 처음 값은 제 범위 안이다', () => {
  assert.deepEqual(R.ITEMS.map(o => o.id), ['sound.all', 'sound.music', 'sound.sfx', 'sound.mute', 'eyes.shake', 'eyes.flash', 'eyes.slow', 'eyes.freeze', 'eyes.words', 'hud.size', 'hud.text', 'hud.see', 'hud.map', 'look.touch', 'look.mouse', 'look.flip', 'aim.help', 'hand.left', 'buzz']);
  assert.deepEqual(R.KEYS.map(o => o.id), ['front', 'back', 'left', 'right', 'jump', 'blink', 'sneak', 's1', 's2', 's3', 's4', 'cleave', 'rain', 'stone', 'push', 'bolt', 'thunder', 'reset', 'use', 'bag', 'book', 'quest', 'map', 'me', 'skip']); assert.equal(new Set(R.KEYS.map(k => k.base)).size, R.KEYS.length);
  for (const o of R.ITEMS) assert.equal(R.fit(o, o.def), o.def, o.id); for (const touch of [true, false]) for (const p of ['sound', 'eyes', 'hud', 'ctl']) assert.ok(R.itemsOf(touch).some(o => o.page === p), p);
});
test('폰에만 있는 것과 PC에만 있는 것을 가른다', () => {
  const only = (a: boolean) => { const other = new Set(R.itemsOf(!a).map(o => o.id)); return R.itemsOf(a).map(o => o.id).filter(id => !other.has(id)); }; assert.deepEqual(only(true), ['hud.size', 'hud.see', 'look.touch', 'aim.help', 'hand.left', 'buzz']); assert.deepEqual(only(false), ['look.mouse']);
  assert.deepEqual(R.PAGES.filter(p => p.on === 'pc').map(p => p.id), ['keys']);
});
test('이상한 값은 처음 값으로, 넘치는 값은 끝으로, 어중간한 값은 가까운 칸으로', () => {
  const of = (id: string) => R.ITEMS.find(o => o.id === id)!; for (const v of [NaN, 'x', null, undefined, {}]) assert.equal(R.fit(of('sound.all'), v), 100); assert.deepEqual([-5, 34, 36, 999].map(v => R.fit(of('sound.all'), v)), [0, 30, 40, 100]); assert.deepEqual([0, 55, 999].map(v => R.fit(of('look.touch'), v)), [40, 60, 200]); assert.equal(R.fit(of('eyes.shake'), 'false'), true); assert.equal(R.fit(of('hud.size'), '아주 크게'), 'mid');
});
test('저장: 공통 값은 두 기기가 함께 쓰고, 기기의 값은 섞이지 않는다', () => {
  const st = box(), a = R.open(st, true); a.values['sound.all'] = 40; a.values['hud.size'] = 'big'; a.values['look.flip'] = true; a.seats.port.jump = [10, -8]; assert.ok(R.keep(a, st)); assert.deepEqual(Object.keys(st.o).sort(), [R.KEY.touch, R.KEY.both].sort());
  const p = R.open(st, false); assert.equal(p.values['sound.all'], 40); assert.equal(p.values['look.flip'], false, '폰에서 뒤집은 것이 PC까지 뒤집지 않는다'); p.bind = R.rebind({}, 'bag', 'KeyN')!.bind; p.values['look.mouse'] = 200; R.keep(p, st); const b = R.open(st, true); assert.deepEqual([b.values['hud.size'], b.values['look.flip'], b.seats.port.jump, b.bind], ['big', true, [10, -8], {}]); assert.deepEqual(R.open(st, false).bind, { bag: 'KeyN' });
});
test('깨진 저장과 막힌 저장에서도 처음 값으로 열린다. 예전 값은 새 저장이 없을 때만 이어받는다', () => {
  for (const bad of ['{', 'null', '[]', '{"v":2,"set":{}}', '{"v":1}', '{"v":1,"set":3}']) assert.deepEqual(R.open(box({ [R.KEY.both]: bad, [R.KEY.touch]: bad }), true).values, R.defaults(true));
  const shut = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } }, o = R.open(shut, true); assert.deepEqual([o.ok, R.keep(o, shut)], [false, false]); assert.deepEqual(o.values, R.defaults(true)); assert.equal(R.open(null, false).ok, false);
  const st = box(), old = { 'eyes.shake': false, 'hand.left': true }, a = R.open(st, true, old); assert.deepEqual([a.values['eyes.shake'], a.values['hand.left']], [false, true]); a.values['eyes.shake'] = true; R.keep(a, st); assert.equal(R.open(st, true, old).values['eyes.shake'], true);
});
test('글쇠 바꾸기: 쓰던 글쇠를 고르면 서로 바꾸고, 어느 일도 글쇠를 잃지 않는다', () => {
  let r = R.rebind({}, 'jump', 'KeyN')!; assert.deepEqual(r, { bind: { jump: 'KeyN' }, swap: '' }); r = R.rebind(r.bind, 'bag', 'KeyM')!; assert.equal(r.swap, 'map'); assert.deepEqual([R.codeOf(r.bind, 'bag'), R.codeOf(r.bind, 'map')], ['KeyM', 'KeyB']); assert.deepEqual(R.rebind(r.bind, 'bag', 'KeyB')!.bind, { jump: 'KeyN' }, '되돌리면 적어 두지 않는다');
  for (const c of ['Escape', 'Tab', 'F5', 'ControlLeft', 'AltLeft', 'MetaLeft', '']) assert.equal(R.rebind({}, 'jump', c), null, c); assert.equal(R.rebind({}, '없는것', 'KeyN'), null); assert.equal(R.rebind({}, 'sneak', 'ShiftRight')!.swap, 'blink', '오른쪽 Shift도 블링크의 글쇠다');
  let b = {}, x = 7; const codes = [...R.KEYS.map(k => k.base), 'KeyN', 'ArrowUp', 'Comma']; for (let i = 0; i < 400; i++) { x = (x * 48271) % 2147483647; b = R.rebind(b, R.KEYS[x % R.KEYS.length].id, codes[(x >> 8) % codes.length])!.bind; assert.equal(new Set(R.KEYS.map(k => R.codeOf(b, k.id))).size, R.KEYS.length); } assert.deepEqual(R.cleanBind(b), b);
});
test('누른 글쇠를 처음의 글쇠로 바꾸어 넘긴다. 자리를 내준 글쇠는 아무 일도 하지 않는다', () => {
  const t = R.tableOf(R.rebind({}, 'jump', 'KeyN')!.bind); assert.deepEqual(['KeyN', 'Space', 'KeyW', 'Escape', 'ShiftRight', 'KeyZ'].map(c => R.translate(t, c)), ['Space', '', 'KeyW', 'Escape', 'ShiftLeft', 'KeyZ']); assert.equal(R.translate(R.tableOf({}), 'ShiftRight'), 'ShiftRight');
  assert.deepEqual(R.cleanBind({ jump: 'KeyW' }), {}, '두 일이 겹친 저장은 처음으로'); assert.deepEqual(R.cleanBind({ jump: 'F5', bag: 3, x: 'KeyN' }), {}); assert.deepEqual(['KeyA', 'Digit3', 'Space', 'ArrowLeft', 'Numpad7'].map(R.word), ['A', '3', 'Space', '←', 'Num 7']);
});
test('깨진 설정은 처음 값으로 열리고, 원본은 따로 남는다', () => {
  const o: Record<string, string> = { [R.KEY.both]: '{깨짐', [R.KEY.pc]: '{"v":9}' }, st = { getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => { o[k] = v; } }, b = R.open(st, false); assert.deepEqual(b.values, R.defaults(false)); R.keep(b, st);
  assert.deepEqual([o[R.KEY.both + ':broken'], o[R.KEY.pc + ':broken']], ['{깨짐', '{"v":9}']); assert.ok(JSON.parse(o[R.KEY.both]).set); o[R.KEY.both] = '{또'; R.open(st, false); assert.deepEqual([o[R.KEY.both + ':broken'], o[R.KEY.both + ':broken2']], ['{깨짐', '{또']);
});
test('내보내기: 같은 기기에서는 모두, 다른 기기에서는 공통 값만 따라온다', () => {
  const a = R.open(null, false); a.values['sound.sfx'] = 30; a.values['look.mouse'] = 60; a.bind = { bag: 'KeyN' }; const code = JSON.parse(JSON.stringify(R.pack(a))), pc = R.open(null, false), phone = R.open(null, true); phone.values['hud.size'] = 'big'; assert.ok(R.unpack(pc, code)); assert.deepEqual([pc.values, pc.bind], [a.values, a.bind]); assert.ok(R.unpack(phone, code)); assert.deepEqual([phone.values['sound.sfx'], phone.values['hud.size'], phone.bind], [30, 'big', {}]);
  for (const bad of [null, 3, 'x', {}, { a: 3 }, { a: { v: 2, set: {} } }]) assert.equal(R.unpack(pc, bad), false);
});
test('처음으로: 고른 쪽만, 또는 모두', () => {
  const o = R.open(null, true); o.values['sound.all'] = 0; o.values['hud.size'] = 'big'; o.seats.port.joy = [5, 5]; o.values['hand.left'] = true; R.reset(o, 'hud'); assert.deepEqual([o.values['hud.size'], o.seats.port, o.values['sound.all'], o.values['hand.left']], ['mid', {}, 0, true]); R.reset(o); assert.deepEqual(o.values, R.defaults(true));
});
test('단추 자리: 이상한 값은 버리고, 화면에 맞지 않는 자리는 처음 자리로 돌아가며, 크기를 바꿔도 겹치지 않는다', () => {
  assert.deepEqual(R.cleanSeats({ port: { jump: [1.4, -2.6], joy: [NaN, 0], cast: [9999, 0], x: [1, 1], blink: '1' }, land: 3 }), { port: { jump: [1, -3] }, land: {} });
  // 단추 배치가 바뀌기 전(plan 없음)에 저장한 자리: 처음 자리가 그대로인 조이스틱만 이어받는다
  { const st = box(); st.setItem(R.KEY.touch, JSON.stringify({ v: 1, set: {}, keys: {}, seats: { port: { cast: [-20, 0], blink: [5, 5], slots: [-9, 0], joy: [6, -4] }, land: {} } })); const a = R.open(st, true); assert.deepEqual(a.seats.port, { joy: [6, -4] }); a.seats.port.blink = [3, 3]; R.keep(a, st); assert.deepEqual(R.open(st, true).seats.port, { joy: [6, -4], blink: [3, 3] }); }
  for (const [w, h] of [[320, 568], [390, 844], [412, 915], [844, 390], [915, 412], [568, 320]]) for (const safe of [{ t: 0, r: 0, b: 0, l: 0 }, w > h ? { t: 0, l: w < 600 ? 24 : 59, r: w < 600 ? 24 : 59, b: 21 } : { t: 59, l: 0, r: 0, b: 34 }]) for (const left of [false, true]) {
    for (const size of [0.92, 1, 1.15]) { const L = U.layout(w, h, safe, { left, size } as any); assert.deepEqual(U.clash(L, safe), [], [w, h, left, size].join()); for (const d of [L.blink, L.jump, L.land, ...L.slots, ...L.wild]) assert.ok(d.d >= 44, [w, h, size, d.d].join()); }
    const base = U.layout(w, h, safe, { left } as any), far = U.layout(w, h, safe, { left, seats: { jump: [-3000, 0] } } as any); assert.deepEqual([far.jump.x, far.jump.y], [base.jump.x, base.jump.y]);
  }
});
console.log(n + '가지 확인');
