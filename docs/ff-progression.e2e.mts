// 전직부터 갈래 변경과 저장 복구까지. 경험치·이동과 표적 배치를 고정하고 시험은 실제 대화·입력으로 마친다.
// 선택 실행 인수: normal, frost-mage, flame-mage, quick
// FF_URL이 있으면 격리 배포본을 새 브라우저 프로필에서 연다. FF_SHOTS로 캡처 디렉터리를 지정할 수 있다.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import B from './invasion.bot.js';

const shapes=[
  {width:360,height:800,job:'frost-mage',paths:['glacier','rime-seal'],mentor:'s170'},
  {width:390,height:844,job:'flame-mage',paths:['wildfire','detonation'],mentor:'s186'}
];
const shots=process.env.FF_SHOTS;
if (shots) mkdirSync(shots,{recursive:true});
const server=process.env.FF_URL ? null : await B.serve({fieldOnly:true});
const url=process.env.FF_URL || server.url;
const browser=await B.launch();
const capture=async(p:any,name:string)=>{
  if (!shots) return;
  await p.evaluate(async()=>{await document.fonts.ready; __draw(); renderer.getContext().finish();});
  await p.screenshot({path:join(shots,name+'.png')});
};
async function open(path:string,width:number,height:number) {
  const p=await B.open(browser,path,{fieldOnly:true,vp:{width,height},touch:true,timeout:120000});
  await p.locator('#field-btn').tap({force:true});
  await p.evaluate(()=>__T.frames(8));
  assert.ok(await p.evaluate(()=>started && playing && rule.field),JSON.stringify(p.logs));
  return p;
}
async function runClass({width,height,job,paths,mentor}:typeof shapes[number]) {
  const p=await open(url,width,height);
  const click=(selector:string)=>p.evaluate(s=>{
    const b=document.querySelector<HTMLButtonElement>(s);
    if (!b || b.disabled || !b.offsetHeight) throw Error('누를 수 없는 선택지 '+s);
    b.click();
  },selector);
  const key=async(code:string)=>{await p.keyboard.press(code); await p.evaluate(()=>__T.frames(6));};
  const talk=(name:string)=>click('#mentor-talk [data-talk="'+name+'"]');
  const act=(name:string)=>click('#growth-win [data-do="'+name+'"]');
  const state=()=>p.evaluate(()=>Growth.state());
  const snapshot=()=>p.evaluate(()=>JSON.stringify([Growth.state(),mana,localStorage]));
  const spell=(slot=1)=>click('#gt-actions [data-gt="'+slot+'"]');
  const until=(selector:string)=>p.evaluate(s=>{
    for(let i=0;i<180 && !document.querySelector(s);i++) __frame(100);
    if (!document.querySelector(s)) throw Error(s+' '+document.querySelector<HTMLElement>('#growth-trial')?.innerText);
  },selector);
  const checkTrial=async(name:string,start:()=>Promise<unknown>)=>{
    const before=await snapshot();
    await start();
    await until('[data-mode="'+name+'"]');
    await spell();
    await p.evaluate(()=>__T.frames(45));
    await click('[data-gt=leave]');
    assert.equal(await snapshot(),before,name+' 대여 취소 후 저장 변경');
    await start();
    await until('#growth-trial[data-failed]');
    assert.equal(await snapshot(),before,name+' 실패 후 저장 변경');
    await spell();
    await until('#growth-trial[data-ready="1"]');
    await spell();
    await until('#growth-trial[data-ready="2"]');
    await capture(p,'trial-'+name);
    await spell(2);
    await until('#growth-trial[data-success]');
    assert.equal(await snapshot(),before,name+' 결과 받기 전 저장 변경');
    await spell();
    assert.ok((await state()).passed.includes(name),name);
    console.log('통과',name,'취소·실패·재시작·성공');
  };
  // 승급 시험의 조준 구간과 피해야 할 칸은 화면에 나타난 그대로 읽는다.
  const nextRound=()=>B.wait(p,()=>!!document.querySelector('#gt-actions button'));
  const exam=async(n:number)=>{
    await act('promote');
    if(n===3 || n===5) for(const k of (n===3?[1,2,1,3,1,4]:[1,2,3,3,1,2]))await spell(k);
    else {
      if(n>=7) await spell();
      const count=({2:1,4:3,7:8,8:3,9:4})[n];
      for(let i=0;i<count;i++){
        if(n>=7) {
          const safe=await p.getAttribute('#gt-actions','aria-label');
          await spell(['왼쪽','가운데','오른쪽'].findIndex(s=>safe.startsWith(s))+1);
          await p.evaluate(()=>{for(let j=0;j<24;j++)__frame(100);});
          await nextRound();
        }
        if(n!==7) {
          await until('#growth-trial.gt-in-range');
          await spell();
          await nextRound();
        }
      }
    }
    await until('#growth-trial[data-success]');
    await spell();
    assert.equal((await state()).circle,n);
  };
  // 빠른 체험에 들어가지 않고 마법책과 터치 입력으로 들판의 뿔멧에게 시전한다.
  // 한 경로는 5서클에 사용을 확정하고 다른 경로는 경고 뒤 취소한 채 승급한다.
  const earlyUse=job==='frost-mage';
  const attack=earlyUse ? 's165' : 's181';
  const remaining=()=>p.evaluate(id=>Growth.readyIn({ff:+id.slice(1),skill:Growth.data.spells.find(s=>s.id===id)}),attack);
  const outing=async(early:boolean)=>{
    const id=attack;
    await p.evaluate(spellId=>Growth.open('book',spellId),id);
    await click('#growth-win [data-do=slot][data-slot="0"]');
    await act('close'); await key('Backspace'); await key('Digit1');
    const observed=await p.evaluate(({id,early,cast})=>{
      const place=(x:number,z:number)=>{
        player.pos.set(x,FieldRules.groundY(x,z)+FieldRules.BODY.eye,z);
        player.vel.set(0,0,0); player.yaw=Math.PI; player.pitch=-.18;
        __T.frames(12); FieldView.camera(0);
      };
      place(0,123);
      const plan=curPlan();
      if (plan.skill.id!==id || FieldView.atHome() || FieldView.inTower() || !playing) throw Error('들판 시전 준비 실패');
      const btn=document.getElementById('btn-cast')!;
      const pointer=(type:string)=>btn.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:2,bubbles:true}));
      const hold=(cancel=false)=>{
        pointer('pointerdown'); __T.frames(Math.ceil(plan.cast*CR.CHARGE*60)+4);
        if (charge<.999) throw Error('충전 미완료 '+charge);
        const before=mana;
        pointer(cancel?'pointercancel':'pointerup');
        return before-mana;
      };
      if(early){
        if(hold() || hold(true) || Growth.state().usedClass || Growth.readyIn(plan)) throw Error('첫 경고·취소 소모');
        __frame(5100);
        if(hold() || Growth.state().usedClass || Growth.readyIn(plan)) throw Error('5초 경고 만료 실패');
      }
      const target=run.foes.find(f=>!f.dead && f.kind==='horn' && f.hp===f.max && (early || f.hz>140));
      if (!target) throw Error('들판 뿔멧 없음');
      let spent=0, rest=0;
      if(cast) {
        const y=FieldRules.groundY(0,131);
        Object.assign(target,{x:0,hx:0,z:131,hz:131,y,floor:y,act:'idle',wander:10});
        spent=hold();
        rest=Growth.readyIn(plan);
        __T.frames(36);
        const hit=id==='s165' ? target.chill>0 : FrostFlame.mark(target)==='ember';
        if (!hit || Math.abs(spent-plan.mana)>1e-5 || rest!==plan.skill.cooldownSec || !Growth.state().usedClass)
          throw Error(JSON.stringify({hit,id,spent,rest,used:Growth.state().usedClass,x:target.x,z:target.z,hp:target.hp,act:target.act,hold:target.hold,player:[player.pos.x,player.pos.z,player.yaw],aim:FieldView.aimAt()?.foe?.id,near:run.foes.filter(f=>Math.abs(f.x)<6 && Math.abs(f.z-130)<13).map(f=>[f.id,f.hp,f.chill,FrostFlame.mark(f)])}));
      }
      const {x,z}=MageTowerRules.GATE;
      place(x,z+4);
      if (early && cast) __T.frames(Math.ceil(rest*60));
      return {id,cast,spent,rest,used:Growth.state().usedClass,foe:target.id};
    },{id,early,cast:!early || earlyUse});
    console.log('통과',early ? '5초 경고·취소·재확인' : '승급 후 교전',JSON.stringify(observed));
    await key('KeyE'); await key('KeyU');
  };
  const go=async(level:number)=>{
    await key('KeyM'); await key('Digit'+level); await key('KeyR');
    await click('#lift-choices [data-room="'+job+'"]');
    await p.evaluate(()=>__T.frames(85));
    await capture(p,job+'-room-'+level);
    await p.evaluate(()=>{
      const {x,z}=MageTowerRules.mentor;
      player.pos.set(x,FieldRules.BODY.eye,z+1.5); player.vel.set(0,0,0); __T.frames(5);
    });
    await key('KeyE');
    assert.ok(await p.evaluate(()=>!!document.querySelector('#mentor-talk[open]')));
  };
  try {
    assert.ok(await p.evaluate(()=>!Growth.sandbox() && Growth.state().circle===1 && FieldView.atHome()));
    await p.evaluate(()=>{
      Growth.event('kill',Growth.data.levels.at(-1)*10,'fox');
      const {x,z}=MageTowerRules.GATE;
      player.pos.set(x,FieldRules.BODY.eye,z+4); player.vel.set(0,0,0); __T.frames(8);
    });
    await key('KeyE'); await key('KeyU');
    await exam(2); await exam(3);
    await click('[data-do=tab][data-val=job]');
    const choices=await p.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>('[data-do=pick-job]')).map(el=>{
      const box=el.getBoundingClientRect();
      return box.width>=44 && box.height>=44 && box.right<=innerWidth && box.left>=0 && el.scrollWidth<=el.clientWidth;
    }));
    assert.deepEqual(choices,Array(8).fill(true));
    await act('close'); await go(3);
    await talk('path');
    await capture(p,job+'-mentor');
    await checkTrial(job,()=>talk('job'));
    assert.equal((await state()).job,job);
    assert.equal(await p.locator('[data-talk=learn]').count(),0);
    assert.ok(!(await state()).usedClass);
    await talk('close'); await key('KeyU');
    await exam(4); await exam(5);
    await outing(true);
    assert.equal(await p.locator('#growth-target [value=origin]').count(),earlyUse ? 0 : 1);
    await checkTrial(paths[0],()=>act('promote'));
    assert.equal((await state()).circle,6);
    assert.equal((await state()).branch,paths[0]);
    assert.equal((await state()).originOpen,!earlyUse);
    assert.ok(!(await state()).learned.includes(mentor));
    await act('close'); await go(6);
    await talk('magic'); await talk('learn'); await talk('slot');
    assert.equal((await state()).bookSlots[0],mentor);
    await talk('back'); await talk('path');
    await checkTrial(paths[1],()=>talk('job'));
    assert.equal((await state()).branch,paths[1]);
    assert.equal((await state()).bookSlots[0],mentor);
    await talk('close'); await key('KeyU');
    for(const n of [7,8,9]) await exam(n);
    await outing(false);
    const timer=await remaining();
    assert.ok(timer>0,attack+' 재사용 대기시간이 사라짐');
    const saved=await state();
    assert.equal(saved.originOpen,!earlyUse);
    assert.ok(saved.masters.includes(paths[1]) && !saved.masters.includes(paths[0]));
    assert.equal(await p.evaluate(()=>Growth.available().filter(s=>s.class===Growth.state().job).length),11);
    await p.reload(); await B.wait(p,()=>typeof physReady!=='undefined' && physReady);
    assert.deepEqual(await state(),saved);
    const resumed=await remaining();
    assert.ok(Math.abs(resumed-timer)<1e-5,attack+' 재접속 시 재사용 시간 '+timer+' → '+resumed);
    assert.deepEqual(p.logs,[]);
    console.log('통과',job,width+'×'+height,'타이틀·1~9서클·두 갈래·전수·장착·대가·저장 왕복');
  } catch(e){
    console.error(p.logs.slice(-4),await p.evaluate(()=>Array.from(document.querySelectorAll('dialog[open]')).map(d=>(d as HTMLElement).innerText.slice(0,240))));
    throw e;
  } finally { await p.context().close(); }
}
async function quick(){
  for (const [mode,ultimate] of Object.entries({glacier:'s175',seal:'s180',wildfire:'s191',detonation:'s196',ember:'s196'})) {
    const p=await open(url+'?ff='+mode,1280,720);
    try {
      const check=await p.evaluate(id=>{
        const g=Growth.state();
        Growth.open('book',id);
        const slot=document.querySelector<HTMLButtonElement>('[data-do=slot][data-slot="0"]');
        if(!slot || slot.disabled) throw Error(id+' 장착 불가');
        slot.click();
        Growth.close();
        return [Growth.sandbox(),g.circle,g.masters.includes(g.branch),Growth.state().bookSlots[0],loadout[0].skill.id];
      },ultimate);
      assert.deepEqual(check,[true,9,true,ultimate,ultimate],mode);
      assert.deepEqual(p.logs,[]);
      console.log('통과',mode,'9서클 대가 자격·필드 마법책 교체',ultimate);
    } finally {await p.context().close();}
  }
}
try {
  const pick=process.argv[2];
  if (pick && !['quick','normal',...shapes.map(s=>s.job)].includes(pick)) throw Error('잘못된 경로 '+pick);
  for (const route of shapes) if (!pick || pick==='normal' || pick===route.job) await runClass(route);
  if (!pick || pick==='quick') await quick();
} finally {await browser.close();server?.close();}
