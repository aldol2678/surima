import C from '../../src/chain-rules.ts'
import T from '../../src/terrain-rules.ts'
import '../../src/rune-rules.js'
import {revision} from './profiles.mjs'

Object.assign(globalThis,{ChainRules:C,TerrainRules:T})
await import('../../src/chain-combat.js')
await import('../../src/chain-trial.js')

// M4/5 use workshop runes, not the growth book. Keep these loans out of book search.
export function trials(){
  const rows=[]
  for(const n of [1,2,3,4,5,6])for(const chain of (n<=4?[false,true]:[false]))for(const terrain of [false,true]) {
    const p=ChainTrial.preset(n)
    p.config={...p.config,chain,terrain}
    if(!chain)Object.assign(p.config,{b:null,c:null,d:null})
    const s=ChainTrial.create(p)
    const initial=s.foes.map(f=>[f.x,f.z,f.hp])
    const travel=s.travel
    const ok=s.fire()
    s.step(100)
    const cells=[...s.ground.cells.values()]
    const gain=travel-s.travel
    const conducted=s.log.filter(e=>e.land==='전도'&&e.type==='ground').reduce((a,e)=>a+e.targets.length,0)
    s.step(700)
    rows.push({revision,caseId:'loan-'+n+'-'+Number(chain)+Number(terrain),seed:0,profile:'실험 대여',
      gear:{},slots:p.slots.map(x=>x.name),actions:s.log,targets:initial,terrain:p.floor,chain,ground:terrain,
      ticks:s.tick,outcome:ok?'시전':'실패',evidenceLevel:'공유 규칙',metrics:{mp:p.mana-s.mana,
      damage:s.foes.reduce((a,f)=>a+1000-f.hp,0),follow:s.log.filter(e=>e.type==='auto').length,
      cells,conducted,travelSaved:gain,expired:s.ground.cells.size===0}})
  }
  return rows
}
