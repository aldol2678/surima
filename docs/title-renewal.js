// node docs/title-renewal.js — isolated Chromium; no real save or server writes
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [width,height,touch] of [[1280,720,false],[390,844,true],[320,568,true],[568,320,true]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});
   try{
    await ctx.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({status:200,contentType:'text/html;charset=utf-8',body:html}):r.abort());
    await ctx.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined;});
    const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(75000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto('https://title.test/');await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady);
    const hit=id=>touch?p.tap(id):p.click(id);
    assert.equal(await p.locator('#field-btn').innerText(),'새로운 모험');
    assert.equal(await p.locator('#sr-art img').evaluate(i=>i.naturalWidth),1672);
    assert.deepEqual(await p.locator('#sr-menu button,#sr-transfer').evaluateAll(bs=>bs.filter(b=>{
      const r=b.getBoundingClientRect();return r.width<44||r.height<44||r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(b=>b.id)),[]);
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/title-'+width+'x'+height+'.png'});
    await hit('#sr-guide');await p.waitForSelector('#sr-dialog[open]');await hit('#sr-close');await hit('#sr-transfer');await p.waitForSelector('#sr-gate[open]');await hit('#sr-x');
    await hit('#gfx-start-btn');await p.waitForFunction(()=>Journey.open);await hit('#jn-x');await p.waitForFunction(()=>!Journey.open);
    // Capture real visual entry stage before expensive synchronous FieldView.enter.
    await p.evaluate(()=>{window.entryCount=0;const enter=FieldView.enter;FieldView.enter=function(){entryCount++;return enter.apply(this,arguments)};window.loadSeen=[];new MutationObserver(()=>{const el=document.querySelector('#sr-loading');if(!el.hidden)loadSeen.push({stage:document.querySelector('#sr-load-stage').textContent,visible:el.getBoundingClientRect().width>0})}).observe(document.querySelector('#sr-loading'),{attributes:true,attributeFilter:['hidden']});});
    await hit('#field-btn');
    await p.evaluate(()=>{document.querySelector('#field-btn').click();document.querySelector('#field-btn').click()});
    await p.waitForFunction(()=>playing&&started&&rule.field&&FieldView.on);
    await p.evaluate(()=>document.querySelector('#field-btn').click());
    assert.equal(await p.evaluate(()=>entryCount),1);
    assert.ok(await p.evaluate(()=>loadSeen.some(v=>v.visible&&v.stage.includes('세계 준비'))));
    assert.equal(await p.locator('#sr-loading').isHidden(),true);
    await p.evaluate(()=>{shopSave().mats.stone=42;saveShop();});
    await p.reload();await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady);
    assert.equal(await p.locator('#field-btn').innerText(),'이어하기');
    assert.equal(await p.evaluate(()=>shopSave().mats.stone),42);
    await hit('#field-btn');await p.waitForFunction(()=>playing&&started&&rule.field);
    assert.equal(await p.evaluate(()=>shopSave().mats.stone),42);
    // Field construction returns false: failure screen remains accessible, no new writes.
    await p.reload();await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady);
    const before=await p.evaluate(()=>localStorage.getItem('wizard-sandbox:workshop:v1'));
    await p.evaluate(()=>{FieldView.enter=()=>false});await hit('#field-btn');await p.waitForSelector('#sr-load-retry:visible');
    assert.equal(await p.evaluate(()=>localStorage.getItem('wizard-sandbox:workshop:v1')),before);
    assert.ok(await p.locator('#sr-load-status').innerText().then(x=>x.includes('시작하지 못했')));
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/failure-'+width+'x'+height+'.png'});
    await hit('#sr-load-retry');await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady&&document.querySelector('#sr-loading').hidden);
    assert.equal(await p.locator('#field-btn').innerText(),'이어하기');
    assert.deepEqual(errors,[]);console.log('PASS',width,height,'layout, settings/guide/transfer, real entry stage, repeat, save/reload, failure/retry');
   }finally{await ctx.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
