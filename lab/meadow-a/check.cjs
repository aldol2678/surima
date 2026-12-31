// QA_CHROMIUM=/path/to/chromium node lab/meadow-a/check.cjs base.html first.html index.html output [base|first|new|compare]
// 세 버전에 같은 시계와 입력을 보내 DOM 아래 WebGL 색 버퍼와 전투 상태를 비교한다.
const B = require('../../docs/invasion.bot.js');
const fs = require('node:fs'), http = require('node:http'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const [, , base, first, candidate, dir, stage] = process.argv;
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
// MOBILE_COMPARE=1 uses the two most recent builds with identical WebGL buffers required.
const mobile = process.env.MOBILE_COMPARE === '1';
const pages = mobile ? {before:fs.readFileSync(first), new:fs.readFileSync(candidate)} : { base:fs.readFileSync(base), first:fs.readFileSync(first), new:fs.readFileSync(candidate) };
fs.mkdirSync(dir,{recursive:true});
const server = http.createServer((q,r) => {
  const body = pages[q.url.slice(1)];
  if (!body) return r.writeHead(404).end();
  r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); r.end(body);
});
const profiles = {
  pc:[960,540,'high'], phone:[390,844,'low'],
  medium:[390,844,'medium'], wide:[844,390,'medium']
};
async function sample(b, profile, tag) {
  const [width,height,preset]=profiles[profile];
  const touch=profile!=='pc', viewport={width,height};
  const key = profile+'-'+tag;
  const p = await B.open(b,'http://127.0.0.1:'+server.address().port+'/'+tag,
    {fieldOnly:true,touch,vp:viewport,gfx:{v:1,preset}});
  try {
    p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1100))});
    await p.evaluate(() => {
      canvas.requestPointerLock=()=>{}; __seed(11); __T.prepareCircle(6);
      enterField(); locked=playing=started=true; document.body.classList.add('playing');
      startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      JourneyRules.skip(Journey.save()); __T.frames(6); FieldView.air.hold('clear');
      window.pan=([x,z,yaw,pitch,sky])=>{
        FieldView.air.hold(sky || 'clear'); player.pos.set(x,FieldView.low(x,z)+1.7,z);
        player.vel.set(0,0,0); player.yaw=yaw; player.pitch=pitch; __T.look(); __T.frames(8);
      };
      window.battle=()=>{
        const W=RuneField, shop=shopSave();
        for (const [i,prop] of ['water','lightning'].entries())
          Object.assign(WorkshopRules.find(shop,shop.slots[i]),{prop,form:'bolt',path:null,end:null,name:''});
        syncLoadout();
        for(let i=0;i<2;i++) if(W.equip(i,loadout[i],[7,0,4])) throw Error('equip');
        const fox=run.foes.find(f=>f.kind==='fox');
        for(const f of run.foes) if(f!==fox) FieldView.dropFoe(f.id);
        run.foes=[fox]; clearSpells(); FieldView.goHome(); __T.frames(2); FieldView.air.hold('clear');
        const next={slot:1,when:'OPEN',land:'',aim:'point',delay:12};
        W.apply({...ChainRules.defaults(),chain:true,terrain:true,b:next});
        player.pos.set(-2,FieldView.low(-2,100)+1.7,100);player.vel.set(0,0,0);
        pickCraft(0); mana=80; craftRest=0;
        Object.assign(fox,{x:6,z:100,hx:6,hz:100,tx:6,tz:100,act:'idle',wander:99,
          hp:99999,max:99999,y:0,root:0,wet:0,burn:0,dead:false,hold:false,vx:0,vz:0});
        run.foes=[fox]; FieldView.field.hp=100; __T.frames(4);
        __T.aim(6,.45,100);__T.look();release(1);
        if(W.engine.shots.length!==1)throw Error('water');
        __T.frames(18);
      };
    });
    const rows={};
    const shots={
      ridge:[9,106,-1.24,0.065],oak:[9,109,-2.61,0.036],
      pine:[-12,98,0.79,.045],backlight:[-7,100,1.10,0.018],
      village:[1.2,33,Math.PI,0.045],camp:[-2,100,-1.57,-.09],
      river:[-12,112,1.96,-.05],rain:[4,99,2.58,-.19,'rain'],
      edge:[6,72.5,Math.PI,-.06],outside:[6,62,Math.PI,-.04],return:[1.2,33,Math.PI,.045],
      cast:null,chain:null};
    for (const [name,point] of Object.entries(shots)) {
      if (process.env.PROBE && !process.env.PROBE.split(',').includes(name)) continue;
      const data = await p.evaluate(({name,point})=>{
        if(point) pan(point); else if(name==='cast') battle(); else __T.frames(45);
        const gl=renderer.getContext(),now=()=>Performance.prototype.now.call(performance);
        const begin=now(); __draw();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        const ms=now()-begin;
        return {png:canvas.toDataURL().split(',')[1],ms,
          weight:FieldLand.U.uMeadow?.value ?? 0,err:gl.getError(),box:document.getElementById('error-box')?.textContent,
          state:{camera:camera.position.toArray(),rot:camera.quaternion.toArray(),hero:player.pos.toArray(),mana,
            hp:FieldView.field.hp,fox:run.foes.find(f=>f.kind==='fox')?.hp,auto:RuneField.log?.filter(e=>e.type==='auto').length,
            calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,w:canvas.width,h:canvas.height}};
      },{name,point});
      const buffer=Buffer.from(data.png,'base64');delete data.png;
      fs.writeFileSync(dir+'/'+key+'-'+name+'.png',buffer);
      data.hash=hash(buffer); rows[name]=data;
      console.log(key,name,data.weight,data.err,data.state.calls,Math.round(data.ms),data.hash.slice(0,8),data.state.fox);
    }
    const summary = {build:hash(pages[tag]),viewport,touch,logs:p.logs,rows};
    fs.writeFileSync(dir+'/'+key+'.json',JSON.stringify(summary,null,2));return summary;
  } finally {await p.context().close()}
}
function compare(profile) {
  const builds=Object.keys(pages).map(tag=>{
    const s=JSON.parse(fs.readFileSync(dir+'/'+profile+'-'+tag+'.json','utf8'));
    assert.equal(s.build,hash(pages[tag]));
    assert.deepEqual(s.logs,[]);
    assert.ok(s.rows.chain.state.fox<99999 && s.rows.chain.state.auto===1);
    return s;
  });
  const [base,first,fresh] = mobile ? [builds[0], ...builds] : builds;
  assert.equal(Object.keys(first.rows).length,13);
  const state = ({calls,triangles,...rest}) => rest;
  for (const name of Object.keys(first.rows)) {
    const a=base.rows[name], b=first.rows[name], c=fresh.rows[name];
    for (const row of [a,b,c]) assert.ok(!row.err&&!row.box,name);
    assert.deepEqual(state(a.state),state(c.state),name);
    assert.deepEqual(state(b.state),state(c.state),name);
    const outside=['village','outside','return'].includes(name);
    if (mobile) {
      assert.equal(b.hash,c.hash,profile+' '+name);
      if (outside || profile==='pc') assert.deepEqual(b.state,c.state,name);
      else assert.ok(c.state.triangles <= b.state.triangles, name);
    } else if(outside){
      assert.equal(a.hash,c.hash,name);assert.equal(b.hash,c.hash,name);
      assert.deepEqual(a.state,c.state,name);
    } else {
      assert.notEqual(a.hash,c.hash,name);assert.notEqual(b.hash,c.hash,name);
    }
    assert.equal(c.weight,outside?0:name==='edge'?.5:1,name);
    console.log(profile,name,b.state.calls,c.state.calls,b.state.triangles,c.state.triangles);
  }
}
const runs=process.env.PROFILE?[process.env.PROFILE]:mobile?Object.keys(profiles):['pc','phone'];
(async()=>{
  if (stage!=='compare') {
    const b=await B.launch(process.env.QA_CHROMIUM);
    try {
      await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
      for(const tag of stage?[stage]:Object.keys(pages)) {
        for(const profile of runs)await sample(b,profile,tag);
      }
    } finally {await b.close();server.close()}
  }
  if (!stage || stage==='compare') {runs.forEach(compare)}
})().catch(e=>{console.error(e);process.exitCode=1});
