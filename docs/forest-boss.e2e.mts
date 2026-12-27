// Candidate-only actual Chromium casts, under virtual game clock. Pre-boss quest progress and
// arena position are isolated fixtures. No real-phone, pointer-control, or acoustic claim.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import B from './invasion.bot.js';
import {forest} from '../tools/preview-forest.mjs';
const html=forest(readFileSync(new URL('../index.html',import.meta.url),'utf8'));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}else{res.statusCode=204;res.end()}});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await B.launch(process.env.F06_CHROMIUM||undefined);
try {
 const page=await B.open(browser,'http://127.0.0.1:'+(server.address() as any).port,{fieldOnly:true,vp:{width:640,height:360}});
 try {
  const init=await page.evaluate(()=>{
    const E=EvidenceRules,log=E.clean({v:1,solved:true,notes:{
      [E.R]:{zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
      [E.E]:{zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
      [E.W]:{zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
    }});
    if(!log?.solved)throw Error('invalid journal fixture');
    Evidence.book.save=log;localStorage.setItem(E.KEY,JSON.stringify(log));
    Journey.save().quests[JourneyRules.FOREST_QUEST]={state:'on',got:[1,2,1,0],made:[]};
    Journey.save().research={...Journey.save().research,'isle-049':true};
    canvas.requestPointerLock=()=>{};__seed(11);enterField();locked=playing=started=true;
    document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
    const F=FieldRules,V=FieldView;
    V.air.hold('clear');__T.frames(3);
    for(const p of V.field.packs){for(const f of p.foes){f.dead=true;V.field.sense.remove(f)}p.foes=[];}
    run.foes=[];__T.frames(3);
    const w=window as any,A=F.FOREST_BOSS;
    w.position=(x:number,z:number)=>{player.pos.set(x,F.landBase(x,z)+F.BODY.eye,z);player.vel.set(0,0,0);__T.frames(2)};
    w.position(A.x+8,A.z);__T.frames(180);
    const btn=document.querySelector<HTMLElement>('#field-act')!;
    if(!btn.textContent?.includes('고목'))throw Error('no challenge '+btn.textContent+' / '+Journey.forestBossReady());
    btn.click();__T.frames(2);if(!V.field.ancient)throw Error('no boss');
    w.A=A;w.report=()=>({phase:V.field.ancient?.rootPhase,exposed:V.field.ancient?.exposedBy,hp:V.field.ancient?.hp,roots:V.field.ancient?.roots,pulse:V.field.ancient?.pulse,health:V.field.hp,mana,plan:curPlan()?.prop+'/'+curPlan()?.form});
    return w.report();
  });
  console.log('challenge',init);
  assert.equal(init.hp,540);
  // Use each real player spell release, without altering the boss or the soil.
  const soil=await page.evaluate(()=>{
    const w=window as any,V=FieldView,F=FieldRules,f=V.field.ancient,A=w.A;
    const roots=F.forestRoots(f.x,f.z);let casts=0;const snapshots=[];
    const tryRoot=(q:any)=>{
      // Outward side of root, 4m away (fixture positioning, not a route).
      const dx=q.x-A.x,dz=q.z-A.z,l=Math.hypot(dx,dz);w.position(q.x+dx/l*4,q.z+dz/l*4);
      for(let i=0;i<45&&!f.dead&&f.rootPhase!=='exposed';i++){
        const h=V.field.io.low(q.x,q.z);
        __T.aim(q.x,h+.08,q.z);__T.look();
        if(craftRest<=0&&mana>=curPlan().mana){release(1);casts++;}
        __T.frames(5);
      }
      snapshots.push({root:q,depth:F.landBase(q.x,q.z)-V.field.io.low(q.x,q.z),...w.report()});
    };
    tryRoot(roots[0]);if(f.rootPhase!=='exposed')tryRoot(roots[1]);
    return {casts,snapshots,...w.report(),quest:Journey.save().foes['isle-108']||0};
  });
  console.log('root shots',JSON.stringify(soil));
  assert.equal(soil.exposed,'roots','actual released spells must break two supports');
  assert.equal(soil.quest,0);
  const victory=await page.evaluate(()=>{
    const w=window as any,V=FieldView,A=w.A,f=V.field.ancient;
    w.position(A.x+8,A.z);let casts=0,frames=0;
    for(;frames<4800&&!f.dead;frames++){
      const dx=player.pos.x-f.x,dz=player.pos.z-f.z,d=Math.hypot(dx,dz)||1;
      const unsafe=f.rootPhase==='windup'&&Math.hypot(player.pos.x-f.ax,player.pos.z-f.az)<5.5;
      if(unsafe)__T.walk(dx/d*.65-dz/d,dz/d*.65+dx/d);
      else if(d>11)__T.walk(-dx,-dz);
      else if(d<6)__T.walk(dx,dz);
      else __T.walk(0,0);
      __T.aim(f.x,f.y+2.2,f.z);__T.look();
      if(f.rootPhase==='exposed'&&craftRest<=0&&mana>=curPlan().mana){release(1);casts++;}
      __frame(1000/30);
      if(V.field.phase!=='play')throw Error('terrain route player down '+JSON.stringify(w.report()));
    }
    __T.walk(0,0);__T.frames(20);
    return {dead:f.dead,casts,frames,health:V.field.hp,kill:Journey.save().foes['isle-108']||0,loot:V.field.drops.length};
  });
  console.log('terrain clear',victory);assert.equal(victory.dead,true);assert.equal(victory.kill,1);assert.equal(victory.loot,0);
  assert.deepEqual(page.logs,[]);
 }finally{await page.context().close()}
}finally{await browser.close();server.close()}
