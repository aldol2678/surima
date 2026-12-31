// FF_URL=https://…/ FF_SHOTS=… node docs/frost-flame.e2e.mts
// 본편의 HUD, 시전 입력, 마력·재사용, 피해·상태를 본다. 반복 검사에서는 표적 배치와 조준점을 고정한다.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import B from './invasion.bot.js';
declare const GFX_PRESETS: {medium:object};
const shots=process.env.FF_SHOTS;
if(shots)mkdirSync(shots,{recursive:true});
const server=process.env.FF_URL?null:await B.serve({fieldOnly:true});
const base=process.env.FF_URL||server.url;
const browser=await B.launch();
const images:Record<number,number>={169:130,170:196,173:180,185:30,189:30,191:48,194:13,196:78};
async function shot(p:any,name:string){
  if(!shots)return;
  await p.evaluate(()=>{window.suite.draw();renderer.getContext().finish();});
  await p.screenshot({path:join(shots,name+'.png')});
}
async function test(){
  const p=await B.open(browser,base+'?ff=glacier',{fieldOnly:true,timeout:120000,vp:shots?{width:1280,height:720}:{width:640,height:360},gfx:{v:1,preset:'medium'}});
  p.on('pageerror',e=>console.error(e.stack?.slice(0,220)));
  await p.evaluate(captured=>{
    const imagesCaptured=new Set(captured);
    canvas.requestPointerLock=()=>{};__seed(37);
    gfx.preset='medium';setGfx(GFX_PRESETS.medium,true);
    document.getElementById('field-btn')!.click();__T.frames(3);
    locked=playing=started=true; document.body.classList.add('playing');
    startOverlay.classList.add('hidden');pauseOverlay.classList.add('hidden');
    __T.frames(6);
    if(!Growth.sandbox()||Growth.state().branch!=='glacier')throw Error('격리 모드 진입 실패');
    const group=run.foes.slice(-5),field=FieldView.field;
    const f=group[0],g=group[1],from=player.pos.clone(),z=from.z+9;
    const target=FieldView.aimAt,spot=FieldView.spot;
    let aim=f, ground={x:0,z}, hits:any[]=[],t=0;
    const wound=run.wound;
    run.wound=(o,n,c,...v)=>{if(c==='craft'&&n>0)hits.push([t,o.id,n]);return wound(o,n,c,...v);};
    const mouse=(type,button=0)=>canvas.dispatchEvent(new MouseEvent(type,{button,bubbles:true}));
    const key=(k:number)=>{for(const type of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(type,{code:'Digit'+k,bubbles:true}));};
    const frames=(count:number)=>{for(let i=0;i<count;i++){t++;__frame();}};
    function cast(id:number,o=f,record=false){
      aim=o;
      const slot=loadout.findIndex(plan=>plan.ff===id);
      if(slot<0)throw Error('장착 실패 '+id);
      key(slot+1);
      const plan=curPlan();
      mouse('mousedown');frames(Math.ceil(plan.cast*CR.CHARGE*60)+2);
      const before=mana,held=charge,bolts=crafts.length;
      if(record){t=0;hits=[];}
      mouse('mouseup');
      const after=mana,rest=Growth.readyIn(plan);
      if(Math.abs(before-after-plan.mana)>1e-6||rest!==plan.skill.cooldownSec||bolts!==crafts.length)
        throw Error(JSON.stringify({id,before,after,held,mp:plan.mana,rest,bolts,slot,selected:curPlan()?.ff,why:document.getElementById('den-say')?.textContent}));
      return {id,before,after,rest};
    }
    // 첫 주문은 카메라/지형 조준 원본. 이른 손 떼기와 우클릭 취소가 자원/룬을 바꾸지 않는다.
    const before=mana;
    key(1);mouse('mousedown');frames(3);mouse('mouseup');
    mouse('mousedown');frames(23);mouse('mousedown',2);mouse('mouseup');
    if(mana!==before||Growth.readyIn(curPlan()))throw Error('취소 소모');
    cast(165);frames(50);
    if(!hits.length)throw Error('카메라 조준 실패');
    FieldView.aimAt=()=>({...target(),foe:aim});
    FieldView.spot=(p)=>p.form==='erupt'?new THREE.Vector3(ground.x,0,ground.z):spot(p);
    function setup(id:number) {
      const branch=id<=175?'glacier':id<=180?'rime-seal':id<=191?'wildfire':'detonation';
      const extras=id<=175?[165,166,171,172]:id<=180?[176,165,166,168]:id<=191?[181,185,182,184]:[181,185,192,182];
      const paired:Record<number,number>={169:170,176:177,188:187};
      if(paired[id])extras.unshift(paired[id]);
      const set=[...new Set([id,...extras])].slice(0,4);
      if(!Growth.quick(branch,set.map(n=>'s'+n)))throw Error('자격 실패 '+id);
      Growth.refresh();
      player.pos.copy(from);player.vel.set(0,0,0);player.yaw=Math.PI;player.pitch=-.19;
      field.shots.length=0;field.frozen=field.burn=0;field.hp=field.maxHp();field.phase='play';field.inVillage=false;
      mana=FieldView.maxMana();craftRest=0;
      group.forEach((o,i)=>{
        const x=[0,-2,2,-3.6,3.6][i];
        Object.assign(o,{x,hx:x,z:z+(i>2?2:0),hz:z+(i>2?2:0),previewPost:true,previewWait:0,hp:2000,max:2000,
          act:'idle',daze:0,wet:0,thaw:0,chill:0,nip:0,burn:0,frozen:0,dead:false,hold:false,kx:0,ky:0,kz:0});
      });
      aim=f;ground={x:0,z};hits=[];t=0;frames(2);
    }
    window.suite={
      run(id:number){
        setup(id);
        if([177,178,179].includes(id)){cast(176);frames(10);}
        if(id===177)f.act='windup';
        if(id===179)Object.assign(f,{act:'chase',retreating:true,t:0});
        if([182,184,186,187,189,191].includes(id)){cast(181);frames(24);}
        if([190,192,193,194,195,196].includes(id)){cast(185);frames(45);}
        if([193,194,196].includes(id)){cast(192);frames(id===194?74:9);}
        if(id===194){cast(192,g);frames(9);}
        if(id===167)field.drag=.56;
        if(id===183)field.burn=1;
        const stats=cast(id,f,true);
        if(id===168)field.shots.push({kind:'spore',owner:g,x:0,y:1.1,z:z+.4,vx:0,vy:0,vz:-12,life:3,r:.55,damage:11,who:'홀씨'});
        if(id===178)f.frozen=2;
        if(id===180){
          // 실제 뿔멧의 다음 준비를 기다린다.
          f.previewPost=false; f.previewWait=0;field.struck(f,null);f.act='chase';f.t=3;
        }
        return stats;
      },
      advance:frames, draw(){t++;__draw();},
      finish(id:number,end:number){
        frames(Math.max(0,end-t));
        const dx=player.pos.x-from.x,dz=player.pos.z-from.z;
        const results:Record<number,boolean>={
          165:f.chill>0,166:f.chill>0,167:dz< -2.5&&field.drag===1,168:field.shots.length===0&&field.hp===field.maxHp(),
          169:f.hp===1925,170:f.hp===1936,171:f.z>z+2.8,172:f.chill===0&&f.hp===2000,
          173:f.hp===1920,174:Math.abs(f.x)>2.8,175:f.hp===1700,176:f.hp===2000,177:f.act==='rest'&&f.hp===1980,
          178:g.chill>0,179:f.hp===1946,180:f.hp===1800,181:FrostFlame.mark(f)==='ember'&&f.hp===2000,
          182:f.hp===1958&&!FrostFlame.mark(f),183:dx< -2.5&&!field.burn,184:f.burn>0&&f.hp===1976,
          185:f.hp===1952&&FrostFlame.mark(f)==='ember',186:!FrostFlame.mark(f),187:FrostFlame.mark(g)==='ember'&&g.hp===1974,
          188:f.hp===2000,189:f.hp===1962&&g.hp===1962,190:f.hp===1848,191:f.hp===1755&&g.hp===1755,
          192:f.hp===1888&&!FrostFlame.mark(f),193:f.z>z+2.8&&FrostFlame.mark(f)==='fuse',
          194:f.hp===1847&&g.hp===1847,195:f.hp===1817,196:f.hp===1592
        };
        const result={pass:results[id],id,foe:f.id,t,hp:f.hp,hp2:g.hp,act:f.act,mark:FrostFlame.mark(f),x:f.x,z:f.z,
          chill:f.chill,dx,dz,hits:hits.slice(),gl:0};
        if(!imagesCaptured.has(id))__draw();
        result.gl=renderer.getContext().getError();
        function refused(n:number){
          key(loadout.findIndex(plan=>plan.ff===n)+1);
          const p=curPlan();
          if(p.ff!==n)throw Error('장착 누락 '+n);
          mouse('mousedown');frames(Math.ceil(p.cast*CR.CHARGE*60)+2);
          const m=mana;mouse('mouseup');
          if(m!==mana||Growth.readyIn(p))throw Error('조건 미달 자원 소모 '+n);
        }
        // 후속 입력으로 설치·갈무리·낙인 확인. 판정이 없는 주문도 실제 상태 변화를 요구한다.
        if(id===169){refused(170);if(!ArcField.busy())throw Error('기존 블리자드가 중단됨');}
        if(id===172){cast(166);frames(14);if(!(g.chill>0))throw Error('눈더미 미발동');}
        if(id===176){f.act='windup';cast(177);if(f.hp!==1980)throw Error('낙인 미부여');}
        if(id===186){
          frames(80);f.wet=3;cast(181);frames(24);
          if(f.wet||FrostFlame.mark(f)!=='ember')throw Error('갈무리 미발동');
        }
        if(id===188){
          cast(181);frames(24);refused(187);
          if(FrostFlame.mark(f)!=='ember'||FrostFlame.mark(g))throw Error('방화선 통과');
        }
        return result;
      },
      reactions(){
        // 같은 날씨에서 물기만 다르게 시작한다. 면역과 후속타는 실제 필드 시계로 흘린다.
        const row=(id:number,sky:string)=>{
          setup(id);FieldView.air.hold(sky);
          if(sky==='clear')g.wet=6;
          cast(id,f,true);
          const first=id===170?52:id===173?143:87;
          frames(first);
          const wet=[g.wet,g.frozen], dry=f.frozen;
          frames((id===170?178:id===173?205:207)-first);
          const next=[f.frozen,g.frozen,g.thaw];
          if(id===170)frames(251-178);
          return {id,sky,prop:curPlan().prop,wet,dry,next,last:f.frozen,
            damage:hits.filter(h=>h[1]===f.id).map(h=>h[2])};
        };
        try{return [row(170,'clear'),row(173,'clear'),...['clear','gale','cold'].map(k=>row(169,k))];}
        finally{FieldView.air.hold(null);}
      },
      extra(){
        setup(196);cast(185);frames(46);cast(192);frames(10);cast(196);frames(21);
        const m=mana;mouse('mousedown');mouse('mouseup');mouse('mousedown');mouse('mouseup');
        if(f.hp!==1732||mana!==m)throw Error('조기 폭발 중복 또는 자원 소모');
        frames(220);if(f.hp!==1732)throw Error('소비된 심지 지연 폭발');
        setup(192);cast(185);frames(46);cast(192);frames(12);FieldView.goHome();frames(380);
        if(FrostFlame.mark(f)||f.hp<1952)throw Error('귀환 후 폭발');
      }
    };
  },shots?Object.keys(images).map(Number):[]);
  const ends:Record<number,number>={165:38,169:214,170:252,171:63,173:212,174:31,175:148,179:24,180:80,181:24,185:46,189:88,190:39,191:111,192:365,195:51,196:136};
  const failures=[];
  for(let id=165;id<=196;id++){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(String(id)))continue;
    try {
      const paid=await p.evaluate(id=>window.suite.run(id),id);
      if(shots&&images[id]){
        await p.evaluate(n=>window.suite.advance(n),images[id]);
        await shot(p,'s'+id);
      }
      const state=await p.evaluate(([id,end])=>window.suite.finish(id,end),[id,ends[id]||16]);
      console.log(JSON.stringify({...paid,...state}));
      if(!state.pass||state.gl!==0)failures.push(id);
      if(id===196)await shot(p,'s196-open');
    } catch(e) {console.error(id,String(e).slice(0,500));failures.push(id);}
  }
  const [prison,glacier,...storms]=await p.evaluate(()=>window.suite.reactions());
  console.log('빙결·날씨',JSON.stringify([prison,glacier,...storms]));
  for(const a of [prison,glacier,storms[0]]){
    assert.deepEqual(a.wet,[0,1.8]);assert.equal(a.dry,0);
  }
  assert.deepEqual(prison.damage,[14,20,30]);
  assert.equal(prison.next[0],1.8);assert.equal(prison.next[1],0);assert.ok(prison.next[2]>0);
  assert.ok(prison.last>0&&prison.last<1.8);
  assert.deepEqual(glacier.damage,[28,52]);
  assert.equal(glacier.next[0],0);assert.ok(glacier.next[1]>0&&glacier.next[1]<1.8);
  for(const storm of storms){
    assert.equal(storm.prop,'ice-wind');
    assert.deepEqual(storm.damage,Array(5).fill(storm.sky==='clear'?15:18.75));
    assert.equal(storm.last,0);
  }
  await p.evaluate(()=>window.suite.extra());
  assert.deepEqual(failures,[]);
  assert.deepEqual(p.logs.map(s=>s.slice(0,240)),[]);
  await p.close();
}
try{await test();}finally{await browser.close();server?.close();}
