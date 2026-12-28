// Play with real clicks/taps and wall time. Do not drive the engine or replace remote bytes.
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const B=require('./invasion.bot.js');
const hash=b=>createHash('sha256').update(b).digest('hex');
const expected=hash(fs.readFileSync('index.html')), remote=process.argv[2], out=process.env.SHOTS;
const scenes=['surround','chase','pierce','chain','free'];
const log=(...args)=>console.log(...args);
const snapshot=()=>JSON.stringify({
  shop:shopSave(),journey:Journey.save(),mana,loadout,storage:{...localStorage},hp:FieldView.field.hp,
  time:FieldView.field.time,drops:FieldView.field.drops,stats:FieldView.field.stats,kills:run.stats,
  foes:run.foes.map(f=>[f.id,f.hp,f.dead]),ledger:document.querySelector('#rl-record').innerHTML
});
async function exercise(b,base,touch){
  const type=touch?'touch':'pc',width=touch?390:1280,height=touch?844:800;
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
  p.setDefaultTimeout(30000);
  const errors=[];
  p.on('response',r=>{if(r.status()>=400)log(type,'HTTP',r.url().slice(0,100),r.status())});
  p.on('pageerror',e=>{errors.push(e.message);log(type,'pageerror',e.message)});
  const click=(s,o={})=>p.locator(s)[touch?'tap':'click'](o);
  const select=(id,v)=>p.selectOption('#tr-'+id,String(v));
  const shot=async id=>{if(out)await p.screenshot({path:out+'/'+type+'-'+id+'.png'})};
  async function open(){
    const res=await p.goto(base+'?runes=1',{timeout:60000});
    assert.equal(res.status(),200);assert.equal(new URL(res.url()).origin,new URL(base).origin);
    const bytes=await p.evaluate(async()=>{
      const response=await fetch(location.href,{cache:'no-store'});
      if(!response.ok)throw Error(String(response.status));
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
    });
    assert.equal(bytes,expected);log(type,'HTML',expected);
    await click('#field-btn');await p.waitForSelector('#rl-lab[open]');
  }
  await open();
  if(!touch){
    await click('[data-option="7"]');await click('#rl-equip');
    await open();assert.deepEqual(await p.evaluate(()=>loadout[0].runes),[7,0,4]);
  }
  const before=await p.evaluate(snapshot);
  await click('#rl-trials');await shot('list');
  for(const [i,scene] of scenes.entries()){
    await click('[data-trial="'+scene+'"]');
    const expand=async()=>{if(!await p.locator('#tr-setup').evaluate(e=>e.open))await click('#tr-setup summary')};
    const collapse=async()=>{if(touch && await p.locator('#tr-setup').evaluate(e=>e.open))await click('#tr-setup summary')};
    await expand();
    for(const [axis,v] of [[0,0],[1,[2,0,0,7,4][i]],[2,[0,3,0,0,0][i]],[3,[4,3,0,0,4][i]]])await select('axis'+axis,v);
    if(scene==='free'){
      await select('count',32);await select('speed',0);await select('casts',2);
      await select('mark',1);await select('weather',1);
    }
    await collapse();
    const aim=async x=>{
      const r=await p.locator('#tr-map').boundingBox();
      const scale=Math.min(r.width/24,r.height/11);
      await click('#tr-map',{position:{x:r.width/2+(x-5)*scale-1,y:r.height/2-1}});
    };
    await aim(scene==='pierce'?5:9);
    if(i>=3){
      await click('#tr-slotB');await expand();await select('axis0',i===3?5:1);
      await select('axis1',i===3?7:4);await select('axis3',4);await collapse();
      await select('gap',60);await aim(9);
    }
    await shot(scene+'-edit');
    await click('#tr-start');await p.waitForSelector('#tr-pause');
    await shot(scene+'-run');
    await p.waitForSelector('#tr-result');
    const verdict=()=>p.locator('#tr-result strong').innerText();
    const stats=()=>p.locator('.tr-stats').innerText();
    assert.equal(await verdict(),i===4?'측정 완료':'성공',scene+' '+await p.locator('#tr-result').innerText());
    const first=await stats();
    if(i===3)assert.match(await p.locator('#tr-result').innerText(),/열충격/);
    await shot(scene+'-result');await click('#tr-retry');await p.waitForSelector('#tr-result');
    assert.equal(await stats(),first);
    assert.match(await p.locator('#tr-result').innerText(),/같은 조건 · 직전 대비 피해 0/);
    log(type,scene,'repeated',await verdict(),first.replaceAll('\n',' '));
    if(i<4){
      await click('#tr-edit');
      if(i===0){await select('axis1',3);}
      if(i===1){await select('axis2',4);}
      if(i===2){await select('axis2',6);await select('charge',.89);}
      if(i===3){await collapse();await select('gap',300);}
      await collapse();await click('#tr-start');await p.waitForSelector('#tr-result');
      assert.equal(await verdict(),'실패');
      const tip=await p.locator('.tr-tip').innerText();
      assert.match(tip,[/뒤쪽/,/젖음/,/90%/,/사라졌/][i]);
      await click('#tr-result summary');await shot(scene+'-miss');
      log(type,scene,'실패',tip);
    }
    await click('#tr-back');
    assert.equal(await p.locator('[data-trial]').count(),5);
    assert.equal(await p.evaluate(snapshot),before);
  }
  await shot('complete');
  await click('#tr-exit');await p.waitForSelector('#rl-trials');
  assert.equal(await p.evaluate(snapshot),before);
  assert.deepEqual(errors,[]);
  log(type,'PASS save/field',hash(before),touch?'fresh':'equipped','no errors');
  await p.context().close();
}
(async()=>{
  if(remote)assert.equal(remote,'https://surima-m34-trials-preview.aldol-lab.workers.dev');
  const b=await require('./trial-browser.cjs')(),srv=remote?null:await B.serve({fieldOnly:true});
  try {
    const all=await Promise.allSettled([true,false].map(t=>exercise(b,remote?remote+'/':srv.url,t)));
    for(const r of all)if(r.status==='rejected'){console.error(String(r.reason).slice(0,800),r.reason.stack.split('\n').filter(x=>x.includes(' at ')).slice(-4));process.exitCode=1;}
  }finally{await b.close();srv?.close();}
})();
