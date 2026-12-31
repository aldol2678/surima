import {existsSync,readFileSync,writeFileSync,appendFileSync,mkdirSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {plan,validate,books,pairs,unseen} from './plan.mjs'
import {inventory} from './inventory.mjs'
import {battle} from './battle.mjs'
import {revision} from './profiles.mjs'
import assert from 'node:assert/strict'

const here=import.meta.dirname
export function guard(){
  const files=execFileSync('git',['ls-tree','-r','--name-only',revision],{encoding:'utf8'}).trim().split('\n')
  const hash=createHash('sha256')
  for(const path of files) {
    if(!/^(src\/|index\.html|house\.wasm|[^/]+\.js$)/.test(path))continue
    hash.update(path).update(readFileSync(path))
  }
  return hash.digest('hex')
}
function runShard({file,specs,resume}){
  const done=new Set()
  if(resume&&existsSync(file)){
    // Recover only a torn final write. Complete corrupt or duplicate records are errors.
    const text=readFileSync(file,'utf8'),good=text.slice(0,text.lastIndexOf('\n')+1)
    if(good!==text)writeFileSync(file,good)
    for(const line of good.trim().split('\n').filter(Boolean)){
      const id=JSON.parse(line).caseId
      assert.equal(id,specs[done.size].caseId)
      assert.ok(!done.has(id))
      done.add(id)
    }
  }else writeFileSync(file,'')
  for(const spec of specs)if(!done.has(spec.caseId)){
    try {appendFileSync(file,JSON.stringify(battle(spec))+'\n')}
    catch(err){throw Error(spec.caseId,{cause:err})}
  }
}
export async function execute(specs,dir,n,resume){
  mkdirSync(dir,{recursive:true})
  const chunks=Array.from({length:n},(_,i)=>({file:join(dir,i+'.jsonl'),specs:[],resume}))
  specs.forEach((s,i)=>chunks[i%n].specs.push(s))
  if(n===1)runShard(chunks[0])
  else await Promise.all(chunks.map(workerData=>new Promise((ok,fail)=>{
    new Worker(import.meta.filename,{workerData}).on('error',fail).on('exit',code=>code?fail(Error('worker '+code)):ok())
  })))
  const map=new Map()
  for(const {file} of chunks)for(const line of readFileSync(file,'utf8').split('\n')){
    if(!line)continue
    const r=JSON.parse(line)
    assert.ok(!map.has(r.caseId))
    map.set(r.caseId,r)
  }
  assert.equal(map.size,specs.length)
  return specs.map(s=>map.get(s.caseId))
}
async function main(){
  const args=process.argv.slice(2)
  const full=args.includes('--full'), resume=args.includes('--resume')
  const dir=resolve(process.env.BALANCE_OUT||join(here,'.runs'),full?'full':'small')
  const n=full?4:1
  inventory()
  const before=guard(), specs=plan(full)
  const validationCount=full?3*5*unseen.length:0
  console.log({planned:specs.length+validationCount,validationCount,books:full?books.length:2,pairs:full?pairs.length:2,game:before})
  if(args.includes('--plan'))return
  const id=args[args.indexOf('--case')+1]
  if(args.includes('--case')){
    const spec=specs.find(s=>s.caseId===id)??JSON.parse(readFileSync(join(dir,'validation.json'))).find(s=>s.caseId===id)
    assert.ok(spec,'계획에서 caseId 확인')
    console.log(JSON.stringify(battle(spec),null,2))
    return
  }
  mkdirSync(dir,{recursive:true})
  const hash=createHash('sha256').update(before).update(process.version)
  for(const f of ['inventory','battle','measure','profiles','arc','runtime','plan','run'])hash.update(readFileSync(join(here,f+'.mjs')))
  const stamp=hash.digest('hex'), stampFile=join(dir,'stamp')
  if(resume)assert.equal(readFileSync(stampFile,'utf8'),stamp,'실행기 또는 게임 버전 변경')
  else writeFileSync(stampFile,stamp)
  const rows=await execute(specs,join(dir,'search'),n,resume)
  const validation=full?validate(rows):[]
  writeFileSync(join(dir,'validation.json'),JSON.stringify(validation))
  if(full)rows.push(...await execute(validation,join(dir,'validation'),n,resume))
  const out=join(dir,'runs.jsonl')
  writeFileSync(out,'')
  const digest=createHash('sha256')
  for(const r of rows){
    const line=JSON.stringify(r)+'\n'
    appendFileSync(out,line)
    digest.update(line)
  }
  const after=guard()
  assert.equal(after,before)
  const result={revision,node:process.version,gameBefore:before,gameAfter:after,stamp,
    count:rows.length,unique:new Set(rows.map(r=>r.caseId)).size,sha256:digest.digest('hex')}
  writeFileSync(join(dir,'manifest.json'),JSON.stringify(result,null,2)+'\n')
  console.log(result)
}
if(!isMainThread) runShard(workerData)
else if(resolve(process.argv[1]||'')===import.meta.filename) await main()
