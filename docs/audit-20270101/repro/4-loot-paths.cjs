/* 점검 4: 땅에 떨어진 재료, 서클 체험, 숲 의뢰 보상, 저장 공간 부족. 고정 시계, 쓰러뜨리기는 run.wound으로 강제한다.
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/4-loot-paths.cjs [a b c d e ...] */
const H = require('../harness.cjs'), W = 'wizard-sandbox:workshop:v1', J = 'wizard-sandbox:journey:v1';
const only = process.argv.slice(2), on = k => !only.length || only.includes(k);
const setup = p => p.evaluate(([W, J]) => {
  window.__T = window.__T || { frames(n) { for (let i = 0; i < n; i++) __frame(); } }; // 새로고침하면 시험 도구가 사라진다
  window.sum = m => Object.values(m).reduce((a, b) => a + b, 0);
  window.disk = () => JSON.parse(localStorage.getItem(W)); window.diskJ = () => JSON.parse(localStorage.getItem(J));
  window.at = (x, z) => { player.pos.set(x, FieldRules.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); __T.frames(3); };
  window.go = () => { locked = playing = started = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); };
  // 거인 앞으로 가서 이긴다. 승리 장면은 건너뛴다
  window.giant = () => { const V = FieldView, f = run.foes.find(f => f.kind === 'giant' && !f.dead); if (!f) throw Error('거인이 없다'); at(f.x + 12, f.z); run.wound(f, 9999, 'craft', 0, 0, 0); __frame(); __frame(); return V.field.drops.length; };
  window.menu = (what, val = '') => { Journey.show('quest'); const b = document.querySelector(`#jn-win [data-do="${what}"][data-val="${val}"]`) || document.querySelector(`#jn-win [data-do="${what}"]`); if (!b) throw Error('단추 없음 ' + what); b.click(); };
}, [W, J]);
const open = async o => { const p = await o({ clock: 'fake', vp: { width: 640, height: 360 } }); return p; };
const enter = async p => { await H.enterField(p); await setup(p); };
H.run(async ({ open: o, log }) => {
  if (on('a')) { const p = await open(o); await p.evaluate(() => JourneyRules.skip(Journey.save())); await enter(p);
    const r = await p.evaluate(() => { const was = sum(shopSave().mats), n = giant(); __T.frames(10); return { '이기기 전 재료': was, '땅에 흩어진 재료': n, '이긴 뒤 저장된 재료': sum(disk().mats), '저장된 이긴 수': diskJ().foes.giant, '저장된 골드': disk().growth.gold }; });
    log('a) 거인을 이기고 줍기 전에 새로고침', r); await p.reload(); await H.ready(p); await enter(p);
    log('   다시 들어온 뒤', await p.evaluate(() => { __T.frames(60); return { 재료: sum(shopSave().mats), '땅의 재료': FieldView.field.drops.length, 골드: Growth.state().gold, 이긴수: Journey.save().foes.giant }; }));
    log('   같은 일을 "처음 화면으로"', await p.evaluate(() => { const was = sum(shopSave().mats), n = giant(); for (let i = 0; i < 1200 && FieldView.field.scene; i++) { if (FieldView.skip) FieldView.skip(); __frame(); } const ground = FieldView.field.drops.length, got = sum(shopSave().mats) - was; document.getElementById('quit-btn').click(); enterField(); go(); __T.frames(60); return { 흩어짐: n, '나갈 때 땅에 남은 것': ground, '나가기 전 주운 것': got, '다시 들어와 땅에 있는 것': FieldView.field.drops.length, 늘어난재료: sum(shopSave().mats) - was }; }));
    await p.context().close(); }
  if (on('b')) { const p = await open(o); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1; }); await enter(p);
    log('b) 진짜로 이긴 거인의 재료를 줍기 전에 마을에서 체험을 켠다', await p.evaluate(() => {
      const was = sum(shopSave().mats), n = giant(); for (let i = 0; i < 1200 && FieldView.field.scene; i++) { FieldView.skip && FieldView.skip(); __frame(); } for (let i = 0; i < 400 && FieldView.fighting(); i++) __frame();
      const ground = FieldView.field.drops.length; FieldView.goHome(); go(); __T.frames(5); Growth.open('growth'); const err = Growth.act('preview', 9); Growth.close(); go(); __T.frames(60 * 65);
      const demo = sum(Growth.demo.mats); Growth.open('growth'); Growth.act('restore'); Growth.close(); go(); __T.frames(60 * 5);
      return { err, 흩어짐: n, '귀환 때 땅에 남음': ground, '체험 가방(시작 792)': demo, '땅에 남은 것': FieldView.field.drops.length, '원래 캐릭터가 얻은 것': sum(shopSave().mats) - was }; }));
    log('   거꾸로: 체험에서 이기고, 줍기 전에 체험을 끝낸다', await p.evaluate(() => {
      const was = sum(shopSave().mats), gold = Growth.state().gold; Growth.open('growth'); Growth.act('preview', 9); Growth.close(); go(); __T.frames(60 * 27); giant(); for (let i = 0; i < 1200 && FieldView.field.scene; i++) { FieldView.skip && FieldView.skip(); __frame(); } for (let i = 0; i < 400 && FieldView.fighting(); i++) __frame();
      const ground = FieldView.field.drops.length; FieldView.goHome(); go(); __T.frames(5); Growth.open('growth'); Growth.act('restore'); Growth.close(); go(); __T.frames(60 * 65);
      return { '귀환 때 땅에 남음': ground, '원래 캐릭터가 얻은 재료': sum(shopSave().mats) - was, '저장된 재료도': sum(disk().mats) - was, 골드: Growth.state().gold - gold }; }));
    await p.context().close(); }
  // c0: 지팡이 효과가 터지지 않은 대조군(일반 등급 지팡이)
  for (const grade of on('c') ? ['common', 'hero'] : []) { const p = await open(o); await p.evaluate(grade => { const E = EvidenceRules; Evidence.book.save = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } }); Evidence.keep();
      const s = Journey.save(); JourneyRules.skip(s); s.foes.giant = 1; s.quests[JourneyRules.FOREST_QUEST] = { state: 'on', got: [1, 2, 1, 0], made: [] }; s.research = { 'isle-049': true }; Journey.keep();
      // 레벨 15 이상, 영웅 지팡이를 찬 5서클
      __T.prepareCircle(5); const g = shopSave().growth; Object.assign(g, { grade: { 'bolt-staff': grade }, gear: { 'bolt-staff': 0 }, option: { 'bolt-staff': 'A' }, equipped: { staff: 'bolt-staff' } }); if (!Growth.valid(g)) throw Error('성장 준비 실패'); window.__lv = Growth.level().level; saveShop(); }, grade);
    await enter(p);
    log('c) ' + grade + ' 지팡이: 고목을 이긴 직후 마을로 귀환해 숲 의뢰 보상을 받는다', await p.evaluate(async () => {
      const V = FieldView, F = FieldRules, A = F.FOREST_BOSS; for (const k of V.field.packs) { for (const f of k.foes) { f.dead = true; V.field.sense.remove(f); } k.foes = []; } run.foes = []; __T.frames(3); at(A.x + 8, A.z); __T.frames(182); document.querySelector('#field-act').click(); __T.frames(2); const f = V.field.ancient; if (!f) throw Error('고목 없음');
      let casts = 0; for (let i = 0; i < 300 && !Object.keys(Growth.state().cooldown).length; i++) { __T.aim(f.x, f.y + 2.2, f.z); __T.look(); if (i % 15 === 0 && craftRest <= 0 && mana >= curPlan().mana) { release(1); casts++; } __frame(); }
      const cd = { ...Growth.state().cooldown }; run.wound(f, 9999, 'craft', 0, 0, 0); let n = 0; do { __frame(); n++; } while (n < 2000 && (FieldView.fighting() || V.field.scene)); FieldView.goHome(); go(); __T.frames(2);
      const diff = () => { const a = WorkshopRules.load(localStorage.getItem('wizard-sandbox:workshop:v1')), b = WorkshopRules.clean(shopSave()), out = []; (function walk(x, y, at) { if (JSON.stringify(x) === JSON.stringify(y)) return; if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], at + '.' + k); else out.push(at + ': 디스크 ' + JSON.stringify(x) + ' / 메모리 ' + JSON.stringify(y)); })(a, b, ''); return out.length ? out : JSON.stringify(a) === JSON.stringify(b) ? '같음' : '값은 같고 열쇠 순서가 다름'; }, first = diff();
      const q = JourneyRules.FOREST_QUEST, was = { ...shopSave().mats }, say = () => document.getElementById('jn-note').textContent, state = () => Journey.save().quests[q].state, tries = []; menu('claim', q); tries.push(say()); if (state() !== 'done') { menu('claim', q); tries.push(say()); } const held = { ...Growth.state().cooldown }; Journey.close(); go(); let w = 0; while (Object.keys(Growth.state().cooldown).length && w < 1500) { __frame(); w++; } await new Promise(r => setTimeout(r, 50)); /* 저장은 한 박자 뒤에 적힌다 */ const later = diff(); if (state() !== 'done') menu('claim', q);
      return { 레벨: __lv, 시전: casts, '이길 때 대기시간': cd, '이긴 뒤 귀환까지(초)': +(n / 60).toFixed(1), '보상 누름 1·2': tries, '그때 남은 대기시간': held, '마을에서 더 기다린 초': +(w / 60).toFixed(1), 그다음: say(), 상태: state(), '돌아온 직후 디스크와 메모리의 차이': first, '기다린 뒤 차이': later }; }));
    await p.context().close(); }
  if (on('d')) { const p = await open(o); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.save().quests['q.hunt.fox'] = { state: 'on', got: [4], made: [] }; Journey.keep(); }); await enter(p);
    const r = await p.evaluate(() => { saveShop(); const before = disk().mats.tile; // 진짜 저장 한도까지 채운다
      let n = 1 << 20, t = ''; while (n >= 1) { try { localStorage.setItem('pad', t + 'x'.repeat(n)); t += 'x'.repeat(n); } catch { n >>= 1; } }
      menu('claim', 'q.hunt.fox'); return { '받기 전 기와(디스크)': before, '화면의 말': document.getElementById('jn-note').textContent, '메모리 기와': shopSave().mats.tile, '디스크 기와': disk().mats.tile, '디스크 의뢰': diskJ().quests['q.hunt.fox'].state, shopStoreOk, 채운글자: t.length }; });
    log('d) 저장 공간이 꽉 찬 상태에서 일반 의뢰 보상을 받는다', r); await p.evaluate(() => localStorage.removeItem('pad')); await p.reload(); await H.ready(p); await enter(p);
    log('   새로고침 뒤', await p.evaluate(() => ({ 기와: shopSave().mats.tile, 의뢰: Journey.save().quests['q.hunt.fox'].state }))); await p.context().close(); }
  if (on('e')) { const p = await open(o); await p.evaluate(() => { const E = EvidenceRules; Evidence.book.save = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } }); Evidence.keep(); JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1; Journey.keep(); }); await enter(p);
    log('e) 물레방앗간 망령을 이긴 자리에서 곧바로 다시 부른다', await p.evaluate(() => { const V = FieldView, b = document.getElementById('field-act'), rows = []; player.pos.set(9, FieldRules.groundY(9, 485) + 1.7, 485); player.yaw = Math.atan2(0, 5); player.pitch = -.12; __T.frames(30);
      for (let k = 0; k < 4; k++) { let n = 0; while (n < 3600 && !(b.classList.contains('on') && /물레/.test(b.textContent))) { __frame(); n++; } const g = Growth.state(), was = [g.gold, g.xp10]; b.click(); __T.frames(3); const f = run.foes.find(f => f.kind === 'isle-106' && !f.dead); if (!f) { rows.push('다시 부를 수 없음'); break; } run.wound(f, 9999, 'craft', 0, 0, 0); __frame(); __frame(); rows.push({ '다시 누를 수 있기까지(초)': +(n / 60).toFixed(1), 골드: Growth.state().gold - was[0], 경험치: (Growth.state().xp10 - was[1]) / 10, 체력: f.max }); } return rows; }));
    await p.context().close(); }
});
