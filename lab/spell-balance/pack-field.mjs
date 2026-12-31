// Fixed five-target bridge to the earlier #98 observation, kept out of boss totals.
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import B from '../../docs/invasion.bot.js'
import {playPack} from './pack-input.mjs'
import {build} from './synergy-plan.mjs'
import {guard} from './run.mjs'
import {inventory} from './inventory.mjs'
import {revision} from './profiles.mjs'

const root=process.env.BALANCE_OUT||join(import.meta.dirname,'.runs')
const {sample,meta}=JSON.parse(readFileSync(join(root,'synergy/summary.json')))
const dir=join(root,'pack')
mkdirSync(dir,{recursive:true})
inventory()
const game=guard()
assert.equal(game,meta.game)
const server=await B.serve({fieldOnly:true})
const browser=await B.launch(process.env.CHROME_PATH)
const hash=createHash('sha256').update(game).update(meta.sha256).update(browser.version())
for(const f of ['pack-field.mjs','pack-input.mjs','profiles.mjs','synergy-plan.mjs','../../docs/invasion.bot.js'])
  hash.update(readFileSync(join(import.meta.dirname,f)))
const stamp=hash.digest('hex')
const queue=sample.filter(b=>b.rank)
async function worker(){
  while(queue.length){
    const b=queue.shift(),out=join(dir,b.id+'.json')
    if(process.argv.includes('--resume')&&existsSync(out)){
      assert.equal(JSON.parse(readFileSync(out)).stamp,stamp)
      continue
    }
    const p=await B.open(browser,server.url+'?ff=glacier',{fieldOnly:true,timeout:120000,vp:{width:1280,height:720}})
    try{
      await p.evaluate(()=>{
        canvas.requestPointerLock=()=>{}
        __seed(37)
        document.getElementById('field-btn').click()
        __T.frames(3)
        locked=playing=started=true
        document.body.classList.add('playing')
        startOverlay.classList.add('hidden')
        pauseOverlay.classList.add('hidden')
        __T.frames(6)
      })
      const trial=async(slots,solo=null)=>{
        const g=build(slots,b.path,b.gear)
        const result=await p.evaluate(playPack,{g,solo,reset:true})
        assert.equal(result.gl,0)
        assert.equal(result.casts.length,solo?1:4)
        return {slots,...result}
      }
      const primary=await trial(b.slots),reverse=await trial(b.reverse)
      const controls=[],singles=[]
      for(const slots of b.swaps)controls.push(await trial(slots))
      for(const {i,start} of primary.casts)singles.push(await trial(b.slots,{i,start}))
      assert.deepEqual(p.logs.map(s=>s.slice(0,120)),[])
      const row={revision,game,stamp,chrome:browser.version(),id:b.id,seed:37,primary,reverse,controls,singles}
      writeFileSync(out+'.tmp',JSON.stringify(row)+'\n')
      renameSync(out+'.tmp',out)
      console.log(b.id,primary.damage,controls.map(c=>c.damage).join('/'))
    }finally{await p.context().close()}
  }
}
try{
  await Promise.all(Array.from({length:Number(process.env.FIELD_WORKERS||2)},worker))
  assert.equal(guard(),game)
  console.log('PASS',stamp)
}finally{await browser.close();server.close()}
