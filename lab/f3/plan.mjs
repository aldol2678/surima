// Node 22.18+. No network or dependencies. Generates trial IDs, never simulates combat.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
const hash = s => createHash('sha256').update(s).digest('hex')
export const base = 'c7d9c60ee4807dfd5f7b0a9733aa1d5b4bac4106'
export const scenes = {standard6:5, dense6:3, spread6:7, horn1:5}
export const strategies = ['terrain','shoot','rock','mixed']
const ids = Array.from({length:16},(_,i)=>'P'+String(i).padStart(2,'0'))
export function plan(phase,lock) {
  assert(['search','holdout'].includes(phase),'phase must be search or holdout')
  const h = phase==='holdout'
  if (h) {
    assert.equal(lock.base,base)
    assert(Array.isArray(lock.picks) && lock.picks.length===3 && new Set(lock.picks).size===3)
    for (const p of lock.picks) assert(ids.slice(1).includes(p),'pick 3 distinct P01..P15')
    for (const k of ['searchSha256','runnerSha256','rulesSha256']) assert(/^[a-f0-9]{64}$/.test(lock[k]),k)
  }
  const choices = h ? ['P00',...lock.picks] : ids
  const rows = []
  for (let i=0;i<(h?64:25);i++) {
    const seed=(h?90001:1001)+i
    for(const [scene,radius] of Object.entries(scenes))
      for(const preset of choices) for(const strategy of strategies) {
        const id=[phase,preset,scene,seed,strategy].join('/')
        rows.push({id,phase,preset,scene,radius,seed,gameSeed:seed*7919+13,strategy})
      }
  }
  assert.equal(new Set(rows.map(x=>x.id)).size,h?4096:6400)
  return rows
}
export function check(rows,records) {
  const want=new Map(rows.map(t=>[t.id,t])), seen=new Set()
  const finite=v=>Number.isFinite(v)&&v>=0
  for(const r of records) {
    const t=want.get(r.id)
    assert(t&&!seen.has(r.id),'unknown or duplicate '+r.id)
    for(const [k,v] of Object.entries(t)) assert.equal(r[k],v,r.id+' '+k)
    assert(['win','death','timeout'].includes(r.outcome),r.id+' outcome')
    assert([r.mana,r.effective,r.enemyHP,r.seconds,r.taken].every(finite),r.id+' invalid number')
    assert(r.enemyHP>0 && r.effective<=r.enemyHP+1e-6 && r.seconds>0 && r.seconds<=150+1e-6,r.id+' bounds')
    if(r.outcome==='timeout') assert(Math.abs(r.seconds-150)<1e-6,r.id+' premature timeout')
    assert.equal(r.hpRefill,false,r.id+' hpRefill')
    assert.equal(r.base,base)
    seen.add(r.id)
  }
  return rows.filter(t=>!seen.has(t.id))
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [cmd,phase,...args]=process.argv.slice(2)
  const usage='node plan.mjs emit|check|missing search|holdout [lock.json if holdout] [results.jsonl unless emit]'
  assert(['emit','check','missing'].includes(cmd),usage)
  const h=phase==='holdout'
  assert.equal(args.length,Number(h)+Number(cmd!=='emit'),usage)
  const lock=h?JSON.parse(readFileSync(args.shift(),'utf8')):null
  const rows=plan(phase,lock)
  const dump=a=>a.map(x=>JSON.stringify(x)+'\n').join('')
  let pending=rows
  if(cmd!=='emit') {
    const data=readFileSync(args[0],'utf8').split(/\r?\n/).filter(Boolean).map(x=>JSON.parse(x))
    pending=check(rows,data)
  }
  console.error(JSON.stringify({phase,expected:rows.length,missing:pending.length,planSha256:hash(dump(rows)),lockSha256:h?hash(JSON.stringify(lock)):null}))
  if(cmd!=='check') process.stdout.write(dump(pending))
  else if(pending.length) process.exitCode=1
}
