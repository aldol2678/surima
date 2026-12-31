// 로컬의 독립된 세 출처에서 운영판 → 웹 사본 → 운영판 순으로 WS1 코드를 옮긴다.
// 실제 사용자의 저장·클립보드와 외부 네트워크를 사용하지 않는다.
import assert from 'node:assert/strict';
import { launch, profile, seed11 } from './browser.mjs';
import { release, serve, sha } from './http.mjs';
import { save, web } from './controlled.mjs';

const base=release(process.env.BASE),candidate=release(web);
const sites=await Promise.all([base,candidate,base].map(v=>serve(v)));
const b=await launch(), records=[];
const state=()=>({stone:shopSave().mats.stone,slots:shopSave().slots,journey:Journey.pack(),
  flash:Settings.get('eyes.flash'),extra:CR.unpack(SaveTravel.encode()).r});
const raw=()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('wizard-sandbox:')));
async function exchange(device) {
  const ctx=await b.newContext(profile(device));
  const p=await ctx.newPage();
  const r={device,logs:[],transfer:[]};
  records.push(r);
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>r.logs.push(e.message));
  p.on('console',m=>{if(m.type()==='error')r.logs.push(m.text());});
  const tap=selector=>device==='pc'?p.locator(selector).click():p.locator(selector).tap();
  const visit=async i=>{
    await p.goto(sites[i].url);
    await p.waitForFunction(()=>typeof physReady!=='undefined' && physReady);
    assert.equal(await p.evaluate(()=>!!document.querySelector('#web-assets')),i===1);
  };
  const exportCode=async()=>{
    await tap('#gfx-start-btn');
    await tap('[data-set="page"][data-val="save"]:visible');
    const code=await p.locator('#st-out').inputValue();
    assert(code.startsWith('WS1.'));
    return code;
  };
  try {
    await p.addInitScript(seed11);
    await p.addInitScript(()=>localStorage.setItem('wizard-sandbox:gfx:v1',JSON.stringify({v:1,preset:'low'})));
    await visit(0);
    await p.evaluate(()=>{
      shopSave().mats.stone=42;
      shopSave().slots.reverse();
      saveShop();
      Settings.set('eyes.flash',true);
      document.querySelector('[data-sheet="lite"]').click();
      const data={journey:{v:1,quests:{'meadow.first':{state:'done'}},guide:{state:'skip'},foes:{fox:7}},
        world:{v:1,seen:['-1,1','0,0','1,2']},hero:{v:1,dye:'moss'},weather:{v:1,day:9},den:{seen:true}};
      for(const [id,v] of Object.entries(data))localStorage.setItem('wizard-sandbox:'+id+':v1',JSON.stringify(v));
    });
    await visit(0);
    r.source=await p.evaluate(state);
    assert.deepEqual(r.source.slots,[4,3,2,1]);
    assert.equal(r.source.stone,42);
    assert.deepEqual(r.source.extra,{v:1,seen:['-1,1','0,0','1,2'],dye:'moss',fx:'lite',day:9,den:true});
    let code=await exportCode();
    for (const i of [1,2]) {
      await visit(i);
      await tap('#sr-transfer');
      await tap('#sr-import');
      const input=p.locator('#st-in'),apply='button[data-set="load"]';
      const before=await p.evaluate(raw);
      await input.fill(code.slice(0,-3));
      await tap(apply);await tap(apply);
      assert.deepEqual(await p.evaluate(raw),before);
      await input.fill(code);await tap(apply);
      assert.deepEqual(await p.evaluate(raw),before);
      await tap(apply);
      assert.equal(await input.inputValue(),'');
      await visit(i);
      const after=await p.evaluate(state);
      assert.deepEqual(after,r.source);
      r.transfer.push({to:i===1?'web':'field',code:sha(code),invalidRejected:true,confirmed:true,after});
      if(i===1)code=await exportCode();
    }
    await visit(0);
    assert.deepEqual(await p.evaluate(state),r.source);
    assert.deepEqual(r.logs,[]);
    console.log('PASS',device,'field → web → field, WS1, invalid, confirmation, reload, source');
  } finally {await ctx.close();}
}
try {for (const d of ['pc','touch']) await exchange(d);}
finally {
  save('transfer.json',records);
  await b.close();
  sites.forEach(s=>s.close());
}
