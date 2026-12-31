// BASE=../field-base OUT=... N=20 node docs/w1-qa/bench.mjs
import { appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { release, serve } from './http.mjs';
import { inputs, launch, profile, seed11, sizes } from './browser.mjs';
import { pcEntryProbe } from './pc-entry.mjs';
import { observe, sample } from './observe.mjs';
import { checkResponses, trace, totals } from './network.mjs';
const require = createRequire(import.meta.url);
const save = require('../../workshop-rules.js').fresh();
save.mats.stone = 42;
const {BASE, WEB='dist/web', OUT, N='1', DEVICES='pc,touch', CASES='new,resume', ONLY, CACHE='both', PRESET, FROM='1', POLICY='matched', ENCODING='gzip'} = process.env;
assert(['matched','no-store'].includes(POLICY));
assert(!ONLY || ONLY==='A' || ONLY==='B');
assert(!PRESET || ['low','medium','high'].includes(PRESET));
assert(Number.isSafeInteger(+N) && +N>=1 && Number.isSafeInteger(+FROM) && +FROM>=1);
assert(BASE && OUT && !existsSync(OUT), 'Set BASE to a clean field worktree and OUT to a new .jsonl file');
const revision = path => execFileSync('git',['-C',path,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const pcEntry = process.env.PC_ENTRY === '1';
if (pcEntry) assert(DEVICES === 'pc' && existsSync(BASE + '/dist/web/manifest.json'), 'PC_ENTRY requires DEVICES=pc and a previous web build');
const reference = pcEntry ? BASE + '/dist/web' : BASE;
const builds = {};
const bandwidth = {offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:375000};
for (const key of ONLY ? [ONLY] : ['A','B']) {
  const build = release(key === 'A' ? reference : WEB,ENCODING);
  const server = await serve(build,{noStore:POLICY==='no-store'});
  builds[key] = {server, html:build.html, sha:revision(key === 'A' ? BASE : '.')};
}
async function visit(ctx, build, row) {
  row.startUTC=new Date().toISOString();
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  const {server} = build;
  const offset = server.responses.length;
  const requests = await trace(cdp,server);
  await cdp.send('Network.emulateNetworkConditions', bandwidth);
  await page.addInitScript(seed11);
  await page.addInitScript(observe,{save:row.adventure === 'resume' ? save : null, preset:PRESET});
  if (pcEntry) await page.addInitScript(pcEntryProbe);
  const events = Object.fromEntries(['button','playing','moved','cast','workshop'].map(e=>[e,Promise.withResolvers()]));
  await page.exposeFunction('w1Signal', raw => {
    const {event,data} = JSON.parse(raw);
    if (process.env.VERBOSE) console.log(new Date().toISOString(), event, data);
    events[event].resolve(data);
  });
  async function wait(event) {
    let timeout;
    const fail = new Promise((_,reject) => {timeout = setTimeout(() => reject(Error('timeout '+event)), 120000);});
    try { return await Promise.race([events[event].promise,fail]); } finally { clearTimeout(timeout); }
  }
  const controls = inputs(page,cdp,row.device);
  row.errors = [];
  page.on('pageerror', e => {
    if(process.env.VERBOSE) console.error(e.message.slice(0,200));
    row.errors.push(e.message.slice(0,200));
  });
  page.on('console', msg => {if (msg.type()==='error') row.errors.push(msg.text().slice(0,200));});
  page.setDefaultTimeout(120000);
  try {
    await page.goto(server.url, {waitUntil:'commit'});
    const point = await wait('button');
    const js = cdp.send('Performance.getMetrics');
    await controls.tap('#field-btn',point);
    const joy = await wait('playing');
    await controls.walk(1,joy);
    await wait('moved');
    const ten = delay(10000);
    await controls.stop();
    await controls.cast();
    await wait('cast');
    await ten;
    // 핸들러를 거치는 공방 진입은 DOM 버튼 사용. 첫 조작과 시전은 위에서 실제 키·터치로만 보낸다.
    await page.evaluate(() => {
      function click(selector) {
        const button = [...document.querySelectorAll(selector)].find(b=>b.offsetWidth && !b.disabled);
        if (!button) throw Error(selector+' is unavailable');
        button.click();
      }
      const shop = () => click('#shop-pause-btn');
      if (IS_TOUCH) {
        click('#jn-menu');
        click('[data-do="shop"]');
      } else if (document.pointerLockElement) {
        document.addEventListener('pointerlockchange',shop,{once:true});
        document.exitPointerLock();
      } else { freePause(); shop(); }
    });
    await wait('workshop');
    // 'networkidle'은 첫 탐색 중 이미 발생한다. 공방 진입과 같은 작업에서 시작된 요청도 끝까지 센다.
    await page.waitForFunction(() => Music.playing() === 'workshop' && !SurimaSheets.report().loading, null, {polling:100});
    const metrics = (await js).metrics;
    const navigation = metrics.find(v=>v.name==='NavigationStart').value;
    row.script = Math.round(1000 * metrics.find(v=>v.name==='ScriptDuration').value);
    const m = row.measure = await page.evaluate(sample);
    // 기준판이 공방 음악 직후에 추가로 시작하는 전투 음악 등도 끝까지 관찰한다.
    const deadline = Date.now()+45000;
    do {
      const n=requests().length;
      await delay(500);
      if (requests().length===n && requests().every(q=>q.end!=null)) break;
    } while (Date.now()<deadline);
    row.requests = requests(navigation);
    row.responses = server.responses.slice(offset);
    const at = time => totals(row.requests,time);
    row.transfer = {move:at(m.moved), ten:at(m.moved+10000), cast:at(m.castRender), shop:at(m.workshop), end:at(m.end)};
    if (pcEntry) {
      assert.equal(m.pcEntry.early,0);
      for (const [frame,time] of [[m.pcEntry.move,m.moved],[m.pcEntry.cast,m.castRender]]) {
        assert(frame.calls > 0 && frame.triangles > 0);
        assert(frame.start <= time && time <= frame.submitted && frame.submitted <= frame.finished);
      }
    }
    assert.equal(m.label, row.adventure === 'new' ? '새로운 모험' : '이어하기');
    assert(m.fcp && m.physReady && m.trusted && m.clicks === 1 && m.enters === 1);
    assert(row.device==='pc' ? ['locked','free'].includes(m.control) : m.control==='touch');
    assert(!m.hidden && Math.hypot(m.seen[0]-m.from[0],m.seen[1]-m.from[1])>0.001);
    assert.deepEqual(m.size,sizes[row.device]);
    if(row.adventure==='resume') assert.equal(m.save,42);
    assert(m.castDown && m.shopOpen && m.shopMusic && m.audio.music==='workshop');
    assert.equal(m.preset,PRESET || (row.device==='pc'?'high':'medium'));
    assert(m.moved >= m.applied && m.applied >= m.input && m.input >= m.playing && m.playing >= m.begin);
    assert(m.spent > 0 && m.launch >= m.release && m.castRender >= m.launch);
    assert.equal(m.audio.state,'running');
    assert(!m.audio.mute && !m.sheets.errors && !m.sheets.faults && !m.error);
    assert(!row.transfer.shop.errors && row.requests.every(q=>q.end!=null && !q.error && q.status<400));
    checkResponses(row.requests,row.responses);
    assert.deepEqual(row.errors,[]);
    row.status = 'PASS';
  } catch(e) {
    row.status = 'FAIL';
    process.exitCode = 1;
    row.reason = e.message.slice(0,500);
    row.measure ??= await page.evaluate(() => ({
      ...window.w1, error:document.getElementById('error-box')?.textContent,
      state: [typeof playing!=='undefined' && playing, document.body.className]
    })).catch(()=>null);
    row.requests ??= requests();
    row.responses ??= server.responses.slice(offset);
  } finally {
    appendFileSync(OUT,JSON.stringify(row)+'\n');
    console.log(new Date().toISOString(),row.device,row.adventure,row.round,row.order,row.build,row.cache,row.status,
      row.reason || [row.measure.moved,row.transfer.move.body,row.measure.castRender-row.measure.release]);
    await page.close();
  }
}
const browser = await launch();
try {
  for (let round=+FROM;round<+FROM + +N;round++) for (const device of DEVICES.split(',')) for (const adventure of CASES.split(',')) {
    const order = round % 2 ? 'AB' : 'BA';
    for (const key of order) {
      const build = builds[key];
      if (!build) continue;
      const ctx = await browser.newContext(profile(device));
      try {
        const common = {round,device,adventure,order,build:key,sha:build.sha,html:build.html,
          chromium:browser.version(),node:process.version,seed:11,bandwidth,policy:POLICY,encoding:ENCODING};
        await visit(ctx,build,{...common,cache:'cold'});
        if (CACHE === 'both') {
          // 같은 프로필의 HTTP 캐시는 유지하고, 시험 저장만 같은 시점으로 되돌린다.
          const page = await ctx.newPage(), session = await ctx.newCDPSession(page);
          await session.send('Storage.clearDataForOrigin',{origin:new URL(build.server.url).origin,storageTypes:'local_storage'});
          await page.close();
          await visit(ctx,build,{...common,cache:'warm'});
        }
      } finally { await ctx.close(); }
    }
  }
} finally {
  await browser.close();
  for (const b of Object.values(builds)) b.server.close();
}
