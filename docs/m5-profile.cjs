// Probe costs separately from the uninstrumented timing runs. Same input as R10.
// QA_CHROMIUM=... node docs/m5-profile.cjs ../baseline/index.html BUILD.html OUT.json
'use strict';
const {open}=require('./m45-perf.cjs'), B=require('./invasion.bot.js');
const fs=require('node:fs'), http=require('node:http'), assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[3]);
const server=http.createServer((q,r)=>r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html));
(async()=>{
  const browser=await B.launch(process.env.QA_CHROMIUM);
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const {p,engine}=await open(browser,'http://127.0.0.1:'+server.address().port);
    const result=await p.evaluate(()=>{
      const gl=renderer.getContext(), now=()=>Performance.prototype.now.call(performance);
      const T=TerrainView, G=T.ground;
      let trace, frame;
      const watch=(obj,key)=>{
        const fn=obj[key];
        obj[key]=function(...args){
          const t=now(),value=fn.apply(this,args);
          if(trace){
            const time=now()-t;
            const row=trace[key]??={calls:0,ms:0,peak:0};
            row.ms+=time;row.calls++;row.peak=Math.max(time,row.peak);
            if(key==='bufferData'||key==='bufferSubData'){
              const data=args[key==='bufferData'?1:2];
              (row.bytes??=[]).push(args.length>4?args[4]*data.BYTES_PER_ELEMENT:data?.byteLength??data);
            }
          }
          return value;
        };
      };
      for(const key of ['bufferData','bufferSubData','createProgram','linkProgram','getProgramParameter','getActiveUniform','getActiveAttrib','deleteProgram','drawArrays','drawElements','readPixels'])watch(gl,key);
      watch(T,'draw');watch(T,'step');watch(FieldView,'terrainBase');
      const frames=[];
      for(let i=0;i<12;i++){
        trace={};
        const mode=i<2?'off':'M5',continuing=i>2&&i%3!==2;
        frame=measure(mode,continuing,true);
        const mesh=scene.getObjectByName('RuneTerrain');
        const attr=mesh?.instanceMatrix||mesh?.geometry.attributes.position;
        const buffers=mesh?[...Object.values(mesh.geometry.attributes),mesh.geometry.index,mesh.instanceMatrix,mesh.instanceColor].filter(Boolean):[];
        frames.push({i,mode,continuing,active:frame.active,submit:frame.submitMs,total:frame.frameMs,
          geometry:attr&&{bytes:buffers.reduce((n,b)=>n+b.array.byteLength,0),vertices:mesh.geometry.drawRange.count*(mesh.count||1),version:attr.version},
          trace});
        trace=null;
      }
      const series=[];
      for(const size of [1,48]){
        T.clear();
        for(let x=-10;x<12&&G.cells.size<size;x+=2)for(let z=92;z<=110&&G.cells.size<size;z+=2)
          G.apply(3,{x,z});
        if(G.cells.size!==size)throw Error('Invalid fixture '+G.cells.size);
        const target={x:6,z:100,dx:1,dz:0},single=(n)=>{
          for(let i=0;i<n;i++){
            T.step(i%240);T.draw(1,target);
          }
        };
        single(200);
        const mesh=scene.getObjectByName('RuneTerrain'), attr=mesh.instanceMatrix||mesh.geometry.attributes.position;
        const before=attr.version,ms=[];
        for(let i=0;i<20;i++){
          const t=now();single(100);ms.push(now()-t);
        }
        series.push({size,steps:2000,segments:mesh.count||mesh.geometry.drawRange.count/6,
          updates:attr.version-before,ms});
      }
      clearSpells();
      return {frames,series,rest:retained()};
    });
    assert(Object.values(result.rest).every(n=>n===0));assert(!p.logs.some(x=>x.startsWith('pageerror')));
    const sha256=require('node:crypto').createHash('sha256').update(html).digest('hex');
    fs.writeFileSync(process.argv[4],JSON.stringify({sha256,engine,...result},null,2)+'\n');
    console.log(result.series);
  }finally{server.close();await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
