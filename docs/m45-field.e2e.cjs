// Real field renderer, controls, resource consumption, damage and moving monsters.
// Fixtures only set up the shop, locations, starting ground and large-HP foxes.
const B=require('./invasion.bot.js'),assert=require('node:assert/strict'),fs=require('node:fs');
const out=process.env.M45_OUT;
async function exercise(b,url,touch){
 const device=touch?'touch':'pc';
 const p=await B.open(b,url,{vp:touch?{width:390,height:844}:{width:960,height:600},fieldOnly:true,touch});
 const screen=async(n,at)=>{if(out)await p.screenshot({path:out+'/field-'+device+'-P'+n+'-'+at+'.jpg',quality:82})};
 p.on('pageerror',e=>console.error('page',e.message));
 try{
  await p.evaluate(()=>{
   canvas.requestPointerLock=()=>{};__seed(11);__T.prepareCircle(6);enterField();
   locked=playing=started=true;startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');document.body.classList.add('playing');
   FieldView.air.hold('clear');__T.frames(5);
   window.specimens=run.foes.filter(f=>f.kind==='fox').slice(0,5);
   window.arrange=n=>{
    const V=FieldView,R=RuneField,G=TerrainView.ground,F=V.field;
    clearSpells();V.goHome();__T.frames(3);V.air.hold('clear');
    const o=ChainTrial.preset(n),shop=shopSave(),props=['fire','water','wind','earth','lightning','ice'];
    o.slots.forEach((s,i)=>{
     const recipe=WorkshopRules.find(shop,shop.slots[i]);
     Object.assign(recipe,{prop:props[s.e],form:'bolt',path:null,end:null,name:''});
    });
    syncLoadout();
    o.slots.forEach((s,i)=>{const err=R.equip(i,loadout[i],s.runes);if(err)throw Error(err);});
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
  console.log('PASS',device);
 }finally{await p.context().close();}
}
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 try{for(const touch of [false,true])await exercise(b,srv.url,touch);}
 finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
