// R09/R10. Usage: QA_CHROMIUM=... node docs/m45-perf.cjs ../baseline/index.html ../logs/perf.json
// Scripted field play uses the existing 60Hz virtual RAF. Measurements use the unmodified
// browser Performance clock, including a WebGL pixel readback on rendered frames.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http');
const path=require('node:path'), os=require('node:os'), {createHash}=require('node:crypto');
const B=require('./invasion.bot.js');
const baseline=fs.readFileSync(process.argv[2]),candidate=fs.readFileSync(path.join(__dirname,'../index.html'));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(baseline),'266a74482b396458f4f642675111d253eba900d037773b8f610c8e14cd600f37');
const vp={width:640,height:360}, modes=['#79','off','M4','M5','both'];
const onlyPair=process.env.M45_PAIR==='1';
const report={
  os:os.platform()+' '+os.release(),cpu:os.cpus()[0].model,threads:os.availableParallelism(),
  vp,preset:'low',seed:11,clock:'60Hz simulated. Raw frameMs includes WebGL readPixels. updateMs omits render. Heap in bytes after GC.',
  baseline:{bytes:baseline.length,sha256:hash(baseline)},candidate:{bytes:candidate.length,sha256:hash(candidate)},
  order:[],raw:{},summary:{}
};
const write=()=>fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
const percentile=(samples,p)=>[...samples].sort((a,b)=>a-b)[Math.ceil(p*samples.length)-1];
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2};
async function open(browser,url,viewport=vp,touch=false){
  console.log('loading',url,new Date().toISOString());
  const p=await B.open(browser,url,{vp:viewport,touch,fieldOnly:true});
  p.on('pageerror',e=>console.error('pageerror',e.stack));
  const cdp=await p.context().newCDPSession(p);
  const engine=await p.evaluate(()=>{
    canvas.requestPointerLock=()=>{};__seed(11);__T.prepareCircle(6);enterField();
    locked=playing=started=true;document.body.classList.add('playing');
    startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
    JourneyRules.skip(Journey.save());__T.frames(6);
    const V=FieldView,W=RuneField,shop=shopSave(),G=globalThis.TerrainView?.ground;
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),pixel=new Uint8Array(4);
    const now=()=>Performance.prototype.now.call(performance);
    const put=(x,z)=>{player.pos.set(x,V.low(x,z)+1.7,z);player.vel.set(0,0,0);};
    const equip=(i,r)=>{const err=W.equip(i,loadout[i],r);check(!err,err)};
    for(const [i,prop] of ['water','lightning'].entries()){
      Object.assign(WorkshopRules.find(shop,shop.slots[i]),{prop,form:'bolt',path:null,end:null,name:''});
    }
    syncLoadout();equip(0,[7,0,4]);equip(1,[7,0,4]);
    const fox=run.foes.find(f=>f.kind==='fox');
    const roster=run.foes.slice();
    for(const f of run.foes) if(f!==fox)V.dropFoe(f.id);
    run.foes=[fox];
    const configure=(mode,stress=false)=>{
      if(!G)return;
      const terrain=mode==='both'||mode==='M5',chain=mode==='both'||mode==='M4';
      const b=chain?{slot:1,when:'OPEN',land:'',aim:'point',delay:stress?180:12}:null;
      const err=W.apply({...ChainRules.defaults(),chain,terrain,b});
      check(!err,err);
    };
    function arrange(mode){
      clearSpells();V.goHome();__T.frames(2);V.air.hold('clear');
      configure(mode);put(-2,100);pickCraft(0);mana=80;craftRest=0;
      Object.assign(fox,{x:6,z:100,hx:6,hz:100,tx:6,tz:100,act:'idle',wander:99,
        hp:99999,max:99999,y:0,root:0,wet:0,burn:0,dead:false,hold:false,vx:0,vz:0});
      run.foes=[fox];V.field.hp=100;__T.frames(4);
      __T.aim(6,.45,100);__T.look();release(1);
      check(W.engine.shots.length===1,JSON.stringify({mode,mana,craftRest,shots:W.engine.shots.length,plan:loadout[0]}));
    }
    window.measure=(mode,continuing=false,keep=false)=>{
      if(!continuing)arrange(mode);
      const updateMs=[];
      for(let k=0;k<(continuing?0:18);k++) {
        const t=now();__frame();updateMs.push(now()-t);
      }
      const a=now();__draw();const submitMs=now()-a;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const frameMs=now()-a;
      const active={cells:G?.cells.size||0,automatic:W.log?.filter(s=>s.type==='auto').length||0,
        circles:W.engine.areas.length,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
      const error=document.getElementById('error-box')?.textContent;check(!error,error);
      if(!keep)clearSpells();
      return {updateMs,submitMs,frameMs,active};
    };
    const counters=()=>({pending:Number(!!W.pending),cells:G?.cells.size||0,entrySets:G?.fireCount||0,
      conducted:G?.conductCount||0,shots:W.engine.shots.length,circles:W.engine.areas.length,marks:W.engine.marks.length,
      terrainMeshes:scene.children.filter(n=>n.name==='RuneTerrain').length,
      visibleRuneMeshes:scene.children.filter(n=>n.name.startsWith('RuneBatch-')&&n.visible).length,
      log:W.log?.length||0});
    window.retained=counters;
    if(G)window.stress=()=>{
      clearSpells(); V.goHome();__T.frames(3);V.air.hold('clear');
      equip(0,[4,0,4]);configure('both',true);
      put(-2,100);__T.frames(4);pickCraft(0);__T.aim(6,0,100);__T.look();
      // Use real FieldView.watch and the field's rune adapter. Actors stand still for
      // the 42 fixed steps per cycle so every run tests an identical footprint.
      run.foes=roster.slice(0,32);
      check(run.foes.length===32,'expected 32 registered foes');
      run.foes.forEach((f,i)=>Object.assign(f,{x:4+i%8*.5,z:99+(i>>3)*.6,y:0,dead:false,hold:false,hp:1e6,max:1e6}));
      const cells=[];
      for(let z=74;z<105&&cells.length<48;z+=2)for(let x=-10;x<=22&&cells.length<48;x+=2)
        if(!V.terrainBase(x,z).blocked)cells.push({x,z});
      check(cells.length===48,'48 open tiles unavailable');
      const rawRAF=window.requestAnimationFrame,proto=EventTarget.prototype,add=proto.addEventListener,remove=proto.removeEventListener;
      let raf=0,added=0,removed=0;
      window.requestAnimationFrame=function(...a){raf++;return rawRAF.apply(this,a)};
      proto.addEventListener=function(...a){added++;return add.apply(this,a)};
      proto.removeEventListener=function(...a){removed++;return remove.apply(this,a)};
      const out=[];
      try{
        for(let n=0;n<100;n++){
          W.reset();
          for(const cell of cells)G.apply(3,cell,run.foes);
          mana=100;const plan=loadout[0];
          W.cast({plan,c:1,body:WorkshopRules.bodyAt(plan,1),struct:0,seen:new Map()});
          const split=W.engine.shots.length;
          for(let k=0;k<14;k++)W.step(3/60);
          const peak={foes:run.foes.length,cells:G.cells.size,split,circles:W.engine.areas.length,
            waiting:Number(!!W.pending),mesh:Number(!!scene.getObjectByName('RuneTerrain'))};
          check(peak.cells===48&&peak.circles===3&&peak.split===3&&peak.waiting===1&&peak.mesh===1,JSON.stringify(peak));
          W.reset();
          const end=counters();
          check(Object.values(end).every(v=>v===0),JSON.stringify(end));
          out.push({n:n+1,peak,end});
        }
      }finally{window.requestAnimationFrame=rawRAF;proto.addEventListener=add;proto.removeEventListener=remove;}
      return {out,raf,added,removed};
    };
    return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      webgl:gl.getParameter(gl.VERSION),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,foes:roster.length};
  });
  const memory=async()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    const h=await cdp.send('Runtime.getHeapUsage');
    return {heap:h.usedSize,...await cdp.send('Memory.getDOMCounters'),retained:await p.evaluate(()=>retained())};
  };
  return {p,engine,memory};
}
async function run(){
  const server=http.createServer((q,r)=>{
    r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
    r.end(q.url.startsWith('/baseline')?baseline:candidate);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port, browser=await B.launch(process.env.QA_CHROMIUM);
  try{
    report.browser=browser.version();
    const old=await open(browser,url+'/baseline');
    let next=await open(browser,url+'/candidate');
    console.log('renderer',old.engine,next.engine,report.candidate);
    assert.deepEqual(old.engine,next.engine);report.engine=old.engine;
    if(!onlyPair){
      const before=await next.memory(), result=await next.p.evaluate(()=>stress()), after=await next.memory();
      report.stress={before,...result,after};write();
      console.log('R09',result.out.length,'resets',result.out[0],result.raf,result.added,result.removed,before,after);
      assert.equal(result.raf,0);assert.equal(result.added-result.removed,0);assert.equal(result.out.length,100);
      await next.p.context().close();
      next=await open(browser,url+'/candidate');
    }
    // Change starting order between rounds. The paired comparison alternates which
    // build renders first, avoiding a systematic cold-start bias.
    const labels=onlyPair?modes.slice(0,2):modes;
    const pages={'#79':old,off:next};
    for(const m of labels.slice(2))pages[m]=await open(browser,url+'/candidate');
    for(const m of labels)report.raw[m]=[];
    for(let round=-1;round<10;round++){
      const order=round%2===0?[...labels]:[...labels].reverse();
      report.order.push({round,order});
      for(const m of order){
        const world=pages[m];
        const sample=await world.p.evaluate(m=>measure(m),m);
        const mem=await world.memory();
        console.log(round,m,sample.frameMs,sample.active,mem.heap);
        if(round<0)continue;
        assert.ok(Object.values(mem.retained).every(v=>v===0));
        report.raw[m].push({...sample,...mem});write();
      }
    }
    for(const m of labels){
      const samples=report.raw[m],frames=samples.map(s=>s.frameMs),updates=samples.flatMap(s=>s.updateMs);
      report.summary[m]={samples:samples.length,frameMedian:median(frames),frameP95:percentile(frames,.95),
        updateMedian:median(updates),updateP95:percentile(updates,.95),heapMedian:median(samples.map(s=>s.heap)),
        heapPeak:Math.max(...samples.map(s=>s.heap))};
    }
    report.offDeltaP95=report.summary.off.frameP95/report.summary['#79'].frameP95-1;
    report.errors=Object.values(pages).flatMap(page=>page.p.logs).filter(m=>m.startsWith('pageerror'));
    write();console.log('R10',report.summary,report.offDeltaP95);assert.deepEqual(report.errors,[]);
  }finally{await browser.close();server.close();}
}
module.exports={open,percentile,median};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
