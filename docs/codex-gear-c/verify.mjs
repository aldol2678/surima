// Node >=22.18. 기준 자료와 구버전 예제만 확인한다. 본편 v5 수용 시험은 별도다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const json = name => JSON.parse(read(name));
const c = json('contract.json'), t = json('../../src/equipment.json');
const old = json('legacy-v4.json'), keys = Object.keys(c.slots);
const data = json('../../src/growth.json');
const W = createRequire(import.meta.url)('../../workshop-rules.js');
const byId = new Map(t.items.map(x => [x.id, x]));
const baseline = process.argv.includes('--baseline');
const outputCodes = process.argv.includes('--codes');
const R = baseline ? (await import('../../src/growth-rules.ts')).default.create(data,t) : undefined;
assert.deepEqual(keys.sort(), ['boots','charm','gloves','offhand','robe','staff']);
assert.deepEqual(c.slots,t.slots);
assert.equal(byId.size,39);
assert.deepEqual(['standard','magic','relic'].map(f => t.items.filter(i => i.family === f).length),[24,6,9]);
assert.ok(t.items.every(i => keys.includes(i.slot)));
assert.equal(c.forge.length,21);
assert.deepEqual([c.unitsPerQ,c.statCapUnits,c.successBP],[4,64,10000]);
assert.equal(t.gearCapQ * 4,c.statCapUnits);
const levels = [1,2,7,15,17,20,21,22,23,24,25,27,29,31,33,35,37,39,41,43,45];
let gold=0, stones=0;
for (const [rank,f] of c.forge.entries()) {
  const [price,count] = rank<=3 ? [[0,30,60,120][rank],0] : rank<=5 ? [120,1] :
    rank<=10 ? [200,2] : rank<=15 ? [400,4] : rank<=19 ? [650,6] : [1150,10];
  gold+=price;
  stones+=count;
  const units=Math.min(rank,3)*4+Math.max(0,rank-3);
  assert.deepEqual(f,{rank,level:levels[rank],gold:price,totalGold:gold,stones:count,totalStones:stones,
    units,totalQ:units/4,success:1});
}
assert.deepEqual([gold,stones,gold*6,stones*6,(gold-c.forge[3].totalGold)*6],[7200,66,43200,396,41940]);
assert.equal((t.grades.find(g=>g.id==='rare').mainQ*4 + c.forge[20].units)*
  data.attributes.find(a=>a.key==='armor').step/16,7.03125);
assert.deepEqual(c.economy,{initialGold:120,normalKillsPerStone:5,stonesPerBoss:2,
  firstFallbackGold:120,heroDistinct:3,heroSame:5,heroFallbackGold:210,legendAfterFirstEvery:20});
const e=c.evolution;
assert.deepEqual([e.minGrade,e.activeLimit,e.sharedCooldownSec,e.effectWindowSec,e.slowPercent,e.bossStaggerUnits],
  ['hero',1,12,4,20,4]);
assert.deepEqual(e.stages.map(s=>[s.rank,s.events]),[[10,3],[15,6],[20,10]]);
assert.deepEqual(e.values,{hit:[6,9,12],mana:[3,4,5],guard:[4,6,8],slow:[0.6,0.9,1.2]});
assert.deepEqual(e.relics.map(r=>r.id).sort(),t.items.filter(i=>i.family==='relic').map(i=>i.id).sort());
const names=new Set();
for(const r of e.relics) {
  const i=byId.get(r.id);
  assert.deepEqual([r.name,r.slot,r.trigger],[i.name,i.slot,t.passive.effects[r.id].trigger]);
  assert.notEqual(r.A.kind,r.B.kind);
  for(const b of [r.A,r.B]) {
    assert.ok(b.name && Object.hasOwn(e.values,b.kind));
    names.add(b.name);
  }
}
assert.equal(names.size,18);
const [header,...lines]=read('affected20.csv').trim().split(/\r?\n/).map(s=>s.split(','));
assert.equal(header.join(','),'old,oldKR,new,newKR,family,before,same,low,medium,active,debris,debris3');
assert.equal(lines.length,20);
const pairs=new Set();
for(const row of lines) {
  assert.equal(row.length,header.length);
  const [id,name,other,label,family]=row, a=byId.get(id), b=byId.get(other);
  assert.deepEqual([a.name,a.family,a.slot,b.name,b.family],[name,family,b.slot,label,'standard']);
  assert.notEqual(id,other);
  pairs.add(id+'/'+other);
}
assert.equal(pairs.size,20);
assert.deepEqual(['before','same','medium','debris3'].map(k=>lines.filter(x=>x[header.indexOf(k)]==='신규 우세').length),[17,20,15,10]);
assert.deepEqual([...new Set(lines.filter(x=>x[8]!=='신규 우세').map(x=>x[0]))].sort(),['giant-charm','giant-staff','marsh-boots']);
if (baseline) {
  assert.equal(t.forge.length,3);
  assert.deepEqual(R.fresh(),old.base);
  for(const f of t.forge) assert.deepEqual([f.level,f.gold,f.successBP],[levels[f.to],c.forge[f.to].gold,10000]);
}
const codes={};
assert.equal(old.cases.length,6);
for (const {name,patch,expect} of old.cases) {
  const g=structuredClone({...old.base,...patch});
  const code=W.toCode({...W.fresh(),growth:g});
  const back=W.fromCode(code).growth;
  assert.deepEqual(back,g);
  if (baseline) assert.deepEqual(R.clean(back),g);
  const ranks={};
  let investment=0;
  for(const [id,n] of Object.entries(g.gear)) {
    assert.ok(Number.isInteger(n) && n>=0 && n<=3);
    const slot=byId.get(id).slot;
    ranks[slot]=Math.max(ranks[slot]??0,n);
    investment+=c.forge[n].totalGold;
  }
  const refund=investment-Object.values(ranks).reduce((s,n)=>s+c.forge[n].totalGold,0);
  const commit=refund<=Number.MAX_SAFE_INTEGER-g.gold;
  const wins=Object.values(g.bossWins);
  const eligible=wins.filter(n=>n>0).length>=c.economy.heroDistinct || wins.some(n=>n>=c.economy.heroSame);
  assert.deepEqual({nonzeroRanks:ranks,refundGold:refund,afterGold:commit?g.gold+refund:null,
    promotion:eligible?'pending':'locked',commit},expect,name);
  codes[name]=code;
}
assert.equal(Object.keys(codes).length,6);
if(outputCodes) console.log(JSON.stringify(codes,null,2));
else console.log('PASS · 강화 21행 · 장비 39종 · 유물 9종/18갈래 · 역전 20쌍 · 합성 WS1 6건'+
  (baseline?' · 기존 성장 v4 판독 6건':''));
