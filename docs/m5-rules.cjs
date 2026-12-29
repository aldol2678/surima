// Differential check of the actual rule modules for a moving target, changing
// weather, guard transitions, expiring tiles and predictions near capacity.
'use strict';
const {execFileSync}=require('node:child_process');
const {stripTypeScriptTypes}=require('node:module');
const assert=require('node:assert/strict');
const before='2849ef5071e80b62e76d365e2562721e7ba79c3d';
const previous=execFileSync('git',['show',before+':src/terrain-rules.ts'],{cwd:__dirname,encoding:'utf8'});
const current=require('../src/terrain-rules.ts').default;
const snapshot=(world,foes)=>({
  cells:[...world.cells],tick:world.tick,burning:world.fireCount,conducting:world.conductCount,
  foes:foes.map(f=>[f.id,f.hp,f.burn,world.slow(f)])
});
async function compare(){
  const old=(await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(previous)).toString('base64'))).default;
  let tick=0,seed=120735;
  const num=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
  function base(x,z){
    return {blocked:z===8&&tick%91<35,brush:true,creek:z===0,mud:z===6,
      wet:(tick%187<20&&x===0),rain:tick%94<3,ice:tick%265<15&&z===0,
      wild:tick%177<13&&x===6};
  }
  const worlds=[old.create(base),current.create(base)];
  const groups=worlds.map(()=>Array.from({length:10},(_,id)=>({id,hp:50,burn:0})));
  const get=i=>snapshot(worlds[i],groups[i]);
  const stats={seed,ticks:0,previews:0,casts:[0,0,0,0,0,0],land:{},full:0};
  for(tick=0;tick<2400;tick++){
    if(tick%400===0)for(const world of worlds)world.clear();
    for(let j=0;j<10;j++){
      const item={x:num(10)*2-8,z:num(6)*2-2,boss:j===9,hold:num(20)===1,immune:j===8,slowTicks:num(60)};
      for(const foes of groups)Object.assign(foes[j],item);
    }
    worlds.forEach((w,i)=>w.step(tick,groups[i]));
    assert.deepEqual(get(1),get(0));
    const aim={x:num(10)*2-8,z:num(6)*2-2,dx:num(3)-1,dz:num(3)-1};
    if(tick%3===0)aim.x+=.2;
    for(let element=0;element<6;element++){
      const state=structuredClone(get(1));
      const expected=worlds[0].preview(element,aim,groups[0]);
      assert.deepEqual(worlds[1].preview(element,aim,groups[1]),expected);
      assert.deepEqual(get(1),state);
      stats.previews++;
    }
    const element=num(6);
    const results=worlds.map((w,i)=>w.apply(element,aim,groups[i]));
    assert.deepEqual(results[1],results[0]);
    assert.deepEqual(get(1),get(0));
    stats.casts[element]++;
    const land=results[1].land||'none';
    stats.land[land]=(stats.land[land]||0)+1;
    stats.ticks++;
  }
  // Multi-cell effects at the cap. A preview must count the cells it would add.
  for(const element of [2,5])for(const count of [46,47,48]){
    const pair=[old,current].map(T=>T.create(()=>({creek:element===5,brush:true})));
    for(const w of pair){
      for(let i=0;i<count-(element===2?1:0);i++)w.apply(element===5?5:1,{x:i*2,z:12});
      if(element===2)w.apply(0,{x:0,z:0});
      assert.equal(w.cells.size,count);
    }
    const pos={x:0,z:0,dx:1,dz:0};
    const preview=pair.map(w=>w.preview(element,pos));
    assert.deepEqual(preview[1],preview[0]);assert.equal(pair[1].cells.size,count);
    for(const w of pair)assert.deepEqual(w.apply(element,pos),preview[0]);
    assert.equal(pair[1].cells.size,48);stats.full++;
  }
  console.log('PASS terrain rules vs',before,JSON.stringify(stats));
}
compare().catch(e=>{console.error(e);process.exitCode=1});
