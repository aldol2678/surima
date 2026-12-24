/* 두 공방(docs/WORKSHOP_TWO.md)을 실제 게임 페이지에서 확인한다: node docs/workshop-two.e2e.mts [묶음 …]   (묶음: cast secret heat flow old)
 * 규칙의 수치는 workshop-two.test.mts가, 화면이 여러 크기에 맞는지는 workshop-neo.e2e.mts가 본다. SHOT_DIR=폴더를 주면 화면을 남긴다 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import B from './invasion.bot.js';
import W from '../workshop-rules.js';
const want = process.argv.slice(2), LOW = { v: 1, preset: 'low' }, KEY = 'wizard-sandbox:workshop:v1';
const PC = { vp: { width: 1280, height: 720 }, gfx: LOW }, TALL = { vp: { width: 390, height: 844 }, touch: true, gfx: LOW };
const BASE = JSON.parse(fs.readFileSync(new URL('./baseline/workshop-700.json', import.meta.url), 'utf8'));
const shot = async (p, name: string) => { if (!process.env.SHOT_DIR) return; await p.evaluate(() => __draw()); await p.screenshot({ path: path.join(process.env.SHOT_DIR, name + '.png') }); };
const clean = async (p) => { assert.deepEqual(p.logs, []); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); };
const tools = (p) => p.evaluate(() => {
  window.__T = window.__T || { frames(n) { while (n--) __frame(); } }; window.CR = WorkshopRules;
  window.tap = (sel) => { const b = document.querySelector<any>('#ws-win ' + sel); if (!b) throw new Error('단추 없음 ' + sel); b.click(); };
  window.rich = () => { const s = shopSave(); for (const k of CR.MATS) s.mats[k] = 60; saveShop(); Workshop.draw(); };
});
const openNeo = async (p) => { await tools(p); await p.evaluate(() => { document.getElementById('shop-btn').click(); __T.frames(30); }); };
// 사격장에서 한 발 쏘고 끝날 때까지 본다 (예전 화면의 사격장을 쓴다: 허수아비 다섯과 벽)
const range = (p) => p.evaluate(() => { openShop(); shop.fire = 0; physEngine.stepPieces = () => {};
  window.fire1 = (r, max = 900, tough = false) => { clearSpells(); standDummies(); shop.mix = r; previewShot(); const foes = run.foes.slice(); if (tough) for (const f of foes) f.hp = 1e5; const hp0 = foes.map(f => f.hp), low = hp0.slice(); let t = 0, trail = 0, wait = 0, first = 0; // 쓰러진 허수아비는 목록에서 빠지므로 처음의 것을 쥐고 본다
    do { __frame(); t++; foes.forEach((f, i) => { low[i] = Math.min(low[i], Math.max(0, f.hp)); }); if (!first && low.some((v, i) => v < hp0[i])) first = t; if (crafts.some(u => u.trail)) trail++; if (crafts.some(u => u.den && u.den.kind === 'wait')) wait++; } while (crafts.length && t < max);
    return { t, first, trail, wait, hurt: hp0.reduce((a, v, i) => a + v - low[i], 0), hit: low.filter((v, i) => v < hp0[i]).length, left: crafts.length }; }; });

const GROUPS: Record<string, (url: string, browser: any) => Promise<string>> = {
  /* 2,044가지(보통 불 700 + 약한 불 672 + 센 불 672)를 사격장에서 한 번씩 쏜다. 오류가 없고, 모두 무언가를 맞히고, 끝나면 남는 것이 없다 */
  async cast(url, browser) {
    const all = W.allHeats().filter((r: any) => r.form !== 'wall' && W.PROPS[r.prop].look === r.prop && !W.PROPS[r.prop].fx && (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end))); assert.equal(all.length, 2044); /* 새 속성은 docs/workshop-elements.e2e.mts가 따로 본다. */ /* 벽 511가지는 오래 서 있어 docs/workshop-wall.e2e.mts가 따로 본다 */ const miss: string[] = []; let done = 0;
    await Promise.all([0, 1, 2, 3].map(async w => {
      const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }), mine = all.filter((_, i) => i % 4 === w); await tools(p); await range(p);
      const first = await p.evaluate(() => { previewShot(); __T.frames(200); clearSpells(); standDummies(); __T.frames(120); return scene.children.length; });
      for (let i = 0; i < mine.length; i += 20) miss.push(...await p.evaluate(list => list.flatMap(r => { const o = fire1(r), bad = []; if (o.hurt < 8) bad.push('못 맞힘'); if (o.left) bad.push('안 끝남');
        return bad.length ? [[r.prop, r.form, r.path, r.end, r.heat || 'mid', ...bad].join(' ')] : []; }), mine.slice(i, i + 20)));
      const left = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; }); await clean(p); done += mine.length; assert.equal(left, first, '장면에 남은 것이 쌓인다');
      await p.context().close();
    }));
    assert.deepEqual(miss, []); return `${done}가지 모두 맞히고 끝났다, 오류 0`;
  },

  /* 비법 셋을 속성 7 × 형태 4로 쏜다 (84발). 모두 맞히고 끝나며, 여러 번에 나뉘어 터진다. 허수아비가 실제로 받은 피해도 적어 둔다 */
  async secret(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await tools(p); await range(p); const notes: string[] = [];
    for (const id of Object.keys(W.SECRETS)) { const S = W.SECRETS[id], list = Object.keys(W.PROPS).flatMap(prop => Object.keys(W.FORMS).map(form => ({ prop, form, path: S.path, end: S.end, forge: null, name: '', heat: S.heat })));
      assert.equal(list.length, Object.keys(W.PROPS).length * Object.keys(W.FORMS).length); for (const r of list) assert.equal(W.compile(r).secret, id);
      const out = await p.evaluate(list => list.map(r => { const bare = fire1({ ...r, path: null, end: null, heat: undefined }, 900, true), o = fire1(r, 900, true); /* 쓰러지지 않게 해 두고 받은 피해를 다 센다 */ return { ...o, bare: bare.hurt }; }), list);
      out.forEach((o, i) => { const r = list[i], tag = `${S.name} ${r.prop} ${r.form}`; assert.ok(o.hurt >= 8, tag + ' 못 맞힘'); assert.equal(o.left, 0, tag + ' 안 끝남'); assert.ok(o.wait > 0 || o.t > 60, tag + ' 한 번에 끝났다'); });
      const ratio = out.map(o => o.hurt / o.bare).sort((a, c) => a - c); notes.push(`${S.name}: 촉매 없는 같은 마법의 ${ratio[0].toFixed(1)}~${ratio[ratio.length - 1].toFixed(1)}배(가운데 ${ratio[ratio.length >> 1].toFixed(1)})`);
      if (process.env.SHOT_DIR) for (const form of Object.keys(W.FORMS)) { await p.evaluate(([r, n]) => { clearSpells(); standDummies(); shop.mix = r; drawShop(); previewShot(); __T.frames(n); }, [{ prop: 'fire', form, path: S.path, end: S.end, forge: null, name: '', heat: S.heat }, id === 'chimney' ? 50 : 70] as const); await shot(p, `secret-${id}-${form}`); }
    }
    // 재료나 불이 하나 다르면 비법이 아니다 (보통 촉매로 나간다)
    assert.equal(W.compile({ prop: 'fire', form: 'bolt', path: 'stone', end: 'wood', forge: null, name: '' }).secret, null); assert.equal(W.compile({ prop: 'fire', form: 'bolt', path: 'wood', end: 'stone', forge: null, name: '', heat: 'high' }).secret, null);
    await clean(p); await p.context().close(); return `${3 * Object.keys(W.PROPS).length * Object.keys(W.FORMS).length}발 모두 맞히고 끝났다. 사격장에 서 있는 허수아비 다섯이 받은 피해의 합 — ${notes.join(', ')}`;
  },

  /* 세 불이 다르게 보이고 다르게 듣는다: 약한 불만 자취를 남기고(4초), 센 불은 폭이 좁고 한 대가 세다 */
  async heat(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await tools(p); await range(p); const rows: string[] = [];
    for (const form of Object.keys(W.FORMS)) { const mk = (heat) => { const r: any = { prop: 'fire', form, path: 'stone', end: null, forge: null, name: '' }; if (heat) r.heat = heat; return r; };
      const [low, mid, high] = await p.evaluate(list => list.map(r => fire1(r)), [mk('low'), mk(null), mk('high')]);
      assert.ok(low.trail >= 200 && low.trail <= 260, `${form} 약한 불의 자취 ${low.trail}프레임`); assert.equal(mid.trail, 0); assert.equal(high.trail, 0); assert.ok(low.t > mid.t + 200, '자취가 남아 있는 동안은 끝나지 않는다');
      const P = [mk('low'), mk(null), mk('high')].map(r => W.compile(r)); assert.ok(P[0].radius[0] > P[1].radius[0] && P[1].radius[0] > P[2].radius[0]); assert.ok(P[0].damage < P[1].damage && P[1].damage < P[2].damage); assert.ok(P[2].mana > P[1].mana);
      rows.push(`${form} ${Math.round(low.hurt)}/${Math.round(mid.hurt)}/${Math.round(high.hurt)} (${low.hit}/${mid.hit}/${high.hit}명)`);
      if (process.env.SHOT_DIR) for (const [heat, n] of [['low', 150], [null, 24], ['high', 24]] as const) { await p.evaluate(([r, n]) => { clearSpells(); standDummies(); shop.mix = r; drawShop(); previewShot(); __T.frames(n); }, [mk(heat), form === 'erupt' ? n + 30 : n] as const); await shot(p, `heat-${form}-${heat || 'mid'}`); }
    }
    // 솥의 불도 세기에 따라 다르다 (무대)
    await p.evaluate(() => { closeShop(); document.getElementById('shop-btn').click(); __T.frames(30); tap('[data-do=room]'); tap('[data-do=mat][data-val=stone]'); });
    for (const h of ['low', '', 'high']) { await p.evaluate(h => { tap(`[data-do=heat][data-val="${h}"]`); __T.frames(90); }, h); await shot(p, `pot-${h || 'mid'}`); }
    await clean(p); await p.context().close(); return `약/보통/센 불의 허수아비 피해 합 — ${rows.join(', ')}`;
  },

  /* 두 공방의 흐름: 누르는 횟수, 오가는 단추가 고르던 것을 들고 가는가, 달이기·풀기·끼우기의 재료 */
  async flow(url, browser) {
    const p = await B.open(browser, url, TALL); await openNeo(p);
    const fresh = (mats: number) => p.evaluate((mats) => { const s = shopSave(), f = CR.fresh(); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, f); for (const k of CR.MATS) s.mats[k] = mats; saveShop(); Workshop.act('tab', 'mine', document.body); if (Workshop.room === 'alchemy') Workshop.act('room', '', document.body); Workshop.act('tab', 'make', document.body); Workshop.brewed = null; Workshop.cat = { path: null, end: null, heat: null }; Workshop.seat = 'path'; Workshop.mix = null; Workshop.draw(); __T.frames(200); }, mats);
    const run1 = (steps: string[]) => p.evaluate((steps) => { if (Workshop.win.dataset.mode === 'make') Workshop.act('part', 'prop', document.body); for (const sel of steps) { tap(sel); __T.frames(3); } __T.frames(200); const s = shopSave(), q = s.spells.at(-1); return { q, slots: s.slots.slice(), mats: { ...s.mats }, shelf: structuredClone(s.shelf), book: s.book.slice(), known: s.known.slice(), room: Workshop.win.dataset.room, mode: Workshop.win.dataset.mode }; }, steps);
    const taps: Record<string, number> = {};
    // ① 촉매 없이: 속성 → 만들기 → 끼우기. 재료가 하나도 없어도 된다
    await fresh(0); let steps = ['[data-do=prop][data-val=storm]', '[data-do=make]', '[data-do=equip]'], r = await run1(steps); taps['촉매 없이'] = steps.length;
    assert.equal(r.q.prop, 'storm'); assert.equal(r.q.path, null); assert.ok(r.slots.includes(r.q.id), '칸에 끼워졌다'); assert.deepEqual(r.mats, { stone: 0, wood: 0, tile: 0, tooth: 0, horn: 0, spore: 0, moss: 0, char: 0 });
    // ② 새 촉매를 달여 1번 마법에: 연금술 공방으로 → 재료 → 불 → 달이기 → 이 촉매로 마법 만들기 → 만들기 → 끼우기
    await fresh(30); const first = await p.evaluate(() => CR.find(shopSave(), shopSave().slots[0]));
    const ask = await p.evaluate(() => { tap('[data-do=room]'); const pane = document.getElementById('ws-pane').textContent, title = document.getElementById('ws-title').textContent, mats = document.getElementById('ws-mats').textContent; tap('[data-do=room]'); return { q: (pane.match(/\?/g) || []).length, title, mats, back: document.getElementById('ws-title').textContent, mats2: document.getElementById('ws-mats').textContent }; });
    assert.equal(ask.title, '연금술 공방'); assert.equal(ask.back, '마법 공방'); assert.ok(ask.q >= 4, '처음 넣는 재료는 ?로 보인다'); assert.ok(ask.mats.includes('30')); assert.equal(ask.mats2, '', '마법 공방의 윗줄에는 재료 개수가 없다');
    steps = ['[data-do=room]', '[data-do=mat][data-val=stone]', '[data-do=heat][data-val=low]', '[data-do=brew]', '[data-do=tomagic]', '[data-do=make]', '[data-do=equip]']; r = await run1(steps); taps['새 촉매를 달여 1번 마법에 (불도 고름)'] = steps.length;
    assert.equal(r.q.prop, first.prop); assert.equal(r.q.form, first.form); assert.equal(r.q.path, 'stone'); assert.equal(r.q.heat, 'low'); assert.equal(r.room, 'magic'); assert.deepEqual(r.shelf, {}, '끼우면 선반에서 하나가 없어진다');
    assert.deepEqual(r.mats, { stone: 30 - W.MAKE, wood: 30, tile: 30, tooth: 30, horn: 30, spore: 30, moss: 30, char: 30 }); assert.deepEqual(r.book, ['stone.-.low']); assert.deepEqual(r.known, ['stone:path']);
    // ③ 아는 촉매로: 속성 → 형태 → 촉매 칸 → 촉매 → 만들기 → 칸 → 끼우기. 선반이 비었으면 재료를 내고 바로 만든다
    steps = ['[data-do=prop][data-val=water]', '[data-do=part][data-val=form]', '[data-do=form][data-val=blade]', '[data-do=part][data-val=cat]', '[data-do=cat][data-val="stone.-.low"]', '[data-do=make]', '[data-do=equip]'];
    const label = await p.evaluate(() => { tap('[data-do=part][data-val=cat]'); const t = document.querySelector('#ws-pane [data-do=cat][data-val="stone.-.low"]').textContent; tap('[data-do=part][data-val=prop]'); return t; }); assert.ok(label.includes('재료') && label.includes('석재'), label);
    r = await run1(steps); taps['아는 촉매로 (속성과 형태도 고름)'] = steps.length; assert.equal(r.q.prop, 'water'); assert.equal(r.q.form, 'blade'); assert.equal(r.q.path, 'stone'); assert.equal(r.q.heat, 'low'); assert.equal(r.mats.stone, 30 - 2 * W.MAKE);
    // ④ 속성과 형태를 고르다 새로 달이러 간다: 고르던 것을 들고 갔다가 촉매를 끼운 채 돌아온다
    steps = ['[data-do=prop][data-val=lava]', '[data-do=part][data-val=form]', '[data-do=form][data-val=erupt]', '[data-do=room]', '[data-do=mat][data-val=tooth]', '[data-do=mat][data-val=tile]', '[data-do=heat][data-val=high]', '[data-do=brew]', '[data-do=tomagic]', '[data-do=make]', '[data-do=equip]'];
    r = await run1(steps); taps['새로 달이고 속성과 형태도 고름 (재료 둘, 불)'] = steps.length; assert.equal(r.q.prop, 'lava'); assert.equal(r.q.form, 'erupt'); assert.equal(r.q.path, 'tooth'); assert.equal(r.q.end, 'tile'); assert.equal(r.q.heat, 'high');
    // '+ 새로 달이기'로 가도 같다. 가는 길에 끼워 둔 촉매는 솥에 담긴다
    const via = await p.evaluate(() => { tap('[data-do=part][data-val=prop]'); tap('[data-do=prop][data-val=wind]'); tap('[data-do=part][data-val=cat]'); tap('[data-do=cat][data-val="stone.-.low"]'); tap('[data-do=tobrew]'); const a = { room: Workshop.win.dataset.room, cat: { ...Workshop.cat }, cap: document.getElementById('ws-cap').textContent, from: Workshop.from };
      tap('[data-do=room]'); return { ...a, mix: { ...Workshop.mix }, room2: Workshop.win.dataset.room }; });
    assert.equal(via.room, 'alchemy'); assert.deepEqual(via.cat, { path: 'stone', end: null, heat: 'low' }); assert.ok(via.from); assert.ok(via.cap.includes('고르던'), via.cap); assert.equal(via.room2, 'magic'); assert.equal(via.mix.prop, 'wind'); assert.equal(via.mix.path, 'stone'); assert.equal(via.mix.heat, 'low');
    // 달이기와 풀기: 쓰지 않은 촉매를 풀면 낸 재료가 그대로 돌아온다. 책에는 남는다
    await fresh(30); const un = await p.evaluate(() => { tap('[data-do=room]'); tap('[data-do=mat][data-val=wood]'); tap('[data-do=mat][data-val=tooth]'); tap('[data-do=brew]'); __T.frames(200); const s = shopSave(), mid = { mats: { ...s.mats }, n: CR.shelfCount(s), card: document.getElementById('ws-card').textContent, foot: document.getElementById('ws-foot').textContent };
      tap('[data-do=unbrew]'); __T.frames(30); return { mid, mats: { ...s.mats }, n: CR.shelfCount(s), book: s.book.slice(), note: document.getElementById('ws-note').textContent, stored: JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')) }; });
    assert.deepEqual(un.mid.mats, { stone: 30, wood: 30 - W.MAKE, tile: 30, tooth: 30 - W.MAKE, horn: 30, spore: 30, moss: 30, char: 30 }); assert.equal(un.mid.n, 1); assert.ok(un.mid.card.includes('새로 알았다'), un.mid.card); assert.ok(un.mid.foot.includes('이 촉매로 마법 만들기'));
    assert.deepEqual(un.mats, { stone: 30, wood: 30, tile: 30, tooth: 30, horn: 30, spore: 30, moss: 30, char: 30 }); assert.equal(un.n, 0); assert.deepEqual(un.book, ['wood.tooth.mid']); assert.ok(un.note.includes('돌려받은'), un.note); assert.deepEqual(un.stored.mats, un.mats); assert.deepEqual(un.stored.shelf, {});
    // 낌새: 재료 둘이 비법과 맞고 불만 다르면 언제나 말해 준다. 비법을 찾으면 그렇게 말한다
    const hint = await p.evaluate(() => { Workshop.act('clear', '', document.body); tap('[data-do=seat][data-val=path]'); tap('[data-do=mat][data-val=stone]'); tap('[data-do=mat][data-val=wood]'); tap('[data-do=brew]'); __T.frames(200); const a = document.querySelector('#ws-card .ws-hint')?.textContent || '';
      tap('[data-do=anew]'); tap('[data-do=heat][data-val=high]'); const est = document.getElementById('ws-card').textContent; tap('[data-do=brew]'); __T.frames(200); const b = document.getElementById('ws-card').textContent; tap('[data-do=tab][data-val=book]'); return { a, est, b, book: document.getElementById('ws-pane').textContent, hints: shopSave().hints.slice() }; });
    assert.ok(hint.a.includes('불'), hint.a); assert.ok(!hint.est.includes('굴뚝'), '달이기 전에는 비법이 보이지 않는다'); assert.ok(hint.b.includes('굴뚝') && hint.b.includes('비법을 찾았다'), hint.b); assert.ok(hint.book.includes('비법 1/6'), hint.book); assert.ok(hint.hints.length >= 1);
    // 대신 내기는 석재·목재·기와끼리만: 석재만으로는 이빨 촉매를 못 달인다
    await fresh(0); const swap = await p.evaluate(() => { const s = shopSave(); s.mats.stone = 60; saveShop(); tap('[data-do=room]'); tap('[data-do=mat][data-val=tooth]'); const b = document.querySelector<any>('#ws-foot [data-do=brew]'), tooth = { off: b.disabled, text: b.textContent };
      tap('[data-do=seat][data-val=path]'); tap('[data-do=mat][data-val=wood]'); tap('[data-do=seat][data-val=end]'); tap('[data-do=mat][data-val=""]'); const c = document.querySelector<any>('#ws-foot [data-do=brew]'); return { tooth, wood: { off: c.disabled, text: c.textContent } }; });
    assert.equal(swap.tooth.off, true); assert.ok(swap.tooth.text.includes('이빨'), swap.tooth.text); assert.equal(swap.wood.off, false); assert.ok(swap.wood.text.includes('석재 ' + W.MAKE * W.SWAP), swap.wood.text);
    // 미리 보기를 옆으로 밀면 촉매를 얹어 볼 칸이 바뀐다 (화살표 단추도 같다)
    await fresh(30); const sw = await p.evaluate(() => { Workshop.act('tab', 'mine', document.body); tap('[data-do=room]'); const hole = document.getElementById('ws-hole'), r = hole.getBoundingClientRect(), ev = (t, x) => hole.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: r.top + 40, bubbles: true }));
      const b0 = Workshop.base; ev('pointerdown', r.left + 220); ev('pointerup', r.left + 120); const b1 = Workshop.base; hole.click(); const b1b = Workshop.base; tap('.ws-arrow.l'); const b2 = Workshop.base; return { b0, b1, b1b, b2, arrows: Workshop.win.dataset.arrows, cap: document.getElementById('ws-cap').textContent }; });
    assert.equal(sw.arrows, 'on'); assert.equal(sw.b1, (sw.b0 + 1) % 4); assert.equal(sw.b1b, sw.b1, '밀고 난 뒤의 click은 아무것도 하지 않는다'); assert.equal(sw.b2, sw.b0); assert.ok(sw.cap.includes(`${sw.b0 + 1}번`), sw.cap);
    await shot(p, 'two-flow-end'); await clean(p); await p.context().close(); return '누른 횟수 — ' + Object.entries(taps).map(([k, v]) => `${k} ${v}`).join(', ');
  },

  /* 옛 저장: 두 공방 전의 저장을 열면 ?가 없고, 가진 마법의 촉매가 조합 책에 들어 있어 바로 다시 만든다 */
  async old(url, browser) {
    const p = await B.open(browser, url, TALL), old = BASE.saves[0]; await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(old.save)]); await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); await openNeo(p);
    const r = await p.evaluate(() => { const s = shopSave(); tap('[data-do=room]'); const pane = document.getElementById('ws-pane').textContent; tap('[data-do=mat][data-val=tooth]'); tap('[data-do=mat][data-val=tooth]'); const card = document.getElementById('ws-card').textContent;
      tap('[data-do=tab][data-val=book]'); const n = document.querySelectorAll('#ws-pane [data-do=page]').length; tap('[data-do=room]'); tap('[data-do=part][data-val=cat]'); const cats = document.querySelectorAll('#ws-pane [data-do=cat]').length; return { pane, card, n, cats, known: s.known.length, book: s.book.slice(), code: CR.toCode(s) }; });
    const want = [...new Set(old.save.spells.filter(q => q.path || q.end).map(q => `${q.path || '-'}.${q.end || '-'}.mid`))];
    assert.equal((r.pane.match(/\?/g) || []).length, 4, r.pane); /* 옛 재료 넷은 모두 알고, 새 재료 넷(B3)만 `?`다 */ assert.ok(!r.card.includes('?'), r.card); assert.equal(r.known, 8); assert.deepEqual(r.book.slice().sort(), want.slice().sort()); assert.equal(r.n, want.length); assert.equal(r.cats, want.length + 1); assert.equal(r.code, old.code, '열기만 해서는 공유 코드가 바뀌지 않는다');
    await shot(p, 'two-old'); await clean(p); await p.context().close(); return `옛 저장의 마법 ${old.save.spells.length}개, 책에 촉매 ${want.length}가지, ? 없음`;
  },
};

const s = await B.serve(), b = await B.launch(); let bad = 0;
for (const k of Object.keys(GROUPS)) { if (want.length && !want.includes(k)) continue; const t = Date.now();
  try { console.log(`확인  ${k}: ${await GROUPS[k](s.url, b)} (${Math.round((Date.now() - t) / 1000)}초)`); } catch (e: any) { bad++; console.log(`실패  ${k}\n${String(e.stack || e).slice(0, 2500)}`); } }
await b.close(); s.close(); process.exitCode = bad ? 1 : 0;
