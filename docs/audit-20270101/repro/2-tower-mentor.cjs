'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-tower-mentor.cjs
   서클마다 갈 수 있는 층, 체험을 끝냈을 때의 층, 스승에게 배우기(다른 직업·이미 배운 것·장착 칸·직업을 오간 뒤)를 고정 시계에서 본다. */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake' }); await H.enterField(p);
  const out = await p.evaluate(() => {
    const V = FieldView, R = MageTowerRules, lines = [], say = (...a) => lines.push(a.join(' '));
    JourneyRules.skip(Journey.save()); canvas.requestPointerLock = () => { locked = playing = true; document.body.classList.add('playing'); };
    const at = (x, z) => { player.pos.set(x, FieldRules.BODY.eye, z); player.vel.set(0, 0, 0); __T.frames(5); };
    const press = code => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, cancelable: true })); __T.frames(5); };
    const act = (a, v) => { Growth.open(); const e = Growth.act(a, v); Growth.close(); __T.frames(5); return e; };
    at(R.GATE.x, R.GATE.z + 4); press('KeyE'); say('탑 안', V.inTower(), V.towerLevel() + '층');
    const reach = c => { const ok = []; for (let n = 1; n <= 9; n++) { press('KeyM'); press('Digit' + n); if (V.towerLevel() === n) ok.push(n); if (V.liftOpen()) press('Escape'); if (V.liftOpen()) document.querySelector('#tower-lift').close(), playing = true; press('KeyM'); press('Digit1'); if (V.liftOpen()) { document.querySelector('#tower-lift').close(); playing = true; } } return ok.join(''); };
    say('1서클이 간 층', reach(1)); const g0 = JSON.stringify(Growth.state());
    for (let c = 2; c <= 9; c++) { const e = act('preview', c); say(c + '서클 체험이 간 층', e || reach(c)); }
    press('KeyM'); press('Digit9'); say('9층에서 체험 끝내기 전', V.towerLevel()); act('restore'); say('끝낸 뒤', V.towerLevel() + '층', '성장 기록 그대로', JSON.stringify(Growth.state()) === g0, '체력', V.field.hp + '/' + V.field.maxHp());
    act('preview', 6); press('KeyM'); press('Digit6'); press('KeyR'); const rooms = R.rooms(6), i = rooms.findIndex(r => r.id === 'time-mage'); press('Digit' + (i + 1)); say('방', V.towerRoom());
    at(R.mentor.x, R.mentor.z + 1.5); press('KeyE'); const q = s => document.querySelector('#mentor-talk[open] ' + s), c = s => { const b = q(s); if (!b || b.disabled) return say('누를 수 없음', s); b.click(); };
    say('직업', Growth.state().job); c('[data-talk=magic]'); say('다른 직업일 때 배우기 단추', !!q('[data-talk=learn]:enabled'), '규칙', GrowthRules.create(Growth.data, Growth.eq.data).apply(structuredClone(Growth.state()), 'learn', 's160') || '통과');
    GrowthRules.create(Growth.data, Growth.eq.data).apply(Growth.state(), 'job', 'time-mage'); c('[data-talk=back]'); c('[data-talk=magic]'); c('[data-talk=learn]'); say('배움', Growth.state().learned.includes('s160'), '장착 단추', document.querySelectorAll('#mentor-talk[open] [data-talk=slot]').length);
    c('[data-talk=slot][data-id="2"]'); say('3번 칸', Growth.state().bookSlots[2], '같은 주문 다시 배우기', Growth.act('learn', 's160') || '통과', '기록 수', Growth.state().learned.filter(x => x === 's160').length);
    const rules = GrowthRules.create(Growth.data, Growth.eq.data); rules.apply(Growth.state(), 'job', 'word-mage'); say('언령술사로 3번 칸', Growth.state().bookSlots[2]); rules.apply(Growth.state(), 'job', 'time-mage'); say('돌아온 뒤 3번 칸', Growth.state().bookSlots[2]);
    return lines;
  });
  log(out.join('\n')); log('오류 기록', JSON.stringify((p.logs || []).slice(0, 3)));
});
