// node docs/mentor-magic.e2e.js — 6서클 필드에서 스승에게 배운 여섯 주문을 마법 칸으로 시전한다.
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function main() {
  const browser = await B.launch(), server = await B.serve({fieldOnly:true});
  try {
    const p = await B.open(browser,server.url,{fieldOnly:true});
    const ids = await p.evaluate(() => {
      canvas.requestPointerLock = () => {};
      __seed(13); __T.prepareCircle(6); enterField(); locked = playing = started = true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      JourneyRules.skip(Journey.save()); __T.frames(6);

      const g = Growth.state(), rules = GrowthRules.create(Growth.data,Growth.eq.data);
      const field = FieldView.field, target = run.foes.find(f => f.kind === 'horn');
      const log = [], x = -10, z = 72;
      const check = (ok,why) => { if (!ok) throw Error((log.at(-1) || '준비') + ' · ' + why); };
      const act = (action,arg) => {
        const error = rules.apply(g,action,arg);
        check(!error,error);
        syncLoadout();
      };
      check(g.circle === 6 && g.originOpen && target && !target.dead,'원소의 길과 표적 준비');
      field.inVillage = false; field.calm = 0;
      player.pos.set(x,FieldView.low(x,z)+1.7,z);
      for (const s of Growth.data.spells.filter(s => s.access === 'mentor')) {
        log.push(s.id);
        act('job',s.class);
        check(Growth.lockCircle({skill:s}) && rules.apply(g,'slot',{slot:0,id:s.id}),'배우기 전 주문 잠금');
        act('learn',s.id);
        act('slot',{slot:0,id:s.id});
        pickCraft(0);
        const plan = loadout[0];
        check(plan.skill?.id === s.id && !Growth.lockCircle(plan),'마법서 장착');
        const tz = z + (s.form === 'self' ? 2 : 6);
        Object.assign(target,{x,z:tz,y:FieldView.low(x,tz),hp:200,act:'chase',t:0,kx:0,ky:0,kz:0,vx:0,vz:0,
          root:0,blind:0,daze:0,exposed:0,wet:0,burn:0,nip:0,chill:0,frozen:0,thaw:0});
        // 발밑에서 솟는 파동은 시선과 무관하게 시전자 곁에 있는 적을 맞혀야 한다.
        if (s.form === 'self') __T.aim(x+10,0,z+10);
        else __T.aim(x,target.y+.7,tz);
        __T.look();
        mana = 100; craftRest = 0; field.dodgeRest = 1.5;
        const zones = run.zones.length;
        castSlot(1);
        check(plan.mana > 0 && Math.abs(100-mana-plan.mana)<.0001 && Growth.readyIn(plan) === s.cooldownSec,'마력 소모와 대기 시작');
        const spent = mana;
        castSlot(1);
        check(mana === spent,'재사용 대기 중 중복 소모');

        // 적의 이동은 멈춘 채 실제 탄도와 솟음 판정을 첫 피해까지 진행한다.
        for (let i=0; i<90 && target.hp===200; i++) stepCrafts(1/60);
        check(target.hp < 200 && !target.dead,'표적 적중');
        switch (s.id) {
          case 's159':
            check(plan.homing && target.ky>=5 && target.kz<0,'유도탄 중심으로 당겨 띄우기');
            break;
          case 's160':
            check(target.daze>0 && run.zones.slice(zones).some(q => q.slow===.45 && q.life>=3 &&
              Math.hypot(q.x-x,q.z-tz)<q.r),'행동 중단과 감속 지대');
            break;
          case 's161':
            check(target.kz>0 && field.dodgeRest===.5,'밀어내기와 블링크 대기 단축');
            break;
          case 's162':
            check(target.root>=2 && target.blind>=2,'그림자로 감속과 시야 차단');
            break;
          case 's163':
            check(target.daze>0 && target.exposed>=3,'공격 차단과 약점 노출');
            break;
          case 's164':
            check(target.frozen>0 && target.thaw>target.frozen && !target.wet,'물과 얼음으로 빙결');
            break;
        }

        // 대기 시간이 끝나도 전직 전에 만든 시전 계획을 재사용할 수 없다.
        const left = Growth.readyIn(plan);
        check(left>0 && left<s.cooldownSec,'재사용 대기 진행');
        act('job',s.class === 'origin' ? 'gravity-mage' : 'origin');
        check(!g.bookSlots[0] && loadout[0]?.skill?.id !== s.id && Growth.lockCircle(plan),'전직 후 주문 잠금');
        Growth.tick(left);
        loadout[0] = plan;
        const before = mana;
        check(curPlan() === plan && !Growth.readyIn(plan),'대기 종료 후 이전 계획 준비');
        castSlot(1);
        check(mana===before && !Growth.readyIn(plan),'전직 전 주문의 시전 차단');
        act('job',s.class);
        check(loadout[0]?.skill?.id===s.id && Growth.canCast(loadout[0]),'직업 복귀 시 원래 주문 복원');
        act('slot',{slot:0,id:null});
      }
      check(Growth.valid(g),'습득 이력 저장');
      Growth.exit();
      return log;
    });
    assert.deepEqual(ids,['s159','s160','s161','s162','s163','s164']);
    assert.deepEqual(p.logs.filter(l => l.startsWith('pageerror:')),[]);
    console.log('통과 · 스승의 주문 6종, 마력과 대기, 적중 효과, 전직 후 시전 차단과 복원');
  } finally { await browser.close(); server.close(); }
}
main().catch(e => { console.error(e); process.exitCode=1; });
