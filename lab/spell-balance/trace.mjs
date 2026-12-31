// Additional paired replays for mechanism checks. Observe existing game calls in a
// disposable page. No changes to parameters, results or the original experiment.
import B from '../../docs/invasion.bot.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {arena} from './arena.mjs'
import {build} from './synergy-plan.mjs'
import {guard} from './run.mjs'
import {round} from './measure.mjs'

const root=process.env.BALANCE_OUT||join(import.meta.dirname,'.runs')
const game=guard(),rows=[]
const server=await B.serve({fieldOnly:true})
const browser=await B.launch(process.env.CHROME_PATH)
try{
  const a=await arena(browser,server.url)
  const page=browser.contexts()[0].pages()[0]
  await page.evaluate(()=>{
    const V=FieldView
    const watch=V.watch,contact=Growth.contact,enter=V.enter
    V.enter=function(...args){
      const result=enter.apply(this,args)
      window.observed={direct:{},actions:[]}
      const f=V.field,daze=f.dazed,knocked=f.knocked
      f.knocked=function(foe,...args){
        const before=foe.act
        const result=knocked.call(this,foe,...args)
        if(foe===f.boss&&foe.act!==before)observed.actions.push({source:'knocked',before,after:foe.act,move:foe.move})
        return result
      }
      f.dazed=function(foe,...args){
        const before=foe.act
        const result=daze.call(this,foe,...args)
        if(foe===f.boss)observed.actions.push({source:'dazed',before,after:foe.act,duration:args[0]})
        return result
      }
      return result
    }
    V.watch=function(cast,...args){
      const foe=V.field.boss,before=foe.hp,act=foe.act
      const result=watch.call(this,cast,...args)
      const id=cast.plan.id
      if(foe.hp<before){
        const item=observed.direct[id]??={calls:0,damage:0,first:before-Math.max(0,foe.hp),prop:cast.plan.prop}
        item.calls++
        item.damage+=before-Math.max(0,foe.hp)
      }
      if(act!==foe.act)observed.actions.push({source:'watch',id,before:act,after:foe.act})
      return result
    }
    Growth.contact=function(cast,...args){
      const foe=V.field.boss,before=foe.act
      const result=contact.call(this,cast,...args)
      if(before!==foe.act)observed.actions.push({source:'contact',id:cast.plan.id,before,after:foe.act})
      return result
    }
  })
  for(const [id,motion,index] of [['meteor-107','move',2],['inkwork-062','dash',0],['meteor-052','move',1]]){
    const b=JSON.parse(readFileSync(join(root,'boss',id+'.json')))
    assert.equal(game,b.game)
    for(const {primary,controls,seed} of b.rows.filter(r=>r.motion===motion)){
      for(const [slots,original] of [[b.slots,primary],[b.swaps[index],controls[index]]]){
        const run=await a.trial({g:build(slots,b.path,b.gear),seed,motion})
        const {direct,actions}=await page.evaluate(()=>observed)
        assert.equal(run.gl,0)
        const exact=JSON.stringify(original)===JSON.stringify(run)
        const gap=round(run.damage-original.damage)
        for(const item of Object.values(direct)){
          item.damage=round(item.damage)
          item.first=round(item.first)
        }
        console.log(id,seed,slots[index],exact,gap,JSON.stringify(actions))
        rows.push({id,motion,seed,slot:index+1,spell:slots[index],exact,gap,direct,actions})
      }
    }
  }
  await a.close()
  assert.equal(guard(),game)
  writeFileSync(join(root,'boss','trace.json'),JSON.stringify({game,chrome:browser.version(),rows},null,2)+'\n')
}finally{await browser.close();server.close()}
