// 고정 게임 틱, 실제 터치·AudioContext·HTTP. 음질 청취나 로딩 시간 비교는 하지 않는다.
import assert from 'node:assert/strict';
import { audioPage } from './focus.mjs';
import { inputs } from './browser.mjs';
import { release, serve } from './http.mjs';
import { manifest, save, wait, web } from './controlled.mjs';

const requests = s => s.log.filter(n=>/^assets\/(music|sounds)\//.test(n));
const sounds = ['cast_projectile','cast_blade','impact_fire','impact_water','impact_wind','impact_earth'];

async function play(muted) {
  const delayed=[];
  let hold=true;
  const s=await serve(release(web), {fault({name,file,res}) {
    if (!hold || !/^assets\/(music|sounds)\//.test(name)) return;
    delayed.push(()=>{res.writeHead(200,file.headers); res.end(file.body);});
    return true;
  }});
  try {return await audioPage(s,p=>exercise(p,s,muted,()=>{
    hold=false;
    delayed.forEach(complete=>complete());
  }));} finally {s.close();}
}

async function exercise(p,s,muted,deliver) {
  const cdp=await p.context().newCDPSession(p);
  const started=[];
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent',({request})=>{
    const path=new URL(request.url).pathname.slice(1);
    if(/^assets\/(music|sounds)\//.test(path)) started.push(path);
  });
  const controls=inputs(p,cdp,'touch');
  const r={muted};
  try {
    r.title=await p.evaluate(mute=>{
      window.AudioContext=window.realAudio;
      window.bgm=[]; window.visibility=[];
      document.addEventListener('visibilitychange',e=>visibility.push([document.hidden,e.isTrusted]));
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args) {
        // 바람 등 환경 합성음도 loop를 쓴다. 음악 모듈의 장면별 반복 구간만 센다.
        if(this.loop && this.loopEnd-this.loopStart>40) {
          const song={at:AC.currentTime,offset:args[1],duration:this.loopEnd-this.loopStart};
          bgm.push(song);
          this.addEventListener('ended',()=>{song.end=AC.currentTime;});
        }
        return start.apply(this,args);
      };
      Settings.set('sound.mute',mute);
      document.getElementById('field-btn').addEventListener('click',e=>{
        window.tapped = e.isTrusted && navigator.userActivation.hasBeenActive;
      });
      interval(stepMusic,250);
      return {context:!!AC, mute:Settings.get('sound.mute')};
    },muted);
    assert.deepEqual(r.title,{context:false,mute:muted});
    assert.deepEqual(requests(s),[]);
    await controls.tap('#field-btn');
    await p.evaluate(()=>__T.frames(3));
    await wait(p,()=>playing && AC?.state==='running');
    r.start=await p.evaluate(()=>({tapped,state:AC.state,music:Music.playing(),gain:Settings.out(AC).gain.value,z:player.pos.z}));
    assert(r.start.tapped && r.start.state==='running' && r.start.music===null);
    assert.equal(r.start.gain===0,muted);
    await controls.walk();
    await p.evaluate(()=>__T.frames(10));
    await controls.stop();
    await controls.cast();
    r.early=await p.evaluate(()=>{
      __T.frames(5);
      return {z:player.pos.z,mana,loading:!SpellSfx.ready('cast_projectile',AC),song:Music.playing()};
    });
    assert(r.early.z!==r.start.z && r.early.mana<100 && r.early.loading && !r.early.song);
    await p.evaluate(()=>stepMusic());
    await p.waitForTimeout(600);
    // HTTP/1.1에서 응답을 붙들면 일곱 번째 요청이 Chromium의 연결 대기열에 남을 수 있다.
    // 최초 요청 개수는 브라우저에서 세고, 해제 후 실제 서버 수신 목록까지 대조한다.
    r.serverBefore=requests(s).length;
    r.before=started.length;
    if(muted) {
      assert.equal(r.before,0);
      await p.evaluate(()=>{Settings.set('sound.mute',false);stepMusic();});
    } else assert.equal(r.before,7);
    deliver();
    await p.waitForFunction(names=>names.every(n=>SpellSfx.ready(n,AC)) && Music.playing()==='field',sounds,{polling:50});
    r.loaded=requests(s);
    assert.deepEqual(started.slice().sort(),r.loaded.slice().sort());
    assert.deepEqual(r.loaded.slice().sort(),[...sounds.map(n=>manifest.sounds[n]),manifest.music['music/field-loop-64.ogg']].sort());
    r.normal=await p.evaluate(()=>{
      window.oldSong=Music.source();
      __T.frames(120);
      return {music:Settings.music(),gain:Settings.out(AC).gain.value,song:Music.playing(),loop:Music.source().loop};
    });
    assert(r.normal.gain>0 && r.normal.loop && r.normal.music>0);
    await controls.cast();
    r.voices=await p.evaluate(()=>SpellSfx.playing());
    assert(r.voices.includes('cast_projectile'));
    await p.evaluate(()=>{Settings.set('sound.sfx',20); Settings.set('sound.music',20); stepMusic();});
    await wait(p,()=>Settings.out(AC).gain.value < 0.2);
    r.quiet=await p.evaluate(()=>({music:Settings.music(),gain:Settings.out(AC).gain.value,same:oldSong===Music.source()}));
    assert(r.quiet.same && r.quiet.gain<r.normal.gain && r.quiet.music<r.normal.music);
    if (process.env.QA_FREEZE === '1') {
      // 헤드리스에서는 창 전환 대신 Chromium의 숨김·동결과 포커스 에뮬레이션에 의한 복귀를 요청한다.
      const lifecycle=await p.context().newCDPSession(p);
      await p.evaluate(()=>document.addEventListener('visibilitychange',()=>{
        if (document.hidden)window.atFreeze={hidden:document.hidden,music:Music.playing(),state:AC.state,time:AC.currentTime};
      }));
      await lifecycle.send('Page.setWebLifecycleState',{state:'frozen'});
      await p.waitForTimeout(1000);
      await lifecycle.send('Page.setWebLifecycleState',{state:'active'});
      await lifecycle.send('Emulation.setFocusEmulationEnabled',{enabled:true});
      await p.bringToFront();
      r.hidden=await p.evaluate(()=>window.atFreeze);
      assert(r.hidden?.hidden && r.hidden.music===null);
    } else {
      // 별도 탭이 전면에 오면 Chromium이 보낸 visibilitychange로 중단하고 같은 곡에서 이어간다.
      const other=await p.context().newPage();
      await other.bringToFront();
      await p.waitForTimeout(1000);
      r.hidden=await p.evaluate(()=>({hidden:document.hidden, music:Music.playing(),state:AC.state,bgm,visibility,time:AC.currentTime}));
      assert(r.hidden.hidden && r.hidden.music===null);
      await p.bringToFront();
      await other.close();
    }
    await wait(p,()=>!document.hidden && Music.playing()==='field' && bgm[0]?.end>0);
    const prev=await p.evaluate(()=>player.pos.z);
    await controls.walk();
    await p.evaluate(()=>__T.frames(8));
    await controls.stop();
    r.back=await p.evaluate(()=>({
      state:AC.state, changed:oldSong!==Music.source(),playing,z:player.pos.z,hidden:document.hidden,bgm,visibility
    }));
    assert(r.back.state==='running' && r.back.changed && r.back.playing && r.back.z!==prev && !r.back.hidden);
    assert.deepEqual(r.back.visibility,[[true,true],[false,true]]);
    assert.equal(r.back.bgm.length,2);
    assert(r.back.bgm[0].end<=r.back.bgm[1].at && r.back.bgm[1].offset>r.back.bgm[0].offset);
    assert.deepEqual(requests(s),r.loaded);
    r.logs=p.logs;
    assert.deepEqual(r.logs,[]);
    return r;
  } finally {
    save((process.env.QA_FREEZE==='1'?'freeze-':'audio-')+(muted?'muted':'on')+'.json',r);
  }
}
for (const muted of [true,false]) {
  const r=await play(muted);
  console.log('PASS',muted?'muted':'on','before',r.before,'loaded',r.loaded.length,'loops',r.back.bgm.length);
}
