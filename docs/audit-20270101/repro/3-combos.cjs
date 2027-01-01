/* 공방 조합을 모두 늘어놓고 마력·피해·간격의 이상값을 찾는다. one·dpm·dps는 한 적이 모두 맞는다고 본 어림값. node docs/audit-20270101/repro/3-combos.cjs */
const W=require('../../../workshop-rules.js');
const all=[];for(const r of W.allHeats())for(const f of [null,'big','swift'])all.push({...r,forge:f});
console.log('조합',W.allHeats().length,'벼리기 포함',all.length);
const bad=[];const rows=[];
const chk=(o,p)=>{for(const k in o){const v=o[k];if(typeof v==='number'&&!Number.isFinite(v))bad.push(p+k);else if(v&&typeof v==='object'&&k!=='recipe')chk(v,p+k+'.')}};
for(const r of all){const p=W.compile(r);chk(p,W.partsOf(r)+':');
 if(!(p.mana>0)||!(p.damage>0)||!(p.cast>0)||p.emits>W.MAX_EMIT)bad.push(W.partsOf(r)+' mana/damage/emits '+[p.mana,p.damage,p.cast,p.emits]);
 const life=r.form==='whirl'?4.6:1; const hits=p.count*(p.bounce?2:1);
 // 한 적에게 모두 맞았을 때: 겹침 1+.5+.25
 const stack=p.count===3?1.75:1;
 const sec=p.secret?p.shots.reduce((a,b)=>a+b,0)*life:null;
 const main=sec??(stack*(life)*(1)+ (r.end&&W.END[r.end].damage&&r.end!=='wood'?W.END[r.end].damage*(r.end==='char'?1:.5):0)+(p.trail?p.trail.dps*p.trail.life:0));
 rows.push({n:W.partsOf(r),form:r.form,prop:r.prop,mana:p.mana,t:W.interval(p,1),one:p.damage*main,dpm:p.damage*main/p.mana,dps:p.damage*main/W.interval(p,1),tap:p.damage*.35*main/W.interval(p,0),r:W.radiusAt(p.radius,1),trail:p.trail});}
console.log('이상값',bad.length,bad.slice(0,10));
const top=(k,f=()=>true)=>rows.filter(f).sort((a,b)=>b[k]-a[k]).slice(0,7).forEach(x=>console.log(k,x[k].toFixed(1),x.n,'mana',x.mana,'t',x.t.toFixed(2),'one',x.one.toFixed(0),'r',x.r.toFixed(1)));
for(const k of ['dpm','dps','tap','r'])top(k);
for(const f of Object.keys(W.FORMS))top('dpm',x=>x.form===f);
const q=k=>{const a=rows.map(x=>x[k]).sort((a,b)=>a-b);return [0,.1,.5,.9,1].map(t=>a[Math.floor(t*(a.length-1))].toFixed(1)).join(' ')};for(const k of ['mana','dpm','dps','tap','r'])console.log(k,q(k));
