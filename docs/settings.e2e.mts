/* 설정 창을 실제 게임 페이지에서 확인한다: node docs/settings.e2e.mts [이름 일부]
 * 값의 셈과 저장 모양은 settings.test.mts가 본다. 여기서는 누른 것이 게임에 실제로 닿는지 본다 */
import assert from 'node:assert';
import B from './invasion.bot.js';
const only = process.argv[2] || '', PHONE = { v: 1, preset: 'low' }, tests: any[] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const TALL = { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, PC = { vp: { width: 1280, height: 720 }, gfx: PHONE };
const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = !IS_TOUCH; playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; JourneyRules.skip(Journey.save()); __T.frames(5); window.at = (x, z, yaw) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; };
});
const tools = (p) => p.evaluate(() => {
  window.pick = (what, val) => { const b = document.querySelector<any>('#jn-win [data-set="' + what + '"]' + (val === undefined ? '' : '[data-val="' + val + '"]')); if (!b) throw new Error('단추 없음 ' + what + ' ' + val); b.click(); }; window.page = (id) => { if (!Journey.open) Journey.show('set'); if (Journey.tab !== 'set') document.querySelector<any>('#jn-tabs [data-val=set]').click(); pick('page', id); }; window.back = () => { Journey.close(); locked = !IS_TOUCH; playing = true; wantPlay = false; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); __T.frames(3); };
  window.box = (sel) => { const r = document.querySelector<any>(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; };
});
const again = async (p) => { await p.reload(); await loaded(p); };
const loaded = async (p) => { await B.wait(p, () => typeof physReady !== 'undefined' && physReady); await p.evaluate(() => { window.__T = { frames(n) { while (n--) __frame(); } }; }); await enter(p); await tools(p); };
/* 지도까지 든 코드를 들판에서 불러오면 게임이 스스로 페이지를 다시 읽는다(#51). 누르는 일(f)은 다시 읽기 전에 끝까지 돈 다음, 그 답을 sessionStorage로 건네받는다 */
const reloads = async (p, f, arg = undefined as any) => {
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded' }); try { await p.evaluate(`sessionStorage.setItem('said', JSON.stringify((${f})(${JSON.stringify(arg)}))); 0`); } catch (e) { if (!String(e).includes('Execution context was destroyed')) throw e; }
  await nav; await B.wait(p, () => typeof physReady !== 'undefined' && physReady);
  return p.evaluate(() => { const said = JSON.parse(sessionStorage.getItem('said')!); sessionStorage.removeItem('said'); const hint = document.getElementById('sr-hint')!; return { said, home: !startOverlay.classList.contains('hidden'), hint: hint.hidden ? '' : hint.textContent }; });
};
const hands = async (p) => { const c = await p.context().newCDPSession(p), send = (type, l) => c.send('Input.dispatchTouchEvent', { type, touchPoints: l }); return { down: (x, y) => send('touchStart', [{ id: 1, x, y }]), move: (x, y) => send('touchMove', [{ id: 1, x, y }]), up: () => send('touchEnd', []) }; };

const VIEWS: [string, number, number][] = [['320×568', 320, 568], ['390×844', 390, 844], ['568×320', 568, 320], ['844×390', 844, 390], ['1280×720', 1280, 720]];
for (const [name, w, h] of VIEWS) for (const big of [false, true]) test(`설정 창 ${name}${big ? ' 큰 글자' : ''}: 쪽마다 단추 44px 이상, 옆으로 넘치거나 글이 잘리지 않고, 끝까지 내려간다`, { vp: { width: w, height: h }, touch: w !== 1280, gfx: PHONE }, async (p) => {
  await enter(p); await tools(p); const bad = await p.evaluate((big) => {
    const bad: string[] = []; if (big) Settings.set('hud.text', 'big'); Journey.show('set'); const pages = [...document.querySelectorAll<any>('#jn-set nav [data-set=page]')].map(b => b.dataset.val); if (pages.join() !== (IS_TOUCH ? 'sound,eyes,save,gfx,hud,ctl' : 'sound,eyes,save,gfx,hud,ctl,keys')) bad.push('쪽 ' + pages);
    for (const id of pages) { pick('page', id); const body = document.querySelector<any>('.st-body'), q = document.querySelector<any>('#jn-in').getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth || q.top < 0 || q.bottom > innerHeight) bad.push(id + ' 창이 밖'); for (const e of [body, document.querySelector<any>('#jn-body'), ...body.querySelectorAll('.st-row, .st-row h4, .st-row p, .seg')]) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) bad.push(id + ' 옆으로 넘침 ' + e.className + ' ' + e.textContent.slice(0, 12) + ' ' + e.scrollWidth + '/' + e.clientWidth);
      for (const b of document.querySelectorAll<any>('#jn-win button')) { const r = b.getBoundingClientRect(); if (!r.width) continue; if (Math.min(r.width, r.height) < 44) bad.push(id + ' 작다 ' + b.textContent.trim() + ' ' + r.width + '×' + r.height); if (!b.querySelector('em') && (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)) bad.push(id + ' 글이 넘침 ' + b.textContent.trim()); }
      let e = body; while (e && e.id !== 'jn-in') { e.scrollTop = 1e6; e = e.parentElement; } const last = [...body.querySelectorAll('button, p')].filter(x => x.getBoundingClientRect().height).pop().getBoundingClientRect(), a = document.querySelector('#jn-body').getBoundingClientRect(); if (last.bottom > a.bottom + 1 || last.top < a.top - 1) bad.push(id + ' 끝까지 내려가지 않음 ' + last.bottom + '/' + a.bottom); }
    return bad; }, big); assert.deepEqual(bad, []);
});
test('소리: 전체·음악·효과음의 크기가 나가는 문에 닿고, 모두 끄면 0이다. 새로고침해도 남는다', TALL, async (p) => {
  await enter(p); await tools(p); const r = await p.evaluate(() => { const seen: any = { to: null }, ac: any = { currentTime: 0, destination: 1, createGain: () => ({ gain: { value: 0, setTargetAtTime(v) { seen.to = v; } }, connect() {} }) }, g = Settings.out(ac), out: any = [g.gain.value, Settings.music(), Settings.out(ac) === g]; page('sound'); for (let i = 0; i < 5; i++) pick('down', 'sound.all'); out.push(seen.to < 0.5 && seen.to > 0.1, Settings.music() === seen.to); pick('down', 'sound.music'); out.push(Settings.music() < seen.to); pick('flip', 'sound.mute'); out.push(seen.to, Settings.music()); pick('flip', 'sound.mute'); out.push(seen.to > 0.1); return out; });
  assert.deepEqual(r, [1, 1, true, true, true, true, 0, 0, true]); await again(p); assert.deepEqual(await p.evaluate(() => [Settings.get('sound.all'), Settings.get('sound.music'), Settings.get('sound.mute')]), [50, 90, false]);
});
test('폰의 화면과 조작: 단추 크기, 진하기, 미니맵, 왼손잡이, 큰 글자가 바로 바뀌고 새로고침해도 남는다', TALL, async (p) => {
  await enter(p); await tools(p); const look = () => p.evaluate(() => { __T.frames(3); const c = getComputedStyle(document.querySelector<any>('#btn-jump')); return { jump: box('#btn-jump'), see: +c.opacity, map: getComputedStyle(document.querySelector<any>('#field-map')).display, big: document.body.classList.contains('big-text') }; }), a = await look();
  await p.evaluate(() => { page('hud'); pick('pick', 'hud.size=big'); pick('pick', 'hud.text=big'); for (let i = 0; i < 4; i++) pick('down', 'hud.see'); pick('flip', 'hud.map'); page('ctl'); pick('flip', 'hand.left'); back(); }); const b = await look(); assert.ok(b.jump[2] > a.jump[2] * 1.05, a.jump[2] + ' → ' + b.jump[2]); assert.ok(a.jump[0] > 195 && b.jump[0] < 195, '왼손잡이'); assert.ok(b.see < a.see && Math.abs(b.see / a.see - 0.6) < 0.05, a.see + ' → ' + b.see); assert.deepEqual([a.map !== 'none', b.map, a.big, b.big], [true, 'none', false, true]); await again(p); assert.deepEqual(await look(), b);
});
test('시점: 빠르기만큼 더 돌고, 위아래 뒤집기는 위아래만 뒤집는다', TALL, async (p) => {
  await enter(p); await tools(p); const H = await hands(p), drag = async () => { await p.evaluate(() => { player.yaw = 0; player.pitch = 0; V.ctl.help = false; }); await H.down(200, 420); await H.move(200, 440); await H.move(230, 460); await H.up(); return p.evaluate(() => [player.yaw, player.pitch]); }; const a = await drag(); assert.ok(a[0] && a[1], JSON.stringify(a)); await p.evaluate(() => { Settings.set('look.touch', 200); Settings.set('look.flip', true); }); const b = await drag(); assert.ok(Math.abs(b[0] / a[0] - 2) < 0.05 && Math.abs(b[1] / a[1] + 2) < 0.05, JSON.stringify([a, b]));
});
for (const [width, height, dx, dy] of [[390, 844, 0, -300], [844, 390, 330, 0]]) {
  test(`조이스틱 자리 저장 ${width}×${height}: 새로고침 뒤 옮긴 자리에서 끌면 시점은 그대로이고 앞으로 걷는다`, { ...TALL, vp: { width, height } }, async (p) => {
    await enter(p); await tools(p);
    const H = await hands(p);
    const [x, y] = await p.evaluate(() => { page('hud'); pick('seat'); return box('#hud-seat [data-id=joy]'); });
    await H.down(x, y); await H.move(x + dx / 2, y + dy / 2); await H.move(x + dx, y + dy); await H.up();
    const [okX, okY] = await p.evaluate(() => box('#hud-seat [data-seat=ok]'));
    await p.touchscreen.tap(okX, okY); await p.evaluate(() => back());
    await again(p);
    const [cx, cy] = await p.evaluate(() => { at(1.2, 60, Math.PI); return box('#joystick'); });
    assert.ok(Math.hypot(cx - x - dx, cy - y - dy) < 2, '옮긴 자리가 저장되지 않음');
    await H.down(cx, cy); await H.move(cx + 60, cy - 75);
    const result = await p.evaluate(() => {
      __T.frames(30);
      return { forward: player.pos.z - 60, turn: player.yaw - Math.PI, stick: joyVec.mag };
    });
    await H.up();
    assert.ok(result.stick > 0 && result.forward > 1 && Math.abs(result.turn) < 0.001, JSON.stringify(result));
    assert.deepEqual(await p.evaluate(() => [joyVec.mag, joyId]), [0, null]);
  });
}

test('단추 옮기기: 끌어다 놓은 자리로 진짜 단추가 가고, 겹치면 돌아오고, 그만두면 그대로다', TALL, async (p) => {
  await enter(p); await tools(p); const H = await hands(p), at = await p.evaluate(() => box('#btn-jump')), open = () => p.evaluate(() => { page('hud'); pick('seat'); }), seat = () => p.evaluate(() => box('#hud-seat [data-id=jump]')), drag = async (dx: number, dy: number) => { const [x, y] = await seat(); await H.down(x, y); await H.move(x + dx / 2, y + dy / 2); await H.move(x + dx, y + dy); await H.up(); }, end = async (k: string) => { await p.touchscreen.tap(...(await p.evaluate((k) => box('#hud-seat [data-seat=' + k + ']').slice(0, 2), k))); await p.evaluate(() => back()); return p.evaluate(() => box('#btn-jump')); };
  await open(); const s = await seat(); assert.ok(Math.hypot(s[0] - at[0], s[1] - at[1]) < 2, '지금 자리가 그대로 보인다'); await drag(0, -225); const c = await seat(); await drag(at[0] - 60 - c[0], 700 - c[1]); const d = await seat(); assert.ok(Math.hypot(d[0] - c[0], d[1] - c[1]) < 90 && (await p.evaluate(() => HudSeat.bad.length)) === 0, '겹친 채로 놓이지 않는다'); const moved = await end('ok'); assert.ok(Math.hypot(moved[0] - d[0], moved[1] - d[1]) < 2, JSON.stringify([moved, d])); assert.ok(Math.hypot(moved[0] - at[0], moved[1] - at[1]) > 40);
  await open(); await drag(0, 30); const no = await end('no'); assert.deepEqual(no, moved); await again(p); assert.deepEqual(await p.evaluate(() => box('#btn-jump')), moved); await open(); await p.touchscreen.tap(...(await p.evaluate(() => box('#hud-seat [data-seat=first]').slice(0, 2)))); const first = await end('ok'); assert.ok(Math.hypot(first[0] - at[0], first[1] - at[1]) < 1);
});
for (const [name, w, h] of VIEWS.slice(0, 4)) test('단추 옮기기 화면 ' + name + ': 안내와 그 단추가 옮길 단추에 가리지 않는다', { vp: { width: w, height: h }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); await tools(p); const bad = await p.evaluate(() => { const bad: string[] = []; for (const left of [false, true]) for (const size of ['small', 'big']) { Settings.set('hand.left', left); Settings.set('hud.size', size); page('hud'); pick('seat'); const d = [...document.querySelectorAll('#hud-seat .hs-all b')].map(e => e.getBoundingClientRect()); for (const e of document.querySelectorAll('#hud-seat .hs-card button, #hud-seat .hs-card p')) { const r = e.getBoundingClientRect(), what = [left, size, e.textContent.slice(0, 6)].join(); if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 44) bad.push(what + ' 작다'); if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) bad.push(what + ' 밖'); for (const q of d) { const x = Math.max(r.left, Math.min(r.right, q.x + q.width / 2)), y = Math.max(r.top, Math.min(r.bottom, q.y + q.height / 2)); if (Math.hypot(x - q.x - q.width / 2, y - q.y - q.height / 2) < q.width / 2) { bad.push(what + ' 겹침'); break; } } } HudSeat.shut(false); back(); } return bad; }); assert.deepEqual(bad, []);
});
test('PC 글쇠: 바꾼 글쇠로 움직이고, 옛 글쇠는 듣지 않으며, 화면의 글도 바뀐다. 코드를 칠 때는 바뀌지 않는다', PC, async (p) => {
  await enter(p); await tools(p); const bind = async (id: string, key: string) => { await p.evaluate((id) => { page('keys'); pick('key', id); }, id); await p.keyboard.press(key); }; await bind('bag', 'KeyV'); await bind('quest', 'KeyM'); assert.ok((await p.evaluate(() => document.querySelector<any>('#jn-note').textContent)).includes('지도')); await bind('front', 'ArrowUp'); await p.evaluate(() => pick('key', 'jump')); await p.keyboard.press('Escape'); assert.deepEqual(await p.evaluate(() => [Journey.open, Settings.wait, Settings.key('jump')]), [true, '', 'Space'], 'Esc는 바꾸기만 그만둔다'); await p.evaluate(() => back());
  const st = () => p.evaluate(() => [Journey.open, Journey.tab, V.map.open]); await p.keyboard.press('KeyB'); assert.equal((await st())[0], false); await p.keyboard.press('KeyV'); assert.deepEqual((await st()).slice(0, 2), [true, 'bag']); await p.keyboard.press('KeyM'); assert.deepEqual((await st()).slice(0, 2), [true, 'quest']); await p.keyboard.press('KeyJ'); assert.deepEqual(await st(), [false, 'quest', true], '서로 바뀐 지도 글쇠'); await p.keyboard.press('KeyJ'); await p.evaluate(() => { at(1.2, 60, Math.PI); back(); });
  const run = async (k: string) => { await p.evaluate(() => { at(1.2, 60, Math.PI); __T.frames(3); }); await p.keyboard.down(k); await p.evaluate(() => __T.frames(30)); const v = await p.evaluate(() => Math.hypot(player.vel.x, player.vel.z)); await p.keyboard.up(k); await p.evaluate(() => __T.frames(20)); return v; }; assert.ok(await run('ArrowUp') > 5); assert.ok(await run('KeyW') < 0.5); const t = await p.evaluate(() => [...document.querySelectorAll<any>('#field-keys b, #den-key b')].map(e => e.textContent).join() + '|' + document.querySelector<any>('#map-key').textContent + '|' + document.querySelector<any>('#jn-line').textContent); assert.ok(t.includes('↑ASD') && t.includes('V') && t.includes('|J|') && t.includes('· M'), t);
  await p.evaluate(() => page('save')); await p.click('#st-in'); await p.keyboard.type('bvmj '); assert.deepEqual([await p.evaluate(() => document.querySelector<any>('#st-in').value), (await st())[0]], ['bvmj ', true]); await again(p); assert.equal(await p.evaluate(() => Settings.key('bag')), 'V'); await p.evaluate(() => { page('keys'); pick('ask', 'keys'); pick('ask', 'keys'); }); assert.deepEqual(await p.evaluate(() => [Settings.key('bag'), Settings.moves()]), ['B', 'WASD']);
});
test('저장: 코드에 재료, 진행, 설정이 함께 담기고, 새 주소에서 두 번 눌러 불러온다', TALL, async (p) => {
  await enter(p); await tools(p); const code = await p.evaluate(() => { shopSave().mats.stone = 61; saveShop(); Journey.tell('kill', 'fox', 3); Settings.set('sound.all', 30); Settings.set('hand.left', true); page('save'); return document.querySelector<any>('#st-out').value; }); await p.evaluate(() => localStorage.clear()); await again(p); const note = () => p.evaluate(() => document.querySelector<any>('#jn-note').textContent), put = (code: string) => p.evaluate((code) => { page('save'); document.querySelector<any>('#st-in').value = code; pick('load'); }, code), have = () => p.evaluate(() => [shopSave().mats.stone, Journey.save().foes.fox || 0, Settings.get('sound.all'), Settings.get('hand.left')]);
  const was = await have(); assert.notDeepEqual(was, [61, 3, 30, true]); await put(code); const ask = await note(); assert.ok(ask.includes('꾸미기도 바뀌어') && ask.includes('한 번 더 눌러'), ask); assert.deepEqual(await have(), was, '한 번 눌러서는 바뀌지 않는다');
  const r = await reloads(p, () => { pick('load'); return document.querySelector<any>('#jn-note').textContent; }); assert.ok(/^불러왔어\. 지도 \d+칸도 복원했어\.$/.test(r.said), r.said); assert.deepEqual([r.home, r.hint], [true, ''], '첫 화면으로 돌아오고, 되돌렸다는 말이 없다'); await loaded(p); assert.deepEqual(await have(), [61, 3, 30, true]);
  for (let i = 0; i < 2; i++) { await put('WS1.xx.yy'); assert.ok((await note()).includes('읽을 수 없는')); } assert.deepEqual(await have(), [61, 3, 30, true]);
  await p.evaluate(() => { back(); at(1.2, 90); __T.frames(3); page('save'); }); assert.ok(await p.evaluate(() => document.querySelector<any>('[data-set=load]').disabled), '들판에서 노는 중에는 마법이 바뀌지 않는다');
});
for (const [name, opt] of [['폰', TALL], ['PC', PC]] as [string, any][]) test('첫 화면과 멈춤 화면의 설정 단추 ' + name + ': 들판 밖에서는 설정만 있는 창이 열리고, 닫으면 있던 화면으로 돌아간다', opt, async (p) => {
  await tools(p); await p.evaluate(() => document.querySelector<any>('#gfx-start-btn').click()); const s = () => p.evaluate(() => [Journey.open, document.querySelectorAll<any>('#jn-tabs button').length, startOverlay.classList.contains('hidden'), pauseOverlay.classList.contains('hidden')]); assert.deepEqual(await s(), [true, 0, false, true]); await p.evaluate(() => { pick('page', 'gfx'); }); assert.ok(await p.evaluate(() => document.querySelector<any>('#gfx-box').getBoundingClientRect().height > 100)); await p.evaluate(() => { document.querySelector<any>('#gfx-box [data-gfx], #gfx-box .seg button:nth-child(2)').dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await p.click('#jn-x'); assert.deepEqual(await s(), [false, 0, false, true]); assert.equal(await p.evaluate(() => document.querySelector<any>('#gfx-home').contains(document.querySelector<any>('#gfx-box'))), true);
  await enter(p); await p.evaluate(() => { playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden'); document.querySelector<any>('#gfx-pause-btn').click(); }); const f = await s(); assert.deepEqual([f[0], f[1]], [true, 7]); assert.equal(await p.evaluate(() => Journey.tab), 'set'); await p.click('#jn-x'); assert.deepEqual((await s()).slice(2), [true, false]);
});
test('다른 놀이(모드 프리뷰): 던전 가운데에서도 설정만 열리고, 닫으면 이어진다', { ...TALL, modes: true }, async (p) => {
  await tools(p); const r = await p.evaluate(() => { enterDungeon(); playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); __T.frames(5); document.querySelector<any>('#gfx-hud-btn').click(); if (!Journey.open) openSettings(); const a = [Journey.open, playing, document.querySelectorAll<any>('#jn-tabs button').length]; pick('page', 'eyes'); pick('flip', 'eyes.shake'); Journey.close(); return [...a, Journey.open, playing, DungeonView.feel.shake]; }); assert.deepEqual(r, [true, false, 0, false, true, false]);
});
test('예전에 고른 조작과 연출을 이어받는다', TALL, async (p) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('wizard-sandbox:hero:v1', JSON.stringify({ v: 1, dye: 'moss', ctl: { slow: false, shake: true, help: false, left: true } })); localStorage.setItem('wizard-sandbox:feel:touch:v1', JSON.stringify({ shake: true, flash: false, freeze: false, buzz: false })); }); await again(p);
  assert.deepEqual(await p.evaluate(() => [...['eyes.slow', 'eyes.shake', 'eyes.flash', 'eyes.freeze', 'aim.help', 'hand.left', 'buzz'].map(Settings.get), HeroView.dyeName]), [false, true, true, false, false, true, false, 'moss']);
});
test('공방의 코드 칸: 설정까지 담기고, 다른 주소의 공방에서 불러오면 설정도 바뀐다. 설정이 없는 코드면 그대로 둔다', TALL, async (p) => {
  await enter(p); const go = (code = '') => p.evaluate(shop, code), shop = (code: string) => { player.pos.set(10.5, FieldRules.groundY(10.5, 15) + 1.7, 15); __T.frames(3); openShop('field'); document.querySelector<any>('#shop [data-act=tab][data-val=code]').click(); if (!code) { const v = document.querySelector<any>('#shop-out').value; closeShop(); return v; } const i = document.querySelector<any>('#shop-in'); i.value = code; i.dispatchEvent(new Event('input', { bubbles: true })); for (let k = 0; k < 2; k++) document.querySelector<any>('#shop [data-act=paste]').click(); const n = document.querySelector<any>('#shop-note').textContent; closeShop(); return n; };
  await p.evaluate(() => { Settings.set('sound.music', 30); Settings.set('hud.size', 'big'); }); const code = await go(), now = () => p.evaluate(() => [Settings.get('sound.music'), Settings.get('hud.size')]); await p.evaluate(() => localStorage.clear()); await again(p); assert.deepEqual(await now(), [100, 'mid']); const r = await reloads(p, shop, code); assert.ok(/^불러왔어\. 지도 \d+칸도 복원했어\.$/.test(r.said), r.said); assert.deepEqual([r.home, r.hint], [true, '']); await loaded(p); assert.deepEqual(await now(), [30, 'big'], '다시 읽은 뒤에도 남는다');
  const n = await go(await p.evaluate(() => CR.toCode(shopSave()))); assert.equal(n, '불러왔어. 기존 의뢰 · 설정 · 지도·꾸미기 유지.'); assert.deepEqual(await now(), [30, 'big']);
});
test('깨진 저장이 거듭 생겨도 먼저 남긴 것을 지우지 않고 모두 남긴다: 공방과 그래픽', TALL, async (p) => {
  const keys = await p.evaluate(() => [SHOP_KEY, GFX_STORE_KEY]); await p.addInitScript((keys) => { const bad = sessionStorage.getItem('bad'); if (bad) for (const k of keys) localStorage.setItem(k, bad); }, keys);
  for (const bad of ['{하나', '{둘', '{둘', '{셋']) { await p.evaluate((bad) => sessionStorage.setItem('bad', bad), bad); await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); await p.evaluate(() => { shopSave(); }); }
  for (const k of keys) assert.deepEqual(await p.evaluate((k) => ['', '2', '3', '4'].map(n => localStorage.getItem(k + ':broken' + n)), k), ['{하나', '{둘', '{셋', null], k);
});
for (const [name, opt] of [['폰', TALL], ['PC', PC]] as [string, any][]) test('그래픽 저장이 깨지면 마지막으로 저장한 값으로 돌아가고, 깨진 것은 따로 남긴다: ' + name, opt, async (p) => {
  await p.evaluate(() => setGfx({ particles: 0.65, fpsCap: 30 })); const key = await p.evaluate(() => GFX_STORE_KEY), look = () => p.evaluate((k) => [gfx.preset, gfx.particles, gfx.fpsCap, localStorage.getItem(k + ':broken'), gfxStoreOk], key);
  await p.addInitScript((k) => { if (sessionStorage.getItem('bad')) { localStorage.setItem(k, sessionStorage.getItem('bad')!); if (sessionStorage.getItem('gone')) localStorage.removeItem(k + ':last'); } }, key);
  for (const bad of ['{깨짐', '{"v":1,"preset":"없는 것"}', 'null']) { await p.evaluate(([k, bad]) => { localStorage.removeItem(k + ':broken'); sessionStorage.setItem('bad', bad); }, [key, bad]); await p.reload(); assert.deepEqual(await look(), ['custom', 0.65, 30, bad, true], bad); assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), bad, '여는 것만으로 저장을 바꾸지 않는다'); }
  if (name === '폰') { await p.evaluate(() => sessionStorage.setItem('gone', '1')); await p.reload(); assert.equal((await look())[0], 'low', '사본도 없으면 예전 이름의 값'); }
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), modes = await B.serve() /* 던전은 본편에서 빠지고 모드 프리뷰에만 있다 */, list = tests.filter(t => t[0].includes(only)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, o.modes ? modes.url : s.url, { ...o, fieldOnly: !o.modes }); await f(p); assert.equal(await p.evaluate(() => document.querySelector<any>('#error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 14).join('\n      ')); } finally { if (p) await p.context().close(); } } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); modes.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
