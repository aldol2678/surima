// The unit of recovery is one book. A replay always starts a new browser context
// and runs the same six pairs of starts and the same sequence of controls.
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import B from '../../docs/invasion.bot.js'
import {arena} from './arena.mjs'
import {build} from './synergy-plan.mjs'
import {guard} from './run.mjs'
import {inventory} from './inventory.mjs'
import {revision} from './profiles.mjs'

const here=import.meta.dirname
const root=process.env.BALANCE_OUT||join(here,'.runs')
const file=(...xs)=>join(root,'boss',...xs)
const {sample,meta}=JSON.parse(readFileSync(join(root,'synergy','summary.json')))
const books=sample.filter(b=>b.rank)
const seeds=[101,114,120]
const args=process.argv.slice(2)
const resume=args.includes('--resume'),replay=args.includes('--book')
const subset=books.filter(b=>!replay||b.id===args[args.indexOf('--book')+1])
assert.equal(subset.length,replay?1:45)
inventory()
const game=guard()
assert.equal(game,meta.game)
assert.equal(revision,meta.revision)
const hash=createHash('sha256').update(meta.sha256).update(game)
for(const src of ['boss-field.mjs','arena.mjs','synergy-plan.mjs','profiles.mjs','../../docs/invasion.bot.js'])
  hash.update(readFileSync(join(here,src)))
const server=await B.serve({fieldOnly:true})
const browser=await B.launch(process.env.CHROME_PATH)
const stamp=hash.update(browser.version()).digest('hex')
const queue=subset.slice()
mkdirSync(file(),{recursive:true})
const read=id=>JSON.parse(readFileSync(file(id+'.json')))
const stampCheck=b=>assert.equal(read(b.id).stamp,stamp,'입력이나 실행기 변경 · '+b.id)
const elapsed=Date.now()
let completed=0
async function collect(b){
  const a=await arena(browser,server.url)
  const rows=[]
  try{
    for(const seed of seeds)for(const motion of ['move','dash']){
      const trial=async(slots,solo=null)=>{
        const r=await a.trial({g:build(slots,b.path,b.gear),motion,seed,solo})
        assert.ok(r.gl===0&&r.travel>0&&r.t<=600&&r.path.length===r.t+1)
        return r
      }
      const primary=await trial(b.slots),controls=[],singles=[]
      for(const slots of b.swaps)controls.push(await trial(slots))
      for(const {i,start} of primary.casts)singles.push(await trial(b.slots,{i,start}))
      rows.push({seed,motion,primary,controls,singles})
      console.log(b.id,seed,motion,primary.damage,primary.dash,'elapsed',Math.round((Date.now()-elapsed)/1000))
    }
  }finally{await a.close()}
  return {revision,game,chrome:browser.version(),stamp,id:b.id,path:b.path,gear:b.gear,slots:b.slots,swaps:b.swaps,rows}
}
async function work(){
  while(queue.length){
    const b=queue.shift()
    if(resume&&!replay&&existsSync(file(b.id+'.json'))){stampCheck(b);completed++;continue}
    const result=await collect(b)
    const dest=file(b.id+(replay?'.replay':'')+'.json')
    writeFileSync(dest+'.tmp',JSON.stringify(result)+'\n')
    renameSync(dest+'.tmp',dest)
    console.log('done',++completed,subset.length,b.id)
  }
}
try{
  const workers=Number(process.env.FIELD_WORKERS||5)
  assert.ok(Number.isInteger(workers)&&workers>0&&workers<=8)
  await Promise.all(Array.from({length:Math.min(workers,queue.length)},work))
  assert.equal(guard(),game)
  if(!replay)for(const b of books)stampCheck(b)
  console.log('PASS',completed,stamp)
}finally{await browser.close();server.close()}
