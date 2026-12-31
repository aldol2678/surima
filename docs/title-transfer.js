// node docs/title-transfer.js [이전 index.html] [배포본 index.html]
// 주소별로 격리된 테스트용 브라우저를 쓴다. 네트워크에 진행 기록을 보내지 않는다.
'use strict';
const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const html=fs.readFileSync(process.argv[3]||path.join(__dirname,'..','index.html'));
const legacy=process.argv[2]? fs.readFileSync(process.argv[2]):html;
const src='https://mabeobsa-saendeubagseu.pages.dev/', dst='https://surima.aldol.app/', test='https://source.test/';
const key='wizard-sandbox:';
async function run(b, touch, old) {
 const errors=[];
 const ctx=await b.newContext({viewport:touch?{width:390,height:844}:{width:1080,height:720},hasTouch:touch,isMobile:touch});
 try {
 await ctx.route('**/*',r=>[test,dst,src].includes(r.request().url())?r.fulfill({status:200,body:r.request().url()===src?legacy:html,contentType:'text/html;charset=utf-8'}):r.abort());
 await ctx.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined;});
 const p=await ctx.newPage();p.setDefaultTimeout(32000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 async function enter(url){await p.goto(url);await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady)}
 const hit=sel=>touch?p.locator(sel).tap():p.locator(sel).click();
 async function open(backup=false){
  await hit('#sr-transfer');await p.waitForSelector('#sr-gate[open]');
  if(process.env.SHOTS&&!backup&&p.url()===dst&&touch)await p.screenshot({path:'qa/transfer.jpg',quality:84});
  await hit(backup?'#sr-backup':'#sr-import');await p.waitForSelector('#st-in:visible');
 }
 const input=p.locator('#st-in'),button='button[data-set="load"]';
 const dump=()=>p.evaluate(()=>({mat:shopSave().mats.stone,slots:shopSave().slots,spells:shopSave().spells.length,j:Journey.pack(),flash:Settings.get('eyes.flash'),fx:SurimaSheets.report().mode,extra:CR.unpack(SaveTravel.encode()).r}));
 const raw=()=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('wizard-sandbox:'))));
 const seed=async(source)=>p.evaluate(source=>{
  for(const [id,v] of Object.entries({world:{v:1,seen:source?['-1,1','0,0','1,2']:['1,1']},hero:{v:1,dye:source?'moss':'wine'},weather:{v:1,day:source?9:2},den:{seen:source}})) localStorage.setItem('wizard-sandbox:'+id+':v1',JSON.stringify(v));
  if(source){const s=shopSave();s.mats.stone=42;s.slots.reverse();saveShop();Settings.set('eyes.flash',true);
   localStorage.setItem('wizard-sandbox:journey:v1',JSON.stringify({v:1,quests:{'meadow.first':{state:'done'}},guide:{state:'skip'},foes:{fox:7}}));
   localStorage.setItem('wizard-sandbox:exp:v1',JSON.stringify({v:1,notes:{'exp.meadow.r':{zone:'meadow',kind:'R',how:'read',got:true,seen:[]}},solved:false}));}
  document.querySelector('[data-sheet="'+(source?'lite':'off')+'"]').click();
 },source);
 const origin=old?src:test;
 await enter(origin);await seed(true);await enter(origin);await hit('#gfx-start-btn');await hit('[data-set="page"][data-val="save"]:visible');
 const code=await p.locator('#st-out').inputValue();assert(code.startsWith('WS1.'));
 const before=await p.evaluate(()=>Journey.pack());assert.equal(before[1].length,1);
 if(!old){const saved=await dump();assert.deepEqual(saved.extra,{v:1,seen:['-1,1','0,0','1,2'],dye:'moss',fx:'lite',day:9,den:true});
  await enter(src);assert(await p.evaluate(c=>CR.fromCode(c).mats.stone===42,code));}
 await enter(dst);await seed(false);await open();
 const initial=await dump(), first=await raw();assert.equal(initial.fx,'off');
 const bad=await p.evaluate(()=>CR.toCode(shopSave(),Journey.pack(),Settings.pack(),{v:1,seen:['bad'],dye:'moss',fx:'auto',day:3,den:false}));
 for(const broken of [code.slice(0,-3),bad]){
  await input.fill(broken);await hit(button);await hit(button);assert.deepEqual(await raw(),first);
 }
 await input.fill(code);await hit(button);assert.deepEqual(await raw(),first);
 if(process.env.SHOTS&&touch&&!old)await p.screenshot({path:'qa/confirm.jpg',quality:86});
 const other=await p.locator('#st-out').inputValue();await input.fill(other);await hit(button);assert.deepEqual(await raw(),first);
 await input.fill(code);await hit(button);assert.deepEqual(await raw(),first);
 await hit(button);const note=await p.locator('#jn-note').textContent();console.log('import',old?'legacy':'extended',note);
 assert.equal(await input.inputValue(),'');const applied=await dump();await enter(dst);
 const after=await dump();assert.deepEqual(after,applied);assert.deepEqual(after.j,before);assert.equal(after.mat,42);assert.deepEqual(after.slots,[4,3,2,1]);assert.equal(after.flash,true);
 assert.deepEqual(after.extra,old?initial.extra:{v:1,seen:['-1,1','0,0','1,2'],dye:'moss',fx:'lite',day:9,den:true});
 await open(true);assert.equal(await input.inputValue(),other);await hit(button);await hit(button);await enter(dst);assert.deepEqual(await dump(),initial);
 await open();const pristine=await raw();await p.evaluate(()=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){if(k==='wizard-sandbox:before-import:v1')throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v)};
 });
 await input.fill(code);await hit(button);await hit(button);assert.deepEqual(await raw(),pristine);assert.deepEqual(await dump(),initial);
 assert((await p.locator('#jn-note').textContent()).includes('백업'));
 await enter(origin);assert.equal(await p.evaluate(()=>shopSave().mats.stone),42);
 assert.deepEqual(errors,[]);console.log('PASS',old?'old WS1':'new WS1',touch?'touch':'PC','invalid / code changed / reload / backup / quota / source');
 }finally{await ctx.close()}
}
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 await run(b,true,false);if(process.argv[2])await run(b,false,true);
}finally{await b.close()}})();
