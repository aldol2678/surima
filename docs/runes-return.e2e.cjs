// node docs/runes-return.e2e.cjs https://your-preview/ [native|denied|silent|blur|escape|touch]
// Pass --observe to record the unpatched baseline without enforcing the new ordering.
const assert = require('node:assert/strict');
const launch = require('./trial-browser.cjs');
async function check(url, mode, observe) {
  const browser = await launch();
  try {
    const touch = mode === 'touch', errors = [];
    const page = await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:800},
      hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(90000);
    const response = await page.goto(new URL('?runes=1',url).href);
    assert.equal(response.status(),200);
    const hash = response.headers()['x-surima-preview'] || 'local';
    const hit = (id,timeout=30000)=>page.locator(id)[touch?'tap':'click']({timeout});
    await hit('#field-btn');
    await page.waitForSelector('#rl-lab[open]');
    await page.evaluate(mode=>{
      const log = window.probe = {mode,events:[],draws:[],settings:JSON.stringify(gfx)};
      const mark = name=>log.events.push([name, Math.round(performance.now()-log.start)]);
      const original = renderer.render;
      const lock = canvas.requestPointerLock;
      canvas.requestPointerLock = function(...args) {
        mark('request');
        if (mode==='denied') return Promise.reject(new Error('Test permission denied'));
        if (mode==='silent'||mode==='blur') return;
        return lock.apply(this,args);
      };
      const initial = FieldView.field.time;
      function ready() {
        if (!log.ready && playing) {
          log.ready = locked?'locked':freeMouse?'free':'touch';
          log.drift = FieldView.field.time-initial;
          mark('control');
        }
      }
      document.addEventListener('pointerlockchange',ready);
      new MutationObserver(ready).observe(document.body,{attributes:true,attributeFilter:['class']});
      renderer.render = function(...args) {
        const field = args[0]===scene && log.start && log.draws.length<3;
        if (field) mark('draw');
        const result = original.apply(this,args);
        if (field) {
          const n=log.draws.push({playing,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
          mark('submitted'+n);
          requestAnimationFrame(()=>mark('after'+n));
        }
        return result;
      };
      function begin(){
        log.start = performance.now(); mark('action');
        if (mode==='blur') setTimeout(()=>window.dispatchEvent(new Event('blur')),100);
      }
      if (mode==='escape') document.addEventListener('keydown',begin,{capture:true,once:true});
      else document.querySelector('#rl-close').addEventListener('click',begin,{capture:true,once:true});
    },mode);
    let within15 = true;
    try {
      if(mode==='escape') await page.keyboard.press('Escape');
      else await hit('#rl-close',15000);
    } catch(err) {
      if(err.name!=='TimeoutError')throw err;
      within15=false;
    }
    await page.waitForFunction(()=>probe.events.some(([e])=>e==='after1') &&
      (probe.mode==='blur'?performance.now()-probe.start>1700:playing),null,{polling:100});
    const state=await page.evaluate(()=>({
      ...probe,field:FieldView.on,playing,active:RuneLab.active,changed:probe.settings!==JSON.stringify(gfx),
      paused:!pauseOverlay.classList.contains('hidden'),locked,freeMouse,
    }));
    console.log(JSON.stringify({hash,within15,...state,errors}));
    assert.deepEqual(errors,[]);
    assert(state.field && !state.active && !state.changed);
    assert(state.draws[0].calls>0 && state.draws[0].triangles>0);
    if(mode==='blur') {
      assert(!state.playing && state.paused && !state.ready); return;
    }
    assert(state.playing && state.ready && !state.paused);
    if(!observe) {
      assert(within15);
      assert(state.draws[0].playing);
      assert.equal(state.drift,0);
      if(mode==='denied'||mode==='silent')assert.equal(state.ready,'free');
      if(mode==='native')assert.equal(state.ready,'locked');
      if(mode==='touch')assert.equal(state.ready,'touch');
    }
  } finally { await browser.close(); }
}
check(process.argv[2],process.argv[3]||'native',process.argv.includes('--observe'))
  .catch(e=>{console.error(e);process.exitCode=1});
