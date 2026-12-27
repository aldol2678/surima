'use strict';
/* 시험용으로 남긴 예전 화면을 openShop()으로 직접 연다. 사람이 누르는 단추가 여는 새 화면은 workshop-neo.e2e.mts가 본다.
 * 공방 화면·마법·재료·저장을 실제 브라우저에서 확인한다.  node docs/workshop.e2e.js [묶음 …]   (묶음: cast slot loot save touch pause)
 * SHOT_DIR=폴더를 주면 화면을 남긴다 */
const assert = require('node:assert'), path = require('node:path'), B = require('./invasion.bot.js'), W = require('../workshop-rules.js');
const want = process.argv.slice(2), PC = { vp: { width: 1280, height: 720 }, gfx: { v: 1, preset: 'low' } }, PHONE = { vp: { width: 390, height: 844 }, touch: true, gfx: { v: 1, preset: 'low' } };
const frames = async (p, n) => { for (let i = 0; i < n; i += 120) await p.evaluate(k => { for (let j = 0; j < k; j++) __frame(); }, Math.min(120, n - i)); };
const shot = async (p, name) => { if (!process.env.SHOT_DIR) return; await p.evaluate(() => __draw()); await p.screenshot({ path: path.join(process.env.SHOT_DIR, name + '.png') }); };
const clean = async (p) => { assert.deepEqual(p.logs, []); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); };
const act = (a, v) => `#shop [data-act="${a}"]` + (v === undefined ? '' : `[data-val="${v}"]`);
const text = (p, sel) => p.evaluate(s => document.querySelector(s).textContent, sel);
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('surima-modes:workshop:v1')));
const enter = async (p) => { await p.evaluate(() => { started = locked = playing = true; document.body.classList.add('playing'); for (const o of [startOverlay, pauseOverlay]) o.classList.add('hidden'); }); };

const GROUPS = {
  /* 700가지를 사격장에서 한 번씩 쏜다. 오류가 없고, 모두 무언가를 맞히고, 끝나면 남는 것이 없다 */
  async cast(url, browser) {
    const all = W.all().filter(r => r.form !== 'wall' && W.PROPS[r.prop].look === r.prop && !W.PROPS[r.prop].fx && (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end))); /* 새 재료(B3)는 docs/workshop-mats.e2e.mts가 본다 */ let miss = [], done = 0; // 벽은 docs/workshop-wall.e2e.mts가, 새 속성은 docs/workshop-elements.e2e.mts가 따로 본다
    await Promise.all([0, 1, 2, 3].map(async w => {
      const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }), mine = all.filter((_, i) => i % 4 === w);
      await p.evaluate(() => { openShop(); shop.fire = 0; physEngine.stepPieces = () => {}; }); // 멀리 있는 마을은 움직이지 않으므로 물리 걸음은 건너뛴다
      const first = await p.evaluate(() => { previewShot(); __T.frames(200); clearSpells(); standDummies(); __T.frames(120); return scene.children.length; });
      for (let i = 0; i < mine.length; i += 25) miss.push(...await p.evaluate(list => list.flatMap(r => {
        clearSpells(); standDummies(); shop.mix = r; previewShot(); let hp = 0, t = 0;
        const start = run.foes.reduce((a, f) => a + f.hp, 0); let least = start;
        do { __frame(); least = Math.min(least, run.foes.reduce((a, f) => a + Math.max(0, f.hp), 0)); t++; } while ((crafts.length) && t < 900);
        const bad = []; if (least > start - 8) bad.push('못 맞힘'); if (crafts.length) bad.push('안 끝남');
        return bad.length ? [[r.prop, r.form, r.path, r.end, ...bad].join(' ')] : [];
      }), mine.slice(i, i + 25)));
      const left = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; }); await clean(p); done += mine.length; assert.equal(left, first, '장면에 남은 것이 쌓인다');
      await p.context().close();
    }));
    assert.deepEqual(miss, []); return `${done}가지 모두 맞히고 끝났다, 오류 0`;
  },
  /* 같은 재료를 길에 넣을 때와 끝에 넣을 때 화면의 움직임과 허수아비가 받은 피해가 다르다 */
  async slot(url, browser) {
    const p = await B.open(browser, url, PC); await p.evaluate(() => { openShop(); shop.fire = 0; });
    const trace = (r) => p.evaluate(r => { clearSpells(); standDummies(); shop.mix = r; previewShot(); const out = [], hit = new Set(); let most = 0;
      for (let i = 0; i < (r.form === 'wall' ? 460 : r.form === 'whirl' ? 330 : 150); i++) { __frame(); most = Math.max(most, crafts.length); run.foes.forEach((f, k) => { if (f.hp < 60) hit.add(k); }); if (i % 5 === 0) out.push(crafts.map(c => c.mesh ? [...c.mesh.position.toArray(), c.mesh.children[0] ? c.mesh.children[0].scale.x * 2 : c.mesh.scale.x * 6].map(x => Math.round(x)).join() : '').join(';')); }
      return { path: out.join('|'), most, hurt: hit.size, zone: run.zones.length }; }, r);
    const rows = [];
    for (const form of Object.keys(W.FORMS)) for (const k of W.FIRST) { /* 새 재료(B3)는 docs/workshop-mats.e2e.mts가 본다: 뿔은 뒤에 적이 있을 때만 길이 달라진다 */
      const a = await trace(W.recipe('fire', form, k)), b = await trace(W.recipe('fire', form, null, k)); assert.notEqual(a.path, b.path, form + ' ' + k); rows.push(1);
    }
    if (process.env.SHOT_DIR) for (const k of W.MATS) for (const [way, r, at] of [['path', W.recipe('fire', 'bolt', k), k === 'tile' ? 30 : 12], ['end', W.recipe('fire', 'bolt', null, k), k === 'stone' ? 75 : k === 'wood' ? 32 : 24]]) {
      await p.evaluate(([r, n]) => { clearSpells(); standDummies(); clearPops(); shop.mix = r; drawShop(); __T.frames(60); previewShot(); __T.frames(n); }, [r, at]); await shot(p, `slot_${way}_${k}`);
    }
    await clean(p); await p.context().close(); return `형태 ${Object.keys(W.FORMS).length} × 재료 4 = ${rows.length}쌍 모두 자리에 따라 움직임이 다르다`;
  },
  /* 재료: 쓰러뜨린 방법이 종류를 정한다. 우리 집은 아무것도 더 주지 않는다. M1 침략에는 재료가 없다 */
  async loot(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }); await p.evaluate(() => { prepareKits(); });
    await enter(p);
    // 같은 시드의 침략을 두 번: 한 번은 시작하자마자 우리 집 바깥 조각을 많이 부순다. 적은 같은 방법으로 쓰러뜨린다
    const play = (wreck) => p.evaluate(async wreck => {
      startCraftInvasion(4); __seed(4); started = playing = true; const had = { ...shopSave().mats };
      if (wreck) { let k = 0; for (const q of pieces) if (q.struct === 1 && k++ % 3 === 0) { breakForTest(q); } }
      for (let i = 0; i < 60 * 200 && run.phase !== 'won' && run.phase !== 'lost'; i++) { if (run.phase === 'prep') run.left = Math.min(run.left, 0.05); for (const f of run.foes) run.wound(f, 999, 'craft', 0, 0, 0); __frame(); }
      return { phase: run.phase, house: invasionWorld.integrity(), loot: { ...loot }, kills: run.stats.kills, gain: Object.fromEntries(Object.keys(had).map(k => [k, shopSave().mats[k] - had[k]])) };
    }, wreck);
    await p.evaluate(() => { window.breakForTest = (q) => { q.pos.y += 40; q.state = 'active'; q.disturbed = true; }; });
    const a = await play(false), b = await play(true);
    assert.equal(a.phase, 'won'); assert.ok(b.house < a.house - 0.1, '집이 부서지지 않았다 ' + b.house); assert.equal(a.kills, b.kills); assert.deepEqual(b.loot, a.loot); assert.deepEqual(Object.fromEntries(Object.keys(a.loot).map(k => [k, a.gain[k]])), a.loot); assert.ok(Object.keys(a.gain).every(k => k in a.loot || a.gain[k] === 0)); /* 침략에서는 새 재료(B3)가 나오지 않는다 */
    // 깔림의 출처: 조각을 적 위에 두고 묻는다
    const src = await p.evaluate(() => { startCraftInvasion(5); const f = run.place('swarm', 0, 40), out = {};
      for (const [name, test] of [['탑', q => q.struct === 2], ['바위', q => q.baseMat === MAT.rock], ['나무', q => TREE_TAGS.includes(q.struct)], ['집', q => q.struct === 1]]) { const q = pieces.find(test), was = q.pos.clone(), st = q.state; q.pos.set(0, 0.5, 40); q.vel.set(0, -8, 0); q.state = 'active'; out[name] = crusherOf(f); q.pos.copy(was); q.vel.set(0, 0, 0); q.state = st; }
      return out; });
    assert.deepEqual(src, { 탑: 'stone', 바위: 'stone', 나무: 'wood', 집: null });
    // 실제로: 석탑을 갈라 북동 무리 위로 넘긴다. 깔린 적은 석재가 된다
    await p.evaluate(() => { startCraftInvasion(1); __seed(1); started = playing = true; __T.bot = __T.towerBot(); __T.n = 0; __T.skipped = 0; __T.last = ''; __T.log = []; });
    let fell = null; for (let i = 0; i < 30 && !fell; i++) { await p.evaluate(() => __T.advance(120)); fell = await p.evaluate(() => run.stats.crushed >= 1 && run.stats.time > __T.cutAt + 4 ? { crushed: run.stats.crushed, loot: { ...loot } } : null); }
    assert.ok(fell && fell.loot.stone >= 1, '탑에 깔렸는데 석재가 없다 ' + JSON.stringify(fell));
    const m1 = await p.evaluate(() => { const was = JSON.stringify(shopSave().mats); startInvasion(4); started = playing = true; for (let i = 0; i < 1500; i++) { for (const f of run.foes) run.wound(f, 999, 'fire', 0, 0, 0); if (run.phase === 'prep') run.left = Math.min(run.left, 0.05); __frame(); } return [run.stats.kills > 0, JSON.stringify(shopSave().mats) === was, document.body.classList.contains('crafted')]; });
    assert.deepEqual(m1, [true, true, false]); await clean(p); await p.context().close();
    return `집을 부순 판(${Math.round(b.house * 100)}%)과 안 부순 판의 재료가 같다: ${JSON.stringify(a.loot)}, 적 ${a.kills}. 탑에 깔린 ${fell.crushed}마리 → 석재 ${fell.loot.stone}`;
  },
  /* 만든 마법이 새로 고침과 다른 브라우저(코드)에서 되살아난다 */
  async save(url, browser) {
    const p = await B.open(browser, url, PC); await p.evaluate(() => openShop());
    await p.click(act('el', 'water')); await p.click(act('form', 'erupt')); await p.click(act('path', 'stone')); await p.click(act('end', 'wood')); await p.fill('#shop-name', '굴뚝'); await p.click(act('make'));
    await p.click(act('equip', '1')); const a = await saved(p); assert.deepEqual([a.spells.at(-1).name, a.slots, a.mats], ['굴뚝', [1, 5, 3, 4], { stone: 0, wood: 0, tile: 6, tooth: 6, horn: 0, spore: 0, moss: 0, char: 0 }]);
    await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); await p.evaluate(() => openShop()); await p.click(act('tab', 'mine'));
    assert.ok((await text(p, '#shop-body')).includes('굴뚝')); assert.deepEqual(await saved(p), a); assert.equal(await p.evaluate(() => loadout[1].form), 'erupt');
    await p.click(act('tab', 'code')); const code = await p.inputValue('#shop-out');
    const q = await B.open(browser, url, PC); await q.evaluate(() => openShop()); await q.click(act('tab', 'code')); await q.fill('#shop-in', code.slice(0, -1)); await q.click(act('paste')); assert.ok((await text(q, '#shop-note')).includes('읽지 못'));
    await q.fill('#shop-in', code); await q.click(act('paste')); await q.click(act('paste')); const b = await saved(q); assert.deepEqual(b, a);
    // 저장이 망가져 있어도 게임은 열린다. 망가진 저장본은 옆에 남긴다
    await q.evaluate(() => localStorage.setItem('surima-modes:workshop:v1', '{깨짐')); await q.reload(); await B.wait(q, () => typeof physReady !== 'undefined' && physReady); await q.evaluate(() => openShop()); await q.click(act('tab', 'mine'));
    assert.ok((await text(q, '#shop-body')).includes('불꽃탄')); assert.equal(await q.evaluate(() => localStorage.getItem('surima-modes:workshop:v1:broken')), '{깨짐');
    await clean(p); await clean(q); await p.context().close(); await q.context().close(); return '새로 고침, 다른 브라우저, 망가진 저장본';
  },
  /* 폰: 손가락만으로 섞기 → 재료 → 시험 → 만들기 → 벼리기 → 네 칸 → 침략 → 시전 → 일시정지에서 칸 바꾸기 → 끝 → 공방 */
  async touch(url, browser) {
    const p = await B.open(browser, url, PHONE), tap = async (s) => { await p.evaluate(q => document.querySelector(q).scrollIntoView({ block: 'center' }), s); await p.tap(s); };
    await p.evaluate(() => { const s = CR.fresh(); for (const k of CR.MATS) s.mats[k] = 20; shopData = s; saveShop(); });
    await p.evaluate(() => openShop()); await frames(p, 60); await shot(p, 'phone_shop');
    for (const s of [act('el', 'wind'), act('form', 'blade'), act('path', 'wood'), act('end', 'tooth')]) await tap(s);
    await frames(p, 25); await shot(p, 'phone_mix'); await tap(act('fire')); await frames(p, 60); await tap('#shop-name'); await p.keyboard.type('긴 날'); await tap(act('make'));
    await tap(act('forge', 'swift')); await tap(act('equip', '2')); await shot(p, 'phone_mine');
    const s = await saved(p); assert.deepEqual([s.spells.at(-1).name, s.spells.at(-1).forge, s.slots[2]], ['긴 날', 'swift', 5]);
    // 가로 넘침이 없고, 누르는 것은 모두 44px 이상
    const small = await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('#shop button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map(b => b.textContent)]); assert.deepEqual(small, [true, []]);
    await tap(act('walk')); await frames(p, 30); await p.tap('.cslot:nth-child(3)'); assert.equal(await p.evaluate(() => craftSel), 2);
    const cast = async () => { await p.evaluate(() => { const b = document.getElementById('btn-cast').getBoundingClientRect(); window.__c = [b.x + b.width / 2, b.y + b.height / 2]; }); const [x, y] = await p.evaluate(() => __c), c = await p.context().newCDPSession(p);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await frames(p, 70); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const m0 = await p.evaluate(() => mana); await cast(); assert.ok(await p.evaluate(() => mana) < m0, '시전되지 않았다'); await frames(p, 20); await shot(p, 'phone_range');
    // 단추끼리 겹치지 않는다
    const overlaps = () => p.evaluate(() => { const r = [...document.querySelectorAll('.cslot, #btn-cast, #btn-jump, #btn-reset, #btn-pause, #gfx-hud-btn, #joystick')].map(e => [e.id || e.textContent, e.getBoundingClientRect()]).filter(([, b]) => b.width), out = [];
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const [a, b] = [r[i][1], r[j][1]], d = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2); if (d < (a.width + b.width) / 2 - 4) out.push(r[i][0] + '/' + r[j][0] + ' ' + Math.round(d)); } return out; });
    assert.deepEqual(await overlaps(), []); await p.setViewportSize({ width: 844, height: 390 }); await frames(p, 10); assert.deepEqual(await overlaps(), []); await shot(p, 'phone_wide'); await p.setViewportSize({ width: 390, height: 844 }); await frames(p, 10);
    await p.tap('#btn-pause'); await p.evaluate(() => openShop()); await tap(act('go')); await frames(p, 30); assert.deepEqual(await p.evaluate(() => [rule.crafted, rule.waves, run.phase, playing]), [true, true, 'prep', true]);
    await p.tap('#btn-pause'); assert.equal(await text(p, '#shop-pause-btn'), '⚗  마법 칸 바꾸기'); await p.evaluate(() => openShop(true)); await tap(act('sel', '1')); await tap(act('equip', '2')); assert.equal(await p.locator(act('make')).count() + await p.locator(act('forge')).count(), 0); await tap(act('close'));
    assert.deepEqual((await saved(p)).slots, [5, 2, 1, 4]); await p.tap('#resume-btn'); await frames(p, 10);
    await p.evaluate(() => { run.left = 0.05; }); await frames(p, 60); await p.tap('.cslot:nth-child(1)'); await cast(); await shot(p, 'phone_invasion');
    await p.tap('#btn-pause'); assert.ok(await p.evaluate(() => document.getElementById('shop-pause-btn').disabled)); await p.tap('#resume-btn');
    await p.evaluate(() => { for (let i = 0; i < 60 * 200 && !resultShown; i++) { if (run.phase === 'prep') run.left = Math.min(run.left, 0.05); for (const f of run.foes) run.wound(f, 999, 'craft', 0, 0, 0); __frame(); } });
    assert.ok(/얻은 재료: .*이빨/.test(await text(p, '#result-loot'))); await shot(p, 'phone_result'); const n = (await saved(p)).mats.tooth; assert.ok(n > 20 - 10);
    await p.evaluate(() => openShop()); assert.ok((await text(p, '#shop-mats')).includes('이빨 ' + n)); await tap(act('close')); await p.tap('#sr-pick'); await p.tap('#start-btn'); await frames(p, 10);
    assert.deepEqual(await p.evaluate(() => [rule === InvasionRules.MODES.free, run, blockers.length, crafts.length, document.body.className.includes('crafted'), pieces.filter(q => q.pos.distanceTo(q.home || q.pos) > 0.01).length]), [true, null, 0, 0, false, 0]);
    await clean(p); await p.context().close(); return '폰 크기에서 손가락만으로 끝까지, 자유 모드로 돌아오면 흔적 없음';
  },
  /* PC: 진짜 마우스 잠금으로 공방 ↔ 사격장 ↔ 침략. 마우스를 놓아도 일시정지 화면이 공방을 덮지 않는다. 키 1~5, 글자 입력 */
  async pause(url, browser) {
    const p = await B.open(browser, url, { ...PC, scale: process.env.SHOT_DIR ? 2 : 1 }); await p.evaluate(() => openShop()); await frames(p, 48); await shot(p, 'pc_shop');
    await p.click(act('preset', '5')); await p.click(act('end', 'tile')); await p.click('#shop-name'); await p.keyboard.type('12r불'); assert.equal(await p.inputValue('#shop-name'), '12r불'); assert.equal(await p.evaluate(() => craftSel), 0); await p.click(act('make'));
    await p.click(act('walk')); await B.wait(p, () => locked); await p.keyboard.press('Digit3'); assert.equal(await p.evaluate(() => craftSel), 2); await p.keyboard.press('Digit5'); assert.ok(await p.evaluate(() => cleaveMode())); await p.keyboard.press('Digit8'); assert.ok(await p.evaluate(() => cleaveMode())); await p.keyboard.press('Digit1');
    await p.evaluate(() => document.exitPointerLock()); await B.wait(p, () => !locked); assert.ok(await p.isVisible('#pause-overlay')); await p.evaluate(() => openShop()); assert.deepEqual([await p.isVisible('#pause-overlay'), await p.isVisible('#shop')], [false, true]);
    await p.click(act('go')); await B.wait(p, () => locked); assert.equal(await p.isVisible('#shop'), false); await p.evaluate(() => openShop()); await B.wait(p, () => !locked); assert.deepEqual([await p.isVisible('#pause-overlay'), await p.isVisible('#shop')], [false, true]);
    // 마력이 모자라면 나가지 않는다. 탑이 무너지면 느리게 찬다
    const m = await p.evaluate(() => { startCraftInvasion(1); started = playing = locked = true; mana = 3; const k = crafts.length; castSlot(1); const same = crafts.length === k && mana === 3; __frame(); const a = mana; __T.frames(60); const up = mana - a; for (const q of pieces) if (q.struct === 2) q.pos.y += 30; __T.frames(40); const b = mana; __T.frames(60); return [same, up, mana - b]; });
    assert.ok(m[0] && Math.abs(m[1] - 12) < 0.3 && Math.abs(m[2] - 8) < 0.3, String(m));
    // 그래픽 설정은 PC와 폰이 따로다
    assert.equal(await p.evaluate(() => GFX_STORE_KEY), 'surima-modes:gfx:v1'); const q = await B.open(browser, url, PHONE); assert.equal(await q.evaluate(() => GFX_STORE_KEY), 'surima-modes:gfx:touch:v1'); await q.context().close();
    await clean(p); await p.context().close(); return '마우스 잠금, 키, 글자 입력, 마력, 그래픽 설정 분리';
  },
};
(async () => {
  const s = await B.serve(), b = await B.launch(); let bad = 0;
  // cast는 네 쪽을 함께 쓰므로 나머지가 끝난 뒤에 혼자 돌린다
  const list = Object.keys(GROUPS).filter(k => !want.length || want.includes(k)), one = async (k) => { const t = Date.now(); try { console.log(`확인  ${k}: ${await GROUPS[k](s.url, b)} (${Math.round((Date.now() - t) / 1000)}초)`); } catch (e) { bad++; console.log(`실패  ${k}: ${e.stack.slice(0, 900)}`); } };
  await Promise.all(list.filter(k => k !== 'cast').map(one)); if (list.includes('cast')) await one('cast');
  await b.close(); s.close(); process.exitCode = bad ? 1 : 0;
})();
