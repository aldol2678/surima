// No changes to WS1 or original WorkshopRules recipe IDs.
globalThis.RuneField = (() => {
  'use strict';
  const R=RuneRules, key='surima:rune-loadout:v1', elems=['fire','water','wind','earth','lightning','ice'];
  let saved=[], readError=false;
  try {
    const v=JSON.parse(localStorage.getItem(key)||'[]');
    if(!Array.isArray(v))throw Error();
    saved=v.filter(x=>x&&typeof x.k==='string'&&R.valid(x.r)).slice(-64);
  } catch {readError=true;}
  const identity=p=>JSON.stringify([p.id,p.prop,p.form,p.path,p.end,p.recipe.heat]);
  function element(p){return elems.indexOf(WorkshopRules.PROPS[p?.prop]?.els[0]);}
  function eligible(p){return !!p&&!p.skill&&p.id>0&&p.recipe&&element(p)>=0;}
  function attach(p){
    if(!eligible(p)||Growth.sandbox())return p;
    const r=saved.find(x=>x.k===identity(p))?.r;
    return r?{...p,runes:r,mana:+(p.mana+R.fee(r)).toFixed(2)}:p;
  }
  function reason(p){
    if(!eligible(p))return '마법서 주문과 빈칸은 실험만 가능해요. 공방 주문을 장착하세요.';
    if(Growth.sandbox()||FieldView.field.practice)return '체험과 대여 중에는 실험만 가능해요.';
    if(!FieldView.atHome())return '마을에서만 룬을 장착할 수 있어요.';
    if(Growth.lockCircle(p))return '아직 사용할 수 없는 주문이에요.';
    if(readError)return '룬 저장소를 읽을 수 없어 실험만 가능해요.';
    return '';
  }
  function equip(i,p,r){
    const why=reason(p);
    if(why)return why;
    if(loadout[i]!==p||r&&!R.valid(r))return '주문이 바뀌었어요. 연구실을 다시 열어 주세요.';
    const k=identity(p), next=saved.filter(o=>o.k!==k);
    if(r)next.push({k,r:[...r]});
    try {
      const raw=JSON.stringify(next.slice(-64));
      localStorage.setItem(key,raw);
      if(localStorage.getItem(key)!==raw)throw Error();
    }catch{return '저장하지 못했어요. 브라우저 저장 공간을 확인하세요.';}
    saved=next.slice(-64);syncLoadout();craftHud(true);manaHud();return '';
  }
  // Four geometry batches share one shader. Each instance keeps its own colour and fading.
  const flashes=[], batches=new Map(), tint=new Map(), limit=100;
  let shown=0,material,stamp;
  // Terrain owns its own depth/opacity state and can dispose it independently.
  // Both materials use the same instanced program in the renderer cache.
  function batchMaterial() {
    const material=new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false});
    material.forceSinglePass=true;
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float runeAlpha; varying float vRuneAlpha;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRuneAlpha=runeAlpha;');
      shader.fragmentShader='varying float vRuneAlpha;\n'+
        shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vRuneAlpha;');
    };
    material.customProgramCacheKey=()=>'surima-rune-alpha-v1';
    return material;
  }
  function makeBatch(key) {
    const shape=key==='ring'?new THREE.RingGeometry(.92,1,36):key==='orb'?new THREE.OctahedronGeometry(1):
      key==='fan'?new THREE.RingGeometry(.04,1,24,1,-.96,1.92):new THREE.BoxGeometry(1,1,1);
    const fade=new THREE.InstancedBufferAttribute(new Float32Array(limit),1).setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('runeAlpha',fade);
    if(!material) {
      stamp=new THREE.Object3D();
      material=batchMaterial();
    }
    const q=new THREE.InstancedMesh(shape,material,limit);
    q.name='RuneBatch-'+key;q.count=0;q.frustumCulled=false;
    q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    q.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(limit*3),3).setUsage(THREE.DynamicDrawUsage);
    const batch={q,slots:[]};
    batches.set(key,batch);scene.add(q);return batch;
  }
  // Simulation can run several times between renders. Merge with any unsent
  // range, including a temporarily hidden tail. Three clears ranges on upload.
  function dirty(attr,index){
    const n=attr.itemSize, start=n*index, range=attr.updateRanges[0];
    if(range){
      const end=Math.max(start+n,range.start+range.count);
      range.start=Math.min(start,range.start);
      range.count=end-range.start;
    }else attr.addUpdateRange(start,n);
    attr.needsUpdate=true;
  }
  function mesh(key,color,x,y,z,w,h,d,rot,alpha){
    if(shown>=limit)return;
    const {q,slots}=batches.get(key)||makeBatch(key),i=q.count++;
    shown++;
    // Slots remember only the last rendered data, never a cast or a target.
    const last=slots[i]??={};
    if(last.x!==x||last.y!==y||last.z!==z||last.w!==w||last.h!==h||last.d!==d||last.rot!==rot){
      last.x=x;last.y=y;last.z=z;last.w=w;last.h=h;last.d=d;last.rot=rot;
      stamp.position.set(x,y,z);stamp.scale.set(w,h,d);
      if(key==='fan'||key==='ring')stamp.rotation.set(-Math.PI/2,0,-rot);
      else stamp.rotation.set(0,-rot,0);
      stamp.updateMatrix();q.setMatrixAt(i,stamp.matrix);
      dirty(q.instanceMatrix,i);
    }
    if(last.color!==color){
      last.color=color;
      if(!tint.has(color))tint.set(color,new THREE.Color(color));
      q.setColorAt(i,tint.get(color));
      dirty(q.instanceColor,i);
    }
    const fade=q.geometry.attributes.runeAlpha;
    if(fade.array[i]!==Math.fround(alpha)){
      fade.setX(i,alpha);
      dirty(fade,i);
    }
  }
  const floor=p=>FieldView.low(p.x,p.z);
  function draw(){
    shown=0;for(const {q} of batches.values())q.count=0;
    function ring(p,r,a){mesh('ring',R.colors[p.e],p.x,floor(p)+.16,p.z,r,r,1,0,a);}
    for(const m of engine.marks)ring(m,1.25,Math.min(.48,m.t*.65));
    for(const p of engine.shots) {
      mesh('orb',R.colors[p.e],p.x,floor(p)+.94,p.z,.26,.44,.26,p.t*6,.96);
      ring(p,.48,.9);
    }
    for(const a of engine.areas) {
      if(a.h===3){
        const y=floor(a)+.18;
        mesh('ring','#ffc878',a.x,y,a.z,R.mine.sensor,R.mine.sensor,1,0,.88);
        ring(a,R.mine.blast,.36);
        mesh('orb','#ffc878',a.x,y+.12,a.z,.17,.28,.17,0,.95);
      }else ring(a,3.4,.6);
    }
    for(const f of flashes){
      const {a,h,r,targets,t}=f, col=R.colors[a.e], y=floor(a), angle=Math.atan2(a.dz,a.dx), alpha=t/.36;
      if(h===0)mesh('line',col,a.x+a.dx*r/2,y+.98,a.z+a.dz*r/2,r,.24,.42,angle,alpha);
      else if(h===1)mesh('fan',col,a.x,y+.25,a.z,r,r,1,angle,alpha*.65);
      else if(h===5){
        let p=a;
        for(const b of targets){mesh('line',col,(b.x+p.x)/2,(floor(p)+floor(b))/2+1,(b.z+p.z)/2,R.dist(b,p),.12,.12,Math.atan2(b.z-p.z,b.x-p.x),alpha);p=b;}
      }else if(h===2){
        for(let j=0;j<6;j++){const b=j*2.4+a.n;mesh('line',col,a.x+Math.cos(b)*2,y+t*9,a.z+Math.sin(b)*2,.1,2.2,.1,0,alpha);}
      }
      if(h!==0&&h!==1)ring(a,h===5?.8:r*(1-.45*alpha),alpha);
    }
    for(const {q} of batches.values()){
      if(!q.parent||!scene.children.includes(q))scene.add(q);
      q.visible=q.count>0;
    }
  }
  function emit(kind,a,fx){
    const track=(config.chain||config.terrain)&&!!a.ref?.linkedRune;
    if(track)combat.emit(kind,a,fx);
    if(kind==='trigger')return;
    if(kind==='miss'){if(a.m!==4)FieldView.tell('룬 소멸 · '+R.triggers[a.g][0]+' 조건을 놓쳤어요',1.3);return;}
    const cast=a.ref;
    if(kind==='reaction'&&!a.shared.announced){
      a.shared.announced=true;FieldView.tell('원소 반응 · '+fx.name,1.6);
    }
    if(fx.refund&&!cast.autoRune)FieldView.refundRune(fx.refund);
    const h=kind==='reaction'?-1:a.h;
    const {x,z,dx,dz,e,n}=a;
    flashes.push({a:{x,z,dx,dz,e,n},h,targets:h===5?fx.targets.map(f=>({x:f.x,z:f.z})):null,r:fx.r,t:.36});
    if(flashes.length>24)flashes.shift();
    if(!fx.targets.length)return;
    // Existing combat pipeline resolves boss resistance, kills and rewards. All pulses share the parent cast.
    FieldView.watch(cast,()=>{
      fx.targets.forEach((f,i)=>{
        if(f.dead||f.hold||!run.foes.includes(f))return;
        const l=R.dist(f,a), dir=l?[(f.x-a.x)/l,(f.z-a.z)/l]:[a.dx,a.dz];
        const damage=a.body*R.targetPower(kind,a,fx,i);
        const before=f.hp,position=track?{x:f.x,z:f.z}:null;
        run.hurt(f.x,f.y+.4,f.z,.3,damage,'craft',fx.push,dir,{lift:0,edge:1,mult:g=>g===f?FieldView.weak(f,cast.plan.prop):0});
        if(track&&kind==='pulse')combat.hit(a,f,position,before);
        if(fx.slow&&!f.dead&&InvasionRules.KINDS[f.kind].firm!==0)f.root=Math.max(f.root||0,fx.slow);
      });
    });
  }
  // Keep the field's resource/reward path separate from the laboratory's copy.
  const store=ChainRules.store({
    getItem:k=>localStorage.getItem(k), setItem:(k,v)=>localStorage.setItem(k,v),
    removeItem:k=>localStorage.removeItem(k)
  });
  const combat=ChainCombat.create(evt=>{
    if(evt.type==='stop'&&evt.reason)FieldView.tell(evt.reason,1.6);
    if(evt.type==='ground'&&evt.land==='전도')TerrainView.conduct?.(evt.cells);
  });
  const clock=combat.clock, engine=R.create(emit);
  let config=ChainRules.defaults(), available=[], remainder=0, hint, home=true;
  function slots(){
    return loadout.map(p=>{
      if(!p)return null;
      const ok=eligible(p), item=ok&&Growth.data.gear.some(g=>WorkshopRules.PROPS[p.prop].els.includes(g.element));
      const why=!ok||item?'공방 주문만 연결할 수 있어요.':
        Growth.lockCircle(p)?'아직 잠긴 주문이에요.':
        !R.valid(p.runes)?'세 자리 룬을 장착하세요.':'';
      return {id:p.id,key:ok?identity(p):'',e:element(p),name:ok?WorkshopRules.nameOf(p.recipe):p.skill?.name||'마법서',
        runes:p.runes?[...p.runes]:[],mana:p.mana,damage:p.damage,reason:why};
    });
  }
  function links(){
    if(Growth.sandbox()||FieldView.field?.practice)return {config:ChainRules.defaults(),reason:'체험 중에는 실험만 가능해요.'};
    return store.load(slots());
  }
  function sync(){
    if(!FieldView.field||Growth.sandbox()||FieldView.field.practice){reset();return;}
    available=slots();
    const next=store.load(available).config;
    if(JSON.stringify(next)!==JSON.stringify(config)) {
      clock.cancel();
      if(!next.terrain)TerrainView.clear();
      if(hint)hint.hidden=true;
      config=next;
    }
  }
  function apply(next){
    const result=store.apply(next,slots(),!!FieldView.field&&FieldView.atHome()&&!FieldView.field.practice&&!Growth.sandbox());
    if(!result)sync();
    return result;
  }
  function newAdventure(){
    reset();config=ChainRules.defaults();
    return store.reset();
  }
  function cancel(){clock.cancel('다른 주문을 쏴서 멈췄어요.');}
  function reset(){
    combat.reset();remainder=0;home=true;
    TerrainView.clear();
    if(hint)hint.hidden=true;
    engine.reset();flashes.length=0;
    for(const {q} of batches.values()){q.visible=false;q.count=0;}
  }
  function cast(cast) {
    const p=cast.plan;
    if(!p.runes||!eligible(p)||FieldView.field.practice||Growth.sandbox())return;
    const aim=FieldView.spot({form:'erupt'}), origin=player.pos;
    if(!config.terrain&&!config.chain||available[craftSel]?.reason) {
      engine.fire(origin,aim,p.runes,element(p),cast.body,cast.c,cast);
      return;
    }
    cast.linkedRune=true;
    cast.token=clock.manual(config,available,craftSel,origin,aim,cast.c);
    combat.register(engine,origin,aim,cast,craftSel,element(p),p.mana,mana);
  }
  function follow({slot,aim,charge,cost,power,token}) {
    const plan=loadout[slot];
    if(!eligible(plan)||Growth.lockCircle(plan)||!R.valid(plan.runes))return false;
    const cast={plan,c:charge,body:WorkshopRules.bodyAt(plan,charge)*power,struct:0,seen:new Map(),autoRune:true,linkedRune:true,token};
    if(!combat.register(engine,player.pos,aim,cast,slot,element(plan),cost,mana-cost))return false;
    mana-=cost;
    return true;
  }
  const labels={OPEN:'펼침',HIT:'적중',PAIR:'잔흔 반응',EMPTY:'무적중'};
  function status(){
    const pending=clock.pending, selected=curPlan();
    let text='';
    if(pending){
      const remaining=Math.max(0,pending.due-clock.tick);
      text=(pending.aim?(pending.slot+1)+'번 발사':pending.land||labels[pending.when])+' · '+(remaining/60).toFixed(1)+'초';
    }else if(config.chain&&selected&&craftSel===config.a){
      text='예상 · '+(config.b.land||labels[config.b.when])+' → '+(config.b.slot+1)+'번 · 최대 '+ChainRules.budget(config,available).max;
    }
    if(config.terrain){
      const predict=selected?.runes&&!FieldView.atHome(), aim=predict&&FieldView.spot({form:'erupt'});
      const result=TerrainView.draw(predict?element(selected):undefined,aim?{x:aim.x,z:aim.z,dx:aim.x-player.pos.x,dz:aim.z-player.pos.z}:undefined);
      if(result&&charging&&!pending)text='예상 · '+[result.land,result.reason].filter(Boolean).join(' · ');
      if(TerrainView.warning)text+=(text?' · ':'')+TerrainView.warning;
    }
    if(text&&!hint){
      hint=document.createElement('div');hint.id='rune-upcoming';
      hint.style.cssText='position:fixed;pointer-events:none;z-index:6;left:50%;top:32%;transform:translateX(-50%);border-radius:12px;background:#0d223ce6;border:1px solid #7ed7c588;color:#d6fff6;padding:4px 10px;font:bold 12px/1.4 sans-serif;white-space:nowrap';
      document.body.append(hint);
    }
    if(hint){
      if(hint.hidden!==!text)hint.hidden=!text;
      if(hint.textContent!==text)hint.textContent=text;
    }
  }
  function step(dt){
    const enabled=config.chain||config.terrain;
    if(!enabled&&!engine.shots.length&&!engine.areas.length&&!engine.marks.length&&!flashes.length)return;
    const f=FieldView.field;
    if(!f||f.phase!=='play'||f.practice||f.scene||!run||Growth.sandbox()){reset();return;}
    if(enabled&&f.inVillage&&!home)reset();
    home=f.inVillage;
    for(let i=flashes.length-1;i>=0;i--)if((flashes[i].t-=dt)<=0)flashes.splice(i,1);
    if(engine.shots.length||engine.areas.length||clock.waiting)
      for(const foe of run.foes)foe.rad=InvasionRules.KINDS[foe.kind].radius;
    if(!enabled){
      const count=Math.max(1,Math.ceil(dt*60));
      for(let i=0;i<count;i++)engine.step(dt/count,player.pos,run.foes,FieldView.runeWet);
      if(hint)hint.hidden=true;
    }else{
      remainder+=dt*60;
      while(remainder>=1-1e-8){
        remainder-=1;
        if(config.terrain)TerrainView.step(clock.tick);
        if(clock.ready)clock.due({slots:slots(),origin:player.pos,mana,
          shots:engine.shots.length,allowed:p=>TerrainView.valid(p.x,p.z),fire:follow});
        if(engine.shots.length||engine.areas.length||engine.marks.length)
          engine.step(1/60,player.pos,run.foes,FieldView.runeWet);
        combat.finish(config.terrain?TerrainView.ground:null,run.foes);
      }
      status();
    }
    draw();
  }
  return {attach,reason,equip,element,batchMaterial,cast,step,reset,engine,slots,links,apply,sync,newAdventure,cancel,
    get pending(){return clock.pending;},get tick(){return clock.tick;},get log(){return combat.log;}};
})();
