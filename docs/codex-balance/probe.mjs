// Run from the #92 checkout. Inventory only. No combat score is inferred.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {spells}=JSON.parse(readFileSync('src/growth.json','utf8'));
assert.equal(spells.length,196);
const list=[...spells].sort((a,b)=>a.id.localeCompare(b.id));
for(const [i,s] of list.entries()){
  assert.equal(s.id,'s'+String(i+1).padStart(3,'0'));
  assert.ok(Number.isInteger(s.circle)&&s.circle>=1&&s.circle<=9);
  assert.ok([s.damage,s.mana,s.castSec,s.cooldownSec].every(x=>Number.isFinite(x)&&x>=0));
  if(i>=164)assert.equal(s.class,i<180?'frost-mage':'flame-mage');
}
const counts=k=>Object.fromEntries(Object.entries(Object.groupBy(list,s=>s[k])).map(([k,v])=>[k,v.length]));
const csv=x=>'"'+String(x??'').replaceAll('"','""')+'"';
if(process.argv.includes('--csv')){
  const keys=['id','name','circle','access','class','branch','form','elements','mana','castSec','cooldownSec','damage'];
  console.log(keys.join(','));
  for(const s of list)console.log(keys.map(k=>csv(Array.isArray(s[k])?s[k].join('|'):s[k])).join(','));
}else console.log(JSON.stringify({count:list.length,base:164,frost:16,flame:16,zeroTableDamage:list.filter(s=>!s.damage).length,circles:counts('circle'),access:counts('access'),forms:counts('form')},null,2));
