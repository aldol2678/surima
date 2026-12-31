import {createHash} from 'node:crypto'
import {reportSynergy} from './synergy-report.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {data,profile,spells,first,role,special,rules,revision} from './profiles.mjs'
import {trials} from './terrain.mjs'
import {paired,round} from './measure.mjs'
import {books,seeds,unseen,pool} from './plan.mjs'
import {setup} from './runtime.mjs'

const here=import.meta.dirname
const root=resolve(process.env.BALANCE_OUT||join(here,'.runs'),'full')
const raw=f=>readFileSync(join(here,f),'utf8')
const read=f=>JSON.parse(raw('evidence/'+f))
const save=(f,v)=>writeFileSync(join(here,'evidence',f),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n')
const readRuns=(path,meta)=>{
  assert.equal(meta.revision,revision)
  const text=readFileSync(path,'utf8')
  assert.equal(createHash('sha256').update(text).digest('hex'),meta.sha256)
  return text.trim().split('\n')
}
const manifest=JSON.parse(readFileSync(join(root,'manifest.json')))
const runs=readRuns(join(root,'runs.jsonl'),manifest).map(JSON.parse)
assert.equal(manifest.count,runs.length)
assert.equal(manifest.unique,runs.length)
const observations=read('field.json')
assert.equal(observations.revision,revision)
const field=observations.rows
const pairs=read('pairs.json')
const group=r=>r.caseId.split('.')[0]
const groups=Object.groupBy(runs,group)
const byID=Object.fromEntries(runs.map(r=>[r.caseId,r]))
const loans=trials()
const names=Object.fromEntries([...data.classes,...data.branches,...data.gear].map(x=>[x.id,x.name]))
const firstRun=id=>byID['first.'+id+'.37']
const access={basic:'기본',mix:'조합',class:'직업',item:'각성',branch:'분기',origin:'원소',mentor:'전수',weather:'날씨'}
const mean=(arr,key)=>round(arr.reduce((sum,r)=>sum+r.metrics[key],0)/arr.length)
function aggregate(list){
  return Object.values(Object.groupBy(list,r=>r.slots.join())).map(rows=>{
    const {slots,caseId}=rows[0]
    return {slots,caseId,n:rows.length,damage:mean(rows,'damage'),mp:mean(rows,'mp'),
      failures:mean(rows,'failures'),uncleared:rows.filter(r=>r.metrics.uncleared).length,
      min:Math.min(...rows.map(r=>r.metrics.damage)),max:Math.max(...rows.map(r=>r.metrics.damage))}
  })
}
assert.ok([...groups.search,...groups.pair,...groups.pairDash].every(r=>r.profile.branch==='detonation'))
const search=aggregate(groups.search).sort((a,b)=>b.damage-a.damage||a.caseId.localeCompare(b.caseId))
assert.equal(search.length,books.length)
assert.ok(search.every(row=>row.n===30))
const validation=[0,1,2].flatMap(k=>[0,1,2,3,4].map(i=>{
  const control=groups['hold'+k+'x0'],rows=groups['hold'+k+'x'+i]
  assert.deepEqual(rows.map(r=>r.seed),unseen)
  assert.equal(rows[0].slots.filter((s,j)=>s!==control[0].slots[j]).length,i===0?0:1)
  return {rank:k+1,swap:i,...aggregate(rows)[0],...paired(rows,control)}
}))
const ordered=groups.pair.map(r=>{
  const base=r.slots.map(id=>firstRun(id).metrics.damage)
  const reverse=byID['pair.'+r.slots.slice().reverse().join('-')+'.37']
  return {slots:r.slots,caseId:r.caseId,damage:r.metrics.damage,mp:r.metrics.mp,base,
    gain:round(r.metrics.damage-base[0]-base[1]),orderDelta:round(r.metrics.damage-reverse.metrics.damage)}
}).sort((a,b)=>b.gain-a.gain)
const observed=[1,5].map(count=>{
  const build=id=>pairs.filter(r=>r.count===count&&r.id===id).map(r=>({seed:r.seed,
    metrics:{damage:r.hits.reduce((a,[,k,v])=>a+(k>=34&&k<34+count?v:0),0)}}))
  const a=build('s005'),b=build('s003')
  assert.deepEqual(a.map(r=>r.seed),seeds)
  assert.ok(pairs.every(r=>r.paid===9&&r.pass))
  return {count,s005:mean(a,'damage'),s003:mean(b,'damage'),...paired(a,b)}
})
const totals=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length]))
const stats={manifest,totals,observed,search,validation,ordered,pool,
  outcomes:Object.fromEntries(Object.entries(Object.groupBy(runs,r=>r.outcome)).map(([k,v])=>[k,v.length])),
  requests:runs.reduce((s,r)=>s+r.metrics.requests,0),failures:runs.reduce((s,r)=>s+r.metrics.failures,0)}
const measure={공격:'유효 피해',제어:'제어 합집합·감속·충격',회복:'실제 회복·초과 회복',이동:'거리·회피·가속',
  방어:'동일 투사체 차단량',환경:'날씨·물기 지속', '표식·연계':'표식 지속·후속 조건','모드 전환':'가르기 전환 여부'}
const matched=[165,169,170,173,175,181,185,194,196]
const book=data.spells.map((s,i)=>{
  const {id,name,mana,damage,castSec,cooldownSec}=s, c=first(s), f=field[i], sample=firstRun(id)
  assert.equal(f.id,id)
  const g=profile([id])
  const slot=names[g.awake]||''
  const cost=gear=>{
    const q=profile([id],9,gear), a=rules.stats(q)
    const p=setup(q,37,1,false,2000,false,'dry').plans[0]
    return {mp:p.mana,time:id==='s036'?0:round(p.cast*CR.CHARGE),max:a.mana}
  }
  const growth=[]
  for(let j=c;j<=9;j++){
    const state=profile([id],j)
    const p=setup(state,37,1,false,2000,false,'dry').plans[0]
    growth.push({c:j,mp:p.mana,cast:id==='s036'?0:round(p.cast*CR.CHARGE),level:rules.level(state).level})
  }
  const note=special.includes(id)?(id==='s036'?'가르기 모드 전환만 관측':'필드 전용 단축키와 공유 · 모형 미지원'):
    sample.outcome==='실패'?sample.actions.find(x=>x[1]==='실패')?.[3]:
    s.access==='item'?'각성 해제 시 잠김 · 일반 지팡이와 비교 불가':
    s.access==='mentor'?'스승 전수 후 장착':s.circle===9?'해당 경로 대가 필요':
    s.access==='weather'?'다른 날씨와 대기 공유':c!==s.circle?'시작 시 미학습':''
  return {id,name,access:access[s.access],job:names[s.class]||'공통',branch:names[s.branch]||'',gear:slot,
    circle:s.circle,first:c,role:role(s),measure:measure[role(s)],elements:s.elements.join('·'),
    damage,mana,castSec,cooldownSec,paid:f.paid,pass:f.pass,
    basis:matched.includes(i+1)?'고정 대조 일치':special.includes(id)?'모형 미지원':'입력 확인',
    note,growth,staff:s.access==='item'?null:[cost(''),cost('blade-staff'),cost('bolt-staff')]}
})
const fieldRuns=field.map((f,i)=>{
  const b=book[i],id=f.id,g=profile([id])
  const legacy=i<164
  const prep=legacy?[]:({177:[176],178:[176],179:[176],182:[181],184:[181],186:[181],187:[181],
    189:[181],191:[181],190:[185],192:[185],193:[185,192],194:[185,192,192],195:[185],196:[185,192]})[i+1]||[]
  const actions=[[0,f.cleave?'가르기 전환':'확정',id,f.paid,'대기 '+f.rest+'초'],
    ...f.hits.map(([t,k,h])=>[t,legacy?'HP 변화':'적중',k,h]),
    ...(f.states||[]).map(([t,v])=>[t,'상태',34,v||'만료'])]
  if(!legacy)actions.push([f.t,'종료',f.mark||'',f.chill>0?'냉기':'','HP '+f.hp])
  if(legacy)actions.push([125,'종료','장판 '+f.zones,'하늘 '+f.sky])
  return {revision,caseId:'field.'+id+'.37',seed:37,profile:{circle:9,job:g.job,branch:!legacy&&i+1<=191&&i+1>=181?'wildfire':g.branch},
    gear:g.equipped,slots:[id],preparation:prep.map(n=>'s'+n),actions:actions.sort((a,b)=>a[0]-b[0]),
    targets:{motion:'still',count:5,hp:2000},terrain:'dry',ticks:f.t||125,outcome:'입력 확인',
    evidenceLevel:'필드 입력',metrics:{mp:f.paid,hits:f.hits.length,
    observedHP:round(f.hits.reduce((a,x)=>a+x[2],0))}}
})
const csv=rows=>[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).map(v=>
  '"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n')+'\n'
const coverage=book.map(({growth,staff,...b})=>({...b,
  field:'field.'+b.id+'.37',single:firstRun(b.id)?.outcome||'미지원',
  roleMetrics:firstRun(b.id)?JSON.stringify(firstRun(b.id).metrics):b.note}))
save('coverage.csv',csv(coverage))
save('stats.json',stats)
save('terrain.json',loans)
const cases=[...fieldRuns,...runs.filter(r=>!['search','pairDash','move','dash'].includes(group(r))&&
  !group(r).startsWith('hold')||r.seed===11||r.seed===101)]
const distinct=new Set(cases.map(r=>r.caseId))
assert.equal(cases.length,distinct.size)
const synergy=reportSynergy(root,save,csv)
const comparison={trace:read('field-trace.json').rows,summary:read('field-summary.json'),probes:read('probes.json').rows,
  data:raw('evidence/field-observations.jsonl').trim().split('\n').map(JSON.parse)}
assert.equal(comparison.summary.revision,revision)
assert.equal(comparison.summary.source,synergy.meta.sha256)
assert.deepEqual(comparison.data.map(b=>b.id),synergy.sample.filter(b=>b.rank).map(b=>b.id))
const material={book,stats,loans,cases,synergy,comparison}
const encode=x=>gzipSync(JSON.stringify(x),{level:9,mtime:0}).toString('base64')
const template=raw('index.html')
const html=x=>template.replace(/(<script id="data" type="application\/octet-stream">)[^<]*/,(_,start)=>start+encode(x))
writeFileSync(join(here,'index.html'),html(material))
// Decompress just the selected path when a full-edition case is requested.
const expanded=readRuns(join(root,'../synergy/runs.jsonl'),synergy.meta)
assert.equal(expanded.length,synergy.meta.count)
const paths=Object.groupBy(expanded,line=>JSON.parse(line).caseId.split('.')[0].slice(0,-4))
assert.equal(Object.keys(paths).length,synergy.paths.length)
const chunks=Object.entries(paths).map(([path,lines])=>
  '<script id="runs-'+path+'" type="application/octet-stream">'+encode(lines.map(JSON.parse))+'</script>').join('\n')
const full=html({...material,cases:[...fieldRuns,...runs]}).replace('<script id="data"',chunks+'\n<script id="data"')
writeFileSync(join(here,'dashboard.html'),full)
writeFileSync(join(root,'metrics.csv'),'\ufeff'+csv(runs.map(r=>({caseId:r.caseId,seed:r.seed,
  slots:r.slots.join('/'),circle:r.profile.circle,job:r.profile.job,gear:Object.values(r.gear).join('/'),
  terrain:r.terrain,motion:r.targets.motion,ticks:r.ticks,evidence:r.evidenceLevel,outcome:r.outcome,...r.metrics}))))
console.log({cases:cases.length,observed,outcomes:stats.outcomes,failures:stats.failures,requests:stats.requests,
  best:search[0],hold:validation[0],pair:ordered[0]})
