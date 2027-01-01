/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/1-save-browser.cjs [A,B,...] — 저장과 이어하기 재현 (크로미움 하나, 차례로)
   A 성장 기록 한 값이 어긋난 저장   B 잘린 저장 + 가득 찬 공간   C 깨진 보상 복구 기록
   D 가득 찬 공간에서 의뢰 보상      E 발동 장비가 쉬는 동안 숲 첫 승리 보상   F 탭 두 개   G 쓰기 거부 때 의뢰 창 알림
   H 불러오는 동안 키를 하나씩 쓸 때마다 기기에 남은 것 (염색/석재/서클/여우/연구일지) */
const H = require('../harness.cjs'), K = 'wizard-sandbox:', W = K + 'workshop:v1', Q = K + 'journey:v1', E = K + 'exp:v1', R = K + 'reward-recovery:v1';
const pickOnly = (process.argv[2] || '').split(',').filter(Boolean);
const journey = { v: 1, quests: { 'q.hunt.fox': { state: 'on', got: [4], made: [] } }, track: 'q.hunt.fox', guide: { state: 'done', step: '', got: 0 }, foes: { fox: 9, giant: 2 } };
const forest = { ...journey, quests: { 'q.forest.seasons': { state: 'on', got: [1, 2, 1, 1], made: [] } }, track: 'q.forest.seasons', foes: { fox: 9, giant: 2, 'isle-049': 0, 'isle-025': 2, 'isle-028': 1, 'isle-108': 1 }, research: { 'isle-049': true } };
const note = (zone, kind, how, seen) => ({ zone, kind, how, got: true, seen }), exp = { v: 1, solved: true, notes: { 'exp.meadow.r': note('meadow', 'R', 'read', []), 'exp.meadow.e': note('meadow', 'E', 'watch', ['fox']), 'exp.valley.w': note('valley', 'W', 'compare', ['high', 'low']) } };
const ready = p => p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
const fill = () => { let n = 0; for (let s = 1 << 23; s >= 1; s >>= 1) try { localStorage.setItem('fill', 'x'.repeat(n + s)); n += s; } catch {} };
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  const boot = async s => { await p.evaluate(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); }, s); await p.reload(); await ready(p); };
  const T = async (n, f) => { if (pickOnly.length && !pickOnly.includes(n[0])) return; log('\n== ' + n); try { for (const [k, v] of Object.entries(await f())) log('  ' + k + ': ' + JSON.stringify(v)); } catch (e) { log('  실패: ' + e.message.slice(0, 400)); } if (p.logs.length) log('  콘솔:', p.logs.splice(0).slice(0, 3)); };
  const look = (q = p) => q.evaluate(() => `${Growth.state().circle}서클 · ${Growth.state().gold}골드 · 석재 ${shopSave().mats.stone} · 마법 ${shopSave().spells.length} · 저장됨 ${shopStoreOk && Journey.stored()}`);
  const notes = () => p.evaluate(() => { const o = []; for (const t of ['quest', 'bag', 'me', 'book']) { Journey.show(t); o.push(document.getElementById('jn-note').textContent); Journey.close(); } return o; });
  const claim = id => p.evaluate(id => { Journey.show('quest'); const b = document.querySelector(`#jn-win [data-do="claim"][data-val="${id}"]`); b?.click(); const n = document.getElementById('jn-note').textContent; Journey.close(); locked = playing = true; pauseOverlay.classList.add('hidden'); return b ? n : '단추 없음'; }, id);
  const frames = n => p.evaluate(n => { for (let i = 0; i < n; i++) __frame(); }, n);
  // 규칙 함수로 9서클, 전설 태엽 장화를 신은 저장을 만든다
  const shop = await p.evaluate(() => {
    const r = GrowthRules.create(Growth.data, Growth.eq.data), eq = r.eq, g = r.fresh(), s = WorkshopRules.fresh(), A = (a, b) => { const e = r.apply(g, a, b); if (e) throw Error(a + e); };
    for (let i = 0; i < 90; i++) { A('event', { type: 'kill', id: 'giant', n: 1500 }); eq.loot(g, 'giant', 'meadow'); }
    A('promote'); A('promote'); A('job', Growth.data.classes.find(c => c.id !== 'origin').id); while (g.circle < 9) A('promote');
    const b = eq.data.items.find(i => i.slot === 'boots' && i.family === 'magic').id; eq.trade(g, 45, 'claim', { boss: 'giant', win: 21, id: b }); eq.trade(g, 45, 'equip', { id: b });
    if (!r.clean(JSON.parse(JSON.stringify(g)))) throw Error('준비한 저장이 규칙에 맞지 않음'); s.growth = g; s.mats.stone = 42; s.mats.tile = 9; return JSON.parse(JSON.stringify(s));
  });
  await T('A 성장 기록의 골드 하나만 -5로 바뀐 저장', async () => { await boot({ [W]: { ...shop, growth: { ...shop.growth, gold: -5 } }, [Q]: journey }); const o = { '처음 화면 단추': await p.evaluate(() => document.getElementById('field-btn').textContent) }; await H.enterField(p); return { ...o, '시작한 상태 (원래 9서클)': await look(), '메뉴 네 탭의 알림': await notes(), '옆에 남은 사본': await p.evaluate(() => Object.keys(localStorage).filter(k => /broken/.test(k))) }; });
  await T('B 공방 저장이 잘렸고 저장 공간이 가득 참', async () => { const cut = JSON.stringify(shop).slice(0, -40); await boot({ [W]: cut, [Q]: journey }); await p.evaluate(fill); await p.reload(); await ready(p); await H.enterField(p); await p.evaluate(() => saveShop()); return { '원래 글자 수': cut.length, '첫 저장 뒤 글자 수': await p.evaluate(k => localStorage.getItem(k).length, W), '사본': await p.evaluate(() => Object.keys(localStorage).filter(k => /broken/.test(k))), 상태: await look(), 알림: await notes() }; });
  await T('C 보상 복구 기록이 깨지고 공방·여정 원본은 멀쩡함', async () => { const o = {}; for (const [n, v] of [['잘린 JSON', '{"v":1,"values":{"wiz'], ['다른 판 v:2', '{"v":2,"values":{}}']]) { await boot({ [W]: shop, [Q]: journey, [R]: v }); await H.enterField(p); await p.evaluate(() => { shopSave().mats.stone += 5; saveShop(); Journey.keep(); }); o[n + ' → 시작'] = await look(); o[n + ' → 코드 불러오기'] = await p.evaluate(() => { const c = SaveTravel.encode(); SaveTravel.warn(c); return SaveTravel.apply(c).note; }); await p.reload(); await ready(p); o[n + ' → 다시 열기'] = await look(); o[n + ' → 기기에 남은 원본'] = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).growth.circle + '서클', W); } return o; });
  await T('D 저장 공간이 꽉 찬 채 의뢰 보상(기와 6) 받기', async () => { await boot({ [W]: shop, [Q]: journey }); await H.enterField(p); await p.evaluate(() => { saveShop(); Journey.keep(); }); await p.evaluate(fill); const o = { '받기 전 기와': shop.mats.tile, 알림: await claim('q.hunt.fox') }; o['받은 직후 기와'] = await p.evaluate(() => shopSave().mats.tile); await p.reload(); await ready(p); return { ...o, '다시 연 뒤 기와 / 의뢰': await p.evaluate(() => [shopSave().mats.tile, Journey.save().quests['q.hunt.fox'].state]) }; });
  await T('E 영웅 이상 장화가 발동한 뒤 12초 안에 마을에서 숲 첫 승리 보상 받기', async () => {
    await boot({ [W]: shop, [Q]: forest, [E]: exp }); await H.enterField(p); const at = z => p.evaluate(z => { player.pos.set(0, FieldRules.groundY(0, z) + 1.7, z); player.vel.set(0, 0, 0); }, z);
    await at(110); await frames(10); await p.evaluate(() => { if (FieldView.atHome()) throw Error('아직 마을'); Growth.proc('boots'); }); await frames(60); await at(5); await frames(60);
    const cd = () => p.evaluate(() => [Growth.state().cooldown.boots, JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')).growth.cooldown.boots]);
    const o = { '남은 쉬는 시간 [기억, 기기]': await cd(), '첫 번째 받기': await claim('q.forest.seasons') }; o['저장 공간 상태'] = await p.evaluate(() => shopStoreOk); await frames(60 * 12); return { ...o, '12초 뒤 [기억, 기기]': await cd(), '두 번째 받기': await claim('q.forest.seasons') }; });
  await T('G 저장 쓰기가 거부될 때 여우 하나 잡고 의뢰 창 열기', async () => { await boot({ [W]: shop, [Q]: journey }); await H.enterField(p); return p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; run.wound(run.foes.find(f => f.kind === 'fox'), 9999, 'craft', 0, 0, 0); for (let i = 0; i < 30; i++) __frame(); Journey.show('quest'); const q = document.getElementById('jn-note').textContent; Journey.close(); Storage.prototype.setItem = set; return { '의뢰 창 알림': q, '저장됨(shop, journey)': [shopStoreOk, Journey.stored()] }; }); });
  await T('H 코드를 불러오는 동안 쓰기 하나마다의 기기 상태 (염색/석재/서클/여우/연구일지)', async () => {
    await boot({ [W]: shop, [Q]: { ...journey, foes: { fox: 777 } }, [E]: exp, [K + 'hero:v1']: { v: 1, dye: 'moss' } }); const code = await p.evaluate(() => SaveTravel.encode());
    await boot({ [W]: { ...shop, growth: undefined, mats: { ...shop.mats, stone: 1 } }, [Q]: { ...journey, foes: { fox: 1 } }, [K + 'hero:v1']: { v: 1, dye: 'wine' } });
    return p.evaluate(code => { const o = {}, set = Storage.prototype.setItem, g = k => JSON.parse(localStorage.getItem('wizard-sandbox:' + k + ':v1') || 'null'); let n = 0;
      Storage.prototype.setItem = function (k, v) { set.call(this, k, v); o[++n + ' ' + k.replace('wizard-sandbox:', '')] = [g('hero')?.dye, g('workshop')?.mats.stone, g('workshop')?.growth?.circle || 1, g('journey')?.foes.fox, !!g('exp')?.solved].join('/'); };
      SaveTravel.warn(code); o.결과 = SaveTravel.apply(code).note; Storage.prototype.setItem = set; return o; }, code); });
  await T('F 탭 두 개: 나중 탭에서 진행한 뒤 먼저 연 탭에서 여우 하나', async () => {
    const enter = q => q.evaluate(() => { canvas.requestPointerLock = () => {}; enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); });
    const kill = q => q.evaluate(() => run.wound(run.foes.find(f => f.kind === 'fox' && !f.dead), 9999, 'craft', 0, 0, 0)), disk = q => q.evaluate(() => { const s = JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')), j = JSON.parse(localStorage.getItem('wizard-sandbox:journey:v1')); return `마법 ${s.spells.length} · 기와 ${s.mats.tile} · 체력 점수 ${s.growth.stats.hp} · 여우 의뢰 ${j.quests['q.hunt.fox'].state}`; });
    const a = await open({ storage: { [W]: JSON.stringify(shop), [Q]: JSON.stringify(journey) } }); await enter(a); const o = { 처음: await disk(a) }, b = await open({ context: a.context() }); await enter(b);
    await b.evaluate(() => { Journey.show('quest'); document.querySelector('#jn-win [data-do="claim"][data-val="q.hunt.fox"]').click(); Journey.close(); Growth.open('growth'); Growth.act('stat', { key: 'hp', delta: 1 }); Growth.close(); WorkshopRules.make(shopSave(), WorkshopRules.all()[30], '둘째 탭', true); saveShop(); });
    o['나중 탭 진행 뒤 기기'] = await disk(b); await b.close(); await kill(a); await a.waitForTimeout(200); o['먼저 연 탭에서 여우 하나 잡은 뒤 기기'] = await disk(a); await a.context().close(); return o; });
});
