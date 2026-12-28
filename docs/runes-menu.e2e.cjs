const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 try{
 const p=await B.open(b,srv.url,{fieldOnly:true,touch:true,vp:{width:390,height:844}});
 p.on('pageerror',e=>console.log('pageerror',e.stack));
 const frames=async n=>p.evaluate(n=>{for(let i=0;i<n;i++)__frame()},n);
 const tap=async s=>{await p.locator(s).tap({force:true,timeout:4500});await frames(3)};
 await tap('#field-btn');await p.waitForTimeout(220);await frames(6);
 assert(await p.evaluate(()=>FieldView.on&&playing));
 for(const which of ['pause','growth','workshop']){
   await p.evaluate(which=>{
     if(which==='pause'){playing=false;document.body.classList.remove('playing');pauseOverlay.classList.remove('hidden')}
     if(which==='growth')Growth.open();
     if(which==='workshop')openShop('field',true);
   },which);await frames(3);
   const id=which==='pause'?'#rune-pause-btn':which==='growth'?'dialog[open] [data-rune-lab]':'#ws-title [data-rune-lab]';
   for(const [width,height] of [[320,568],[568,320],[390,844],[1280,720]]){
     await p.setViewportSize({width,height});await frames(3);
     await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),id);
     const v=await p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),q=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [Math.round(r.width),Math.round(r.height),b.contains(q),q?.id||q?.className]},id);
     console.log(which,width,v);
     assert(v[2]&&v[0]>25);
     await tap(id);assert(await p.evaluate(()=>RuneLab.active));await tap('#rl-close');assert(!await p.evaluate(()=>RuneLab.active));
   }
   if(which==='pause')await tap('#resume-btn');
   if(which==='growth')await p.evaluate(()=>Growth.close());
   if(which==='workshop')await p.evaluate(()=>closeShop());
   await frames(3);assert(await p.evaluate(()=>playing));
 }
 assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]); console.log('PASS menus');
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
