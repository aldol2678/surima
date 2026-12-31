export const round = n => +n.toFixed(5)
export function split(hp, amount) {
  const applied=Math.min(Math.max(hp,0),amount)
  return [applied,amount-applied]
}
export function control(f,zone=false) {
  return f.root>0 || f.daze>0 || f.frozen>0 || f.chill>0 || f.blind>0 || zone
}
export function summary(m,ticks,targets) {
  const remaining=targets.filter(t=>t.hp>0).length
  return {...m, damage:round(m.damage), excess:round(m.excess), mp:round(m.mp),
    dps:round(m.damage*60/ticks), perMP:m.mp?round(m.damage/m.mp):null,
    failedRate:m.requests?round(m.failures/m.requests):null,
    remaining, uncleared:remaining>0, ttk:remaining?null:m.lastKill/60,
    controlSec:round(m.controlTicks/60), immuneSec:round(m.immuneTicks/60)}
}
export function paired(a,b) {
  if(!a.length || a.length!==b.length || !a.every((r,i)=>r.seed===b[i].seed)) throw Error('시드 불일치')
  const d=a.map((r,i)=>r.metrics.damage-b[i].metrics.damage)
  const mean=d.reduce((s,x)=>s+x,0)/d.length
  return {n:d.length,delta:round(mean),min:round(Math.min(...d)),max:round(Math.max(...d)),
    wins:d.filter(x=>x>0).length, ties:d.filter(x=>x===0).length}
}
