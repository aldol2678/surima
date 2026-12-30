// 실제 필드의 주문·피해·경고선. 시험 전용 여우의 체력과 위치, 입력 시각만 고정한다.
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { release, serve } from './http.mjs';
import { open, enter, manifest, save, sheetIdle, sheetState, web } from './controlled.mjs';

const path = k => manifest.sheets[k][1];
const count = (s,k) => s.log.filter(n => n === path(k)).length;
const initial = ['fire-bolt','water-bolt','wind-blade','earth-bolt'];
const keys = slots => slots.flatMap(key => [key, key.split('-')[0]+'-charge', key.split('-')[0]+'-hit']);
const compare = (a,b) => assert.deepEqual([...a].sort(),[...b].sort());
const b = await launch();

async function shoot(p) {
  const initial = await p.evaluate(() => {
    const V = FieldView, R = FieldRules;
    R.unlock(true);
    const fox = window.targetFox = run.foes.find(f => f.kind === 'fox');
    for (const f of run.foes) if (f !== fox) V.dropFoe(f.id);
    run.foes = [fox];
    const x=6,z=100;
    player.pos.set(x,V.low(x,z-8)+1.7,z-8); player.vel.set(0,0,0);
    Object.assign(fox,{x,z,hx:x,hz:z,tx:x,tz:z,y:V.low(x,z),vx:0,vz:0,hp:1000,max:1000,
      dead:false,hold:false,act:'idle',wander:99,root:0,wet:0,burn:0});
    __T.frames(6);
    pickCraft(0); mana=60; craftRest=0;
    __T.aim(x,V.low(x,z)+.45,z); __T.look();
    charging=true; charge=.65;
    __T.frames(5);
    return {hp:fox.hp,mana,active:SurimaSheets.report().active};
  });
  await sheetIdle(p);
  const shot = await p.evaluate(() => {
    const fx = Vfx.fx, f=targetFox, hp=f.hp, before=mana;
    const tick=fx.time;
    charging=false; charge=1; release(1); charge=0;
    const spent = before - mana;
    const projectile = {at:fx.time-tick, base:crafts.length, layers:fx.crafts.length};
    let damage, fly;
    for (let i=1; i<=120; i++) {
      __frame();
      if (i===3) fly=SurimaSheets.report().active;
      if (hp!==f.hp) {damage={frame:i,amount:hp-f.hp,at:fx.time-tick}; break;}
    }
    return {spent,projectile,fly,damage};
  });
  await sheetIdle(p);
  const effect = await p.evaluate(() => {
    __T.frames(2);
    const hit=SurimaSheets.report().active, fx=Vfx.fx;
    __T.frames(90);
    const f=targetFox;
    Object.assign(f,{act:'windup',t:.12,ax:f.x,az:f.z,dead:false,stun:0,frozen:0});
    FieldView.field.events.push({type:'windup',foe:f,x:f.x,z:f.z});
    __frame();
    return {hit, warning:fx.u.uKeepOn.value.x, radius:fx.u.uKeepR.value[0], impacts:fx.stats.impacts};
  });
  assert(shot.spent>0 && shot.projectile.base>0 && shot.projectile.layers>0 && shot.damage?.amount>0);
  assert(effect.impacts>0 && effect.warning>0 && effect.radius>0);
  return {initial,...shot,...effect};
}

async function gates(p) {
  const counts=[];
  for (const mode of ['off','lite','auto']) {
    await p.evaluate(mode => {
      document.querySelector('[data-sheet="'+mode+'"]').click();
      for(let i=0;i<9;i++) Vfx.fx.impact({prop:'fire',form:'bolt',c:1,at:{x:6,y:1,z:99},r:2});
    },mode);
    await sheetIdle(p);
    const row=await p.evaluate(() => {
      __T.frames(2);
      const {mode,limit,cache,active}=SurimaSheets.report();
      __T.frames(90);
      return {mode,limit,cache,shown:active.length};
    });
    counts.push(row);
  }
  assert.equal(counts[0].shown,0);
  assert.equal(counts[0].cache,0);
  assert.equal(counts[1].shown,2);
  assert.equal(counts[2].shown,counts[2].limit);
  const dim = await p.evaluate(() => {
    Settings.set('eyes.flash',true); __T.frames(4);
    pickCraft(0); charging=true; charge=.6; __T.frames(4);
    const active=SurimaSheets.report().active;
    charging=false; charge=0; Settings.set('eyes.flash',false); __T.frames(4);
    return active;
  });
  assert.deepEqual(dim,[]);
  return {counts,dim};
}

async function cycle(p) {
  const props = Object.keys(manifest.sheets).filter(k=>k.endsWith('-hit')).map(k=>k.slice(0,-4));
  assert(props.length >= 25);
  await p.evaluate(() => {
    window.disposed=0;
    const drop=THREE.Texture.prototype.dispose;
    THREE.Texture.prototype.dispose=function() {
      if (this.image instanceof Image && this.image.naturalWidth===2*this.image.naturalHeight) window.disposed++;
      return drop.call(this);
    };
  });
  const rows=[];
  for(const prop of props) {
    await p.evaluate(prop => {
      __frame();
      Vfx.fx.impact({prop,form:'bolt',c:1,at:{x:6,y:1,z:99},r:2});
    },prop);
    await sheetIdle(p);
    const {cache,ready,errors,evictions} = await sheetState(p);
    assert(cache <= 24 && ready.includes(prop+'-hit') && !errors,prop);
    rows.push({prop,cache,evictions});
  }
  const drops = await p.evaluate(() => window.disposed);
  assert(rows.at(-1).evictions>0 && drops>0);
  return {rows,drops};
}

async function run(key) {
  const failures = {'fire-charge':'404','fire-bolt':'mime','fire-hit':'bytes','water-bolt':'timeout'};
  const broken = new Map(Object.entries(failures).map(([k,v])=>[path(k),v]));
  const s=await serve(release(key==='base' ? process.env.BASE : web),{
    fault({name,res,file}) {
      if (key!=='fault' || !broken.has(name)) return;
      const failure = broken.get(name);
      if (failure==='404') {res.writeHead(404); res.end();}
      if (failure==='mime') {res.writeHead(200,{'Content-Type':'text/html'});res.end(file.raw);}
      if (failure==='bytes') {res.writeHead(200,{'Content-Type':'image/webp'});res.end('broken');}
      // timeout은 실제 연결을 둔 채 클라이언트가 중단하게 한다.
      return true;
    }
  });
  const p=await open(b,s);
  try {
    assert(!s.log.some(n=>/assets\/(icons|sheets|sounds|music)\//.test(n)));
    await enter(p);
    await sheetIdle(p);
    const requests=s.log.filter(n=>n.startsWith('assets/sheets/'));
    if (key!=='base') compare(requests,keys(initial).map(path));
    const result = {first:requests.length};
    // 실패와 정상 모두 같은 시점에서 시전한다. 재시도 기회가 있어도 다음 사용 전에는 재요청하지 않는다.
    await p.evaluate(()=>{__T.frames(100); syncLoadout();});
    await sheetIdle(p);
    await p.evaluate(()=>{__T.frames(100);for(let i=0;i<10;i++) syncLoadout();});
    result.shot = await shoot(p);
    const {faults,errors,missing,retries}=await sheetState(p);
    assert.equal(faults,0);
    if (key==='fault') {
      result.failures=failures;
      result.attempts=Object.fromEntries(Object.keys(failures).map(k=>[k,count(s,k)]));
      compare(missing,Object.keys(failures));
      assert.equal(errors,8); assert.equal(retries,4);
      for (const n of Object.values(result.attempts)) assert.equal(n,2);
      assert(!result.shot.fly.includes('fire-bolt') && !result.shot.hit.includes('fire-hit'));
    } else {
      const q=result.shot;
      assert(q.initial.active.includes('fire-charge') || key==='base');
      assert(q.fly.includes('fire-bolt') && q.hit.includes('fire-hit'));
      assert.equal(errors,0);
      result.gates=await gates(p);
      if(key==='web') result.cycle=await cycle(p);
    }
    result.logs=p.logs.map(x=>x.slice(0,190));
    assert.deepEqual(p.logs.filter(x=>key!=='fault'||x.startsWith('pageerror:')),[]);
    console.log(key,JSON.stringify(result.shot));
    return result;
  } finally { await p.context().close(); s.close(); }
}

try {
  const report={};
  for (const id of ['base','web','fault']) {
    report[id]=await run(id);
    save('combat.json',report);
  }
  const compareShot = ({shot:{damage,spent,projectile,warning,radius}}) => ({damage,spent,projectile,warning,radius});
  for(const id of ['web','fault']) assert.deepEqual(compareShot(report[id]),compareShot(report.base));
  console.log('PASS damage, warning, time, fallback, limits and disposal');
} finally { await b.close(); }
