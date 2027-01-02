'use strict';
/* 첫 안내 '부수기 3개' 차례가 오기 전에 야영지를 다 부순 사람은 어떻게 되는가
   node docs/audit-20270101/repro/5-guide-break.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' }); await H.enterField(p);
  (await p.evaluate(() => {
    const out = [], F = FieldRules, V = FieldView, S = Journey.save(), at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); }, sec = s => { for (let k = 0; k < s * 20; k++) { V.field.hp = 100; __frame(50); } };
    const gone = () => pieces.filter(q => q.disturbed || q.chunk || q.den?.hide).length, all = () => { for (let r = 0; r < 4; r++) for (const q of [...pieces]) if (!q.disturbed && !q.chunk && q.pos.y > -5) { physEngine.damageSphere(q.pos.x, q.pos.y, q.pos.z, 1.2, 5000, 6, false); __frame(50); } sec(3); };
    const c = F.SPOTS[0], mark = () => { const m = document.querySelector('#jn-mark'); return m.classList.contains('on') ? m.innerText.replace(/\s+/g, ' ') : '없음'; };
    sec(1); at(c.x + 9, c.z); sec(1); all(); out.push(`야영지: 부서진 조각 ${gone()}/${pieces.filter(q => q.pos.y > -5 || q.disturbed || q.chunk).length} (땅 밑 예비 조각 ${pieces.filter(q => q.pos.y <= -5 && !q.disturbed && !q.chunk).length}개 빼고), 안내 ${JSON.stringify(S.guide)}`);
    Journey.tell('move', undefined, 8); Journey.tell('cast'); Journey.tell('cast'); Journey.tell('dodge'); sec(1); at(c.x, c.z - 20); sec(.5); out.push('부수기 차례. 가리키는 곳: ' + mark() + ' · 글: ' + Journey.lineOf().text);
    at(c.x + 9, c.z); sec(1); const g0 = gone(); all(); out.push(`야영지를 또 때림: 부서진 조각 ${g0} → ${gone()}, 안내 ${JSON.stringify(S.guide)}`);
    at(0, 20); sec(3); out.push('마을로: 깬 칸 ' + V.awake + ' 조각 ' + pieces.length + ' 가리키는 곳 ' + mark()); sec(90); at(c.x + 9, c.z); sec(1); out.push('마을 90초 뒤 야영지: 부서진 조각 ' + gone() + '/' + pieces.length);
    at(0, 20); sec(2); let k = 0; for (const q of pieces.slice(0, 20)) { physEngine.damageSphere(q.pos.x, q.pos.y, q.pos.z, 1.2, 5000, 6, false); sec(.6); k++; if (S.guide.step !== 'g.break') break; } out.push(`마을 물건 ${k}번 때림: 안내 ${JSON.stringify(S.guide)}`);
    return out;
  })).forEach(l => log(l)); log('콘솔 오류', p.logs.length, p.logs.slice(0, 2));
});
