import { dist, point, pos, roster, arenas } from './arena.mjs';
import { active, build, clock, game, xyz } from './game.mjs';

export const styles=['정지','횡이동','시야 끊기'];
// Generate the entire tape before constructing either game. No state feedback.
export function tape(seed,index,style) {
  return Array.from({length:3600},(_,tick)=>{
    const input={}, dir=seed%2?1:-1;
    if(style===1) {
      input.x=dir*(Math.floor((tick+69)/138)%2?-1:1);
      if(tick%201===144) input.dodge=true;
    }
    if(style===2) {
      const t=tick%390, side=index===1?-1:dir;
      const travel=index===0?99:index===1?65:96;
      input.x=side*(t<travel?1:t>=195 && t<195+travel?-1:0);
      if(index===2 && t%65===0) input.gate=[0,1,2,2,1,0][t/65];
      if(index===1 && tick===335) input.clear=point(-2,76);
    }
    if(tick%94===53) {
      const n=Math.floor(tick/94)+seed;
      input.cast={x:[-2,0,2,0,-4,4][n%6],z:[76,78,80,72][n%4],
        spell:['fire','water','ice','fire','water'][n%5]};
    }
    if(tick%470===64) input.cancel=true;
    return input;
  });
}

export function play(rules,options,inputs,hz=60,observe=()=>{}) {
  const g=game(rules,options);
  const frame=clock(()=>{
    if(!g.end && g.tick<inputs.length) {g.step(inputs[g.tick]); observe(g);}
  });
  while(!g.end && g.tick<inputs.length) frame(1/hz);
  return g;
}

export function measure(rules,options,inputs) {
  const {index,seed,smart,style}=options;
  let overlap=0, movingPairs=0, peak=0, lastHit=-Infinity, lastOwner=0, violations=0;
  const stalls=[], positions=[], per={}, watch=new Map(), airborne=new Set();
  const g=play(rules,options,inputs,60,g=>{
    const {tick,field,map,foes,events}=g;
    peak=Math.max(peak,foes.filter(f=>!f.dead && active(f)).length);
    const moving=[];
    for(const f of foes) {
      const k=g.kind(f), m=field.sense.of(f);
      const r=per[k.id]??={alive:0,fire:0,ice:0,cover:0,range:0,warnings:0,hits:0,
        moved:0,evaded:0,stalls:0,killAt:0,shots:0,landFire:0,landings:0};
      if(f.dead) {r.killAt ||= tick;watch.delete(f.id);continue;}
      r.alive++;
      if(map.surface(f)==='fire') r.fire++;
      if(map.surface(f)==='ice') r.ice++;
      if(f.covered) r.cover++;
      if(m.sees && dist(f,g.me)>=6 && dist(f,g.me)<=12) r.range++;
      if(f.act==='leap') airborne.add(f.id);
      else if(airborne.delete(f.id) && f.act==='rest') {
        r.landings++;if(map.surface(f)==='fire')r.landFire++;
      }
      // Deliberate attack queues, fixed turrets and idle waiting are not jams.
      const want=smart ? f.plan?.go : m.go || (f.act==='chase' &&
        (!m.sees || dist(f,m.spot)>({weave:10,hop:7,cover:2.5,veil:15}[k.skill]||15)) ? m.spot:null);
      if(!want || !k.speed || active(f) || f.daze>0 || f.act==='rest' || dist(f,want)<.45) {
        watch.delete(f.id);continue;
      }
      for(const other of moving) {
        movingPairs++;
        if(dist(f,other)<k.radius+g.kind(other).radius+.22) overlap++;
      }
      moving.push(f);
      const w=watch.get(f.id);
      if(!w || dist(f,w.start)>.45) watch.set(f.id,{start:pos(f),tick});
      else if(tick-w.tick===120) {
        r.stalls++;stalls.push({tick,id:k.id,at:xyz(f),goal:xyz(want)});
      }
    }
    for(const e of events) {
      if(!e.id) continue;
      const r=per[g.kind(foes[e.id-1]).id];
      if(e.type==='windup') r.warnings++;
      if(e.type==='shoot') r.shots++;
      if(e.type==='hurt' || e.type==='down') {
        r.hits++;
        if(e.first) {
          if(lastOwner!==e.id && tick-lastHit<rules.FieldRules.FIRST_GAP*60-1e-6) violations++;
          lastHit=tick;lastOwner=e.id;
        }
      }
      if(e.type==='resolved' && e.moved) {r.moved++; if(!e.hit) r.evaded++;}
    }
    if(tick===1 || tick%60===0 || g.end) positions.push([tick,...xyz(g.me),...foes.flatMap(f=>f.dead?[null,null]:xyz(f))]);
  });
  const stuck=[...watch.values()].some(w=>g.tick-w.tick>=120);
  return {build,arena:arenas[index].name,index,style:styles[style],seed,smart,hash:g.hash,
    tick:g.tick,end:g.end,hp:g.field.hp,hits:g.field.stats.hits,kills:g.run.stats.kills,
    firstKill:g.run.stats.kills?Math.min(...Object.values(per).map(o=>o.killAt||Infinity)):null,
    overlap,movingPairs,peak,violations,stalls,stuck,cancelled:g.team.cancelled,per,positions};
}

export function aggregate(rows) {
  const summary={};
  const mean=(n,d)=>d?+(n/d).toFixed(4):null;
  for(const smart of [false,true]) for(const style of [...styles,'전체']) {
    const set=rows.filter(r=>r.smart===smart && (style==='전체' || r.style===style));
    const sum=f=>set.reduce((a,r)=>a+f(r),0);
    const per={};
    for(const id of roster) {
      const s=k=>sum(r=>r.per[id][k]);
      per[id]=Object.fromEntries(Object.keys(set[0].per[id]).map(k=>[k,s(k)]));
      per[id].killed=sum(r=>Number(!!r.per[id].killAt));
    }
    const total=k=>Object.values(per).reduce((a,r)=>a+r[k],0);
    const kills=sum(r=>Number(!!r.kills));
    summary[style+(smart?' 개선':' 기존')]={n:set.length,per,
      seconds:mean(sum(r=>r.tick),set.length*60),hits:sum(r=>r.hits),kills:sum(r=>r.kills),
      firstKillSeconds:mean(sum(r=>r.kills?r.firstKill:0),kills*60),
      death:sum(r=>+(r.end==='down')),timeout:sum(r=>+(r.end==='timeout')),
      fire:mean(total('fire'),total('alive')),ice:mean(total('ice'),total('alive')),
      covered:sum(r=>+(r.per['057'].cover>0)),overlap:mean(sum(r=>r.overlap),sum(r=>r.movingPairs)),
      evaded:total('evaded'),moved:total('moved'),stalls:total('stalls'),
      stuckAtTimeout:sum(r=>+(r.stuck && r.end==='timeout')),
      peak:Math.max(...set.map(r=>r.peak)),violations:sum(r=>r.violations)};
  }
  return summary;
}
