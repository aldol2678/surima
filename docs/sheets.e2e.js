// node docs/sheets.e2e.js [capture directory]
'use strict';
const B=require('./invasion.bot.js'), assert=require('node:assert/strict'), fs=require('node:fs');
const dir=process.argv[2];
async function check(browser,url,touch){
  const vp=touch?{width:390,height:844}:{width:1100,height:660};
  const p=await B.open(browser,url,{vp,touch,gfx:{v:1,preset:'custom',particles:1,resolution:1,shadows:false,fpsCap:60}});
  try{
    p.on('console',m=>{if(m.type()==='error'||m.text().includes('추가 원화')) console.log(m.text().slice(0,500))});
    await p.evaluate(()=>{
      canvas.requestPointerLock=()=>{};__seed(11);enterField();locked=playing=started=true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
      const V=FieldView, F=FieldRules;
      F.unlock(true);V.air.hold('clear');__T.frames(5);
      for(const f of run.foes)V.dropFoe(f.id);run.foes.length=0;
      player.pos.set(-5,F.groundY(-5,160)+1.7,160);player.vel.set(0,0,0);player.yaw=Math.PI;player.pitch=-.17;
      __T.frames(45); __draw();
      window.sfx=()=>SurimaSheets.report();
      window.setSheet=m=>document.querySelector('[data-sheet="'+m+'"]').click();
      window.prepare=(prop,form)=>{
        const R=WorkshopRules;loadout[0]=R.compile(R.recipe(prop,form));pickCraft(0);mana=100;craftRest=0;
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);charging=true;charge=.64;__T.frames(5);
      };
      window.shootSheet=()=>{charging=false;charge=1;release(1);charge=0;};
    });
    const until=()=>p.waitForFunction(()=>sfx().loading===0,null,{polling:30,timeout:8000});
    const pic=async label=>{
      const res=await p.evaluate(save=>{
        __draw();
        const state=sfx();
        if(!save)return {state};
        function pixels(){
          renderer.render(scene,camera);
          const gl=renderer.getContext(),a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a);
          return {data:canvas.toDataURL('image/png').split(',')[1],a};
        }
        const visible=Vfx.fx.group.children.filter(x=>x.name==='SurimaSheet'&&x.visible);
        const next=pixels();visible.forEach(x=>x.visible=false);const old=pixels();visible.forEach(x=>x.visible=true);
        let changed=0,max=0;for(let i=0;i<next.a.length;i+=4){
          let d=0;for(let j=0;j<3;j++) d+=Math.abs(next.a[i+j]-old.a[i+j]);if(d>20)changed++;max=Math.max(max,d);
        }
        return {state,changed,max,next:next.data,old:old.data};
      },!!dir);
      if(dir)for(let k of ['next','old'])fs.writeFileSync(dir+'/'+vp.width+'-'+label+'-'+k+'.png',Buffer.from(res[k],'base64'));
      console.log(vp.width,label,res.state.active,res.changed,res.max);
      return res;
    };
    await p.evaluate(()=>prepare('fire','bolt')); await until();
    const charge=await pic('charge');
    await p.evaluate(()=>{shootSheet();__T.frames(7)});const fly=await pic('fly');
    await p.evaluate(()=>{for(let i=0;i<120&&crafts.length;i++)__frame();__T.frames(6)}); await until();const hit=await pic('hit');
    console.log('summary',await p.evaluate(()=>sfx()));
    assert(charge.state.active.includes('fire-charge'));assert(fly.state.active.includes('fire-bolt'));assert(hit.state.active.includes('fire-hit'));
    if(dir)assert([charge,fly,hit].every(r=>r.changed>4));
    const checks=await p.evaluate(async()=>{
      const fx=Vfx.fx,stats=[];
      for(const k of ['off','lite','auto']){
        setSheet(k);for(let j=0;j<9;j++) fx.impact({prop:'fire',form:'bolt',c:1,at:{x:-5,y:1,z:169},r:2});
        for(let i=0;i<150&&sfx().loading;i++)await new Promise(r=>setTimeout(r,8));
        __T.frames(2);
        stats.push([k,sfx().active.length,sfx().limit]);__T.frames(95);
      }
      Settings.set('eyes.flash',true);__T.frames(4);prepare('fire','bolt');__T.frames(3);const dim=sfx();charging=false;charge=0;Settings.set('eyes.flash',false);__T.frames(3);
      return {stats,dim:dim.active,errs:dim.errors+dim.faults};
    });
    console.log('gates',checks);assert.equal(checks.stats[0][1],0);assert.equal(checks.stats[1][1],2);assert.equal(checks.stats[2][1],checks.stats[2][2]);assert.equal(checks.errs,0);assert.deepEqual(checks.dim,[]);
    for(const move of ['windup','slam']){
      await p.evaluate(move=>{
        const V=FieldView, f={id:-1,kind:'giant',x:-5,y:FieldRules.groundY(-5,171),z:171};
        V.field.events.push({type:move,foe:f,x:f.x,z:f.z,r:6.4});__frame();
      },move);
      await until();await p.evaluate(()=>__T.frames(7));let r=await pic(move);
      assert(r.state.active.includes(move==='windup'?'104-tell':'104-p2'));
      await p.evaluate(()=>__T.frames(80));
    }
    for(const sky of ['downpour','cold']){
      await p.evaluate(sky=>{FieldView.air.hold(sky==='cold'?'cold':'rain');__T.frames(4)},sky);
      await until();const w=await p.evaluate(()=>{__T.frames(3);return [sfx(),Vfx.fx.air,Vfx.fx.dug]});
      console.log('sky',sky,w[0].active,w[1].wet,w[1].cold,w[2]);
      await p.evaluate(()=>{FieldView.air.hold('clear');__T.frames(8)});
    }
    const end=await p.evaluate(()=>{__T.frames(120);const active=sfx();setSheet('off');return [active,sfx(),document.getElementById('error-box').textContent]});
    assert(!end[0].pending && !end[0].active.length && !end[0].faults && !end[0].errors);assert.equal(end[1].cache,0);assert.equal(end[2],'');
    assert.deepEqual(p.logs,[]);console.log('PASS',vp);
  } finally {await p.context().close()}
}
(async()=>{const s=await B.serve(),b=await B.launch();try{for(const t of [false,true]) await check(b,s.url,t)}finally{await b.close();s.close()}})();
