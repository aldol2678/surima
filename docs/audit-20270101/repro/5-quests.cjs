'use strict';
/* 새 저장에서 들녘 의뢰 넷과 첫 안내를 끝까지: 받기(들판·마을) → 진행 → 중간 새로고침 → 보상 한 번 → 다시 받기
   node docs/audit-20270101/repro/5-quests.cjs   (자리 옮기기와 처치·무너뜨리기는 시험 코드) */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  const kit = () => p.evaluate(() => {
    canvas.requestPointerLock = () => { playing = true; document.body.classList.add('playing'); };
    const F = FieldRules, fd = () => FieldView.field;
    window.at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    window.sec = (s) => { for (let k = 0; k < s * 20; k++) { fd().hp = 100; __frame(50); } };
    window.press = (d, v) => { Journey.show('quest'); const b = document.querySelector(`#jn-win [data-do="${d}"]${v ? `[data-val="${v}"]` : ''}`); const r = !b ? '단추 없음' : b.disabled ? '못 누름' : (b.click(), '누름'); const n = document.querySelector('#jn-note')?.textContent; if (Journey.open) Journey.close(); return r + (n ? ' · ' + n : ''); };
    window.st = id => { const q = Journey.data.quests.find(q => q.id === id); return JourneyRules.phase(Journey.save(), q) + ' ' + JSON.stringify(Journey.save().quests[id]?.got || []); };
    window.mats = () => JSON.stringify(shopSave().mats);
  });
  await H.enterField(p); await kit();
  (await p.evaluate(() => {
    const out = [], F = FieldRules, V = FieldView, S = Journey.save(); sec(1); out.push('안내 시작 ' + JSON.stringify(S.guide));
    // 안내보다 먼저 야영지를 부순다
    const c = F.SPOTS[0]; at(c.x + 9, c.z); sec(1); for (let i = 0; i < 8; i++) { physEngine.damageSphere(c.x + (i % 3 - 1) * 3, 1, c.z + (i >> 1) - 2, 6, 900, 9, false); sec(.5); } sec(8);
    out.push('야영지 깬 칸 ' + V.awake + ' 움직인 조각 ' + pieces.filter(q => q.disturbed || q.chunk).length + '/' + pieces.length);
    Journey.tell('move', undefined, 8); Journey.tell('cast'); Journey.tell('cast'); Journey.tell('dodge'); out.push('부수기 차례 ' + JSON.stringify(S.guide)); sec(2);
    for (let i = 0; i < 6; i++) { physEngine.damageSphere(c.x + (i % 3 - 1) * 3, .5, c.z + (i >> 1) - 1, 6, 900, 9, false); sec(1); } out.push('이미 부순 야영지를 다시 부숨 ' + JSON.stringify(S.guide));
    at(0, 20); sec(2); physEngine.damageSphere(8, 1, 8, 9, 900, 9, false); sec(3); out.push('마을 물건을 부숨 ' + JSON.stringify(S.guide)); JourneyRules.skip(S); Journey.keep();
    at(19, 90); sec(.5); out.push('들판에서 받기: ' + press('accept', 'q.hunt.fox') + ' ' + st('q.hunt.fox')); at(0, 20); sec(.5);
    for (const q of ['q.hunt.fox', 'q.gather.wood', 'q.fell.pillar', 'q.craft.new']) out.push(q + ' ' + press('accept', q) + ' → ' + st(q));
    const ids = V.columns().map(c => [c.x, c.z]); out.push('서 있는 기둥 ' + ids.length);
    for (const [x, z] of ids.slice(0, 2)) { at(x + 10, z); sec(1); for (let i = 0; i < 6; i++) { physEngine.damageSphere(x, 1 + i * .8, z, 1.6, 900, 9, false); sec(.3); } sec(4); } out.push('기둥 둘 ' + st('q.fell.pillar') + ' 남은 기둥 ' + V.columns().length);
    let n = 0; while (S.quests['q.hunt.fox'].got[0] < 3 && n++ < 9) { const f = run.foes.find(f => !f.dead && f.kind === 'fox'); at(f.x + 9, f.z); run.wound(f, 999, 'craft', 0, 0, 0); sec(.3); } out.push('여우 셋 ' + st('q.hunt.fox')); return out;
  })).forEach(l => log(l));
  await p.reload(); await H.ready(p); await H.enterField(p); await kit();
  (await p.evaluate(() => {
    const out = [], V = FieldView, S = Journey.save(); sec(1); out.push('새로고침 뒤 ' + ['q.hunt.fox', 'q.fell.pillar', 'q.gather.wood', 'q.craft.new'].map(st).join(' / ') + ' 서 있는 기둥 ' + V.columns().length);
    const f = run.foes.find(f => !f.dead && f.kind === 'fox'); at(f.x + 9, f.z); run.wound(f, 999, 'craft', 0, 0, 0); sec(1);
    const [x, z] = V.columns().map(c => [c.x, c.z])[0]; at(x + 10, z); sec(1); for (let i = 0; i < 6; i++) { physEngine.damageSphere(x, 1 + i * .8, z, 1.6, 900, 9, false); sec(.3); } sec(5); out.push('마지막 하나씩 ' + st('q.hunt.fox') + ' / ' + st('q.fell.pillar'));
    at(f.x + 9, f.z); sec(1); out.push('들판에서 보상: ' + press('claim', 'q.hunt.fox')); at(0, 20); sec(1);
    for (const q of ['q.hunt.fox', 'q.fell.pillar']) { const a = mats(); out.push(q + ' 보상 ' + press('claim', q) + ' | ' + a + ' → ' + mats()); const b = mats(); out.push('  다시 보상 ' + press('claim', q) + ' 다시 받기 ' + press('accept', q) + ' 재료 그대로 ' + (b === mats())); }
    // 목재: 홀씨를 잡아 줍는다
    let n = 0; while (st('q.gather.wood').startsWith('on') && n++ < 12) { const s = run.foes.find(f => !f.dead && f.kind === 'spore'); if (!s) { at(0, 20); sec(30); continue; } at(s.x + 3, s.z); run.wound(s, 999, 'craft', 0, 0, 0); sec(3); const d = V.field.drops[0]; if (d) { at(d.x, d.z); sec(2); } } out.push('목재 ' + st('q.gather.wood') + ' 잡은 차례 ' + n);
    return out;
  })).forEach(l => log(l));
  log('콘솔 오류', p.logs.length, p.logs.slice(0, 3));
});
