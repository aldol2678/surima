// 두 개의 이전 응답을 늦추고 실제 공방 장착 경로와 장면 전환을 거친다.
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { release, serve } from './http.mjs';
import { open, enter, manifest, save, sheetIdle, sheetState, web } from './controlled.mjs';

const path = key => manifest.sheets[key][1];
const delayed = new Map();
const hold = key => delayed.set(path(key),Promise.withResolvers());
const s = await serve(release(web), {fault({res,name,file}) {
  if (!delayed.has(name)) return;
  delayed.get(name).resolve(() => {
    res.writeHead(200,file.headers); res.end(file.body);
    delayed.delete(name);
  });
  return true;
}});
const b=await launch();
try {
  const p=await open(b,s);
  hold('fire-charge');
  await enter(p);
  const send = await delayed.get(path('fire-charge')).promise;
  const before=await sheetState(p);
  const names=['lightning','ice','steam','lava'];
  await p.evaluate(names => {
    const shop=shopSave();
    for(const [i,prop] of names.entries()) {
      Object.assign(CR.find(shop,shop.slots[i]),{prop,form:'bolt',path:null,end:null});
    }
    for (let i=0;i<6;i++) syncLoadout();
  },names);
  send();
  await sheetIdle(p);
  const after=await sheetState(p);
  assert.deepEqual(after.equipped,names.flatMap(n=>['charge','bolt','hit'].map(part=>n+'-'+part)));
  assert(after.equipped.every(k=>after.ready.includes(k)));
  assert(!after.ready.includes('fire-charge'));
  const requests=s.log.filter(n=>n.startsWith('assets/sheets/'));
  assert.equal(requests.length,24);
  assert.equal(new Set(requests).size,requests.length);
  hold('cloud-charge');
  await p.evaluate(() => {
    const shop=shopSave();
    Object.assign(CR.find(shop,shop.slots[0]),{prop:'cloud',form:'bolt'});
    syncLoadout();
  });
  const finish=await delayed.get(path('cloud-charge')).promise;
  await p.evaluate(()=>leaveInvasion());
  finish();
  await sheetIdle(p);
  const left=await sheetState(p);
  assert.deepEqual(left.equipped,[]);
  assert.deepEqual(left.active,[]);
  assert(!left.ready.includes('cloud-charge'));
  assert.equal(left.faults+left.errors,0);
  assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror:')),[]);
  save('race.json',{before,after,left,requests:requests.length,unique:new Set(requests).size,logs:p.logs});
  console.log('PASS 4+4 slots, pending switch, scene exit', requests.length);
} finally { await b.close(); s.close(); }
