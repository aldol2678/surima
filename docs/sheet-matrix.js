'use strict';
const B=require('./invasion.bot.js'), assert=require('node:assert/strict');
(async()=>{
 const s=await B.serve(),browser=await B.launch();
 try{
 const p=await B.open(browser,s.url,{vp:{width:320,height:568},touch:true,gfx:{v:1,preset:'custom',shadows:false,particles:1,resolution:1,fpsCap:60}});
 const results=await p.evaluate(async()=>{
  const book=JSON.parse(document.getElementById('sheet-data').textContent);
  const props=Object.keys(WorkshopRules.PROPS),forms=Object.keys(WorkshopRules.FORMS),used=new Set();
  for(const item of props) for(const name of [...forms,'charge','hit'])if(!book[item+'-'+name])throw Error(item+'-'+name);
  for(const [key,[ms,b64]] of Object.entries(book)){
    let im=new Image();im.src='data:image/webp;base64,'+b64;await im.decode();if(ms<=0||im.naturalWidth!==im.naturalHeight*2)throw Error(key);
  }
  canvas.requestPointerLock=()=>{};__seed(11);__T.prepareCircle(5); enterField();locked=playing=started=true;
  document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
  FieldRules.unlock(true);const V=FieldView;V.air.hold('clear');__T.frames(12);
  for(const f of run.foes)V.dropFoe(f.id);run.foes.length=0;
  const F=Vfx.fx,R=WorkshopRules,x=-5,z=160;
  const peek=()=>{for(let m of F.group.children)if(m.name==='SurimaSheet'&&m.visible)used.add(m.userData.sheet)};
  for(let a of props)for(let b of forms){
    V.field.hp=100;player.pos.set(x,FieldRules.groundY(x,z)+1.7,z);player.vel.set(0,0,0);player.yaw=Math.PI;player.pitch=-.26;
    loadout[0]=R.compile(R.recipe(a,b));pickCraft(0);craftRest=0;mana=100;charging=true;charge=.55;
    __T.frames(3);
    for(let i=0;i<100&&SurimaSheets.report().loading;i++) await new Promise(r=>setTimeout(r,5));
    __T.frames(2);peek();
    charging=false;charge=1;release(1);charge=0;
    for(let j=0;j<520&&(j<5||crafts.length);j++){__frame();peek()}
    __T.frames(5);peek();clearSpells();__T.frames(5);
  }
  __T.frames(180);
  const missing=props.flatMap(a=>[...forms,'hit','charge'].map(b=>a+'-'+b)).filter(k=>!used.has(k));
  return {decoded:Object.keys(book).length,combos:props.length*forms.length,used:used.size,missing,report:SurimaSheets.report()};
 });
 console.log(JSON.stringify(results));assert.equal(results.decoded,234);assert.equal(results.report.errors+results.report.faults,0);assert(results.report.cache<=24);assert.deepEqual(results.missing,[]);assert.deepEqual(p.logs,[]);
 }finally{await browser.close();s.close()}
})();
