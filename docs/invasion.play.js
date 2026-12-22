'use strict';
/* 침략 모드를 화면의 버튼·키·터치로 처음부터 끝까지: 시작 → 준비 → 웨이브 → 승리 → 다시 → 일시정지 → 패배 → 자유 모드로.
     node docs/invasion.play.js [pc] [mobile]        SHOT_DIR=/폴더 를 주면 화면을 저장한다
   PC 1280×720(마우스·키보드), 폰 390×844(터치). 버튼과 조작은 진짜 입력으로 누르고, 긴 전투만 봇이 대신한다. */
const path = require('node:path'), { serve, launch, open, wait } = require('./invasion.bot.js');
const SHOT = process.env.SHOT_DIR, PICK = process.argv.slice(2);
const GFX = { v: 1, preset: 'custom', shadows: true, shadowSize: 1024, particles: 0.65, resolution: 1, fpsCap: 45 };

async function play(url, name, o) {
  const browser = await launch(), bad = [], out = [];
  const ok = (c, m) => { out.push(m); if (!c) bad.push(m); };
  try {
    const p = await open(browser, url, { ...o, gfx: GFX, scale: 2 }), { width: W, height: H } = o.vp;
    const shot = async (f) => { if (!SHOT) return; await p.evaluate(() => __draw()); await p.screenshot({ path: path.join(SHOT, `${name}_${f}.jpg`), type: 'jpeg', quality: 82 }); };
    const press = (sel) => o.touch ? p.tap(sel) : p.click(sel);
    const tick = (n) => p.evaluate((n) => __T.frames(n), n);
    const seen = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && !e.closest('.hidden') && r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5; }, sel);
    const entered = () => o.touch ? wait(p, () => playing) : wait(p, () => locked && playing);
    const text = (sel) => p.evaluate((s) => document.querySelector(s).textContent, sel);
    const finish = async () => { let r = null; while (!(r = await p.evaluate(() => __T.advance(600)))); await tick(60 * 3); if (!o.touch) await p.evaluate(() => { locked = false; }); return r; }; // unhook이 꾸며 둔 '붙잡은 상태'를 실제와 같게 되돌린다
    // 보이는 것끼리 겹치지 않는가
    const overlaps = (list) => p.evaluate((list) => {
      const box = list.map(s => [s, document.querySelector(s)]).filter(([, e]) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width).map(([s, e]) => [s, e.getBoundingClientRect()]), hit = [];
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const a = box[i][1], b = box[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit.push(box[i][0] + '×' + box[j][0]); }
      return hit;
    }, list);

    await tick(5); await shot('1_start');
    ok(await seen('#start-btn') && await seen('#invade-btn'), '시작 화면에 자유·침략 버튼이 모두 보인다');
    await press('#invade-btn'); await entered(); await tick(30); await shot('2_prep');
    ok(await seen('#inv-plate') && /준비 \d+초/.test(await text('#inv-state')) && await text('#inv-house') === '100%', '준비 시간과 집 온전도가 보인다: ' + await text('#inv-state'));
    ok(await p.evaluate(() => document.querySelectorAll('#inv-marks div').length === 2), '들어올 방향 둘이 보인다: ' + await p.evaluate(() => [...document.querySelectorAll('#inv-marks div')].map(e => e.textContent).join(', ')));
    const hit = await overlaps(['#inv-plate', '#hint-plate', '#phys-plate', '#debris-plate', '#btn-pause', '#btn-reset', '#btn-cast', '#btn-jump', '#joystick', '#spellbar']);
    ok(!hit.length, '화면 표시끼리 겹치지 않는다' + (hit.length ? ': ' + hit : ''));

    // 진짜 입력으로 불꽃탄 한 발
    await p.evaluate(() => { __T.start(5); window.__shots = 0; const c = castSpell; castSpell = function (...a) { __shots++; return c.apply(this, a); }; });
    if (o.touch) {
      const b = await p.locator('#btn-cast').boundingBox(), c = await p.context().newCDPSession(p);
      const T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
      await T('touchStart', b.x + b.width / 2, b.y + b.height / 2); await tick(40); await T('touchEnd'); await tick(5);
      const s = await p.locator('#joystick').boundingBox(), z = await p.evaluate(() => [player.pos.x, player.pos.z]);
      await T('touchStart', s.x + s.width / 2, s.y + s.height / 2); await T('touchMove', s.x + s.width / 2, s.y + 8); await tick(40); await T('touchEnd'); await tick(3);
      ok(await p.evaluate(([x, z]) => Math.hypot(player.pos.x - x, player.pos.z - z) > 1, z), '조이스틱으로 걷는다');
      // 탑을 보고 손가락으로 비스듬히 긋는다
      await p.evaluate(() => { player.pos.set(2, 1.7, -18); __T.aim(12, 3.4, -18); __T.look(); selectSpell(CLEAVE_IDX); }); await tick(2);
      await T('touchStart', W * 0.8, H * 0.42); for (let i = 1; i <= 8; i++) await T('touchMove', W * (0.8 - 0.075 * i), H * (0.42 + 0.0346 * i)); await tick(2); await shot('3_cleave');
      await T('touchEnd'); await tick(50); await shot('4_topple');
    } else {
      await p.mouse.down(); await tick(40); await p.mouse.up(); await tick(5);
      const z = await p.evaluate(() => [player.pos.x, player.pos.z]);
      await p.keyboard.down('w'); await tick(40); await p.keyboard.up('w'); ok(await p.evaluate(([x, z]) => Math.hypot(player.pos.x - x, player.pos.z - z) > 1, z), 'W로 걷는다');
      await p.evaluate(() => { player.pos.set(2, 1.7, -18); __T.aim(12, 3.4, -18); __T.look(); }); await p.keyboard.press('8'); await tick(2);
      await p.mouse.down();
      await p.evaluate(([W, H]) => { cleave.ax = cleave.bx = W * 0.62; cleave.ay = cleave.by = H * 0.3; for (let i = 0; i < 8; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: -W * 0.03, movementY: H * 0.05 })); }, [W, H]);
      await tick(2); await shot('3_cleave'); await p.mouse.up(); await tick(50); await shot('4_topple');
    }
    ok(await p.evaluate(() => __shots) === 1, '시전 입력 한 번에 한 발');
    await tick(200);
    const fell = await p.evaluate(() => pieces.filter(q => q.struct === 2 && q.pos.distanceTo(q.home) > 1).length), g = await text('#inv-gauge');
    ok(fell > 50 && g !== '준비됨', `그은 선대로 탑이 넘어가고(${fell}조각) 게이지가 준다: ${g}`);
    // 집을 부순 뒤 R / ↺ 로 재건
    await p.evaluate(() => { for (let i = 0; i < 6; i++) detonate({ charge: 1, spell: 'fire' }, new THREE.Vector3(-6.6, 1.4, -14)); }); await tick(120);
    const h0 = await text('#inv-house'); if (o.touch) await p.tap('#btn-reset'); else await p.keyboard.press('r'); await tick(240);
    ok(h0 !== '100%' && await text('#inv-house') === '100%' && await text('#inv-rebuild') === '재건 씀', `${o.touch ? '↺' : 'R'}로 집만 재건한다 ${h0} → ${await text('#inv-house')}`);

    // 승리까지
    await p.unhook();
    await p.evaluate(() => { __T.begin(5, __T.fireBot()); });
    // 북동 무리가 탑 앞을 지날 때를 찍는다
    await p.evaluate(() => {
      const ne = () => run.foes.filter(f => f.path === 'ne' && Math.hypot(f.x - player.pos.x, f.z - player.pos.z) < 17);
      selectSpell(0); __T.aim(7, 1, -23); // 미리 돌려 둔다: 갑자기 돌리면 지팡이 불티가 눈앞에 남는다
      for (let n = 0; ne().length < 3 && n < 2400; n++) { if (__T.quiet()) run.left = 0.05; __frame(); }
    });
    await shot('5_wave');
    let r = await finish(); await shot('6_won');
    ok(r.phase === 'won' && await seen('#result-overlay') && await seen('#result-again') && await seen('#result-free') && await text('#result-waves') === '3 / 3', `승리 화면: 쓰러뜨림 ${await text('#result-kills')}, 깔림 ${await text('#result-crushed')}, 남은 집 ${await text('#result-house')}`);

    // 다시 → 일시정지 → 계속 → 패배
    const t = Date.now(); await press('#result-again'); await entered(); await wait(p, () => { __frame(); return run.phase === 'prep' && run.wave === 1 && document.getElementById('inv-state').textContent.startsWith('준비'); });
    const ms = Date.now() - t; ok(ms < 3000 && !await seen('#result-overlay'), `"다시"에서 1웨이브 준비까지 ${ms} ms (누르는 데 걸린 시간 포함)`);
    await tick(60); const left = () => p.evaluate(() => run.left);
    if (o.touch) await p.tap('#btn-pause'); else await p.evaluate(() => document.exitPointerLock());
    await wait(p, () => !playing); const l0 = await left(); await tick(120); await shot('7_pause');
    ok(await seen('#resume-btn') && await seen('#restart-btn') && await left() === l0, '일시정지하면 남은 시간이 멈춘다');
    await press('#resume-btn'); await entered(); await tick(10); ok(await left() < l0, '계속하기로 이어진다');
    await p.unhook(); await p.evaluate(() => __T.begin(1)); r = await finish(); await shot('8_lost');
    ok(r.phase === 'lost' && await seen('#result-overlay') && await text('#result-title') === '집이 무너졌습니다', `패배 화면: ${await text('#result-sub')}`);

    // 자유 모드로: 폐허가 남고, 되돌리기는 예전대로
    await press('#result-free'); await entered(); await tick(20); await shot('9_free');
    ok(await p.evaluate(() => !projectiles.length && !charging), '결과 화면 버튼을 눌러도 주문이 나가지 않는다');
    const ruin = await p.evaluate(() => pieces.filter(q => q.struct === 1 && q.pos.distanceTo(q.home) > 0.5).length);
    ok(ruin > 40 && !await seen('#inv-plate') && await p.evaluate(() => run === null), `자유 모드로 나가면 폐허가 남는다 (집 조각 ${ruin}개가 무너진 채)`);
    if (o.touch) await p.tap('#btn-reset'); else await p.keyboard.press('r'); await tick(300);
    ok(await p.evaluate(() => pieces.every(q => q.pos.distanceTo(q.home) < 1e-6)), '자유 모드의 되돌리기는 마을 전체를 되돌린다');
    ok(!p.logs.length, '콘솔 오류 없음' + (p.logs.length ? ': ' + p.logs.slice(0, 3).join(' | ') : ''));
  } catch (e) { bad.push('멈춤: ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await browser.close();
  return { name, bad, out };
}
(async () => {
  const srv = await serve(), all = { pc: { vp: { width: 1280, height: 720 } }, mobile: { vp: { width: 390, height: 844 }, touch: true } }, t = Date.now();
  const done = await Promise.all((PICK.length ? PICK : Object.keys(all)).map(k => play(srv.url, k, all[k])));
  srv.close();
  for (const d of done) { console.log(`[${d.name}]`); for (const m of d.out) console.log(`${d.bad.includes(m) ? '실패' : '확인'}  ${m}`); for (const m of d.bad) if (!d.out.includes(m)) console.log('실패  ' + m); }
  const n = done.reduce((a, d) => a + d.bad.length, 0); console.log(`${((Date.now() - t) / 1000).toFixed(0)}초, ${n ? '실패 ' + n + '개' : '모두 확인'}`); process.exitCode = n ? 1 : 0;
})();
