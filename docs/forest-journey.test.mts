import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import J from '../src/journey-rules.ts';
import type { Save, Data, Quest } from '../src/journey-rules.ts';
import E from '../src/evidence-rules.ts';
import { forest } from '../tools/preview-forest.mjs';
const W = createRequire(import.meta.url)('../workshop-rules.js');
const read = (f:string) => JSON.parse(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'));
const data:Data = { quests:read('quests.json').quests,steps:read('guide.json').steps };
const q=data.quests.find(q=>q.id===J.FOREST_QUEST) as Quest;
const clone=<T,>(o:T):T=>JSON.parse(JSON.stringify(o));
const ids=(shop:any)=>shop.spells.map((v:any)=>v.id);
function ready(){const s=J.fresh();J.accept(s,q);J.meet(s,'isle-049');s.research={'isle-049':true};J.tell(s,data,'observe','isle-049');J.tell(s,data,'kill','isle-025',2);J.tell(s,data,'kill','isle-028');J.tell(s,data,'kill','isle-108');assert.equal(J.phase(s,q),'ready');return s}
test('forest unlock only from original solved journal, not meetings, kills or map',()=>{
 const s=J.fresh();s.foes={'isle-049':2,'isle-108':1};
 const notes={
   [E.R]:{zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
   [E.E]:{zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
   [E.W]:{zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
 };
 assert.equal(J.forestOpen(true,E.clean({v:1,solved:true,notes:{}})!.solved),false);
 const log=E.clean({v:1,solved:false,notes})!;
 assert.equal(J.forestOpen(true,log.solved),false);
 const picks={[E.R]:'sky',[E.E]:'life',[E.W]:'land'};
 assert.equal(E.check(log,false,picks).ok,false);
 assert.equal(E.check(log,true,{...picks,[E.R]:'land'}).ok,false);
 assert.equal(E.check(log,true,picks).ok,true);
 assert.equal(J.forestOpen(true,log.solved),true);
 assert.equal(J.forestOpen(false,log.solved),false);
 assert.equal(J.forestBossReady(s,q,true,true),false);
});
test('real quest events distinguish observation and hunts, boss is unlocked after prerequisites',()=>{
 const s=J.fresh();
 assert.deepEqual(J.tell(s,data,'kill','isle-108'),[]);
 assert.equal(J.accept(s,q),true);assert.equal(J.accept(s,q),false);
 J.tell(s,data,'kill','isle-049');assert.equal(J.gotOf(s,q,0),0);
 J.tell(s,data,'observe','isle-026');assert.equal(J.gotOf(s,q,0),0);
 J.tell(s,data,'observe','isle-049');assert.equal(J.gotOf(s,q,0),1);
 J.tell(s,data,'kill','isle-025');assert.equal(J.forestBossReady(s,q,true,true),false);
 J.tell(s,data,'kill','isle-025',8);assert.equal(J.gotOf(s,q,1),2);
 J.tell(s,data,'kill','isle-028');assert.equal(J.forestBossReady(s,q,true,false),false);
 assert.equal(J.forestBossReady(s,q,false,true),false);
 assert.equal(J.forestBossReady(s,q,true,true),true);
 assert.equal(J.phase(s,q),'on');
 J.tell(s,data,'kill','isle-108');assert.equal(J.phase(s,q),'ready');
});
test('earlier explicit observation is recognized, old bestiary encounter alone is not',()=>{
 const s=J.fresh();J.meet(s,'isle-049');assert.equal(J.accept(s,q),true);
 assert.equal(J.gotOf(s,q,0),0);
 const prior=J.fresh();J.meet(prior,'isle-049');prior.research={'isle-049':true};
 assert.equal(J.accept(prior,q),true);assert.equal(J.gotOf(prior,q,0),1);
});
test('reward and receipt commit in one snapshot; simulated storage failure leaves all state untouched',()=>{
 const s=ready(),w=W.fresh(),before=clone(w);
 const failed=J.claimForest(s,q,data,w,()=>false);assert.deepEqual(failed,{ok:false,why:'store'});
 assert.deepEqual(w,before);assert.equal(J.phase(s,q),'ready');assert.equal(J.firstForestReceipt(w),false);
 assert.deepEqual(J.claimForest(s,q,data,w,()=>{throw Error('quota')}),{ok:false,why:'store'});
 let writes=0,raw='';
 const success=J.claimForest(s,q,data,w,next=>{writes++;raw=JSON.stringify(next);return true});
 assert.deepEqual(success,{ok:true,paid:true,reward:{wood:3,moss:1}});
 assert.equal(writes,1);assert.equal(J.phase(s,q),'done');
 const loaded=W.load(raw);assert.equal(J.firstForestReceipt(loaded),true);
 assert.equal(loaded.mats.wood,before.mats.wood+3);assert.equal(loaded.mats.moss,before.mats.moss+1);
 assert.deepEqual(J.claimForest(s,q,data,w,()=>{writes++;return true}),{ok:false,why:'not-ready'});
 assert.equal(writes,1);assert.equal(J.forestBossReady(s,q,true,true),true);
});
test('interrupted after workshop commit but before journey write: reload completes receipt without a duplicate',()=>{
 const s=ready(),beforeJourney=JSON.stringify(s),w=W.fresh();let raw='';
 assert.equal(J.claimForest(s,q,data,w,next=>{raw=JSON.stringify(next);return true}).ok,true);
 const paid=W.load(raw),reloaded=J.parse(beforeJourney)!;
 const r=J.claimForest(reloaded,q,data,paid,()=>{throw Error('must not pay twice')});
 assert.deepEqual(r,{ok:true,paid:false,reward:{}});
 assert.equal(J.phase(reloaded,q),'done');assert.deepEqual(paid.mats,w.mats);
 const older=J.fresh();assert.equal(J.recoverForestClaim(older,q,data,paid),true);
 assert.equal(J.phase(older,q),'done');assert.equal(older.foes['isle-108'],1);
 assert.equal(J.recoverForestClaim(older,q,data,paid),false);
});
test('full material slots defer reward; spending frees space without losing the claim',()=>{
 const s=ready(),w=W.fresh();w.mats.wood=9998;
 assert.deepEqual(J.claimForest(s,q,data,w,()=>{throw Error('no write when full')}),{ok:false,why:'full'});
 assert.equal(J.phase(s,q),'ready');assert.equal(w.mats.wood,9998);
 w.mats.wood=9996;assert.equal(J.claimForest(s,q,data,w,()=>true).ok,true);
 assert.equal(w.mats.wood,9999);
});
test('legacy WS1 round trip and new receipt/forest progress round trip remain compatible',()=>{
 const w=W.fresh(),s=J.fresh(),legacy=W.toCode(w,J.pack(s,ids(w)));
 const old=W.fromCode(legacy),oldJ=J.unpack(W.moreOf(legacy),ids(old));
 assert.equal(J.firstForestReceipt(old),false);assert.equal(J.phase(oldJ!,q),'open');
 assert.equal(oldJ!.research,undefined);assert.deepEqual(old.mats,w.mats);
 const f=ready();assert.equal(J.claimForest(f,q,data,w,()=>true).ok,true);
 const j=[...(J.pack(f,ids(w)) as unknown[]),null,f.research||{},f.findings||{}];
 const c=W.toCode(w,j),newW=W.fromCode(c),newJ=J.unpack(W.moreOf(c),ids(newW))!;
 assert.equal(J.firstForestReceipt(newW),true);assert.equal(J.phase(newJ,q),'done');assert.deepEqual(newW.mats,w.mats);
 assert.equal(newJ.research?.['isle-049'],true);
 assert.equal(J.recoverForestClaim(newJ,q,data,newW),false);
});
function memory(){const m=new Map<string,string>();return {
 get length(){return m.size},key:(i:number)=>[...m.keys()][i]??null,
 getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),
 removeItem:(k:string)=>m.delete(k)
}}
test('forest preview local/session keys survive reload and never read/delete ordinary storage',()=>{
 const ls=memory(),ss=memory(),h=forest('<html><head></head><body></body></html>'),script=/<script>(.*?)<\/script>/s.exec(h)![1];
 ls.setItem(J.KEY,'base');ss.setItem('note','base-session');
 const start=(search='')=>{
   const window={localStorage:ls,sessionStorage:ss,location:{search}};
   let expedition=false;
   const document={documentElement:{setAttribute:(key:string)=>{expedition=key==='data-expedition'}}};
   vm.runInNewContext(script,{window,location:window.location,document,URLSearchParams});
   assert.equal(expedition,search==='?trail=1');
   return window;
 };
 const a=start();assert.equal(a.localStorage.getItem(J.KEY),null);assert.equal(a.sessionStorage.getItem('note'),null);
 a.localStorage.setItem(J.KEY,'forest');a.sessionStorage.setItem('note','forest-session');
 assert.equal(ls.getItem(J.KEY),'base');assert.equal(ss.getItem('note'),'base-session');
 const trip=start('?trail=1');
 assert.equal(trip.localStorage.getItem(J.KEY),null);
 trip.localStorage.setItem(J.KEY,'trip');trip.sessionStorage.setItem('note','trip-session');
 assert.equal(start('?trail=1').localStorage.getItem(J.KEY),'trip');
 const b=start();assert.equal(b.localStorage.getItem(J.KEY),'forest');assert.equal(b.sessionStorage.getItem('note'),'forest-session');
 assert.equal(b.localStorage.length,1);assert.equal(b.localStorage.key(0),J.KEY);
 (b.localStorage as any).clear();(b.sessionStorage as any).clear();assert.equal(ls.getItem(J.KEY),'base');assert.equal(ss.getItem('note'),'base-session');assert.equal(b.localStorage.length,0);
 assert.equal(trip.localStorage.getItem(J.KEY),'trip');assert.equal(trip.sessionStorage.getItem('note'),'trip-session');
});
test('receipt preserves all sixteen ordinary unknown fields, malformed receipt keys are ignored',()=>{
 const w=W.fresh();const pristine=W.toCode(w);
 const empty=W.clean({...w,forestReceipts:{}});assert.equal(W.toCode(empty),pristine);
 for(let i=0;i<16;i++)w['future'+i]={id:i};
 w.forestReceipts={[J.FOREST_RECEIPT]:true,'forest.future':true,'bad':true,'forest.invalid':1};
 const clean=W.clean(w);assert.deepEqual(clean.forestReceipts,{[J.FOREST_RECEIPT]:true,'forest.future':true});
 const code=W.toCode(clean),out=W.fromCode(code);
 assert.deepEqual(out.forestReceipts,clean.forestReceipts);
 for(let i=0;i<16;i++)assert.deepEqual(out['future'+i],w['future'+i]);
});
