// 실제 웹 빌드와 입력으로 검사한다. Safari의 상태와 resume 결과만 주입한다.
import assert from 'node:assert/strict';
import {launch,profile} from './browser.mjs';
import {release,serve} from './http.mjs';
import {save,web} from './controlled.mjs';
const server=await serve(release(web)), browser=await launch();
const p=await browser.newPage(profile('touch')), errors=[];
p.on('pageerror',e=>errors.push(e.message));
try {
  await p.goto(server.url);
  await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady);
  assert.equal(await p.evaluate(()=>!!AC),false);
  await p.evaluate(()=>{
    const button=document.getElementById('audio-retry');
    const real=new AudioContext();
    const state=window.testAudio={calls:0,mode:'reject',value:'interrupted'};
    Object.defineProperty(real,'state',{get:()=>state.value});
    real.resume=()=>{
      state.calls++;
      if(state.mode==='pending')return new Promise(()=>{});
      if(state.mode==='reject')return Promise.reject(new Error('test'));
      if(state.mode==='throw')throw Error('test sync');
      state.change('running');
      return Promise.resolve();
    };
    state.change=value=>{state.value=value;real.dispatchEvent(new Event('statechange'));};
    state.get=()=>({calls:state.calls,visible:!!button.offsetWidth,value:state.value,muted:Settings.get('sound.mute'),same:real===AC});
    window.AudioContext=function(){return real};
    document.body.classList.add('playing');
    audio();
    for(let i=0;i<20;i++)audio();
  });
  const read=()=>p.evaluate(()=>testAudio.get());
  const interrupted=await read();
  assert(interrupted.same && interrupted.visible && interrupted.calls===1);
  await p.evaluate(()=>{testAudio.mode='pending';document.dispatchEvent(new Event('visibilitychange'))});
  const pending=await read();assert(pending.visible&&pending.calls===2);
  await p.evaluate(()=>{testAudio.mode='success';document.getElementById('audio-retry').click()});
  assert.deepEqual(await read(),pending);
  await p.locator('#audio-retry').tap();
  const restored=await read();assert(restored.same&&!restored.visible&&restored.value==='running'&&restored.calls===3);
  await p.evaluate(()=>{Settings.set('sound.mute',true);testAudio.change('suspended');window.dispatchEvent(new Event('pageshow'))});
  await p.keyboard.press('x');
  const muted=await read();assert(muted.muted&&!muted.visible&&muted.calls===3);
  await p.evaluate(()=>{testAudio.mode='throw';Settings.set('sound.mute',false)});
  const retry=await read();assert(retry.visible&&retry.calls===4);
  await p.evaluate(()=>{testAudio.mode='success';window.dispatchEvent(new Event('pageshow'))});
  const back=await read();assert(back.same&&!back.visible&&back.value==='running'&&back.calls===5);
  await p.waitForTimeout(100);
  assert.deepEqual(errors,[]);
  save('interruption.json',{interrupted,pending,restored,muted,retry,back,errors});
  console.log('PASS interruption, rejected/pending/throw, trusted retry, mute, pageshow');
} finally {await browser.close();server.close()}
