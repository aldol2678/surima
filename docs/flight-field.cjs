// Chromium smoke and deterministic field trajectories. Runs in fresh browser profiles.
const B=require('./invasion.bot.js'), assert=require('node:assert/strict');
const fs=require('node:fs'), crypto=require('node:crypto');
const url=process.env.FLIGHT_URL, shots=process.env.FLIGHT_SHOTS;
const hash=crypto.createHash('sha256').update(fs.readFileSync(__dirname+'/../index.html')).digest('hex');
(async()=>{
  const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
  if(process.env.QA_PROXY==='1'){
    const ctx=b.newContext.bind(b);
    b.newContext=o=>ctx({...o,ignoreHTTPSErrors:true,proxy:{server:process.env.HTTPS_PROXY}});
  }
  try {
    for(const [width,height,touch] of [[390,844,true],[844,390,true],[1280,800,false],[320,568,true],[360,640,true]]){
      if(process.env.ONE&&width!==+process.env.ONE)continue;
      const p=await B.open(b,url||srv.url,{fieldOnly:true,touch,vp:{width,height}});
      p.on('pageerror',e=>console.log('error',e.stack.slice(0,240)));
      const frames=n=>p.evaluate(n=>__T.frames(n),n);
      const shot=async id=>{if(shots){await p.evaluate(()=>__draw());await p.screenshot({path:shots+'/'+width+'-'+id+'.png'});}};
      const snap=()=>p.evaluate(()=>({y:+(player.pos.y-1.7).toFixed(3),x:+player.pos.x.toFixed(2),z:+player.pos.z.toFixed(2),mana:+mana.toFixed(3),mode:Flight.mode,progress:Flight.data,play:playing}));
      async function tap(s){
        const pt=await p.locator(s).boundingBox();
        assert(pt&&pt.height>0&&pt.y>=0&&pt.y+pt.height<=height+1,s+JSON.stringify(pt));
        const x=pt.x+pt.width/2,y=pt.y+pt.height/2;
        assert(await p.evaluate(([s,x,y])=>!!document.elementFromPoint(x,y)?.closest(s),[s,x,y]),'covered '+s);
        if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      }
      if(url)assert.equal(await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await(await fetch(location.href)).arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('')),hash);
      await tap('#field-btn');await p.waitForTimeout(240);await frames(8);
      if(!touch){await B.wait(p,()=>playing);await p.unhook();}
      await frames(200);
      assert((await snap()).play);
      if(touch)await tap('#sky-open');else await p.keyboard.press('o');
      await shot('editor');
      assert(await p.evaluate(()=>document.querySelector('#sky-dialog').open));
      assert.equal(await p.locator('#sky-name').innerText(),'바람 날개');
      const selected=await p.evaluate(()=>{
        const $=n=>document.getElementById('sky-'+n), seen=new Set();
        for(const a of [0,1,2,3])for(const b of ['',0,1,2,3])for(const t of [0,1,2]){
          $('one').value=a;$('two').value=b;$('tune').value=t;
          $('tune').dispatchEvent(new Event('change',{bubbles:true}));
          seen.add($('name').textContent+'-'+t);
        }
        $('one').value='0';$('two').value='';$('tune').value='0';
        $('tune').dispatchEvent(new Event('change',{bubbles:true}));
        return seen.size;
      });
      assert.equal(selected,30);
      await tap('#sky-go');if(!touch){await B.wait(p,()=>playing);await p.unhook();}
      await frames(4);
      if(touch)await tap('#sky-fly');else await p.keyboard.press('l');
      await frames(6);assert.equal((await snap()).mode,'power');
      if(touch){
        const rect=await p.locator('#sky-fly').boundingBox();
        const cdp=await p.context().newCDPSession(p);
        const finger=async(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:rect.x+23,y:rect.y+21+dy,id:1}]});
        await finger('touchStart',0);await finger('touchMove',-42);await frames(282);await finger('touchCancel');
        await frames(3);
      }else{await p.keyboard.down('Space');await frames(282);await p.keyboard.up('Space');}
      const high=await snap();assert(Math.abs(high.y-12.8)<.06,JSON.stringify(high));
      if(touch){
        const box=await p.locator('#joystick').boundingBox();
        const cdp=await p.context().newCDPSession(p);
        const steer=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y==null?[]:[{x:box.x+box.width/2,y:box.y+box.height/2+y,id:4}]});
        await steer('touchStart',0);await steer('touchMove',-60);await frames(239);await steer('touchEnd');
      }else{await p.keyboard.down('w');await frames(239);await p.keyboard.up('w');}
      await shot('approach');
      await p.keyboard.down('c');await frames(45);await p.keyboard.up('c');
      const landed=await snap();assert(landed.mana>36 && landed.mana<39,JSON.stringify(landed));
      assert.equal(landed.progress.visited,1,JSON.stringify(landed));assert.equal(landed.y,12);
      await shot('garden');
      await p.keyboard.press('y');await p.keyboard.down('w');await frames(278);await p.keyboard.up('w');await frames(150);
      const home=await snap();assert.equal(home.mode,'',JSON.stringify(home));assert(home.progress.mask&16);
      assert.equal(home.progress.anchor,-1);
      const errors=p.logs.filter(l=>l.startsWith('pageerror'));assert.deepEqual(errors,[]);
      console.log(JSON.stringify({width,height,touch,selected,climb:high.y,landed:landed.y,mp:landed.mana,return:home.z,control:home.progress.control,hash}));
      if(width===1280){
        await p.evaluate(()=>{
          FieldView.goHome();__T.frames(10);
          const g=MageTowerRules.GATE;
          player.pos.set(g.x,FieldRules.BODY.eye,g.z+4);player.vel.set(0,0,0);__T.frames(5);
        });
        await p.keyboard.press('e');await frames(40);
        assert(await p.evaluate(()=>FieldView.inTower()&&document.getElementById('sky-hud').hidden));
        await p.keyboard.press('o');await p.keyboard.press('l');await frames(8);
        assert(await p.evaluate(()=>FieldView.inTower()&&!document.getElementById('sky-dialog').open&&!Flight.mode));
        await p.evaluate(()=>FieldView.goHome());await frames(150);
        assert(await p.evaluate(()=>!FieldView.inTower()&&!document.getElementById('sky-hud').hidden));
        await p.keyboard.press('n');await frames(4);
        assert(await p.evaluate(()=>Journey.busy&&!document.getElementById('sky-dialog').open));
        console.log('tower input isolation, return and bestiary shortcut OK');
      }
      if(width===390)await extra(p);
      if(width===360)await lotus(p);
      if(width===844)await workshop(p);
      assert.deepEqual(p.logs.filter(l=>l.startsWith('pageerror')),[]);
      await p.context().close();
    }
  } finally{await b.close();srv.close();}
})().catch(e=>{console.error(e.stack.slice(0,1200));process.exitCode=1});

async function extra(p){
 const details=await p.evaluate(()=>{
   const v=FieldView, $=n=>document.getElementById('sky-'+n);
   const check=(x,m)=>{if(!x)throw Error(m+JSON.stringify([Flight.data,player.pos,mana,Flight.mode]))};
   const step=(n=1)=>__T.frames(n);
   const set=(id,t,route,wind=false)=>{
     v.goHome();step(3);Flight.open();
     const s=FlightRules.spells[id];$('one').value=s.pair[0];$('two').value=s.pair[1]||'';
     $('tune').value=t;$('wind').checked=wind;$('route').value=route;$('go').click();step(2);
   };
   const fly=(n,code)=>{keys[code]=true;step(n);keys[code]=false;};
   // Hold loadout and mana constant, including after a circle change.
   let circles=0;
   const g=Growth.state(), original=g.circle;
   const trace=[];
   for(let circle=1;circle<=9;circle++){
     g.circle=circle;
     for(let id=0;id<10;id++)for(let t=0;t<3;t++){
       set(id,t,0);mana=100;Flight.toggle();
       for(let n=0;n<30;n++)Flight.move(1/60,0,0,true,false);
       check(Flight.mode==='power','takeoff');
       const key=[player.pos.y,mana].join('/');
       if(circle===1)trace.push(key);else check(trace[id*3+t]===key,'circle dependency');
       circles++;
     }
   }
   g.circle=original;
   // Check a real write failure without altering saved state.
   v.goHome();step(10);Flight.open();$('one').value=1;
   const before=Flight.data.id,proto=Storage.prototype,orig=proto.setItem;
   try{proto.setItem=()=>{throw Error('quota')};$('equip').click();}finally{proto.setItem=orig;}
   check($('dialog').open && before===Flight.data.id && $('note').textContent.includes('실패'),'write');
   $('close').click();
   set(0,0,1,true);Flight.toggle();step(490);
   check(Flight.mode==='glide' && mana===100 && Math.abs(player.pos.y-25.7)<.05,'wind');
   Flight.toggle();
   const climbTo=h=>{keys.Space=true;let i=0;while(player.pos.y<1.7+h&&i++<1000)step();keys.Space=false;check(i<1000,'climb');};
   const travel=(q,cut=4)=>{
     let n=0;player.yaw=Math.atan2(player.pos.x-q.x,player.pos.z-q.z);keys.KeyW=true;
     while(FlightRules.distance(player.pos,q)>cut && n++<1250)step();
     keys.KeyW=false;check(n<1250,'travel');
   };
   climbTo(31);travel(FlightRules.islands[1]);fly(45,'KeyC');step(35);
   check(Flight.data.anchor===1 && Flight.data.mask&8,'mine');
   const mineMP=mana;step(700);
   Flight.toggle();climbTo(55);travel(FlightRules.islands[2]);fly(50,'KeyC');
   check(Flight.data.anchor===2,'observatory');
   const obsMP=mana;
   set(0,0,0);mana=8;Flight.toggle();check(!Flight.mode && mana===8,'low');
   mana=100;Flight.toggle();climbTo(9);step(140);check(Flight.data.mask&1,'hover');
   const mp=mana;pickCraft(0);craftRest=0;release(1);step(124);
   check(mana<mp-8 && Flight.data.mask&32,'cast');
   fly(33,'KeyW');fly(85,'KeyD');check(Flight.data.mask&4,'turn');
   mana=.01;step(3);check(!mana&&Flight.mode==='glide','empty');step(350);
   check(!Flight.mode&&player.onGround,'glide landing');
   set(0,0,0);Flight.toggle();climbTo(7);fly(130,'KeyC');step(35);
   check(Flight.data.mask===63&&Flight.data.control===100,'mastery');
   set(9,1,0);Flight.toggle();climbTo(6);window.dispatchEvent(new Event('pagehide'));
   return {circles,mineMP,obsMP,mp:mana,mask:Flight.data.mask};
 });
 console.log('routes',details);
 await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);
 const restored=await p.evaluate(()=>{enterField();__frame();__frame();__frame();return [Flight.data.id,Flight.data.tune,Flight.data.mask,Flight.mode,player.pos.z,mana]});
 assert.deepEqual(restored.slice(0,5),[9,1,63,'',62]);assert(Math.abs(restored[5]-details.mp)<.01);
 assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]);console.log('restored',restored);
}

async function lotus(p){
  // This page was opened in its own empty browser context. Discard only its test flight record.
  await p.evaluate(()=>{Flight.exit();localStorage.removeItem('surima:flight-f123:v1')});
  await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);
  const a=await p.evaluate(()=>{
    const $=n=>document.getElementById('sky-'+n);
    enterField();__frame();Flight.open();
    $('one').value=2;$('two').value=3;$('tune').value=1;$('route').value=1;
    $('go').click();__frame();
    const start=[Growth.state().circle,Flight.data.control,mana,Flight.data.id];
    Flight.toggle();keys.Space=true;
    for(let j=0;j<630 && player.pos.y<31.9;j++)__frame();
    keys.Space=false;keys.KeyW=true;
    for(let j=0;j<720 && FlightRules.distance(player.pos,FlightRules.islands[1])>3;j++)__frame();
    keys.KeyW=false;keys.KeyC=true;
    for(let j=0;j<40&&!player.onGround;j++)__frame();
    keys.KeyC=false;
    return {start,anchor:Flight.data.anchor,mp:mana,y:player.pos.y-1.7};
  });
  console.log('lotus',a);assert.deepEqual(a.start,[1,40,100,9]);assert.equal(a.anchor,1);assert(a.mp>0&&a.mp<12);
}
async function workshop(p){
  await p.evaluate(()=>{FieldView.goHome();__T.frames(4);openShop('field',true);__T.frames(4)});
  assert(await p.locator('#ws-flight').isVisible());
  await p.locator('#ws-flight').tap({force:true});assert(await p.locator('#sky-dialog').isVisible());
  assert(await p.locator('#sky-go').isHidden());
  await p.locator('#sky-close').tap({force:true});
  assert(await p.locator('#ws-win').isVisible());console.log('workshop OK');
}
