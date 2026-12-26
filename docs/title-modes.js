// node docs/title-modes.js [modes.html]
const {chromium}=require('playwright'), assert=require('node:assert/strict'), path=require('node:path'), {pathToFileURL}=require('node:url');
const file=process.argv[2], url=file?pathToFileURL(path.resolve(file)).href:'https://preview.test/';
const preview=file?null:require('../tools/preview-modes.js')();
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const errors=[];
  for(const [i,[id,mode]] of [['sr-hunt','field'],['den-btn','dungeon'],['start-btn','free'],['invade-btn','invasion'],['shop-btn','shop']].entries()){
   const touch=i!==3;
   const p=await browser.newPage({viewport:touch?{width:360,height:740}:{width:1100,height:660},hasTouch:touch,isMobile:touch});
   const hit=sel=>touch?p.locator(sel).tap():p.locator(sel).click();
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(32000);
   await p.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined});
   if(!file)await p.route(url,r=>r.fulfill({contentType:'text/html;charset=utf-8',body:preview}));
   await p.goto(url);await p.waitForFunction(()=>typeof physReady!=='undefined' && physReady);
   await hit('#sr-pick');await hit('#'+id);await p.waitForFunction(m=>m==='shop'?shop.open&&shop.neo:started&&playing&&rule===InvasionRules.MODES[m],mode);
   assert.equal(await p.locator('#sr-dialog[open]').count(),0);
   assert(await p.locator('#start-overlay').isHidden());
   assert.equal(await p.evaluate(()=>SurimaSheets.report().available),234);
   if(mode==='field')await p.waitForFunction(()=>SurimaSheets.report().serial>2);
   console.log('PASS',id,mode);await p.context().close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
