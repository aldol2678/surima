// Unmodified rule inputs from the #89 snapshot. No game or rendering.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
assert.ok(process.argv[2],'node ice-rules.mjs DIRECTORY')
const [G,P,B]=await Promise.all(['glacier','prison','blizzard'].map(async k=>(await import(pathToFileURL(resolve(process.argv[2],'src/arc-'+k+'-rules.ts')))).default))
const out={stages:[],probes:0}
for(const grade of ['low','mid','high']){
 const from={x:0,y:0,z:0},at={x:0,y:0,z:-14},tip={x:0,y:1,z:0},ground=()=>0
 const opt={seed:123456,grade,from,ground,tip,target:at,view:{eye:tip,fov:60,pitch:0,aspect:.5}}
 const stage=(R,radius,hold,z=-14)=>R.stage({...opt,aim:{from,at:{...at,z},yaw:0,radius,hold}})
 const g=stage(G,5.5,1),p=stage(P,3.5,1.225),b=stage(B,3.35,2.25,-18)
 assert.equal(p.T.shatter,4.18)
 assert.ok(Math.abs(P.CLOSED-2.955)<1e-9)
 assert.equal(b.T.holdEnd,3.70)
 for(let i=0;i<=80;i++)for(let j=0;j<=100;j++){
  let x=i*.1,d=j*.2
  for(const [R,S,r] of [[G,g,5.5],[P,p,3.5]]){
   assert.equal(R.covers(S,x,-d),Math.hypot(x,14-d)<=r);out.probes++
  }
  for(const t of [.85,1.45,3.45]){
   assert.equal(B.covers(b,x,-d,t),d<=18*(1-(1-Math.max(0,Math.min(1,(t-.28)/1.17)))**1.8)&&x<=1.1+2.25*(d/18)**.72); out.probes++
  }
 }
 const time=m=>{let t=0;while(G.tau(t/60)<m)t++;return t}
 const times=[time(g.T.peak),time(g.T.break0)]
 assert.deepEqual(times,[143,205])
 assert.deepEqual([Math.ceil(P.CLOSED*60),Math.ceil(p.T.shatter*60)],[178,251])
 out.stages.push({grade,glacierTicks:times,prisonClosed:P.CLOSED,prisonShatter:p.T.shatter,blizzardEnd:b.T.holdEnd,end:[g,p,b].map(s=>s.score.length)})
}
assert.equal(out.probes,122715)
console.log(JSON.stringify(out,null,2))
