// Chromium, isolated local profiles. Forced combat kills and virtual clock, not a natural playthrough.
const assert=require('node:assert/strict'), B=require('./invasion.bot.js');
const W='wizard-sandbox:workshop:v1', Q='wizard-sandbox:journey:v1', E='wizard-sandbox:exp:v1', R='wizard-sandbox:reward-recovery:v1';
const enter=p=>p.evaluate(()=>{
  canvas.requestPointerLock=()=>{};__seed(11);enterField();locked=playing=started=true;
  document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
  for(let i=0;i<5;i++)__frame();
});
const report=(p,kind)=>p.evaluate(({kind,W,Q,E,R})=>{
  const g=Growth.state(),j=Journey.save(),parse=k=>JSON.parse(localStorage.getItem(k));
  return {stones:g.stones,remainder:g.killRemainder,dry:g.dry,promotion:g.promotion,gear:g.grade,xp:g.xp10,gold:g.gold,tickets:g.pending.filter(x=>x.boss===kind),wins:g.bossWins[kind]||0,kill:j.foes[kind]||0,
    quest:j.quests[JourneyRules.FOREST_QUEST]?.got, evidence:Evidence.book.save.notes['exp.valley.mill']?.seen,
    diskXp:parse(W)?.growth?.xp10,diskGold:parse(W)?.growth?.gold,diskKill:parse(Q)?.foes?.[kind]||0,
    journal:!!parse(R),uncommitted:JourneyRules.rewardStorage().uncommitted,ok:shopStoreOk,code:SaveTravel.encode().startsWith('WS1.')};
},{kind,W,Q,E,R});
(async()=>{
 let executable=process.env.QA_CHROMIUM;
 if(!executable && process.env.QA_SPARTICUZ==='1')executable=await (await import('@sparticuz/chromium')).default.executablePath();
 const b=await B.launch(executable),srv=await B.serve({fieldOnly:true});
 try {
  for(const [kind,fault] of [['giant',''],['giant',W],['giant',Q],['giant',R],['isle-108',''],['isle-108',W],['isle-108',Q],['isle-106',E],['fox',W]]) {
   if(process.env.QA_CASE && process.env.QA_CASE!==kind+':'+fault)continue;
   const p=await B.open(b,srv.url,{fieldOnly:true,vp:{width:640,height:360}});
   try {
    if(kind!=='giant'&&kind!=='fox') await p.evaluate(kind=>{
      const E=EvidenceRules,log=E.clean({v:1,solved:true,notes:{
        [E.R]:{zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
        [E.E]:{zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
        [E.W]:{zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
      }});
      Evidence.book.save=log;Evidence.keep();
      if(kind==='isle-108'){
        Journey.save().quests[JourneyRules.FOREST_QUEST]={state:'on',got:[1,2,1,0],made:[]};
        Journey.save().research={'isle-049':true};
      }else Journey.save().foes.giant=1;
      Journey.keep();
    },kind);
    await enter(p);
    await p.evaluate(kind=>{
      const F=FieldRules,V=FieldView;
      if(kind==='isle-108'){
        V.air.hold('clear');__T.frames(3);
        for(const p of V.field.packs){for(const f of p.foes){f.dead=true;V.field.sense.remove(f)}p.foes=[];}
        run.foes=[];__T.frames(3);const A=F.FOREST_BOSS;
        player.pos.set(A.x+8,F.landBase(A.x+8,A.z)+F.BODY.eye,A.z);player.vel.set(0,0,0);__T.frames(182);
        document.querySelector('#field-act').click();__T.frames(2);if(!V.field.ancient)throw Error('no ancient');
      }else if(kind==='isle-106'){
        player.pos.set(9,F.groundY(9,485)+1.7,485);player.vel.set(0,0,0);player.yaw=Math.atan2(9-9,485-480);player.pitch=-.12;__T.frames(24);
        document.querySelector('#field-act').click();__T.frames(2);
        if(!run.foes.find(f=>f.kind===kind))throw Error('no mill');
      }
      saveShop(false);Journey.keep();
    },kind);
    const before=await report(p,kind);
    // Install the fault in current page; keep it active on reload as well.
    const injection=key=>{if(!key)return;const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('QA_ONLY','QuotaExceededError');return set.call(this,k,v)}};
    await p.evaluate(injection,fault);
    if(fault!==R)await p.addInitScript(injection,fault);
    await p.evaluate(kind=>{
      const f=kind==='isle-108'?FieldView.field.ancient:run.foes.find(z=>z.kind===kind);
      if(!f)throw Error('missing target '+kind);
      run.wound(f,9999,'craft',0,0,0);run.wound(f,9999,'craft',0,0,0);__frame();__frame();
    },kind);
    let won=await report(p,kind);
    assert.equal(won.kill,1);
    assert.deepEqual([won.stones,won.remainder],kind==='fox'?[0,1]:[2,0]);
    if(kind==='fox'){assert(won.xp>before.xp);assert.equal(won.gold-before.gold,10);assert.equal(won.tickets.length,0);assert.equal(won.wins,0);}
    else {assert.equal(won.xp-before.xp,1500);assert(won.gold>before.gold);assert.equal(won.tickets.length,1);assert.equal(won.wins,1);}
    if(kind==='isle-108')assert.deepEqual(won.quest,[1,2,1,1]);
    if(kind==='isle-106')assert.deepEqual(won.evidence,['plain']);
    if(fault===R){
      assert.equal(won.uncommitted,true);assert.equal(won.diskXp,before.xp);assert.equal(won.diskKill,0);
      // A full reload here cannot preserve anything that was never writable; test the actual retry path.
      // The browser now recovers its setter via a saved unpatched iframe Storage implementation.
      await p.evaluate(()=>{const f=document.createElement('iframe');document.body.append(f);Storage.prototype.setItem=f.contentWindow.Storage.prototype.setItem;saveShop(false);});
      won=await report(p,kind);assert.equal(won.uncommitted,false);assert.equal(won.diskXp,won.xp);assert.equal(won.diskKill,1);
    }else if(fault)assert.equal(won.journal,true);
    await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);await enter(p);
    const after=await report(p,kind);
    for(const k of ['stones','remainder','dry','promotion','gear','xp','gold','tickets','wins','kill','quest','evidence'])assert.deepEqual(after[k],won[k],k);
    await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);await enter(p);
    const again=await report(p,kind);for(const k of ['stones','remainder','dry','promotion','gear','xp','gold','tickets','wins','kill','quest','evidence'])assert.deepEqual(again[k],won[k],k);
    if(kind==='giant'&&fault===W){
      // A new giant is a new win, even while its original mirror remains unavailable.
      await p.evaluate(()=>{const f=run.foes.find(f=>f.kind==='giant');if(!f)throw Error('no repeat giant');run.wound(f,9999,'craft',0,0,0);__frame();});
      const repeat=await report(p,kind);
      assert.equal(repeat.xp,won.xp+1500);assert.equal(repeat.gold,won.gold+120);assert.equal(repeat.wins,2);assert.equal(repeat.kill,2);assert.equal(repeat.tickets.length,1);
      await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);await enter(p);
      const persisted=await report(p,kind);for(const k of ['stones','remainder','dry','promotion','gear','xp','gold','tickets','wins','kill'])assert.deepEqual(persisted[k],repeat[k]);
      console.log('repeat win retained',JSON.stringify(persisted));
    }
    assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror:')),[]);
    console.log(JSON.stringify({kind,fault,before,won,after,again,pass:true}));
   }finally{await p.context().close()}
  }
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
