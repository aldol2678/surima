// Offscreen WebGL check using each build's real renderer, material and terrain mesh.
// Provide the R10 base, the pre-optimization HTML and the output path, in that order.
'use strict';
const {open}=require('./m45-perf.cjs'),B=require('./invasion.bot.js');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const hash=data=>require('node:crypto').createHash('sha256').update(data).digest('hex');
const builds={before:fs.readFileSync(process.argv[3]),after:fs.readFileSync(__dirname+'/../index.html')};
assert.equal(hash(builds.before),'172538d761ebe2267c4adac5753c3f61815e27f0527d8b896084e9ae2f917593');
const server=http.createServer((q,r)=>r.writeHead(200,{'content-type':'text/html;charset=utf-8'})
  .end(builds[q.url.slice(1)]));
async function sample(browser,id){
  const {p,engine}=await open(browser,'http://127.0.0.1:'+server.address().port+'/'+id);
  try{
    const result=await p.evaluate(()=>{
      // Isolate terrain to avoid counting varying sky, foliage, foes and particles.
      const side=256,layer=new THREE.Scene(),camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,100);
      camera.position.set(0,30,100);camera.up.set(0,0,-1);camera.lookAt(0,0,100);
      const target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:false});
      const T=TerrainView,G=T.ground,frames=[],cycles=[];
      const resources=()=>({...renderer.info.memory,programs:renderer.info.programs.length});
      const prev=renderer.getRenderTarget(), saved=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
      const gl=renderer.getContext();
      // Culling and warnings are relative to the player, even for an offscreen camera.
      player.pos.set(0,FieldView.low(0,100)+1.7,100);
      const point={x:0,z:108,dx:1,dz:0};
      const position=i=>({x:i%8*2-6,z:Math.floor(i/8)*2+94});
      function render(n,capture){
        // Seed visual state only. Gameplay and timers are covered in field and rules tests.
        for(let i=G.cells.size;i<n;i++){
          const p=position(i);
          G.cells.set(p.x+','+p.z,{...p,kind:['wet','fire','earth','ice'][i%4],until:i%8===3?40:250});
        }
        if(n===48)T.conduct([position(18),position(19),position(27)]);
        T.draw(3,point);
        const mesh=scene.getObjectByName('RuneTerrain');
        if(!mesh?.visible)throw Error('Missing terrain mesh');
        layer.add(mesh);
        renderer.setRenderTarget(target);renderer.clear();renderer.render(layer,camera);
        scene.add(mesh);
        if(capture){
          const pixels=new Uint8Array(side*side*4);
          renderer.readRenderTargetPixels(target,0,0,side,side,pixels);
          let raw='';
          for(let j=0;j<pixels.length;j+=8192)raw+=String.fromCharCode(...pixels.subarray(j,j+8192));
          frames.push({n,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
            warning:T.warning,rgba:btoa(raw)});
        }
      }
      try{
        renderer.setClearColor(0,0);T.clear();
        const initial=resources();
        for(let pass=0;pass<=24;pass++){
          for(const n of [1,4,16,48,48])render(n,!pass);
          T.clear();
          if(scene.getObjectByName('RuneTerrain'))throw Error('Mesh still in scene');
          cycles.push(resources());
          if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
        }
        return {side,frames,initial,cycles};
      }finally{
        renderer.setRenderTarget(prev);renderer.setClearColor(saved,alpha);target.dispose();T.clear();
      }
    });
    assert.deepEqual(p.logs.filter(m=>/pageerror|shader error/i.test(m)),[]);
    for(const row of result.cycles)assert.deepEqual(row,result.cycles[0]);
    assert.equal(result.initial.geometries,result.cycles[0].geometries);
    return {sha256:hash(builds[id]),engine,...result};
  }finally{await p.context().close();}
}
(async()=>{
  const browser=await B.launch(process.env.QA_CHROMIUM);
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const before=await sample(browser,'before'),after=await sample(browser,'after');
    assert.deepEqual(before.engine,after.engine);
    const comparison=[];
    for(let i=0;i<before.frames.length;i++){
      const rows=[before.frames[i],after.frames[i]];
      const [a,b]=rows.map(row=>{
        const pixels=Buffer.from(row.rgba,'base64');delete row.rgba;
        return pixels;
      });
      assert.deepEqual(rows[0],rows[1]);assert.equal(rows[0].calls,1);
      // Even a plain tile has at least eight strokes with two triangles each.
      assert(rows[0].triangles>=16*rows[0].n);
      if(rows[0].n>=4)assert.equal(rows[0].warning,'얼음길 · 1초');
      assert.equal(a.length,b.length);
      let changed=0,ink=0,max=0;
      for(let j=0;j<a.length;j+=4){
        if(a[j+3]||b[j+3])ink++;
        const d=Math.max(...[0,1,2,3].map(k=>Math.abs(a[j+k]-b[j+k])));
        if(d)changed++;
        max=Math.max(max,d);
      }
      const item={cells:rows[0].n,ink,changed,max,before:hash(a),after:hash(b)};
      comparison.push(item);console.log(item.cells,'cells',changed,'of',ink,'changed, max',max);
      assert(ink>0&&changed/ink<.002);
    }
    fs.writeFileSync(process.argv[4],JSON.stringify({before,after,comparison},null,2)+'\n');
    console.log('PASS WebGL terrain colors, coverage, draw calls, triangles and resource disposal');
  }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
