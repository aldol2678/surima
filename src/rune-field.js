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
  function makeBatch(key) {
    const shape=key==='ring'?new THREE.RingGeometry(.92,1,36):key==='orb'?new THREE.OctahedronGeometry(1):
      key==='fan'?new THREE.RingGeometry(.04,1,24,1,-.96,1.92):new THREE.BoxGeometry(1,1,1);
    const fade=new THREE.InstancedBufferAttribute(new Float32Array(limit),1);
    shape.setAttribute('runeAlpha',fade);
    if(!material) {
      stamp=new THREE.Object3D();
      material=new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false});
      material.forceSinglePass=true;
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float runeAlpha; varying float vRuneAlpha;\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRuneAlpha=runeAlpha;');
        shader.fragmentShader='varying float vRuneAlpha;\n'+
          shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vRuneAlpha;');
      };
      material.customProgramCacheKey=()=>'surima-rune-alpha-v1';
    }
    const q=new THREE.InstancedMesh(shape,material,limit);
    q.name='RuneBatch-'+key;q.count=0;q.frustumCulled=false;
    q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batches.set(key,q);scene.add(q);return q;
  }
  function mesh(key,color,x,y,z,w,h,d,rot,alpha){
    if(shown>=limit)return;
    const q=batches.get(key)||makeBatch(key),i=q.count++;
    shown++;
    stamp.position.set(x,y,z);stamp.scale.set(w,h,d);
    if(key==='fan'||key==='ring')stamp.rotation.set(-Math.PI/2,0,-rot);
    else stamp.rotation.set(0,-rot,0);
    stamp.updateMatrix();q.setMatrixAt(i,stamp.matrix);
    if(!tint.has(color))tint.set(color,new THREE.Color(color));
    q.setColorAt(i,tint.get(color));q.geometry.attributes.runeAlpha.setX(i,alpha);
  }
  const floor=p=>FieldView.low(p.x,p.z);
  function draw(){
    shown=0;for(const q of batches.values())q.count=0;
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
    for(const q of batches.values()){
      q.visible=q.count>0;
      if(!q.visible)continue;
      q.instanceMatrix.needsUpdate=q.instanceColor.needsUpdate=q.geometry.attributes.runeAlpha.needsUpdate=true;
    }
  }
  function emit(kind,a,fx){
    if(kind==='trigger')return;
    if(kind==='miss'){if(a.m!==4)FieldView.tell('룬 소멸 · '+R.triggers[a.g][0]+' 조건을 놓쳤어요',1.3);return;}
    const cast=a.ref;
    if(kind==='reaction'&&!a.shared.announced){
      a.shared.announced=true;FieldView.tell('원소 반응 · '+fx.name,1.6);
    }
    if(fx.refund)FieldView.refundRune(fx.refund);
    flashes.push({a:{...a},h:kind==='reaction'?-1:a.h,targets:fx.targets.map(f=>({x:f.x,z:f.z})),r:fx.r,t:.36});
    if(flashes.length>24)flashes.shift();
    if(!fx.targets.length)return;
    // Existing combat pipeline resolves boss resistance, kills and rewards. All pulses share the parent cast.
    FieldView.watch(cast,()=>{
      fx.targets.forEach((f,i)=>{
        if(f.dead||f.hold||!run.foes.includes(f))return;
        const l=R.dist(f,a), dir=l?[(f.x-a.x)/l,(f.z-a.z)/l]:[a.dx,a.dz];
        const damage=a.body*R.targetPower(kind,a,fx,i);
        run.hurt(f.x,f.y+.4,f.z,.3,damage,'craft',fx.push,dir,{lift:0,edge:1,mult:g=>g===f?FieldView.weak(f,cast.plan.prop):0});
        if(fx.slow&&!f.dead&&InvasionRules.KINDS[f.kind].firm!==0)f.root=Math.max(f.root||0,fx.slow);
      });
    });
  }
  const engine=R.create(emit);
  function reset(){
    engine.reset();flashes.length=0;
    for(const q of batches.values()){q.visible=false;q.count=0;}
  }
  function cast(cast) {
    const p=cast.plan;
    if(!p.runes||!eligible(p)||FieldView.field.practice||Growth.sandbox())return;
    engine.fire(player.pos,FieldView.spot({form:'erupt'}),p.runes,element(p),cast.body,cast.c,cast);
  }
  function step(dt){
    if(!engine.shots.length&&!engine.areas.length&&!engine.marks.length&&!flashes.length)return;
    const f=FieldView.field;
    if(!f||f.phase!=='play'||f.practice||f.scene||!run){reset();return;}
    for(let i=flashes.length-1;i>=0;i--)if((flashes[i].t-=dt)<=0)flashes.splice(i,1);
    for(const foe of run.foes)foe.rad=InvasionRules.KINDS[foe.kind].radius;
    const count=Math.max(1,Math.ceil(dt*60));
    for(let i=0;i<count;i++)engine.step(dt/count,player.pos,run.foes,FieldView.runeWet);
    draw();
  }
  return {attach,reason,equip,element,cast,step,reset,engine};
})();
