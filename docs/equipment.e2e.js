// node docs/equipment.e2e.js — 필드 처치에서 거래·장착·체험·저장까지
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function main() {
  const browser=await B.launch(), server=await B.serve({fieldOnly:true});
  try {
    const p=await B.open(browser,server.url,{fieldOnly:true,vp:{width:1280,height:800}});
    const click=async (name,id='')=>p.evaluate(([name,id])=>{
      const selector='#growth-win [data-do="'+name+'"]'+(id?'[data-val="'+id+'"]':'');
      const b=document.querySelector(selector);
      if (!b || b.disabled) throw Error('선택할 수 없음 '+selector);
      b.click();
    },[name,id]);
    const state=()=>p.evaluate(()=>[Growth.state(),Growth.mats()]);
    const resume=()=>p.evaluate(()=>{
      if(Growth.busy) Growth.close();
      locked=playing=true; document.body.classList.add('playing');
      pauseOverlay.classList.add('hidden'); __frame();
    });
    const place=()=>p.locator('#growth-win').getAttribute('data-place',{timeout:1200});
    const visit=async id=>{
      await resume();
      assert.equal(await p.evaluate(id=>{
        const t=FieldRules.TRADERS.find(t=>t.id===id);
        player.pos.set(t.x,FieldView.low(t.x,t.z)+1.7,t.z);
        __frame(); __frame();
        return FieldView.trader();
      },id),id);
      await p.keyboard.press('e');
      assert.equal(await place(),id);
    };
    const enter=()=>p.evaluate(()=>{
      canvas.requestPointerLock=()=>{};
      __seed(11); enterField(); locked=playing=started=true;
      document.body.classList.add('playing');
      startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      for(let n=0;n<5;n++) __frame();
    });
    await enter();
    assert.equal((await state())[0].gold,120);
    await p.evaluate(()=>{ Growth.open('merchant'); Growth.open('smith'); });
    assert.equal(await p.locator('#growth-win').count(),0);
    await p.keyboard.press('u');
    assert.equal(await place(),null);
    assert.equal(await p.locator('#growth-win [data-do=tab][data-val=gear]').count(),0);
    await resume();
    await p.evaluate(()=>{
      for(const f of run.foes.filter(f=>f.hz<300)) {
        run.wound(f,9999,'craft',0,0,0);
        const gold=Growth.state().gold;
        run.wound(f,9999,'craft',0,0,0);
        if (gold!==Growth.state().gold) throw Error('한 적에게서 골드를 두 번 받음');
      }
      __frame();__frame();
    });
    await p.keyboard.press('i');
    assert.equal(await place(),'gear');
    const [hunted,materials]=await state();
    assert.ok(hunted.gold>=460 && hunted.gold<600);
    assert.equal(await p.locator('[data-do=eq-buy],[data-do=eq-forge]').count(),0);
    assert.ok(await p.evaluate(()=>Growth.act('buy',{id:'stone-robe',grade:'common'})));
    assert.equal(hunted.xp10,2655);
    assert.ok(Object.keys(hunted.gear).length>=1);
    assert.deepEqual(hunted.pending,[{boss:'giant',win:1}]);
    assert.equal(await p.locator('[data-do=eq-item]').count(),39);
    await click('eq-mode','rewards');
    assert.equal(await p.locator('[data-do=eq-item]').count(),3);
    await click('eq-item','giant-robe'); await click('eq-claim'); await click('eq-confirm');
    const claimed=(await state())[0];
    assert.equal(claimed.grade['giant-robe'],'rare');
    assert.deepEqual(claimed.pending,[]);
    await click('eq-equip');
    assert.equal(await p.evaluate(()=>Growth.stats().armor),2.5);
    await click('eq-option','B');
    assert.equal(await p.evaluate(()=>Growth.stats().hp),104);
    assert.ok(await p.evaluate(()=>Growth.act('forge',{id:'giant-robe',rank:0})));
    await click('eq-nav','smith');
    assert.equal(await p.evaluate(()=>FieldView.map.goal?.id),'smith');
    await visit('smith');
    assert.equal(await p.locator('[data-do=eq-buy]').count(),0);
    await click('eq-item','giant-robe');
    const before=await state();
    await click('eq-forge'); await click('eq-cancel');
    assert.deepEqual(await state(),before);
    await click('eq-forge'); await click('eq-confirm');
    assert.equal((await state())[0].gold,hunted.gold-30);
    assert.equal(await p.evaluate(()=>Growth.stats().armor),3.125);
    await visit('merchant');
    assert.equal(await p.locator('[data-do=eq-forge]').count(),0);
    const free=await p.evaluate(()=>Growth.eq.data.items.find(i=>i.family==='standard' && !(i.id in Growth.state().gear)).id);
    await click('eq-item',free); await click('eq-buy','common');
    const purchase=await state();
    assert.ok(await p.evaluate(id=>{
      const at=player.pos.clone();
      player.pos.set(0,at.y,0);
      try{return Growth.act('buy',{id,grade:'common'});}finally{player.pos.copy(at);}
    },free));
    assert.deepEqual(await state(),purchase);
    // 저장 실패 시 결제와 장비 소유를 함께 되돌린다.
    await p.evaluate(()=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=()=>{throw Error('storage full');};
      try{document.querySelector('[data-do=eq-confirm]').click();}finally{Storage.prototype.setItem=original;}
    });
    assert.deepEqual(await state(),purchase);
    await click('eq-confirm');
    const saved=await state();
    assert.equal(saved[0].gold,hunted.gold-90);
    assert.deepEqual(saved[1],materials);
    assert.equal(saved[0].grade[free],'common');
    assert.ok(await p.evaluate(()=>Growth.valid(CR.fromCode(CR.toCode(shopSave())).growth)));
    await click('eq-gear',free);
    assert.equal(await place(),'gear');
    assert.equal(await p.locator('[data-do=eq-equip]').getAttribute('data-val'),free);
    await resume(); await p.keyboard.press('u');
    // 체험을 켜면 본 캐릭터가 땅에 남긴 재료는 본 가방에 들어간다.
    for (const cat of await p.evaluate(() => FieldView.field.drops.map(d => d.cat))) saved[1][cat]=(saved[1][cat]||0)+1;
    await click('preview');
    assert.equal((await state())[0].gold,5000);
    await resume(); await p.keyboard.press('i');
    await click('eq-item','needle-staff');
    await click('eq-equip'); await click('eq-awake');
    assert.ok(await p.evaluate(()=>Growth.available().some(s=>s.id==='s057')));
    await p.evaluate(()=>Growth.proc('needle-staff',3));
    assert.ok(!await p.evaluate(()=>Growth.available().some(s=>s.id==='s058')));
    await click('eq-spell','s058');
    assert.equal(await place(),null);
    await click('gear-jump','needle-staff');
    assert.equal(await place(),'gear');
    await resume(); await p.keyboard.press('u'); await click('restore');
    assert.deepEqual(await state(),saved);
    await p.reload(); await p.waitForFunction(()=>typeof physReady!=='undefined' && physReady,null,{polling:50});
    await enter();
    assert.deepEqual(await state(),saved);
    assert.equal(await p.evaluate(()=>Growth.stats().armor),3.125);
    assert.deepEqual(p.logs.filter(s=>s.includes('pageerror')),[]);
    console.log('장비 필드 검사 통과 · 전리품, 보스 선택, 구매, 강화, 장착, 취소, 저장 실패·복원, 체험 격리');
  } finally { await browser.close(); server.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
