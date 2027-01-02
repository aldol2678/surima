'use strict';
/* 영역 6의 반증. 찾은 작업자의 스크립트와 다른 길로 다시 본다
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-refute.cjs [tower|cells|rest]
   tower: 새 저장, 진짜 시계와 글쇠로 1층 수업실에 걸어 들어갔다가 S 또는 돌아서서 W. cells: 새 저장의 첫 들판(망루 → 연습터)과 골짜기에서 자는 무리의 벽 지나가기, 벽 속에서 깨어날 때 빠져나오기
   rest: 층계 뒤 카메라(12방향), 분화구에서 진짜 Shift로 블링크(12자리), 마을 안에서 밖으로 쏜 보통 주문과 유성의 자국 */
const H = require('../harness.cjs'), what = process.argv[2];
const C = "window.X=(()=>{\n const F=FieldRules,V=FieldView,B=F.BODY,R=MageTowerRules; const X={F,V,B,R};\n X.feet=()=>player.pos.y-B.eye; X.quiet=()=>{for(const f of run.foes)V.dropFoe(f.id);run.foes.length=0;for(const p of V.field.packs)p.foes.length=0;V.field.shots.length=0;V.field.hp=V.field.maxHp();mana=80};\n X.at=(x,z)=>{__T.walk(0,0);player.pos.set(x,V.low(x,z)+B.eye,z);player.vel.set(0,0,0);player.onGround=true;X.quiet();for(let i=0;i<4;i++)__frame()};\n // 물리 조각 속인가: 제자리 걸음이 밀려나는 거리\n X.inPiece=()=>{const P=player.pos,o=physEngine.walk(P.x,X.feet(),P.z,0,0,0,B.r,B.h,B.step);return Math.hypot(o[0]-P.x,o[2]-P.z)};\n X.rng=F.rng(77);\n return X;})();\n";
H.run(async ({ open }) => {
 if (!what || what === 'tower') {
 {const p=await open({clock:'real',vp:{width:640,height:360}});await H.play(p);await p.evaluate(()=>{JourneyRules.skip(Journey.save());window.__tr=[];let was='';const t0=performance.now();(function f(){const k=FieldView.inTower()?FieldView.towerLevel()+':'+FieldView.towerRoom():'마을';if(k!==was){__tr.push([Math.round(performance.now()-t0),k]);was=k}requestAnimationFrame(f)})()});
  const st=()=>p.evaluate(()=>({tr:__tr.splice(0).map(a=>a.join(' ')),z:+player.pos.z.toFixed(1),yaw:+player.yaw.toFixed(2),in:FieldView.inTower()}));
  for(const key of ['KeyS','KeyW']){await p.evaluate(()=>{player.pos.set(2,1.7,-43);player.vel.set(0,0,0);player.yaw=0});await H.sleep(700);await p.keyboard.press('KeyE');await H.sleep(900);console.log('홀 들어감',JSON.stringify(await st()));
   // 진짜로 걸어서 수업실 문으로 간다: 문 쪽을 보고 W
   await p.evaluate(()=>{const g=MageTowerRules.portals(1).find(q=>q.id==='study');player.yaw=Math.atan2(-(g.x-player.pos.x),-(g.z-player.pos.z));player.pitch=0});
   await p.keyboard.down('KeyW');for(let i=0;i<40&&!/study/.test(await p.evaluate(()=>FieldView.towerRoom()));i++)await H.sleep(150);await p.keyboard.up('KeyW');await H.sleep(700);console.log('방 들어감',JSON.stringify(await st()));
   if(key==='KeyW')await p.evaluate(()=>{player.yaw+=Math.PI});
   await p.keyboard.down(key);await H.sleep(5000);await p.keyboard.up(key);console.log(key,'5초 누름',JSON.stringify(await st()));if(await p.evaluate(()=>FieldView.inTower())){await p.keyboard.press('Backspace');await H.sleep(900)}}
  console.log(p.logs);await p.context().close();}
 }
 if (!what || what === 'cells') {
 const p=await open({clock:'fake',vp:{width:960,height:540}});await H.enterField(p); await p.evaluate(()=>JourneyRules.skip(Journey.save())); await p.evaluate(C);
 const go=(o)=>p.evaluate(o=>{const {F,V}=X,S=id=>F.SPOTS.find(s=>s.id===id),A=S(o.from),T=S(o.to);
   if(o.open)F.unlock(true);
   V.goHome();__T.frames(60);
   const dx=T.x-A.x,dz=T.z-A.z,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l;
   // 목표 무리의 서 있는 돌 가운데 몸 높이의 것
   const ok=q=>!q.disturbed&&q.den&&q.den.kind!=='gem'&&q.pos.y-q.half.y<1.5&&q.pos.y+q.half.y>.6;
   const list=V.cells[o.to].list.filter(ok).sort((a,b)=>(a.pos.x-A.x)**2+(a.pos.z-A.z)**2-(b.pos.x-A.x)**2-(b.pos.z-A.z)**2); const aim=list[o.pick||0]; if(!aim)return 'no target';
   X.at(...(o.st||[A.x+ux*(A.r+1),A.z+uz*(A.r+1)])); __T.frames(30);X.quiet(); const awake0=V.awake;
   let shots=0;const m0=mana; if(o.hit)for(let n=0;n<o.hit;n++){X.quiet0;for(const f of run.foes)V.dropFoe(f.id);run.foes.length=0;pickCraft(0);const q=pieces.filter(q=>!q.disturbed&&q.pos.y<4).sort((a,b)=>a.pos.distanceTo(player.pos)-b.pos.distanceTo(player.pos))[0];if(!q)break;__T.aim(q.pos.x,q.pos.y,q.pos.z);__T.look();const m=mana;release(1);if(mana<m)shots++;__T.frames(45)}
   let broke=0;for(const q of pieces)if(q.disturbed)broke++;
   const live=()=>pieces.filter(q=>q.chunk||q.state==='active').length, in_=()=>{const P=player.pos,f=P.y-1.7,L=V.awake===o.to?pieces:V.cells[o.to].list;return L.find(q=>{if(!ok(q)||q.pos.y-q.half.y>f+1.5||q.pos.y+q.half.y<f+.6)return false;const v=new THREE.Vector3(P.x-q.pos.x,0,P.z-q.pos.z).applyQuaternion(q.mesh.quaternion.clone().invert());return Math.abs(v.x)<q.half.x&&Math.abs(v.z)<q.half.z})};
   const from=V.awake,l0=live();let n=0,first=null,woke=null,stop=0,wl=0,inWoke=null;const ax=aim.pos.x,az=aim.pos.z;let gx=ax+ux*6,gz=az+uz*6;{const P=player.pos,d=Math.hypot(ax-P.x,az-P.z);gx=ax+(ax-P.x)/d*5;gz=az+(az-P.z)/d*5}
   for(let t=0;t<(o.N||720);t++){if(!(o.stopIn&&n>2))__T.walk(gx-player.pos.x,gz-player.pos.z);else __T.walk(0,0);V.field.hp=100;if(t%30===0){for(const f of run.foes)V.dropFoe(f.id);run.foes.length=0;for(const q of V.field.packs)q.foes.length=0}__frame();
     const q=in_();if(q){n++;first??={t:+(t/60).toFixed(2),awake:V.awake,live:live(),kind:q.den.kind}}if(V.awake===o.to&&!woke){woke=+(t/60).toFixed(2);inWoke=!!q;wl=X.inPiece()} if(o.stopIn&&woke&&t/60>woke+2)break;if(Math.hypot(gx-player.pos.x,gz-player.pos.z)<.3&&!o.stopIn&&woke)break}
   __T.walk(0,0);let esc=null;if(o.stopIn){const P=player.pos,x=P.x,y=P.y,z=P.z;esc=[];for(let a=0;a<8;a++){P.set(x,y,z);player.vel.set(0,0,0);for(let i=0;i<60;i++){__T.walk(Math.sin(a*.785),Math.cos(a*.785));__frame()}esc.push(+Math.hypot(P.x-x,P.z-z).toFixed(1))}__T.walk(0,0)}
   return {awake0,from,shots,mana:[m0,mana].map(Math.round),broke,liveAtStart:l0,gap:+Math.hypot(ax-A.x,az-A.z).toFixed(1),inside:n,first,woke,pushAtWake:+wl.toFixed(2),inWoke,esc,end:[player.pos.x,X.feet(),player.pos.z].map(v=>+v.toFixed(1))}},o).then(r=>console.log(JSON.stringify(o),'\n  ',JSON.stringify(r)));
 for(const pick of [0,2])for(const hit of [0,5])await go({from:'ruin',to:'trial',hit,pick});
 await go({from:'ruin',to:'trial',hit:5,pick:0,stopIn:1});
 for(const pick of [0,3])for(const hit of [0,4])await go({from:'bridge',to:'mill',hit,pick,open:1});
 await go({from:'bridge',to:'mill',hit:4,pick:0,open:1,stopIn:1});
 }
 if (!what || what === 'rest') {
 const p=await open({clock:'fake',vp:{width:960,height:540}});const M=await import('../../meteor.bots.mts');await M.enter(p);await p.evaluate(()=>JourneyRules.skip(Journey.save()));await p.evaluate(C);
 // 6-04
 for(const [x,z] of [[2,-51.6],[2,-50],[-3,-50.5],[2,-48.5],[2,-45],[2,-43]])console.log('층계',x,z,JSON.stringify(await p.evaluate(([x,z])=>{const R=MageTowerRules,o=[];for(let i=0;i<12;i++){X.at(x,z);player.yaw=i*Math.PI/6;player.pitch=0;__T.frames(45);const c=camera.position,n=c.z<R.STAIRS.flights[0][0]&&Math.abs(c.x-R.GATE.x)<R.STAIRS.half?R.stairY(c.z)-c.y:0;if(n>0)o.push((i*30)+'도:'+n.toFixed(2))}return {at:[player.pos.x,player.pos.z].map(v=>+v.toFixed(1)),o}},[x,z])));
 // 6-05 진짜 Shift
 await p.evaluate(()=>{at(6,80);__T.frames(20);fire(4,62);for(let i=0;i<270;i++){V.field.hp=100;__frame()}});
 const pts=await p.evaluate(()=>{const o=[];for(let a=0;a<12;a++){const x=4+Math.sin(a*.5236)*7,z=62+Math.cos(a*.5236)*7;o.push([+x.toFixed(1),+z.toFixed(1),a*.5236+Math.PI,+V.low(x,z).toFixed(1)])}return o});
 for(const [x,z,yaw,d] of pts){await p.evaluate(([x,z,yaw])=>{X.at(x,z);player.yaw=yaw;player.pitch=0;__T.frames(60);V.field.dodgeRest=0;mana=100;window.__a=[player.pos.x,player.pos.y-1.7,player.pos.z]},[x,z,yaw]);await p.keyboard.down('KeyW');await p.keyboard.press('ShiftLeft');
  console.log('블링크',x,z,'바닥',d,JSON.stringify(await p.evaluate(()=>{const g=(x,z)=>F.edge(x,z)>0?F.groundY(x,z):V.low(x,z);let n=0,deep=0,an=0,ad=0,w=0;const P=player.pos,b=[P.x,P.y-1.7,P.z],s=b.map((v,i)=>v-__a[i]);for(let i=0;i<40;i++){if(i===16)keys.KeyW=false;__frame();const t=(i+1)/60,l=t<.26?Math.pow(1-t/.26,2.2):0,ax=P.x-s[0]*l,ay=P.y-1.7-s[1]*l,az=P.z-s[2]*l,ga=g(ax,az)-ay-1.3;if(l&&ga>0){an++;ad=Math.max(ad,ga)}const c=camera.position,q=g(c.x,c.z)-c.y;if(q>.05){n++;deep=Math.max(deep,q)}}return {옮김:Math.hypot(...s).toFixed(1),카메라땅속:n,깊이:+deep.toFixed(2),기준점땅속:an,기준점깊이:+ad.toFixed(2)}})));await p.keyboard.up('KeyW')}
 // 6-03: 마을 안에서 밖으로 쏜 보통 불꽃탄, 그리고 유성
 console.log('마을에서 쏘기',JSON.stringify(await p.evaluate(()=>{const o={};player.pos.set(2,1.7,30);__T.frames(30);V.goHome();__T.frames(30);at(4,120);__T.frames(20);at(2,20);__T.frames(30);o.먼저=+V.low(4,62).toFixed(2);o.마을=V.atHome();
   let z=0;for(const c of [34,36,38,40]){at(3,c);__T.frames(5);if(V.atHome())z=c}at(3,z);__T.frames(5);o.선곳=z;const lo=()=>{let m=0;for(let x=-10;x<18;x+=.5)for(let q=40;q<70;q+=.5)m=Math.min(m,V.low(x,q));return +m.toFixed(2)};o.전=lo();
   craftRest=0;mana=100;pickCraft(1);__T.aim(3,0,z+14);__frame();o.spell=loadout[1]?.id;release(1);__T.frames(120);craftRest=0;pickCraft(2);__T.aim(5,0,z+14);__frame();release(1);__T.frames(120);craftRest=0;pickCraft(3);__T.aim(1,0,z+14);__frame();release(1);__T.frames(120);o.보통주문뒤=lo();o.집=V.atHome();__T.frames(1800);o.삼십초=lo();V.goHome();__T.frames(30);o.마을로뒤=lo();
   GrowthMagic.reset();fire(4,66);__T.frames(300);o.유성=lo();o.집2=V.atHome();V.goHome();__T.frames(60);o.유성뒤마을로=lo();at(3,70);__T.frames(20);o.밖=V.atHome();V.goHome();__T.frames(30);o.밖에서마을로=lo();return o})));
 }
});
