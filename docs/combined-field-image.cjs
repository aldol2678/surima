// QA_CHROMIUM=... node docs/combined-field-image.cjs 79.html before-85a849d.html OUTPUT.json [--more]
// Full WebGL field on the same seeded 60 Hz clock as R10. Includes both spell
// overlays. DOM controls and browser compositing are outside the framebuffer.
'use strict';
const {open}=require('./m45-perf.cjs'), B=require('./invasion.bot.js');
const fs=require('node:fs'), http=require('node:http'), assert=require('node:assert/strict');
const {isDeepStrictEqual}=require('node:util'), {deflateSync}=require('node:zlib');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const builds={before:fs.readFileSync(process.argv[3]),after:fs.readFileSync(__dirname+'/../index.html')};
assert.equal(hash(builds.before),'d01116e2ebea9740aff0c1aeca054606957cc65b2f2a418a57feff81f205d81e');
const more=process.argv[5]==='--more';
const devices={pc:{width:640,height:360},touch:{width:390,height:844}};
const server=http.createServer((req,res)=>{
  const body=builds[req.url.slice(1)];
  if(!Buffer.isBuffer(body))return res.writeHead(404).end();
  res.writeHead(200,{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}).end(body);
});

async function sample(browser,device,build) {
  const {p,engine}=await open(browser,'http://127.0.0.1:'+server.address().port+'/'+build,devices[device],device==='touch');
  try {
    const frames=await p.evaluate(async more=>{
      const gl=renderer.getContext(), V=FieldView, W=RuneField;
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
      const frames=[];
      // Observe actual draw submissions. Keep the original materials, sky,
      // camera, shadows, field geometry and back buffer in place.
      const render=renderer.renderBufferDirect;
      let draws;
      renderer.renderBufferDirect=function(...args){
        const geometry=args[2], mesh=args[4], attrs=geometry.attributes;
        if(attrs.aU && attrs.iA && geometry.isInstancedBufferGeometry){
          const kind=attrs.position.count===35?'blades':attrs.position.count===15?'flowers':null;
          if(kind)draws[kind]=geometry.instanceCount;
        }
        if(mesh.name==='RuneTerrain'||mesh.name.startsWith('RuneBatch-'))draws[mesh.name]=mesh.count;
        return render.apply(this,args);
      };
      // Each sample includes exactly one draw tick after the stated setup.
      // Read synchronously before yielding, while the default framebuffer is valid.
      function capture(label,continuing) {
        draws={};
        const {active}=measure('both',continuing,true);
        const rgba=new Uint8Array(width*height*4);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        const state={label,ms:performance.now(),tick:W.tick,sky:V.air.now,gust:V.air.gust(),
          eye:camera.position.toArray(),orientation:camera.quaternion.toArray(),
          fov:camera.fov,aspect:camera.aspect,wind:[V.air.wind.x,V.air.wind.z],
          mana,hp:run.foes[0]?.hp,cells:active.cells,automatic:active.automatic,circles:active.circles};
        frames.push({state,draws,calls:active.drawCalls,triangles:active.triangles,
          defaultBuffer:gl.getParameter(gl.FRAMEBUFFER_BINDING)===null,error:gl.getError(),rgba});
      }
      function pan(label,sky,x,z,yaw,pitch){
        V.air.hold(sky);
        player.pos.set(x,V.low(x,z)+1.7,z);player.vel.set(0,0,0);
        player.yaw=yaw;player.pitch=pitch;__T.look();
        __T.frames(3);
        capture(label,true);
      }
      try {
        capture('clear-normal',false); // release water, wait for the lightning follow-up
        pan('clear-side','clear',-1.3,100.9,-.48,-.30);
        pan('gale-low','gale',.4,102.1,1.23,-.74);
        pan('gale-turn','gale',2.1,100.6,-2.43,.09);
        pan('rain-diagonal','rain',1.1,98.4,-1.91,-.38);
        if(more){
          // Three foliage densities and off-centre projection, with the same
          // resolution. Do not change the setup in the timed R10 replay.
          gfx.particles=.75;
          camera.setViewOffset(innerWidth,innerHeight,innerWidth*.18,0,innerWidth,innerHeight);
          pan('clear-offset','clear',2,101,-1.48,-.11);
          camera.clearViewOffset();gfx.particles=1;
          pan('gale-dense','gale',.2,101.2,2.86,-.31);
          gfx.particles=.25;
          pan('clear-reduced','clear',2.4,99,-1.9,-.65);
        }
      } finally {
        renderer.renderBufferDirect=render;
      }
      // No asynchronous hashing or transfer while advancing game state.
      for(const f of frames){
        const bytes=f.rgba;
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        f.sha256=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
        let raw='';
        for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
        f.rgba=btoa(raw);
      }
      return frames;
    },more);
    return {engine,frames,errors:p.logs.filter(m=>/pageerror|shader error|webgl: invalid/i.test(m))};
  } finally {await p.context().close()}
}

function compare(before,after,width,height) {
  const [a,b]=[before,after].map(f=>Buffer.from(f.rgba,'base64'));
  delete before.rgba;delete after.rgba;
  const rawValid=a.length===width*height*4&&b.length===a.length&&hash(a)===before.sha256&&hash(b)===after.sha256;
  const changedByChannel=[0,0,0,0],examples=[];
  let changed=0,maxDelta=0,totalDelta=0,left=width,top=height,right=-1,bottom=-1,varied=false;
  for(let j=0;j+3<Math.min(a.length,b.length);j+=4){
    if(a.readUInt32LE(j)!==a.readUInt32LE(0))varied=true;
    if(a.readUInt32LE(j)===b.readUInt32LE(j))continue;
    const x=(j/4)%width,y=height-1-Math.floor(j/4/width);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    if(changed<8)examples.push({x,y,before:[...a.subarray(j,j+4)],after:[...b.subarray(j,j+4)]});
    changed++;
    for(let c=0;c<4;c++){
      const d=Math.abs(a[j+c]-b[j+c]);
      if(d)changedByChannel[c]++;
      maxDelta=Math.max(maxDelta,d);totalDelta+=d;
    }
  }
  const stateMatch=isDeepStrictEqual(before.state,after.state);
  const sceneValid=[before,after].every(({state:s,draws:d,defaultBuffer,error})=>
    defaultBuffer&&!error&&d.blades>0&&d.flowers>0&&d.RuneTerrain>0&&d['RuneBatch-ring']>0&&
    s.automatic===1&&s.circles===2&&s.cells===1&&s.sky===s.label.split('-')[0]&&
    (s.sky!=='gale'||s.gust>0));
  const match=rawValid&&varied&&stateMatch&&sceneValid&&changed===0&&before.sha256===after.sha256;
  // Preserve both full images in the output for any mismatch, including one channel in one pixel.
  if(!match){
    before.rgbaZlibBase64=deflateSync(a).toString('base64');
    after.rgbaZlibBase64=deflateSync(b).toString('base64');
  }
  return {label:before.state.label,match,rawValid,varied,stateMatch,sceneValid,pixels:width*height,
    changed,changedByChannel,maxDelta,totalDelta,bounds:changed?{left,top,right,bottom}:null,examples};
}

(async()=>{
  const browser=await B.launch(process.env.QA_CHROMIUM);
  const report={browser:browser.version(),seed:11,preset:'low',hz:60,
    capture:'WebGL default framebuffer, bottom-up RGBA8. Difference coordinates are top-left. Mismatches include zlib-compressed base64 buffers.',
    before:hash(builds.before),after:hash(builds.after),devices:{}};
  const write=()=>fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    for(const [device,viewport] of Object.entries(devices)){
      const before=await sample(browser,device,'before'),after=await sample(browser,device,'after');
      const {width,height}=before.engine;
      const comparison=before.frames.map((frame,i)=>compare(frame,after.frames[i],width,height));
      const match=isDeepStrictEqual(before.engine,after.engine)&&!before.errors.length&&!after.errors.length&&
        before.frames.length===after.frames.length&&comparison.length===(more?8:5)&&comparison.every(c=>c.match);
      report.devices[device]={viewport,before,after,comparison,match};write();
      for(const r of comparison)console.log(device,r.label,r.changed,'of',r.pixels,'pixels differ',
        'state',r.stateMatch,'scene',r.sceneValid,'match',r.match);
    }
    report.pass=Object.values(report.devices).every(d=>d.match);write();
    assert.ok(report.pass,'Rendered field mismatch. See '+process.argv[4]);
    console.log('PASS full-field WebGL RGBA comparison');
  }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
