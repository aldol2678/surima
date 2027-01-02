'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-sandbox.cjs
   서클 체험에서 스탯·장착·구매·사냥·날씨를 쓰고 끝냈을 때 본 저장에 무엇이 남는지 저장 칸마다 견준다(고정 시계). */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake' }); await H.enterField(p);
  const r = await p.evaluate(async () => {
    const wait = () => new Promise(r => setTimeout(r, 20)), lines = [], say = (...a) => lines.push(a.join(' '));
    JourneyRules.skip(Journey.save()); Journey.keep(); shopSave().growth.xp10 = 1800; saveShop();
    const all = () => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]));
    const click = s => { const b = document.querySelector('#growth-win ' + s); if (!b || b.disabled) throw Error('단추 없음 ' + s); b.click(); };
    await wait(); const a = all(), g0 = JSON.stringify(Growth.state()), m0 = JSON.stringify(shopSave().mats), h0 = [FieldView.field.maxHp(), FieldView.maxMana()].join('/');
    Growth.open(); document.querySelector('#growth-preview').value = '9'; document.querySelector('#growth-preview').dispatchEvent(new Event('change', { bubbles: true })); click('[data-do=preview]');
    for (let i = 0; i < 8; i++) click('[data-do=stat][data-val=hp][data-delta="1"]');
    say('체험 중', Growth.sandbox(), Growth.state().circle + '서클', 'HP', FieldView.field.maxHp());
    say('장착', Growth.act('slot', { slot: 0, id: 's121' }) || '됨', '· 특기', Growth.act('tech', 'sidestep') || '됨');
    Growth.close(); playing = locked = true; __frame();
    const F = FieldView.field; F.inVillage = false; player.pos.set(6, FieldView.low(6, 70) + 1.7, 70); for (let i = 0; i < 3; i++) __frame();
    pickCraft(0); mana = 999; release(1); for (let i = 0; i < 20; i++) __frame(); say('비 부르기 대기', Growth.readyIn(loadout[0]).toFixed(1), '날씨', FieldView.air.now);
    for (const f of run.foes.filter(f => !f.dead).slice(0, 4).concat(run.foes.filter(f => f.kind === 'giant'))) { run.wound(f, 99999, 'craft', 0, 0, 0); }
    for (let i = 0; i < 30; i++) __frame(); await wait();
    say('체험에서 처치', run.stats.kills);
    FieldView.goHome(); for (let i = 0; i < 400 && !FieldView.atHome(); i++) __frame(); say('마을', FieldView.atHome());
    // 9층에서 끝내면 갈 수 있는 층으로 내려오는가
    Growth.open(); if (!document.querySelector('#growth-win')) say('성장 창이 안 열림'); click('[data-do=restore]');
    say('체험 끝', !Growth.sandbox(), 'HP/마력', h0, '→', [FieldView.field.maxHp(), FieldView.maxMana()].join('/'), '날씨', FieldView.air.now, '대기', loadout[0] ? Growth.readyIn(loadout[0]) : '');
    say('성장 기록 그대로', JSON.stringify(Growth.state()) === g0, '재료 그대로', JSON.stringify(shopSave().mats) === m0);
    Growth.close(); saveShop(); await wait(); const b = all();
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) say('저장 칸이 바뀜:', k, '\n    전', String(a[k]).slice(0, 260), '\n    뒤', String(b[k]).slice(0, 260));
    return lines;
  });
  log(r.join('\n')); log('오류 기록', JSON.stringify((p.logs || []).slice(0, 3)));
});
