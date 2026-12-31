// Post-selection probes. Do not include these repeats in the paired flip rates.
import B from '../../docs/invasion.bot.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {arena} from './arena.mjs'
import {build} from './synergy-plan.mjs'
import {revision} from './profiles.mjs'
import {round} from './measure.mjs'
import {guard} from './run.mjs'
import {inventory} from './inventory.mjs'

const root=process.env.BALANCE_OUT||join(import.meta.dirname,'.runs')
const probes=[['meteor-107',2],['meteor-052',1],['tide-107',1],['recall-091',0],['inkwork-062',0]]
inventory()
const game=guard()
const server=await B.serve({fieldOnly:true})
const browser=await B.launch(process.env.CHROME_PATH)
const rows=[]
try{
  const a=await arena(browser,server.url)
  for(const [id,index] of probes){
    const d=JSON.parse(readFileSync(join(root,'boss',id+'.json')))
    assert.equal(d.game,game)
    assert.equal(d.revision,revision)
    const original=d.slots,changed=d.swaps[index]
    for(const row of d.rows){
      const {seed,motion,primary}=row,other=row.controls[index]
      const run=async(slots,i,start)=>{
        const g=build(slots,d.path,d.gear)
        const r=await a.trial({g,motion,seed,solo:{i,start}})
        assert.equal(r.gl,0)
        assert.equal(r.casts[0].start,start)
        const {damage,casts,hits,dash,travel}=r
        return {damage,cast:casts[0],hits:hits.length,first:hits[0]?.[0],last:hits.at(-1)?.[0],
          initial:hits[0]?.[1]||0,following:round(damage-(hits[0]?.[1]||0)),dash,travel}
      }
      const start=primary.casts[index].start
      assert.equal(start,other.casts[index].start)
      const left=await run(original,index,start),right=await run(changed,index,start)
      // Test schedule effects on the very same final spell, in isolation.
      const timing=id==='meteor-052'?[
        await run(original,3,primary.casts[3].start),
        await run(original,3,other.casts[3].start)
      ]:null
      rows.push({id,seed,motion,slot:index+1,left,right,timing,
        fullDelta:round(primary.damage-other.damage),soloDelta:round(left.damage-right.damage)})
    }
    console.log('probe',id,rows.length)
  }
  await a.close()
  assert.equal(guard(),game)
  writeFileSync(join(root,'boss','probes.json'),JSON.stringify({game,revision,chrome:browser.version(),rows})+'\n')
}finally{await browser.close();server.close()}
