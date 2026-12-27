/* F06 UI/persistence acceptance. Original journal evidence and combat milestones are
 * controlled fixtures; the actual journal answer, accept, claim, storage failure,
 * reload and quest-completion repair use the running game's UI and stores. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import B from './invasion.bot.js';
import {forest} from '../tools/preview-forest.mjs';
const base=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const candidate=forest(base);
const server=createServer((req,res)=>{
 if(req.url==='/'||req.url==='/forest'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/forest'?candidate:base)}
 else {res.statusCode=204;res.end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+(server.address() as any).port;
const browser=await B.launch(process.env.F06_CHROMIUM||undefined);
try{
 for(const touch of [false,true]){
  const p=await B.open(browser,root+'/forest',{fieldOnly:true,touch,vp:touch?{width:320,height:568}:{width:1280,height:720}});
  try{
   const result=await p.evaluate(()=>{
    const J=JourneyRules,E=EvidenceRules,V=FieldView,F=FieldRules,quest=J.FOREST_QUEST;
    const log=E.clean({v:1,solved:false,notes:{
      [E.R]:{zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
      [E.E]:{zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
      [E.W]:{zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
    }});
    if(!log||log.solved)throw Error('invalid unsolved journal fixture');
    Evidence.book.save=log;localStorage.setItem(E.KEY,JSON.stringify(log));
    Journey.save().foes.giant=1;J.skip(Journey.save());
    localStorage.setItem(J.KEY,JSON.stringify(Journey.save()));
    canvas.requestPointerLock=()=>{};__seed(12);enterField();
    locked=playing=started=true;document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
    __T.frames(20);__draw();
    const nForest=()=>run.foes.filter(f=>/^isle-(025|026|049|028|027)$/.test(f.kind)).length;
    const click=(what:string,val:string='')=>{
      const b=document.querySelector<HTMLButtonElement>(`#jn-win button[data-do="${what}"][data-val="${val}"]`);
      if(!b||b.disabled)throw Error('missing/disabled '+what+' '+val);
      b.click();
    };
    Journey.show('quest');
    const lockedBefore={gate:Journey.forestOpen(),packs:nForest(),questPresent:!!document.querySelector('.jn-quest[data-id="'+quest+'"]')};
    click('log-pick',E.R+':land');click('log-pick',E.E+':life');click('log-pick',E.W+':land');click('log-check');
    const wrong=Journey.forestOpen();
    click('log-pick',E.R+':sky');click('log-check');
    const solved=Journey.forestOpen();click('accept',quest);Journey.close();locked=playing=started=true;document.body.classList.add('playing');pauseOverlay.classList.add('hidden');__T.frames(50);
    const opened={gate:Journey.forestOpen(),packs:nForest(),journey:Journey.save().quests[quest]?.state};
    // Fixture milestones for UI and save failure tests: full battle uses forest-complete E2E.
    Journey.study('isle-049');Journey.tell('kill','isle-025',2);Journey.tell('kill','isle-028');
    const allowedBoss=Journey.forestBossReady();Journey.tell('kill','isle-108');
    Journey.show('quest');
    const before={...shopSave().mats},original=localStorage.setItem.bind(localStorage);
    // Quota/IO failure before commit: no reward, quest stays ready.
    localStorage.setItem=(k,v)=>{if(k===J.WORKSHOP_KEY)throw Error('synthetic workshop failure');original(k,v)};
    click('claim',quest);
    const fail={mats:{...shopSave().mats},state:Journey.save().quests[quest]?.state,receipt:J.firstForestReceipt(shopSave()),note:document.getElementById('jn-note')?.textContent};
    // Commit workshop succeeds; second journey write fails. Reopen must repair using receipt without paying again.
    localStorage.setItem=(k,v)=>{if(k===J.KEY)throw Error('synthetic journey failure');original(k,v)};
    click('claim',quest);
    const paid={mats:{...shopSave().mats},live:Journey.save().quests[quest]?.state,disk:JSON.parse(localStorage.getItem(J.KEY)||'{}').quests[quest]?.state,receipt:J.firstForestReceipt(shopSave()),diskReceipt:J.firstForestReceipt(WorkshopRules.load(localStorage.getItem(J.WORKSHOP_KEY))),note:document.getElementById('jn-note')?.textContent};
    localStorage.setItem=original;
    return {lockedBefore,wrong,solved,opened,allowedBoss,before,fail,paid};
   });
   assert.deepEqual(result.lockedBefore,{gate:false,packs:0,questPresent:false});
   assert.equal(result.wrong,false);assert.equal(result.solved,true);
   assert.deepEqual(result.opened,{gate:true,packs:9,journey:'on'});
   assert.equal(result.allowedBoss,true);
   assert.deepEqual(result.before,result.fail.mats);assert.equal(result.fail.state,'on');assert.equal(result.fail.receipt,false);
   assert.ok(result.fail.note?.includes('저장하지 못했다'));
   assert.equal(result.paid.live,'done');assert.equal(result.paid.disk,'on');
   assert.equal(result.paid.receipt,true);assert.equal(result.paid.diskReceipt,true);
   assert.equal(result.paid.mats.wood,result.before.wood+3);assert.equal(result.paid.mats.moss,result.before.moss+1);
   assert.ok(result.paid.note?.includes('재료는 보관했다'));
   await p.reload();await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady,null,{polling:50});
   const after=await p.evaluate(()=>{
    const J=JourneyRules;canvas.requestPointerLock=()=>{};enterField();
    // Drawing quest board after entering triggers repair. No second reward button.
    Journey.show('quest');
    const q=Journey.save().quests[J.FOREST_QUEST];
    return {mats:{...shopSave().mats},state:q?.state,disk:J.parse(localStorage.getItem(J.KEY)!)?.quests[J.FOREST_QUEST]?.state,
      receipt:J.firstForestReceipt(shopSave()),claim:!!document.querySelector('[data-do="claim"][data-val="'+J.FOREST_QUEST+'"]')};
   });
   assert.deepEqual(after.mats,result.paid.mats);assert.equal(after.state,'done');
   assert.equal(after.disk,'done');assert.equal(after.receipt,true);assert.equal(after.claim,false);
   await p.goto(root+'/');await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady,null,{polling:50});
   const ordinary=await p.evaluate(()=>({forest:FieldRules.forestEnabled,record:!!localStorage.getItem(JourneyRules.KEY),receipt:JourneyRules.firstForestReceipt(shopSave())}));
   assert.deepEqual(ordinary,{forest:false,record:false,receipt:false});
   assert.deepEqual(p.logs,[]);
   console.log(touch?'mobile 320x568':'desktop 1280x720',JSON.stringify({result,after,ordinary}));
  }finally{await p.context().close()}
 }
}finally{await browser.close();server.close()}
