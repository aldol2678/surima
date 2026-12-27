/* Main field integration run. Existing journal solved in a verified fixture; all new quest actions,
 * movement, attack, terrain, reward and save checks use runtime. In-browser virtual clock, not hardware QA. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import B from './invasion.bot.js';
declare const SaveTravel: any;
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}else{res.statusCode=204;res.end()}});
server.listen(0,'127.0.0.1');await once(server,'listening');const url='http://127.0.0.1:'+(server.address() as any).port;
const browser=await B.launch(process.env.F06_CHROMIUM||undefined);
try {
  const p=await B.open(browser,url,{fieldOnly:true,vp:{width:1280,height:720}});
  try {
    await p.evaluate(()=>{
      const E=EvidenceRules, log=E.clean({v:1,solved:true,notes:{
        [E.R]: {zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
        [E.E]: {zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
        [E.W]: {zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
      }});
      if(!log?.solved)throw Error('invalid earlier progress fixture');
      Evidence.book.save=log;localStorage.setItem(E.KEY,JSON.stringify(log));
      Journey.save().foes.giant=1;JourneyRules.skip(Journey.save());
      localStorage.setItem(JourneyRules.KEY,JSON.stringify(Journey.save()));
      canvas.requestPointerLock=()=>{};__seed(11);enterField();
      locked=playing=started=true;document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
      FieldView.air.hold('clear');__T.frames(20);__draw();
      const w=window as any,F=FieldRules,V=FieldView,q=JourneyRules.FOREST_QUEST;
      w.qId=q;w.F=F;w.V=V;
      w.report=()=>({pos:[player.pos.x,player.pos.y,player.pos.z],hp:V.field.hp,mana,quest:Journey.save().quests[q],phase:V.field.phase,forest:F.world.forestOpen,st:V.field.ancient?.rootPhase});
      w.questButton=(what:string)=>{Journey.show('quest');const b=document.querySelector<HTMLElement>(`[data-do="${what}"][data-val="${q}"]`);if(!b)throw Error('missing '+what+' '+JSON.stringify(w.report()));b.click();Journey.close();locked=playing=true;document.body.classList.add('playing');pauseOverlay.classList.add('hidden');__T.frames(5)};
      w.walkTo=(x:number,z:number,r=1.1)=>{
        const start=[player.pos.x,player.pos.z], P=player.pos;
        const grid=(globalThis as any).RouteRules.survey({...F,AREA:MinimapRules.WORLD}),flow=(globalThis as any).RouteRules.toward(grid,x,z),path=flow&&(globalThis as any).RouteRules.path(flow,P.x,P.z);
        if(!path)throw Error('route missing '+[x,z]);
        let frames=0;
        for(const pt of [...path.points.slice(1),{x,z}]){
          let n=0; const limit=pt.x===x&&pt.z===z?r:1.2;
          while(Math.hypot(P.x-pt.x,P.z-pt.z)>limit && n++<360){
            __T.walk(pt.x-P.x,pt.z-P.z);__frame(1000/30);frames++;
            if(V.field.phase!=='play')throw Error('fell while walking '+JSON.stringify(w.report()));
          }
          if(n>=360)throw Error('walk blocked '+JSON.stringify({at:[P.x,P.z],pt,start}));
        }
        __T.walk(0,0);__T.frames(5);return frames;
      };
      w.nearFoe=(key:string)=>{
        const f=run.foes.find(f=>f.kind===key&&!f.dead);if(!f)throw Error('missing '+key);
        const p=player.pos;for(const i of [0,1,2,3,4,5,6,7]){
          const a=Math.atan2(p.x-f.x,p.z-f.z)+i*Math.PI/4,x=f.x+Math.sin(a)*6.5,z=f.z+Math.cos(a)*6.5;
          if(F.edge(x,z)<-2 && !F.solids().near(x,z).some(c=>Math.hypot(c[0]-x,c[1]-z)<c[2]+1)) {w.walkTo(x,z,1.2);return f;}
        }
        throw Error('no approach '+key);
      };
      w.attack=(f:any)=>{
        let casts=0;
        // Normal spell release, respecting actual recharge/mana. Move away from telegraphed circles.
        for(let i=0;i<9000&&!f.dead;i++){
          const d=Math.hypot(player.pos.x-f.x,player.pos.z-f.z);
          if(V.field.phase!=='play')throw Error('fell while fighting '+JSON.stringify(w.report()));
          const strike=f.rootPhase==='windup'&&Math.hypot(player.pos.x-f.ax,player.pos.z-f.az)<5.4 || f.act==='windup'&&d<5.5;
          const dx=player.pos.x-f.x,dz=player.pos.z-f.z,l=d||1,side=i%180<90?1:-1;
          if(strike||d<4.7)__T.walk(dx/l*.7-dz/l*side,dz/l*.7+dx/l*side);
          else if(d>9.5 && f.kind!=='isle-108')__T.walk(-dx,-dz);
          else __T.walk(0,0);
          __T.aim(f.x,f.y+(f.kind==='isle-108'?2.2:FieldRules.KINDS[f.kind].height*.58),f.z);__T.look();
          if(i%15===0&&craftRest<=0&&mana>=curPlan().mana){release(1);casts++;}
          __frame(1000/30);
          if(f.kind==='isle-108'&&!V.field.ancient&&!f.dead)throw Error('boss escaped '+JSON.stringify(w.report()));
        }
        __T.walk(0,0);__T.frames(20);
        if(!f.dead)throw Error('attack timeout '+JSON.stringify({kind:f.kind,hp:f.hp,casts,...w.report()}));
        return {casts,hp:V.field.hp};
      };
      w.questButton('accept');
    });
    console.log('quest taken',await p.evaluate(()=>(window as any).report()));
    const route=await p.evaluate(()=>{const w=window as any;return w.walkTo(-88,244,1.2)});
    console.log('village→forest',route,await p.evaluate(()=>(window as any).report()));
    const observation=await p.evaluate(()=>{const w=window as any,b=w.nearFoe('isle-049');for(let n=0;n<4;n++){__T.aim(b.x,b.y+1,b.z);__T.look();__T.frames(20)}const btn=document.getElementById('field-act')!;if(!btn.classList.contains('on')||!btn.textContent?.includes('관찰'))throw Error('observation hidden: '+btn.textContent+' '+JSON.stringify(w.report()));btn.click();__T.frames(10);return {research:Journey.save().research?.['isle-049'],kills:Journey.save().foes['isle-049']||0};});
    assert.deepEqual(observation,{research:true,kills:0});console.log('observation',observation);
    for(const id of ['isle-025','isle-025','isle-028','isle-027']){
      const result=await p.evaluate(id=>{const w=window as any;return w.attack(w.nearFoe(id));},id);
      console.log('hunt',id,result,await p.evaluate(()=>(window as any).report()));
    }
    const boss=await p.evaluate(()=>{
      const w=window as any, field=w.V.field, btn=document.getElementById('field-act')!;
      // An alerted patrol may follow us into the clearing. Defeat it, walk back and wait for calm.
      const alert=()=>field.sense.minds.find(m=>m.mark==='!'&&!m.foe.dead)?.foe;
      const offered=()=>btn.classList.contains('on')&&btn.textContent?.includes('고목');
      const cleared:string[]=[];
      for(let attempt=0;attempt<5;attempt++){
        w.walkTo(-107,247,1.2);__T.frames(210);
        if(offered())break;
        const foe=alert();
        if(!foe)break;
        cleared.push(foe.kind);w.attack(foe);
      }
      if(!offered())throw Error('boss not offered '+JSON.stringify({...w.report(),calm:field.calm,ready:Journey.forestBossReady(),note:btn.textContent,cleared,alert:alert()?.kind}));
      btn.click();__T.frames(3);const f=field.ancient;if(!f)throw Error('boss not started');
      __T.aim(f.x,f.y+2.2,f.z);__draw();return {hp:f.hp,phase:f.rootPhase,cleared};
    });
    console.log('boss challenge',boss);assert.equal(boss.hp,540);
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/boss.png'});
    const clear=await p.evaluate(()=>{const w=window as any;const f=w.V.field.ancient;return w.attack(f);});console.log('boss clear',clear);
    const winner=await p.evaluate(()=>({
      wins:Growth.state().bossWins['isle-108'],
      tickets:Growth.state().pending.filter(t=>t.boss==='isle-108'&&t.win===1).length,
      gold:Growth.state().gold
    }));
    assert.equal(winner.wins,1);assert.equal(winner.tickets,1);assert.ok(winner.gold>=120+180);
    const paid=await p.evaluate(()=>{const w=window as any;const back=w.walkTo(1.2,33,1.1);const mats={...shopSave().mats};w.questButton('claim');return {back,before:mats,after:{...shopSave().mats},status:Journey.save().quests[w.qId]?.state,receipt:(shopSave() as any).forestReceipts};});
    assert.equal(paid.status,'done');assert.equal(paid.after.wood,paid.before.wood+3);assert.equal(paid.after.moss,paid.before.moss+1);console.log('return + first receipt',paid);
    await p.reload();await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady,null,{polling:50});
    const after=await p.evaluate(()=>({status:Journey.save().quests[JourneyRules.FOREST_QUEST]?.state,mats:{...shopSave().mats},receipt:(shopSave() as any).forestReceipts,seen:JSON.parse(localStorage.getItem((globalThis as any).WorldRules.KEY)||'{}').forestSeen}));
    const kept=await p.evaluate(()=>{
      const code=SaveTravel.encode(), imported=SaveTravel.inspect(code);
      return {gold:Growth.state().gold, cells:imported.r.forestSeen,
        wins:imported.s.growth.bossWins['isle-108'],receipt:imported.s.forestReceipts};
    });
    assert.equal(kept.gold,winner.gold);assert.equal(kept.wins,1);
    assert.deepEqual(kept.cells,after.seen);assert.deepEqual(kept.receipt,paid.receipt);
    assert.equal(after.status,'done');assert.deepEqual(after.mats,paid.after);assert.deepEqual(after.receipt,paid.receipt);assert.ok(after.seen?.length);assert.deepEqual(p.logs,[]);console.log('reload receipt',after);
  }finally{await p.context().close()}
}finally{await browser.close();server.close()}
