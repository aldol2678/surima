import { point, pos, dist, clamp } from './arena.mjs';

const offset = (p,a,r) => point(p.x+Math.sin(a)*r,p.z+Math.cos(a)*r);
const bearing = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const bad = s => s==='fire' || s==='ice';

// Slab intersection against expanded, closed wall rectangles. Avoid per-metre
// grid lookups in the graph, including when two distant corners are connected.
function crosses(a,b,l,t,h,z) {
  const dx=b.x-a.x, dz=b.z-a.z;
  let enter=0, exit=1;
  if(!dx) {if(a.x<=l || a.x>=h) return false;}
  else {
    const x0=(l-a.x)/dx, x1=(h-a.x)/dx;
    enter=Math.max(enter,Math.min(x0,x1));exit=Math.min(exit,Math.max(x0,x1));
  }
  if(!dz) {if(a.z<=t || a.z>=z) return false;}
  else {
    const z0=(t-a.z)/dz, z1=(z-a.z)/dz;
    enter=Math.max(enter,Math.min(z0,z1));exit=Math.min(exit,Math.max(z0,z1));
  }
  return enter<exit;
}
function pathOpen(map,a,b,r) {
  return !map.blocked(b.x,b.z,r) && !map.walls.some(w=>
    crosses(a,b,w[0]-r,w[1]-r,w[2]+r,w[3]+r));
}

// Local visibility graph. Only consider corners when a direct step is unsafe.
// A route is consumed one waypoint at a time and checked anew on the next decision.
function navigate(map, from, goal, radius, stats) {
  if (!goal || dist(from,goal)<.16) return null;
  const pass = p=>!map.blocked(p.x,p.z,radius);
  const start = map.surface(from);
  function cost(a,b) {
    if(!pathOpen(map,a,b,radius)) return Infinity;
    let cost=dist(a,b);
    for(const {x,z,kind} of map.ground.cells.values()) {
      if(!bad(kind) || (a===from && start===kind && Math.abs(x-a.x)<=1 && Math.abs(z-a.z)<=1)) continue;
      if(crosses(a,b,x-1.05,z-1.05,x+1.05,z+1.05)) cost+=kind==='fire'?22:3;
    }
    return cost;
  }
  const straight=cost(from,goal);
  if (straight<=dist(from,goal)+.01) return goal;
  const nodes=[from,goal];
  function corners(l,t,h,b,r) {
    for (const x of [l-r,h+r]) for (const z of [t-r,b+r]) {
      const p=point(x,z);
      if(pass(p) && !bad(map.surface(p)) && nodes.length<36) nodes.push(p);
    }
  }
  for(const w of map.walls) corners(...w,radius+.18);
  for(const c of map.ground.cells.values()) {
    if (bad(c.kind) && dist(c,from)<10) corners(c.x-1,c.z-1,c.x+1,c.z+1,.26);
  }
  stats.nodes+=nodes.length;
  const score=nodes.map(()=>Infinity), first=[], done=new Set();
  score[0]=0;
  for(let step=0; step<14; step++) {
    let i=-1, best=Infinity;
    for(let j=0;j<nodes.length;j++) {
      if(done.has(j)) continue;
      const f=score[j]+dist(nodes[j],goal);
      if(f<best) {best=f;i=j;}
    }
    if(i<0 || i===1) break;
    done.add(i);
    for(let j=1;j<nodes.length;j++) {
      if(done.has(j) || score[i]+dist(nodes[i],nodes[j])>=score[j]) continue;
      const d=score[i]+cost(nodes[i],nodes[j]);
      if(d<score[j]) {score[j]=d;first[j]=i===0?nodes[j]:first[i];}
    }
  }
  return first[1] || null;
}

export function squad(map) {
  const claims=new Map(), signals=new Map(), memory=new Map();
  let cancelled=0;
  function release(id) { if(claims.delete(id)) cancelled++; }
  function sweep(tick, active) {
    for(const [id,c] of claims) if(tick>=c.end || !active.has(id)) release(id);
    for(const [id,s] of signals) if(tick>=s.end || !active.has(id)) signals.delete(id);
  }
  // No hero, run, field, input buffer or spell cooldown in this interface.
  function decide(o) {
    const {id, skill, tick, self, seen, spot, mates, age, home, radius}=o;
    const m=memory.get(id) || {side:id%2?1:-1, safe:home, until:0};
    memory.set(id,m);
    if(!bad(map.surface(self))) m.safe=pos(self);
    const stats={nodes:0}, candidates=[];
    let reason='접근', aim=seen && pos(spot), target=spot, attack=!!seen;
    const near=mates.filter(p=>dist(p,self)<6);
    const called=near.map(p=>signals.get(p.id)).find(Boolean);
    if(seen) signals.set(id,{point:pos(spot),end:tick+30});
    const d=dist(self,spot), a=bearing(spot,self);
    let lead=pos(spot);
    if(seen) {
      // Two separate sightings establish motion. A long gap (including
      // attack/recovery) invalidates the previous estimate.
      if(!m.sample || o.sample-m.sample.time>=.45) m.velocity=null;
      else if(o.sample>m.sample.time) {
        const dx=spot.x-m.sample.x, dz=spot.z-m.sample.z;
        const scale=Math.min(.22/(o.sample-m.sample.time),1.05/(Math.hypot(dx,dz)||1));
        m.velocity=point(dx*scale,dz*scale);
      }
      m.sample={...spot,time:o.sample};
      if(m.velocity) lead=point(spot.x+m.velocity.x,spot.z+m.velocity.z);
    } else {m.velocity=null;m.sample=null;}
    const moving=m.velocity && Math.hypot(m.velocity.x,m.velocity.z)>.25;
    const track=moving ? Math.atan2(m.velocity.x,m.velocity.z) : null;
    const along=moving ? Math.cos(a-track) : 0;
    function free(p) {
      return !map.blocked(p.x,p.z,radius) && dist(home,p)<o.leash &&
        ![...claims].some(([key,c])=>key!==id && dist(c.point,p)<1.6);
    }
    function pick(points, value) {
      let best, low=Infinity;
      for(const p of points) {
        const risk=map.surface(p);
        const score=!free(p) || risk==='fire' ? Infinity :
          value(p)+(risk==='ice'?4:0)+near.filter(q=>dist(q,p)<1.65).length*2;
        candidates.push({...p,score:Number.isFinite(score)?score:null,risk});
        if(score<low) {best=p;low=score;}
      }
      return best;
    }
    function reserve(p) {
      if(!p || !free(p)) {release(id);return;}
      if(claims.has(id) && dist(claims.get(id).point,p)>1) release(id);
      claims.set(id,{point:pos(p),end:tick+15});
    }
    if(!seen) {
      release(id);
      target=o.returning?home:called?.point || spot;
      reason=o.returning?'귀환':called?'동료 신호':'마지막 단서 수색';
    } else if(skill==='weave') {
      const inline=Math.abs(along)>.8;
      if(o.hpRatio<.35 && !m.retreated) {m.retreated=true;m.until=tick+42;}
      if(tick<m.until) {
        target=pick([0,.8,-.8].map(v=>offset(self,a+v,2)),p=>-dist(p,spot)) || self;
        reason='저체력 이탈'; attack=false; release(id);
      } else if((d<5.5 || inline && d<10) && age<1.65) {
        // A short lateral approach leaves room to sidestep the weaving dash.
        // Pick one reachable side, without moving the warning once it starts.
        let p=claims.get(id)?.point;
        if(!p || dist(p,spot)<5.5 || !free(p) || bad(map.surface(p)) ||
          !pathOpen(map,self,p,radius) || !map.clear(p,spot)) {
          p=pick([.85,-.85,.48,-.48,0].map(s=>offset(spot,a+s*m.side,6)),
            q=>pathOpen(map,self,q,radius) && map.clear(q,spot) ?
              dist(self,q)*.2+(track===null ? Math.cos(bearing(spot,q)-a) :
                Math.abs(Math.cos(bearing(spot,q)-track)))*3 : Infinity);
        }
        if(p) {reserve(p);target=p;attack=false;reason='돌진 거리 확보';}
      } else if(near.length && age<1.55 && d>=5.5) {
        // Keep an absolute flank point for .45 s. Revoke it if it catches fire.
        let p=claims.get(id)?.point;
        if(!p || tick>=m.hold || !free(p) || bad(map.surface(p))) {
          p=pick([1,-1].map(s=>offset(spot,a+s*m.side*.94,clamp(d*.82,5.5,8))),
            q=>dist(self,q)-Math.min(6,...near.map(v=>dist(v,q))));
          m.hold=tick+27;
        }
        if(p) {
          reserve(p); reason='빈 측면 선점'; target=p;
          attack=age>=1.05 || dist(self,p)<.6;
        }
      } else {
        release(id);reason=m.retreated?'전열 복귀':'돌진 접근';
        if(d<=8) {target=null;reason='돌진 준비';}
      }
    } else if(skill==='hop') {
      // Land on the shoulder of the observed route, without cutting off
      // the entire lane. Keep the centre of the warning within melee range.
      if(moving) {
        const side=Math.sin(a-track)<0?-1:1;
        lead=offset(offset(spot,track,.38),track+side*Math.PI/2,1.18);
      }
      const pads=[lead,spot,...Array.from({length:8},(_,i)=>offset(lead,i*Math.PI/4,1.43))];
      const p=d<=7 && pick(pads,q=>dist(self,q)>6.94 || map.hotPad(q) || !pathOpen(map,self,q,radius) ? Infinity :
        dist(q,lead)+.15*dist(self,q));
      aim=p || spot; attack=!!p; reason=p?'안전 착지':'발판 접근';
      if(p) {target=null;reserve(p);} else release(id);
    } else if(skill==='cover') {
      // Cover is a short diversion. A pile around a blind corner would
      // alternate with searching the last sighting at every LOS crossing.
      const cover=!o.exposed && age<1.85 && d>2.5 &&
        pick(map.debris.filter(p=>dist(self,p)<7 && dist(p,spot)<=d+1 &&
          pathOpen(map,self,p,radius) && map.clear(p,spot)),p=>dist(self,p)+dist(p,spot)*.64);
      if(cover) {
        reserve(cover);target=dist(self,cover)>.7?cover:null;
        reason=o.covered?'잔해 방어':'잔해로 이동';
      } else {release(id); reason=o.exposed?'노출 중 접근':'근접 압박';}
      // Wait a moment at contact instead of starting the wide swing
      // across the approach. Reset only outside contact range.
      if(d>3.5) m.brace=0;
      if(d<2.6 && along>.35 && !m.brace) m.brace=tick+30;
      if(d<2.6 && tick<m.brace) {
        attack=false;target=null;reason='근접 간격 유지';
      }
    } else if(skill==='veil') {
      let p=pick([0,.44,-.44,.82,-.82].map(v=>offset(spot,a+v,9)),
        q=>!map.clear(q,spot)?Infinity:dist(q,self)*.48+
          near.filter(n=>Math.cos(bearing(spot,n)-bearing(spot,q))>.93).length*3);
      // Near a pillar the two edges of the firing arc can alternate in
      // and out of sight. Break an A-B-A loop with a short commitment to
      // the reserved lane, checking sight, danger and range each time.
      const lane=claims.get(id)?.point;
      if(lane && p && dist(lane,p)>3 && free(lane) && !bad(map.surface(lane)) &&
          map.clear(lane,spot) && Math.abs(dist(lane,spot)-9)<1.5 &&
          !pathOpen(map,self,lane,radius) && !pathOpen(map,self,p,radius)) {
        if(m.previous && dist(m.previous,p)<1) m.hold=tick+27;
        if(tick<m.hold) p=lane;
      }
      m.previous=lane;
      target=p && dist(self,p)>.55?p:null;
      reserve(p);
      reason=o.casting?'시전 견제':'사선 분리';
      attack=o.casting || age>.92 || !target;
    } else if(skill==='jet') {
      // On a crossing, place the sighting on the edge of the fan. Leave
      // one side open without changing any of the three shot offsets.
      const base=bearing(self,spot);
      const lateral=moving ? Math.sin(track-base) : 0;
      const p=pick([0,-.4,.4].map(v=>offset(self,base+v,Math.min(d,10))),q=>{
        const dir=bearing(self,q);
        const spread=Math.abs(lateral)>.35 ? 3*(1-lateral*Math.sin(dir-base)/Math.sin(.4)) : 0;
        return [-.4,0,.4].filter(v=>!map.clear(self,offset(self,dir+v,d))).length*3+spread+
          dist(q,lead)*.25+near.filter(n=>Math.cos(bearing(self,n)-dir)>.96).length;
      });
      aim=p||spot; target=null; reason='세 갈래 고정';
      // Do not open a three-shot barrage on a single, newly acquired
      // sighting. The next distinct sample may also confirm a still target.
      if(!m.velocity) {attack=false;reason='통로 재확인';}
    }
    // Small, local delay for overlapping melee approaches, never after windup.
    if(attack && age<.85 && near.some(p=>p.winding && p.id<id)) {
      attack=false; reason='동료 진입 대기';
    }
    if(skill==='jet') target=null;
    if(seen && skill==='cover' && d<2.4) target=null;
    if(seen && skill==='weave' && d<5.5 && attack) target=null;
    let go=navigate(map,self,target,radius,stats);
    if(target && !go && dist(self,target)>.4) {
      m.failed=(m.failed||0)+1;
      go=m.failed<4 ? navigate(map,self,m.safe,radius,stats) :
        m.failed<8 ? navigate(map,self,spot,radius,stats) : navigate(map,self,home,radius,stats);
      reason=go?'안전 경로 복귀':'통로 대기';
    } else m.failed=0;
    if(go && target && go!==target && reason!=='안전 경로 복귀') reason+=' · 우회';
    // Yield sideways to an ally ahead. Keep the chosen side for a short time,
    // never cross a wall or enter a hazard to make room.
    if(go && dist(self,go)>.5 && !o.returning) {
      const angle=bearing(self,go);
      const ahead=near.filter(p=>dist(self,p)<2.45 &&
        Math.cos(bearing(self,p)-angle)>.42);
      if(ahead.length) {
        const side=m.passUntil>tick?m.pass:m.side;
        const options=[side,-side].map(s=>offset(self,angle+s*1.2,1.18));
        const avoid=pick(options,q=>!pathOpen(map,self,q,radius) || bad(map.surface(q))?
          Infinity:dist(q,go)*.25-Math.min(...near.map(p=>dist(p,q))));
        if(avoid && Math.min(...near.map(p=>dist(p,avoid)))>1.65) {
          if(!(m.passUntil>tick)) {m.pass=avoid===options[0]?side:-side;m.passUntil=tick+24;}
          go=avoid;reason+=' · 양보';
        }
      }
    }
    // A corner can be occupied throughout an ally's windup and rest.
    // If separation cancels our walk for a while, step around the ally.
    if(m.lastPlan!==undefined && tick-m.lastPlan>6) m.block=m.bypass=null;
    m.lastPlan=tick;
    if(go && !o.returning && go!==target) {
      const blocker=near.find(p=>dist(p,go)<.5 && dist(self,p)<1.35);
      if(!blocker) m.block=null;
      else if(m.block?.id!==blocker.id || dist(self,m.block.start)>.35) {
        m.block={id:blocker.id,start:pos(self),tick};
      } else if(tick-m.block.tick>=48) {
        const side=bearing(blocker,self);
        const around=pick([1,-1].map(s=>offset(blocker,side+s*1.3,1.75)),
          q=>pathOpen(map,self,q,radius) && !bad(map.surface(q)) ? dist(q,target) : Infinity);
        if(around) m.bypass={point:around,end:tick+36};
        m.block=null;
      }
    } else m.block=null;
    if(m.bypass) {
      const p=m.bypass.point;
      if(!go || o.returning || tick>=m.bypass.end || dist(self,p)<.28 ||
          !free(p) || bad(map.surface(p)) || !pathOpen(map,self,p,radius)) m.bypass=null;
      else {go=p;reason+=' · 모서리 양보';}
    }
    return {go,aim,attack,reason,target,candidates,count:stats.nodes+candidates.length};
  }
  return {decide,sweep,claims,signals,get cancelled(){return cancelled;}};
}
