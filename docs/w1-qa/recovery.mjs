// WASM 실패, 버전 교체와 단일 HTML 복구. 서로 다른 원본은 모두 로컬 메모리에서만 제공한다.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stage } from '../../tools/stage-web.mjs';
import sharp from 'sharp';
import { entry, release, serve, sha } from './http.mjs';
import { launch, profile, seed11 } from './browser.mjs';
import { manifest, save, sheetIdle, sheetState, web } from './controlled.mjs';

const require = createRequire(import.meta.url);
const shop = require('../../workshop-rules.js').fresh();
shop.mats.stone = 42;
const storage = {
  'wizard-sandbox:workshop:v1': JSON.stringify(shop),
  'wizard-sandbox:journey:v1': JSON.stringify({v:1,guide:{state:'skip'},foes:{fox:7}})
};
const state = url => ({cookies:[],origins:[{origin:new URL(url).origin,
  localStorage:Object.entries(storage).map(([name,value])=>({name,value}))}]});
const webBuild = release(web);
const single = release('.');
assert.equal(single.html,manifest.source.sha256);
const ready = p => p.waitForFunction(()=> typeof physReady !== 'undefined' && physReady &&
  !document.querySelector('#field-btn').disabled,null,{polling:50});
async function verifySave(p) {
  const values = await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(storage));
  assert.deepEqual(values, storage);
  return sha(JSON.stringify(values));
}

async function recover(b, type) {
  let blocked = true;
  const s = await serve(webBuild,{fault({name,res,file}) {
    if (!blocked || name !== manifest.wasm) return;
    const headers = {'Content-Type':'application/wasm','Cache-Control':'public, max-age=31536000, immutable'};
    if (type === '404') { res.writeHead(404); res.end(); }
    if (type === 'mime') { res.writeHead(200,{...headers,'Content-Type':'text/html'}); res.end(file.raw); }
    if (type === 'html') { res.writeHead(200,{...headers,'Content-Type':'text/html'}); res.end('<html>fallback</html>'); }
    if (type === 'corrupt') { res.writeHead(200,headers); res.end(file.raw.subarray(0,128)); }
    // timeout은 소켓을 열어 둔다. 앱의 자체 제한 시간으로 빠져나와야 한다.
    return true;
  }});
  const ctx = await b.newContext({...profile('touch'), storageState:state(s.url)});
  try {
    const p = await ctx.newPage(), logs=[], errors=[];
    p.setDefaultTimeout(90000);
    p.on('console',m=>{if(m.type()==='error') logs.push(m.text().replaceAll(s.url,'/').slice(0,240));});
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(seed11);
    await p.goto(s.url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!document.querySelector('#phys-fail').classList.contains('hidden'),null,{polling:100});
    const blockedState = await p.evaluate(()=>({
      playing, started, physReady, disabled:document.getElementById('field-btn').disabled,
      code:document.getElementById('phys-fail-code').textContent.slice(0,160),
      retry:document.activeElement.id
    }));
    assert(!blockedState.physReady && !blockedState.playing && !blockedState.started && blockedState.disabled);
    assert.equal(blockedState.retry,'phys-fail-btn');
    const before = await verifySave(p);
    blocked = false;
    await Promise.all([p.waitForEvent('domcontentloaded'),p.tap('#phys-fail-btn')]);
    await ready(p);
    const label = await p.locator('#field-btn').textContent();
    assert.equal(label,'이어하기');
    const after = await verifySave(p);
    const requests = s.log.filter(f=>f===manifest.wasm).length;
    assert.equal(requests,2);
    assert.deepEqual(errors,[]);
    return {type,blockedState,before,after,label,requests,logs,errors};
  } finally { await ctx.close(); s.close(); }
}

// WebP RIFF의 확장 청크를 이용해 픽셀은 같지만 해시가 다른 다음 버전의 시험용 자산을 만든다.
async function nextRelease() {
  const m = structuredClone(manifest), files = new Map(webBuild.files);
  const key = 'fire-charge', old = m.sheets[key][1];
  const original = files.get(old).raw;
  const data = Buffer.concat([original,Buffer.from([81,65,48,49,4,0,0,0,87,49,66,50])]);
  data.writeUInt32LE(data.length-8,4);
  const id = sha(data), path = 'assets/sheets/'+id+'.webp';
  assert.notEqual(path,old);
  const pixels = bytes=>sharp(bytes).raw().toBuffer();
  assert((await pixels(original)).equals(await pixels(data)));
  m.sheets[key][1]=path;
  delete m.files[old];
  m.files[path]={bytes:data.length,sha256:id};
  files.delete(old);
  files.set(path,entry(path,data));
  let html = files.get('index.html').raw.toString().replaceAll(old,path);
  const unhashed = html.replace(/<script type="application\/json" id="web-assets">[^<]+<\/script>\n  /,'');
  m.version=sha(unhashed+JSON.stringify(m.music)+readFileSync(join(web,'_headers'),'utf8'));
  html=html.replace(manifest.version,m.version);
  m.html={bytes:Buffer.byteLength(html),sha256:sha(html)};
  files.set('index.html',entry('index.html',Buffer.from(html)));
  files.set('manifest.json',entry('manifest.json',Buffer.from(JSON.stringify(m))));
  return {web:true, files, html:m.html.sha256, path, old, version:m.version};
}

function staged(current,keep,out,rollback=false) {
  const paths=stage({current,keep,out,rollback});
  const result=release(out);
  for(const name of paths) result.files.set(name,entry(name,readFileSync(join(out,name))));
  for(const name of Object.keys(manifest.music)) {
    const data=readFileSync(join(out,name));
    assert(data.equals(readFileSync(name)));
    result.files.set(name,entry(name,data));
  }
  return result;
}

async function replaceAndRollback(b) {
  const next = await nextRelease();
  assert(!next.files.has(next.old) && !webBuild.files.has(next.path));
  const root=mkdtempSync('dist/tab-test-'), source=join(root,'source');
  for (const [name,{raw}] of next.files) {
    const file=join(source,name);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,raw);
  }
  writeFileSync(join(source,'_headers'),readFileSync(join(web,'_headers')));
  const update=staged(source,[web],join(root,'update'));
  const restore=staged(web,[source],join(root,'restore'),true);
  assert.equal(restore.html,single.html);
  assert.equal(update.html,next.html);
  const s = await serve(webBuild);
  const ctx = await b.newContext({...profile('touch'),storageState:state(s.url)});
  const errors = [], versions=[];
  try {
    async function tab(expected) {
      const p = await ctx.newPage();
      p.setDefaultTimeout(90000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
      await p.addInitScript(seed11);
      const res = await p.goto(s.url,{waitUntil:'domcontentloaded'});
      assert.equal(res.headers()['cache-control'],'no-cache');
      await ready(p);
      await verifySave(p);
      const observed = await p.evaluate(()=>({
        version:JSON.parse(document.getElementById('web-assets')?.textContent || 'null')?.version ?? null,
        sheets:SurimaSheets.report().available, web:WebAssets.enabled, label:document.getElementById('field-btn').textContent
      }));
      assert.deepEqual(observed,{version:expected,sheets:234,web:!!expected,label:'이어하기'});
      versions.push(observed);
      return p;
    }
    async function request(p,expected) {
      await p.bringToFront();
      const from = s.log.length;
      await p.evaluate(()=>SurimaSheets.equip([{prop:'fire',form:'bolt'}]));
      await sheetIdle(p);
      const report = await sheetState(p);
      assert.equal(report.errors+report.faults,0);
      assert(report.ready.includes('fire-charge'));
      const actual=s.log.slice(from).filter(path=>[next.old,next.path].includes(path));
      assert.deepEqual(actual,[expected]);
      return actual[0];
    }
    const oldTab=await tab(manifest.version);
    s.use(update);
    const newTab=await tab(next.version);
    const oldDuringNew = await request(oldTab,next.old);
    s.use(restore);
    const newAfterRollback = await request(newTab,next.path);
    const restored = await tab(null);
    const disabled = await restored.evaluate(()=>!WebAssets.enabled && !document.querySelector('#web-assets'));
    assert(disabled);
    const recovered = await verifySave(restored);
    assert.deepEqual(errors,[]);
    return {versions,oldDuringNew,newAfterRollback,rollback:single.html,recovered,errors,requests:s.log};
  } finally { await ctx.close(); s.close(); rmSync(root,{recursive:true,force:true}); }
}

const b=await launch(), results={faults:[]};
try {
  for(const type of ['404','mime','html','corrupt','timeout']) {
    results.faults.push(await recover(b,type));
    save('recovery.json',results);
    console.log('PASS WASM',type,'button retry, save intact');
  }
  results.tabs=await replaceAndRollback(b);
  save('recovery.json',results);
  console.log('PASS retained hashes across two tabs, rollback to same-commit single HTML');
} finally { await b.close(); }
