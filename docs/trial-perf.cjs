// Repeatable CPU / JS heap samples in one fresh browser per comparison, without GPU compositing.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const baseline=fs.readFileSync(process.argv[2]), candidate=fs.readFileSync('index.html');
const server=http.createServer((req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(req.url.startsWith('/base')?baseline:candidate);
});
async function bench(b,mode) {
  const p=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:780}});
  const cdp=await p.context().newCDPSession(p);
  const sample=async ()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters');
    return {heap:heap.usedSize,backing:heap.backingStorageSize,nodes:dom.nodes,listeners:dom.jsEventListeners};
  };
  await p.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined});
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+mode+'?runes=1');
  await p.tap('#field-btn');await p.waitForSelector('#rl-trials,#rl-sim');
  const fresh=await sample();
  await p.evaluate(mode=>{
    const q=id=>document.getElementById(id),tap=id=>q(id).click();
    const sel=(id,v)=>{q(id).value=v;q(id).dispatchEvent(new Event('change',{bubbles:true}));};
    document.querySelector('[data-option="4"]').click();
    sel('rl-foes',2);
    if(mode==='stress'){
      tap('rl-trials');document.querySelector('[data-trial=free]').click();
      sel('tr-count',32);sel('tr-casts',2);tap('tr-slotB');sel('tr-axis0',1);
      sel('tr-speed',0);
    }
    // Keep the field paused, measure only the lab runner, draw calls and result UI.
    const real=performance.now.bind(performance);
    let id=-1, queue=new Map(), virtual=real();
    const raf=requestAnimationFrame,cancel=cancelAnimationFrame;
    window.measure=()=>{
      // Scope instrumentation to this synchronous call. The game's own animate
      // loop must stay on the browser clock between consecutive measurements.
      performance.now=()=>virtual;
      window.requestAnimationFrame=fn=>{queue.set(--id,fn);return id};
      window.cancelAnimationFrame=id=>queue.delete(id);
      const samples=[];
      const start=real();
      tap(mode==='stress'?(q('tr-retry')?'tr-retry':'tr-start'):'rl-sim');
      while(queue.size && samples.length<470){
        virtual+=1000/60;const frame=real(),batch=[...queue.values()];queue.clear();
        batch.forEach(fn=>fn(virtual));samples.push(real()-frame);
      }
      delete performance.now;
      window.requestAnimationFrame=raf;window.cancelAnimationFrame=cancel;
      if(queue.size)throw Error('RAF retained '+[...queue.values()].map(f=>f.name));
      const ms=real()-start;
      const score=q(mode==='stress'?'tr-result':'rl-score').innerText;
      return {ms,samples,score};
    };
    measure();
  },mode);
  const warm=await sample(),rows=[];
  for(let i=0;i<10;i++)rows.push(await p.evaluate(()=>measure()));
  const after=await sample();
  const distribution=rows.flatMap(r=>r.samples).sort((a,b)=>a-b);
  const scores=rows.map(r=>r.score);
  assert.equal(new Set(scores).size,1);
  const result={mode,fresh,warm,after,heapDelta:after.heap-warm.heap,frames:distribution.length,
    meanFrameMs:distribution.reduce((a,b)=>a+b)/distribution.length,p95FrameMs:distribution[Math.floor(.95*distribution.length)],
    medianRunMs:rows.map(r=>r.ms).sort((a,b)=>a-b)[5],score:scores[0]};
  console.log(JSON.stringify(result));await p.context().close();return result;
}
server.listen(0,'127.0.0.1',async()=>{
  const b=await chromium.launch({executablePath:process.env.QA_CHROMIUM,args:['--no-sandbox','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const rows=[];
    for(const mode of ['base','candidate','stress'])rows.push(await bench(b,mode));
    assert.equal(rows[0].score,rows[1].score);
    fs.writeFileSync(process.argv[3],JSON.stringify({browser:b.version(),baseline:baseline.length,candidate:candidate.length,rows},null,2));
  }finally{await b.close();server.close()}
});
