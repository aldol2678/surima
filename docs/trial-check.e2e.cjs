// Browser-only instrumentation. Virtual frames are advanced after field initialization.
const B=require('./invasion.bot.js'),assert=require('node:assert/strict'),fs=require('node:fs');
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const remote=process.argv[2],out=process.env.SHOTS;
const scenes=['surround','chase','pierce','chain','free'];
const dimensions=[[320,568],[360,640],[390,844],[740,360],[844,390],[1280,800],[1440,900]];
async function inspect(p) {
  const d=await p.evaluate(()=>{
    const id=k=>document.getElementById('tr-'+k),tap=k=>id(k).click();
    const choose=name=>document.querySelector('[data-trial="'+name+'"]').click();
    function pick(k,v) {id(k).value=v;id(k).dispatchEvent(new Event('change',{bubbles:true}));}
    const native=requestAnimationFrame, cancel=cancelAnimationFrame, now=performance.now();
    let index=0, time=now, pending=new Map(), shots=[], last, resets=0, frames=0;
    const create=RuneTrials.create;
    RuneTrials.create=(...args)=>{
      last=create(...args);
      const f=last.world.fire,clear=last.world.reset;
      last.world.fire=(...a)=>{shots.push(a.at(-1));return f(...a)};
      last.world.reset=()=>{resets++;clear()};
      return last;
    };
    performance.now=()=>time;
    window.requestAnimationFrame=fn=>{pending.set(--index,fn);return index};
    window.cancelAnimationFrame=i=>{if(i<0)pending.delete(i);else cancel(i)};
    const next=ms=>{time+=ms;const q=[...pending.values()];pending.clear();for(const f of q)f(time);frames++};
    function check(ok,msg){if(!ok)throw Error(msg)}
    function clean(){
      check(!pending.size && !last.world.shots.length && !last.world.marks.length &&
        !last.world.areas.length && !last.fx.length && last.done,'uncleared run');
    }
    const checks={};
    try {
      check(document.querySelector('#rl-foes').options.length===5,'layouts');
      for(let i=0;i<5;i++){
        document.querySelector('#rl-foes').value=i;document.querySelector('#rl-sim').click();
        for(let n=0;n<70;n++)next(100);
        check(document.querySelector('#rl-pause').disabled,'lab practice');
      }
      checks.labLayouts=5;
      document.querySelector('#rl-sim').click();
      document.querySelector('#rl-trials').click();choose('chain');
      const before=id('guide').textContent;
      id('map').dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:5}));
      check(before===id('guide').textContent,'cancelled aim');
      pick('axis1',7);tap('slotB');pick('axis0',5);pick('axis1',7);pick('gap',300);
      const start=id('start');
      start.click();start.click();
      check(pending.size===1,'duplicate start');
      next(100);tap('pause');const paused=last.tick;
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));next(7000);
      check(last.tick===paused && !pending.size,'pause');
      delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
      tap('pause');next(20);check(last.tick>paused,'resume');
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));const hidden=last.tick;next(5000);
      check(last.tick===hidden && id('pause').textContent==='재개','auto pause');
      delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
      tap('edit');next(10000);clean();
      check(shots.join()==='A','B after edit');checks.cancel=shots.slice();
      tap('start');tap('back');next(5000);clean();
      choose('chain');pick('gap',60);
      const records=[];
      for(const mode of ['normal','slow','single','switch']){
        if(mode==='slow')tap('rate');
        if(mode==='single'){
          tap('next');check(last.tick===6,'six ticks');
          while(!last.done)tap('next');
        } else {
          tap('start');
          if(mode==='switch'){next(25);tap('rate');next(50);tap('rate');}
          for(let i=0;i<300&&!last.done;i++)next(100);
        }
        clean();check(last.result.win,'chain win');
        records.push(JSON.stringify(last.result));
        if(mode!=='switch')tap('edit');
        if(mode==='slow')tap('rate');
      }
      check(new Set(records).size===1,'speed changes verdict');
      checks.playback={modes:records.length,damage:last.result.damage,first:last.result.firstTick};
      tap('back');choose('free');
      pick('count',32);pick('axis1',4);pick('axis3',4);pick('casts',2);tap('slotB');pick('axis0',1);
      let same=null;
      for(let n=0;n<=10;n++){
        tap(n?'retry':'start');
        for(let i=0;i<100 && !last.done;i++)next(100);
        clean();const score=JSON.stringify(last.result);
        check(!same || same===score,'replay changed');same=score;
      }
      checks.restarts={retries:10,targets:last.foes.length,frames,resets,raf:pending.size,fx:last.fx.length,
        shots:last.world.shots.length,marks:last.world.marks.length,areas:last.world.areas.length};
      tap('edit');pick('profile','giant');tap('start');next(8000);
      check(last.result.push===0 && last.result.slow===0,'boss control resistance');
      check(id('result').textContent.includes('다른 조건'),'comparison');
      checks.giant=last.result.damage;
      tap('back');choose('chain');tap('start');next(10);
      document.getElementById('rl-lab').dispatchEvent(new Event('cancel',{cancelable:true}));
      next(5000);clean();checks.escape=true;
    } finally {
      delete performance.now;window.requestAnimationFrame=native;window.cancelAnimationFrame=cancel;RuneTrials.create=create;
    }
    return checks;
  });
  console.log('lifecycle',JSON.stringify(d));
  await p.click('#tr-exit');await p.waitForSelector('#rl-trials');
  await p.click('#rl-pause');
  for(let i=0;i<3;i++){await p.waitForTimeout(800);console.log('lab resume',await p.innerText('#rl-pause'),await p.innerText('#rl-score'))}
  await p.waitForSelector('#rl-pause:disabled');
  await p.click('#rl-trials');await p.click('[data-trial=chain]');
  await p.selectOption('#tr-gap','300');
  await p.click('#tr-start');await p.goBack();await p.waitForSelector('#rl-trials');
  await p.waitForTimeout(5100);
  assert.equal(await p.locator('#tr-result,#tr-map').count(),0);
  assert(await p.evaluate(()=>RuneLab.active && !document.pointerLockElement));
  console.log('history and practice resume PASS');
  await p.click('#rl-trials');
}
async function layout(p){
  const rows=[];
  for(const [width,height] of dimensions) {
    await p.setViewportSize({width,height});await p.waitForTimeout(100);
    for(const scene of scenes){
      await p.locator('[data-trial='+scene+']').click();
      if(scene==='chain'){
        await p.click('#tr-slotB');await p.locator('#tr-map').focus();await p.keyboard.press('ArrowRight');
        assert.match(await p.innerText('#tr-guide'),/10, 0/);
        await p.setViewportSize({width:height,height:width});await p.waitForTimeout(80);
        await p.setViewportSize({width,height});await p.waitForTimeout(100);
        assert.match(await p.innerText('#tr-guide'),/10, 0/);
        assert.equal(await p.getAttribute('#tr-slotB','aria-pressed'),'true');
        if(out)await p.screenshot({path:out+'/layout-'+width+'.png'});
        await p.locator('#tr-map').focus();await p.keyboard.press('ArrowLeft');
      }
      const status=await p.evaluate(()=>{
        const q=document.querySelector('#trials'), go=q.querySelector('#tr-start');
        go.focus({preventScroll:true});
        const buttons=[...q.querySelectorAll('button,#tr-gap,#tr-map')].filter(b=>b.offsetWidth);
        const issues=buttons.flatMap(b=>{
          const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return (r.top<0||r.bottom>innerHeight+.5||r.height<44||r.width<44||!b.contains(hit))?[b.id,Math.round(r.bottom),Math.round(r.width),Math.round(r.height)]:[];
        });
        return {overflow:q.scrollWidth-q.clientWidth,focus:document.activeElement===go,issues};
      });
      rows.push({width,height,scene,...status});
      if(status.overflow||!status.focus||status.issues.length)console.log('layout issue',width,scene,status);
      await p.click('#tr-back');
    }
    console.log('viewport',width,height,'checked');
  }
  if(out)fs.writeFileSync(out+'/layouts.json',JSON.stringify(rows,null,2));
  assert(rows.every(r=>!r.overflow&&r.focus&&!r.issues.length));
}
(async()=>{
  if(remote)assert.equal(remote,'https://surima-m34-trials-preview.aldol-lab.workers.dev');
  const b=await require('./trial-browser.cjs')(),srv=remote?null:await B.serve({fieldOnly:true});
  const base=remote?remote+'/':srv.url;
  try{
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
    p.setDefaultTimeout(45000);
    const expected=sha(fs.readFileSync('index.html'));
    for(const scene of ['invalid',...scenes,null]){
      const res=await p.goto(base+(scene?'?runes=1&trial='+scene:''),{timeout:60000});
      assert.equal(res.status(),200);assert.equal(new URL(res.url()).origin,new URL(base).origin);
      const hash=await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(location.href)).arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join(''));
      assert.equal(hash,expected);
      await p.tap('#field-btn');
      if(!scene){
        await p.waitForFunction(()=>playing&&started&&FieldView.on&&!RuneLab.active);
      } else if(scene==='invalid'){
        await p.waitForSelector('#rl-trials');
        await inspect(p);await layout(p);
      } else {
        await p.waitForSelector('#tr-map');
        assert.equal(await p.innerText('#tr-title'),await p.evaluate(id=>RuneTrials.scenes[id].title,scene));
      }
      console.log(scene||'field',hash,'PASS');
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();srv?.close();}
})().catch(e=>{console.error(e.message.slice(0,500),e.stack.split('\n').filter(s=>s.includes(' at ')).slice(-5));process.exitCode=1});
