// Private loan copies. No reference to the active shop, player, enemies, storage or field clock.
globalThis.ChainTrial = (() => {
  'use strict';
  const R=RuneRules, W=WorkshopRules, origin={x:0,z:0};
  const props=['fire','water','wind','earth','lightning','ice'];
  function loan(e,i,runes=[7,0,4]) {
    const p=W.compile({prop:props[e],form:'bolt',path:null,end:null,forge:null,name:''});
    return {id:i+1,key:'loan'+i,name:R.elements[e]+' 탄',e,runes,mana:p.mana+R.fee(runes),damage:p.damage,loan:true};
  }
  function preset(n=1) {
    const fire=n===3||n===4;
    const elements=fire?[0,2,3,1]:n===5?[5,1,0,2]:n===6?[4,1,5,0]:[1,4,3,5];
    const slots=elements.map((e,i)=>loan(e,i,n===6&&!i?[0,0,0]:undefined));
    const edge=(slot,when,land='')=>({slot,when,land,delay:12,aim:'point'});
    return {n,slots,config:{terrain:true,chain:n<=4,a:0,
      b:fire?edge(1,'LAND','점화'):n<=2?edge(1,'HIT'):null,
      c:fire?edge(2,'LAND','확산'):null,d:n<=2?edge(3,'EMPTY'):null},
      weather:'clear',floor:fire?'brush':n===5?'creek':'sand',aim:{x:8,z:0},charge:1,mana:60};
  }
  function create(settings) {
    const {n,config,slots,aim,weather,floor,charge,mana:start}=structuredClone(settings);
    const combat=ChainCombat.create(), {clock,log,note}=combat;
    let mana=start, fired=false, last=0;
    const foes=(n===6?[8,10,12,14,16]:n<=2?[8]:[]).map((x,id)=>({id:id+1,x,z:n===2?6:0,
      rad:.45,hp:1000,root:0,burn:0,dead:false}));
    const base=(x,z)=>{
      const creek=floor==='creek' && Math.abs(z)<1 && x>=5 && x<11;
      const wet=weather==='rain'||floor==='mud';
      return {creek,brush:floor==='brush',mud:floor==='mud',rain:weather==='rain',wet,
        ice:weather==='cold'&&(creek||wet),blocked:Math.abs(x)>24||Math.abs(z)>18};
    };
    const ground=TerrainRules.create(base,f=>({slowTicks:Math.round(f.root*60)}));
    ground.step(0,foes);
    if(config.terrain) {
      if(n===4) ground.apply(3,{x:10,z:0},foes);
      if(n===6) for (const f of foes) ground.apply(1,f,foes);
    }
    const engine=R.create((kind,a,fx)=>{
      combat.emit(kind,a,fx);
      if (!fx) return;
      if (fx.refund&&!a.ref.auto) {mana+=fx.refund;note({type:'refund',mana,token:a.ref.token});}
      fx.targets.forEach((f,i)=>{
        const before=f.hp;
        f.hp=Math.max(0,before-a.body*R.targetPower(kind,a,fx,i));
        f.dead=f.hp===0;
        if(kind==='pulse') combat.hit(a,f,{x:f.x,z:f.z},before);
        if(fx.slow&&!f.dead) f.root=Math.max(f.root,fx.slow);
      });
    });
    function shoot(slot,target,cost,power,token,auto) {
      const plan=slots[slot];
      const body=W.bodyAt(plan,charge)*power;
      const cast={plan,c:charge,body,token,auto};
      if(!combat.register(engine,origin,target,cast,slot,plan.e,cost,mana-cost))return false;
      mana-=cost; fired=true;last=clock.tick;
      return true;
    }
    function fire(slot=config.a) {
      const p=slots[slot], reason=config.chain?ChainRules.validate(config,slots):'';
      const error=reason||(!p||p.reason||!R.valid(p.runes)?'사용할 수 있는 룬이 없어요.':
        mana<p.mana?'마력이 '+ +(p.mana-mana).toFixed(2)+' 부족해요.':'');
      if(error){note({type:'stop',reason:error});return false;}
      const token=clock.manual(config,slots,slot,origin,aim,charge);
      return shoot(slot,aim,p.mana,1,token,false);
    }
    function step(ticks=1) {
      for(let i=0;i<ticks;i++){
        for(const f of foes){f.root=Math.max(0,f.root-1/60);f.burn=Math.max(0,f.burn-1/60);}
        if(config.terrain)ground.step(clock.tick,foes);
        clock.due({slots,origin,mana,shots:engine.shots.length,allowed:()=>true,
          fire:q=>shoot(q.slot,q.aim,q.cost,q.power,q.token,true)});
        engine.step(1/60,origin,foes,f=>weather==='rain'||(config.terrain&&ground.wet(f.x,f.z)));
        combat.finish(config.terrain?ground:null,foes);
      }
    }
    function preview() {
      const e=slots[config.a]?.e;
      if(!config.terrain||!(e>=0))return {...aim,cells:[],targets:[],land:'',reason:'지면 꺼짐'};
      return ground.preview(e,{...aim,dx:aim.x,dz:aim.z},foes);
    }
    function stop(){combat.reset();ground.clear();engine.reset();fired=false;}
    return {config,slots,aim,foes,log,ground,engine,preview,fire,step,stop,
      get mana(){return mana;},get tick(){return clock.tick;},get pending(){return clock.pending;},
      get done(){return fired&&!clock.pending&&!engine.shots.length&&!engine.areas.length&&clock.tick-last>=12;},
      get travel(){return [6,8,10].reduce((t,x)=>t+.5/(base(x,0).creek&&ground.at(x,0)?.kind!=='ice'?.62:1),0);}};
  }
  return {preset,create,loan};
})();
