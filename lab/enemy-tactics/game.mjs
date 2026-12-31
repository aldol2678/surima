import { arena, roster, pos, point, dist, clamp } from './arena.mjs';
import { squad } from './tactics.mjs';

const dt=1/60;
export const active=f=>['windup','dash','leap'].includes(f.act);
export const build='enemy-4 / 0cb353a8';
export const xyz=p=>[+p.x.toFixed(3),+p.z.toFixed(3)];

// Each participant comes from a real practice encounter. Join the isolated
// trial objects into a single pack using populate's multi-foe rhythm.
function pack(field, run, keys, spawns, rand) {
  field.packs.length=0;
  field.fill(run);
  const rhythm=keys.length>1?{next:0,hit:-Infinity,by:-1}:null;
  const foes=keys.map((id,i)=>{
    if(!field.encounter('isle-'+id,true)) throw Error(id);
    const f=field.practice;
    field.sense.remove(f);
    field.packs.pop(); field.practice=null;
    const [sx,sz]=spawns[i%spawns.length];
    const x=sx+(rand()-.5)*.7, z=sz+(rand()-.5)*.7;
    Object.assign(f,{x,z,hx:x,hz:z,tx:x,tz:z,face:Math.atan2(-x,81-z),
      side:i%2?1:-1,covered:false,rhythm});
    field.sense.add(f,{pack:0,home:{x,z}});
    return f;
  });
  run.foes=[...foes]; // encounter removes previous occupants of the reused slot.
  field.packs.push({x:0,z:76,i:0,single:'trial',foes:[...foes],kinds:foes.map(f=>f.kind),gone:0});
  field.practice=foes[0];
  return foes;
}

export function game(rules, options={}) {
  const {FieldRules:F,Bestiary:B,InvasionRules:I}=rules;
  const {index=0,seed=11,smart=true,ids=roster,trace,profile}=options;
  const map=arena(rules,index), team=squad(map);
  const field=F.createField(), run=I.createRun(seed,{range:true});
  const random=F.rng(seed), kind=f=>B.byKind[f.kind];
  const me={x:0,y:0,z:81,vx:0,vz:0,gait:'still',eye:{has:()=>true}};
  const spawns=options.spawns || (ids.length===1?[[0,72]]:map.spec.spawn);
  const foes=pack(field,run,ids,spawns,random);
  const {sense}=field;
  const update=sense.update;
  // Practice grass uses the normal sense multiplier, not invisibility.
  sense.update=(dt,hero,eye)=>update(dt,{...hero,grass:field.hidden=map.hidden(hero)},eye);
  Object.assign(field.io,{
    walk:(x,y,z,dx,dz,r)=>map.move(x,z,dx,dz,r/.95),
    hide:map.cover.blocked,wall:map.cover.blocked,rubble:map.rubble,
    ice:(x,z)=>Number(map.ground.at(x,z)?.kind==='ice')
  });
  const world={...field,crush:()=>[]};
  let tick=0, end='', ready=0, casting=null, flash=null, hash=2166136261;
  const pending=new Map(), events=[];
  function emit(type,id,more={}) {
    const event={tick,type,id,...more};
    events.push(event);
    trace?.(event);
  }
  const bodies=()=>[{...pos(me),radius:F.BODY.r},...run.foes.map(f=>({...pos(f),radius:kind(f).radius}))];
  function advanceHero(input) {
    if(input.gate!==undefined) map.close(input.gate,bodies());
    if(input.clear) {
      const pick=map.debris.slice().sort((a,b)=>dist(a,input.clear)-dist(b,input.clear))[0];
      if(pick) {map.debris.splice(map.debris.indexOf(pick),1);emit('clear',0,pos(pick));}
    }
    const x=input.x||0, z=input.z||0, length=Math.max(1,Math.hypot(x,z));
    if(input.dodge) field.dodge(x || (!z?1:0),z,false);
    const dash=field.pushOf(dt), traction=map.surface(me)==='ice'?.085:1;
    me.vx+=(x/length*5.6*field.drag-me.vx)*traction;
    me.vz+=(z/length*5.6*field.drag-me.vz)*traction;
    const p=map.move(me.x,me.z,(dash?dash[0]:me.vx)*dt,(dash?dash[1]:me.vz)*dt,F.BODY.r);
    me.gait=dist(me,p)>.001?'walk':'still'; me.x=p.x;me.z=p.z;
    field.tick(dt);
    if(input.cast && tick>=ready && !casting) {
      casting={...pos(input.cast),spell:input.cast.spell,until:tick+20};
      emit('cast',0,{spell:casting.spell});
    }
    if(input.cancel || dash) casting=null;
    if(casting && tick===casting.until) {
      const p=casting, prop=p.spell;
      if(map.clear(me,p) && !map.blocked(p.x,p.z) && dist(me,p)<=16) {
        if(prop==='ice') map.ground.apply(1,p);
        map.ground.apply({ice:5,fire:0,water:1}[prop],p);
        run.hurt(p.x,.5,p.z,1.55,24,prop,0,null,{
          mult:f=>map.clear(p,f)?B.power(f,me.x,me.z,prop,field.time):0
        });
        for(const e of run.events) if(e.type==='hurt' && e.cause===prop) field.struck(e.foe,prop);
        field.noiseAt(me.x,me.z,8);
        flash={...p,until:tick+14};
      } else emit('blocked',0);
      ready=tick+24;casting=null;
    }
  }
  function plan(f) {
    const k=kind(f), m=sense.of(f);
    f.lab=smart;
    if(!smart) return;
    if(f.act!=='chase' && f.act!=='back' && !(f.act==='idle' && m.go)) {
      f.plan=null;return;
    }
    // 5 Hz sense snapshots can outlive line of sight. Veto stale visibility
    // immediately. The policy still gets only the sampled spot and time.
    const seen=f.act==='chase' && m.sees &&
      sense.canSee(f,me.x,0,me.z,sense.rules.chest,field.hidden?sense.rules.grass:1);
    const returning=f.act==='back' || m.state==='back';
    if(!f.plan || (tick+f.id)%6===0 || f.plan.seen!==seen || f.plan.returning!==returning) {
      const start=profile && performance.now();
      const observation={tick,id:f.id,self:pos(f),skill:k.skill,age:f.t,seen,
        casting:seen && !!casting,sample:seen?m.seen:null,returning,
        spot:pos(m.go && f.act==='idle'?m.go:m.spot),home:pos(m.home),
        mates:run.foes.filter(p=>p!==f && !p.dead && dist(p,f)<6)
          .map(p=>({...pos(p),id:p.id,winding:active(p)})),
        covered:f.covered,exposed:f.exposed>0,radius:k.radius,leash:k.leash,hpRatio:f.hp/k.hp};
      const intent=team.decide(observation);
      f.plan={...intent,seen,returning};
      if(profile) profile(performance.now()-start,intent.count);
      if(trace) emit('decision',f.id,{observation,...intent});
    }
    if(k.skill==='hop' && f.plan.attack) {
      const pad=f.plan.aim;
      if(!map.clear(f,pad) || map.hotPad(pad) || dist(f,pad)>7) f.plan.attack=false;
    }
  }
  // A warning is resolved after the body and every associated shot have left.
  function collect() {
    for(const e of field.events) {
      const f=e.foe || e.from?.owner || e.from;
      const id=f?.id || 0;
      if(e.type==='windup') {
        pending.set(f.swing,{id,tick,from:pos(me),hit:false,move:f.move});
        emit('windup',id,{move:f.move,first:!!f.swing.first,angle:f.face,aim:[f.ax,f.az]});
      } else if(e.type==='hurt') {
        const s=e.from?.swing;
        if(pending.has(s)) pending.get(s).hit=true;
        emit('hurt',id,{damage:e.damage,first:!!s?.first});
      } else if(e.type==='down') {
        // hurt is omitted on lethal damage in field-rules. A single matching
        // outstanding attack suffices for attribution, otherwise leave unknown.
        const final=[...pending].filter(([,w])=>kind(foes[w.id-1]).name===e.who);
        if(final.length===1) final[0][1].hit=true;
        emit('down',final.length===1?final[0][1].id:0,{who:e.who});
      } else emit(e.type,id,{cause:e.cause});
    }
    for(const e of run.events) if(['hurt','die'].includes(e.type))
      emit(e.type==='die'?'kill':'wound',e.foe.id,{damage:e.damage,cause:e.cause});
    for(const [s,w] of pending) {
      if(foes.some(f=>!f.dead && active(f) && f.swing===s) || field.shots.some(p=>p.swing===s)) continue;
      emit('resolved',w.id,{hit:w.hit,moved:dist(w.from,me)>.65,move:w.move});
      pending.delete(s);
    }
    run.events.length=field.events.length=0;
  }
  // Fingerprint logical outcomes only. Timing samples and debug data never feed back.
  function mix(n) { hash=Math.imul(hash^(n|0),16777619); }
  function digest() {
    mix(tick);mix(field.hp*1000);mix(me.x*1e4);mix(me.z*1e4);
    for(const f of foes) {
      mix(f.x*1e4);mix(f.z*1e4);mix(f.hp*1e3);mix(f.face*1e4);
      for(let i=0;i<f.act.length;i++) mix(f.act.charCodeAt(i));
    }
    for(const s of field.shots) {mix(s.x*1e4);mix(s.z*1e4);}
    for(const e of events) if(e.type!=='decision') {
      const str=JSON.stringify(e);
      for(let i=0;i<str.length;i++) mix(str.charCodeAt(i));
    }
  }
  function step(input={}) {
    if(end) return;
    tick++;events.length=0;
    map.environment(tick,run.foes,map.gate?bodies():[]);
    advanceHero(input);
    field.step(dt,run,me);
    team.sweep(tick,new Set(run.foes.filter(f=>!f.dead && f.act==='chase').map(f=>f.id)));
    for(const f of run.foes) {
      if(f.dead) continue;
      if(kind(f).skill==='cover' && (!map.rubble(f.x,f.z) || f.exposed>0)) f.covered=false;
      plan(f);
    }
    run.step(dt,world);
    for(const f of run.foes) if(f.covered && !map.rubble(f.x,f.z)) f.covered=false;
    collect();
    if(field.phase==='down') end='down';
    else if(!run.foes.length) end='clear';
    else if(tick>=3600) end='timeout';
    digest();
    if(trace) {
      for(const f of run.foes) {
        const m=sense.of(f);
        trace({tick,id:f.id,type:'state',act:f.act,sense:m.state,seen:m.sees,spot:xyz(m.spot),
          at:xyz(f),hero:xyz(me),risk:map.surface(f),covered:f.covered,hp:f.hp,
          target:f.plan?.target || (f.act==='chase'?m.spot:m.go),why:f.plan?.reason || f.act});
      }
      if(end) trace({tick,type:'end',end,hp:field.hp});
    }
  }
  return {field,run,foes,map,me,kind,team,events,step,seed,index,smart,
    get tick(){return tick;},get end(){return end;},get casting(){return casting;},
    get flash(){return flash?.until>tick?flash:null;},get cooldown(){return Math.max(0,ready-tick);},
    get hash(){return (hash>>>0).toString(16).padStart(8,'0');}};
}

// One accumulator for live playback and virtual refresh-rate tests.
export function clock(step) {
  let fraction=0;
  return seconds=>{
    fraction+=seconds*60;
    while(fraction>=1-1e-9) {fraction--;step();}
  };
}
