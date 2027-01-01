'use strict';
/* 서클 체험과 땅에 떨어진 재료·날아가는 마법이 겹칠 때 (고정 시계)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/9-demo-drops.cjs
   적 앞까지 걷는 일은 자리 옮기기로 줄였다. 처치·체험 단추·마을 귀환·줍기는 게임의 함수를 그대로 쓴다 */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); });
  await H.enterField(p);
  await p.evaluate(() => { renderer.render = () => {}; }); // 그림은 보지 않는다. 규칙만 빨리 돌린다
  const out = await p.evaluate(async () => {
    const out = [], say = (...a) => out.push(a.join(' ')), F = FieldRules, V = FieldView, fd = V.field;
    const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    const sec = (s, tough) => { for (let k = 0; k < s * 20; k++) { if (tough) fd.hp = Math.max(fd.hp, 500); __frame(50); } };
    const mats = () => { const m = shopSave().mats; return Object.keys(m).filter(k => m[k]).map(k => k + m[k]).join(' ') || '없음'; };
    const real = () => { const m = JSON.parse(localStorage.getItem('workshop:v1') || '{}').mats || {}; return Object.keys(m).filter(k => m[k]).map(k => k + m[k]).join(' ') || '없음'; };
    const act = (...a) => { Growth.open(); const e = Growth.act(...a); Growth.close(); playing = locked = true; return e || '됨'; };
    const kill = () => { const q = fd.packs.find(q => !q.boss && q.foes.some(f => !f.dead)); at(q.x, q.z - 25); sec(.2, 1); const n = q.foes.filter(f => !f.dead); for (const f of n) run.wound(f, 9999, 'craft', 0, 0, 0); return n.length; };
    const home = () => { let t = 0; while (V.fighting() && t < 20) { sec(.25, 1); t += .25; } V.goHome(); sec(.5); return t; };
    sec(1); say('열쇠', Object.keys(localStorage).join(','));
    // 가: 실제로 잡은 적의 재료가 땅에 있을 때 체험을 켠다
    say('[가] 실제로', kill(), '마리 처치'); sec(1, 1); say('땅에 떨어진 재료', fd.drops.length, '· 싸움이 끝나 귀환하기까지', home() + '초 · 마을', V.atHome(), '· 땅에', fd.drops.length, '· 내 재료', mats());
    say('체험 시작', act('preview', 3)); sec(47); say('47초 뒤 땅에', fd.drops.length); say('체험 종료', act('restore')); sec(2); say('내 재료', mats(), '· 저장', real());
    // 견줌: 체험을 켜지 않으면
    sec(26); say('[견줌] 실제로', kill(), '마리 처치'); sec(1, 1); let n = fd.drops.length; home(); sec(47); say('땅에', n, '→ 47초 뒤', fd.drops.length, '· 내 재료', mats(), '· 저장', real());
    // 나: 체험에서 잡고 줍지 않은 채 돌아와 체험을 끝낸다
    sec(26); const g0 = Growth.state().gold, x0 = Growth.state().xp10, m0 = mats(); say('[나] 체험 시작', act('preview', 9)); n = 0;
    for (let i = 0; i < 4; i++) n += kill(); sec(1, 1); say('체험에서', n, '마리 처치 · 땅에', fd.drops.length); home(); say('마을', V.atHome(), '땅에', fd.drops.length, '· 체험 종료', act('restore')); sec(47);
    say('47초 뒤 땅에', fd.drops.length, '· 내 재료', m0, '→', mats(), '· 저장', real(), '· 골드', g0, '→', Growth.state().gold, '경험', x0, '→', Growth.state().xp10);
    return out;
  });
  log(out.join('\n')); log('오류 기록', JSON.stringify(p.logs.slice(0, 4)));
});
