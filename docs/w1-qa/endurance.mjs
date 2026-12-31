// 첫 이동 계측과 별개로, 같은 지점을 6초마다 다시 지나는 60초 마을 경로를 살핀다.
// 시험 페이지에서만 위치를 고정한다. 실제 시계, 애니메이션, 물리, 조명, 렌더링은 계속 돈다.
import assert from 'node:assert/strict';
import { appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch, profile, seed11, inputs } from './browser.mjs';
import { release, serve } from './http.mjs';

const {BASE, WEB='dist/web', OUT, DEVICES='pc,touch', N='1', FROM='1'}=process.env;
assert(BASE && OUT && !existsSync(OUT));
assert(Number.isSafeInteger(+N) && +N>=1 && Number.isSafeInteger(+FROM) && +FROM>=1);
const bandwidth={offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:375000};
const sha=dir=>execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const builds={};
for(const key of ['A','B']) {
  const build=release(key==='A'?BASE:WEB);
  builds[key]={html:build.html,revision:sha(key==='A'?BASE:'.'),s:await serve(build)};
}

function track() {
  const f=window.w1Route={visits:[], frames:[], long:[], start:performance.now(), far:0, peak:0};
  const round=t=>Math.round(t*10)/10;
  const memory=()=>{
    let tiles=0;
    scene.traverse(o=>{
      // field-land.ts의 40m 지면 메시에는 21×21 꼭짓점과 20×20×6 인덱스가 있다.
      if(o.isMesh && o.renderOrder===0.5 && o.geometry.attributes.position?.count===441 &&
         o.geometry.index?.count===2400) tiles++;
    });
    const q=SurimaSheets.report();
    return {...renderer.info.memory,programs:renderer.info.programs.length,
      heap:performance.memory.usedJSHeapSize,tiles,tileQueue:null,
      sheets:q.cache,loading:q.loading,pending:q.pending,temporary:TerrainView.ground.cells.size,
      faults:q.faults+q.errors,xyz:player.pos.toArray(),at:round(performance.now()-f.start)};
  };
  f.visits.push(memory());
  const observer=new PerformanceObserver(batch=>{
    for(const t of batch.getEntries()) if(t.duration>50 && t.startTime>=f.start && (!f.end || t.startTime<f.end))
      f.long.push([round(t.startTime-f.start),round(t.duration)]);
  });
  observer.observe({type:'longtask'});
  const step=window.stepPlayer, draw=renderer.render, [x,,z]=f.visits[0].xyz;
  let returning=false;
  window.stepPlayer=function(...args) {
    const r=step.apply(this,args);
    if(f.end) return r;
    const dt=performance.now()-f.start;
    if(dt>=f.visits.length*6000) returning=true;
    const distance=returning ? 0 : 2*(1-Math.cos(dt*Math.PI/3000));
    f.far=Math.max(f.far,distance);
    player.pos.set(x,FieldView.low(x,z+distance)+1.7,z+distance);
    return r;
  };
  renderer.render=function(...args) {
    const result=draw.apply(this,args);
    if(!f.end && args[0]===scene && args[1]===camera) {
      f.frames.push(round(performance.now()-f.start));
      f.peak=Math.max(f.peak,performance.memory.usedJSHeapSize);
      if(returning) {
        f.visits.push({...memory(),distance:round(f.far)});
        returning=false; f.far=0;
        if(f.visits.length===11) f.end=performance.now();
      }
    }
    return result;
  };
}

const b=await launch();
async function visit(key,device,round,order) {
  const {html,revision,s}=builds[key];
  const ctx=await b.newContext(profile(device));
  const p=await ctx.newPage(), cdp=await ctx.newCDPSession(p);
  const row={build:key,sha:revision,html,device,round,order,chromium:b.version(),node:process.version,startUTC:new Date().toISOString(),
    seed:11,bandwidth,errors:[]};
  p.on('pageerror',e=>row.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error') row.errors.push(m.text().slice(0,200));});
  p.setDefaultTimeout(150000);
  try {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions',bandwidth);
    await p.addInitScript(seed11);
    await p.addInitScript(()=>{
      localStorage.setItem('wizard-sandbox:gfx:v1',JSON.stringify({v:1,preset:'low'}));
    });
    await p.goto(s.url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof physReady!=='undefined' && physReady,null,{polling:100});
    await inputs(p,cdp,device).tap('#field-btn');
    await p.waitForFunction(()=>playing && rule.field && !SurimaSheets.report().loading && Music.playing()==='field',
      null,{polling:200});
    row.setup=await p.evaluate(()=>{
      FieldView.air.hold('clear');
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {preset:gfx.preset,muted:Settings.get('sound.mute'),size:[innerWidth,innerHeight],dpr:devicePixelRatio,
        audio:AC.state,pixels:[canvas.width,canvas.height],gpu:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
    });
    assert.equal(row.setup.preset,'low');
    assert(!row.setup.muted);
    assert.equal(row.setup.audio,'running');
    const gcHeap=async()=>{
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize;
    };
    row.before=await gcHeap();
    await p.evaluate(track);
    await p.waitForFunction(()=>!!w1Route.end,null,{polling:200});
    row.route=await p.evaluate(()=>({...w1Route,playing,field:!!rule.field,err:document.querySelector('#error-box').textContent}));
    row.after=await gcHeap();
    const f=row.route, first=f.visits[0].xyz;
    assert(f.playing && f.field && !f.err && f.frames.at(-1)>=60000);
    assert.equal(f.visits.length,11);
    assert(f.visits.slice(1).every(v=>v.distance>0 && v.xyz[0]===first[0] && v.xyz[2]===first[2]));
    assert(f.visits.every(v=>v.tiles===109 && v.sheets<=24 && !v.faults));
    assert.deepEqual(row.errors,[]);
    row.status='PASS';
  } catch(e) {
    row.status='FAIL'; row.reason=e.message.slice(0,340);
    row.route??=await p.evaluate(()=>window.w1Route).catch(()=>null);
    process.exitCode=1;
  } finally {
    appendFileSync(OUT,JSON.stringify(row)+'\n');
    console.log(new Date().toISOString(),round,key,device,row.status,row.reason||[row.route.frames.length,row.after-row.before]);
    await ctx.close();
  }
}
try {
  for(let i=+FROM;i<+FROM + +N;i++) for(const device of DEVICES.split(',')) {
    const order=i%2?'AB':'BA';
    for(const key of order) await visit(key,device,i,order);
  }
} finally {
  await b.close();
  for(const {s} of Object.values(builds))s.close();
}
