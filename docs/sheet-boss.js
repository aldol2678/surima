// node docs/sheet-boss.js [capture directory]
// 시작 위치만 고정하고 이끼거인 AI가 실제로 예고와 내려찍기를 발동하게 한다.
'use strict';
const B = require('./invasion.bot.js'), assert = require('node:assert/strict'), fs = require('node:fs');
const dir = process.argv[2];
if (dir) fs.mkdirSync(dir, {recursive:true});

async function check(browser, url, width, rage) {
  const vp = {width, height:width===320 ? 568 : 844};
  const p = await B.open(browser, url, {vp,touch:true,gfx:{v:1,preset:'custom',particles:1,resolution:1,shadows:false,fpsCap:60}});
  try {
    await p.evaluate(rage => {
      canvas.requestPointerLock=()=>{}; __seed(11); enterField(); locked=playing=started=true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      const V=FieldView, F=FieldRules;
      F.unlock(true); V.air.hold('clear'); __T.frames(8);
      const boss=V.field.boss;
      if (rage) boss.hp=boss.max*.45;
      player.pos.set(boss.x,F.groundY(boss.x,boss.z-6.95)+1.7,boss.z-6.95);
      player.vel.set(0,0,0); player.yaw=Math.PI; player.pitch=.035;
      window.untilBoss = act => {
        for (let i=0;i<900;i++) {
          __frame();
          if (boss.act===act && boss.move==='slam') {
            // 2단계는 최초 타격을 피하고 바깥 띠만 맞도록 예고 중에 거리를 벌린다.
            if (rage && act==='windup') {
              player.pos.set(boss.ax,F.groundY(boss.ax,boss.az-10.7)+1.7,boss.az-10.7);
              player.vel.set(0,0,0); player.pitch=-.19;
            }
            return;
          }
        }
        throw Error('내려찍기 상태 도달 실패 '+act);
      };
      window.grabBoss = (frames, save) => {
        __T.frames(frames); __draw();
        const fx=Vfx.fx, gl=renderer.getContext(), W=gl.drawingBufferWidth, H=gl.drawingBufferHeight;
        const pics={}, diffs={};
        const draw = name => {
          renderer.render(scene,camera);
          const a=new Uint8Array(W*H*4);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);
          if (name && save) pics[name]=canvas.toDataURL('image/png').split(',')[1];
          return a;
        };
        const on=fx.group.children.filter(x=>x.name==='SurimaSheet' && x.visible);
        const a=draw('on');
        function delta(b,i) {
          return Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
        }
        for (const x of on) {
          x.visible=false;
          const b=draw(); let count=0;
          for (let i=0;i<b.length;i+=4) if (delta(b,i)>18) count++;
          diffs[x.userData.sheet]=count;
          x.visible=true;
        }
        on.forEach(x=>x.visible=false);
        const c=draw('off');
        on.forEach(x=>x.visible=true);
        // 이 시점의 바닥 예고 원은 화면 아래 절반에 있다. readPixels는 아래에서 시작한다.
        let red=0, lowerChanged=0;
        for (let i=0;i<W*Math.floor(H/2)*4;i+=4) {
          if (c[i]>140 && c[i]>1.75*c[i+1] && c[i]>2*c[i+2]) red++;
          if (delta(c,i)>18) lowerChanged++;
        }
        const ring=V.field.shots.find(s=>s.kind==='ring');
        let danger=0;
        for (let i=0;i<a.length;i+=4)
          if (a[i]>190 && a[i+1]<85 && a[i+2]<75) danger++;
        return {pics,red,lowerChanged,diffs,warnings:fx.u.uKeepOn.value.x,hp:V.field.hp,
          danger,radius:ring?.r,hit:ring?.hit};
      };
    },rage);
    const sample = async (label,frames,act) => {
      if (act) await p.evaluate(a=>window.untilBoss(a),act);
      await B.wait(p,()=>SurimaSheets.report().loading===0);
      const {pics,...stats}=await p.evaluate(a=>window.grabBoss(...a),[frames,!!dir]);
      if (dir) for (const k of ['on','off'])
        fs.writeFileSync(dir+'/boss-'+width+'-'+label+'-'+k+'.png',Buffer.from(pics[k],'base64'));
      console.log(width,label,stats);
      return stats;
    };
    if (rage) {
      await p.evaluate(()=>window.untilBoss('windup'));
      const early=await sample('outer',4,'rest'), near=await sample('near',9);
      const hit=await sample('hit',5), end=await sample('end',45);
      assert(early.radius>6.4 && early.radius<near.radius && near.radius<hit.radius);
      assert(early.danger>100 && near.danger>100,'피해를 주는 빨간 바깥 띠가 보이지 않음');
      assert(hit.hit && hit.danger<near.danger*.5 && end.radius===undefined,'피격 후 경고가 남음');
      assert.deepEqual([early.hp,near.hp,hit.hp,end.hp],[100,100,86,86]);
      assert.deepEqual(p.logs,[]);
      return;
    }
    const tell=await sample('tell',12,'windup');
    assert(tell.warnings>0 && tell.red>100,'바닥 경고 누락');
    assert(tell.diffs['104-tell']>40,'화면에서 공중 전조가 사라짐');
    assert.equal(tell.lowerChanged,0,'공중 전조가 하단 경고 영역에 겹침');
    const slam=await sample('slam',9,'rest'), wave=await sample('afterglow',9);
    assert(slam.hp<tell.hp && slam.diffs['104-p1']>0 && slam.diffs['104-p2']>0,'타격 또는 착탄 잔상 누락');
    assert(wave.diffs['104-p2']>slam.diffs['104-p2'],'착탄 잔상이 퍼지지 않음');
    assert.deepEqual(p.logs,[]);
  } finally { await p.context().close(); }
}
(async()=>{
  const browser=await B.launch(), server=await B.serve();
  try { for (const rage of [true,false]) for (const width of [320,390]) await check(browser,server.url,width,rage); }
  finally { await browser.close(); server.close(); }
})();
