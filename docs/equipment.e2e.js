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
    const mats=()=>p.evaluate(()=>Object.values(Growth.mats()).reduce((a,b)=>a+b,0));
    const enter=()=>p.evaluate(()=>{
      canvas.requestPointerLock=()=>{};
      __seed(11); enterField(); locked=playing=started=true;
      document.body.classList.add('playing');
      startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      for(let n=0;n<5;n++) __frame();
    });
    await enter();
    await p.evaluate(()=>{
      for(const f of run.foes.filter(f=>f.hz<300)) {
        run.wound(f,9999,'craft',0,0,0);
        run.wound(f,9999,'craft',0,0,0);
      }
      __frame();__frame(); Growth.open('gear');
    });
    const [hunted]=await state();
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
    const before=await mats();
    await click('eq-forge'); await click('eq-fill'); await click('eq-review'); await click('eq-cancel');
    assert.equal(await mats(),before);
    for(const step of ['eq-forge','eq-fill','eq-review','eq-confirm']) await click(step);
    assert.equal(await mats(),before-6);
    assert.equal(await p.evaluate(()=>Growth.stats().armor),3.125);
    await click('eq-mode','shop');
    const free=await p.evaluate(()=>Growth.eq.data.items.find(i=>i.family==='standard' && !(i.id in Growth.state().gear)).id);
    await click('eq-item',free); await click('eq-buy','common');
    for(const step of ['eq-fill','eq-review','eq-confirm']) await click(step);
    assert.equal(await mats(),before-18);
    const saved=await state();
    assert.equal(saved[0].grade[free],'common');
    assert.ok(await p.evaluate(()=>Growth.valid(CR.fromCode(CR.toCode(shopSave())).growth)));
    // 저장 실패한 거래의 소유·착용 기록은 롤백한다.
    assert.ok(await p.evaluate(id=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=()=>{throw Error('storage full');};
      try{return Growth.act('equip',{id});}finally{Storage.prototype.setItem=original;}
    },free));
    assert.deepEqual(await state(),saved);
    await click('tab','growth'); await click('preview');
    await click('tab','gear'); await click('eq-item','needle-staff');
    await click('eq-equip'); await click('eq-awake');
    assert.ok(await p.evaluate(()=>Growth.available().some(s=>s.id==='s057')));
    await p.evaluate(()=>Growth.proc('needle-staff',3));
    assert.ok(!await p.evaluate(()=>Growth.available().some(s=>s.id==='s058')));
    await click('tab','growth'); await click('restore');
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
