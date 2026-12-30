// 화면과 입력 검증은 로딩 실측과 분리한다. 시계·장비만 시험용으로 설정하고 동일 좌표에 실제 입력을 보낸다.
import assert from 'node:assert/strict';
import { inputs, launch, sizes } from './browser.mjs';
import { release, serve } from './http.mjs';
import { open, save, sheetIdle, wait, web } from './controlled.mjs';

function inspect() {
  const problems=[];
  const els=[...document.querySelectorAll(IS_TOUCH?'.tc-btn,.cslot,#joystick':'.cslot')]
    .filter(e=>e.offsetWidth && getComputedStyle(e).visibility!=='hidden');
  const buttons=els.map((e,i)=>{
    const {x,y,width:w,height:h}=e.getBoundingClientRect(), name=e.id||e.getAttribute('aria-label')||'slot'+i;
    const cx=x+w/2,cy=y+h/2,top=document.elementFromPoint(cx,cy);
    if(x<0 || y<0 || x+w>innerWidth || y+h>innerHeight) problems.push(name+' 화면 밖');
    if(IS_TOUCH) {
      if(Math.min(w,h)<44) problems.push(name+' 44px 미만');
      if(!e.contains(top) && !(name==='joystick' && top?.id==='joy-zone')) problems.push(name+' 가려짐');
    }
    return {name,cx,cy,w,h};
  });
  for(const [i,a] of buttons.entries()) for(const b of buttons.slice(i+1)) {
    const distance=Math.hypot(a.cx-b.cx,a.cy-b.cy);
    if(distance+0.5<(a.w+b.w)/2) problems.push(a.name+' / '+b.name+' 겹침');
  }
  if(document.documentElement.scrollWidth>innerWidth) problems.push('가로 넘침');
  return {buttons,problems,visibleSlots:[...craftBar.children].filter(e=>e.offsetWidth).length,
    taps:entryTaps,expanded:document.querySelector('.hud-land')?.getAttribute('aria-expanded'),
    dpr:devicePixelRatio,size:[innerWidth,innerHeight],enters:entryCount,trusted:tapCount,
    from:homeZ,z:player.pos.z,playing,field:!!rule.field,errors:document.getElementById('error-box').textContent};
}

// 저장 규칙이 만든 6서클 캐릭터에 장비 한 개를 실제로 장착하고 공방·룬도 저장한다.
function grow() {
  __T.prepareCircle(6);
  const g=Growth.state(), eq=Growth.eq, id=Object.keys(eq.goals)[0], rules=GrowthRules.create(Growth.data,eq.data);
  eq.sample(g);
  const error=eq.trade(g,Growth.level().level,'equip',{id});
  if(error) throw Error(error);
  rules.refresh(g);
  if (!Growth.valid(g) || !Object.values(g.equipped).includes(id)) throw Error('장비 준비 실패');
  shopSave().mats.stone=42;
  saveShop();
  const result=RuneField.equip(0,loadout[0],[7,0,4]);
  if(result) throw Error(result);
}
function snapshot() {
  const g=Growth.state(),s=shopSave();
  return {circle:g.circle,learned:g.learned,techniques:g.techniques,equipped:g.equipped,
    stone:s.mats.stone,slots:s.slots,runes:JSON.parse(localStorage.getItem('surima:rune-loadout:v1')),
    spells:loadout.map(p=>p&&[p.id,p.prop,p.form,p.mana])};
}

const b=await launch();
async function exercise(build,device) {
  const touch=device!=='pc', scale=device==='touch'?3:1;
  const s=await serve(release(build==='A'?process.env.BASE:web));
  const p=await open(b,s,device,scale), r={build,device};
  p.setDefaultTimeout(90000);
  const controls=inputs(p,await p.context().newCDPSession(p),device);
  const stem=build+'-'+device;
  const picture=async name=>save(stem+'-'+name+'.jpg',await p.screenshot({
    animations:'disabled',type:'jpeg',quality:90,scale:scale===3?'device':'css'
  }));
  const icons=()=>s.log.filter(n=>n.startsWith('assets/icons/'));
  try {
    const pos=await p.evaluate(()=>{
      window.entryCount=window.tapCount=0;
      window.entryTaps=[];
      document.addEventListener('pointerdown',e=>{
        if(entryTaps.length<2) entryTaps.push({
          trusted:e.isTrusted,playing,enter:entryCount,at:e.timeStamp,
          x:e.clientX,y:e.clientY,target:e.target.id||e.target.className,
          button:e.target.closest('button')?.id||e.target.closest('button')?.getAttribute('aria-label')
        });
      },true);
      const original=FieldView.enter;
      FieldView.enter=function(...args){entryCount++;return original.apply(this,args);};
      const button=document.querySelector('#field-btn');
      button.addEventListener('click',e=>{if(e.isTrusted)tapCount++;},true);
      const rect=button.getBoundingClientRect();
      return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,label:button.textContent};
    });
    assert.equal(pos.label,'새로운 모험');
    if(['pc','touch'].includes(device)) await picture('title');
    assert.deepEqual(icons(),[]);
    // 두 번째 누름은 첫 누름의 페이지 핸들러가 끝나길 기다리지 않고 바로 보낸다.
    await controls.doubleTap(pos);
    await p.evaluate(()=>__T.frames(3));
    await wait(p,()=>playing && rule.field);
    await sheetIdle(p);
    if(build==='B') await wait(p,()=>[0,1,2,3].every(i=>document.documentElement.style.getPropertyValue('--hud-icon-'+i)));
    await p.evaluate(()=>{
      FieldView.air.hold('clear');
      __T.frames(220);
      window.homeZ=player.pos.z;
    });
    await controls.walk();
    await p.evaluate(()=>__T.frames(6));
    await controls.stop();
    await p.evaluate(()=>{__T.frames(6);__draw();});
    r.field=await p.evaluate(inspect);
    r.icons=icons().length;
    assert.deepEqual(r.field.problems,[]);
    assert.equal(r.field.taps.length,2);
    assert(r.field.taps.every(t=>t.trusted && Math.abs(t.x-pos.x)<1 && Math.abs(t.y-pos.y)<1));
    assert.deepEqual(r.field.size,sizes[device]);
    assert.equal(r.field.dpr,scale);
    assert.equal(r.field.enters,1);
    assert.equal(r.field.trusted,1);
    assert(r.field.field && r.field.playing && r.field.z!==r.field.from && !r.field.errors);
    assert(r.field.visibleSlots>=4);
    if(touch) {
      const toggle=async()=>{
        await controls.tap('.hud-land');
        await p.evaluate(()=>__T.frames(3));
        return p.evaluate(inspect);
      };
      r.expanded=r.field.expanded==='true'?r.field:await toggle();
      assert.equal(r.expanded.expanded,'true');
      assert.deepEqual(r.expanded.problems,[]);
      assert.equal(r.expanded.buttons.length,14);
      r.folded=await toggle();
      assert.equal(r.folded.expanded,'false');
      assert.deepEqual(r.folded.problems,[]);
      assert.equal(r.folded.buttons.length,11);
    }
    await picture('field');
    if(build==='B') assert.equal(r.icons,4);
    await controls.workshop();
    await p.evaluate(()=>{__T.frames(25);__draw();});
    await picture('shop');
    r.shop=await p.evaluate(()=>({
      field:shop.field,neo:shop.neo,medals:[...document.querySelectorAll('[data-medal] canvas')]
        .filter(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)).length,
      overflow:document.documentElement.scrollWidth-innerWidth
    }));
    assert(r.shop.neo && r.shop.field && r.shop.overflow<=0 && r.shop.medals>0);
    if(build==='B') assert.equal(new Set(icons()).size,icons().length);
    await controls.tap('#ws-x');
    await wait(p,()=>playing && rule.field && !shop.open);
    if(['pc','touch'].includes(device)) {
      await p.evaluate(grow);
      r.before=await p.evaluate(snapshot);
      assert(r.before.runes && r.before.techniques.length>0 && r.before.stone===42);
      if(touch) {
        await controls.tap('#jn-menu');
        await controls.tap('[data-do="quit"]:visible');
      } else {
        await p.evaluate(()=>document.pointerLockElement?document.exitPointerLock():freePause());
        await wait(p,()=>!playing);
        await controls.tap('#quit-btn');
      }
      await wait(p,()=>!rule.field && !started && !startOverlay.classList.contains('hidden'));
      await p.reload({waitUntil:'domcontentloaded'});
      await wait(p,()=>typeof physReady!=='undefined' && physReady);
      r.label=await p.locator('#field-btn').textContent();
      assert.equal(r.label,'이어하기');
      await p.evaluate(()=>__seed(11));
      await controls.tap('#field-btn');
      await p.evaluate(()=>{__frame();__frame();__frame();});
      await wait(p,()=>playing && rule.field);
      r.after=await p.evaluate(snapshot);
      assert.deepEqual(r.after,r.before);
    }
    r.logs=p.logs;
    assert.deepEqual(r.logs,[]);
    console.log('PASS',stem,'DPR',scale,'double tap, walk, slots, workshop',r.label||'');
  } finally {
    r.logs=p.logs;
    save(stem+'.json',r);
    await p.context().close();s.close();
  }
}
try {
  for(const device of (process.env.DEVICES||'pc,touch,small,landscape').split(','))
    for(const build of process.env.ONLY||'AB') {
      try {await exercise(build,device);}
      catch(e) {process.exitCode=1;console.error(build,device,e.stack.slice(0,850));}
    }
} finally {await b.close();}
