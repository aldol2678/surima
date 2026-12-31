// 시작 버튼 입력과 포인터 잠금 요청 사이의 간격을 실제 시계로 잰다.
// 시작 화면에서 요청을 거부하거나 입장에 실패했을 때도 빠져나갈 수 있는지 확인한다.
import assert from 'node:assert/strict';
import { launch, inputs, seed11 } from './browser.mjs';
import { release, serve } from './http.mjs';
import { save, web } from './controlled.mjs';
const results=[], b=await launch();
const paths={field:process.env.BASE,single:'.',web,experiment:process.env.EXPERIMENT};
const {CASES='field,single,web',VARIANTS='normal'}=process.env;

function track(kind) {
  const q=window.observed={events:[],attempts:0};
  const stamp=()=>Math.round(performance.now());
  const active=()=>navigator.userActivation.isActive;
  const note=(name,err)=>q.events.push({name,ms:stamp()-q.click,active:active(),focused:document.hasFocus(),
    locked:!!document.pointerLockElement,error:err?.name});
  document.addEventListener('click',e=>{
    if(e.target.closest?.('#field-btn')) {
      q.click=stamp();q.trusted=e.isTrusted;
      note('button');
      const draw=renderer.render;
      q.earlyDraws=0;
      renderer.render=function(...args) {
        if(args[0]===scene && args[1]===camera && rule.field && wantPlay && !started) q.earlyDraws++;
        return draw.apply(this,args);
      };
      const enter=FieldView.enter;
      FieldView.enter=function(...args) {
        note('enter');
        const result=kind==='failed'?false:enter.apply(this,args);
        note('entered');
        return result;
      };
    }
  },true);
  for(const n of ['pointerlockchange','pointerlockerror'])document.addEventListener(n,()=>note(n),true);
  const lock=Element.prototype.requestPointerLock;
  Element.prototype.requestPointerLock=function(...args){
    note('request');q.attempts++;
    if(q.attempts===1 && kind==='silent') return;
    if(q.attempts===1 && kind==='blur') {
      setTimeout(()=>window.dispatchEvent(new Event('blur')),0);
      return;
    }
    if(kind==='throw')throw new DOMException('test','NotSupportedError');
    const r=kind==='denied'?Promise.reject(new DOMException('test','NotAllowedError')):lock.apply(this,args);
    r?.then(()=>note('fulfilled'),e=>note('denied',e));
    return r;
  };
}

async function run(key,kind) {
  const build=release(paths[key]),s=await serve(build);
  const ctx=await b.newContext({viewport:{width:1100,height:680}});
  const p=await ctx.newPage(), controls=inputs(p,await ctx.newCDPSession(p),'pc');
  p.setDefaultTimeout(100000);
  const row={build:key,html:build.html,kind,chromium:b.version(),errors:[]};
  results.push(row);
  p.on('pageerror',e=>row.errors.push(e.message));
  const state=()=>p.evaluate(()=>({locked,freeMouse,playing,started,wantPlay,has:document.pointerLockElement===canvas,
    retry:!document.getElementById('sr-load-retry').hidden,lab:RuneLab.active,
    paused:!pauseOverlay.classList.contains('hidden'),focus:document.activeElement.id,z:player.pos.z,
    error:document.querySelector('#error-box').textContent,...observed}));
  try {
    await p.addInitScript(seed11);
    await p.addInitScript(track,kind);
    await p.goto(s.url+(kind==='lab'?'?runes=1':''));
    await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady);
    await controls.tap('#field-btn');
    if(kind==='blur') {
      await p.waitForSelector('#pause-menu:visible');
      row.paused=await state();
      assert(!row.paused.has&&!row.paused.playing&&!row.paused.wantPlay&&!row.paused.earlyDraws);
      await controls.tap('#resume-btn');
      await p.waitForFunction(()=>playing);
      row.resumed=await state();
      assert(!row.resumed.paused&&!row.resumed.error);
      assert.deepEqual(row.errors,[]);
      console.log('PASS',key,kind);
      return;
    }
    await p.waitForFunction(()=>playing||RuneLab.active||!document.getElementById('sr-load-retry').hidden,null,{polling:100});
    if(kind==='failed'||kind==='lab') {
      await p.waitForTimeout(1800);
      row.scene=await state();
      assert(!row.scene.has&&!row.scene.playing&&!row.scene.wantPlay);
      if(kind==='lab')assert(row.scene.lab&&row.scene.attempts===0);
      else assert(row.scene.retry&&!row.scene.started);
    } else {
      const first=row.scene=await state();
      assert(first.trusted&&first.playing&&first.started&&!first.error);
      assert(first.has===first.locked&&first.freeMouse!==first.locked);
      if(key==='web'||key==='single')assert.equal(first.earlyDraws,0);
      if(kind!=='normal') assert(first.freeMouse);
      await controls.walk();
      await p.waitForFunction(z=>Math.abs(player.pos.z-z)>.2,first.z);
      await controls.stop();
      if(first.has)await p.evaluate(()=>document.exitPointerLock());
      else await p.keyboard.press('Escape');
      await p.waitForSelector('#pause-menu:visible');
      row.paused=await state();
      assert(row.paused.paused&&!row.paused.playing&&!row.paused.has);
      assert.equal(row.paused.focus,'resume-btn');
      await controls.tap('#resume-btn');
      await p.waitForFunction(()=>playing);
      row.resumed=await state();
      assert(!row.resumed.paused&&!row.resumed.error);
    }
    assert.deepEqual(row.errors,[]);
    console.log('PASS',key,kind,'locked',row.scene.has,'freeMouse',row.scene.freeMouse,JSON.stringify(row.scene.events));
  } catch(e) {
    row.failure=e.message.slice(0,240);
    row.last=await state().catch(()=>null);
    console.error('FAIL',key,kind,JSON.stringify(row).slice(0,1700));
    process.exitCode=1;
  } finally {save('pointer.json',results);await ctx.close();s.close();}
}
try {
  for(const key of CASES.split(','))for(const variant of VARIANTS.split(','))await run(key,variant);
} finally {await b.close();}
