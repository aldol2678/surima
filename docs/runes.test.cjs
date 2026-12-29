require('../src/rune-rules.js');const R=globalThis.RuneRules,assert=require('node:assert/strict'),test=require('node:test');
const from={x:0,z:0},goal={x:9,z:0};
function play(r,{e=0,mark=1,charge=1,wet=true,targets=[{...goal,burn:1,rad:.45}]}={}){
  const events=[],s=R.create((t,a,fx)=>events.push({t,...fx,x:a.x,z:a.z}));
  if(mark!==null)s.mark(goal,mark);
  assert(s.fire(from,goal,r,e,60,charge));
  for(let n=0;n<480;n++)s.step(1/60,from,targets,()=>wet);
  assert(!s.shots.length&&!s.areas.length&&!s.marks.length);
  return events;
}
test('8 × 8 × 6 configurations × 6 elements terminate and cap emissions',()=>{
  let total=0;
  for(let m=0;m<8;m++)for(let g=0;g<8;g++)for(let h=0;h<6;h++)for(let e=0;e<6;e++){
    const r=[m,g,h],events=play(r,{e}),n=m===4?3:1;
    assert(R.fee(r)>=3&&R.fee(r)<=9);
    assert(events.some(a=>a.t==='miss'||a.t==='trigger'));
    assert(events.filter(a=>a.t==='trigger').length<=n);
    assert(events.filter(a=>a.t==='pulse').length<=n*4);
    assert(events.filter(a=>a.t==='reaction').length<=1);total++;
  }
  assert.equal(total,2304);
});
test('each gate positive & negative',()=>{
  for(let i=0;i<8;i++)assert(play([0,i,0]).some(x=>x.t==='trigger'));
  for(const [i,opt] of [[1,{targets:[]}],[3,{targets:[]}],[4,{wet:false}],[5,{targets:[goal]}],[6,{charge:.89}],[7,{mark:null}]])
    assert.deepEqual(play([0,i,1],opt).map(x=>x.t),['miss']);
});
test('12 pairs both orders and all other pairs',()=>{
  assert.equal(new Set(R.pairs.map(p=>p[0]+':'+p[1])).size,12);
  for(let e=0;e<6;e++)for(let mark=0;mark<6;mark++){
    const a=play([7,0,4],{e,mark}).filter(x=>x.t==='reaction');
    assert.deepEqual(a.map(o=>o.name),R.pair(e,mark)?[R.pair(e,mark)[2]]:[]);
    if(a.length)assert(a[0].targets.length===1&&a[0].power>0);
  }
});
test('each form hits expected footprint and shapes do not share damage counts',()=>{
 const foes=[goal,{x:12,z:0},{x:10,z:2.5},{x:8,z:0},{x:15,z:0}];
 for(let i=0;i<6;i++){
  const fx=play([0,0,i],{targets:foes,mark:null}).filter(x=>x.t==='pulse');
  assert.equal(fx.length,[1,1,3,1,4,1][i]); assert.equal(fx[0].targets.length,[3,2,4,4,4,4][i]);
 }
});
test('trajectory, expiry, cap, reset & malformed values',()=>{
 for(const v of [[1,2,6],[-1,2,3],[1,2,'1'],[1,2,NaN],null,{},[1,2,3,4]]) assert(!R.valid(v));
 const s=R.create(()=>{});
 for(let i=0;i<100;i++)s.fire(from,goal,[4,0,4],i%6,60,1);
 assert.equal(s.shots.length,18);
 for(let i=0;i<60;i++)s.step(1/60,from,[],()=>false);
 assert.equal(s.areas.length,18);assert(s.marks.length<=12);
 s.reset();assert.equal(s.areas.length+s.shots.length+s.marks.length,0);
 for(let m=0;m<8;m++){
   const triggers=play([m,0,1],{targets:[{x:8,z:1}]}).filter(x=>x.t==='trigger');
   assert.equal(triggers.length,m===4?3:1);
   if(m===2)assert.equal(triggers[0].x,0);
   if(m===5)assert.equal(triggers[0].z,1);
 }
});

test('M3.1 full charge refunds exactly once per successful cast across split branches and ticks',()=>{
 for(const charge of [.89,.9,1])for(const m of [0,4,7])for(let h=0;h<6;h++){
   const foes=[{x:9,z:0,rad:.45},{x:8.65,z:2.49,rad:.45},{x:8.65,z:-2.49,rad:.45}];
   const sum=events=>events.reduce((n,x)=>n+(x.refund||0),0);
   assert.equal(sum(play([m,6,h],{targets:foes,charge})),Number(charge>=.9));
   assert.equal(sum(play([m,0,h],{targets:foes,charge})),0);
   assert.equal(sum(play([m,6,h],{targets:[],charge})),0);
 }
 const ids=[],world=R.create((t,a,fx)=>{if(fx?.refund)ids.push(a.id)});
 for(let n=0;n<2;n++)world.fire(from,goal,[4,6,4],0,60,1);
 for(let n=0;n<240;n++)world.step(1/60,from,[goal],()=>false);
 assert.deepEqual(ids.sort(),[1,2]);
});
test('M3.1 mine centre uses target centre, outer edge includes target radius, chain and reaction unchanged',()=>{
 const targets=[0,2,2.001,4,4.44,4.46].map(dx=>({x:9+dx,z:0,rad:.45}));
 const hit=play([7,0,3],{mark:null,targets}).find(x=>x.t==='pulse');
 assert.deepEqual(hit.targets.map((_,i)=>R.targetPower('pulse',{...goal,h:3},hit,i)),[.64,.64,.32,.32,.32]);
 assert.equal(R.targetPower('reaction',{...goal,h:3},{power:.6},0),.6);
 assert.equal(R.targetPower('pulse',{h:5},{power:.45},2),.45*.78**2);
 const fail=play([0,3,3],{mark:null,targets:[goal]});
 assert.deepEqual(fail.map(x=>x.t),['trigger','miss']);
});
