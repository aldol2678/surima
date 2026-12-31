// npm run scripts, then node docs/m45-save.cjs /path/to/79/index.html
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),B=require('./invasion.bot.js');
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const base=fs.readFileSync(process.argv[2]), build=fs.readFileSync('index.html');
assert.equal(hash(base),'266a74482b396458f4f642675111d253eba900d037773b8f610c8e14cd600f37');
const srv=http.createServer((req,res)=>{
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});
 res.end(req.url.startsWith('/old')?base:build);
});
async function run(browser,touch) {
 const url='http://127.0.0.1:'+srv.address().port+'/';
 const p=await B.open(browser,url+'old',{fieldOnly:true,touch,vp:touch?{width:390,height:844}:{width:960,height:600}});
 p.setDefaultTimeout(90000);
 const start=async(version)=>{
  if(version){console.log(touch?"touch":"pc",version);await p.goto(url+version);await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);}
  return p.evaluate(()=>{
   canvas.requestPointerLock=()=>{};__seed(11);
   const btn=document.querySelector('#field-btn'),label=btn.textContent;
   btn.click();__frame();__frame();locked=playing=started=true;
   document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
   return label;
  });
 };
 const dump=()=>p.evaluate(()=>({
   shop:JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')),journey:Journey.pack(),
   runes:JSON.parse(localStorage.getItem('surima:rune-loadout:v1')),journal:JSON.parse(localStorage.getItem(EvidenceRules.KEY)),
   growth:shopSave().growth,slots:loadout.map(p=>[p.id,p.prop,p.runes,p.mana])
 }));
 const battle=()=>p.evaluate(()=>{
  const V=FieldView,R=RuneField;V.air.hold('clear');
  let n=0;run.foes=run.foes.filter(f=>f.kind==='fox'&&n++<1||(V.dropFoe(f.id),false));
  const f=run.foes[0];f.hp=f.max=5000;f.wander=99;f.tx=f.x;f.tz=f.z;
  player.pos.set(f.x+7,FieldRules.groundY(f.x+7,f.z)+1.7,f.z);player.vel.set(0,0,0);
  for(let i=0;i<6;i++)__frame();
  const snap=[];
  for(const slot of [0,1]){
   player.yaw=Math.atan2(player.pos.x-f.x,player.pos.z-f.z);player.pitch=-.16;
   camera.position.copy(player.pos);camera.rotation.order="YXZ";camera.rotation.set(player.pitch,player.yaw,0);camera.updateMatrixWorld(true);pickCraft(slot);craftRest=0;release(1);
   for(let i=0;i<25;i++)__frame();
   snap.push({mana,hp:f.hp,marks:R.engine.marks.map(m=>m.e),fx:R.engine.areas.length});
  }
  return snap;
 });
 try{
  await start();
  await p.evaluate(()=>{
   const e=EvidenceRules.fresh();localStorage.setItem(EvidenceRules.KEY,JSON.stringify(e));
   shopSave().mats.stone=42;saveShop();
   for(const i of [0,1]){const err=RuneField.equip(i,loadout[i],[7,0,4]);if(err)throw Error(err);}
  });
  assert.equal(await start('old'),'이어하기');const original=await battle(),before=await dump();
  assert(before.journal&&before.runes&&before.growth);
  assert.equal(await start('new'),'이어하기');assert.deepEqual(await dump(),before);
  assert.deepEqual(await p.evaluate(()=>RuneField.links().config),{chain:false,terrain:false,a:0,b:null,c:null,d:null});
  const off=await battle();assert.deepEqual(off,original);
  const cfg=await p.evaluate(()=>{
   FieldView.goHome();__frame();__frame();
   const c={...ChainTrial.preset(1).config,d:null};c.b.when='OPEN';c.b.delay=180;
   const err=RuneField.apply(c);if(err)throw Error(err);
   player.pos.set(-2,1.7,100);player.vel.set(0,0,0);for(let i=0;i<6;i++)__frame();
   player.yaw=-Math.PI/2;player.pitch=-Math.atan2(1.7,8);camera.position.copy(player.pos);camera.rotation.order="YXZ";camera.rotation.set(player.pitch,player.yaw,0);camera.updateMatrixWorld(true);
   pickCraft(0);craftRest=0;release(1);__frame();__frame();
   if(!RuneField.pending||!TerrainView.ground.cells.size)throw Error('fixture incomplete '+JSON.stringify(RuneField.log));
   return c;
  });
  const previous=await dump();
  for(const version of ['new','old','new']){
   assert.equal(await start(version),'이어하기');assert.deepEqual(await dump(),previous);
   if(version==='new')assert.deepEqual(await p.evaluate(()=>[RuneField.links().config,RuneField.pending,TerrainView.ground.cells.size]),[cfg,null,0]);
  }
  // Simulate an empty adventure in this disposable profile while keeping the rune keys and identical preset IDs.
  await p.evaluate(()=>{for(const id of ['journey','workshop'])localStorage.removeItem('wizard-sandbox:'+id+':v1');});
  assert.equal(await start('new'),'새로운 모험');
  assert.deepEqual(await p.evaluate(()=>[loadout[0].id,RuneField.links().config.chain,localStorage.getItem(ChainRules.key)]),[1,false,null]);
  assert.deepEqual(p.logs.filter(l=>l.startsWith('pageerror')),[]);
  console.log('PASS',touch?'touch':'PC','D12 E05 E09 E10',hash(JSON.stringify(before)),hash(JSON.stringify(previous)),JSON.stringify(off));
 }finally{await p.context().close();}
}
srv.listen(0,'127.0.0.1',async()=>{
 const b=await require("./trial-browser.cjs")();try{for(const t of [false,true])await run(b,t);}
 catch(e){console.error(e.stack?.slice(0,1500)||e);process.exitCode=1;}
 finally{await b.close();srv.close();}
});
