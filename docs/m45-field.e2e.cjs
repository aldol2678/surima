// Real field renderer, controls, resource consumption, damage and moving monsters.
// Fixtures only set up the shop, locations, starting ground and large-HP foxes.
const B=require('./invasion.bot.js'),assert=require('node:assert/strict'),fs=require('node:fs');
const out=process.env.M45_OUT;
async function exercise(b,url,touch){
 const device=touch?'touch':'pc';
 const p=await B.open(b,url,{vp:touch?{width:390,height:844}:{width:960,height:600},fieldOnly:true,touch});
 const actual=await p.evaluate(async()=>{
  const bytes=await (await fetch(location.href,{cache:'no-store'})).arrayBuffer();
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 });
 assert.equal(actual,require('node:crypto').createHash('sha256').update(fs.readFileSync('index.html')).digest('hex'));
 console.log(device,url,actual);
 const screen=async(n,at)=>{if(out)await p.screenshot({path:out+'/field-'+device+'-P'+n+'-'+at+'.jpg',quality:82})};
 p.on('pageerror',e=>console.error('page',e.message));
 try{
  await p.evaluate(()=>{
   canvas.requestPointerLock=()=>{};__seed(11);__T.prepareCircle(6);enterField();
   locked=playing=started=true;startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');document.body.classList.add('playing');
   FieldView.air.hold('clear');__T.frames(5);
   window.specimens=run.foes.filter(f=>f.kind==='fox').slice(0,5);
   window.arrange=(n,change)=>{
    const V=FieldView,R=RuneField,G=TerrainView.ground,F=V.field;
    clearSpells();V.goHome();__T.frames(3);V.air.hold('clear');
    const o=ChainTrial.preset(n),shop=shopSave(),props=['fire','water','wind','earth','lightning','ice'];
    o.slots.forEach((s,i)=>{
     const recipe=WorkshopRules.find(shop,shop.slots[i]);
     Object.assign(recipe,{prop:props[s.e],form:'bolt',path:null,end:null,name:''});
    });
    syncLoadout();
    o.slots.forEach((s,i)=>{const err=R.equip(i,loadout[i],s.runes);if(err)throw Error(err);});
    if(change)change(o.config);
    const err=R.apply(o.config);if(err)throw Error(err);
    const x=n===5?2:6,z=n===5?118:100,px=n===5?x:x-8,pz=n===5?z-8:z;
    player.pos.set(px,V.low(px,pz)+1.7,pz);player.vel.set(0,0,0);
    __T.frames(6);
    const take=n===6?5:n<=2?1:0;
    if(specimens.length<take)throw Error('fox fixtures '+specimens.length);
    for(const f of run.foes)if(!specimens.slice(0,take).includes(f))V.dropFoe(f.id);
    run.foes=specimens.slice(0,take);
    run.foes.forEach((f,i)=>{
      const u=x+i*2,v=z+(n===2?8:0);
      Object.assign(f,{x:u,z:v,hx:u,hz:v,tx:u,tz:v,y:V.low(u,v),vx:0,vz:0,
       hp:1000,max:1000,dead:false,hold:false,act:'idle',wander:99,root:0,wet:0,burn:0});
    });
    if(n===4)G.apply(3,{x:x+2,z},run.foes);
    if(n===6)for(const f of run.foes)G.apply(1,f,run.foes);
    mana=60;pickCraft(0);craftRest=0;window.goal={x,z};
    __T.aim(x,V.low(x,z)+(take&&n!==2?.45:0),z);__T.look();__draw();
    return {x,z,b:V.terrainBase(x,z),slots:R.slots().map(p=>p.e),home:F.inVillage,foes:run.foes.length};
   };
  });
  const rows=[];
  for(let n=1;n<=6;n++){
   const init=await p.evaluate(n=>arrange(n),n);console.log(device,n,init);
   await screen(n,'before');
   const row=await p.evaluate(n=>{
    const R=RuneField,V=FieldView,G=TerrainView.ground,{x,z}=goal;
    __T.aim(x,V.low(x,z)+(n===1||n===6?.45:0),z);__T.look();
    const time=R.tick,before=mana,initial=run.foes.map(f=>[f.id,f.x,f.z,f.hp]);
    release(1);
    const paid=before-mana;
    for(let i=0;i<([20,260,32,24,20,42][n-1]);i++)__frame();
    __draw();
    const spend=R.log.filter(e=>e.type==='cast').reduce((s,e)=>s+e.cost,0);
    return {n,time,before,paid,spend,mana,regen:mana-before+spend,initial,
     final:run.foes.map(f=>[f.id,f.x,f.z,f.hp,G.slow(f)]),log:R.log,cells:[...G.cells.values()]};
   },n);
   rows.push(row);console.log('mana',row.mana,'cost',row.spend,'events',row.log.filter(e=>e.type!=='pulse').map(e=>[e.tick-row.time,e.text,e.x,e.z]));
   await screen(n,'after');
   if(out)fs.writeFileSync(out+'/field-'+device+'.json',JSON.stringify(rows,null,2)+'\n');
  }
  assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror:')),[]);
  for(const r of rows){
    const n=r.n, shots=r.log.filter(e=>e.type==='cast'), ground=r.log.filter(e=>e.type==='ground');
    assert.deepEqual(shots.map(e=>e.e),[[1,4],[1,5],[0,2,3],[0,2],[5],[4]][n-1],'P'+n);
    assert.equal(r.paid,shots[0].cost);
    if(n===1)assert.equal(r.log.filter(e=>e.name==='뇌우').length,1);
    if(n===2){assert.equal(shots[1].tick-r.time,252);assert(!r.log.some(e=>e.type==='reaction'));assert.deepEqual(r.cells.map(c=>c.kind),['ice']);}
    if(n===3)assert.deepEqual(r.cells.map(c=>c.kind),['fire','earth','fire']);
    if(n===4)assert(!r.cells.some(c=>c.x===10));
    if(n===5)assert.equal(ground[0].cells.length,3);
    if(n===6){assert.equal(ground[0].cells.length,4);assert.equal(ground[0].targets.length,3);assert.equal(r.cells.length,1);}
  }
  const additional=await p.evaluate(()=>{
   const V=FieldView,R=RuneField,G=TerrainView.ground;
   const result={};
   for(const name of ['D07','D08','D09','D10','D11']){
    const n=name==='D09'?3:name==='D11'?1:2;
    const setup=cfg=>{
      if(name==='D09')cfg.b.delay=180;
      else if(name==='D11')cfg.terrain=false;
      else{cfg.b={...cfg.b,slot:3,when:'LAND',land:'젖음'};cfg.d=null;if(name==='D10')cfg.chain=false;}
    };
    arrange(n,setup);
    const {x,z}=goal;
    function shoot(slot){
      __T.aim(x,V.low(x,z)+(n===1?.45:0),z);__T.look();
      pickCraft(slot);release(1);
    }
    if(name==='D08')G.apply(1,{x,z});
    shoot(0);
    if(name==='D10'){__T.frames(50);shoot(3);}
    __T.frames(name==='D09'?185:name==='D08'?245:20);
    result[name]={casts:R.log.filter(e=>e.type==='cast').map(e=>[e.e,e.cost]),
     reactions:R.log.filter(e=>e.type==='reaction').map(e=>e.name),
     ground:R.log.filter(e=>e.type==='ground').map(e=>e.land),cells:[...G.cells.values()]};
   }
   arrange(3);
   const weather=[];
   for(const sky of ['clear','rain','drought','cold']){
     V.air.hold(sky);
     for(const [e,x,z] of [[0,6,100],[5,2,118]]){
       G.clear();G.step(R.tick,run.foes);
       const point={x,z,dx:0,dz:1},preview=G.preview(e,point,run.foes),actual=G.apply(e,point,run.foes);
       weather.push({sky,e,preview:preview.land||preview.reason,actual:actual.land||actual.reason});
     }
   }
   result.D13=weather;
   return result;
  });
  console.log('D07–11, D13',JSON.stringify(additional));
  if(out)fs.writeFileSync(out+'/integration-'+device+'.json',JSON.stringify(additional,null,2)+'\n');
  const {D07,D08,D09,D10,D11,D13}=additional;
  assert.deepEqual(D07.reactions,['빙판']);assert.deepEqual(D07.ground,['젖음','결빙']);assert.equal(D07.casts.length,2);
  assert.deepEqual(D08.ground,['']);assert.equal(D08.casts.length,1);
  assert.deepEqual(D09.ground,['점화','']);assert.equal(D09.casts.length,2);
  assert.deepEqual(D10.ground,['젖음','결빙']);assert.equal(D10.casts[1][1],18);
  assert.deepEqual(D11.ground,[]);assert.deepEqual(D11.reactions,['뇌우']);assert.equal(D11.cells.length,0);
  for(const row of D13)assert.equal(row.actual,row.preview);
  console.log('PASS',device);
 }finally{await p.context().close();}
}
(async()=>{
 const b=process.env.PREVIEW_URL&&process.env.HTTPS_PROXY?
   await require('playwright').chromium.launch({executablePath:process.env.QA_CHROMIUM,
    proxy:{server:process.env.HTTPS_PROXY},args:['--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}):
   await require('./trial-browser.cjs')();
 const srv=await B.serve({fieldOnly:true});
 try{
   const link=process.env.PREVIEW_URL;
   if(link)assert.equal(link,'https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/');
   // Remote navigation includes the full single-page build and WebGL startup.
   const sessions={async newContext(settings){
     const ctx=await b.newContext(settings);
     if(link)ctx.setDefaultNavigationTimeout(120000);
     return ctx;
   }};
   const mode=process.env.M45_DEVICE;
   assert(!mode||mode==='pc'||mode==='touch');
   for(const touch of [false,true])if(!mode||mode===(touch?'touch':'pc'))await exercise(sessions,link||srv.url,touch);
 }
 finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
