import assert from 'node:assert/strict'
import F from '../../src/field-rules.ts'
import {profile,data,spells,special,rules,sid,role} from './profiles.mjs'

export const paths=data.classes.flatMap(job=>{
  const branches=data.branches.filter(b=>b.class===job.id)
  return (branches.length?branches:[job]).map(b=>({path:b.id,job:job.id,name:b.name,jobName:job.name}))
})
export const build=(slots,path,gear='')=>profile(slots,9,gear,6,path)
export const perPath=128
const choose4=n=>n*(n-1)*(n-2)*(n-3)/24
const signature=slots=>slots.toSorted().join()
export const pools=new Map()

function sample({path},seed) {
  const rng=F.rng(seed),pick=a=>a[Math.floor(rng()*a.length)]
  const shuffle=a=>{
    const b=a.slice()
    for(let i=b.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1))
      const tmp=b[i]; b[i]=b[j]; b[j]=tmp
    }
    return b
  }
  const byGear=new Map(), items=new Map(), seen=new Set(), entries=[]
  for(const gear of ['',...data.gear.map(g=>g.id)]){
    const available=rules.available(build(['s003'],path,gear)).map(s=>s.id)
    assert.ok(special.every(id=>available.includes(id)))
    byGear.set(gear,available.filter(id=>!special.includes(id)))
    for(const id of available)if(spells[id].access==='item'){
      assert.ok(gear && !items.has(id))
      items.set(id,gear)
    }
  }
  pools.set(path,byGear)
  const base=byGear.get('')
  const anchors=base.filter(id=>(spells[id].branch||spells[id].class)===path)
  assert.ok(anchors.length)
  const legal=n=>choose4(n)-choose4(n-anchors.length)
  // Sets with no item are counted once, even if several pieces can equip them.
  const space=legal(base.length)+[...byGear.values()].reduce((sum,a)=>sum+legal(a.length)-legal(base.length),0)
  const add=(prefix,stratum)=>{
    const gear=items.get(prefix.find(id=>items.has(id)))||''
    const pool=byGear.get(gear)
    const slots=[...new Set(prefix)]
    if(!slots.some(id=>anchors.includes(id)))slots.push(pick(anchors))
    while(slots.length<4)slots.push(pick(pool.filter(id=>!slots.includes(id))))
    assert.ok(slots.length===4 && slots.every(id=>pool.includes(id)))
    if(seen.has(signature(slots)))return false
    seen.add(signature(slots))
    if(stratum!=='연계')slots.splice(0,4,...shuffle(slots))
    build(slots,path,gear)
    const reverse=slots.toReversed()
    let random
    do random=shuffle(slots)
    while([String(slots),String(reverse)].includes(String(random)))
    const id=path+'-'+String(entries.length+1).padStart(3,'0')
    entries.push({id,path,slots,gear,reverse,random,stratum})
    return true
  }
  // Give every compatible spell (including both unlocks per item) a turn.
  for(const id of [...base,...items.keys()]){
    while(!add([id],'전수 포함'))continue
  }
  for(const a of anchors)for(const pair of [[3,11],[17,25],[3,22],[3,34],[17,24],[1,17]]){
    add([...pair.map(sid),a],'연계')
  }
  for(const pair of [[181,187],[185,192],[181,195],[185,196],[172,166],[176,177],[178,179]]){
    if(pair.every(n=>base.includes(sid(n))))add(pair.map(sid),'연계')
  }
  while(entries.length<perPath)add([],'무작위')
  assert.equal(entries.length,perPath)
  const ids=new Set(entries.flatMap(b=>b.slots))
  assert.deepEqual(ids,new Set([...byGear.values()].flat()))
  const fieldOnly=[0,3].map((i,j)=>[...special.slice(i,i+3),anchors[j]])
  return {entries,coverage:{path,space,anchors,eligible:ids.size,fieldOnly}}
}

const sampleSets=paths.map((p,i)=>sample(p,20261231+i))
export const books=sampleSets.flatMap(p=>p.entries)
export const coverage=sampleSets.map(p=>p.coverage)

// Fix all three other slots and retain job, branch, gear and awakening even if the item spell leaves.
export function swaps({slots,path,gear}) {
  const pool=pools.get(path).get(gear).filter(id=>!slots.includes(id))
  return slots.map((id,i)=>{
    const cost=x=>Math.abs(spells[x].mana-spells[id].mana)
    const different=x=>Number(role(spells[x])!==role(spells[id]))
    const [replacement]=pool.toSorted((a,b)=>different(a)-different(b)||cost(a)-cost(b)||a.localeCompare(b))
    const changed=slots.with(i,replacement)
    build(changed,path,gear)
    return changed
  })
}

export function spec(book,variant,seed=37,motion='still',solo=null) {
  const {id,path,gear}=book
  const slots=variant.startsWith('swap')?book.swaps[+variant.slice(4)-1]:book[variant]
  const suffix=solo?'.solo'+(solo.i+1):''
  return {caseId:[id,motion,variant,seed].join('.')+suffix,seed,slots,path,gear,
    motion,count:motion==='still'?5:1,ticks:600,once:true,reaction:6,
    ...(solo?{sequence:[slots[solo.i]],startAt:solo.t}:{})}
}
