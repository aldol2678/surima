// Read-only. Compare BASE with planned rows in memory, or with the supplied CANDIDATE.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
assert.ok(process.argv[2],'node growth.mjs BASE_DIR [CANDIDATE_DIR]')
const src=resolve(process.argv[2],'src'), live=process.argv[3]?resolve(process.argv[3],'src'):null
const json=f=>JSON.parse(readFileSync(f,'utf8'))
const data=f=>json(new URL('../data/'+f+'.json',import.meta.url))
const d=data('expansion'),actions=data('actions')
const baseline=data('field-files')
const changed=Object.entries(baseline.sha256).filter(([path,h])=>createHash('sha256').update(readFileSync(resolve(src,'..',path))).digest('hex')!==h).map(([path])=>path)
if(changed.length)console.error('Review changed BASE sources: '+changed.join(', '))
const mod=async dir=>(await import(pathToFileURL(resolve(dir,'growth-rules.ts')))).default
const rules=await mod(live||src)
const base=json(resolve(src,'growth.json')),eq=json(resolve(live||src,'equipment.json'))
const merged=live?json(resolve(live,'growth.json')):structuredClone(base)
const old=(await mod(src)).create(base,json(resolve(src,'equipment.json')),true)
let checks=0,stages=[],totals={}
function test(v,msg){assert.ok(v,msg);checks++}
for(const k of ['classes','branches','spells','trials']){
 if(!live)merged[k].push(...d[k])
 for(const row of d[k]){
   const actual=merged[k].find(v=>v.id===row.id)
   assert.ok(actual,'missing '+row.id)
   for(const field of (k==='spells'?['id','name','circle','elements','form','recipe','class','branch','access']:k==='trials'?['id','loan']:Object.keys(row)))assert.deepEqual(actual[field],row[field],row.id+'.'+field)
   if(k==='spells')for(const key of ['mana','castSec','cooldownSec','damage'])test(Number.isFinite(actual[key])&&actual[key]>=0&&(!['mana','cooldownSec'].includes(key)||actual[key]>0),row.id+'.'+key)
 }
 test(merged[k].length===new Set(merged[k].map(i=>i.id)).size,'duplicate '+k)
 assert.deepEqual(merged[k].slice(0,base[k].length),base[k])
 totals[k]=[base[k].length,merged[k].length]
}
test(new Set(merged.spells.map(s=>s.name)).size===merged.spells.length,'duplicate spell name')
for(const t of d.trials)for(const id of t.loan){
 const s=d.spells.find(s=>s.id===id)
 test(s&&(s.branch||s.class)===t.id&&s.circle===(s.branch?6:3),'invalid loan')
}
assert.deepEqual(actions.map(a=>a.id),Array.from({length:32},(_,i)=>'s'+(165+i)))
assert.deepEqual(actions.map(a=>a.id),d.spells.map(s=>s.id))
assert.deepEqual(actions.filter(a=>a.arc).map(a=>[a.id,a.arc]),[['s169','blizzard'],['s170','prison'],['s173','glacier']])
for(const a of actions)test(['effect','area','negative','visual'].every(k=>a[k]?.length>0),a.id+' missing test')
const R=rules.create(merged,eq,true)
function accept(g,k,v){const msg=R.apply(g,k,v);test(msg==='',k+' '+v+' '+msg)}
function refuse(g,k,v){const before=JSON.stringify(g);test(!!R.apply(g,k,v)&&before===JSON.stringify(g),'unexpected action '+k+' '+v)}
function valid(g){const back=R.clean(JSON.parse(JSON.stringify(g)));assert.deepEqual(back,g);checks++}
function open(g,id){return R.available(g).some(s=>s.id===id)}
function fresh(){const g=R.fresh();g.xp10=base.levels.at(-1)*10;return g}
for(let c=1;c<=9;c++){
 const g=old.fresh();test(!old.apply(g,'preview',c),'base preview')
 const back=R.clean(g);assert.deepEqual(back,g);checks++
}
for(const b of d.branches){
 let g=fresh()
 const j=b.class,other=d.classes.find(y=>y.id!==j).id
 const mentor=d.spells.find(s=>s.class===j&&s.access==='mentor').id
 const sibling=d.branches.find(t=>t.class===j&&t.id!==b.id)
 const first=d.spells.find(s=>s.branch===b.id).id
 const cap=d.spells.find(s=>s.branch===b.id&&s.circle===9).id
 const alt=d.spells.find(s=>s.branch===sibling.id&&s.circle===9).id
 accept(g,'promote');refuse(g,'job',j);accept(g,'promote');accept(g,'job',j)
 for(let c=3;c<=9;c++){
   if(c===3){refuse(g,'job',b.id);refuse(g,'learn',mentor)}
   if(c===5){refuse(g,'learn',mentor);accept(g,'event',{type:'castClass'});refuse(g,'promote','origin')}
   if(c===6){test(!g.originOpen&&!open(g,mentor),'mentor locked');accept(g,'learn',mentor);refuse(g,'learn',mentor);accept(g,'slot',{slot:0,id:first});accept(g,'slot',{slot:1,id:mentor})}
   test(g.circle===c,'circle')
   let list=R.available(g).filter(x=>x.class===j).map(x=>x.id)
   let expected=d.spells.filter(x=>x.class===j&&x.circle<=c&&(!x.branch||x.branch===b.id)).map(x=>x.id)
   assert.deepEqual(list,expected);checks++
   stages.push({job:j,branch:b.id,circle:c,available:list})
   valid(g)
   if(c<9)accept(g,'promote',c===5?b.id:undefined)
 }
 test(open(g,cap)&&!open(g,alt),'master path')
 accept(g,'job',sibling.id)
 test(!open(g,cap)&&!open(g,alt)&&g.bookSlots[0]===null&&g.bookSlots[1]===mentor,'path swap')
 refuse(g,'slot',{slot:0,id:cap});accept(g,'master');test(open(g,alt),'alt mastery')
 accept(g,'job',b.id);test(g.bookSlots[0]===first&&open(g,cap),'restore');valid(g)
 accept(g,'job',other);test(g.bookSlots[0]===null&&g.bookSlots[1]===null,'class swap')
 accept(g,'slot',{slot:0,id:'s001'});accept(g,'job',j)
 test(g.branch===b.id&&g.bookSlots[0]==='s001'&&g.bookSlots[1]===mentor,'restore without overwrite');valid(g)
 test(old.clean(structuredClone(g))===null,'old reader compatibility')
 g=fresh();accept(g,'promote');accept(g,'promote');accept(g,'job',j);accept(g,'promote');accept(g,'promote')
 accept(g,'promote','origin');test(g.job==='origin'&&g.originOpen,'learn only preserves origin');valid(g)
}
const output={reference:d.ref,mode:live?'candidate growth files':'planned rows in memory',changedBaseFiles:changed,checks,totals,stages,scope:'GrowthRules.create + clean. Does not verify WS1 import, trials UI, combat, actual save or deployment.'}
console.log(JSON.stringify(output,null,2))
