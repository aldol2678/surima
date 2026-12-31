// Offline verification of the combined-mode captures. Run with Node 22.18+.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const bytes=name=>fs.readFileSync(path.resolve(__dirname,name));
const hash=name=>require('node:crypto').createHash('sha256').update(bytes(name)).digest('hex');
const read=name=>bytes('evidence/'+name).toString();
const load=name=>JSON.parse(read(name+'.json'));
const prior=name=>'../m5-qa/evidence/'+name;
for(const row of bytes('SHA256SUMS').toString().trim().split('\n')){
 const [expected,name]=row.split('  ');assert.equal(hash(name),expected,name);
}
const run=load('paired'),acceptance=load('acceptance'),gpu=load('gpu');
const old=JSON.parse(bytes(prior('acceptance-perf.json')));
const rev='07d11b5b104e19cb538d11394137a8e1372bbdf7',build=run.builds.after.sha256;
assert.equal(run.builds.base.sha256,old.baseline.sha256);
assert.equal(run.builds.before.sha256,old.candidate.sha256);
assert.equal(build,hash('../../index.html'));
assert.equal(build,acceptance.candidate.sha256);
assert.equal(require('./manifest.json')['/index.html'].size,run.builds.after.bytes);
assert.equal(run.mode,'both');assert.equal(run.warmups,6);assert.equal(run.repeats,60);
assert.equal(new Set(run.order.map(r=>r.join(' '))).size,6);
const stats=list=>{
 const a=list.toSorted((x,y)=>x-y),n=a.length;
 return {median:(a[(n-1)>>1]+a[n>>1])/2,p95:a[Math.ceil(.95*n)-1],max:a.at(-1)};
};
const empty=state=>assert(Object.values(state).every(n=>n===0));
const ninth=key=>{
 const rows=old.raw[key];
 assert.equal(rows.length,10);
 assert.equal(rows[8].frameMs,stats(rows.map(s=>s.frameMs)).p95);
 return rows[8];
};
const previous=ninth('both'),base=ninth('#79');
const wait=s=>s.frameMs-s.submitMs;
assert.equal((100*(previous.frameMs/base.frameMs-1)).toFixed(1),'11.6');
assert.equal((wait(previous)-wait(base)).toFixed(1),'95.2');
for(const key of ['pc','touch'])for(const scene of ['restart','continuous']){
 const part=run.devices[key][scene],{raw,summary,closed,warmups}=part;
 assert.equal(run.devices[key].touch,key==='touch');
 assert.equal(closed.after.jsEventListeners,closed.before.jsEventListeners);
 for(const id of ['base','before','after']){
   const r=raw[id];assert.equal(r.length,60);assert.equal(warmups[id].length,6);
   empty(closed[id].retained);
   for(const s of [...r,...warmups[id]]){
     assert.equal(s.active.automatic,id==='base'?0:1);
     assert.equal(s.active.circles,id==='base'?1:2);
     assert.equal(s.active.cells,id==='base'?0:1);
     if(id!=='base')assert.equal(s.play.delay,12);
   }
   assert.deepEqual(stats(r.map(s=>s.frameMs)),summary[id].frame);
   assert.deepEqual(stats(r.map(s=>s.submitMs)),summary[id].submit);
   assert.deepEqual(stats(r.map(s=>s.frameMs-s.submitMs)),summary[id].readback);
   if(scene==='restart')assert.deepEqual(stats(r.flatMap(s=>s.updateMs)),summary[id].update);
 }
 for(const rows of [raw,warmups])for(const [i,a] of rows.after.entries()){
   const b=rows.before[i];
   assert.deepEqual(a.play,b.play);
   assert.equal(a.active.drawCalls,b.active.drawCalls);
   assert(a.foliage>0&&a.foliage<=b.foliage);
   assert.equal(a.active.triangles-a.foliage,b.active.triangles-b.foliage);
 }
 const ms=k=>summary[k].frame.p95;
 assert.equal(part.delta.p95VsBefore,ms('after')/ms('before')-1);
 assert.equal(part.delta.p95VsBase,ms('after')/ms('base')-1);
 const diff=raw.after.map((s,i)=>s.frameMs-raw.before[i].frameMs);
 assert.equal(stats(diff).median,part.delta.pairedMedianMs);
 assert.equal(diff.filter(n=>n<0).length,part.delta.faster);
 const omit=run.repeats/run.order.length;
 const range=Array.from({length:omit},(_,i)=>{
   const p95=k=>stats(raw[k].filter((_,j)=>Math.floor(j/6)!==i).map(s=>s.frameMs)).p95;
   return 100*(p95('after')/p95('before')-1);
 });
 console.log(key,scene,'p95 ms (#79 / before / after)',...['base','before','after'].map(k=>ms(k).toFixed(1)),
   'omit 1 of 10 cycles (%)',Math.min(...range).toFixed(1),Math.max(...range).toFixed(1));
}
for(const mode of ['#79','off','M4','M5','both']){
 const r=acceptance.raw[mode];assert.equal(r.length,10);
 assert.equal(stats(r.map(s=>s.frameMs)).p95,acceptance.summary[mode].frameP95);
 assert.equal(stats(r.map(s=>s.frameMs)).median,acceptance.summary[mode].frameMedian);
 for(const s of r){
   empty(s.retained);
   assert.equal(s.active.automatic,Number(mode==='M4'||mode==='both'));
   assert.equal(s.active.circles,s.active.automatic+1);
   assert.equal(s.active.cells,Number(mode==='M5'||mode==='both'));
 }
}
assert.deepEqual(acceptance.errors,[]);
const stress=acceptance.stress;
assert.equal(stress.out.length,100);assert.equal(stress.raf,0);assert.equal(stress.added,stress.removed);
for(const {end,peak} of stress.out){
 assert.deepEqual(peak,{foes:32,cells:48,split:3,circles:3,waiting:1,mesh:1});empty(end);
}
if(acceptance.offDeltaP95>.1){
 const repeat=load('off-pair');assert.equal(repeat.candidate.sha256,build);assert.deepEqual(repeat.errors,[]);
 assert.equal(repeat.raw.off.length,10);
}
assert.equal(gpu.comparison.length,15);
for(const entry of gpu.comparison)assert(entry.ink>0&&entry.changed===0&&entry.match);
const sum=k=>gpu.comparison.reduce((n,r)=>n+r[k],0);
assert.deepEqual(['ink','beforeBytes','afterBytes'].map(sum),[48359,239360,53744]);
for(const key of ['before','after']){
 const trace=load('trace-'+key),sha=run.builds[key].sha256;
 assert.equal(trace.sha256,sha);assert.equal(gpu[key].sha256,sha);empty(gpu[key].rest);
 assert.equal(trace.cast.length,18);assert.equal(trace.frames.length,16);
 for(const sample of trace.cast){
   assert.equal(sample.delay,12);assert.equal(sample.rows.filter(r=>r.auto).length,1);
   assert.equal(sample.rows.at(-1).tick,sample.rows.at(-1).due);
 }
 for(const f of trace.frames.slice(2)){
   assert.equal(f.error,0);assert.equal(f.active.automatic,1);assert.equal(f.active.circles,2);
   assert(f.grass>0&&f.flowers>0&&f.active.cells===1);
 }
}
for(const [name,n] of [['image',5],['extra-images',8]]){
 const test=load(name);
 assert.equal(test.before,run.builds.before.sha256);assert.equal(test.after,build);assert(test.pass);
 let compared=0;
 for(const device of ['pc','touch']){
   const {before,after,comparison}=test.devices[device];assert.equal(comparison.length,n);
   for(const [i,v] of comparison.entries()){
     assert(v.match&&v.changed===0&&v.stateMatch&&v.sceneValid);
     assert.equal(before.frames[i].sha256,after.frames[i].sha256);
     compared+=v.pixels;
   }
 }
 assert.equal(compared,n*(384*216+234*506));
}
const preview=read('preview.log').trim().split('\n');
assert.equal(preview.pop(),'PASS independent preview');
const req=preview.map(s=>JSON.parse(s));
assert(req.every(r=>r.revision===rev));assert.equal(req.filter(r=>r.sha256===build).length,7);
assert.equal(req.filter(r=>r.etag).length,6);
for(const name of ['terrain.log','chain.log','plays.json','terrain-field.log'])
 assert.equal(hash('evidence/'+name),hash(prior(name)),name);
for(const device of ['pc','touch']){
 for(const name of ['field/field-'+device+'.json','field/integration-'+device+'.json',
     ...['plays','editor','layouts'].map(k=>'ui/'+device+'-'+k+'.json')])
   assert.equal(hash('evidence/'+name),hash(prior(name)),name);
 assert(read('field.log').includes('PASS '+device));
 assert(read('save.log').toLowerCase().includes('pass '+device));
 assert(read('ui.log').includes(device+' PASS'));
}
for(const name of ['chain-field','runes-field','mesh','rules'])assert.match(read(name+'.log'),/PASS/);
assert.match(read('roundtrip.log'),/E11 PASS/);
for(const label of ['new WS1 touch','old WS1 PC'])assert(read('transfer.log').includes('PASS '+label));
const hashes=text=>text.match(/[0-9a-f]{64}  /g);
const out=hashes(read('regression.log'));assert.equal(out.length,4);
assert.deepEqual(out,hashes(bytes(prior('regression.log')).toString()));
console.log('PASS combined workload, timing, images, WebGL, memory, preview, gameplay, saves and regression');
