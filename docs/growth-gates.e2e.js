// node docs/growth-gates.e2e.js — 전용 단추와 마법서, 공방은 같은 서클에서 열린다.
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function main() {
  const browser = await B.launch(), server = await B.serve({fieldOnly:true});
  try {
    for (const touch of [false,true]) {
      const vp = touch ? {width:390,height:844} : {width:1180,height:720};
      const p = await B.open(browser,server.url,{fieldOnly:true,touch,vp});
      await p.evaluate(() => {
        canvas.requestPointerLock = () => {};
        __seed(11); enterField(); locked = playing = started = true;
        document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
        __T.frames(4);
      });
      const gates = await p.evaluate(() => {
        const before = mana, down = el => el.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:11,bubbles:true}));
        if (IS_TOUCH) {
          down(document.querySelector('.cslot.cut'));
          down(document.querySelector('.hud-land'));
          down(document.querySelector('.hud-wild'));
        } else {
          for (const code of ['KeyF','Digit5','KeyX','KeyZ','KeyQ']) document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
        }
        const pressed = [cleaveMode(),FieldView.wild.spell,charging], crack = cleaveBegin(10,10,'mouse');
        // 일반 마법 칸에 이전 버전의 잠긴 주문이 남았어도 마력과 대기 시간은 그대로다.
        const plan = prop => CR.compile(CR.recipe(prop,'bolt'));
        loadout[1] = plan('lightning');
        craftSel = 1; castSlot(1); HUD.update(0);
        const locks = [...document.querySelectorAll('.hud-lock')].map(el => el.textContent).sort();
        const can = Growth.canCast(plan('fire'));
        syncLoadout();
        return {pressed,crack,locks,can,spent:before-mana,cooldown:craftRest};
      });
      assert.deepEqual(gates,{pressed:[false,null,false],crack:false,locks:['4서클','4서클','5서클','5서클','6서클'],can:true,spent:0,cooldown:0});
      if (!touch) {
        await p.evaluate(() => { pickCraft(3); document.dispatchEvent(new WheelEvent('wheel',{deltaY:1})); });
        assert.equal(await p.evaluate(() => craftSel),0,'가르기가 잠겨 있어도 휠은 한 바퀴 돈다');
      }
      const workshop = await p.evaluate(() => {
        openShop('field',true);
        const before = Workshop.shots;
        document.querySelector('#ws-win [data-do=prop][data-val=lightning]').click();
        Workshop.shoot();
        const msg = document.querySelector('#ws-foot').textContent;
        const shot = Workshop.shots !== before;
        closeShop();
        return {msg,shot};
      });
      assert.match(workshop.msg,/4서클/);
      assert.equal(workshop.shot,false);
      const inspect = circle => p.evaluate(n => {
        Growth.open();
        const error = n ? Growth.act('preview',n) : Growth.act('restore');
        Growth.close(); locked = playing = true; // 포인터 잠금 응답을 흉내 낸다.
        const get = key => FieldView.wildState(key).locked;
        const held = FieldView.wild.down('bolt',7);
        FieldView.wild.cancel();
        pickCraft(4); HUD.update(0);
        const has = key => Growth.available().some(s => s.id === key);
        return [error,held,cleaveMode(),get('rain'),get('thunder'),has('s009'),has('s030'),has('s036')];
      },circle);
      assert.deepEqual(await inspect(3),['',false,false,5,5,false,false,false]);
      assert.deepEqual(await inspect(4),['',true,false,5,5,true,false,false]);
      assert.deepEqual(await inspect(5),['',true,false,0,0,true,true,false]);
      assert.deepEqual(await inspect(6),['',true,true,0,0,true,true,true]);
      assert.deepEqual(await inspect(0),['',false,false,5,5,false,false,false]);
      assert.deepEqual(p.logs.filter(line => line.startsWith('pageerror:')),[]);
      await p.context().close();
      console.log('통과 ·',touch?'터치':'PC','전용 단추, 마법서, 공방과 체험 복원');
    }
  } finally {
    await browser.close(); server.close();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
