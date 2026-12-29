// Ten touch round-trips through the actual field HUD and growth dialog, using
// the project's fixed frame driver to keep rendering delays out of the result.
const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
(async()=>{
 const b=await require('./trial-browser.cjs')(),s=await B.serve({fieldOnly:true});
 try{
  const p=await B.open(b,s.url,{fieldOnly:true,touch:true,vp:{width:390,height:844}});
  p.on('pageerror',e=>console.error(e.message));
  const frames=async(n=3)=>p.evaluate(n=>__T.frames(n),n);
  const tap=async selector=>{
    const pos=await p.evaluate(q=>{
      const t=document.querySelector(q);if(!t)throw Error('Missing '+q);
      t.scrollIntoView({block:'nearest'});
      const r=t.getBoundingClientRect();
      if(!r.width||!r.height)throw Error('Hidden '+q);
      const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
      if(!t.contains(document.elementFromPoint(x,y)))throw Error('Blocked '+q);
      return {x,y};
    },selector);
    await p.touchscreen.tap(pos.x,pos.y);await frames();
  };
  await tap('#field-btn');await p.waitForTimeout(250);await frames(10);
  const cdp=await p.context().newCDPSession(p);
  for(let i=0;i<10;i++){
    assert(await p.evaluate(()=>FieldView.on&&playing&&!RuneLab.active&&!Growth.busy));
    await tap('#growth-open');await tap('dialog[open] [data-rune-lab]');await tap('#rl-chain');
    const before=await p.evaluate(()=>[FieldView.field.time,mana,RuneField.tick,RuneField.log.length]);
    const aim=await p.textContent('#cl-clock');
    await p.dispatchEvent('#cl-map','pointercancel',{pointerType:'touch',pointerId:7,bubbles:true});
    await p.dispatchEvent('#cl-start','pointercancel',{pointerType:'touch',pointerId:8,bubbles:true});
    await p.setViewportSize({width:844,height:390});await frames(12);
    assert.equal(await p.textContent('#cl-clock'),aim);assert.equal(await p.textContent('#cl-events'),'');
    await tap('#cl-next');await frames(8);
    assert.match(await p.textContent('#cl-clock'),/6틱/);
    await p.setViewportSize({width:390,height:844});await frames(8);
    assert.match(await p.textContent('#cl-clock'),/6틱/);
    assert.equal((await p.textContent('#cl-events')).match(/물 발사/g)?.length,1);
    await tap('#cl-back');await frames(20);
    assert.equal(await p.locator('#cl-map').count(),0);
    assert.deepEqual(await p.evaluate(()=>[FieldView.field.time,mana,RuneField.tick,RuneField.log.length]),before);
    await tap('#rl-close');await tap('dialog[open] header [data-do="close"]');await frames(10);
    const state=await p.evaluate(()=>({play:playing&&FieldView.on&&!Growth.busy&&!RuneLab.active,
      pending:RuneField.pending,time:FieldView.field.time,mana,shots:RuneField.engine.shots.length}));
    assert(state.play&&state.time>before[0]&&!state.pending&&!state.shots);
    await cdp.send('HeapProfiler.collectGarbage');
    console.log(JSON.stringify({i:i+1,...state,...await cdp.send('Memory.getDOMCounters')}));
  }
  assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]);
  console.log('E11 PASS');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1;});
