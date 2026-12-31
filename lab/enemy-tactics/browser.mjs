// Run with Playwright installed outside the tracked tree. No persistent profiles.
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { serve, page as html } from './serve.mjs';

const server=serve();await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',chromiumSandbox:true});
const evidence=file=>new URL('evidence/'+file,import.meta.url);
const output={date:new Date().toISOString(),browser:browser.version(),os:process.platform,
  sha256:createHash('sha256').update(html()).digest('hex'),sessions:[],errors:[],external:[]};
const state=p=>p.locator('canvas').evaluate(c=>({...c.dataset}));
const until=(p,n)=>p.waitForFunction(n=>+document.querySelector('canvas').dataset.tick>=n,n,{timeout:15000});
const finish=p=>p.waitForFunction(()=>document.querySelector('canvas').dataset.paused==='true',null,{timeout:15000});
const shot=async(p,name)=>writeFileSync(evidence(name+'.png'),await p.screenshot());
async function open(width,height,mobile=false,address=url) {
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  p.on('pageerror',e=>output.errors.push(e.message.slice(0,180)));
  await p.route('**/*',route=>{
    const req=route.request().url();
    if(req===address || req.startsWith('data:')) return route.continue();
    output.external.push(new URL(req).protocol);return route.abort();
  });
  await p.goto(address);
  await p.waitForSelector('canvas[data-tick="0"]',{timeout:6000});
  return p;
}
async function inspect(p) {
  const result=await p.evaluate(()=>({
    width:innerWidth,height:innerHeight,content:[document.body.scrollWidth,document.body.scrollHeight],
    storage:[localStorage.length,sessionStorage.length],cookies:!!document.cookie,
    clipping:[...document.querySelectorAll('button,canvas,input,select,#stick')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && (r.bottom>innerHeight+1 || r.right>innerWidth+1 || r.left<0 || r.top<0);
    }).map(el=>el.id || el.tagName)
  }));
  assert.deepEqual(result.clipping,[]);assert.deepEqual(result.storage,[0,0]);assert.ok(!result.cookies);
  return result;
}
try {
  for(let index=0;index<3;index++) for(const smart of [false,true]) {
    const p=await open(1280,720);
    await p.selectOption('#map',{index});await p.click(smart?'#smart':'#base');
    await p.click('#step');assert.equal((await state(p)).tick,'1');
    await p.click('#reset');assert.equal((await state(p)).tick,'0');
    await p.click('#pause');await p.keyboard.down('KeyD');await until(p,13);
    await p.keyboard.press('Shift');await p.keyboard.up('KeyD');await until(p,+(await state(p)).tick+17);
    const box=await p.locator('canvas').boundingBox();
    await p.mouse.click(box.x+box.width*.48,box.y+box.height*.32);
    await p.waitForFunction(()=>document.querySelector('canvas').dataset.casts==='fire',null,{timeout:4000});
    await until(p,116);await p.keyboard.press('Space');
    const original=await state(p);
    assert.ok(Number(original.x)>0 && original.dodges==='1' && original.paused==='true');
    await p.click('#play');await finish(p);
    const again=await state(p);
    assert.equal(again.hash,original.hash);assert.equal(again.tick,original.tick);
    await p.click('#compare');await finish(p);
    const other=await state(p);
    assert.equal(other.smart,String(!smart));assert.equal(other.tick,original.tick);
    output.sessions.push({index,smart,original,again:again.hash,other:other.hash,layout:await inspect(p)});
    console.log('replay',index,smart,original.hash,again.hash);
    await p.close();
  }
  const pc=await open(1280,720);
  await pc.click('#pause');
  output.frames=[];
  for(const n of [104,168,242]) {
    await until(pc,n);await pc.keyboard.press('Space');
    output.frames.push(await state(pc));await shot(pc,'combat-'+n);
    await pc.keyboard.press('Space');
  }
  await pc.close();
  for(const [width,height] of [[390,844],[844,390]]) {
    const p=await open(width,height,true);
    const client=await p.context().newCDPSession(p);
    const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    const box=await p.locator('#stick').boundingBox(), field=await p.locator('canvas').boundingBox();
    const finger={id:1,x:box.x+box.width*.88,y:box.y+box.height*.5};
    const aim={id:2,x:field.x+field.width*.5,y:field.y+field.height*.36};
    await p.tap('#pause');
    await touch('touchStart',finger);await until(p,14);
    await touch('touchStart',finger,aim);await touch('touchMove',finger,{...aim,x:aim.x+20});
    await touch('touchEnd',{...aim,x:aim.x+20});
    await p.waitForFunction(()=>document.querySelector('canvas').dataset.casts==='fire',null,{timeout:3500});
    await touch('touchCancel');
    await until(p,+(await state(p)).tick+2);
    const released=await state(p);
    await until(p,+released.tick+14);
    const rest=await state(p);
    assert.ok(+rest.x>0 && Math.abs(+released.x-Number(rest.x))<.1);
    await p.tap('#dodge');await until(p,+rest.tick+24);
    const after=await state(p);assert.equal(after.dodges,'1');
    await p.waitForFunction(()=>+document.querySelector('canvas').dataset.warnings>0);
    await p.tap('#pause');await shot(p,'touch-'+width);
    const layout=await inspect(p);
    await p.tap('#reset');await p.tap('#pause');await touch('touchStart',finger);
    await until(p,12);await p.setViewportSize({width:height,height:width});
    await until(p,28);const turned=await state(p);await until(p,42);
    assert.equal((await state(p)).x,turned.x);
    await touch('touchCancel');
    output.sessions.push({touch:true,width,height,released,rest,after,turned,layout});
    console.log('touch',width,height,rest.x,turned.x);await p.close();
  }
  if(process.argv[2]) {
    assert.equal(createHash('sha256').update(readFileSync(process.argv[2])).digest('hex'),output.sha256);
    const p=await open(1280,720,false,pathToFileURL(process.argv[2]).href);
    await p.click('#pause');await until(p,30);await p.click('#pause');
    output.offline=await state(p);await p.close();
  }
  assert.deepEqual(output.errors,[]);assert.deepEqual(output.external,[]);
  output.pass=true;
} finally {
  writeFileSync(evidence('browser.json'),JSON.stringify(output,null,2)+'\n');
  await browser.close();server.close();
}
