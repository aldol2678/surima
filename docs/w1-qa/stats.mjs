// 원시 행에서 직접 계산한다. 긴 꼬리는 보간하거나 잘라내지 않는다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { checkResponses, totals } from './network.mjs';

export function lines(path) {
  const data=readFileSync(path);
  return (path.endsWith('.gz')?gunzipSync(data):data).toString().trim().split('\n').filter(Boolean).map(row=>JSON.parse(row));
}
export const percent=(a,b)=>a?100*(b/a-1):null;
export function stats(list) {
  const values=list.filter(Number.isFinite).sort((a,b)=>a-b), n=values.length;
  if (!n) return {n};
  return {n,sum:values.reduce((a,b)=>a+b,0),median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2,
    p95:values[Math.ceil(n*.95)-1],max:values[n-1],min:values[0]};
}
const sum=list=>list.reduce((a,b)=>a+b,0);
const steps=frames=>frames.slice(1).map((t,i)=>t-frames[i]);
const diff=(a,b)=>b==null || a==null ? null : b-a;
const metrics=({measure:m,transfer:t,requests:q,script})=>{
  const all=totals(q,Infinity);
  const gaps=steps(m.frames).filter((_,i)=>m.frames[i]>=m.moved && m.frames[i]<m.moved+10000);
  const long=m.long.filter(([at,ms])=>at>=m.moved && at<m.moved+10000 && ms>50);
  return {
    fcp:m.fcp,button:m.button,physics:m.physReady,click:m.click,enter:m.enter,entered:m.entered,begin:m.begin,
    playing:m.playing,first:m.render,firstInput:m.input,applied:m.applied,move:m.moved,
    readyToMove:m.moved-m.button,activation:m.click-m.button,delay:m.moved-m.input,
    ttfb:m.ttfb,download:m.download,html:m.download-m.ttfb,dom:m.dom,script,
    scene:m.entered-m.enter,shader:sum(m.compile.filter(([a,b])=>a>=m.enter && b<=m.entered).map(([a,b])=>b-a)),
    afterEnter:m.playing-m.entered,
    cast:m.castRender,castDown:m.castRender-m.castDown,castRelease:m.castRender-m.release,
    shop:m.workshop,shopDelay:m.workshop-m.shopOpen,music:diff(m.begin,m.fieldMusic),
    shopMusic:m.shopMusic-m.shopOpen,moveToShop:m.workshop-m.moved,fieldPlayed:Number(m.fieldMusic!=null),
    gaps:stats(gaps).p95,stalls:long.length,longest:Math.max(0,...long.map(v=>v[1])),
    body:t.move.body,wire:t.move.wire,n:t.move.n,late:t.move.late,lateBody:t.move.lateBody,
    cached:t.move.cached,tenBody:t.ten.body,castBody:t.cast.body,shopBody:t.shop.body,
    extra:t.ten.body-t.move.body,allBody:all.body,allWire:all.wire,allRequests:all.n,
    retries:all.retries,errors:all.errors,heap:m.memory.heap,textures:m.memory.textures,geometries:m.memory.geometries
  };
};
const runMetrics=({route:f,before,after})=>{
  const start=f.visits[0],end=f.visits.at(-1);
  const deltas=steps(f.frames);
  const increasing=key=>Number(f.visits.slice(-4).every((v,i)=>v[key]>f.visits.at(i-5)[key]));
  return {gap:stats(deltas).median,gap95:stats(deltas).p95,gapMax:Math.max(...deltas),frames:f.frames.length,
    tasks:f.long.length,longest:Math.max(0,...f.long.map(v=>v[1])),heapBefore:before,heapAfter:after,
    increase:after-before,peak:f.peak,textures:end.textures,geometries:end.geometries,
    dTextures:end.textures-start.textures,dGeometries:end.geometries-start.geometries,
    growingTextures:increasing('textures'),growingGeometries:increasing('geometries'),
    tiles:end.tiles,pending:end.pending,loading:end.loading,sheets:end.sheets,programs:end.programs,
    duration:f.frames.at(-1),distance:Math.min(...f.visits.slice(1).map(v=>v.distance))};
};

export function validate(rows, {full=false,route=false}={}) {
  const groups=new Map(), unique=new Set(), pair=new Map();
  const code=route?'route':'load';
  for (const r of rows) {
    const {device,round,build,adventure,cache,order,status}=r;
    const timeKey=route?[device]:[device,adventure,cache];
    const key=timeKey.join('.');
    assert(['A','B'].includes(build) && ['PASS','FAIL'].includes(status),key);
    assert.equal(order,round%2?'AB':'BA');
    const hash=r.sha+' '+r.html;
    assert.equal(hash,pair.get(build)||hash);
    pair.set(build,hash);
    const id=[key,round,build].join('-');
    assert(!unique.has(id),'중복 '+id);unique.add(id);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(r);
    if (status!=='PASS') continue; // 아래 분모와 판정에는 실패 행도 남는다.
    assert.deepEqual(r.errors,[]);
    if (route) {
      assert.equal(r.route.visits.length,11);
      assert(r.route.frames.at(-1)>=60000);
      assert(r.route.visits.every(v=>v.tiles===109 && !v.faults && v.sheets<=24));
      assert(r.route.visits.slice(1).every(v=>v.distance>0 && v.xyz[0]===r.route.visits[0].xyz[0] &&
        v.xyz[2]===r.route.visits[0].xyz[2]));
    } else {
      const {measure:m,requests:q,transfer:t}=r;
      assert(m.seen && !m.hidden && m.trusted && m.moved>=m.applied && m.applied>=m.input);
      assert(m.clicks===1 && m.enters===1 && m.spent>0 && m.castRender>=m.launch);
      assert(!m.error && !m.sheets.faults && !m.sheets.errors && !m.audio.mute);
      assert.equal(m.audio.state,'running');
      assert.equal(m.label,adventure==='new'?'새로운 모험':'이어하기');
      assert(q.every(v=>v.end!=null && !v.error && Number.isFinite(v.body) && v.wire>=v.body));
      if (full || r.responses) checkResponses(q,r.responses);
      assert.equal(q[0].path,'index.html');
      for(const [at,date] of Object.entries({move:m.moved,ten:m.moved+10000,cast:m.castRender,shop:m.workshop,end:m.end}))
        assert.deepEqual(t[at],totals(q,date),id+' '+at);
      if(cache==='cold') assert.equal(q[0].body,m.navBytes[0]);
    }
  }
  if (full) {
    assert.equal(groups.size,route?2:8);
    for(const [key,group] of groups) {
      const n=group.length/2;
      assert(n>=20 && n%2===0,key);
      assert.equal(group.filter(r=>r.order==='AB').length,n);
      assert.match(key,route?/^(pc|touch)$/:/^(pc|touch)\.(new|resume)\.(cold|warm)$/);
      for (let i=0;i<group.length;i+=2) {
        const [a,b]=group.slice(i,i+2);
        assert.equal(a.round,b.round,key);
        assert.equal(a.build+b.build,a.order,key);
      }
    }
  }
  const results={};
  for(const key of [...groups.keys()].sort()) {
    const compare={};
    for(const k of ['A','B']) {
      const build=groups.get(key).filter(r=>r.build===k);
      const passed=build.filter(r=>r.status==='PASS');
      const values=passed.map(route?runMetrics:metrics);
      const raw=Object.fromEntries(Object.keys(values[0]||{}).map(metric=>[metric,stats(values.map(r=>r[metric]))]));
      compare[k]={n:build.length,ok:passed.length,metrics:raw,
        failures:build.filter(r=>r.status!=='PASS').map(r=>[r.round,r.reason])};
      if(!route) {
        compare[k].fieldPlayed=sum(values.map(v=>v.fieldPlayed));
        compare[k].locked=passed.filter(r=>r.measure.control==='locked').length;
      }
      if (route) compare[k].intervals=stats(passed.flatMap(r=>steps(r.route.frames)));
    }
    const [a,b]=[compare.A,compare.B];
    if(a.ok!==a.n || b.ok!==b.n) compare.decision='FAIL';
    else if(Math.min(a.n,b.n)<20) compare.decision='EXPLORATORY';
    else if(!route) {
      const [x,y]=[a.metrics,b.metrics];
      const cold=key.endsWith('.cold');
      const checks={median:y.move.median<x.move.median,p95:y.move.p95<=x.move.p95*1.05};
      if(cold || x.body.median || y.body.median) checks.body=y.body.median<=x.body.median*.75;
      compare.checks=checks;
      compare.decision=Object.values(checks).every(Boolean)?'PASS':'FAIL';
    }
    results[key]=compare;
  }
  return {code,revisions:Object.fromEntries(pair),rows:rows.length,results};
}

if(import.meta.main) {
  const rows=lines(process.argv[2]),route=!rows[0].cache;
  const {results}=validate(rows,{route});
  for (const [name,c] of Object.entries(results)) {
    const fmt=k=>{
      const v=c[k],m=v.metrics;
      const parts=route?[m.gap95?.median,m.heapAfter?.median]:[m.body?.median,m.move?.median,m.move?.p95];
      return v.ok+'/'+v.n+' '+parts.map(x=>Math.round(x??NaN)).join(' ');
    };
    console.log(name,c.decision||'',fmt('A'),'→',fmt('B'));
  }
}
