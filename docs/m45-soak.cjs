// Ten minutes of wall-clock pauses and reloads, using an isolated Chromium profile.
const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await require('./trial-browser.cjs')(),s=await B.serve({fieldOnly:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(120000);const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const cdp=await p.context().newCDPSession(p);
  const start=Date.now(),rows=[];
  for(let i=0;Date.now()-start<600000;i++){
   await p.goto(s.url+'?runes=1&trial=links&p=2');
   await p.tap('#field-btn');await p.waitForSelector('#cl-start');
   await p.tap('#cl-start');await p.waitForTimeout(450);await p.tap('#cl-pause');
   const clock=()=>p.innerText('#cl-clock'),before=await clock();
   const time=await p.evaluate(()=>[FieldView.field.time,mana]);
   await sleep(10000);assert.equal(await clock(),before);
   await p.tap('#cl-next');await p.waitForTimeout(100);const after=await clock();assert.notEqual(before,after);
   assert.deepEqual(await p.evaluate(()=>[FieldView.field.time,mana]),time);
   await p.tap('#cl-back');await p.waitForSelector('#rl-chain');
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize,dom=await cdp.send('Memory.getDOMCounters');
   const row={i,ms:Date.now()-start,before,after,heap,...dom};rows.push(row);console.log(JSON.stringify(row));assert.deepEqual(errors,[]);
  }
  const avg=arr=>arr.reduce((s,r)=>s+r.heap,0)/arr.length;
  const diff=avg(rows.slice(-5))-avg(rows.slice(2,7));console.log('heap delta',diff);
  assert(diff<5e6);console.log('PASS',rows.length,Date.now()-start);
 }finally{await b.close();s.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
