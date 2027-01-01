'use strict';
/* 반만 잡은 무리는 마을에 다녀와도 채워지지 않는가, 의뢰 길 찾기는 뭐라고 하는가
   node docs/audit-20270101/repro/5-half-pack.cjs
   꾸민 것: 실험일지를 마친 기록과 거인 1승(정상 진행으로 닿는 상태). 처치는 run.wound로 대신한다. */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => {
    const E = EvidenceRules, l = E.clean({ v: 1, solved: true, notes: {
      [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] },
      [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] },
      [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
    Evidence.book.save = l; localStorage.setItem(E.KEY, JSON.stringify(l));
    JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1;
  });
  await H.enterField(p);
  const out = await p.evaluate(() => {
    const F = FieldRules, V = FieldView, out = [], S = Journey.save();
    FieldRules.unlock?.(true);
    const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    canvas.requestPointerLock = () => { playing = true; document.body.classList.add('playing'); }; // 창을 닫으면 사람처럼 놀이로 돌아간다
    const T = () => ` [들판 시계 ${V.field.time.toFixed(0)}초]`;
    const sec = s => { for (let i = 0; i < s * 20; i++) __frame(50); };
    const view = pk => pk.foes.map(f => f.kind + (f.dead ? '(잡음)' : '')).join(', ') || '비었음';
    const q = id => Journey.data.quests.find(q => q.id === id);
    const press = (d, v) => { const b = document.querySelector(`#jn-win [data-do="${d}"][data-val="${v}"]`); if (!b) return d + ' 단추 없음'; b.click(); };
    const way = id => { const m = []; const old = V.map.go; Journey.show('quest'); press('way', id); const t = document.querySelector('#jn-win')?.innerText || ''; const r = Journey.open ? (t.match(/지금 들판에[^\n]*|여기에서는[^\n]*/) || ['(안내 글 없음)'])[0] : '길 표시: ' + V.map.goal?.name; if (Journey.open) Journey.close(); return r; };
    sec(2);
    const pk = V.field.packs.find(k => k.x === 26 && k.z === 408);
    out.push('확장 ' + V.field.expanded + ', 물가 무리: ' + view(pk));
    // 의뢰를 받기 전에 도롱뇽만 잡고 마을로 돌아온다
    at(26, 390); sec(.1);
    run.wound(pk.foes.find(f => f.kind === 'isle-001'), 9999, 'craft', 0, 0, 0); sec(.2);
    out.push('도롱뇽만 잡음: ' + view(pk) + ', 처치 기록 ' + S.foes['isle-001']);
    V.goHome(); sec(1); out.push('마을 안 ' + V.field.inVillage);
    Journey.show('quest'); press('accept', 'q.valley.tracks'); if (Journey.open) Journey.close();
    out.push('의뢰 상태 ' + JSON.stringify(S.quests['q.valley.tracks']));
    for (const t of [30, 120]) { sec(t); out.push(`마을에서 ${t}초 더: ${view(pk)} | 길 찾기: ${way('q.valley.tracks')}` + T()); }
    at(8, 70); sec(3); V.goHome(); sec(30); out.push('들렀다 나왔다 다시: ' + view(pk) + ' | ' + way('q.valley.tracks') + T());
    for (const f of pk.foes) if (!f.dead) { run.wound(f, 9999, 'craft', 0, 0, 0); } sec(.2); V.goHome(); sec(30);
    out.push('남은 둘까지 잡고 마을 30초: ' + view(pk) + ' | ' + way('q.valley.tracks') + T());
    // 금빛 숲: 의뢰를 받기 전에 사마귀 둘만 잡는다
    const wood = V.field.packs.filter(k => k.kinds.includes('isle-028')); at(-83, 262); sec(.1);
    for (const k of wood) for (const f of k.foes) if (f.kind === 'isle-028') run.wound(f, 9999, 'craft', 0, 0, 0); sec(.2); V.goHome(); sec(1);
    Journey.show('quest'); press('accept', 'q.forest.seasons'); if (Journey.open) Journey.close(); S.research = { ...S.research, 'isle-049': true }; S.quests['q.forest.seasons'].got = [1, 2, 0, 0]; sec(60);
    out.push('숲 사마귀만 잡고 의뢰, 마을 60초: ' + wood.map(view).join(' / ') + ' | 길 찾기: ' + way('q.forest.seasons') + T());
    return out;
  });
  out.forEach(l => log(l)); log('콘솔 오류', p.logs.length, p.logs.slice(0, 3));
});
