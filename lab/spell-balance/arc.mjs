// Same stage, coverage and tick rounding as src/arc-field.ts. Flat test surface, no renderer.
import B from '../../src/arc-blizzard-rules.ts'
import P from '../../src/arc-prison-rules.ts'
import G from '../../src/arc-glacier-rules.ts'

export function arc({id,from,at,dir},seed) {
  const yaw=Math.atan2(-dir.x,-dir.z)
  const end=id===169?{x:from.x+18*dir.x,z:from.z+18*dir.z}:at
  const aim={from:{...from,y:0},at:{...end,y:0},yaw,
    radius:id===169?3.35:id===170?3.5:5.5, hold:id===169?2.25:id===170?1.225:1}
  const rule={169:B,170:P,173:G}[id]
  const s=rule.stage({seed,grade:'low',aim,ground:()=>0,tip:{...from,y:1.5}})
  const ticks=id===169?Array.from({length:5},(_,i)=>Math.round(60*s.T.surge1)+30*i):
    id===170?[s.T.hits[0],s.T.chain0,P.CLOSED,s.T.shatter].map(t=>Math.ceil(60*t)):
    [s.T.peak,s.T.break0].map(t=>{let i=0;while(G.tau(i/60)<t)i++;return i})
  return {ticks,covers:(x,z,t)=>rule.covers(s,x,z,t/60),advance(){}}
}
