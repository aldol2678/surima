/* 깃든 장비. 전투 중 생긴 물체는 이번 필드에만 남긴다.
   피해는 필드의 적중·약점·처치 경로를 거치고, 과제에는 실제로 성공한 수만 보낸다. */
type Point = { x: number; z: number };
type Effect = {
  id: string; owner: string; age: number; life: number; cast: any;
  at: Point; dir: Point; width: number; left: number;
  step: (dt: number) => void;
};
const effects: Effect[] = [];
const space = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function direction(a: Point, b: Point) {
  const d = space(a,b);
  return d > .001 ? {x:(b.x-a.x)/d, z:(b.z-a.z)/d} : {x:-Math.sin(player.yaw), z:-Math.cos(player.yaw)};
}
const offset = (a: Point, d: Point, m: number) => ({x:a.x+d.x*m, z:a.z+d.z*m});
const side = (d: Point) => ({x:d.z, z:-d.x});
const live = (f: any) => f && !f.dead && !f.hold && f.kind !== 'mill-post' && run.foes.includes(f);
const size = (f: any) => InvasionRules.KINDS[f.kind].radius;
const light = (f: any) => live(f) && InvasionRules.KINDS[f.kind].firm !== 0;
const ground = (p: Point) => FieldView.low(p.x,p.z);
const posts = () => FieldView.rain.pillars.filter((q: any) => q.state !== 'rise');
function near(a: Point, reach: number, list: any[] = run.foes, ok: (f: any) => boolean = live) {
  let closest;
  for (const f of list) {
    if (!ok(f)) continue;
    const d = space(f,a);
    if (d <= reach) { reach = d; closest = f; }
  }
  return closest;
}
function inside(e: Effect, at: Point, r: number) {
  const x = at.x - e.at.x, z = at.z - e.at.z, d = e.dir;
  return Math.abs(x*d.x + z*d.z) <= r + .25 && Math.abs(x*d.z-z*d.x) <= e.width + r;
}
function damage(e: Effect, f: any, n: number) {
  if (!live(f)) return;
  const amount = n * FieldView.weak(f);
  FieldView.watch(e.cast, () => run.wound(f,amount,'craft',0,0,0));
}
function credit(id: string, n = 1) {
  if (n > 0 && !FieldView.field.practice && !FieldView.field.inVillage && Growth.state().awake === id) Growth.proc(id, n);
}

// 모든 선·종이새·마법진을 한 번에 그린다. 형상이나 재질을 매 프레임 만들지 않는다.
let batch: any, pose: any, tint: any;
function part(p: Point, y: number, w: number, h: number, len: number, angle: number, color: number) {
  if (!batch) {
    batch = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
      new THREE.MeshBasicMaterial({transparent:true, opacity:.78, depthWrite:false}), 128);
    batch.frustumCulled = false; batch.count = 0;
    pose = new THREE.Object3D(); tint = new THREE.Color();
    FieldView.set.group.add(batch);
  }
  if (batch.count >= 128) return;
  pose.position.set(p.x, y, p.z); pose.rotation.y = angle; pose.scale.set(w,h,len); pose.updateMatrix();
  batch.setMatrixAt(batch.count, pose.matrix);
  batch.setColorAt(batch.count++, tint.setHex(color));
}
function ring(p: Point, r: number, color: number, height = .09) {
  const y = ground(p) + height;
  for (let i=0;i<16;i++) {
    const a = i*Math.PI/8, d = {x:Math.sin(a),z:Math.cos(a)};
    part(offset(p,d,r),y,.36*r,.058,.07,a,color);
  }
}
function strand(a: Point,b: Point, color: number, h = .55) {
  const d = direction(a,b);
  part(offset(a,d,space(a,b)/2), (ground(a)+ground(b))/2+h,.065,.065,space(a,b),Math.atan2(d.x,d.z),color);
}
function reset() {
  mark = null; effects.length = 0;
  if (batch) {
    batch.removeFromParent(); batch.geometry.dispose(); batch.material.dispose(); batch.dispose();
    batch = pose = tint = null;
  }
}
function active(e: Effect) {
  const field = FieldView.field;
  return e.life > 0 && field.phase === 'play' && field.practice === e.cast.practice &&
    (field.practice || !field.inVillage) && e.owner === Growth.state().awake;
}
function tick(dt: number) {
  if (mark && (!live(mark.f) || FieldView.field.time >= mark.until || FieldView.field.inVillage ||
      Growth.state().awake !== 'folding-book')) mark = null;
  if (!effects.length || FieldView.field.scene) return;
  if (batch) batch.count = 0;
  for (let i = effects.length-1; i>=0; i--) {
    const e = effects[i];
    if (active(e)) {
      e.age += dt; e.life -= dt;
      e.step(dt);
    }
    if (!active(e)) effects.splice(i,1);
  }
  if (batch) {
    if (!effects.length) batch.count = 0;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  }
}

function stitch(e: Effect) {
  const a = near(e.at,3,run.foes,light);
  if (!a) { e.life = 0; return; }
  const b = near(a,6,run.foes,f => f !== a && light(f));
  const post = !b && near(a,6,posts(),()=>true);
  const pin = {x:a.x,z:a.z};
  credit(e.owner,b ? 2 : 1);
  e.step = () => {
    if (!live(a) || b && !live(b)) { e.life=0; return; }
    const end = b || pin;
    if (post && FieldView.rain.of(post.id) === post) {
      const l = post.h * Math.sin(post.a);
      pin.x = post.x + post.hx*l; pin.z = post.z + post.hz*l;
    }
    const pull = Math.max(0,space(a,end)-5)/(b?2:1), dir = direction(a,end);
    if (pull) {
      FieldView.field.move(a,dir.x*pull,0,dir.z*pull);
      if (b) FieldView.field.move(b,-dir.x*pull,0,-dir.z*pull);
    }
    strand(a,end,0xff9cde); ring(a,.55,0xffb7ed);
    if (b) ring(b,.55,0xffb7ed);
  };
}
function trap(e: Effect, n:number) {
  const p = posts().filter((q:any)=>q.state==='stand');
  const one = near(e.at,6,p,()=>true);
  const two = one && near(e.at,6,p,q=>q!==one && space(q,one)>1);
  const a = two ? one : offset(e.at,side(e.dir),-3), b = two || offset(e.at,side(e.dir),3);
  e.at = {x:(a.x+b.x)/2,z:(a.z+b.z)/2}; e.width = space(a,b)/2; e.dir = side(direction(a,b));
  e.step = () => {
    strand(a,b,0xff79c5,.28);
    for (const f of run.foes) if (live(f) && inside(e,f,size(f))) {
      if (two && size(f)>.65) for (const post of [a,b]) {
        const d = direction(post,e.at);
        FieldView.rain.ram(post.x,post.z,d.x,d.z,.3);
      }
      FieldView.field.dazed(f,1.5); damage(e,f,n); e.life = 0; break;
    }
  };
}

// 새 여덟이 피해 예산을 나눠 갖는다. 적 탄을 가로챈 새는 적을 맞히지 않는다.
let mark: any = null;
function birds(e: Effect, n:number, target: Point) {
  const initial = near(target,6);
  const flock = Array.from({length:8},(_,i) => {
    const at = offset(player.pos,side(e.dir),(i-3.5)*.25);
    return {at, t:-i*.035};
  });
  e.step = dt => {
    for (let i=flock.length-1;i>=0;i--) {
      const b = flock[i];
      if ((b.t+=dt)<0) continue;
      const f = live(initial) ? initial : near(b.at,3), end = f || target;
      const d = direction(b.at,end), step = Math.min(space(b.at,end),dt*26);
      b.at = offset(b.at,d,step);
      const yaw = Math.atan2(d.x,d.z);
      const h = ground(b.at)+1+.22*Math.sin(13*b.t+i);
      for (const s of [-1,1]) part(offset(b.at,side(d),.10*s),h,.25,.065,.14,yaw+s*.55,i%2?0xfff7db:0x9ceaff);
      const shot = FieldView.field.shots.find((v:any)=>v.kind==='spore' && !v.swing?.missed &&
        space(v,b.at)<.75 && Math.abs(v.y-h)<1);
      if (shot) {
        FieldView.field.shots.splice(FieldView.field.shots.indexOf(shot),1);
        if (!shot.trial) credit('folding-book');
        flock.splice(i,1);
      } else if (space(b.at,end) <= (f ? size(f)+.15 : .15)) {
        if (f) {
          f.blind = Math.max(f.blind || 0,2);
          damage(e,f,n/8); mark = {f, until:FieldView.field.time+5};
        }
        flock.splice(i,1);
      }
    }
    if (!flock.length) e.life = 0;
  };
}
function guide(p:any, shot:any) {
  if (shot.spot || p.skill?.access === 'item' || !mark || !live(mark.f) || mark.until <= FieldView.field.time || Growth.state().awake !== 'folding-book') return;
  const f = mark.f;
  mark = null;
  if (space(f,player.pos) <= 35) shot.dir.set(f.x-shot.from.x,f.y+1-shot.from.y,f.z-shot.from.z).normalize();
}

function spin(e: Effect) {
  const f = near(e.at,3,run.foes,light);
  if (!f) {
    const p = near(e.at,3,posts(),q=>q.state==='stand');
    if (p) FieldView.rain.ram(p.x,p.z,e.dir.x,e.dir.z,.5);
    e.life=0; return;
  }
  if (!FieldView.field.dazed(f,2)) {e.life=0; return;}
  credit('top-charm');
  e.step = dt => {
    if (!live(f)) {e.life=0;return;}
    f.face+=dt*12; ring(f,.8,0xffcf6d,1);
    if (e.life<=0) {f.kx+=e.dir.x*12; f.kz+=e.dir.z*12; f.ky+=4;}
  };
}
function disc(e: Effect, n: number, caught: ()=>void) {
  const start = {x:player.pos.x,z:player.pos.z}, seen = [new Set(),new Set()];
  e.step = () => {
    const pass = e.age<.5 ? 0 : 1;
    const p = offset(start,e.dir,16*Math.max(0,1-Math.abs(2*e.age-1)));
    for (const f of run.foes) if (live(f) && !seen[pass].has(f) && space(f,p)<size(f)+1) {
      seen[pass].add(f); damage(e,f,n/2);
    }
    ring(p,.8,0xffd149,1);
    if (pass && space(p,player.pos)<1.3) { e.life=0; caught(); FieldView.tell('원반 회수 · 대기 1초',1); }
  };
}
function stagger(f:any, t:number) {
  if (light(f)) { FieldView.field.dazed(f,t); return; }
  if (f.kind !== 'giant' || f.act==='stun') return;
  f.act='stun'; f.t=0; f.stun=t*(1+Growth.stats().stagger/100);
  FieldView.field.sense.cancel(f.swing);
}
function pad(e:Effect) {
  const touched = new Set();
  let on = false;
  e.step = () => {
    ring(e.at,2,0x66ebff);
    const here = space(e.at,player.pos)<=2;
    if (here && !on && player.onGround) {player.vel.y=11; player.onGround=false;}
    on = here;
    for (const f of run.foes) if (live(f)) {
      if (f.move==='slam' && f.act==='windup' && f.cue && f.t>f.cue.full-.12 && space(e.at,{x:f.ax,z:f.az})<=2) stagger(f,1.6);
      if (space(f,e.at)>2) touched.delete(f);
      else if (light(f) && !touched.has(f)) {touched.add(f); f.ky = 8;}
    }
  };
}
function ward(e:Effect, aim: Point) {
  // 벽은 조준점 방향으로 몸 앞에 세우고, 거울이 보낼 목적지는 따로 보관한다.
  e.at = offset(player.pos,e.dir,2);
  e.width = 2.8;
  e.left = e.id==='s060' ? 3 : 1;
  e.cast.target = near(aim,4);
  e.step = () => {
    const col = e.id==='s060'?0xffebac:e.id==='s064'?0x79f6ff:0xd7baff;
    const rot = Math.atan2(e.dir.x,e.dir.z), h = ground(e.at);
    for (let i=-3;i<=3;i++) part(offset(e.at,side(e.dir),i*.8),h+1.3,.78,2.6,.065,rot+(i%2)*.15,col);
    for (let i=0;i<e.left;i++) part(offset(e.at,side(e.dir),(i-(e.left-1)/2)*.5),h+2.85,.2,.2,.2,rot,col);
    for (const f of run.foes) if (live(f) && f.act==='dash' && inside(e,f,size(f))) {
      if (e.id==='s064') {
        stagger(f,1.5);
        if (light(f)) {f.kx+=e.dir.x*13; f.kz+=e.dir.z*13;}
        damage(e,f,InvasionRules.KINDS[f.kind].damage*(e.age<.35?2:1));
      }
      if (e.id!=='s067') { e.life=0; break; }
    }
  };
}
function gearBlock(s:any,x=s.x,z=s.z) {
  if (s.kind==='ring' || s.swing?.missed || s.trial) return false;
  for (const e of effects) {
    if (!active(e)) continue;
    if (s.kind==='rock' && e.id==='s063' && space({x,z},e.at)<=2) {
      FieldView.tell('바위가 튕겨 나갔다',1);
      return true;
    }
    if (!['s060','s064','s067'].includes(e.id) || !inside(e,{x,z},s.r) || s.y>ground(e.at)+3+s.r) continue;
    if (--e.left<=0) e.life=0;
    if (e.id==='s060') { credit('folding-book'); return true; }
    const f = e.id==='s067' && live(e.cast.target) ? e.cast.target : s.owner || s.by;
    if (live(f)) {
      const twice = e.id==='s064' ? e.age<=.35 : ['light','lightning'].includes(s.swing?.element || s.element);
      damage(e,f,s.damage*(twice?2:1));
      if (e.id==='s067') credit('hand-mirror');
      FieldView.tell(twice?'정확한 반사 · 피해 두 배':'투사체 반사',1);
    }
    return true;
  }
  return false;
}

function slides(e:Effect,p:Point) {
  const dx=p.x-e.at.x,dz=p.z-e.at.z,d=e.dir;
  const length=dx*d.x+dz*d.z;
  return length>=0 && length<=14 && Math.abs(dx*d.z-dz*d.x)<1.3;
}
function gearSpeed() {
  return effects.some(e=>e.id==='s065' && active(e) && slides(e,player.pos)) ? 1.6 : 1;
}
function slide(e:Effect) {
  const moving = new Set<any>(), angle = Math.atan2(e.dir.x,e.dir.z);
  e.step = dt => {
    for (let i=0;i<14;i++) {
      const s = offset(e.at,e.dir,i+.5);
      part(s,ground(s)+.06,2.6,.04,.9,angle,i%2?0x87d0ff:0xbbefff);
    }
    for (const f of run.foes) if (light(f) && f.y<ground(f)+.6 && slides(e,f)) {
      if (!moving.has(f) && Math.hypot(f.vx,f.vz)<.1) continue;
      moving.add(f);
      const was = {x:f.x,z:f.z};
      FieldView.field.move(f,e.dir.x*dt*12,0,e.dir.z*dt*12);
      if (space(f,was)<dt*2 || !slides(e,f)) {
        moving.delete(f); FieldView.field.dazed(f,.8);
      }
    }
  };
}
function grip(e:Effect) {
  const f=near(e.at,3,run.foes,light);
  if (f) {
    const at={x:f.x,z:f.z};
    e.life=2;
    e.step=()=>{
      if (!live(f)) {e.life=0;return;}
      FieldView.field.move(f,at.x-f.x,0,at.z-f.z);
      ring(at,.85,0xf5b657);
    };
    return;
  }
  const post=near(e.at,4,posts(),()=>true);
  if (!post) { e.life=0;return; }
  e.step=()=>{
    if (FieldView.rain.of(post.id)!==post) {e.life=0;return;}
    if (post.state==='fall') physEngine.slowPillar(post.id,0);
    else if (post.a>0) physEngine.pushPillar(post.id,post.tx,post.tz,0,post.a);
    ring(post,post.w+.3,0xf5b657);
  };
}
function mirror(e: Effect) {
  const distracted = new Set<any>();
  e.step = ()=>{
    const y=ground(e.at);
    for (let i=0;i<4;i++) part(e.at,y+1.4,.8,2.8,.25,i*Math.PI/4,0xa7e7fa);
    ring(e.at,2.7,0xbb97ff);
    for (const f of run.foes) if (light(f) && !distracted.has(f) && space(f,e.at)<=2.7+size(f)) {
      distracted.add(f); f.blind=Math.max(f.blind || 0,2);
      f.face=Math.atan2(e.at.x-f.x,e.at.z-f.z); FieldView.field.dazed(f,2);
    }
  };
}
// 빛·전류가 기둥을 지나면 다음 기둥으로만 보낸다. 한 시전으로 재귀 전송하지 않는다.
function relay(cast:any, at:Point) {
  if (cast.relayed || effects.length<2) return;
  const els=CR.PROPS[cast.plan.prop]?.els || [];
  if (!els.includes('light') && !els.includes('lightning')) return;
  const mirrors=effects.filter(e=>e.id==='s068' && active(e));
  const source=mirrors.find(e=>space(at,e.at)<2);
  const dest=mirrors.find(e=>e!==source);
  if (!source || !dest) return;
  cast.relayed=true;
  const f=near(dest.at,4);
  if (f && cast.body>0) FieldView.watch(cast,()=>run.wound(f,cast.body*.5*FieldView.weak(f,cast.plan.prop),'craft',0,0,0));
}
const lifetimes: Record<string,number> = {
  s057:6,s058:20,s059:3,s060:8,s061:2,s062:1,s063:10,s064:2,s065:7,s066:5,s067:3,s068:18
};
const info: Record<string,string> = {
  s057:'가까운 적 둘을 실로 묶습니다. 혼자라면 기둥이나 땅에 묶입니다. 6초간 5m 이내.',
  s058:'20초 동안 줄을 칩니다. 처음 걸린 적이 넘어지며 큰 적이면 양편의 기둥도 넘어집니다.',
  s059:'종이새 여덟 마리가 적의 눈을 가리고 날아오는 탄을 막습니다. 다음 탄이나 칼날을 적에게 유도합니다.',
  s060:'몸 앞에 8초 동안 성벽을 세워 투사체 세 발을 막습니다. 돌진에 찢어집니다.',
  s061:'적을 2초 동안 돌려 내던집니다. 기둥을 겨누면 기둥이 넘어집니다.',
  s062:'16m를 왕복하며 두 번 벱니다. 돌아오는 원반을 받으면 남은 대기가 1초로 줄어듭니다.',
  s063:'반경 2m의 발판이 10초 동안 적과 나를 띄웁니다. 바위를 튕기고 거인의 내려치기를 막습니다.',
  s064:'몸 앞에서 투사체나 돌진을 한 번 되돌립니다. 0.35초 안에 되돌리면 피해가 두 배입니다.',
  s065:'14m 길에서 적을 미끄러뜨리고 내 이동 속도를 7초간 길 위에서 1.6배로 높입니다.',
  s066:'적의 발을 2초간 붙듭니다. 공격은 막지 못합니다. 기둥을 겨누면 5초간 기울기를 늦춥니다.',
  s067:'몸 앞에서 투사체를 한 발 막아 겨눈 적이나 발사자에게 반사합니다. 빛과 번개는 피해가 두 배입니다.',
  s068:'18초간 거울을 세워 적을 2초간 혼란에 빠뜨립니다. 빛·번개 피해의 절반을 다른 거울로 전달합니다.'
};
function cast(p:any,c:number,shot:any,caught:()=>void) {
  const id=p.skill.id, field=FieldView.field;
  if (field.inVillage && !field.practice) return;
  const at=shot.spot || FieldView.spot({form:'erupt'});
  const dir=direction(player.pos,at);
  const body=CR.bodyAt(p,c);
  const origin={x:player.pos.x,z:player.pos.z};
  const e:Effect={id,owner:Growth.state().awake,age:0,life:lifetimes[id],cast:{plan:p,practice:field.practice,c,body},
    at,dir,width:0,left:0,step:()=>{}};
  FieldView.cast(e.cast);
  switch (id) {
    case 's057': stitch(e); break;
    case 's058': trap(e,body); break;
    case 's059': birds(e,body,at); break;
    case 's061': spin(e); break;
    case 's062': disc(e,body,caught); break;
    case 's063': pad(e); break;
    case 's060': case 's064': case 's067': ward(e,at); break;
    case 's065': e.at=origin; slide(e); break;
    case 's066': grip(e); break;
    case 's068': mirror(e); break;
    default: return;
  }
  if (!e.life) return;
  const prior=effects.filter(o=>o.id===id && o.life>0);
  if (prior.length>=(id==='s068'?3:id==='s058'?1:2)) prior[0].life=0;
  effects.push(e);
}
export default {gearSpeed,gearBlock,tick,reset,guide,relay,cast,info};
