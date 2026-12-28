const B=require('./invasion.bot.js'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
// A and B use identical ground travel, heading and cruise duration. QA coordinates never ship.
const t=process.env.FLIGHT_VARIANT||'B',isB=t==='B',U=process.env.FLIGHT_URL,shots=process.env.FLIGHT_SHOTS;
assert(['A','B'].includes(t));
if(!isB)assert(U,'FLIGHT_URL must point to the #74 preview');
const hash=isB?crypto.createHash('sha256').update(fs.readFileSync(__dirname+'/../index.html')).digest('hex'):'0fc35a05a7e744f0cd470aab965873733c14b4dfb6238fcb96c04edc0168894d';
async function run(){
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 if(U&&process.env.QA_PROXY==='1'){
   const ctx=b.newContext.bind(b);b.newContext=o=>ctx({...o,ignoreHTTPSErrors:true,proxy:{server:process.env.HTTPS_PROXY}});
 }
 try{for(let [width,height,touch] of [[390,844,true],[844,390,true],[1280,800,false],[320,568,true],[360,640,true]]){
  if(process.env.ONE&&!process.env.ONE.split(',').includes(''+width))continue;
  const p=await B.open(b,U||srv.url,{fieldOnly:true,touch,vp:{width,height}}),logs=[];
  p.on('pageerror',e=>{logs.push(e.message);console.log(e.stack?.slice(0,280))});
  const frames=n=>p.evaluate(n=>__T.frames(n),n);
  const shot=async id=>{if(shots){await p.evaluate(()=>__draw());await p.screenshot({path:shots+'/'+width+'-'+id+'.png'});}};
  const snap=()=>p.evaluate(()=>[player.pos.x,player.pos.y-1.7,player.pos.z,mana,Flight.mode,Flight.data.anchor,Flight.data.control,Flight.data.visited,player.onGround,FieldView.field.inVillage,document.getElementById('sky-hint')?.textContent].map(v=>typeof v==='number'?+v.toFixed(3):v));
  async function coord(s){
   const r=await p.locator(s).boundingBox();assert(r&&r.height>0&&r.y>=0&&r.y+r.height<=height+1,s+JSON.stringify(r));
   const x=r.x+r.width/2,y=r.y+r.height/2;
   assert(await p.evaluate(([s,x,y])=>!!document.elementFromPoint(x,y)?.closest(s==='#joystick'?'#joy-zone,#joystick':s),[s,x,y]),'covered '+s);
   return {x,y};
  }
  const tap=async s=>{let {x,y}=await coord(s);if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)};
  if(U)assert.equal(await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await(await fetch(location.href)).arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('')),hash);
  const cdp=await p.context().newCDPSession(p);
  const event=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const press=async(s,key,dy=0,id=1)=>{
    if(!touch){await p.keyboard.down(key);return;}
    const v={...await coord(s),id};await event('touchStart',v);if(dy)await event('touchMove',{...v,y:v.y+dy});return v;
  };
  const up=async(key,cancel=false)=>{if(touch)await event(cancel?'touchCancel':'touchEnd');else await p.keyboard.up(key)};
  const hold=async(s,key,dy,n)=>{await press(s,key,dy);await frames(n);await up(key);};
  await tap('#field-btn');await p.waitForTimeout(260);await frames(8);
  if(!touch){await B.wait(p,()=>playing);await p.unhook();}
  await frames(200);
  const verbose=process.env.FLIGHT_DEBUG,log=async k=>{if(verbose)console.log(k,...await snap())};
  await log('start');
  if(isB && process.env.FLIGHT_CHECK){
    assert(['sweep','multi'].includes(process.env.FLIGHT_CHECK));
    assert.equal(width,390,'Use ONE=390 for FLIGHT_CHECK');
  if(process.env.FLIGHT_CHECK==='sweep'){
    const result=await p.evaluate(()=>{
      const R=FlightRules,v=FieldView,g=Growth.state(),initial=g.circle;
      const press=on=>document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:'Space',bubbles:true}));
      const $=id=>document.getElementById('sky-'+id);
      const put=()=>{
        player.pos.set(1.2,1.7,62);player.onGround=true;player.vel.set(0,0,0);player.yaw=Math.PI;
        v.field.inVillage=false;mana=100;
      };
      let n=0;
      for(let id=0;id<10;id++)for(let t=0;t<3;t++){
        v.goHome();__T.frames(3);openShop('field',true);
        document.querySelector('#ws-flight').click();
        const pair=R.spells[id].pair;$('one').value=pair[0];$('two').value=pair[1]||'';
        $('tune').value=t;$('equip').click();document.querySelector('#ws-x').click();
        __T.frames(2);
        if(!playing||Flight.data.id!==id||Flight.data.tune!==t)throw Error('setup '+id+'/'+t);
        const trace=[];
        for(let circle=1;circle<=9;circle++){
          if(circle!==1)v.goHome();g.circle=circle;
          put();press(true);
          __T.frames(18);
          for(let j=0;j<54;j++)Flight.move(.05,0,0,false);
          press(false);
          if(Flight.mode!=='power')throw Error('takeoff '+JSON.stringify([n,Flight.mode,mana,player.pos]));
          trace.push([player.pos.x,player.pos.y,player.pos.z,mana].map(x=>x.toFixed(4)).join('/'));
          n++;
        }
        if(new Set(trace).size!==1)throw Error('circle '+id+'/'+t+' '+JSON.stringify(trace));
      }
      g.circle=initial;
      return {matrix:n,mode:Flight.mode};
    });
    console.log('sweep',JSON.stringify(result));assert.equal(result.matrix,270);
  }
  if(process.env.FLIGHT_CHECK==='multi'){
    const point={...await coord('#btn-jump'),id:5},thumb={...await coord('#joystick'),id:3};
    await p.evaluate(()=>{
      window.ev=[];
      for(const name of ['pointerup','pointerdown','pointercancel','lostpointercapture']){
        document.addEventListener(name,e=>window.ev.push([name,e.pointerId,e.target.id]),true);
      }
    });
    const repeat=[];
    for(let n=0;n<5;n++){
      await p.evaluate(()=>{
        FieldView.goHome();__T.frames(5);
        player.pos.set(1.2,1.7,62);player.vel.set(0,0,0);player.onGround=true;player.yaw=Math.PI;
        FieldView.field.inVillage=false;mana=100;__T.frames(3);window.ev=[];
      });
      await event('touchStart',point);
      await event('touchStart',point,thumb);
      await event('touchMove',{...point,x:point.x+30},{...thumb,y:thumb.y-55});
      await frames(57);
      const a=await snap();assert(a[1]>1.5&&a[2]>64&&a[4]==='power',a.join());
      await event('touchCancel');
      const immediate=await p.evaluate(()=>window.ev.filter(e=>e[0]==='pointercancel').length);
      await B.wait(p,()=>window.ev.filter(e=>e[0]==='pointercancel').length>=2);
      const stopped=await snap();
      await frames(15);const after=await snap();
      assert(after[1]===stopped[1]&&after[4]==='power',JSON.stringify([stopped,after]));
      assert.equal(await p.evaluate(()=>joyVec.mag),0);
      await tap('#btn-jump');await frames(1);assert.equal((await snap())[4],'glide');
      repeat.push({id:n,immediate,atCancel:stopped[1],after:after[1],moved:a[2]-62});
    }
    console.log('joystick + jump cancel',JSON.stringify(repeat));
  }

    assert.deepEqual(logs,[]);
    assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]);
    await p.context().close();
    continue;
  }
  const first=await snap();
  assert(first[3]===100 && first[6]===40 && first[9]);
  assert.equal(await p.evaluate(()=>Growth.state().circle),1);
  if(!isB){
    if(touch)await tap('#sky-open');else await p.keyboard.press('o');
    await tap('#sky-equip');
    if(!touch){await B.wait(p,()=>playing);await p.unhook();}
    await frames(4);
  }else{
    assert.equal(await p.locator('#sky-fly,#sky-open').count(),0);
    assert.equal(await p.evaluate(()=>Flight.data.id),0);
  }
  await hold('#joystick','w',-59,167);await frames(28);
  const start=await snap();await log('walk');assert(!start[9] && Math.abs(start[2]-62)<1,start.join());
  if(isB)await hold('#btn-jump','Space',0,280);
  else{
    if(touch)await tap('#sky-fly');else await p.keyboard.press('l');
    await frames(6);await hold('#sky-fly','Space',-42,282);
  }
  await frames(3);
  const high=await snap();await log('high');
  assert(high[4]==='power' && Math.abs(high[1]-12.8)<.08,high.join());
  await shot('rise');
  await hold('#joystick','w',-59,239);
  const approach=await snap();await log('approach');await shot('approach');
  if(isB){
    if(touch)await tap('#btn-jump');else await p.keyboard.press('Space');
    assert.equal((await snap())[4],'glide');
  }else await press('#sky-fly','c',32);
  const [seconds,atRest]=await p.evaluate(()=>{
    let i=0;while(!player.onGround&&i++<70)__frame();
    return [+((i/60).toFixed(3)),+mana.toFixed(3)];
  });
  if(!isB)await up('c');
  await frames(34);
  const landed=await snap();await log('landed');await shot('garden');
  assert(landed[5]===0&&landed[7]===1&&landed[1]===12,landed.join());
  // Normal return by walking off the island with the original camera heading.
  await hold('#joystick','s',55,283);const off=await snap();await frames(172);
  const home=await snap();await log('home');
  assert(off[4]==='glide' && !home[4] && home[5]===-1&&Math.abs(home[1])<.1&&Math.abs(home[2]-62)<6,home.join());
  assert.equal(await p.evaluate(()=>!!(Flight.data.mask&16)),true);
  console.log(JSON.stringify({build:t,width,height,touch,hash,startZ:start[2],heightM:high[1],inAirMP:high[3],approachMP:approach[3],atRest,descentSec:seconds,landedY:landed[1],returnZ:home[2],control:home[6],visited:home[7]}));
  if(isB){
    // New profiles for each screen. Check pressing the same button never doubles as a second action.
    for(let n=0;n<20;n++){
      if(touch)await tap('#btn-jump');else await p.keyboard.press('Space');
      await frames(7);const short=await snap();assert(short[1]>.25&&!short[4],short.join());await frames(38);
    }
    if(touch){
      await p.evaluate(()=>{
        window.__cancelled=0;
        document.addEventListener('pointercancel',()=>window.__cancelled++,true);
      });
      const pt=await press('#btn-jump','Space');await frames(40);await up('Space',true);await B.wait(p,()=>window.__cancelled===1);
      const stopped=await snap();await frames(12);const later=await snap();
      assert(stopped[4]==='power'&&stopped[1]===later[1],JSON.stringify([stopped,later]));
      await event('touchStart',pt);await frames(3);await event('touchCancel');await B.wait(p,()=>window.__cancelled===2);
      assert.equal((await snap())[4],'power');
      await tap('#btn-jump');await frames(106);assert.equal((await snap())[4],'');
    }
    console.log('short',width,'20/20',touch?'touch cancel OK':'keyboard OK');
    if(width===1280){
      await p.evaluate(()=>{
        FieldView.goHome();__T.frames(10);
        const g=MageTowerRules.GATE;player.pos.set(g.x,FieldRules.BODY.eye,g.z+4);
        player.vel.set(0,0,0);__T.frames(5);
      });
      await p.keyboard.press('e');await frames(40);
      assert(await p.evaluate(()=>FieldView.inTower()&&document.getElementById('sky-hud').hidden));
      await hold(null,'Space',0,56);assert.equal((await snap())[4],'');
      await p.evaluate(()=>FieldView.goHome());await frames(150);
      await p.keyboard.press('n');await frames(4);
      assert(await p.evaluate(()=>Journey.busy&&!document.getElementById('sky-dialog').open));
      console.log('tower, bestiary OK');
    }
    if(width===390){
      const result=await p.evaluate(()=>{
        const g=Growth.state(),old=g.circle;g.circle=4;FieldView.goHome();__T.frames(12);
        const toggle=()=>document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH',bubbles:true}));
        const set=(x=1.2,z=62)=>{
          player.pos.set(x,1.7,z);player.vel.set(0,0,0);player.onGround=true;player.yaw=Math.PI;
          FieldView.field.inVillage=false;__T.frames(2);
        };
        const k=type=>document.dispatchEvent(new KeyboardEvent(type,{code:'Space',bubbles:true}));
        toggle();const mount=FieldView.mounted();set();mana=100;k('keydown');__T.frames(20);
        const height=player.pos.y-1.7,fly=Flight.mode;__T.frames(50);k('keyup');
        const back=player.onGround,after=mana,riding=FieldView.mounted();
        toggle();g.circle=old;
        return {mount,riding,height,fly,back,after,dismounted:!FieldView.mounted()};
      });
      console.log('broom',JSON.stringify(result));
      assert(result.mount && result.riding && result.height>1 && !result.fly && result.back && result.after===100 && result.dismounted);
    }
    if(width!==1280){
      await p.evaluate(()=>{FieldView.goHome();__T.frames(8);openShop('field',true);__T.frames(3)});
      const data=()=>p.evaluate(()=>JSON.stringify([loadout,shopSave(),mana]));
      const before=await data();
      await p.locator('[data-do=prop][data-val=plant]').evaluate(el=>el.click());
      await frames(2);
      const chip=p.locator('#ws-self');
      assert((await chip.textContent()).includes('연잎 배'));
      await chip.evaluate(e=>e.scrollIntoView({block:'center'}));await shot('workshop');
      await tap('#ws-self');assert.deepEqual(await p.evaluate(()=>[Flight.data.id,Flight.data.tune]),[9,1]);
      assert.equal(await data(),before);
      await tap('#ws-flight');await shot('settings');
      assert.equal(await p.locator('#sky-name').innerText(),'연잎 배 · 절약');
      const checked=await p.evaluate(()=>{
        const $=k=>document.getElementById('sky-'+k);
        const set=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));};
        const res=new Set();
        for(let i=0;i<4;i++)for(let j of ['',0,1,2,3]){
          set('one',i);set('two',j);
          for(let n=0;n<3;n++){set('tune',n);res.add($('name').textContent);}
        }
        set('one',3);set('two',2);
        const recommended=$('tune').value;
        set('one',1);set('two','');
        const proto=Storage.prototype,prev=proto.setItem;
        try{proto.setItem=()=>{throw Error('quota')};$('equip').click();}finally{proto.setItem=prev;}
        const failed=$('note').textContent.includes('실패')&&Flight.data.id===9&&$('dialog').open;
        set('one',2);set('two',3);return [res.size,recommended,failed];
      });
      assert.deepEqual(checked,[30,'1',true]);
      await tap('#sky-equip');assert(await p.locator('#ws-win').isVisible());
      assert.equal(await data(),before);console.log('workshop',width,checked.join('/'),'loadout, mana unchanged');
    }
    if(width===360||width===844){
      const details=await p.evaluate(async w=>{
        const v=FieldView,R=FlightRules,steps=(n=1)=>__T.frames(n);
        const ck=(ok,s)=>{if(!ok)throw Error(s+' '+JSON.stringify([Flight.data,Flight.mode,player.pos,mana,playing]))};
        const key=(on,code='Space')=>document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));
        const tap=()=>{key(true);key(false);};
        const put=(x=1.2)=>{
          player.pos.set(x,1.7,62);player.onGround=true;player.vel.set(0,0,0);player.yaw=Math.PI;
          v.field.inVillage=false;mana=100;steps(4);
        };
        const rise=h=>{
          key(true);let i=0;
          while(player.pos.y<1.7+h&&i++<1000)steps();
          key(false);ck(i<1000,'rise '+h);
        };
        const arrive=(idx,cut=3)=>{
          const q=R.islands[idx];
          player.yaw=Math.atan2(player.pos.x-q.x,player.pos.z-q.z);keys.KeyW=true;
          let i=0;while(R.distance(player.pos,q)>cut&&i++<1500)steps();
          keys.KeyW=false;ck(i<1500,'move');if(Flight.mode==='power')tap();
          let t=0;while(!player.onGround&&t++<160)steps();
          const mp=mana;steps(32);ck(Flight.data.anchor===idx,'land '+idx);return +mp.toFixed(3);
        };
        document.getElementById('ws-x').click();steps(5);
        ck(playing,'resume');
        const record='surima:flight:v2';
        Flight.exit();localStorage.removeItem(record);
        // Isolated fixture uses the same enter path as a browser reload.
        const init=(id,tune,mask=0)=>{
          v.goHome();steps(2);
          const seed={...R.load(),id,tune,mp:100,mask};
          localStorage.setItem(record,JSON.stringify(seed));
          enterField();playing=locked=true;steps(4);put();
        };
        if(w===360){
          init(9,1);ck(Growth.state().circle===1&&Flight.data.control===40,'starter');
          rise(30.2);const direct=arrive(1);ck(direct>0&&direct<12,'lotus');
          return {direct};
        }
        // Mask 18 = marked landing and glide, earned by the garden round trip.
        init(0,0,18);put(R.columns[0].x);key(true);steps(500);
        ck(Flight.mode==='glide'&&Math.abs(player.pos.y-25.7)<.01&&mana===100,'wind');
        key(false);rise(31);const mine=arrive(1,4);steps(870);ck(mana>=99.9,"rest "+mine);
        rise(55);const tower=arrive(2,4);
        return {mine,tower};
      },width);
      console.log('routes',width,JSON.stringify(details));
    }
  }
  if(isB&&width===390){
    // Browser fixtures are confined to this disposable context.
    const r=await p.evaluate(()=>{
      const v=FieldView,R=FlightRules,step=n=>__T.frames(n);
      const ck=(ok,s)=>{if(!ok)throw Error(s+' '+JSON.stringify([Flight.mode,Flight.data,mana,player.pos]))};
      const key=on=>document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:'Space',bubbles:true}));
      const press=n=>{key(true);step(n);key(false);};
      const tag='surima:flight:v2';
      document.querySelector('#ws-x').click();step(6);
      v.goHome();step(5);press(60);ck(!Flight.mode&&player.onGround,'village');
      const move=(x,z,y=0)=>{player.pos.set(x,1.7+y,z);player.vel.set(0,0,0);player.onGround=true;player.yaw=Math.PI;v.field.inVillage=false;step(2);};
      const reset=()=>{
        v.goHome();step(5);move(1.2,62);mana=100;
      };
      reset();press(58);
      ck(Flight.mode==='power','prime');
      const mp=mana,y=player.pos.y;
      key(true);step(16);key(false);
      ck(Flight.mode==='power'&&mp-mana<3&&player.pos.y>y,'double charge');
      key(true);window.dispatchEvent(new Event('blur'));const h=player.pos.y;step(12);
      ck(Flight.mode==='power'&&Math.abs(h-player.pos.y)<.001,'blur');
      key(false);press(2);ck(Flight.mode==='glide','coast');
      const left=mana;press(2);ck(Flight.mode==='glide'&&mana===left,'repeat');
      press(14);ck(Flight.mode==='power'&&left-mana>=8&&left-mana<9,'reignite');
      mana=.01;step(2);ck(!mana&&Flight.mode==='glide','empty');
      key(true);step(220);ck(player.onGround&&!Flight.mode,'held landing');key(false);
      reset();move(-6,62);mana=0;key(true);step(80);key(false);
      ck(Flight.mode==='glide'&&player.pos.y>4,'free thermal');
      press(3);step(170);ck(player.onGround&&!Flight.mode,'wind opt-out');
      reset();move(1.2,104);press(180);key(true);step(25);key(false);
      ck(player.pos.y-1.7<=6.21,'through garden');
      reset();move(1.2,51.8);keys.KeyW=true;press(28);keys.KeyW=false;
      ck(!Flight.mode,'zone boundary');
      reset();press(80);
      const before=mana;window.dispatchEvent(new Event('pagehide'));
      ck(JSON.parse(localStorage.getItem(tag)).air,'air save');
      return {before,flight:Flight.data.id};
    });
    await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);
    const back=await p.evaluate(()=>{enterField();__frame();__frame();return [Flight.mode,Flight.data.id,player.pos.z,mana]});
    assert.deepEqual(back.slice(0,3),['',r.flight,62]);assert(Math.abs(r.before-back[3])<.01);
    console.log('village, re-ignite, blur, exhausted, thermal, roof, boundary, reload',JSON.stringify(back));
    await p.evaluate(()=>{
      Flight.exit();localStorage.removeItem('surima:flight:v2');
      localStorage.setItem('surima:flight-f123:v1',JSON.stringify({v:1,id:9,tune:2,air:true,visited:1,mask:18,anchor:0,mp:31}));
    });
    await p.reload();await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);
    const migrated=await p.evaluate(()=>{
      enterField();__frame();__frame();
      const v=Flight.data;return [v.v,v.id,v.tune,v.anchor,v.control,player.pos.z,mana,JSON.parse(localStorage.getItem('surima:flight-f123:v1')).v];
    });
    assert.deepEqual(migrated,[2,9,2,0,60,104,31,1]);console.log('migration',JSON.stringify(migrated));
  }
  assert.deepEqual(logs,[]);assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]);
  await p.context().close();
 }}finally{await b.close();srv.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,950));process.exitCode=1});
