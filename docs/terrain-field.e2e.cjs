// Run on a disposable Chromium profile. Real movement, collisions, spells and weather;
// the project bot controls only input, scene setup, clock and when to draw.
const B=require('./invasion.bot.js'), assert=require('node:assert/strict');
async function main() {
  const browser=await B.launch(process.env.QA_CHROMIUM), srv=await B.serve({fieldOnly:true});
  try {
    for(const touch of [false,true]){
      const vp=touch?{width:390,height:844}:{width:1280,height:720};
      const p=await B.open(browser,srv.url,{fieldOnly:true,touch,vp});
      p.on('pageerror',e=>console.error(e.stack));
      const out=await p.evaluate(()=>{
        canvas.requestPointerLock=()=>{};
        __seed(11); __T.prepareCircle(9); enterField();
        locked=playing=started=true;
        document.body.classList.add('playing');
        startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
        __T.frames(5);JourneyRules.skip(Journey.save());
        const F=FieldRules,V=FieldView,T=TerrainView,G=T.ground,W=RuneField;
        const at=(x,z)=>{
          __T.walk(0,0); player.pos.set(x,V.low(x,z)+F.BODY.eye,z);player.vel.set(0,0,0);
          __T.frames(10);
        };
        const on=terrain=>{
          V.goHome();__T.frames(5);
          const err=W.apply({...ChainRules.defaults(),terrain});
          if(err)throw Error(err);
          V.air.hold('clear');
          const plan=WorkshopRules.compile({prop:'ice',form:'bolt',path:null,end:null,forge:null,name:''});
          const runes=[7,0,4];
          loadout[0]={...plan,id:73,runes,mana:plan.mana+RuneRules.fee(runes)};
          pickCraft(0);
        };
        const clearFoes=()=>{for(const f of run.foes)V.dropFoe(f.id);run.foes=[]};
        const A={x:2,z:118,dx:0,dz:1}, grass={x:6,z:100,dx:1,dz:0};
        const before=physEngine.digHash();
        const terrainOnly=G.apply(5,A);
        G.step(300);
        const afterExpiry=physEngine.digHash();
        T.clear();
        const lockedZone=V.terrainBase(8,330).blocked;
        F.unlock(true);
        const guards=[[0,0],[-44.5,146],[12,501],[-42,169],[9,480],[999,100]].map(([x,z])=>G.apply(1,{x,z}).reason);
        F.unlock(false);
        const cast=terrain=>{
          on(terrain);at(2,110);clearFoes();
          __T.aim(A.x,.01,A.z); __T.look();
          mana=80;craftRest=0;charging=false;charge=0;
          release(1);
          const spent=80-mana;
          __T.frames(3);
          return {spent,changed:[...G.cells.values()],events:W.log.filter(e=>e.type==='ground')};
        };
        const cross=(terrain,turn=false)=>{
          const data=cast(terrain);
          __T.walk(0,1);
          let frames=0;
          while(player.pos.z<(turn?117:122)&&frames<250){__frame();frames++}
          const start=player.pos.clone();
          __T.walk(1,0);__T.frames(8);
          return {...data,frames,finish:start.z,drift:player.pos.z-start.z,hash:physEngine.digHash()};
        };
        const plain=cross(false),ice=cross(true),turnPlain=cross(false,true),turnIce=cross(true,true);
        const nearExpiry=cast(true), born=nearExpiry.changed[0]?.until-300;
        const warnings=[];
        at(2,118);
        if(Number.isFinite(born)) for(const tick of [239,240,299,300]) {
          for(let count=0;count<350&&G.tick<born+tick;count++)__frame();
          warnings.push([G.tick-born,G.cells.size,T.warning,V.field.io.ice(2,118),player.pos.y]);
        }
        const resurface=physEngine.digHash();
        // C04. With terrain enabled, an enemy spore landing in the creek and
        // a real player ice bolt with no rune must both bypass the new layer.
        on(true);at(2,110);clearFoes();
        V.field.shots.push({kind:'spore',x:2,z:118,y:.1,r:.2,life:2,damage:5,
          who:'포자',vx:0,vy:-1,vz:0});
        __T.frames(2);
        const excluded={foeShotsLeft:V.field.shots.length,foeCells:G.cells.size};
        const plainPlan=WorkshopRules.compile({prop:'ice',form:'bolt',path:null,end:null,forge:null,name:''});
        loadout[0]={...plainPlan,id:73};pickCraft(0);mana=80;craftRest=0;
        __T.aim(A.x,.01,A.z);__T.look();release(1);
        excluded.cost=80-mana;__T.frames(35);
        excluded.bodyCells=G.cells.size;excluded.events=W.log.filter(e=>e.type==='ground').length;
        T.clear(); V.air.hold('clear');at(-2,100);
        const start=G.tick;
        const src=V.terrainBase(6,100), first=G.apply(0,grass);
        const f={id:456,kind:'fox',hp:30,x:6,y:0,z:100,burn:0};
        G.step(start,[f]);const burn=f.burn; f.burn=0;
        G.step(start+1,[f]); const repeat=f.burn;
        const spread=G.apply(2,grass);
        const visible=T.draw(2,grass);
        __draw();
        // Count all submitted corners. An instanced mesh has six indices per stroke.
        const layer=scene.getObjectByName('RuneTerrain');
        const liveMesh=layer?.visible ? layer.geometry.drawRange.count*(layer.isInstancedMesh?layer.count:1) : 0;
        V.air.hold('rain');T.step(start+2);
        const quenched=G.fireCount;
        const muddy=[V.field.io.mud(6,100)];G.apply(3,grass);
        muddy.push(V.field.io.mud(6,100));
        G.step(start+361);muddy.push(V.field.io.mud(6,100));
        G.step(start+362);muddy.push(V.field.io.mud(6,100));
        V.air.hold('clear');T.clear();
        const conduct=[G.apply(1,grass).land,V.runeWet(f)];
        f.x+=2;conduct.push(V.runeWet(f));f.x-=2;
        const health=f.hp;
        conduct.push(G.apply(4,grass,[f]).land,V.field.io.groundSlow(f));
        G.step(35,[f]);conduct.push(V.field.io.groundSlow(f));
        G.step(36,[f]);conduct.push(V.field.io.groundSlow(f),f.hp-health);
        V.air.hold('drought'); const wildfire=V.air.ignite(6,100);
        const blocked=G.apply(0,grass).land;
        const natural=V.air.ablaze(6,100);
        V.air.hold('cold');
        const cold=[G.apply(0,A).land,G.apply(3,A).land,V.field.io.ice(2,118)];
        V.air.hold('clear');
        const clean=()=>[G.cells.size,G.conductCount,G.fireCount,!!scene.getObjectByName('RuneTerrain'),T.warning,!!W.pending];
        const resets=[];
        for(const reason of ['home','down','scene','off']){
          at(2,110);G.apply(5,A);T.draw();
          if(reason==='home'){V.goHome();__T.frames(3);}
          if(reason==='down'){V.field.phase='down';W.step(1/60);V.field.phase='play';}
          if(reason==='scene'){V.field.scene={};W.step(1/60);V.field.scene=null;}
          if(reason==='off'){on(false);}
          resets.push(clean());
        }
        return {lockedZone,guards,before,terrainOnly,afterExpiry,resurface,excluded,plain,ice,turnPlain,turnIce,warnings,
          src,first,spread,visible,burn,repeat,liveMesh,quenched,muddy,conduct,wildfire,blocked,natural,cold,resets};
      });
      console.log(JSON.stringify({touch,vp,...out,logs:p.logs}));
      // The normal ice projectile still uses #79 DigRules.FROST. Compare the
      // temporary layer alone, and compare body casts against each other.
      assert.equal(out.before,out.afterExpiry);
      assert.equal(out.plain.hash,out.ice.hash);assert.equal(out.ice.hash,out.resurface);
      assert.equal(out.terrainOnly.cells.length,3);
      assert.ok(out.lockedZone && out.guards.every(Boolean));
      assert.deepEqual(out.excluded,{foeShotsLeft:0,foeCells:0,cost:10,bodyCells:0,events:0});
      assert.equal(out.plain.spent,18);assert.equal(out.ice.spent,18);
      assert.equal(out.plain.changed.length,0);assert.equal(out.ice.changed.length,3);
      assert.equal(out.ice.events.length,1);assert.equal(out.ice.events[0].land,'결빙');
      assert.ok(out.ice.frames<out.plain.frames&&out.plain.frames<250);
      assert.ok(out.turnIce.drift>out.turnPlain.drift);
      assert.deepEqual(out.warnings.map(a=>a.slice(0,4)),[[239,3,'',1],[240,3,'얼음길 · 1초',1],[299,3,'얼음길 · 1초',1],[300,0,'',0]]);
      assert.equal(out.warnings[2][4],out.warnings[3][4]);
      assert.equal(out.burn,1);assert.equal(out.repeat,0);
      assert.equal(out.first.land,'점화');assert.equal(out.spread.land,'확산');
      assert.deepEqual(out.spread.cells.map(c=>c.x),[8,10]);
      assert.equal(out.liveMesh,288);assert.equal(out.quenched,0);
      assert.ok(out.muddy[0]<1&&out.muddy[1]===1&&out.muddy[2]===1&&out.muddy[3]===out.muddy[0]);
      assert.deepEqual(out.conduct,['젖음',true,false,'전도',.5,.5,1,0]);
      assert.ok(out.wildfire&&out.natural&&!out.blocked);
      assert.deepEqual(out.cold,['','',1]);
      for(const a of out.resets)assert.deepEqual(a,[0,0,0,false,'',false]);
      assert.deepEqual(p.logs.filter(a=>a.startsWith('pageerror')),[]);
      await p.context().close();
    }
    console.log('PASS C02 C04 C07 C11 C14 C18 C19 C21 C22 C24 C29 C35 C37 C40 D05');
  } finally {await browser.close();srv.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
