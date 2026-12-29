// One scheduler per world. Keep the rune engine's iteration order for legacy damage,
// but arbitrate ties and apply the buffered ground inputs only after all pulses.
globalThis.ChainCombat = (() => {
  'use strict';
  const R = RuneRules;
  const point = p => ({x:p.x,z:p.z});
  const names = {start:'연계 시작', reserve:'예약', stop:'중단', auto:'후속', cast:'발사', trigger:'룬 펼침',
    reaction:'잔흔 반응', pulse:'직접 피해', miss:'조건 미달', ground:'지면', refund:'마력 회복'};
  function create(notify) {
    const log = [], inputs = [];
    function note(entry) {
      const {type,token,reason,when,land,e,cost,name} = entry;
      const message = [token?.node, R.elements[e], type==='pulse' && !(entry.after<entry.before) ? '직접 피해 없음' : names[type], name, reason || land || when,
        cost != null ? '−'+cost : ''].filter(Boolean).join(' ');
      const item = {tick:clock.tick,...entry,text:message};
      if(log.length >= 512) log.shift();
      log.push(item);
      notify?.(item);
    }
    const clock = ChainRules.create(note);
    function register(engine, origin, aim, cast, slot, e, cost, mana) {
      const {plan,body,c,token} = cast;
      if (!engine.fire(origin,aim,plan.runes,e,body,c,cast)) return false;
      const id = engine.shots.at(-1).id;
      note({type:'cast',id,slot,e,token,origin:point(origin),...point(aim),charge:c,body,cost,mana});
      return true;
    }
    const ref = a => ({token:a.ref.token,id:a.id,branch:a.branch,e:a.e,...point(a)});
    function emit(kind,a,fx) {
      // Nonempty pulses are recorded per target by hit(), after damage.
      if (kind==='pulse' && fx.targets.length) return;
      const data = ref(a);
      if (kind==='trigger') {
        clock.event(data.token,'OPEN',point(a),data);
        if (!a.shared.ground) {
          a.shared.ground = true;
          // A returning or curving projectile can unfold facing away from its launch axis.
          const {dx,dz}=a.travel||a;
          inputs.push({...data,dx:a.len?dx:0,dz:a.len?dz:0,aimX:a.end.x-a.start.x,aimZ:a.end.z-a.start.z});
        }
      } else if (kind==='reaction') clock.event(data.token,'PAIR',point(a),data);
      note({type:kind,...data,name:fx?.name});
    }
    function hit(a,foe,position,before) {
      const details = {branch:a.branch,id:foe.id,distance:R.dist(position,a),before,after:foe.hp};
      clock.event(a.ref.token,'HIT',position,details);
      note({type:'pulse',...ref(a),...position,foe:foe.id,before,after:foe.hp});
    }
    function finish(ground,foes) {
      if (ground && inputs.length>1) inputs.sort((a,b)=>a.id-b.id);
      if (ground) for (const a of inputs) {
        const result = ground.apply(a.e,a,foes), {land,x,z,reason} = result;
        if (land) clock.event(a.token,'LAND',{x,z},{branch:a.branch,land});
        note({type:'ground',...a,x,z,land,reason,blocked:result.blocked,cells:result.cells.map(c=>({...c})),targets:result.targets.map(f=>f.id)});
      }
      inputs.length = 0;
      clock.finish();
    }
    function reset() { clock.reset(); inputs.length = log.length = 0; }
    return {clock,log,note,register,emit,hit,finish,reset};
  }
  return {create};
})();
