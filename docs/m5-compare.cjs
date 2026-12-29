// Isolated R10 replay. Measure the first rendered frame of a new encounter
// separately from a running game. No WebGL hooks or extra timers on the hot path.
// node docs/m5-compare.cjs 79.html before.html measurement.json
'use strict';
const {open,median,percentile}=require('./m45-perf.cjs');
const B=require('./invasion.bot.js');
const fs=require('node:fs'), http=require('node:http'), os=require('node:os'), assert=require('node:assert/strict');
const images={base:fs.readFileSync(process.argv[2]),before:fs.readFileSync(process.argv[3]),
  after:fs.readFileSync(require('node:path').join(__dirname,'../index.html'))};
const builds=Object.fromEntries(Object.entries(images).map(([k,buf])=>[k,{
  sha256:require('node:crypto').createHash('sha256').update(buf).digest('hex'),bytes:buf.length
}]));
assert.equal(builds.before.sha256,'172538d761ebe2267c4adac5753c3f61815e27f0527d8b896084e9ae2f917593');
const server=http.createServer((req,res)=>{
  const b=images[req.url.slice(1)];
  if(!Buffer.isBuffer(b))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}).end(b);
});
const order=[['base','before','after'],['after','before','base'],['before','after','base'],
  ['base','after','before'],['after','base','before'],['before','base','after']];
const repeats=42;
const report={builds,threads:os.availableParallelism(),cpu:os.cpus()[0].model,os:os.release(),
  warmups:6,repeats,order,preset:'low',seed:11,percentile:'nearest rank',units:'ms',devices:{}};
const save=()=>fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
const summary=samples=>({median:median(samples),p95:percentile(samples,.95),max:Math.max(...samples)});
async function run(device,viewport,touch){
  const browser=await B.launch(process.env.QA_CHROMIUM);
  try{
    report.browser=browser.version();
    const pages={},result=report.devices[device]={viewport,touch};
    for(const id of Object.keys(images)){
      pages[id]=await open(browser,'http://127.0.0.1:'+server.address().port+'/'+id,viewport,touch);
      result.engine??=pages[id].engine;
      assert.deepEqual(pages[id].engine,result.engine);
    }
    for(const mode of ['restart','continuous']){
      const data=result[mode]={raw:{},warmups:{},summary:{}};
      const live=mode==='continuous';
      for(const id of Object.keys(images)){
        data.raw[id]=[];
        data.warmups[id]=[];
      }
      for(let i=-report.warmups;i<repeats;i++){
        const rows=i<0?data.warmups:data.raw;
        for(const id of order[(i+report.warmups)%order.length]){
          const world=pages[id];
          const sample=await world.p.evaluate(([id,resume,keep])=>
            measure(id==='base'?'off':'M5',resume,keep),[id,live&&i> -report.warmups,live]);
          assert.equal(sample.active.cells,id==='base'?0:1);
          assert.equal(sample.active.automatic,0);
          assert.equal(sample.active.circles,1);
          if(!live){
            const memory=await world.memory();
            assert(Object.values(memory.retained).every(n=>n===0));
            sample.heap=memory.heap;
          }
          rows[id].push(sample);
        }
        // Identical seeds and geometry workload before and after optimization.
        assert.deepEqual(rows.before.at(-1).active,rows.after.at(-1).active);
        if((i+1)%6===0){save();console.log(new Date().toISOString(),device,mode,i+1);}
      }
      for(const id of Object.keys(images)){
        const samples=data.raw[id];
        data.summary[id]={frame:summary(samples.map(r=>r.frameMs)),submit:summary(samples.map(r=>r.submitMs)),
          readback:summary(samples.map(r=>r.frameMs-r.submitMs))};
        if(!live)data.summary[id].update=summary(samples.flatMap(r=>r.updateMs));
      }
      const frame=k=>data.summary[k].frame;
      const pairs=data.raw.after.map((r,i)=>r.frameMs-data.raw.before[i].frameMs);
      data.delta={p95VsBefore:frame('after').p95/frame('before').p95-1,p95VsBase:frame('after').p95/frame('base').p95-1,
        medianVsBefore:frame('after').median/frame('before').median-1,pairedMedianMs:median(pairs),
        faster:pairs.filter(t=>t<0).length};
      console.log(device,mode,data.delta);
      data.closed={};
      for(const [id,world] of Object.entries(pages)){
        await world.p.evaluate(()=>clearSpells());
        data.closed[id]=await world.memory();
        assert(Object.values(data.closed[id].retained).every(n=>n===0));
        assert.deepEqual(world.p.logs.filter(s=>s.startsWith('pageerror')),[]);
      }
      save();
    }
  }finally{await browser.close();}
}
(async()=>{
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    await run('pc',{width:640,height:360},false);
    await run('touch',{width:390,height:844},true);
    console.log('PASS R10 M5 matched replay');
  }finally{server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
