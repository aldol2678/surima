'use strict';
/* 영역 5의 반증. 찾은 작업자의 스크립트와 다른 길로 네 문제를 다시 본다
   node docs/audit-20270101/repro/5-refute.cjs [farm|pack|guide|card]
   farm: 걷기·모으기·체력을 게임 규칙 그대로 둔다 (꽉 모은 뒤에만 쏘고, 체력을 채워 주지 않는다). pack: 실험일지를 풀기 전에 물가 무리 일부를 잡는다
   guide: 실제 불꽃탄으로 상자를 부순다. card: 늪왕을 이긴 뒤 도감 카드의 글 */
const H = require('../harness.cjs'), only = process.argv[2] || '';
const solve = () => { const E = EvidenceRules, l = E.clean({ v: 1, solved: true, notes: {
  [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] },
  [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } }); Evidence.book.save = l; localStorage.setItem(E.KEY, JSON.stringify(l)); };
const tools = () => {
  window.at = (x, z) => { player.pos.set(x, FieldRules.landBase(x, z) + FieldRules.BODY.eye, z); player.vel.set(0, 0, 0); };
  window.sec = s => { for (let i = 0; i < s * 20; i++) __frame(50); };
  window.press = (d, v) => { const b = [...document.querySelectorAll(`#jn-win [data-do="${d}"]`)].find(b => v === undefined || b.dataset.val === v); if (!b) return false; b.click(); return true; };
  canvas.requestPointerLock = () => { playing = true; document.body.classList.add('playing'); };
  // 사람처럼 꽉 모은 뒤 놓는다
  window.trigger = () => { if (!charging) { if (mana >= curPlan().mana) { charging = true; charge = 0; } } else if (charge >= 1) { charging = false; release(1); charge = 0; return 1; } return 0; };
};
H.run(async ({ open, log }) => {
  if (!only || only === 'farm') for (const circle of [2, 3]) {
    const p = await open({ clock: 'fake' });
    await p.evaluate(solve); await p.evaluate(c => { JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1; __T.prepareCircle(c); }, circle);
    await H.enterField(p); await p.evaluate(tools);
    log('물레', JSON.stringify(await p.evaluate(() => {
      const V = FieldView, fd = V.field, g = shopSave().growth; sec(2); at(9, 485.5); sec(.5); const plan = curPlan();
      const g0 = g.gold, x0 = g.xp10, n0 = Journey.save().foes['isle-106'] || 0, t0 = fd.time; let down = 0, hits = 0, last = fd.hp, casts = 0, face = null, was = false, low = fd.hp, first = 0; const keyOff = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false; };
      while (fd.time - t0 < 300) {
        const b = run.foes.find(f => f.kind === 'isle-106' && !f.dead), P = player.pos, r = Math.hypot(P.x - 9, P.z - 480); keyOff();
        if (fd.phase === 'down') { down++; while (fd.phase === 'down') __frame(33); sec(45); at(9, 485.5); last = fd.hp; continue; } // 마을에서 걸어 돌아오는 시간 45초
        if (!b) { charging = false; charge = 0; if (fd.hp < fd.maxHp() * .6) { __frame(33); last = fd.hp; continue; } const e = document.getElementById('field-act'); if (e.classList.contains('on') && /물레/.test(e.textContent)) e.click(); else { __T.aim(9, P.y, 485); __T.look(); if (Math.hypot(P.x - 9, P.z - 485) > 1.5) keys.KeyW = true; } }
        else {
          __T.aim(b.x, b.y + 2.2, b.z); __T.look(); const wet = b.element === 'water', a = Math.atan2(P.x - 9, P.z - 480);
          if (wet && !was) face = a; was = wet; if (r < 7.5) keys.KeyS = true;
          if (wet) { const d = Math.atan2(Math.sin(a - face), Math.cos(a - face)); if (Math.abs(d) < .5) keys.KeyD = true; }
          casts += trigger();
        }
        __frame(33); if (fd.hp < last) hits++; last = fd.hp; low = Math.min(low, last); const n = (Journey.save().foes['isle-106'] || 0) - n0; if (n && !first) first = fd.time - t0;
      }
      const n = Journey.save().foes['isle-106'] - n0; return { 서클: g.circle, 주문: plan.prop + '/' + plan.form, '초': +(fd.time - t0).toFixed(0), 승리: n, '첫 승리(초)': +first.toFixed(1), 골드: g.gold - g0, 경험: (g.xp10 - x0) / 10, 시전: casts, 맞음: hits, '가장 낮은 체력': +low.toFixed(0), 쓰러짐: down, 선택권: g.pending.length };
    })), '오류', p.logs.length, p.logs.slice(0, 2)); await p.context().close();
  }
  if (!only || only === 'pack' || only === 'card') {
    const p = await open({ clock: 'fake' }); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1; }); await H.enterField(p); await p.evaluate(tools);
    log('무리', JSON.stringify(await p.evaluate(() => {
      const V = FieldView, out = []; sec(2); const pk = V.field.packs.find(k => k.x === 26 && k.z === 408), view = () => pk.foes.map(f => f.kind).join(',');
      out.push('풀기 전: 확장 ' + V.field.expanded + ' ' + view()); at(26, 390); sec(.2); run.wound(pk.foes.find(f => f.kind === 'fox'), 9999, 'craft', 0, 0, 0); sec(.3); V.goHome(); sec(30); out.push('여우만 잡고 마을 30초: ' + view()); return out;
    }), null, 1)); await p.evaluate(solve);
    log(JSON.stringify(await p.evaluate(() => {
      const V = FieldView, out = [], pk = V.field.packs.find(k => k.x === 26 && k.z === 408), view = () => pk.foes.map(f => f.kind).join(',') || '비었음', say = () => { Journey.show('quest'); press('way', 'q.valley.tracks'); const t = Journey.open ? document.getElementById('jn-note').textContent : '길 표시 ' + V.map.goal?.name; if (Journey.open) Journey.close(); return t; };
      sec(1); Journey.show('quest'); out.push('받기 ' + press('accept', 'q.valley.tracks')); Journey.close(); sec(60); out.push('푼 뒤 마을 60초: 확장 ' + V.field.expanded + ' ' + view() + ' | ' + say());
      at(8, 80); sec(3); V.goHome(); sec(40); out.push('들렀다 나왔다: ' + view() + ' | ' + say());
      V.field.hp = 1; at(8, 80); sec(.5); V.field.hurtRest = 0; V.field.hurt(50, '시험'); sec(6); out.push('쓰러졌다 깬 뒤: ' + view() + ' | ' + say());
      for (const f of pk.foes) if (!f.dead) run.wound(f, 9999, 'craft', 0, 0, 0); sec(.2); V.goHome(); sec(30); out.push('다 잡고 30초: ' + view() + ' | ' + say()); return out;
    }), null, 1));
    log('카드', JSON.stringify(await p.evaluate(() => {
      const V = FieldView, g = shopSave().growth, out = [], card = k => { Journey.show('foes'); const t = [...document.querySelectorAll(`#jn-win [data-id="${k}"] p, #jn-win [data-id="${k}"] .jn-pay`)].map(e => e.textContent).filter(t => /보상|격파|목재/.test(t)).join(' / '); Journey.close(); return t; };
      for (const q of V.field.packs) if (q.x === -29 && q.z === 386) for (const f of q.foes) run.wound(f, 9999, 'craft', 0, 0, 0); at(-37, 398); sec(7); const a = [g.gold, g.xp10, g.pending.length];
      let t = 0; while (!run.foes.some(f => f.kind === 'isle-101' && !f.dead) && t++ < 60) { document.getElementById('field-act').click(); sec(.25); V.field.hp = 100; }
      const lord = run.foes.find(f => f.kind === 'isle-101' && !f.dead); if (!lord) return ['늪왕을 못 부름 ' + document.getElementById('field-act').textContent]; run.wound(lord, 9999, 'craft', 0, 0, 0); sec(.5);
      out.push(`늪왕: 골드 +${g.gold - a[0]}, 경험 +${(g.xp10 - a[1]) / 10}, 선택권 +${g.pending.length - a[2]} | 도감 카드: ${card('isle-101')}`);
      return out;
    }))); log('오류', p.logs.length, p.logs.slice(0, 2)); await p.context().close();
  }
  if (!only || only === 'guide') {
    const p = await open({ clock: 'fake' }); await H.enterField(p); await p.evaluate(tools);
    const look = () => p.evaluate(() => { const m = document.querySelector('#jn-mark'); return JSON.stringify(Journey.save().guide) + ' 부서진 ' + pieces.filter(q => q.disturbed || q.chunk || q.den?.hide).length + '/' + pieces.filter(q => q.pos.y > -5).length + ' 깬 칸 ' + FieldView.awake + ' 표시 ' + (m.classList.contains('on') ? m.innerText.replace(/\s+/g, ' ') : '없음') + ' 글 ' + (Journey.lineOf()?.text || '없음'); });
    log('안내', await look());
    log(JSON.stringify(await p.evaluate(() => {
      const out = [], c = FieldRules.SPOTS[0], k0 = keys; for (let i = 0; i < 60; i++) { __T.aim(c.x, player.pos.y, c.z); keys.KeyW = true; __frame(33); } keys.KeyW = false; out.push('2초 걸음 ' + JSON.stringify(Journey.save().guide));
      let shots = 0; const fd = FieldView.field; at(c.x - 7, c.z - 7); sec(.5); const list = () => pieces.filter(q => !q.disturbed && !q.chunk && q.pos.y > -5 && !q.den?.hide);
      const n0 = list().length, log = []; for (let i = 0; i < 9000 && list().length && shots < 40; i++) { const q = list().sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0]; __T.aim(q.pos.x, q.pos.y, q.pos.z); __T.look(); fd.hp = 100; const s = trigger(); if (s) { shots += s; log.push(list().length); } __frame(33); } sec(3);
      out.push(`야영지 상자 ${n0}개 가운데 실제 불꽃탄 ${shots}발로 남은 것 ${list().length} (쏠 때마다 남은 수 ${log.join(',')}) ` + JSON.stringify(Journey.save().guide)); return out;
    }), null, 1));
    await p.evaluate(() => { Journey.tell('cast'); Journey.tell('dodge'); const c = FieldRules.SPOTS[0]; at(c.x, c.z - 20); sec(1); }); log('부수기 차례', await look());
    await p.evaluate(() => { const c = FieldRules.SPOTS[0]; at(c.x - 7, c.z - 7); sec(.5); let n = 0; for (let i = 0; i < 2000 && n < 8; i++) { const q = pieces.filter(q => q.pos.y > -5).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[n % 3]; if (q) { __T.aim(q.pos.x, q.pos.y, q.pos.z); __T.look(); } FieldView.field.hp = 100; n += trigger(); __frame(33); } sec(2); }); log('잔해를 8발 더', await look());
    await p.evaluate(() => { const c = FieldRules.SPOTS[0]; Journey.keep?.(); at(c.x, c.z - 20); sec(1); }); await p.reload(); await H.ready(p); await H.enterField(p); await p.evaluate(tools); await p.evaluate(() => { const c = FieldRules.SPOTS[0]; at(c.x - 9, c.z - 9); sec(1); }); log('새로고침 뒤 야영지', await look());
    log('오류', p.logs.length, p.logs.slice(0, 2));
  }
});
