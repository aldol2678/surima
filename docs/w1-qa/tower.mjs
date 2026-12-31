// 마탑에서 마을로 돌아온 직후의 카메라와 이동 입력을 같은 위치에서 대조한다.
import assert from 'node:assert/strict';
import { inputs, launch } from './browser.mjs';
import { release, serve } from './http.mjs';
import { open, save, wait, web } from './controlled.mjs';

const browser=await launch(), results=[];
function snapshot() {
  const v=FieldView;
  const round=x=>Math.round(x*1e4)/1e4;
  return {level:v.towerLevel(),inside:v.inTower(),playing,charging,held:Growth.busy,
    pos:player.pos.toArray().map(round),camera:camera.position.toArray().map(round),
    yaw:round(camera.rotation.y),pitch:round(camera.rotation.x),fov:camera.fov,
    field:!!rule.field,gate:MageTowerRules.HALL.back,
    follows:Math.abs(camera.rotation.y-player.yaw)+Math.abs(camera.rotation.x-player.pitch)<.001,
    error:document.getElementById('error-box').textContent};
}
async function check(key,device) {
  const server=await serve(release(key==='A'?process.env.BASE:web));
  const p=await open(browser,{url:server.url+'?tower=gate'},device);
  const controls=inputs(p,await p.context().newCDPSession(p),device);
  const result={build:key,device};
  results.push(result);
  try {
    // 입장과 엘리베이터 복귀에는 브라우저의 포인터 잠금 응답이 필요하다.
    await controls.tap('#field-btn');
    await p.evaluate(()=>__T.frames(3));
    await wait(p,()=>playing&&rule.field);
    await p.evaluate(()=>{FieldView.air.hold('clear');__T.prepareCircle(6);__T.frames(20);});
    const use=async (key,selector)=>{
      if(device==='pc')await p.keyboard.press(key);
      else await controls.tap(selector);
      await p.evaluate(()=>__T.frames(40));
    };
    await use('e','#field-act.on');
    result.enter=await p.evaluate(snapshot);
    assert.equal(result.enter.level,1);
    await use('m','#hall-lift');
    await wait(p,()=>FieldView.liftOpen()&&!document.pointerLockElement);
    await use('6','#tower-lift[open] [data-floor="6"]');
    await wait(p,()=>playing&&!FieldView.liftOpen());
    await p.evaluate(()=>__T.frames(80));
    result.up=await p.evaluate(snapshot);
    assert.equal(result.up.level,6);
    await use('Backspace','#hall-ui button:last-of-type');
    await p.evaluate(()=>{__T.frames(80);__draw();});
    const before=result.back=await p.evaluate(snapshot);
    const g=before.gate;
    assert(before.level===0 && !before.inside && before.field && before.playing && !before.charging && !before.held);
    assert(Math.hypot(before.pos[0]-g.x,before.pos[2]-g.z)<.01);
    assert(before.follows && Math.abs(before.yaw-g.yaw)<.001 && Math.abs(before.pitch-g.pitch)<.001);
    await controls.walk();
    await p.evaluate(()=>__T.frames(16));
    await controls.stop();
    await p.evaluate(()=>{__T.frames(6);__draw();});
    const after=result.moved=await p.evaluate(snapshot);
    assert(!after.inside && after.playing && !after.error && after.follows);
    assert(Math.abs(after.pos[2]-before.pos[2])>.1 && Math.abs(after.camera[2]-before.camera[2])>.1);
    result.logs=p.logs;
    assert.deepEqual(p.logs,[]);
    console.log('PASS',key,device,'tower 1, 6, village, camera and movement');
  } finally {await p.context().close();server.close();}
}
try {
  for(const d of ['pc','small']) {
    await check('A',d);
    await check('B',d);
    for(const k of ['enter','up','back','moved']) assert.deepEqual(results.at(-1)[k],results.at(-2)[k]);
  }
} finally {save('tower.json',results);await browser.close();}
