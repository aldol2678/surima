import {data,first,sid,special,profile} from './profiles.mjs'
import F from '../../src/field-rules.ts'

export const seeds=Array.from({length:30},(_,i)=>11+i)
export const unseen=seeds.map(n=>n+90)
export const pool=[181,185,192,182,184,186,193,195,196].map(sid)
function choose(a,n){
  if(!n)return [[]]
  return a.flatMap((v,i)=>choose(a.slice(i+1),n-1).map(xs=>[v,...xs]))
}
export const books=choose(pool,4)
export const pairs=choose(pool,2).flatMap(([a,b])=>[[a,b],[b,a]])
export const fixtures=[
  ['twins',[185,192,192,194]],['early',[185,192,196]],['auto',[185,192,196]],
  ['shared',[121,122]],['primed',[181,182]],['reverse',[182,181]],['spread',[181,189]],
  ['firebreak',[188,181,187]],['wetice',[3,11]],['snow',[172,166]],['storm',[185,192,196,181]]
]
export function plan(full=false){
  const specs=[]
  const add=(group,slots,options={})=>{
    const seed=options.seed??37
    const caseId=[group,slots.join('-'),seed].join('.')
    specs.push({caseId,slots,seed,...options})
  }
  for(const s of data.spells){
    const id=s.id
    if(special.includes(id))continue
    if(!full && ![1,3,5,11,36,57,64,75,121,148,165,168,169,170,173,175,181,185,192,194,196].includes(+id.slice(1)))continue
    const slots=[id]
    add('first',slots,{ticks:480,count:5,once:true})
    add('single',slots,{hp:F.KINDS.horn.hp})
    add('long',slots,{ticks:14400,hp:50000})
    for(let c=first(s);c<=9;c++)add('c'+c,slots,{circle:c,ticks:480,once:true,count:5})
    for(const count of [3,5,10]) for(const spread of [false,true])
      add((spread?'wide':'pack')+count,slots,{count,spread,hp:F.KINDS.horn.hp})
    if(s.access!=='item')for(const gear of ['blade-staff','bolt-staff'])add(gear,slots,{gear,hp:F.KINDS.horn.hp})
    for(const terrain of ['dry','wet','burn','frozen','gale','creek'])
      add(terrain,slots,{terrain,count:5,reaction:6,ticks:480,once:true})
    for(const motion of ['move','dash'])for(const seed of full?seeds:[11])
      add(motion,slots,{seed,motion,hp:F.KINDS.giant.hp})
  }
  for(const [name,steps] of fixtures){
    const sequence=steps.map(sid)
    add(name,[...new Set(sequence)],{sequence,ticks:name==='shared'?14400:480,
      once:true,early:name==='early',count:5})
  }
  add('cap',['s001'],{hp:25})
  const rng=F.rng(20261231)
  for(const slots of full?pairs:pairs.slice(0,2)) {
    add('pair',slots,{count:5,once:true,ticks:480})
    for(const seed of full?seeds:[11]) add('pairDash',slots,{motion:'dash',hp:F.KINDS.giant.hp,seed,ticks:480,once:true})
  }
  // Random order controls use exactly the same two slots.
  for(const slots of choose(pool,2)){
    add('random',rng()<.5?slots:slots.slice().reverse(),{count:5,once:true,ticks:480})
  }
  for(const slots of full?books:books.slice(0,2)){
    profile(slots)
    for(const seed of full?seeds:[11]) add('search',slots,{motion:'dash',hp:F.KINDS.giant.hp,seed})
  }
  if(new Set(specs.map(s=>s.caseId)).size!==specs.length)throw Error('중복 계획')
  return specs
}

// Selection sees development seeds only. Retest each leader and all four one-slot controls.
export function validate(rows) {
  const totals=new Map()
  for(const r of rows) if(r.caseId.startsWith('search.')){
    const key=r.slots.join('-')
    totals.set(key,(totals.get(key)||0)+r.metrics.damage)
  }
  const top=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3)
  return top.flatMap(([key],rank)=>{
    const slots=key.split('-')
    const spare=pool.find(id=>!slots.includes(id))
    return [-1,0,1,2,3].flatMap(i=>{
      const book=slots.map((id,j)=>i===j?spare:id)
      profile(book)
      return unseen.map(seed=>({caseId:'hold'+rank+'x'+(i+1)+'.'+book.join('-')+'.'+seed,
        slots:book,motion:'dash',hp:F.KINDS.giant.hp,seed}))
    })
  })
}
