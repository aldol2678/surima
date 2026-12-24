import {strict as a} from 'node:assert'
import {plan,check,base} from './plan.mjs'
import {readFileSync} from 'node:fs'
const presets=JSON.parse(readFileSync(new URL('./presets.json',import.meta.url)))
const lock={base,picks:['P01','P07','P15'],searchSha256:'a'.repeat(64),runnerSha256:'b'.repeat(64),rulesSha256:'c'.repeat(64)}
const s=plan('search'),h=plan('holdout',lock)
a.equal(s.length,6400);a.equal(h.length,4096)
a.deepEqual([...new Set(s.map(x=>x.preset))],Object.keys(presets))
a.equal(new Set(Object.values(presets).map(v=>JSON.stringify(v))).size,16)
const seeds=new Set(s.map(x=>x.gameSeed))
a(h.every(t=>!seeds.has(t.gameSeed)))
a.throws(()=>plan('holdout',{...lock,picks:['P01','P01','P02']}))
a.throws(()=>plan('holdout',{...lock,picks:['P00','P01','P02']}))
for(const rows of [s,h]) {
  const fixture=rows.map(t=>({...t,base,hpRefill:false,outcome:'timeout',enemyHP:100,seconds:150,effective:1,mana:2,taken:0}))
  a.equal(check(rows,fixture).length,0)
  a.deepEqual(check(rows,fixture.slice(1)),[rows[0]])
  a.throws(()=>check(rows,[fixture[0],fixture[0]]))
  for(const bad of [{id:'fake'},{hpRefill:true},{mana:-1},{effective:101},{seconds:30},{seed:1},{outcome:'crash'}])
    a.throws(()=>check(rows,[{...fixture[0],...bad}]))
}
console.log('PASS: planning + record validation only, synthetic fixtures, no fights executed.')
