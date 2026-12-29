// Offline validation of the archived measurements, with no browser, network or git history.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const local=file=>path.join(__dirname,file);
const evidence=file=>local('evidence/'+file);
const load=file=>JSON.parse(fs.readFileSync(evidence(file),'utf8'));
const old=file=>local('../m45-qa/evidence/'+file);
const read=file=>fs.readFileSync(evidence(file),'utf8');
for(const line of fs.readFileSync(local('SHA256SUMS'),'utf8').trim().split('\n')){
  const [expected,file]=line.split('  ');
  assert.equal(sha(local(file)),expected,file);
}
const data=load('candidate.json');
const before=load('before-profile.json'),after=load('after-profile.json');
const original=JSON.parse(fs.readFileSync(old('perf-solo.json'),'utf8'));
assert.equal(data.builds.base.sha256,original.baseline.sha256);
assert.equal(data.builds.before.sha256,original.candidate.sha256);
assert.equal(data.builds.before.sha256,before.sha256);
assert.equal(data.builds.after.sha256,after.sha256);
assert.equal(sha(local('../../index.html')),after.sha256);
assert.equal(require('./manifest.json')['/index.html'].size,data.builds.after.bytes);
const sum=a=>a.reduce((x,y)=>x+y,0);
for(const [build,bytes,links,updates] of [[before,300672,1,2000],[after,5228,0,0]]){
  const frames=build.frames.filter(r=>r.mode==='M5'&&!r.continuing);
  assert.equal(frames.length,4);
  for(const r of frames){
    assert.equal(r.trace.linkProgram?.calls??0,links);
    assert.equal(sum(r.trace.bufferData.bytes),bytes);
    assert.equal(r.geometry.bytes,bytes);
  }
  for(const row of build.series){
    assert.equal(row.steps,2000);assert.equal(row.updates,updates);
  }
  assert(Object.values(build.rest).every(n=>n===0));
}
const follow=before.frames.filter(r=>r.continuing);
assert.equal(follow.length,6);
for(const r of follow){
  const t=after.frames[r.i];
  assert.deepEqual(r.active,t.active);
  const prev=r.trace.bufferSubData,next=t.trace.bufferSubData;
  assert.equal(prev.calls-next.calls,2);
  assert.equal(sum(prev.bytes)-sum(next.bytes),6912);
}
function stats(values){
  const sorted=values.toSorted((a,b)=>a-b), n=sorted.length;
  return {median:(sorted[(n-1)>>1]+sorted[n>>1])/2,p95:sorted[Math.ceil(.95*n)-1],max:sorted[n-1]};
}
for(const target of ['pc','touch'])for(const mode of ['restart','continuous']){
  const {raw,warmups,summary,delta,closed}=data.devices[target][mode];
  for(const key of ['base','before','after']){
    const rows=raw[key];
    assert.equal(rows.length,42);assert.equal(warmups[key].length,6);
    assert(Object.values(closed[key].retained).every(n=>n===0));
    for(const [i,r] of rows.entries()){
      assert.equal(r.active.cells,key==='base'?0:1);
      assert.equal(r.active.automatic,0);assert.equal(r.active.circles,1);
      if(key!=='base')assert.deepEqual(r.active,raw.before[i].active);
      assert.equal(r.updateMs.length,mode==='restart'?18:0);
    }
    assert.deepEqual(summary[key].frame,stats(rows.map(r=>r.frameMs)));
    assert.deepEqual(summary[key].submit,stats(rows.map(r=>r.submitMs)));
    assert.deepEqual(summary[key].readback,stats(rows.map(r=>r.frameMs-r.submitMs)));
    if(mode==='restart')assert.deepEqual(summary[key].update,stats(rows.flatMap(r=>r.updateMs)));
  }
  const p95=k=>summary[k].frame.p95;
  assert.equal(delta.p95VsBefore,p95('after')/p95('before')-1);
  assert.equal(delta.p95VsBase,p95('after')/p95('base')-1);
  const span=Array.from({length:data.repeats/data.order.length},(_,i)=>{
    const retained=k=>stats(raw[k].filter((r,j)=>Math.floor(j/data.order.length)!==i).map(r=>r.frameMs)).p95;
    return 100*(retained('after')/retained('before')-1);
  });
  console.log(target,mode,'leave one order cycle out (%)',Math.min(...span).toFixed(1),Math.max(...span).toFixed(1));
  console.log(target,mode,'frame p95 ms (#79 / old / new)',
    ...['base','before','after'].map(k=>p95(k).toFixed(1)));
}
const acceptance=load('acceptance-perf.json');
assert.equal(acceptance.candidate.sha256,after.sha256);
assert.deepEqual(acceptance.errors,[]);
assert.equal(acceptance.stress.out.length,100);
assert.equal(acceptance.stress.raf,0);
assert.equal(acceptance.stress.added,acceptance.stress.removed);
for(const {peak,end} of acceptance.stress.out){
  assert.equal(peak.foes,32);assert.equal(peak.cells,48);assert.equal(peak.split,3);
  assert(Object.values(end).every(n=>n===0));
}
for(const mode of ['#79','off','M4','M5','both']){
  const rows=acceptance.raw[mode];
  assert.equal(rows.length,10);
  assert.equal(stats(rows.map(r=>r.frameMs)).p95,acceptance.summary[mode].frameP95);
  assert(rows.every(r=>Object.values(r.retained).every(n=>n===0)));
}
const gpu=load('gpu.json');
assert.equal(gpu.before.sha256,before.sha256);
assert.equal(gpu.after.sha256,after.sha256);
assert.deepEqual(gpu.before.frames,gpu.after.frames);
for(const row of gpu.after.frames){
  assert.equal(row.calls,1);
  assert(row.triangles>=16*row.n);
  if(row.n>=4)assert.equal(row.warning,'얼음길 · 1초');
}
assert.deepEqual(gpu.comparison.map(x=>x.cells),[1,4,16,48,48]);
for(const row of gpu.comparison){
  assert(row.ink>0);assert.equal(row.changed,0);assert.equal(row.before,row.after);
}
for(const data of [gpu.before,gpu.after]){
  assert.equal(data.cycles.length,25);
  for(const row of data.cycles){
    assert.deepEqual(row,data.cycles[0]);
    assert.equal(row.geometries,data.initial.geometries);
  }
}
assert.match(read('transfer.log'),/PASS new WS1 touch/);
assert.match(read('transfer.log'),/PASS old WS1 PC/);
const preview=read('preview.log').trim().split('\n');
assert.equal(preview.pop(),'PASS independent preview');
const checks=preview.map(line=>JSON.parse(line));
assert.equal(checks.filter(r=>r.sha256===after.sha256).length,7);
assert.equal(checks.filter(r=>r.etag).length,6);
assert(checks.every(r=>r.revision==='71072c8d3cd519c4295208deca5d66914c92fc04'));
for(const file of ['field.log','ui.log','terrain-field.log','rules.log','mesh.log','save.log','chain-field.log','runes-field.log'])
  assert.match(read(file),/PASS/);
for(const target of ['pc','touch']){
  assert(read('field.log').includes('PASS '+target));assert(read('save.log').toLowerCase().includes('pass '+target));
  assert(read('ui.log').includes(target+' PASS'));
  assert.equal(load('ui/'+target+'-layouts.json').length,target==='pc'?2:5);
  for(const key of ['plays','layouts','editor']){
    const file=target+'-'+key+'.json';
    assert.equal(sha(evidence('ui/'+file)),sha(old('ui-final/'+file)),file);
  }
  for(const key of ['field','integration']){
    const file=key+'-'+target+'.json';
    assert.equal(sha(evidence('field/'+file)),sha(old(file)),file);
  }
}
assert.equal(sha(evidence('plays.json')),sha(old('plays.json')));
for(const file of ['terrain.log','terrain-field.log','chain.log'])
  assert.equal(sha(evidence(file)),sha(old(file)),file);
assert.equal(new Set(read('terrain.log').match(/C[0-9][0-9]/g)).size,40);
const hashes=log=>log.match(/[0-9a-f]{64}  /g);
assert.equal(hashes(read('regression.log')).length,4);
assert.deepEqual(hashes(read('regression.log')),hashes(fs.readFileSync(old('regression.log'),'utf8')));
console.log('PASS archive checksums, workload, timing, GL, preview, field, saves and legacy outputs');
