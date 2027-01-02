/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/1-verify.cjs — 반증용 다른 길 (1-save-browser.cjs와 준비가 다르다)
   F2 탭 두 개, 첫 화면에만 있던 탭에서 이어하기 + 의뢰 창 단추만 누르기   E2 적 앞에서 Shift 블링크로 발동 → 싸움이 끝난 뒤 마을로 → 보상
   D2 가득 찬 채 보상 뒤 더 놀기   G2 실제 용량 한도에서 처치 뒤 알림   H2 불러오는 도중 렌더러를 정말로 죽인다 */
const H = require('../harness.cjs'), { execSync } = require('node:child_process'), K = 'wizard-sandbox:', W = K + 'workshop:v1', Q = K + 'journey:v1', E = K + 'exp:v1';
const only = (process.argv[2] || '').split(',').filter(Boolean);
const quest = { v: 1, quests: { 'q.hunt.fox': { state: 'on', got: [4], made: [] } }, track: 'q.hunt.fox', guide: { state: 'done', step: '', got: 0 }, foes: { fox: 9, giant: 2 } };
const forest = { ...quest, quests: { 'q.forest.seasons': { state: 'on', got: [1, 2, 1, 1], made: [] } }, track: 'q.forest.seasons', foes: { fox: 9, giant: 2, 'isle-049': 0, 'isle-025': 2, 'isle-028': 1, 'isle-108': 1 }, research: { 'isle-049': true } };
const note = (zone, kind, how, seen) => ({ zone, kind, how, got: true, seen }), exp = { v: 1, solved: true, notes: { 'exp.meadow.r': note('meadow', 'R', 'read', []), 'exp.meadow.e': note('meadow', 'E', 'watch', ['fox']), 'exp.valley.w': note('valley', 'W', 'compare', ['high', 'low']) } };
const fill = () => { let n = 0; for (let s = 1 << 23; s >= 1; s >>= 1) try { localStorage.setItem('fill', 'x'.repeat(n + s)); n += s; } catch {} };
const click = (p, sel) => p.evaluate(s => { const b = document.querySelector(s); b?.click(); return b ? document.getElementById('jn-note').textContent : '단추 없음'; }, sel);
H.run(async ({ open, log }) => {
  const T = async (n, f) => { if (only.length && !only.includes(n.slice(0, 2))) return; log('\n== ' + n); try { for (const [k, v] of Object.entries(await f())) log('  ' + k + ': ' + JSON.stringify(v)); } catch (e) { log('  실패: ' + e.message.slice(0, 500)); } };
  const p = await open({ clock: 'fake' });
  const boot = async s => { await p.evaluate(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); }, s); await p.reload(); await H.ready(p); };
  const shop = await p.evaluate(() => {
    const r = GrowthRules.create(Growth.data, Growth.eq.data), eq = r.eq, g = r.fresh(), s = WorkshopRules.fresh();
    for (let i = 0; i < 40; i++) { r.apply(g, 'event', { type: 'kill', id: 'giant', n: 1500 }); eq.loot(g, 'giant', 'meadow'); }
    r.apply(g, 'promote'); r.apply(g, 'promote');
    const lv = r.level(g).level, id = eq.data.items.find(i => i.slot === 'boots' && i.family === 'magic').id;
    const w = [eq.trade(g, lv, 'claim', { boss: 'giant', win: 21, id }), eq.trade(g, lv, 'equip', { id })].filter(Boolean); if (w.length || !r.clean(JSON.parse(JSON.stringify(g)))) throw Error('준비 실패 ' + w);
    s.growth = g; s.mats.tile = 9; return JSON.parse(JSON.stringify(s));
  });
  // 장마다 await로 끊는다: 한 evaluate 안에서 이어 돌리면 미뤄 둔 저장(queueMicrotask)이 맨 끝에 몰려 실제와 달라진다
  await T('E2 싸움 중 Shift 블링크로 장화 발동 → 마을 → 숲 보상', async () => {
    await boot({ [W]: shop, [Q]: forest, [E]: exp }); await H.enterField(p);
    const r = await p.evaluate(async () => { const o = {}, f = run.foes.find(f => f.kind === 'fox' && !f.dead), put = (x, z) => { player.pos.set(x, FieldRules.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); }, step = async () => { __frame(); await null; };
      put(f.x, f.z - 4); player.yaw = Math.PI; let n = 0; while (!FieldView.fighting() && n++ < 600) await step(); o['싸움 시작까지 장'] = n;
      const key = (t, c) => document.dispatchEvent(new KeyboardEvent(t, { code: c, bubbles: true })); key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); await step(); key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); o['블링크로 생긴 쉬는 시간'] = { ...Growth.state().cooldown };
      for (const g of run.foes) if (!g.dead && Math.hypot(g.x - player.pos.x, g.z - player.pos.z) < 40) run.wound(g, 99999, 'craft', 0, 0, 0);
      n = 0; do { await step(); n++; } while (FieldView.fighting() && n < 900); o['싸움이 끝나기까지 초'] = +(n / 60).toFixed(1); FieldView.goHome(); for (let i = 0; i < 20; i++) await step();
      o['마을'] = FieldView.atHome(); Journey.show('quest'); return o; });
    const cd = () => p.evaluate(() => [Growth.state().cooldown.boots, JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')).growth.cooldown.boots]), sel = '#jn-win [data-do="claim"][data-val="q.forest.seasons"]';
    r['남은 쉬는 시간 [기억, 기기]'] = await cd(); r['받기'] = await click(p, sel); await p.evaluate(async () => { for (let i = 0; i < 900; i++) { __frame(); await null; } }); r['창을 연 채 15초 뒤 [기억, 기기]'] = await cd(); r['창을 연 채 15초 뒤 받기'] = await click(p, sel);
    await p.evaluate(async () => { Journey.close(); locked = playing = true; pauseOverlay.classList.add('hidden'); for (let i = 0; i < 780; i++) { __frame(); await null; } Journey.show('quest'); }); r['닫고 13초 뒤 받기'] = await click(p, sel); return r; });
  await T('D2 가득 찬 채 의뢰 보상, 그 뒤 여우 하나 더, 다시 열기', async () => {
    await boot({ [W]: shop, [Q]: quest }); await H.enterField(p); await p.evaluate(() => { saveShop(); Journey.keep(); Journey.show('quest'); }); await p.evaluate(fill); const disk = () => p.evaluate(([W, Q]) => [JSON.parse(localStorage.getItem(W)).mats.tile, JSON.parse(localStorage.getItem(Q)).quests['q.hunt.fox'].state], [W, Q]);
    const o = { '받기 전': await disk(), 받기: await click(p, '#jn-win [data-do="claim"][data-val="q.hunt.fox"]'), '받은 뒤 기기': await disk(), 'shopStoreOk': await p.evaluate(() => shopStoreOk) };
    await p.evaluate(() => { Journey.close(); locked = playing = true; run.wound(run.foes.find(f => f.kind === 'fox' && !f.dead), 9999, 'craft', 0, 0, 0); for (let i = 0; i < 400; i++) __frame(); }); o['여우 하나 더 잡은 뒤 기기'] = await disk(); return o; });
  await T('G2 실제 용량 한도에서 여우 하나, 의뢰·마법책·설정 창', async () => {
    await boot({ [W]: shop, [Q]: quest }); await H.enterField(p); await p.evaluate(() => { saveShop(); Journey.keep(); }); await p.evaluate(fill);
    return p.evaluate(() => { const said = [], t = FieldView.tell; FieldView.tell = (...a) => { said.push(a[0]); return t(...a); }; run.wound(run.foes.find(f => f.kind === 'fox' && !f.dead), 9999, 'craft', 0, 0, 0); for (let i = 0; i < 60 * 30; i++) __frame();
      const o = { '30초 동안 들판 안내': said, '저장됨(shop, journey)': [shopStoreOk, Journey.stored()] }; for (const t of ['quest', 'bag', 'book', 'set']) { Journey.show(t); o[t] = document.getElementById('jn-note').textContent || (document.getElementById('jn-body').textContent.match(/[^.]*저장할 수 없[^.]*\./) || [''])[0]; Journey.close(); } return o; }); });
  await p.context().close();
  const seed = { [W]: JSON.stringify(shop), [Q]: JSON.stringify({ ...quest, quests: {} , track: '' }) };
  const disk = q => q.evaluate(([W, Q]) => { const s = JSON.parse(localStorage.getItem(W)), j = JSON.parse(localStorage.getItem(Q)); return { 마법: s.spells.length, 석재: s.mats.stone, 의뢰: Object.keys(j.quests) }; }, [W, Q]);
  await T('F2 첫 화면에만 떠 있던 탭에서 이어하기, 의뢰 받기 단추 하나', async () => {
    const a = await open({ storage: seed }), o = { 'A: 첫 화면에서 이미 읽어 둔 공방': await a.evaluate(() => shopData !== null) }, b = await open({ context: a.context() });
    await H.play(b); await b.evaluate(() => Journey.show('quest')); await b.click('#jn-win [data-do="accept"][data-val="q.hunt.fox"]'); await b.evaluate(() => { shopSave().mats.stone += 50; WorkshopRules.make(shopSave(), WorkshopRules.all()[30], '둘째 탭', true); saveShop(); }); o['B에서 논 뒤 기기'] = await disk(b); await b.close();
    await H.play(a); o['A: 이어하기 직후 기억 [마법, 석재, 의뢰]'] = await a.evaluate(() => [shopSave().spells.length, shopSave().mats.stone, Object.keys(Journey.save().quests)]);
    await a.evaluate(() => Journey.show('quest')); await a.click('#jn-win [data-do="accept"][data-val="q.gather.wood"]'); o['A: 나무 의뢰 받기 뒤 기기'] = await disk(a);
    await a.evaluate(() => Journey.show('book')); const un = await a.$('#jn-win [data-do="unequip"]'); if (un) await un.click(); o['A: 마법책 빼기 단추 ' + !!un + ' 뒤 기기'] = await disk(a); await a.context().close(); return o; });
  await T('F3 나중 탭에서 받은 의뢰 보상을 첫 화면에 떠 있던 탭에서 한 번 더 받기', async () => {
    const a = await open({ storage: { ...seed, [Q]: JSON.stringify(quest) } }), b = await open({ context: a.context() }), o = {}, get = async q => { await H.play(q); await q.evaluate(() => Journey.show('quest')); await q.click('#jn-win [data-do="claim"][data-val="q.hunt.fox"]'); return q.evaluate(W => JSON.parse(localStorage.getItem(W)).mats.tile, W); };
    o['처음 기와'] = shop.mats.tile; o['B에서 받은 뒤'] = await get(b); await b.close(); o['A에서 또 받은 뒤'] = await get(a); await a.context().close(); return o; });
  await T('H2 공방을 쓴 직후 렌더러를 SIGKILL', async () => {
    const a = await open({ storage: { ...seed, [Q]: JSON.stringify({ ...quest, foes: { fox: 777 } }), [E]: JSON.stringify(exp) } }), code = await a.evaluate(() => SaveTravel.encode()), ctx = a.context();
    const o = {}; o['원래 쓰기에 걸린 ms (첫 쓰기~마지막 쓰기)'] = await a.evaluate(c => { const set = Storage.prototype.setItem, t = []; Storage.prototype.setItem = function (k, v) { set.call(this, k, v); t.push(performance.now()); }; SaveTravel.warn(c); SaveTravel.apply(c); Storage.prototype.setItem = set; return +(t.at(-1) - t[0]).toFixed(1); }, code);
    await a.evaluate(([W, Q, E]) => { const s = JSON.parse(localStorage.getItem(W)); delete s.growth; s.mats.stone = 1; localStorage.setItem(W, JSON.stringify(s)); localStorage.setItem(Q, JSON.stringify({ v: 1, quests: {}, track: '', guide: { state: 'done', step: '', got: 0 }, foes: { fox: 1 } })); localStorage.removeItem(E); }, [W, Q, E]); await a.reload(); await H.ready(a);
    a.evaluate(([c, W]) => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (k === W) for (;;); }; SaveTravel.warn(c); SaveTravel.apply(c); }, [code, W]).catch(() => {}); await H.sleep(3000);
    const tree = execSync('ps -eo pid,ppid,args').toString().split('\n').map(l => l.trim().split(/\s+/)), kids = new Set([String(process.pid)]); for (let i = 0; i < 6; i++) for (const t of tree) if (kids.has(t[1])) kids.add(t[0]);
    const ren = tree.filter(t => kids.has(t[0]) && t.includes('--type=renderer')); for (const t of ren) try { process.kill(+t[0], 'SIGKILL'); } catch {} o['죽인 렌더러'] = ren.length; await H.sleep(500);
    const b = await open({ context: ctx }); o['다시 연 기기 [서클, 여우 수, 연구일지]'] = await b.evaluate(([W, Q, E]) => [JSON.parse(localStorage.getItem(W)).growth?.circle || 1, JSON.parse(localStorage.getItem(Q)).foes.fox, !!localStorage.getItem(E)], [W, Q, E]); o['첫 화면 안내'] = await b.evaluate(() => { const h = document.getElementById('sr-hint'); return h && !h.hidden ? h.textContent : ''; }); o['직전 백업'] = await b.evaluate(() => Object.keys(localStorage).filter(k => /before-import/.test(k))); await ctx.close(); return o; });
});
