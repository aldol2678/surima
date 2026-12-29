// Uses the field bot's virtual clock and an isolated foe. No production profile.
const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 try{
 const p=await B.open(b,srv.url,{fieldOnly:true,touch:true,vp:{width:390,height:844}});
 p.on('pageerror',e=>console.log('pageerror',e.stack));
 const runCase=async mode=>p.evaluate(mode=>{
  __seed(11);enterField();for(let i=0;i<6;i++)__frame();
  const V=FieldView, W=RuneField, E=W.engine;
  const s0=JSON.stringify(shopSave()), starts=[loadout[0].runes,loadout[0].mana];
  if(mode==='first'){
    const prot=Storage.prototype,set=prot.setItem;
    prot.setItem=function(){throw new Error('isolated quota test')};
    const err=W.equip(0,loadout[0],[7,0,4]);prot.setItem=set;
    if(!err||loadout[0].runes)throw Error('failed write');
    for(let i=0;i<2;i++){
      const fail=W.equip(i,loadout[i],[7,0,4]);if(fail)throw Error(fail);
    }
    const s=shopSave();[s.slots[0],s.slots[1]]=[s.slots[1],s.slots[0]];syncLoadout();
    if(loadout[1].prop!=='fire'||!loadout[1].runes)throw Error('slot move');
    [s.slots[0],s.slots[1]]=[s.slots[1],s.slots[0]];syncLoadout();
  }else if(mode==='remove'){
    W.equip(0,loadout[0],null);return {starts,removed:loadout[0].mana};
  }else return {starts};
  const unchanged=s0===JSON.stringify(shopSave());
  let n=0;run.foes=run.foes.filter(f=>f.kind==='fox'&&n++<1||(V.dropFoe(f.id),false));
  const f=run.foes[0];player.pos.set(f.x+7,FieldRules.groundY(f.x+7,f.z)+1.7,f.z);player.vel.set(0,0,0);__T.frames(6);
  f.hp=f.max=5000;f.wander=99;f.tx=f.x;f.tz=f.z;
  const shoots=i=>{__T.aim(f.x,f.y+.5,f.z);__T.look();pickCraft(i);craftRest=0;release(1)};
  const events=[],orig=V.watch;V.watch=(cast,go,...args)=>{const b=f.hp;orig(cast,go,...args);if(f.hp<b)events.push([cast.plan.prop,+(b-f.hp).toFixed(2),E.areas.length])};
  mana=1;shoots(0);const short=[mana,E.shots.length];
  mana=100;shoots(0);const cast=[mana,E.shots.length];
  __frame();const hit=[f.hp,E.marks.length,E.areas.length,f.root||0];
  __T.frames(32);mana=100;shoots(1);__frame();
  const reaction=E.marks.map(m=>m.e);
  const noedit=W.reason(loadout[0]);
  __T.frames(300);
  return {unchanged,starts,cast,short,hit,reaction,noedit,events,expired:E.areas.length+E.shots.length+E.marks.length};
 },mode);
 const a=await runCase('first');console.log(JSON.stringify(a));assert(a.unchanged);assert.deepEqual(a.cast,[82,1]);assert.deepEqual(a.short,[1,0]);assert(a.hit[0]<5000&&a.hit[1]===1&&a.hit[3]>0);assert.deepEqual(a.reaction,[1]);assert(a.noedit);assert.equal(a.expired,0);
 for(const m of ['remove','reload']){await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);const v=await runCase(m);console.log(m,JSON.stringify(v));if(m==='remove'){assert.deepEqual(v.starts,[[7,0,4],18]);assert.equal(v.removed,10)}else assert.equal(v.starts[1],10)}
 assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]); console.log('PASS field');
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
