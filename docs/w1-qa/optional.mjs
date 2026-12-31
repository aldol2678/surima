// SHA-256과 MIME은 맞아도 WebP가 아닌 경우와, 불완전한 캐시에서의 재시도.
// 영구 오류(시트, 아이콘, 효과음)와 일시 오류(시트)를 같은 세션에서 재현한다.
import assert from 'node:assert/strict';
import { audioPage } from './focus.mjs';
import { inputs } from './browser.mjs';
import { entry, release, serve, sha } from './http.mjs';
import { manifest as m, save, sheetIdle, sheetState, wait, web } from './controlled.mjs';

const build = release(web), files=build.files;
const bytes=Buffer.from('invalid WebP with a valid digest');
const broken='assets/sheets/'+sha(bytes)+'.webp';
const old=m.sheets['fire-charge'][1], transient=m.sheets['fire-bolt'][1];
const html=files.get('index.html').raw.toString().replace(old,broken);
assert(html.includes(broken));
files.set('index.html',entry('index.html',Buffer.from(html)));
files.set(broken,entry(broken,bytes));
const icon=m.icons.fire, sound=m.sounds.cast_projectile;
const invalid=new Set([icon,sound,transient]);
const s=await serve(build, {fault({name,res,file}) {
  if(!invalid.has(name))return;
  if(name===transient)invalid.delete(name);
  res.writeHead(200,{...file.headers,'Content-Type':'text/html'});
  res.end(file.body);
  return true;
}});
const count=name=>s.log.filter(v=>v===name).length;
const result={};
try {
  await audioPage(s,async p=>{
    const controls=inputs(p,await p.context().newCDPSession(p),'touch');
    const notes=result.notes=[];
    p.on('console',m=>{if(m.type()==='info' && /대신|풀지 못/.test(m.text())) notes.push(m.text());});
    await p.evaluate(()=>{
      window.AudioContext=window.realAudio;
      window.badImages=0;
      const decode=HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode=function() {
        return decode.call(this).catch(e=>{badImages++;throw e;});
      };
      interval(stepMusic,250);
    });
    await controls.tap('#field-btn');
    await p.evaluate(()=>__T.frames(3));
    await wait(p,()=>playing && AC?.state==='running' && SpellSfx.ready('impact_fire',AC) && Music.playing()==='field');
    await sheetIdle(p);
    const first=await sheetState(p);
    assert.equal(first.errors,2);
    assert.equal(count(broken),1);
    assert.equal(count(transient),1);
    result.first=first.ready;
    await p.evaluate(()=>{__T.frames(100);syncLoadout();});
    await sheetIdle(p);
    const retry=await sheetState(p);
    result.second=retry.ready;
    assert.equal(retry.errors,3);
    assert.equal(retry.retries,2);
    assert.deepEqual(retry.missing,['fire-charge']);
    assert(retry.ready.includes('fire-bolt'));
    const z=await p.evaluate(()=>{__T.frames(120);for(let i=0;i<12;i++)syncLoadout();return player.pos.z;});
    await controls.walk();
    await p.evaluate(()=>__T.frames(10));
    await controls.stop();
    await controls.cast();
    result.play=await p.evaluate(()=>{
      __T.frames(5);
      return {badImages,missingIcon:!document.documentElement.style.getPropertyValue('--hud-icon-0'),
        sound:SpellSfx.ready('cast_projectile',AC),other:SpellSfx.ready('impact_fire',AC),
        song:Music.playing(),playing,mana,z:player.pos.z,error:document.getElementById('error-box').textContent};
    });
    const r=result.play;
    assert(r.badImages===2 && r.missingIcon && !r.sound && r.other && r.song==='field');
    assert(r.playing && !r.error && r.mana<100 && r.z!==z);
    result.attempts={image:count(broken),temporary:count(transient),icon:count(icon),sound:count(sound)};
    assert.deepEqual(result.attempts,{image:2,temporary:2,icon:1,sound:1});
    result.logs=p.logs;
    assert.deepEqual(result.logs,[]);
    console.log('PASS invalid decoded image, bad immutable cache, optional icon and sound, walk and cast');
  });
} finally {save('optional.json',result);s.close();}
