// QA_CHROMIUM=... node docs/combined-profile.cjs 79.html candidate.html OUT.json
// Trace GL transfers and the actual draw calls independently of the paired runs.
'use strict';
const {open}=require('./m45-perf.cjs'),B=require('./invasion.bot.js');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[3]),sha256=require('node:crypto').createHash('sha256').update(html).digest('hex');
const server=http.createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(html));
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM);
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {p,engine}=await open(b,'http://127.0.0.1:'+server.address().port);
  const data=await p.evaluate(async()=>{
   const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   const frames=[],W=RuneField,T=TerrainView;
   // Warm up all three programs and weather, then start with a fresh cast.
   measure('off');measure('both');measure('both');
   const originals=[],pending=[];
   let frame;
   const hook=(obj,key,make)=>{
     const fn=obj[key]; originals.push(()=>obj[key]=fn);obj[key]=make(fn);
   };
   const now=()=>Performance.prototype.now.call(performance);
   for(const [obj,key] of [[W,'step'],[T,'step'],[T,'draw'],[FieldView,'spot']]){
     hook(obj,key,fn=>function(...args){
       const start=now(),out=fn.apply(this,args);
       const part=frame.cpu[(obj===W?'rune.':obj===T?'ground.':'field.')+key]??={calls:0,ms:0};
       part.calls++;part.ms+=now()-start;
       return out;
     });
   }
   const foliage=new Map();
   scene.traverse(o=>{
     const g=o.geometry;
     if(g?.isInstancedBufferGeometry&&g.attributes.iA&&g.attributes.aU)
       foliage.set(g.attributes.iA.array.buffer,g.attributes.position.count===35?'grass':'flowers');
   });
   hook(scene,'onBeforeRender',fn=>function(...args){
     const start=now(),out=fn.apply(this,args);
     frame.beforeRenderMs=now()-start;
     return out;
   });
   hook(THREE.InstancedMesh.prototype,'setMatrixAt',fn=>function(...args){
     if(this.name.startsWith('RuneBatch-'))frame.matrixWrites++;
     return fn.apply(this,args);
   });
   for(const key of ['bufferData','bufferSubData'])hook(gl,key,fn=>function(...args){
     const src=args[key==='bufferData'?1:2];
     const bytes=args.length>4?args[4]*src.BYTES_PER_ELEMENT:src.byteLength??src;
     frame.totalBytes+=bytes;
     if(foliage.has(src.buffer))frame.foliageBytes+=bytes;
     for(const mesh of scene.children){
       if(!mesh.name.startsWith('Rune'))continue;
       const attrs={...mesh.geometry.attributes,index:mesh.geometry.index,matrix:mesh.instanceMatrix,rgb:mesh.instanceColor};
       for(const [attr,a] of Object.entries(attrs))if(a&&a.array.buffer===src.buffer){
         frame.uploads.push({name:mesh.name,attr,key,bytes});
       }
     }
     return fn.apply(this,args);
   });
   // Non-overlapping timer intervals, separated at the two overlay draws.
   // This diagnostic can change batching and is never used as a frame benchmark.
   let section,query;
   function cut(next){
     if(!ext||next===section)return;
     if(query){
       gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({query,section});query=null;
     }
     section=next;
     if(next){query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)}
   }
   hook(renderer,'renderBufferDirect',fn=>function(...args){
     const obj=args[4],rune=obj.name.startsWith('Rune');
     const g=args[2], patch=foliage.get(g.attributes.iA?.array.buffer);
     cut(rune?obj.name:patch||'other');
     if(patch)frame[patch]=g.instanceCount;
     if(rune)frame.draws.push([obj.name,obj.count]);
     return fn.apply(this,args);
   });
   hook(gl,'readPixels',fn=>function(...args){cut(null);return fn.apply(this,args)});
   try{
    for(let i=0;i<16;i++){
      frame={i,mode:i<2?'off':'both',cpu:{},uploads:[],draws:[],totalBytes:0,foliageBytes:0,matrixWrites:0,gpuMs:{}};
      const r=measure(frame.mode,i>2,true);
      const events=W.log||[],auto=events.find(e=>e.type==='auto');
      Object.assign(frame,{active:r.active,autoTick:auto?.tick,tick:W.tick,elapsed:r.frameMs,submit:r.submitMs});
      if(pending.length){
        for(let attempts=0;attempts<100&&!gl.getQueryParameter(pending.at(-1).query,gl.QUERY_RESULT_AVAILABLE);attempts++)
          await new Promise(resolve=>setTimeout(resolve,5));
        const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
        for(const {query,section} of pending){
          if(!disjoint&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))
            frame.gpuMs[section]=(frame.gpuMs[section]||0)+gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
          else frame.invalidTimer=true;
          gl.deleteQuery(query);
        }
        pending.length=0;
      }
      frame.error=gl.getError();frames.push(frame);
    }
    return {frames,shadows:renderer.shadowMap.enabled,timers:!!ext,log:W.log};
   }finally{originals.forEach(f=>f())}
  });
  // Find the actual reserved tick, including the invocation that fires B.
  // Time only RuneField.step in this pass, without GL query or upload hooks.
  data.cast=await p.evaluate(()=>{
    const W=RuneField,step=W.step,now=()=>Performance.prototype.now.call(performance);
    const samples=[];
    let rows;
    W.step=function(...args){
      const pending=W.pending,clock=W.tick,start=now();
      const result=step.apply(this,args),ms=now()-start;
      if(pending?.aim && W.tick>clock)
        rows.push({tick:clock,due:pending.due,ms,auto:W.log.some(e=>e.type==='auto')});
      return result;
    };
    try{
      for(let i=-3;i<18;i++){
        rows=[];const r=measure('both',false,true);
        const fire=W.log.find(e=>e.type==='auto'),start=W.log.find(e=>e.type==='start');
        if(i>=0)samples.push({i,rows,delay:fire.tick-start.tick,mana,hp:run.foes[0].hp,cells:r.active.cells});
      }
    }finally{W.step=step;clearSpells()}
    return samples;
  });
  for(const s of data.cast){
    assert.equal(s.delay,12);
    assert.equal(s.rows.filter(r=>r.auto).length,1);
    assert.equal(s.rows.at(-1).tick,s.rows.at(-1).due);
  }
  fs.writeFileSync(process.argv[4],JSON.stringify({sha256,engine,...data},null,2)+'\n');
  for(const f of data.frames){
    assert.equal(f.error,0);
    if(f.mode==='both'){assert.equal(f.active.automatic,1);assert.equal(f.active.circles,2);assert.equal(f.active.cells,1);}
    console.log(f.i,f.mode,f.matrixWrites,f.uploads.reduce((n,v)=>n+v.bytes,0),f.gpuMs);
  }
  assert.deepEqual(p.logs.filter(s=>s.startsWith('pageerror')),[]);
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
