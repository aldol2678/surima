// Compare the production field formulas to the #72 experiment and its boundaries.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const R=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/flight-rules.js','utf8')+'\nFlightRules');
const cost=(spell,control,tune,route,wind=false)=>Number(R.estimate(R.profile(spell,tune,control),R.islands[route],wind).toFixed(2));
assert.equal(cost(0,40,0,0),63.8);
assert.equal(cost(0,40,0,1),137);
assert.equal(cost(0,40,0,1,true),65);
assert.equal(cost(0,60,0,1),107);
assert.equal(cost(0,60,1,1),94.96);
assert.equal(cost(9,40,1,1),97.36);
assert.equal(R.control(0),40);assert.equal(R.control(63),100);
assert.equal(R.clean({v:1,id:10,tune:-1,air:true}).id,-1);
assert.equal(R.clean({v:1,id:1,anchor:2,visited:0,mp:999}).anchor,-1);
assert.equal(R.clean({v:1,id:2,mask:64}).mask,0);
assert.equal(new Set(R.spells.map(s=>s.pair)).size,10);
let n=0;
for(let id=0;id<10;id++)for(let t=0;t<3;t++)for(let e=0;e<=30;e+=3)
for(let w=0;w<3;w++)for(const i of R.islands.slice(0,3)){
  let last=Infinity;
  for(let c=40;c<=100;c+=10){
    const p=R.profile(id,t,c,e,w===2);
    const a=R.estimate(p,i,w===1);
    assert.ok(a>0 && a<=last+1e-8);last=a;
    if(i===R.islands[0] && w===0 && e===0 && c===40){
    const consumption=[30,60,120].map(hz=>{
      let m=100-p.start;
      for(let k=0;k<10*hz;k++)m=R.powered(p,1/hz,m,.5,.5).mp;
      return m;
    });
    assert.ok(Math.max(...consumption)-Math.min(...consumption)<1e-7);
    }
    assert.equal(R.powered(p,.05,.001,1,0).mp,0);
    n++;
  }
}
assert.equal(n,20790);
console.log('Flight calculations and time step agreement',n);
// F3.5 input, mounting, lifetime of recordings and jump-linked predictions.
const owner=R.driver(null);
for(const [origin,limit] of [['ground',280],['power',180],['glide',180]]){
  for(const offset of [-1,0,1]){
    const x=R.input();
    assert(x.begin(2,owner,origin,true));
    assert.equal(x.begin(3,owner,origin,true),false);
    assert.equal(x.end(3),null);
    assert.equal(!!x.step((limit+offset)/1000,owner),offset>=0);
    assert.equal(x.end(2),offset<0?origin:'release');
    assert.equal(x.end(2),null);
  }
}
const hand=R.input();
hand.begin(4,owner,'power',true);assert.equal(hand.end(4,true),'cancel');
hand.begin(1,owner,'ground',true);assert.equal(hand.step(.4,R.broom),null);
assert.equal(hand.id,undefined);
assert.equal(R.driver(R.broom).fly,false);
const fake={fly:true,id:'test',maxSpeed:5},vel={x:6,y:0,z:8};
for(const [to,ok,expected] of [[R.broom,true,false],[fake,false,false],[fake,true,true]]){
 const moved=R.transfer(owner,to,vel,ok);
 assert.equal(moved.ok,expected);
 assert.equal(moved.owner,expected?to:owner);
 assert.equal(Math.hypot(moved.velocity.x,moved.velocity.z),expected?5:10);
}
assert.equal(R.recipe(['fire','wind']),4);assert.equal(R.recipe(['earth','water']),9);
assert.equal(R.recipe(['earth','earth']),3);assert.equal(R.recipe(['lightning']),-1);
const old={v:1,id:9,tune:2,anchor:0,visited:1,air:true,mp:41,mask:4};
const v2=R.load(null,old);assert.equal(v2.tunes[9],2);
assert.equal(R.load({...v2,mp:0,off:true},old).mp,0);
assert.equal(R.load({...v2,mp:0,off:true},old).off,true);
assert.equal(R.load({v:2,id:99},old).anchor,0);
assert.equal(R.load(null,null).id,0);assert.equal(R.load(null,null).tunes[9],1);
const g=R.islands[0],a={x:g.x,y:g.y+1,z:g.z-7};
assert.equal(R.landing(a,g,0,0,12),true);assert.equal(R.landing(a,g,8,0,12),false);
assert.equal(R.landing({...a,z:g.z-8},g,0,0,12),false);
let samples=0;
for(let id=0;id<10;id++)for(let t=0;t<3;t++){
 const p=R.profile(id,t,40),cost=[];
 for(const hz of [30,60,120]){
   const key=R.input();key.begin(1,owner,'ground',true);
   let mp=1000,on=false;
   for(let j=0;j<hz*10;j++){
     const change=key.step(1/hz,owner);
     if(change){on=true;mp-=p.start;}
     if(on)mp=R.powered(p,change?change.after:1/hz,mp,1,0).mp;
   }
   cost.push(mp);samples++;
 }
 assert(Math.max(...cost)-Math.min(...cost)<1e-6);
}
assert.equal(R.projected(R.profile(9,1,40),R.islands[1]).toFixed(2),'95.32');
console.log('F3.5 boundaries, owner, v1 migration, landing, 10s frame rates OK',samples);
