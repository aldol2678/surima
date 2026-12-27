// node docs/equipment-magic.e2e.js — 4서클 마법 칸에서 각성 주문 12개를 실제로 시전한다.
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function main() {
  const browser = await B.launch(), server = await B.serve({fieldOnly:true});
  try {
    const p = await B.open(browser,server.url,{fieldOnly:true});
    const ids = await p.evaluate(()=>{
      canvas.requestPointerLock = ()=>{};
      __seed(13); __T.prepareCircle(4); enterField(); locked = playing = started = true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      JourneyRules.skip(Journey.save()); __T.frames(6);
      const V = FieldView, field = V.field, rules = GrowthRules.create(Growth.data,Growth.eq.data);
      const g = Growth.state(), eq = Growth.eq, log = [], f = run.foes.find(f=>f.kind==='horn');
      const check = (ok,why)=>{ if (!ok) throw Error((log.at(-1)||'준비')+' · '+why); };
      const trade = (id,action)=>{
        const error = eq.trade(g,Growth.mats(),Growth.level().level,action,{id});
        check(!error,error); rules.refresh(g); syncLoadout();
      };
      eq.sample(g);
      // 개체의 이동과 다음 공격은 멈추고 주문 시간만 흘려서 맞춘 직후의 상태를 비교한다.
      const advance = n=>{for (let i=0; i<n; i++) Growth.tick(1/60);};
      const P = player.pos, x = -10, z = 72;
      P.set(x,V.low(x,z)+1.7,z);
      const aim = ()=>{
        Object.assign(f,{x, z:z+6, y:V.low(x,z+6), hp:130, act:'chase', t:0, kx:0,ky:0,kz:0,
          vx:0,vz:0, blind:0, daze:0, wet:0, burn:0});
        __T.aim(f.x,f.y+.7,f.z); __T.look();
      };
      const incoming = () => field.io.gearBlock({kind:'spore',owner:f,r:.4,damage:10,y:P.y},x,z+2);
      for (const [id,goal] of Object.entries(eq.goals)) {
        field.inVillage=true; advance(1);
        trade(id,'equip'); trade(id,'awake');
        const prop = Growth.data.gear.find(i=>i.id===id).element;
        check(!Growth.lockCircle({elements:[prop]}),'깃든 원소 조합 허용');
        check(!Growth.available().some(s=>s.id===goal.second),id+' 과제 전에 두 번째 주문이 열림');
        for (const spell of [goal.first,goal.second]) {
          log.push(spell); field.inVillage=false; field.calm=0;
          if (spell===goal.second) {
            // 한 번 성공한 과제를 모두 되풀이하지 않고 남은 수만 채운다.
            Growth.proc(id,goal.target-(g.awakeProgress[id]||0));
            check(Growth.available().some(s=>s.id===spell),'과제 후 개방 실패');
          }
          const error=rules.apply(g,'slot',{slot:0,id:spell});
          check(!error,error); syncLoadout(); pickCraft(0);
          const plan=loadout[0];
          check(plan.skill.id===spell && !Growth.lockCircle(plan),'마법서 장착');
          mana=100; craftRest=0; aim();
          if (spell==='s059') field.shots.push({kind:'spore',owner:f,x,y:P.y-.7,z:z+2});
          castSlot(1);
          check(Math.abs(100-mana-plan.mana)<.0001 && Growth.readyIn(plan)>0,'시전, 마력, 대기');
          const after=mana;
          castSlot(1); check(mana===after,'재사용 대기 중 중복 소모');
          advance(1);
          switch (spell) {
            case 's057':
              check(g.awakeProgress[id]>=1,'실로 연결한 적 집계');
              break;
            case 's058':
              check(f.hp<130 && f.daze>0,'함정 피해와 넘어짐');
              break;
            case 's059':
              advance(40);
              check(g.awakeProgress[id]===1 && !field.shots.length,'종이새 투사체 차단');
              check(g.cooldown.offhand>0,'전투 중 10 마력 이상 소모 시 여백 발동');
              check(f.hp<130 && f.blind>0,'종이새 적중과 눈 가리기');
              break;
            case 's060':
              check(incoming() && incoming() && incoming() && !incoming(),'성벽 세 발 제한');
              break;
            case 's061':
              check(f.daze===2 && g.awakeProgress[id]===1,'어지럼과 각성 과제');
              advance(121); check(f.ky>0,'바깥으로 던지기');
              break;
            case 's062': {
              advance(27); const hp=f.hp;
              advance(32); check(hp<130 && f.hp<hp && Growth.readyIn(plan)<=1,'왕복 적중과 회수');
              check(!f.burn,'원반의 시각용 속성으로 화상 발생');
              break;
            }
            case 's063':
              check(f.ky>0 && field.io.gearBlock({kind:'rock',owner:f},f.x,f.z),'발판과 낙석 반사');
              break;
            case 's064':
              check(incoming() && f.hp===110 && !incoming(),'정확한 반사와 횟수 제한');
              break;
            case 's065':
              check(Growth.gearSpeed()===1.6,'길 위 속도');
              break;
            case 's066': {
              const was=f.x; f.x+=.25; advance(1);
              check(Math.abs(f.x-was)<.01,'발 고정');
              break;
            }
            case 's067':
              check(incoming() && f.hp===120 && g.awakeProgress[id]===1,'거울 반사와 각성 과제');
              break;
            case 's068':
              check(f.daze===2 && f.blind===2,'거울 기둥 혼란');
              break;
          }
        }
        const previous=loadout[0], left=Growth.readyIn(previous);
        trade(id,'equip');
        check(g.awake===null && !!Growth.lockCircle(previous),'벗은 장비의 시전 차단');
        check(!!Growth.lockCircle({elements:[prop]}),'각성 해제 후 원소 조합 차단');
        const before=mana;
        loadout[0]=previous; castSlot(1);
        check(mana===before && Growth.readyIn(previous)===left,'교체 시 마력과 대기 유지');
        trade(id,'equip'); trade(id,'awake');
        check(loadout[0].skill?.id===goal.second && Growth.readyIn(loadout[0])===left,'원래 칸과 대기 복원');
        trade(id,'equip');
      }
      check(Growth.valid(g),'마지막 저장 검사');
      Growth.exit();
      return log;
    });
    assert.deepEqual(ids,Array.from({length:12},(_,i)=>'s0'+(i+57)));
    assert.deepEqual(p.logs.filter(l=>l.startsWith('pageerror:')),[]);
    console.log('통과 · 각성 주문 12종, 과제, 피격·반사·이동, 장비 교체와 주문 복원');
  } finally { await browser.close(); server.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
