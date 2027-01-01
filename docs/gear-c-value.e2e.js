// 고정 위치에서 충전한 주문을 60초 동안 재시전한다. 피해·마력·피격·발동은 빌드한 본편 함수를 사용한다.
const B=require('./invasion.bot.js'), assert=require('node:assert/strict'), fs=require('node:fs');
const pairs=fs.readFileSync(__dirname+'/gear-c-pairs.csv','utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
assert.equal(pairs.length,20);
function measure(pairs){
  canvas.requestPointerLock=()=>{};__seed(11);enterField();locked=playing=started=true;
  document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
  JourneyRules.skip(Journey.save());__T.frames(5);
  const V=FieldView,F=V.field,eq=Growth.eq,R=GrowthRules.create(Growth.data,eq.data);
  const models=Object.fromEntries(eq.data.items.map(i=>[i.id,i]));
  const f=run.foes.find(f=>f.kind==='fox');
  run.foes=[f]; F.inVillage=false; F.calm=0; V.air.hold('clear');
  const at={x:f.x,z:f.z,y:Math.max(.5,f.y+.5)};
  player.pos.set(f.x,V.low(f.x,f.z+4)+1.7,f.z+4);
  const fresh=R.fresh();R.apply(fresh,'preview',9);
  function wear(g,id,rank,grade,option='A',allocation='main',style='focus',choice='A'){
    const i=models[id];
    g.gear[id]=0;g.grade[id]=grade;g.equipped[i.slot]=id;g.slotRank[i.slot]=rank;
    g.option[id]=option;g.allocation[id]=allocation;g.style[id]=style;
    if(i.family==='relic'){
      g.evoChoice[id]=choice||'A';g.evoCount[id]=10;
      g.activeRelic=choice?id:null;
    }
  }
  const round=x=>+x.toFixed(5), rows=[], metrics=new Map();
  function trial(ids,rank,grade,variant,opportunities,spell,hunting=false) {
    __seed(11);
    const g=structuredClone(fresh);
    for(const id of ids)wear(g,id,rank,grade,...variant);
    g.bookSlots[0]=spell;
    shopSave().growth=g;
    Growth.hydrate(shopSave(),false);
    const state=Growth.state();
    F.scene=null; F.time=0; F.gains=[]; F.phase='play';F.safe=0;F.calm=0;
    Object.assign(f,{dead:false,hp:100000,hold:false,act:'chase',wet:0,exposed:0,openUntil:0,flankUntil:0});
    mana=Growth.stats().mana;
    const hp=F.maxHp(), defender=element=>{
      F.hp=hp;F.hurtRest=0;
      if(!F.hurt(20,'측정',f,element))throw Error('invalid incoming hit');
      return hp-F.hp;
    };
    const earth=defender('earth'),water=defender('water');
    F.events.length=0;
    let valid=0,spent=0,extra=0,waste=0,guard=0,slow=0,casts=0,next=0;
    const active=state.activeRelic, times=[];
    const spawn=()=>{
      const kind=prey(times.length);
      Object.assign(f,{kind,hp:InvasionRules.KINDS[kind].hp,dead:false});
    };
    if(hunting)spawn();
    const wound=run.wound;
    run.wound=(target,d,cause,...rest)=>{
      if(cause==='relic'){extra+=d;spent++;}
      return wound(target,d,cause,...rest);
    };
    // 1/60초 간격으로 마력을 적립하고 실제 주문 간격 이후에만 다음 주문을 시전한다.
    for(let t=0;t<(hunting?10800:3600);t++){
      if(t) {
        Growth.tick(1/60);F.time=t/60;mana=Math.min(Growth.stats().mana,mana+F.manaRate()/60);
        if(Growth.slow(f)<1)slow+=1/60;
      }
      if(active && opportunities && t%(3600/opportunities)===0){
        const before=mana;
        Growth.relic(active,{});
        if(state.evoCooldown===12) {
          valid++;
          const kind=eq.data.passive.effects[active][state.evoChoice[active]].kind;
          if(kind==='mana'){waste+=5-(mana-before);spent++;}
          if(kind==='guard'){
            const used=earth-defender('earth');guard+=used;if(used>0)spent++;
          }
        }
      }
      if(t/60+1e-9<next)continue;
      const plan=Growth.compile(0,null);
      if(!plan)throw Error(spell);
      if(mana+1e-9<plan.mana)continue;
      mana-=plan.mana;next=t/60+CR.interval(plan,1);
      Growth.onCast(plan,1,{spot:at});
      f.wet=spell==='s011'?2:0;f.frozen=f.chill=f.nip=f.thaw=0;
      const cast={plan,body:CR.bodyAt(plan,1),c:1,seen:new Map()}, before=Growth.slow(f);
      hitFoes(cast,at,2,1,{edge:1,push:0});
      if(before===1&&Growth.slow(f)<1){spent++;slow+=1/60;}
      casts++;
      if(hunting && f.dead){
        times.push(round(t/60));
        if(times.length===36)break;
        spawn();
      }
    }
    run.wound=wound;
    if(hunting){
      if(times.length!==36) throw Error('incomplete hunt');
      f.kind='fox';
      return {casts,times};
    }
    if(!casts || f.hp===100000 || !earth || !water)throw Error('empty measurement');
    return {damage:round(100000-f.hp),earth:round((hp+guard)*20/earth),water:round((hp+guard)*20/water),
      casts,valid,spent,extra:round(extra),waste:round(waste),guard:round(guard),slow:round(slow)};
  }
  function options(id,grade,n){
    const key=[id,grade,n].join('/');
    if(metrics.has(key))return metrics.get(key);
    const common=grade==='common', relic=models[id].family==='relic', list=[];
    for(const opt of common?['A']:['A','B']) for(const allocation of common?['main']:['main','option'])
    for(const style of relic?['focus','sustain']:['focus']) for(const side of relic?['','A','B']:['']){
      const variant=[opt,allocation,style,side];
      const wind=trial([id],20,grade,variant,n,'s005'), ice=trial([id],20,grade,variant,n,'s011');
      const values=[wind.damage,ice.damage,wind.earth,wind.water];
      list.push(values);
      rows.push([id,grade,n,...variant,...values,...[wind,ice].flatMap(x=>[x.casts,x.valid,x.spent,x.extra,x.waste,x.guard,x.slow])]);
    }
    metrics.set(key,list);return list;
  }
  const results=[];
  for(const [old,a,id,b] of pairs.slice(15).concat(pairs.slice(0,15))){
    const comparisons=[];
    for(const n of [0,3]){
      const base=options(old,'legend',n), challenger=options(id,'common',n)[0];
      const wins=base.every(v=>v.every((x,j)=>x<=challenger[j]) && v.some((x,j)=>x<challenger[j]));
      comparisons.push({wins,challenger,base:base[0],maximum:base[0].map((_,j)=>Math.max(...base.map(v=>v[j])))});
    }
    results.push({old:a,id:b,comparisons});
  }
  const suit=['blade-staff','ledger','stone-robe','scribe-gloves','bank-boots','spare-charm'];
  function prey(n){return n%18===17?'giant':['fox','horn','spore'][n%3];}
  const sets=[3,20].map(rank=>({rank,wind:trial(suit,rank,'rare',[],0,'s005'),ice:trial(suit,rank,'rare',[],0,'s011'),
    timed:trial(suit,rank,'rare',[],0,'s005',true)}));
  // 혼합 사냥은 별도 시나리오. 첫 들녘의 실제 처치 대상과 보상 규칙, 위 36마리의 실제 적중 시각을 사용한다.
  function hunt(initial,rank){
    __seed(11);
    const g=R.fresh();g.gold=initial;
    for(const id of suit)wear(g,id,0,'rare');
    const {times}=sets.find(x=>x.rank===rank).timed;
    let earned=0,stones=0,spent=0,elapsed=0,kills=0,first=0,slot=0;
    for(let loop=0;loop<5000;loop++){
      const kind=prey(loop),i=loop%times.length;
      const hp=InvasionRules.KINDS[kind].hp;
      elapsed+=times[i]-(times[i-1]||0)+10;
      kills++;
      const gold=g.gold, stone=g.stones;
      R.apply(g,'event',{type:'kill',id:kind,n:hp});
      eq.loot(g,kind,'meadow');earned+=g.gold-gold;stones+=g.stones-stone;
      for(const id of suit){
        const key=models[id].slot, rank=g.slotRank[key], price=eq.data.forge[rank+1];
        if(!price || price.gold+spent>initial+.75*earned)continue;
        if(!eq.trade(g,R.level(g).level,'forge',{id,rank})){
          spent+=price.gold;
          if(!first) first=elapsed;
          if(!slot && rank===19)slot=elapsed;
        }
      }
      if(Object.values(g.slotRank).every(n=>n===20))
        return {initial,rank,kills,seconds:round(elapsed),first:round(first),slot:round(slot),goldPerHour:round(earned*3600/elapsed),stonesPerHour:round(stones*3600/elapsed)};
    }
    throw Error('hunt did not finish');
  }
  function idle() {
    const id='giant-staff',g=structuredClone(fresh);
    wear(g,id,20,'hero');g.evoCount[id]=0;g.activeRelic=id;
    shopSave().growth=g;Growth.hydrate(shopSave(),false);
    const s=Growth.state();
    for(let t=0;t<60;t++)Growth.tick(1);
    const stalled=s.evoCount[id];
    Growth.relic(id,{});
    const first=s.evoCount[id];
    F.inVillage=true;Growth.tick(1);
    toggle();toggle();
    function toggle(){if(eq.trade(s,45,'equip',{id}))throw Error('equip');}
    if(eq.trade(s,45,'evolve',{id,option:'B'}))throw Error('evolve');
    F.inVillage=false;Growth.relic(id,{});
    const returned=s.evoCount[id];Growth.tick(11);Growth.relic(id,{});
    return [stalled,first,returned,s.evoCount[id]];
  }
  return {results,rows,sets,idle:idle(),hunts:[hunt(0,3),hunt(120,3),hunt(0,20),hunt(120,20)]};
}
(async()=>{
  const b=await B.launch(),s=await B.serve({fieldOnly:true});
  try{
    const p=await B.open(b,s.url+'?gearEvolution=1',{fieldOnly:true});
    const out=await p.evaluate(measure,pairs);
    assert.deepEqual(out.idle,[0,1,1,2]);
    assert.deepEqual(p.logs.filter(x=>x.includes('pageerror')),[]);
    assert.ok(out.rows.every(r=>r.slice(7).every(Number.isFinite)));
    assert.ok(out.rows.some(r=>r[14]===36)&&out.rows.some(r=>r[16]===24));
    if(process.env.RESULT){
      fs.writeFileSync(process.env.RESULT+'/measurements.csv','id,grade,opportunities,option,allocation,style,evolution,wind,ice,earthHP,waterHP,windCasts,windProcs,windUses,windExtra,windWaste,windGuard,windSlow,iceCasts,iceProcs,iceUses,iceExtra,iceWaste,iceGuard,iceSlow\n'+out.rows.map(r=>r.join(',')).join('\n')+'\n');
      fs.writeFileSync(process.env.RESULT+'/summary.json',JSON.stringify({...out,rows:undefined},null,2)+'\n');
    }
    console.log('V01–03',out.results.length,'쌍',out.rows.length,'조합', [0,1].map(i=>out.results.filter(r=>r.comparisons[i].wins).length),out.sets,out.hunts);
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
