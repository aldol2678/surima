// Browser workflow on the deployed bytes. Standalone Chromium via QA_CHROMIUM.
// Each viewport has a fresh storage context. Include the URL including ?runes=1.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),crypto=require('node:crypto'),fs=require('node:fs');
(async()=>{
 const url=process.argv[2], expected=crypto.createHash('sha256').update(fs.readFileSync('index.html')).digest('hex');
 const browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM,...(process.env.QA_PROXY==='1'?{proxy:{server:process.env.HTTPS_PROXY}}:{}),args:['--no-sandbox','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const touch of [true,false]){
 const width=touch?390:1280,height=touch?844:800;
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,ignoreHTTPSErrors:process.env.QA_PROXY==='1'});
 const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('pageerror',e.message)});p.setDefaultTimeout(30000);
 const hit=sel=>p.locator(sel)[touch?'tap':'click']({timeout:15000});
 const text=id=>p.locator('#rl-'+id).innerText();
 const open=async()=>{
   const res=await p.goto(url,{timeout:60000});
   assert.equal(res.status(),200);const sha=await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(location.href)).arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join(''));
   console.log('loaded',width,sha);assert.equal(sha,expected);
   await hit('#field-btn');await p.waitForSelector('#rl-lab[open]');
 };
 await open();
 const snapshot=()=>p.evaluate(()=>[JSON.stringify(shopSave()),mana,FieldView.field.time]);
 const old=await snapshot();
 assert.equal(await p.locator('#rl-options button').count(),8);
 await hit('[data-option="7"]');await hit('[data-step="1"]');assert.equal(await p.locator('#rl-options button').count(),8);
 await hit('[data-option="4"]'); await hit('[data-step="2"]');assert.equal(await p.locator('#rl-options button').count(),6);
 await hit('[data-option="4"]');await p.selectOption('#rl-weather','1');
 await hit('#rl-sim');await hit('#rl-pause');
 const paused=await text('score');await p.waitForTimeout(200);assert.equal(await text('score'),paused);
 await hit('#rl-next');assert.notEqual(await text('score'),paused);
 await hit('#rl-speed');assert.equal(await text('speed'),'0.25×');await hit('#rl-speed');await hit('#rl-pause');
 await p.waitForFunction(()=>document.querySelector('#rl-record').options.length===2);
 assert.equal(await text('n0'),'31.2');console.log('single',width,await text('score'),await text('n0'),await text('n3'));
 await hit('#rl-equip');assert.match(await text('message'),/완료/);
 await hit('#rl-book');assert.equal(await p.locator('[data-pair]').count(),12);
 await hit('[data-pair="3"]');await p.waitForFunction(()=>document.querySelector('#rl-record').options.length===3);
 assert.match(await text('score'),/열충격/);assert.match(await text('compare'),/직전/);assert(await p.locator('#rl-equip').isDisabled());
 console.log('reaction',width,await text('score'),await text('compare'));
 assert.deepEqual(await snapshot(),old);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+width+'.png'});
 await p.selectOption('#rl-record','0');await p.waitForFunction(()=>document.querySelector('#rl-record').options.length===4);
 for(const [w,h] of touch?[[320,568],[360,640],[390,844],[740,360],[844,390]]:[[1280,800],[1440,900]]){
   await p.setViewportSize({width:w,height:h});await p.waitForTimeout(100);
   const layout=await p.evaluate(()=>{
     const q=s=>document.querySelector('#rl-'+s),b=q('equip').getBoundingClientRect();
     return [q('main').scrollWidth-q('main').clientWidth,Math.round(b.bottom)<=innerHeight,document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.id];
   });console.log('layout',w,h,layout);assert.deepEqual(layout,[0,true,'rl-equip']);
 }
 await p.setViewportSize({width,height});await open();assert.deepEqual(await p.evaluate(()=>loadout[0].runes),[7,4,4]);
 await hit('#rl-remove');assert.match(await text('message'),/해제 완료/);assert.equal(await p.evaluate(()=>loadout[0].mana),10);
 await hit('#rl-close');await p.waitForFunction(()=>playing&&started&&FieldView.on);
 assert.deepEqual(errs,[]);console.log('PASS controls and persistence',width);
 await p.context().close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
