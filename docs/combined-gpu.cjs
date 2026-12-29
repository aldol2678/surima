// QA_CHROMIUM=... node docs/combined-gpu.cjs 79.html before-85a849d.html output.json
// Real R10 both-mode replay and isolated WebGL render/readback. This is not a timing run.
'use strict';
const {open}=require('./m45-perf.cjs'), B=require('./invasion.bot.js');
const fs=require('node:fs'), http=require('node:http'), assert=require('node:assert/strict');
const hash=data=>require('node:crypto').createHash('sha256').update(data).digest('hex');
const builds={before:fs.readFileSync(process.argv[3]),after:fs.readFileSync(__dirname+'/../index.html')};
assert.equal(hash(builds.before),'d01116e2ebea9740aff0c1aeca054606957cc65b2f2a418a57feff81f205d81e');
const server=http.createServer((q,r)=>r.writeHead(200,{'content-type':'text/html;charset=utf-8',
  'cache-control':'no-store'}).end(builds[q.url.slice(1)]));

async function sample(browser,id) {
  const {p,engine}=await open(browser,'http://127.0.0.1:'+server.address().port+'/'+id);
  try {
    const result=await p.evaluate(()=>{
      const gl=renderer.getContext(), W=RuneField,T=TerrainView;
      const check=(ok,msg)=>{if(!ok)throw Error(msg)};
      const encode=bytes=>{
        let raw='';
        for(let j=0;j<bytes.length;j+=8192)raw+=String.fromCharCode(...bytes.subarray(j,j+8192));
        return btoa(raw);
      };
      // Discover each real GL buffer from the typed array Three uploaded. This
      // also sees a stale hidden tail even when other effects cover those pixels.
      const uploaded=new WeakMap(), bind=gl.bindBuffer, data=gl.bufferData, sub=gl.bufferSubData;
      let bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      gl.bindBuffer=function(target,b) {
        if(target===gl.ARRAY_BUFFER)bound=b;
        return bind.call(gl,target,b);
      };
      function record(target,a,length) {
        if(target!==gl.ARRAY_BUFFER||!ArrayBuffer.isView(a))return;
        const r=uploaded.get(a.buffer)||{bytes:0,calls:0};
        r.buffer=bound;r.calls++;r.bytes+=length?length*a.BYTES_PER_ELEMENT:a.byteLength;
        uploaded.set(a.buffer,r);
      }
      gl.bufferData=function(...a){record(a[0],a[1],a[4]);return data.apply(gl,a)};
      gl.bufferSubData=function(...a){record(a[0],a[2],a[4]);return sub.apply(gl,a)};
      function readAttribute(attr,count,key) {
        check(count>0&&count<=attr.count,key+' invalid active range');
        const r=uploaded.get(attr.array.buffer);
        check(r&&gl.isBuffer(r.buffer),key+' missing GPU buffer');
        const n=count*attr.itemSize*attr.array.BYTES_PER_ELEMENT;
        const cpu=new Uint8Array(attr.array.buffer,attr.array.byteOffset,n), gpu=new Uint8Array(n);
        gl.bindBuffer(gl.COPY_READ_BUFFER,r.buffer);
        gl.getBufferSubData(gl.COPY_READ_BUFFER,0,gpu);
        gl.bindBuffer(gl.COPY_READ_BUFFER,null);
        const bad=cpu.findIndex((v,i)=>gpu[i]!==v);
        check(bad<0,key+' stale GPU byte '+bad);
        const bytes=r.bytes,calls=r.calls;
        r.bytes=r.calls=0;
        return {base64:encode(gpu),bytes,calls};
      }
      const side=320, layer=new THREE.Scene(), camera=new THREE.OrthographicCamera(-13,13,13,-13,.1,100);
      camera.position.set(2,30,100);camera.up.set(0,0,-1);camera.lookAt(2,0,100);
      const target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:true});
      const prev=renderer.getRenderTarget(), saved=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
      const frames=[];
      function capture(label) {
        const active=scene.children.filter(m=>m.visible&&(m.name==='RuneTerrain'||m.name.startsWith('RuneBatch-')));
        check(active.some(m=>m.name==='RuneTerrain'),label+' missing terrain');
        check(active.some(m=>m.name==='RuneBatch-ring'),label+' missing rings');
        for(const m of active)layer.add(m);
        renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(layer,camera);
        const pixels=new Uint8Array(side*side*4);
        renderer.readRenderTargetPixels(target,0,0,side,side,pixels);
        const batches={};
        for(const m of active) {
          const attrs={matrix:m.instanceMatrix,color:m.instanceColor,alpha:m.geometry.attributes.runeAlpha};
          const fields={};
          for(const [key,attr] of Object.entries(attrs))
            fields[key]=readAttribute(attr,m.count,label+' '+m.name+' '+key);
          batches[m.name]={count:m.count,fields};
          scene.add(m);
        }
        check(gl.getError()===gl.NO_ERROR,label+' WebGL error');
        frames.push({label,tick:W.tick,warning:T.warning,calls:renderer.info.render.calls,
          triangles:renderer.info.render.triangles,batches,rgba:encode(pixels)});
      }
      const advance=n=>{for(let i=0;i<n;i++)W.step(1/60)};
      try {
        // Replay the same actual release, delayed auto cast and field render as R10.
        const {active}=measure('both',false,true);
        check(active.cells===1&&active.automatic===1&&active.circles===2,JSON.stringify(active));
        capture('R10-both');
        for(const n of [2,7,17,15,11]){advance(n);capture('R10-tick-'+W.tick)}
        // Keep the player within both the original field and the camera. From
        // here use the real rune engine with controlled positions and no foes.
        run.foes=[];
        player.pos.set(-2,FieldView.low(-2,100)+1.7,100);
        function reset() {
          W.reset();
          check(T.ground.apply(1,{x:6,z:100}).land==='젖음','water fixture');
        }
        reset();
        // Four shapes create the ring, beam, fan and mine orb in a single frame.
        for(const [h,x,z] of [[0,-5,95],[1,-4,101],[2,5,105],[3,6,100]]) {
          const ref={plan:loadout[0],body:1,c:1,struct:0,seen:new Map()};
          check(W.engine.fire({x:x-3,z},{x,z},[7,0,h],h,1,1,ref),'rune fixture '+h);
        }
        advance(1);capture('four-batches');
        for(const key of ['ring','line','fan','orb'])
          check(frames.at(-1).batches['RuneBatch-'+key],key+' not rendered');
        for(const n of [4,13,8,10]){advance(n);capture('effects-tick-'+W.tick)}
        reset();
        // Simulate multiple ticks between actual submissions. Change hidden
        // instances, shrink before rendering, then restore the SAME tail values.
        const marks=W.engine.marks;
        for(let i=0;i<12;i++)W.engine.mark({x:-5+(i%4)*4,z:94+Math.floor(i/4)*5},i%6);
        advance(1);capture('marks-full');
        for(let i=1;i<marks.length;i++){
          marks[i].x+=.5; marks[i].z+=.25; marks[i].e=(i+2)%6;
        }
        advance(2);
        const tail=marks.splice(1);
        marks[0].x+=.75;marks[0].e=4;marks[0].t=.45;
        advance(2);capture('marks-shrunk');
        marks.push(...tail);
        advance(1);capture('marks-regrown');
        advance(1);capture('marks-fade');
        check(frames.at(-3).batches['RuneBatch-ring'].count===1,'expected one visible mark');
        check(frames.at(-2).batches['RuneBatch-ring'].count===12,'missing regrown tail');
        clearSpells();
        const rest=retained();
        check(Object.values(rest).every(v=>v===0),'residual '+JSON.stringify(rest));
        return {active,side,frames,rest};
      } finally {
        gl.bindBuffer=bind;gl.bufferData=data;gl.bufferSubData=sub;
        renderer.setRenderTarget(prev);renderer.setClearColor(saved,alpha);target.dispose();
      }
    });
    assert.deepEqual(p.logs.filter(m=>/pageerror|shader error/i.test(m)),[]);
    for(const frame of result.frames) {
      for(const batch of Object.values(frame.batches))for(const attr of Object.values(batch.fields)){
        const raw=Buffer.from(attr.base64,'base64');
        attr.activeBytes=raw.length;attr.sha256=hash(raw);delete attr.base64;
      }
    }
    return {sha256:hash(builds[id]),engine,...result};
  } finally {await p.context().close()}
}
(async()=>{
  const browser=await B.launch(process.env.QA_CHROMIUM);
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const before=await sample(browser,'before'),after=await sample(browser,'after');
    assert.deepEqual(before.engine,after.engine);
    assert.equal(before.frames.length,after.frames.length);
    const comparison=[];
    for(let i=0;i<before.frames.length;i++){
      const a=before.frames[i],b=after.frames[i], label=a.label;
      const pixels=[a,b].map(f=>{
        const p=Buffer.from(f.rgba,'base64');delete f.rgba;f.sha256=hash(p);return p;
      });
      const [u,v]=pixels;
      assert.equal(u.length,v.length);
      let changed=0,ink=0;
      for(let j=0;j<u.length;j+=4) {
        if(u[j+3]||v[j+3])ink++;
        if(u.readUInt32LE(j)!==v.readUInt32LE(j))changed++;
      }
      // Transfers may differ. Compare active bytes and the actual rendered image.
      const comparable=f=>{
        const c=structuredClone(f);
        for(const q of Object.values(c.batches))for(const field of Object.values(q.fields)){
          delete field.bytes;delete field.calls;
        }
        return c;
      };
      const bytes=f=>Object.values(f.batches).flatMap(q=>Object.values(q.fields)).reduce((n,a)=>n+a.bytes,0);
      comparison.push({label,ink,changed,match:require('node:util').isDeepStrictEqual(comparable(a),comparable(b)),
        beforeBytes:bytes(a),afterBytes:bytes(b)});
      console.log(label,changed,'of',ink,'pixels differ, active batch transfers',bytes(a),'->',bytes(b));
    }
    fs.writeFileSync(process.argv[4],JSON.stringify({browser:browser.version(),seed:11,before,after,comparison},null,2)+'\n');
    for(const row of comparison)assert.ok(row.match&&row.ink>0&&row.changed===0,row.label+' mismatch');
    console.log('PASS combined WebGL pixels, matrix, color, alpha, invisible tail restore and reset');
  }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
