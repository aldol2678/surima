// 가상 시계로 기둥·물길·돌진·원소 반응·방앗간을 재현한다. 적의 위치와 공격 시점은 고정한다.
const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
async function scene(b,url,which){
  const p=await B.open(b,url+'?gearEvolution=1',{fieldOnly:true});
  try{
    const result=await p.evaluate(which=>{
      canvas.requestPointerLock=()=>{};__seed(11);__T.prepareCircle(5);
      if(which==='mill') Journey.save().foes.giant=1;enterField();locked=playing=started=true;document.body.classList.add('playing');
      startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
      JourneyRules.skip(Journey.save());__T.frames(5);
      const V=FieldView,F=V.field,E=Growth.eq,checked=[];
      const check=(ok,msg)=>{if(!ok)throw Error(which+' / '+msg+' / '+checked.join(','));};
      const at=(x,z)=>{player.pos.set(x,V.low(x,z)+1.7,z);player.vel.set(0,0,0);player.yaw=Math.PI;player.pitch=-.12;};
      function arm(id,side='A'){
        const g=GrowthRules.create(Growth.data,E.data).fresh();
        g.xp10=160000;E.sample(g);
        const slot=E.data.items.find(i=>i.id===id).slot;
        g.slotRank[slot]=20;g.evoCount[id]=3;
        check(!E.trade(g,45,'equip',{id})&&!E.trade(g,45,'evolve',{id,option:side}),'equip');
        shopSave().growth=g;Growth.hydrate(shopSave(),false);
        const s=Growth.state();
        F.safe=F.hurtRest=F.dodgeRest=F.slowRest=F.calm=0;F.hp=100;
        return (n=1)=>{
          check(s.evoCount[id]===3+n,id+' count '+s.evoCount[id]);
          if(n)checked.push(id);
        };
      }
      V.air.hold('clear');
      const f=run.foes.find(f=>f.kind==='horn');
      const wound=(target,prop,cast={plan:{prop,form:'bolt'}})=>{
        V.watch(cast,()=>run.wound(target,1,'craft',0,0,0));return cast;
      };
      const incoming=(element,source=f)=>{
        F.hurtRest=F.safe=0;F.hurt(10,'공격',source,element);V.frame(0,0);
      };
      if(which==='mill'){
        const X=EvidenceRules;
        for(const id of X.IDS)Evidence.book.save.notes[id]={...X.TABLE[id],got:true,seen:id===X.E?['fox']:id===X.W?X.MARKS:[]};
        Evidence.book.save.solved=true;Journey.save().foes.giant=1;
        const hit=arm('mill-boots');
        at(9,485);player.yaw=0;__T.frames(18);
        document.querySelector('#field-act').click();__T.frames(3);
        const m=run.foes.find(f=>f.kind==='isle-106');
        check(m,'boss');hit(0);
        for(let j=0;j<500&&V.weak(m)===1;j++)__frame();
        hit();check(V.weak(m)===2,'opening');
        const gloves=arm('mill-gloves');
        const post=run.foes.find(f=>f.kind==='mill-post');wound(post,'wind');gloves(0);
        const before=m.hp, cast=wound(m,'wind');gloves();wound(m,'wind',cast);
        check(before-m.hp===2,'same cast');
        wound(m,'wind');check(before-m.hp===9,'bonus damage');
        Growth.tick(11.99);wound(m,'wind');gloves();
        Growth.tick(.01);wound(m,'wind');gloves(2);
      } else if (which.startsWith('giant-')){
        const counted=arm(which);
        run.foes=run.foes.filter(q=>q===f||(V.dropFoe(q.id),false));
        at(-13,174);__T.frames(32);at(-13,176);__T.frames(2);
        const wild=(spell,z)=>{mana=100;V.rain.rest[spell]=0;__T.look();V.rain.cast(spell,{x:-13,z:player.pos.z,ux:0,uz:1,px:-13,pz:z});};
        function advance(n){
          for(let j=0;j<n;j++){
            F.hp=100;F.calm=0;f.hp=900;f.x=-13;f.z=186.6;f.act='idle';f.t=0;__frame();
          }
        }
        run.wound(f,1,'crush');counted(0);
        wild('rain',184);advance(420);wild('stone',182.5);advance(40);counted(0);
        at(-13,179.2);wild('push',184);advance(240);counted();
      } else {
        at(0,75);__T.frames(4);F.inVillage=false;
        let verify=arm('giant-robe');
        incoming('water');verify(0);incoming('earth');verify();
        const prior=F.hp;incoming('earth');check(prior-F.hp<6,'separate shield');
        verify=arm('marsh-orb'); f.wet=0;
        wound(f,'wind');verify(0);wound(f,'water');verify();
        verify=arm('mill-book');
        f.wet=0;wound(f,'ice');verify(0);
        f.wet=2;wound(f,'ice');verify();
        verify=arm('marsh-gloves');
        mana=0;V.roll();verify(0);__T.frames(22);
        F.safe=F.hurtRest=F.dodgeRest=F.slowRest=0;
        Object.assign(f,{act:'dash',bit:false,x:player.pos.x,z:player.pos.z-.8,face:0,t:.2,daze:0,y:0});
        mana=0;check(V.roll()?.perfect,'perfect');verify();
        verify=arm('marsh-boots');
        at(0,75);mana=100;F.calm=0;V.roll();verify(0);
        at(2,124);F.calm=0;mana=100;F.safe=F.dodgeRest=0;
        const blink=V.roll();check(blink?.kind==='blink','blink');check(Growth.state().evoCooldown>0,JSON.stringify([blink.to,V.low(blink.to.x,blink.to.z),FieldRules.streamD(blink.to.x,blink.to.z),V.fighting()]));verify();
        const g=Growth.state(), before=structuredClone(g);
        F.practice=true;Growth.relic('marsh-boots',{});Growth.loot({},'giant','meadow');F.practice=false;
        check(JSON.stringify(before)===JSON.stringify(g),'practice');
      }
      return [...new Set(checked)];
    },which);
    assert.deepEqual(p.logs.filter(l=>l.startsWith('pageerror:')),[]);
    console.log(which,result);
    return result;
  }finally{await p.context().close();}
}
(async()=>{
  const b=await B.launch(),s=await B.serve({fieldOnly:true});
  try{
    const ids=[];
    for(const test of process.argv[2]?[process.argv[2]]:['field','mill','giant-staff','giant-charm']){
      try{ids.push(...await scene(b,s.url,test));}catch(e){console.error(e);process.exitCode=1;}
    }
    if(!process.argv[2])assert.equal(new Set(ids).size,9);
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
