import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import B from './invasion.bot.js';
import {forest} from '../tools/preview-forest.mjs';
const base=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const candidate=forest(base),server=createServer((req,res)=>{
 res.setHeader('Content-Type','text/html; charset=utf-8');
 if(req.url==='/forest')res.end(candidate);else if(req.url==='/')res.end(base);else{res.statusCode=204;res.end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+(server.address() as any).port;
const browser=await B.launch(process.env.F06_CHROMIUM||undefined);
try {
 for(const touch of [false,true]){
  const p=await B.open(browser,root+'/forest',{fieldOnly:true,touch,vp:touch?{width:390,height:844}:{width:1280,height:720}});
  try{
   const result=await p.evaluate((phone:boolean)=>{
    const F=FieldRules,V=FieldView,dt=phone?1000/30:1000/60;
    canvas.requestPointerLock=()=>{};__seed(11);
    // Fixture only: this terrain-specific check first verifies the unopened journal blocks the forest.
    // Solve the three original evidence records in this isolated candidate before field creation.
    if (Journey.forestOpen()) throw Error('forest opened without the journal');
    const E=EvidenceRules, log=E.clean({v:1,solved:true,notes:{
      [E.R]: {zone:'meadow',kind:'R',how:'read',got:true,seen:[]},
      [E.E]: {zone:'meadow',kind:'E',how:'watch',got:true,seen:['fox']},
      [E.W]: {zone:'valley',kind:'W',how:'compare',got:true,seen:['high','low']}
    }});
    if (!log?.solved) throw Error('invalid journal fixture');
    Evidence.book.save=log;localStorage.setItem(E.KEY,JSON.stringify(log));
    document.getElementById('field-btn')!.click();
    __T.frames(2); // 타이틀의 두 프레임 뒤 필드 생성
    if(!V.on)throw Error('field start failed');
    locked=!IS_TOUCH;playing=started=true;document.body.classList.add('playing');startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
    V.air.hold('clear');__T.frames(20);__draw();
    const packs=run.foes.filter(f=>/^isle-(025|026|049|028|027)$/.test(f.kind));
    const counts:Record<string,number>={};for(const f of packs)counts[f.kind]=(counts[f.kind]||0)+1;
    const free=V.set.free['isle-025'].length, spawnGround=Math.max(...packs.map(f=>Math.abs(f.y-F.landBase(f.x,f.z))));
    // Fixture places player at the already reachable southern lake road. Walk the new trail via normal joystick simulation.
    placeAt({x:8,z:226,yaw:Math.PI/2,pitch:0});
    // Prevent unrelated combat from invalidating this terrain-only measurement, without changing movement or collision.
    for(const f of run.foes){if(f.kind!=='isle-049') f.dead=true}
    let worst=0,peak=0,nativeFrames=0;
    const pos=player.pos,move=(x:number,z:number)=>{
      for(let i=0;i<1200;i++){
        if(Math.hypot(pos.x-x,pos.z-z)<.35){__T.walk(0,0);__T.frames(5);return}
        __T.walk(x-pos.x,z-pos.z);__frame(dt);nativeFrames++;
        const feet=pos.y-F.BODY.eye;
        peak=Math.max(peak,feet);worst=Math.max(worst,Math.abs(feet-F.landBase(pos.x,pos.z)));
      }
      throw Error('route failed '+JSON.stringify({target:[x,z],pos:[pos.x,pos.z]}));
    };
    for(const [x,z] of F.FOREST_TRAIL.slice(1))move(x,z);
    __draw();const reached=[pos.x,pos.z],region=F.regionAt(pos.x,pos.z).id;
    const bee=packs.find(f=>f.kind==='isle-049');
    const stateBefore=bee.act, btn=document.getElementById('field-act')!;
    // Find a clear view using the same in-game observation button; don't fake the record.
    const spots=[];
    for(let i=0;i<8&&!btn.classList.contains('on');i++){
      const a=i*Math.PI/4,x=bee.x+Math.sin(a)*7,z=bee.z+Math.cos(a)*7;
      if(F.edge(x,z)>-2||F.regionAt(x,z).id!=='forest'||F.solids().near(x,z).some(c=>Math.hypot(c[0]-x,c[1]-z)<c[2]+1))continue;
      move(x,z);player.yaw=Math.atan2(pos.x-bee.x,pos.z-bee.z);player.pitch=-.1;__T.frames(30);__draw();
      const q=new THREE.Vector3(bee.x,bee.y+1,bee.z).project(camera);
      spots.push({p:[pos.x,pos.y,pos.z],bee:[bee.x,bee.y,bee.z,bee.dead,bee.act],base:F.landBase(bee.x,bee.z),phase:V.field.phase,scene:!!V.field.scene,playing,region:F.regionAt(bee.x,bee.z).id,ndc:q.toArray(),yaw:player.yaw,cam:camera.position.toArray(),act:btn.textContent,on:btn.classList.contains('on')});
    }
    if(!btn.classList.contains('on'))throw Error('bee visible interaction not offered '+JSON.stringify(spots));
    btn.click();__T.frames(4);__draw();
    const observed=!!Journey.save().research?.['isle-049'];
    for(const [x,z] of F.FOREST_TRAIL.slice().reverse())move(x,z);
    return {counts,free,spawnGround,region,reached,peak,worst,nativeFrames,stateBefore,observed,beeKills:Journey.save().foes['isle-049']||0,returned:[pos.x,pos.z],gate:F.world.open};
   },touch);
   console.log(touch?'touch':'desktop',JSON.stringify(result));
   assert.deepEqual(result.counts,{'isle-025':4,'isle-026':1,'isle-049':1,'isle-028':2,'isle-027':1});
   assert.equal(result.free,0);assert.ok(result.spawnGround<.03);assert.equal(result.region,'forest');assert.ok(result.peak>4);assert.ok(result.worst<.1);assert.equal(result.stateBefore,'idle');assert.equal(result.observed,true);assert.equal(result.beeKills,0);assert.equal(result.gate,false);assert.ok(Math.hypot(result.returned[0]-8,result.returned[1]-226)<.5);assert.deepEqual(p.logs,[]);
   await p.reload();await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady,null,{polling:50});
   assert.equal(await p.evaluate(()=>!!JSON.parse(localStorage.getItem(JourneyRules.KEY)||'{}').research?.['isle-049']),true);
   // Same-origin ordinary build must never see the candidate storage namespace.
   await p.goto(root+'/');await p.waitForFunction(()=>typeof physReady!=='undefined'&&physReady,null,{polling:50});
   assert.equal(await p.evaluate(()=>!!JSON.parse(localStorage.getItem(JourneyRules.KEY)||'{}').research?.['isle-049']),false);
  }finally{await p.context().close()}
 }
 const p=await B.open(browser,root+'/',{fieldOnly:true});try{
  assert.equal(await p.evaluate(()=>FieldRules.forestEnabled),true);
  assert.equal(await p.evaluate(()=>Journey.forestOpen()),false);
  assert.equal(await p.evaluate(()=>(globalThis as any).Bestiary.list.length),13);
 }finally{await p.context().close()}
}finally{await browser.close();server.close()}
