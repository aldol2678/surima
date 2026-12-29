// Exercise the production loan runner using actual spells and actual rune events.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
global.WorkshopRules=require('../workshop-rules.js');
global.ChainRules=require('../src/chain-rules.ts').default;
global.TerrainRules=require('../src/terrain-rules.ts').default;
require('../src/rune-rules.js');require('../src/chain-combat.js');require('../src/chain-trial.js');
const T=ChainTrial, events=(t,kind)=>t.log.filter(x=>x.type===kind);
const casts=t=>events(t,'cast'), land=t=>events(t,'ground').map(e=>e.land).filter(Boolean);
const cells=t=>[...t.ground.cells.values()].sort((a,b)=>a.x-b.x).map(c=>[c.x,c.kind]);
function play(opt,rate=1) {
  const t=T.create(opt);
  assert(t.fire());
  let acc=0, frames=0;
  while(!t.done&&frames++<6000){
    acc+=rate;
    while(acc>=1&&!t.done){t.step();acc--;}
  }
  assert(t.done);
  return {log:t.log,tick:t.tick,mana:t.mana,cells:cells(t),travel:t.travel,slow:t.foes.map(f=>t.ground.slow(f))};
}
const results=[];
for(let n=1;n<=6;n++)test('D0'+n+' / D14 P'+n+' reproducible with 60 Hz, ¼ and six-tick batches',()=>{
  const opt=T.preset(n), r=play(opt);
  for(const rate of [.25,6])assert.deepEqual(play(opt,rate),r);
  assert.equal(r.mana,[31,32,17,31,42,46][n-1]);
  assert.deepEqual(casts(r).map(x=>x.e),[[1,4],[1,5],[0,2,3],[0,2],[5],[4]][n-1]);
  if(n===1)assert.deepEqual(events(r,'reaction').map(x=>x.name),['뇌우']);
  if(n===2){
    assert.equal(casts(r)[1].tick,252);assert.equal(events(r,'reserve')[0].tick,240);
    assert.deepEqual(r.cells,[[8,'ice']]);assert.equal(events(r,'reaction').length,0);
  }
  if(n===3)assert.deepEqual(r.cells,[[8,'fire'],[10,'earth'],[12,'fire']]);
  if(n===4){assert.deepEqual(land(r),['점화']);assert.equal(events(r,'ground')[1].blocked.x,10);}
  if(n===5){
    assert.deepEqual(r.cells,[[6,'ice'],[8,'ice'],[10,'ice']]);assert.deepEqual(land(r),['결빙']);
    opt.config.terrain=false;const off=play(opt);assert.equal(off.mana,42);assert.equal(off.cells.length,0);
    assert(r.travel<off.travel);r.withoutIce=off.travel;
  }
  if(n===6){
    assert.deepEqual(r.cells,[[16,'wet']]);assert.deepEqual(r.slow,[.5,.5,.5,1,1]);
    assert.deepEqual(events(r,'ground')[0].targets,[1,2,3]);assert.equal(events(r,'pulse').length,5);
  }
  results.push({n,...r});
});
test('C03/C04 first split, attached area and repeat, miss and non-rune sources',()=>{
  for(const m of [4,5,7]){
    const o=T.preset(1);o.slots[0].runes=[m,0,4];o.config.chain=false;
    const t=T.create(o);t.fire();t.step(45);const first=events(t,'trigger')[0];
    t.foes[0].x+=3;t.step(90);
    assert.equal(events(t,'ground').length,1);
    assert.equal(events(t,'ground')[0].branch,0);
    assert.equal(cells(t)[0][0],TerrainRules.snap(first.x));
  }
  const o=T.preset(2);o.config.chain=false;o.slots[0].runes=[7,1,4];
  const t=T.create(o);t.step(5);assert(!t.log.length);t.fire();t.step(200);
  assert.equal(events(t,'miss').length,1);assert.deepEqual(land(t),[]);
});
test('D07-11 LAND, refresh, expiry before follow-up, independent switches',()=>{
  const o=T.preset(2);o.config.b={...o.config.b,slot:3,when:'LAND',land:'젖음'};o.config.d=null;
  const r=play(o);assert.deepEqual(land(r),['젖음','결빙']);assert.deepEqual(events(r,'reaction').map(x=>x.name),['빙판']);
  assert.equal(casts(r)[1].tick,12);
  const t=T.create(o);t.ground.apply(1,o.aim);t.fire();t.step(260);assert.equal(casts(t).length,1);
  const e=T.preset(3);e.config.b.delay=180;
  const u=T.create(e);u.fire();u.step(181);assert.equal(casts(u).length,2);assert.deepEqual(land(u),['점화']);
  o.config.chain=false;const v=T.create(o);v.fire();v.step(30);v.fire(3);v.step();
  assert.deepEqual(land(v),['젖음','결빙']);assert.equal(events(v,'auto').length,0);
  const h=T.preset(1);h.config.terrain=false;const w=play(h);
  assert.equal(w.mana,31);assert.equal(events(w,'reaction')[0].name,'뇌우');assert.deepEqual(w.cells,[]);
});
test('D13 projections and ground outcomes agree for four skies, no preview mutations',()=>{
  for(const weather of ['clear','rain','dry','cold'])for(const n of [3,5]){
    const o=T.preset(n);o.weather=weather;
    const t=T.create(o);const preview=t.preview();assert.equal(t.ground.cells.size,0);assert.equal(t.log.length,0);
    t.fire();t.step();const event=events(t,'ground')[0];
    assert.equal(event.land,preview.land);assert.equal(event.reason,preview.reason);
    assert.equal(!!event.land,weather!==(n===3?'rain':'cold'));
  }
});
test('R06 four second residue expires before delayed ice, both orders',()=>{
  for(const [a,b] of RuneRules.pairs)for(const [first,second] of [[a,b],[b,a]])for(const delay of [239,241]){
    const e=[],world=RuneRules.create((t,a,fx)=>{if(t==='reaction')e.push(fx.name);});
    const step=()=>world.step(1/60,{x:0,z:0},[],()=>false);
    const shoot=e=>world.fire({x:0,z:0},{x:8,z:0},[7,0,0],e,10,1);
    shoot(first);for(let i=0;i<delay;i++)step();shoot(second);step();assert.equal(e.length,+(delay<240));
  }
});
test.after(()=>{if(process.env.M45_LOG)fs.writeFileSync(process.env.M45_LOG,JSON.stringify(results,null,2)+'\n');});
