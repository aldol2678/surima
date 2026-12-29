// QA_CHROMIUM=/usr/bin/chromium SHOTS=../logs/ui node docs/m45-ui.cjs
// Isolated profiles, actual HTML and controls. Any substituted slot is marked in the output.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const B=require('./invasion.bot.js'), launch=require('./trial-browser.cjs');
const out=process.env.SHOTS;if(out)fs.mkdirSync(out,{recursive:true});
const hash=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const write=(name,data)=>{if(out)fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2)+'\n');};
async function check(browser,url,touch) {
  const mode=touch?'touch':'pc',errors=[],results=[],layouts=[];
  const sizes=touch?[[390,844],[360,780],[412,915],[740,360],[844,390]]:[[1280,720],[1440,900]];
  const size=([width,height])=>({width,height});
  const p=await browser.newPage({viewport:size(sizes[0]),hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  p.setDefaultTimeout(90000);
  const go=s=>p.locator(s)[touch?'tap':'click']();
  const tap=k=>go('#cl-'+k);
  const text=k=>p.innerText('#cl-'+k);
  const pick=(k,v)=>p.selectOption('#cl-'+k,String(v));
  const shot=async name=>{if(out)await p.screenshot({path:path.join(out,mode+'-'+name+'.jpg'),quality:87,type:'jpeg'});};
  const snap=async()=>hash(await p.evaluate(()=>JSON.stringify([
    shopSave(),Journey.save(),loadout,FieldView.field.time,FieldView.field.hp,mana,
    FieldView.field.stats,run.stats,FieldView.field.drops,run.foes.map(f=>[f.id,f.hp]),localStorage,
    document.querySelector('#tr-title')?.nextElementSibling?.innerText
  ])));
  const trial=async()=>{
    await tap('start');await p.waitForSelector('#cl-edit');
    return Object.fromEntries(await Promise.all(['clock','live','summary','result','compare','events'].map(async k=>[k,await text(k)])));
  };
  const reset=async()=>{await tap('back');if(await p.isVisible('#cl-confirm'))await tap('yes');await p.waitForSelector('#rl-chain');};
  const show=async k=>{if(!await p.locator('#cl-'+k).evaluate(d=>d.open))await go('#cl-'+k+' summary');};
  async function layout(width,height) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(80);
    const row=await p.evaluate(()=>{
      const root=document.getElementById('links'),body=document.getElementById('cl-body');
      const controls=[...root.querySelectorAll('button,select,summary,canvas')].filter(q=>q.offsetWidth);
      const fixed=controls.filter(q=>q.closest('.cl-bar'));
      const visible=q=>{const b=q.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight+.01&&q.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));};
      const small=controls.filter(q=>q.offsetHeight<44||q.offsetWidth<44);
      return {overflow:Math.max(root.scrollWidth-root.clientWidth,body.scrollWidth-body.clientWidth),width:innerWidth,
        height:innerHeight,tooSmall:small.map(q=>q.id),hidden:fixed.filter(q=>!visible(q)).map(q=>q.id),controls:controls.length};
    });
    layouts.push(row);console.log(mode,'layout',row);assert.equal(row.overflow,0);assert.deepEqual(row.tooSmall,[]);assert.deepEqual(row.hidden,[]);
    await shot('layout-'+width);
  }
  try {
    await p.goto(url+'?runes=1&trial=links&p=1');await go('#field-btn');await p.waitForSelector('#cl-start');
    const initial=await snap();
    for(let n=1;n<=6;n++){
      if(n>1)await pick('preset',n);
      const expected=[31,32,17,31,42,46][n-1];
      const view=await text('live');
      assert.match(view,/예상/);
      await shot('p'+n+'-before');
      const r=await trial();await shot('p'+n+'-after');
      const balance=+r.result.match(/잔량\s*([\d.]+)/)[1];
      console.log(mode,'P'+n,r.live,balance,r.clock);assert.equal(balance,expected);
      assert.match(r.events,[/뇌우/,/252틱\s*D · 얼음 발사/,/확산 성공 · 2칸/,/다진 흙/,/결빙 성공 · 3칸/,/전도 성공 · 4칸 · 3명/][n-1]);
      if(n===1)assert.doesNotMatch(r.events,/D · 얼음 발사/);
      if(n===2){
        assert.match(r.compare,/직전 · P1[\s\S]*잔량 31[\s\S]*이번 · P2[\s\S]*잔량 32/);
        assert.match(r.compare,/4초 동안 못 맞히면/);assert.doesNotMatch(r.events,/잔흔 반응/);
      }
      if(n===4)assert.doesNotMatch(r.events,/C · 흙 발사/);
      results.push({n,view,...r});
    }
    write(mode+'-plays',results);
    await pick('preset',1);
    for(const [w,h] of sizes)await layout(w,h);
    await p.setViewportSize(size(sizes[0]));write(mode+'-layouts',layouts);
    if(!touch){
      await p.focus('#cl-map');await p.keyboard.press('ArrowRight');assert.match(await text('clock'),/9, 0/);
      await p.keyboard.press('ArrowLeft');await p.keyboard.press('Tab');
      assert.match(await p.evaluate(()=>document.activeElement.id),/^cl-/);
    }
    await tap('quick');assert.match(await text('question'),/대안 D/);
    await tap('no');assert.match(await text('guide'),/번개[\s\S]*얼음/);
    await tap('quick');await tap('yes');assert.doesNotMatch(await text('guide'),/얼음/);
    assert.match(await text('guide'),/젖음/);await shot('land');
    await tap('terrain');await tap('no');assert.equal(await p.getAttribute('#cl-terrain','aria-pressed'),'true');
    const changed=await trial();assert.match(changed.events,/젖음 → 12틱/);
    await tap('back');assert.match(await text('question'),/변경/);await tap('no');
    assert.match(await text('guide'),/젖음/);await reset();
    assert.equal(await snap(),initial);
    await go('#rl-chain');await tap('own');await show('settings');
    assert.match(await text('settings'),/룬을 장착/);assert(await p.isDisabled('#cl-start'));
    assert.equal(await p.getAttribute('#cl-chain','aria-pressed'),'false');
    assert.equal(await p.getAttribute('#cl-terrain','aria-pressed'),'false');
    await shot('empty');await reset();assert.equal(await snap(),initial);
    console.log(mode,'E01–04 E13–15 A01',initial);
    // Expose unavailable slots through the real editor without modifying inventory.
    const original=await p.evaluate(()=>{
      const slots=RuneField.slots;window.slotsBefore=slots;
      const list=slots();list[0]=null;list[1].reason='아직 잠긴 주문이에요.';
      RuneField.slots=()=>structuredClone(list);return JSON.stringify(loadout);
    });
    await go('#rl-chain');await tap('own');await show('settings');const blocked=await text('settings');
    assert.match(blocked,/공방 주문을 장착/);assert.match(blocked,/잠긴 주문/);await shot('slot-fixture');
    await reset();assert.equal(await p.evaluate(()=>{RuneField.slots=window.slotsBefore;delete window.slotsBefore;return JSON.stringify(loadout);}),original);
    // Original four field spells with teleport, arrival and circle. No loan plans.
    for(let i=0;i<4;i++){
      await go('[data-slot="'+i+'"]');await go('[data-option="7"]');await go('#rl-equip');
      assert.match(await p.innerText('#rl-message'),/장착 완료/);
    }
    await go('#rl-chain');await tap('own');await show('settings');
    await tap('chain');await pick('b-slot',1);await tap('apply');
    assert.match(await text('status'),/적용했어요/);const saved=()=>p.evaluate(()=>localStorage.getItem(ChainRules.key));
    const two=await saved();assert.equal(JSON.parse(two).config.c,null);
    const a=await trial();assert.match(a.live,/A 불 → B 물/);
    await tap('edit');await pick('b-slot',0);await tap('apply');assert.match(await text('status'),/같은 주문/);assert.equal(await saved(),two);
    await pick('b-slot',1);await pick('c-slot',0);await tap('apply');assert.match(await text('status'),/같은 주문/);assert.equal(await saved(),two);
    await pick('c-slot',2);await pick('c-when','OPEN');await pick('d-slot',3);await tap('apply');
    assert.match(await text('status'),/적용했어요/);const four=await saved();await shot('applied');
    const abc=await trial();assert.match(abc.live,/A 불 → B 물 → C 바람/);assert.doesNotMatch(abc.events,/D · /);
    await pick('preset',2);const ad=await trial();assert.match(ad.live,/A 불 → D 흙/);assert.doesNotMatch(ad.events,/B · /);
    await tap('edit');await pick('b-slot',-1);await tap('yes');
    assert.equal(await p.locator('#cl-c-slot').count(),0);assert.match(await text('status'),/B/);
    await tap('apply');assert.equal(await saved(),four);
    await reset();await go('#rl-chain');await tap('own');
    await tap('next');assert.match(await text('clock'),/6틱/);
    await tap('manual-1');await tap('pause');await p.waitForSelector('#cl-edit');
    assert.doesNotMatch(await text('events'),/C · 바람 발사/);assert.match(await text('events'),/다른 주문/);
    await tap('start');await p.waitForSelector('#cl-edit');assert.match(await text('live'),/A 불 → B 물 → C 바람/);
    if(!touch)await p.keyboard.press('Escape');else await tap('back');
    await p.waitForSelector('#rl-chain');
    assert.equal(await saved(),four);console.log(mode,'A02–05 A08 E12',hash(four));
    await go('#rl-trials');await go('[data-trial=free]');await go('#tr-links');
    const preFree=await snap();await tap('next');await tap('back');assert.equal(await snap(),preFree);
    await go('#tr-exit');await p.waitForSelector('#rl-chain');
    await p.reload();await go('#field-btn');await p.waitForSelector('#cl-start');await tap('own');
    assert.equal(await saved(),four);
    assert.equal(await p.getAttribute('#cl-chain','aria-pressed'),'true');
    assert.match(await text('guide'),/번개|바람/);
    await shot('continued');
    write(mode+'-editor',{initial,changed,slotFixture:blocked,two:JSON.parse(two).config,four:JSON.parse(four).config,a,abc,ad});
    assert.deepEqual(errors,[]);
    console.log(mode,'PASS');
  }catch(e){await shot('failure');console.error(mode,e.message.slice(0,500));throw e;}
  finally{await p.context().close();}
}
(async()=>{
 const b=await launch(),s=await B.serve({fieldOnly:true});
 try{
   console.log('Chromium',b.version(),'sha256',hash(fs.readFileSync('index.html')));
   const jobs=[true,false].filter(t=>!process.env.MODE||process.env.MODE===(t?'touch':'pc'));
   const checks=await Promise.allSettled(jobs.map(t=>check(b,s.url,t)));
   for(const r of checks)if(r.status==='rejected')throw r.reason;
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1;});
