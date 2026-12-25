// node docs/bestiary.e2e.js — 배포본과 같은 단일 HTML을 사용한다.
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function check() {
  const server = await B.serve(), browser = await B.launch();
  try {
    const p = await B.open(browser, server.url, { vp: { width: 390, height: 844 }, touch: true, gfx:{ v:1, preset:'low' } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.evaluate(() => {
      canvas.requestPointerLock = () => {};
      __seed(11); enterField(); locked = !IS_TOUCH; playing = started = true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      JourneyRules.skip(Journey.save()); __T.frames(6);
      window.pick = (act, val) => {
        const sel = '#jn-win [data-do="' + act + '"]' + (val ? '[data-val="' + val + '"]' : '');
        const el = document.querySelector(sel);
        if (!el) throw Error('단추 없음 ' + sel);
        el.click();
      };
      Journey.show('foes'); pick('shelf', 'trial');
    });
    const ids = new Set();
    for (let page = 0; page < 7; page++) {
      const keys = await p.evaluate(() => [...document.querySelectorAll('#jn-win [data-do=trial]')].map(e => e.dataset.val));
      assert.ok(keys.length);
      for (const key of keys) {
        assert.ok(!ids.has(key)); ids.add(key);
        const r = await p.evaluate(key => {
          const g = FieldView.field, start = JSON.stringify(Journey.pack()), initial = run.foes.length;
          pick('trial',key);
          const f = g.practice;
          if (!f || f.kind !== key || !playing) throw Error('시작 실패 ' + key);
          __T.frames(22); __draw();
          document.getElementById('field-act').click();
          const neutral = key === 'isle-049';
          if (neutral) {
            __T.frames(160);
            if (g.hp < 100 || f.act !== 'idle') throw Error('선공');
            g.struck(f,'water');
          }
          const acts = new Set();
          for (let i=0; i<38; i++) {
            __T.frames(10);
            if (!acts.has(f.act)) __draw();
            acts.add(f.act);
            if (![f.x,f.y,f.z,f.hp,g.hp].every(Number.isFinite)) throw Error('좌표 오류 ' + key);
          }
          const hp = g.hp, studied = !!f.studied;
          run.wound(f, 5000, 'craft', 0,0,0); __T.frames(14); __draw();
          const won = FieldView.practiceResults[key] === '격파';
          Journey.show('foes'); pick('stop-trial'); __T.frames(15);
          const clean = !g.practice && g.inVillage && !g.drops.length && !g.trails.length &&
             !g.shots.length && initial === run.foes.length && start === JSON.stringify(Journey.pack());
          Journey.show('foes');
          return { key, acts: [...acts], hp, clean, won, studied };
        },key);
        console.log(r.key,r.acts.join('/'), r.hp, r.studied,r.won,r.clean);
        assert.ok(r.clean && r.won && r.studied, JSON.stringify(r));
        assert.ok(r.acts.includes('windup') && r.acts.includes('rest'), JSON.stringify(r));
      }
      await p.evaluate(() => pick('region','1'));
    }
    assert.equal(ids.size,25);
    assert.deepEqual(errors, []);
    console.log('25종 모의전 확인');
    await p.close();
    const pc = await B.open(browser, server.url, { vp:{width:1280,height:720}, gfx:{ v:1, preset:'low' } });
    pc.on('pageerror', e => errors.push(e.message));
    await magic(pc);
    await valley(pc);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
}
check().catch(e => { console.error(e); process.exitCode=1; });

// 첫 마법 네 칸으로 공격한다. 시험 시간 안에 적이 사라졌더라도 격파 이벤트가 없으면 실패다.
async function magic(p) {
  const keys = await p.evaluate(() => {
    canvas.requestPointerLock=()=>{};
    __seed(11); enterField(); locked=!IS_TOUCH; playing=started=true;
    document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
    JourneyRules.skip(Journey.save()); __T.frames(6);
    return Object.keys(FieldRules.KINDS).filter(k=>k.startsWith('isle-'));
  });
  assert.equal(keys.length,25);
  for (const key of keys) {
    const result = await p.evaluate(key=>{
      const V=FieldView;
      if (!V.practice(key)) throw Error('모의전 시작 실패 '+key);
      const f=V.field.practice, P=player.pos;
      let side=1, shots=0, rolls=0;
      for(let i=0;i<4000 && V.field.practice && !f.dead && V.field.phase==='play';i++){
        const d=Math.hypot(f.x-P.x,f.z-P.z)||1;
        // 위협을 연달아 피할 때 19m 경계를 넘어가면 격파 전에 모의전이 종료된다.
        const dx=Bestiary.arena.x-P.x, dz=Bestiary.arena.z-P.z;
        const edge=Math.hypot(dx,dz)>Bestiary.arena.radius-FieldRules.BLINK.dist-2;
        if(V.field.threat(.22)) {
          const x=-(f.z-P.z)/d, z=(f.x-P.x)/d;
          if(edge && (dx*x+dz*z)*side<0) side=-side;
          __T.walk(x*side,z*side);
          if(V.roll()){rolls++;side=-side;}
        } else if(edge) __T.walk(dx,dz);
        else __T.walk(0,0);
        if(!charging){
          const slot=craftRest<=0?[0,3,2,1].find(i=>loadout[i]&&loadout[i].mana<=mana):undefined;
          if(slot!==undefined){pickCraft(slot);charging=true;charge=0;}
        } else if(charge>=1){
          const t=d/40;
          __T.aim(f.x+(f.vx||0)*t,f.y+FieldRules.KINDS[f.kind].height*.5,f.z+(f.vz||0)*t);
          __T.look(); charging=false; release(charge); charge=0; shots++;
        }
        __frame();
      }
      __T.walk(0,0); charging=false; charge=0; __T.frames(20);
      const won=f.hp<=0 && V.practiceResults[key]==='격파' && V.field.phase==='play';
      V.goHome(); __T.frames(50);
      return {key,won,shots,rolls};
    },key);
    console.log('기본 마법',result);
    assert.ok(result.won && result.shots>0);
  }
}

// 이끼거인만 잡은 저장에서 시작해, 완성한 실험일지와 미완성 일지의 차이를 확인한다.
async function valley(p) {
  const r=await p.evaluate(()=>{
    const V=FieldView, F=FieldRules, E=EvidenceRules;
    const save=Journey.pack();
    save[4]=[['giant',1]];
    Journey.load(save); enterField(); playing=started=locked=true; __T.frames(10);
    const closed=F.world.open && !V.field.expanded && !run.foes.some(f=>f.kind.startsWith('isle-'));
    const notes=E.IDS.map(id=>{
      const t=E.TABLE[id];
      return [id,t.zone,t.kind,t.how,1,id===E.W?['high','low']:id===E.E?['fox']:[]];
    });
    save[5]=[1,notes,1]; Journey.load(save); __T.frames(4);
    const g=V.field;
    const live=run.foes.filter(f=>f.kind.startsWith('isle-'));
    const beetle=live.find(f=>f.kind==='isle-002');
    if (!beetle) throw Error('실험일지 완료 뒤 축대갑충이 없다');
    const at=(x,z,tx,tz)=>{
      player.pos.set(x,1.7+F.groundY(x,z),z); player.vel.set(0,0,0);
      player.yaw=Math.atan2(x-tx,z-tz); player.pitch=-.2; __T.frames(12);
    };
    const act=document.getElementById('field-act');
    at(beetle.x,beetle.z-6,beetle.x,beetle.z);
    act.click(); __T.frames(2);
    const study=Journey.pack()[6]?.['isle-002'];
    // 축대갑충에게 자력 칼날과 뿔을 한 번에 쓴다. 직접 조합한 주문으로 실제 시전 경로를 거친다.
    const plan=CR.compile(CR.recipe('magnet','blade','horn'));
    __T.aim(beetle.x,beetle.y+Bestiary.center(Bestiary.byKind[beetle.kind]),beetle.z);
    __T.look(); const shot=V.shot(plan,.12);
    castCraft(plan,.12,shot.from,shot.dir,shot.spot); __T.frames(42);
    const findings=Journey.pack()[7]?.['isle-002'];
    if(findings!==3) throw Error('축대갑충 연계 기록 '+findings);
    for(const f of g.packs[beetle.pack].foes) run.wound(f,5000,'craft',0,0,0);
    __T.frames(180); at(-37,398,-29,386); __T.frames(5);
    const label=act.textContent;
    act.click(); __T.frames(15);
    const lord=run.foes.find(f=>f.kind==='isle-101');
    if (!lord) throw Error('선택전 단추 '+label+' / '+g.calm);
    const before=JSON.stringify(Journey.pack()[5]);
    run.wound(lord,5000,'craft',0,0,0); __T.frames(15);
    const packed=Journey.pack();
    Journey.load(packed);
    return {closed, count:live.length, study, findings:Journey.save().findings?.['isle-002'], restored:Journey.save().research?.['isle-002'],
      gate:F.world.open, boss:g.stats.boss, killed:Journey.save().foes['isle-101'],
      giant:Journey.save().foes.giant, untouched:JSON.stringify(Journey.pack()[5])===before};
  });
  console.log('골짜기',r);
  assert.ok([5,6].includes(r.count));
  assert.deepEqual({...r,count:0},{closed:true,count:0,study:true,findings:3,restored:true,gate:true,boss:0,killed:1,giant:1,untouched:true});
}
