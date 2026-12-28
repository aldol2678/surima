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
