// FF_URL=https://…/ FF_SHOTS=… node docs/ff-mobile.e2e.mts
// FF_BASELINE=1은 수정 이전 빌드의 같은 장면을 기록할 때만 쓴다.
// 실제 터치 입력과 마법을 사용한다. 같은 장면에서 비교하도록 카메라와 표적 위치·체력·공격 준비 상태를 고정한다.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import B from './invasion.bot.js';

declare const GFX_PRESETS:{low:object};
const shots=process.env.FF_SHOTS, baseline=process.env.FF_BASELINE==='1';
if(shots) mkdirSync(shots,{recursive:true});
const server=process.env.FF_URL?null:await B.serve({fieldOnly:true});
const url=process.env.FF_URL||server.url;
const browser=await B.launch();
const vp={width:360,height:800};

async function test(mode:string,id:number,peak:number) {
  const p=await B.open(browser,url+'?ff='+mode,{fieldOnly:true,touch:true,timeout:120000,vp,scale:1,gfx:{v:1,preset:'low'}});
  const cdp=await p.context().newCDPSession(p);
  await p.evaluate(()=>{__seed(37);gfx.preset='low';setGfx(GFX_PRESETS.low,true);});
  await p.locator('#field-btn').tap({force:true});
  const hud=await p.evaluate(async id=>{
    await document.fonts.ready;
    __T.frames(8);
    if(document.querySelectorAll('#ff-exit').length!==1)throw Error('체험 종료 버튼 중복 또는 누락');
    if(!started||!playing||!rule.field||!IS_TOUCH||!Growth.sandbox()) throw Error('모바일 체험 진입 실패');
    placeAt({x:0,z:123,yaw:Math.PI,pitch:-.22});
    player.pos.y=FieldView.low(0,123)+1.7;
    const horn=run.foes.slice(-5)[0], fox=run.foes.find(f=>f.kind==='fox'&&FieldView.views.has(f.id));
    if(horn?.kind!=='horn'||fox?.kind!=='fox') throw Error('시험용 무리 생성 실패');
    const pose=(wind:boolean)=>{
      const set=(f:any,x:number,z:number,t:number)=>{
        const y=FieldView.low(x,z);
        Object.assign(f,{x,hx:x,z,hz:z,y,floor:y,face:Math.PI,act:wind?'windup':'idle',t,
          previewPost:true,previewWait:0,dead:false,hp:2000,max:2000,hold:false,daze:0,frozen:0,nip:0,
          vx:0,vz:0,kx:0,ky:0,kz:0});
      };
      set(horn,-1.45,133,.7);horn.len=11;
      set(fox,2.5,132,.38);fox.ax=2.1;fox.az=130.7;
    };
    pose(false);__T.frames(3);__draw();
    const warm=Vfx.fx.group.getObjectByName('flame');
    if(warm&&(warm.visible||warm.geometry.instanceCount))throw Error('화염 첫 그리기 뒤 빈 도형 잔류');
    const slots=[...document.querySelectorAll<HTMLElement>('#craftbar .cslot')].slice(0,4);
    const slot=loadout.findIndex(s=>s.ff===id);
    if(!slots[slot])throw Error('시전 칸 없음 '+id);
    const touches:string[]=[];
    for(const name of ['pointerdown','pointercancel','pointerup'])slots[slot].addEventListener(name,(e:PointerEvent)=>{
      if(e.isTrusted&&e.pointerType==='touch') touches.push(name);
    });
    window.mobileCheck={pose,slot,touches};
    return {slot,buttons:slots.map(e=>{
      const r=e.getBoundingClientRect();
      const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
      return {name:e.getAttribute('aria-label'),h:r.height,w:r.width,x,y,tappable:e.contains(document.elementFromPoint(x,y))};
    })};
  },id);
  assert.equal(hud.buttons.length,4);
  assert.ok(hud.buttons.every(b=>b.name&&b.tappable&&b.h>=44&&b.w>=44),JSON.stringify(hud));
  const {x,y}=hud.buttons[hud.slot];
  const touch=(type:string)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[{x,y,id:1}]:[]});
  await touch('touchStart');
  const start=await p.evaluate(()=>{__T.frames(3);return {spell:curPlan().ff,mana,charging};});
  assert.equal(start.spell,id);
  assert.ok(start.charging);
  await touch('touchCancel');
  const cancelled=await p.evaluate(()=>{__frame();return !charging&&!charge&&!Growth.readyIn(curPlan())&&mana;});
  assert.equal(cancelled,start.mana);
  await touch('touchStart');
  const charged=await p.evaluate(()=>{
    for(let i=0;i<160&&charge<1;i++)__frame();
    return {charge,mana,mp:curPlan().mana};
  });
  assert.equal(charged.charge,1);
  await touch('touchEnd');
  const result=await p.evaluate(peak=>{
    const {pose,slot,touches}=window.mobileCheck;
    const spent=mana,rest=Growth.readyIn(curPlan());
    __T.frames(peak-1);
    pose(true);
    __draw();
    const alarm=FieldView.set.alarm, fx=Vfx.fx, count=fx.u.uKeepOn.value.x;
    const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    // 두 경계마다 96점을 투영한다. ±3px 안에 밝은 붉은 선과 어두운 바깥선이 함께 남으면 2,
    // 밝은 선만 남으면 1이다. HUD에 가려지는지는 별도로 합성된 PNG에서 확인한다.
    function edge(x:number,y:number,z:number) {
      const p=new THREE.Vector3(x,y,z).project(camera);
      if(p.z< -1||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1) return -1;
      const u=Math.floor((1+p.x)*w/2),v=Math.floor((1+p.y)*h/2);
      let red=false,ink=false;
      for(let a=Math.max(0,u-3);a<=Math.min(u+3,w-1);a++)for(let b=Math.max(0,v-3);b<=Math.min(v+3,h-1);b++){
        const i=(b*w+a)*4,r=pixels[i],g=pixels[i+1],blue=pixels[i+2];
        if(r>140&&r>g+55&&r>blue+55)red=true;
        if(r<130&&g<70&&blue<70&&r>g+15&&r>blue+10)ink=true;
      }
      return red?(ink?2:1):0;
    }
    const marks=[];
    for(let i=0;i<alarm.g.instanceCount;i++){
      const [x,z,len,width]=alarm.a.iA.subarray(i*4,i*4+4);
      const [rot,kind,,alt]=alarm.a.iB.subarray(i*4,i*4+4);
      const points=[];
      for(let j=0;j<96;j++){
        const a=j*Math.PI/48;
        const dx=kind===1?(j%2?1:-1)*.96*width:Math.cos(a)*width*.96;
        const dz=kind===1 ? .1*len+.72*len*j/96 : Math.sin(a)*len*.96;
        points.push(edge(x+dx*Math.cos(rot)+dz*Math.sin(rot),alt+.035,z-dx*Math.sin(rot)+dz*Math.cos(rot)));
      }
      const slot=fx.u.uKeep.value.findIndex((p:any,i:number)=>i<count&&Math.abs(p.x-x)<.001&&Math.abs(p.y-z)<.001);
      const height=fx.u.uKeepHeight?.value[slot];
      marks.push({kind,slot,height,plane:alt+.035,visible:points.filter(n=>n>=0).length,
        red:points.filter(n=>n>=1).length,outlined:points.filter(n=>n===2).length});
    }
    const flame=fx.group.getObjectByName('flame');
    return {spent,rest,touches,charging,count,marks,order:alarm.m.renderOrder,gl:gl.getError(),lost:gl.isContextLost(),
      arc:ArcField.busy(),flame:flame?.visible?flame.geometry.instanceCount:0,
      cooldown:document.querySelectorAll<HTMLElement>('#craftbar .cslot')[slot].dataset.cooldown};
  },peak);
  if(shots)await p.screenshot({path:join(shots,'mobile-s'+id+'.png')});
  const exit=await p.evaluate(()=>{
    const fx=Vfx.fx,group=FieldView.set.group;
    leaveInvasion();
    return {banner:document.querySelectorAll('#ff-exit').length,active:FieldView.on,busy:fx.busy,alarm:FieldView.set.alarm.m.visible,warnings:fx.u.uKeepOn.value.x,radii:Array.from(fx.u.uKeepR.value),
      heights:Array.from(fx.u.uKeepHeight?.value||[]),
      attached:!!group.parent,arc:ArcField.busy(),frost:FieldLand.U.uFrost?.value.w||0,
      flame:!!fx.group.getObjectByName('flame'),gl:renderer.getContext().getError()};
  });
  console.log(JSON.stringify({mode,id,baseline,hud,paid:charged.mana-result.spent,result,exit,logs:p.logs}));
  assert.deepEqual(p.logs,[]);
  assert.deepEqual(result.touches,['pointerdown','pointercancel','pointerdown','pointerup']);
  assert.equal(result.charging,false);
  assert.ok(Math.abs(charged.mana-result.spent-charged.mp)<1e-6&&result.rest>0&&+result.cooldown>0);
  assert.equal(result.gl,0);
  assert.equal(result.lost,false);
  assert.ok(id<181?result.arc>0:result.flame>0);
  assert.equal(result.count,2);
  assert.deepEqual(result.marks.map(m=>m.kind).sort(),[1,2]);
  assert.ok(!exit.active&&!exit.attached&&!exit.arc&&!exit.frost);
  assert.equal(exit.gl,0);
  if(!baseline) {
    assert.ok(!exit.warnings&&exit.radii.every(r=>!r));
    assert.ok(exit.heights.length===exit.radii.length&&exit.heights.every(h=>h===0));
    assert.deepEqual(result.marks.map(m=>m.slot).sort(),[0,1]);
    assert.ok(result.marks.every(m=>Math.abs(m.height-m.plane)<1e-4));
    assert.ok(result.order>=30);
    assert.ok(result.marks.every(m=>m.visible>=36&&m.red>=m.visible*.5&&m.outlined>=m.visible*.35));
    assert.equal(exit.flame,false);
    assert.equal(exit.busy,false);
    assert.equal(exit.alarm,false);
    assert.equal(exit.banner,0);
  }
  await p.context().close();
}

try {
  await test('detonation',185,30);
  await test('glacier',169,130);
  await test('glacier',173,167);
} finally {
  await browser.close();
  server?.close();
}
