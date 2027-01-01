// 로컬 격리 프로필만 사용한다. SHOT=경로 로 PC와 터치 검수 화면을 저장한다.
const B=require('./invasion.bot.js'), assert=require('node:assert/strict');
const fixtures=require('./gear-c-v4.json'), W=require('../workshop-rules.js');
const reload=async p=>{await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);};
const initial=async p=>p.evaluate(()=>{
  canvas.requestPointerLock=()=>{};__seed(11);enterField();locked=!IS_TOUCH;playing=started=true;
  document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
  JourneyRules.skip(Journey.save());for(let j=0;j<5;j++) __frame();
});
async function interrupted(b,url){
  const p=await B.open(b,url,{fieldOnly:true});
  await initial(p);
  const result=await p.evaluate(async()=>{
    const E=Growth.eq,R=GrowthRules.create(Growth.data,E.data),g=R.fresh(),id='mill-gloves',staff='needle-staff';
    R.apply(g,'preview',9);E.sample(g);
    g.grade[id]='hero';g.evoCount[id]=3;g.slotRank.gloves=20;
    for(const [action,item] of [['equip',staff],['awake',staff],['equip',id],['evolve',id]]){
      const err=E.trade(g,45,action,{id:item,option:'A'});
      if(err)throw Error(err);
    }
    g.bookSlots[0]='s057';R.refresh(g);
    shopSave().growth=g;Growth.hydrate(shopSave(),false);saveShop(false);
    const state=Growth.state(), F=FieldView.field;
    F.inVillage=false;
    const disk=()=>JSON.parse(localStorage.getItem(SHOP_KEY)).growth;
    const set=Storage.prototype.setItem,source={};
    Storage.prototype.setItem=function(k,v){if(k===SHOP_KEY)throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v);};
    const base=Growth.stats().cast, onHit=Growth.stats().onHitMana;
    Growth.relic(id,source);Growth.relic(id,source);
    await Promise.resolve();
    const failed=!shopStoreOk&&disk().evoCount[id]===3;
    Storage.prototype.setItem=set;
    const bonus=Growth.stats().onHitMana>onHit, extra=Growth.directHit({},{},false);
    // 물레방앗간의 망령 재전에서 실제 추첨으로 등급을 올린다.
    const rolls=[.999,0,.5];
    E.loot(state,'isle-106','valley',()=>rolls.shift());
    Growth.tick(5.1);await Promise.resolve();
    const frozen=Growth.stats().cast===base;
    F.inVillage=true;Growth.tick(.1);await Promise.resolve();
    return [failed,bonus,extra,frozen,Growth.stats().cast>base,shopStoreOk,disk().grade[id],disk().evoCount[id],disk().evoCooldown>6];
  });
  assert.deepEqual(result,[true,true,0,true,true,true,'legend',4,true]);
  await reload(p);
  assert.deepEqual(await p.evaluate(()=>{const g=Growth.state();return [g.awake,g.bookSlots[0],g.activeRelic,g.evoCount[g.activeRelic],g.evoCooldown>6];}),
    ['needle-staff','s057','mill-gloves',4,true]);
  assert.deepEqual(p.logs.filter(x=>x.includes('pageerror')),[]);
  await p.context().close();
  console.log('S04 E07–08 각성·진화 병용, 저장 재시도, 기본 꺼짐, 필드 등급 고정과 귀환');
}
async function saves(b,url){
  const p=await B.open(b,url,{fieldOnly:true});
  assert.equal(await p.evaluate(()=>Growth.evolutionEnabled),false);
  for(const {name,patch,expect} of fixtures.cases) {
    const save={...W.fresh(),extension:{k:11},growth:{...fixtures.base,...patch}};
    const code=W.toCode(save);
    const r=await p.evaluate(code=>{
      const before=JSON.stringify(shopSave());
      const results=[1,2].map(()=>{SaveTravel.warn(code);return SaveTravel.apply(code).ok;});
      return {results,g:Growth.state(),unchanged:before===JSON.stringify(shopSave()),x:shopSave().extension};
    },code);
    assert.deepEqual(r.results,[expect.commit,expect.commit],name);
    if(expect.commit) {
      assert.equal(r.g.gold,expect.afterGold);
      assert.equal(r.g.promotion,expect.promotion);
      assert.equal(r.x.k,11);
    }else assert.ok(r.unchanged);
    assert.equal(await p.evaluate(c=>SaveTravel.inspect(c+'!'),code),null);
  }
  // 자동 이전과 실제 WS1 가져오기를 분리한다. 손상/용량 초과 시 saveShop도 원본을 보존해야 한다.
  for(const {name,patch,expect} of fixtures.cases){
    const raw=JSON.stringify({...W.fresh(),growth:{...fixtures.base,...patch}});
    await p.evaluate(raw=>localStorage.setItem(SHOP_KEY,raw),raw);
    await reload(p);
    const result=await p.evaluate(()=>{
      shopSave();saveShop(false);
      return {ok:shopStoreOk,raw:localStorage.getItem(SHOP_KEY),backup:localStorage.getItem(SHOP_KEY+':before-v5')};
    });
    assert.equal(result.ok,expect.commit,name);
    if(expect.commit){
      assert.equal(result.backup,raw);
      const g=JSON.parse(result.raw).growth;
      assert.equal(g.gold,expect.afterGold);assert.equal(g.v,5);
      assert.deepEqual(Object.fromEntries(Object.entries(g.slotRank).filter(([,v])=>v)),expect.nonzeroRanks);
    }else assert.equal(result.raw,raw);
  }
  const raw=JSON.stringify({...W.fresh(),growth:fixtures.base});
  await p.evaluate(raw=>localStorage.setItem(SHOP_KEY,raw),raw);
  await p.addInitScript(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k.endsWith(':before-v5')) throw new DOMException('quota','QuotaExceededError');return set.call(this,k,v);};
  });
  await reload(p);
  assert.deepEqual(await p.evaluate(()=>{shopSave();saveShop(false);return [shopStoreOk,localStorage.getItem(SHOP_KEY)];}),[false,raw]);
  assert.deepEqual(p.logs.filter(x=>x.includes('pageerror')),[]);
  await p.context().close();
  console.log('S01–04 자동 이전·WS1 6건, 재가져오기, 손상 및 백업 실패 보존');
}
async function ui(b,url,width,height){
  const p=await B.open(b,url+'?gearEvolution=1',{fieldOnly:true,vp:{width,height},touch:width<1000});
  await initial(p);
  const press=(action,value='')=>p.evaluate(([action,value])=>{
    const button=[...document.querySelectorAll('#growth-win [data-do="eq-'+action+'"]')].find(b=>!value||b.dataset.val===value);
    if(!button||button.disabled)throw Error(action+' '+value+' unavailable');
    button.scrollIntoView({block:'center',behavior:'instant'});
    const r=button.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!button.contains(hit))throw Error(action+' covered by '+hit?.className+' '+JSON.stringify(r));
    button.click();
  },[action,value]);
  const shot=async name=>{
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/'+name+'-'+width+'.jpg',quality:85});
  };
  await p.evaluate(()=>{
    const g=Growth.state();g.xp10=160000;Growth.eq.sample(g);g.slotRank.robe=19;
    g.equipped.robe='giant-robe';g.evoCount['giant-robe']=8;
    const t=FieldRules.TRADERS.find(t=>t.id==='smith');
    player.pos.set(t.x,FieldView.low(t.x,t.z)+1.7,t.z);
    __frame();__frame();saveShop(false);Growth.open('smith');
  });
  await press('item','giant-robe');
  await shot('smith');
  await press('forge');await shot('confirm');await press('cancel');
  await press('forge');
  await p.evaluate(()=>{
    // 같은 값의 다른 저장 대상으로 교체한 뒤 이전 확인 버튼을 누른다.
    takeShop(structuredClone(shopSave()));
  });
  await press('confirm');
  assert.equal(await p.evaluate(()=>Growth.state().slotRank.robe),19);
  await press('forge');
  if(width===1280){
    const other=await p.context().newPage();
    await other.goto(url);await B.wait(other,()=>typeof physReady!=='undefined'&&physReady);
    assert.deepEqual(await other.evaluate(()=>{
      const g=Growth.state();
      const err=Growth.eq.trade(g,45,'forge',{id:'giant-robe',rank:19});
      saveShop(false);
      return [err,shopStoreOk,JSON.parse(localStorage.getItem(SHOP_KEY)).growth.gold];
    }),['',false,5000]);
    await other.close();
  }
  await press('confirm');
  assert.deepEqual(await p.evaluate(()=>{const g=Growth.state();return [g.slotRank.robe,g.gold,g.stones,!!document.querySelector('[data-do=eq-forge]')];}),[20,3850,386,false]);
  await press('gear','giant-robe');
  await press('allocation','option');await press('style','sustain');await press('evolve','B');
  await p.evaluate(()=>document.querySelector('.eq-relic').scrollIntoView({block:'center'}));
  await shot('evolution');
  assert.deepEqual(await p.evaluate(()=>{const g=Growth.state();return [g.activeRelic,g.evoChoice[g.activeRelic],g.style[g.activeRelic],g.allocation[g.activeRelic],Growth.valid(g)];}),
    ['giant-robe','B','sustain','option',true]);
  assert.deepEqual(p.logs.filter(x=>x.includes('pageerror')),[]);
  if(width===1280){
    // 전부 영웅 이상일 때 골드로 교환하고, 다른 저장에서는 희귀 한 점만 승급한다.
    for(const cash of [true,false]){
      if(!cash)await p.evaluate(()=>{
        const s=structuredClone(shopSave());
        s.growth.promotion='pending';s.growth.grade['giant-staff']='rare';
        takeShop(s);
      });
      await press('mode','rewards');
      await p.selectOption('#eq-ticket','promotion/0');
      if(!cash)await press('item','giant-staff');
      await press('claim',cash?'gold':'giant-staff');await press('confirm');
      assert.deepEqual(await p.evaluate(()=>{
        const g=Growth.state();return [g.promotion,g.gold,g.grade['giant-staff'],g.activeRelic,g.slotRank.robe,Growth.valid(g)];
      }),['claimed',4060,cash?'legend':'hero','giant-robe',20,true]);
    }
    console.log('R05 영웅 승급권 대체 수령과 무료 승급');
  }
  assert.deepEqual(p.logs.filter(x=>x.includes('pageerror')),[]);
  console.log('F05 E08',width,height);
  await p.context().close();
}
(async()=>{
  const b=await B.launch(),s=await B.serve({fieldOnly:true});
  try{
    if(process.argv[2]==='promo')await ui(b,s.url,1280,800);
    if(!process.argv[2]||process.argv[2]==='ui')
      for(const [w,h] of [[360,800],[390,844],[844,390],[1280,800]])await ui(b,s.url,w,h);
    if(!process.argv[2]||process.argv[2]==='retry')await interrupted(b,s.url);
    if(!process.argv[2]||process.argv[2]==='save')await saves(b,s.url);
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
