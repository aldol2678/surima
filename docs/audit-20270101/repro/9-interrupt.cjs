'use strict';
/* 오래 걸리는 마법·날씨·가르기·장비가 체험, 마을 귀환, 마탑, 처음 화면과 겹칠 때 (고정 시계)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/9-interrupt.cjs
   9서클 낙성술사와 배운 주문은 성장 규칙(체험)으로 만들었다. 시험을 통과하면 그대로 닿는 상태다 */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); });
  await H.enterField(p);
  const out = await p.evaluate(async () => { const keep = window.__out = [];
    renderer.render = () => {};
    const out = keep, say = (...a) => out.push(a.join(' ')), F = FieldRules, V = FieldView; let fd = V.field;
    const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    const sec = (s, tough) => { for (let k = 0; k < s * 20; k++) { if (tough) fd.hp = Math.max(fd.hp, 500); __frame(50); } };
    const act = (...a) => { Growth.open(); const e = Growth.act(...a); Growth.close(); playing = locked = true; return e || '됨'; };
    const face = (x, z) => { const d = Math.hypot(x - player.pos.x, z - player.pos.z); player.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); player.pitch = -Math.atan2(2, d); };
    const star = g => { g.job = 'gravity-mage'; g.branch = Growth.data.spells.find(s => s.id === 's148').branch; if (!g.learned.includes('s148')) g.learned.push('s148'); };
    const put = (slot, id) => act('slot', { slot, id });
    const cast = slot => { pickCraft(slot); mana = 999; craftRest = 0; const n = crafts.length; release(1); return crafts.length - n; };
    const wait = i => Growth.readyIn(loadout[i]).toFixed(1);
    const g = () => Growth.state();
    sec(1);
    // 1. 체험에서 첫 무리에게 유성을 쏘고 마을로 달려가 체험을 끝낸다. 달리기는 초속 7 m로 옮겼다
    { const q = fd.packs[0], k0 = [g().xp10, g().gold]; say('[1] 땅에 놓는 마법이 닿는 거리', WorkshopRules.REACH, '· 체험', act('preview', 9)); star(g()); syncLoadout(); say('장착', put(0, 's148'));
      const far = WorkshopRules.REACH + 10, l = Math.hypot(q.x, q.z), ux = q.x / l, uz = q.z / l; at(ux * (l - far), uz * (l - far)); sec(.3, 1); face(q.x, q.z); player.pitch = -.02; V.camera(0); sec(.2, 1); const s0 = V.spot({ form: 'erupt' });
      const n = cast(0); let t = 0; while (!V.atHome() && t < 4) { const d = Math.hypot(player.pos.x, player.pos.z) - .35; at(ux * d, uz * d); __frame(50); t += .05; }
      say('쏜 자리에서 마을 경계까지', (l - far - 52).toFixed(1) + 'm', '떨어질 자리와 무리', Math.hypot(s0.x - q.x, s0.z - q.z).toFixed(1) + 'm', '시전', n, '마을까지', t.toFixed(2) + '초', V.atHome(), '· 체험 종료', act('restore'), '서클', g().circle, '떠 있는 유성', crafts.length); sec(6); say('6초 뒤 경험', k0[0], '→', g().xp10, '골드', k0[1], '→', g().gold, '남은 적', q.foes.filter(f => !f.dead).length); }
    // 2. 대기 시간이 체험을 켰다 끄면 사라진다 (실제 캐릭터를 9서클로 놓고)
    at(0, 20); sec(1); __T.prepareCircle(9); star(shopSave().growth); syncLoadout(); say('[2] 실제 9서클', g().circle, Growth.sandbox() ? '체험' : '본 캐릭터', put(0, 's148'), put(1, 's121'));
    face(0, 60); cast(0); sec(5); cast(1); sec(1); say('유성 대기', wait(0), '비 부르기 대기', wait(1), '날씨', V.air.now); act('preview', 9); act('restore'); say('체험을 켰다 끈 뒤 유성 대기', wait(0), '비 대기', wait(1), '날씨', V.air.now);
    // 3. 외우는 중 마을 귀환
    for (const w of ['rain', 'thunder', 'bolt']) { at(0, 75); mana = 999; sec(3, 1); face(0, 95); sec(.1); const ok = V.castFromBook(w, 5); const c = !!(V.rain.casting || V.bolt.casting); V.goHome(); const z = player.pos.z, still = !!(V.rain.casting || V.bolt.casting); let hit = ''; const ev = V.set.bolt.event, sk = V.set.sky.event; V.set.bolt.event = (e, ...a) => { hit += e.type + ' '; return ev.call(V.set.bolt, e, ...a); }; V.set.sky.event = (e, ...a) => { hit += e.type + ' '; return sk.call(V.set.sky, e, ...a); }; sec(2.5); V.set.bolt.event = ev; V.set.sky.event = sk; say('[3]', w, '시전', ok, '외우는 중', c, '→ 귀환한 자리 z', z, '귀환 직후 외우는 중', still, '그 뒤 일어난 일', hit || '없음'); sec(12); }
    // 4. 유성이 떠 있는 동안 마탑에 들어갔다 나온다
    at(2, -40); sec(.3); face(2, 10); sec(.2); mana = 999; act('preview', 9); act('restore'); cast(0); sec(1); { const snd = []; const st = Settings.still; if (st) Settings.still = (...a) => { snd.push(a[0]); return st(...a); };
      const t = crafts.at(-1); player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !V.inTower(); i++) __frame(50); keys.KeyW = false;
      say('[4] 마탑 안', V.inTower(), '떠 있는 유성', crafts.length); sec(6); say('6초 뒤 마탑 안', V.inTower(), '유성', crafts.length, '소리 낮춤 기록', snd.join(',')); V.leaveTower(); say('나온 뒤 유성', crafts.length); const seen = []; for (let i = 0; i < 12; i++) { sec(1); seen.push(crafts.length + '/' + V.earth.deep.toFixed(1)); } say('1초마다 유성/가장 깊은 땅', seen.join(' '), '자리', player.pos.x.toFixed(0), player.pos.z.toFixed(0), V.inTower()); }
    // 5. 가르기를 긋는 중 메뉴
    at(0, 75); sec(4, 1); for (const k of ['KeyU', 'KeyI', 'KeyM', 'KeyP']) { playing = locked = true; pickCraft(4); const ok = cleaveBegin(200, 200, 'mouse'); cleave.bx = 600; window.dispatchEvent(new KeyboardEvent('keydown', { code: k, key: k, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: k, bubbles: true })); say('[5]', k, '긋기', ok, '→ 메뉴', Growth.busy || Journey.busy || V.busy(), '긋는 중', cleave.on, '쏘기', cleave.fire); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); if (Growth.busy) Growth.close(); if (Journey.busy) Journey.close(); cleaveCancel(); sec(.2, 1); }
    // 6. 싸우는 중 처음 화면으로
    { pickCraft(0); const q = fd.packs.find(q => !q.boss && q.foes.filter(f => !f.dead).length > 1); at(q.x, q.z - 12); sec(.3, 1); const f = q.foes.find(f => !f.dead); run.wound(f, 9999, 'craft', 0, 0, 0); sec(.5, 1); fd.hp = 10; mana = 3; const m0 = JSON.stringify(shopSave().mats); say('[6] 체력', fd.hp, '마력 3 땅에', fd.drops.length, '귀환 막힘', V.fighting()); document.getElementById('quit-btn').click(); say('처음 화면 켜짐', !startOverlay.classList.contains('hidden')); FieldView.enter(); playing = started = locked = true; fd = V.field; for (let i = 0; i < 20; i++) __frame(50); say('다시 들어온 뒤 체력', fd.hp, '/', fd.maxHp(), '마력', mana.toFixed(0), '땅에', fd.drops.length, '재료 그대로', JSON.stringify(shopSave().mats) === m0, '유성 대기', wait(0)); }
    return out;
  }).catch(async e => [...await p.evaluate(() => window.__out), '중단: ' + e.message.slice(0, 250)]);
  log(out.join('\n')); log('오류 기록', JSON.stringify(p.logs.slice(0, 4)).slice(0, 900));
});
