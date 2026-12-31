import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync,appendFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {data,sid,first,profile,spells,rules,special} from './profiles.mjs'
import {inventory} from './inventory.mjs'
import {execute} from './run.mjs'
import {battle} from './battle.mjs'
import {split,control,summary,paired} from './measure.mjs'
import {books,pairs,plan} from './plan.mjs'
import {trials} from './terrain.mjs'

const read=name=>JSON.parse(readFileSync(new URL('evidence/'+name,import.meta.url)))
const witnesses=read('field.json').rows
const cases=plan()
const run=(name,id='')=>battle(cases.find(s=>s.caseId.startsWith(name+'.'+id)))
assert.deepEqual(inventory(),{size:196,zero:95})
assert.deepEqual(data.spells.map(s=>s.id),witnesses.map(s=>s.id))
assert.ok(witnesses.every(x=>x.pass&&!x.gl))
assert.equal(new Set(data.spells.slice(0,164).map(s=>s.access)).size,8)
assert.equal(data.spells.filter(s=>s.class==='frost-mage').length,16)
assert.equal(data.spells.filter(s=>s.class==='flame-mage').length,16)
console.log('B01 B03 B12 · 196개 필드 입력, 8종 접근, WebGL 오류 없음')
for(const s of data.spells){
  const c=first(s), g=profile([s.id],c)
  assert.ok(rules.available(g).includes(s))
  if(c>1)assert.throws(()=>profile([s.id],c-1))
  if(s.access==='mentor'||s.access==='item'){
    const unlearned={...g,learned:g.learned.filter(x=>x!==s.id)}
    assert.ok(!rules.available(unlearned).includes(s))
  }
  if(s.circle===9)assert.ok(!rules.allowed({...g,masters:[]},s))
  if(s.access==='item'){
    assert.equal(rules.eq.trade(g,rules.level(g).level,'equip',{id:g.awake}),'')
    rules.refresh(g)
    assert.ok(!rules.available(g).includes(s)&&!g.bookSlots[0])
  }
}
assert.equal(first(spells.s002),2)
assert.throws(()=>profile(['s171','s176']))
assert.throws(()=>profile(['s165','s181']))
assert.throws(()=>profile(['s001','s001']))
for(const gear of ['blade-staff','bolt-staff']){
  const g=profile(['s001'],9,gear)
  assert.equal(g.gold,520)
  assert.equal(g.grade[gear],'rare')
}
console.log('B02 B11 · 최초 장착, 하위 잠금, 대가, 전수, 각성 해제 12종, 각 480골드')
const time=run('long','s175')
assert.deepEqual(time.actions.filter(a=>a[1]==='확정').map(a=>a[0]),[150,11100])
assert.equal(time.metrics.mp,160)
const weather=run('shared')
assert.ok(weather.actions.some(a=>a[1]==='대기'&&a[2]==='s122'&&a[3]>89))
assert.equal(weather.metrics.casts,2)
assert.ok(run('wet','s011').actions.some(a=>a[1]==='상태'&&a[3].includes('frozen')))
assert.ok(run('burn','s003').metrics.burn>0)
assert.ok(run('dry','s001').metrics.burn>0)
assert.ok(run('dash','s001').metrics.immuneTicks>0)
for(const n of [3,5,10])assert.equal(run('wide'+n,'s003').targets.initial.length,n)
const loans=trials()
assert.equal(loans.at(-1).metrics.conducted,3)
assert.ok(loans.every(r=>r.metrics.expired))
assert.ok(loans.find(r=>r.caseId==='loan-5-01').metrics.travelSaved>0)
assert.equal(loans.find(r=>r.caseId==='loan-3-11').metrics.follow,2)
console.log('B05 B06 B07 · 240초, 날씨 공유, 빙결, 연소, 면역, 20개 대여 지면 및 연계')
for(const n of [165,169,170,173,175,181,185,194,196]){
  const id=sid(n), f=witnesses.find(r=>r.id===id)
  const r=n===194?run('twins'):n===196?run('auto'):run('first',id)
  const [tick,,,cost,,rest]=r.actions.find(a=>a[1]==='확정'&&a[2]===id)
  const hits=r.actions.filter(a=>a[0]>=tick&&a[1]==='적중').map(([t,,foe,h])=>[t-tick,foe,h])
  assert.deepEqual(hits,f.hits.map(([t,k,h])=>[t,k-f.foe+1,h]),id)
  assert.deepEqual([cost,rest],[f.paid,f.rest])
  const state=r.actions.filter(a=>a[1]==='상태'&&a[2]===1&&a[0]<=tick+f.t).at(-1)?.[3]||''
  assert.equal(state.includes('chill'),f.chill>0)
  assert.equal(state.includes('ember'),f.mark==='ember')
  console.log('B08 B09 B12',id,hits.filter(h=>h[1]===1).map(h=>[h[0],h[2]]),cost,rest,state)
}
const reactions=read('reactions.json')
for(const row of reactions){
  if(row.sky==='cold')continue // Cold is only exercised in the browser weather suite.
  const terrain=row.sky==='gale'?'gale':'dry'
  const dry=battle({seed:37,slots:[sid(row.id)],terrain,once:true,ticks:480})
  const hits=dry.actions.filter(a=>a[1]==='적중').map(a=>a[3])
  assert.deepEqual(hits,row.damage)
  if(row.sky!=='clear')continue
  const wet=battle({seed:37,slots:[sid(row.id)],terrain:'wet',once:true,ticks:480})
  const first=wet.actions.find(a=>a[1]==='적중')[0]
  assert.ok(wet.actions.some(a=>a[0]===first&&a[1]==='상태'&&a[3].includes('frozen')))
  assert.deepEqual(row.wet,[0,1.8])
}
console.log('B07 B08 · 젖은 s169·170·173 첫 타 빙결, s169 맑음 및 강풍 5회 타격 대조')
const early=run('early')
assert.equal(early.actions.filter(a=>a[1]==='적중'&&a[2]===1&&a[3]===220).length,1)
assert.equal(run('twins').actions.filter(a=>a[1]==='적중'&&a[3]===105).length,4)
assert.equal(run('primed').metrics.damage,126)
assert.equal(run('reverse').metrics.damage,0)
assert.equal(new Set(books.map(b=>b.slice().sort().join())).size,126)
assert.equal(pairs.length,72)
assert.throws(()=>paired([{seed:1}],[{seed:101}]))
assert.deepEqual(split(25,60),[25,35])
assert.equal(run('cap').metrics.damage,25)
assert.equal(run('cap').metrics.excess,35)
assert.equal(run('single','s001').metrics.remaining,0)
assert.ok(run('single','s001').metrics.ttk>0)
assert.equal(run('long','s075').metrics.heal,43)
assert.ok(run('long','s075').metrics.overheal>0)
assert.deepEqual(run('single','s064').actions.filter(a=>a[1]==='피격 감소').map(a=>a[0]),[21,451,881,1311,1741])
assert.equal(run('single','s064').metrics.blocked,5*11)
assert.ok(run('single','s168').metrics.blocked>0)
assert.equal([{}, {root:2,daze:1},{frozen:1},{}].filter(f=>control(f)).length,2)
assert.equal(summary({mp:0,damage:0,excess:0,requests:4,failures:2,controlTicks:0,immuneTicks:0},60,[]).failedRate,.5)
const failed=run('first','s196')
assert.deepEqual([failed.metrics.perMP,failed.metrics.ttk,failed.metrics.failedRate],[null,null,1])
assert.equal(failed.outcome,'실패')
assert.equal(special.length,6)
console.log('B04 B10 B13 · 0 소모, 회복 상한, 처치, 실패 분모, 겹친 제어, 방어, 4칸과 순서쌍')
const temp=mkdtempSync(join(tmpdir(),'surima-b-'))
try{
  const specs=[cases[0],cases[2],cases.find(s=>s.caseId.startsWith('dash.'))]
  const part=await execute(specs.slice(0,2),temp,1,false)
  appendFileSync(join(temp,'0.jsonl'),'{"torn":')
  const resumed=await execute(specs,temp,1,true)
  assert.deepEqual(resumed.slice(0,2),part)
  assert.deepEqual(resumed,JSON.parse(JSON.stringify(specs.map(battle))))
  assert.deepEqual(run('first','s169'),run('first','s169'))
  console.log('B14 · 중단된 마지막 행 복구, 재개 및 독립 재실행 일치')
}finally{rmSync(temp,{recursive:true,force:true})}
