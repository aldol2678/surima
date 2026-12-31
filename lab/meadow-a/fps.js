// 프리뷰의 /fps 전용. 각 차례마다 한 버전만 로드해 WebGL 컨텍스트를 공유하지 않는다.
// 실제 게임 루프의 renderer.render 직후 Stage.drawn에서만 센다. RAF 호출 수와 분리한다.
(() => {
  const params = new URLSearchParams(location.search);
  const order = params.get('order') === 'baab' ? 'baab' : 'abba';
  const step = Number(params.get('step') || 0);
  const build = document.currentScript.dataset.build;
  const key = 'meadow.fps.v1.' + order;
  const shots = [
    ['여우 들녘',9,106,-1.24,.065],
    ['개울가 나무',9,109,-2.61,.036],
    ['솔숲 절벽',-12,98,.79,.045]
  ];
  const duration = 5000;
  const style = document.createElement('style');
  style.textContent = `
    #meter{position:fixed;z-index:2147483647;top:max(10px,env(safe-area-inset-top));left:4%;right:4%;margin:auto;
      max-width:620px;box-sizing:border-box;padding:12px 14px;border-radius:14px;color:#fff4d1;
      font:600 14px/1.55 system-ui,sans-serif;background:#101a2bf0;pointer-events:none}
    #meter.done{pointer-events:auto;max-height:80vh;overflow:auto}
    #meter a{color:#95e2d0}#meter table{width:100%;text-align:right;border-collapse:collapse;margin:12px 0}
    #meter td,#meter th{padding:5px 2px;border-bottom:1px solid #ffffff29}
    #meter small{color:#ccdae8}#meter pre{font-size:11px;white-space:pre-wrap;word-break:break-all;user-select:text}
  `;
  document.head.append(style);
  const meter = document.createElement('aside');
  meter.id = 'meter';
  document.body.append(meter);
  function show(message) {
    meter.innerHTML = '<div id="readout"></div>';
    meter.firstChild.textContent = message;
  }
  let stopped = false;
  function stop() {
    stopped = true;
    playing = started = false;
    meter.classList.add('done');
  }
  function fail(reason) {
    if (stopped) return;
    stop();
    show('중단 · '+reason);
    meter.insertAdjacentHTML('beforeend','<a href="/fps">처음부터 다시 측정</a>');
  }
  window.addEventListener('error', e=>fail(e.message || '실행 오류'));
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) fail('측정 중 화면이 가려졌어요.'); });
  canvas.addEventListener('webglcontextlost',()=>fail('WebGL 연결 끊김'));
  const label = build==='a' ? '최적화 전' : '최적화 후';
  show('모바일 비교 '+(step+1)+'/4 · '+label+' 준비 중');
  const round = v=>Math.round(v*100)/100;
  function finish(runs) {
    stop();
    sessionStorage.removeItem(key);
    const rows = runs.flatMap(run=>[45,60].map(cap=>{
      const parts=run.samples.filter(s=>s.cap===cap);
      const fps=1000*parts.reduce((a,x)=>a+x.n,0)/parts.reduce((a,x)=>a+x.ms,0);
      return '<tr><td>'+(run.build==='a'?'전':'후')+'</td><td>'+cap+'</td><td>'+fps.toFixed(1)+'</td><td>'+parts.reduce((a,x)=>a+x.over50,0)+'</td></tr>';
    }));
    meter.innerHTML = '<b>해 지는 들녘 · 실측 완료</b><table><thead><tr><th>최적화</th><th>상한</th><th>FPS</th><th>50ms 초과</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
      '<small>보통 화질 · 표의 한 줄은 3개 시점에서 각각 5초씩 측정한 결과예요. 45는 기본 설정이에요.</small><p><a href="/">들녘으로 돌아가기</a></p><details open><summary>측정 기록</summary><pre id="readout"></pre></details>';
    document.querySelector('#readout').textContent=JSON.stringify(runs);
  }
  let lastDraw = performance.now();
  function start() {
    if (!IS_TOUCH) throw Error('터치 기기의 웹 브라우저에서 열어 주세요.');
    if (document.hidden || build !== order[step]) throw Error('측정 순서와 화면 상태 확인 필요');
    const runs = step ? JSON.parse(sessionStorage.getItem(key)) : [];
    if (runs?.length !== step || !runs.every((r,i)=>r.build===order[i])) throw Error('이전 측정 기록 없음');
    Object.assign(gfx, GFX_PRESETS.medium, {preset:'medium'});
    applyGraphics();
    Math.random = FieldRules.rng(11);
    if (!FieldView.enter()) throw Error('들녘 진입 실패');
    FieldView.air.hold('clear');
    started = playing = true;
    mobilePaused = false;
    document.body.classList.add('playing');
    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    const run = {build, w:canvas.width, h:canvas.height, samples:[]};
    let phase = 0, warmUntil = 0, begin = 0, last = 0;
    let intervals, calls, triangles, cpu, yaw;
    // 양쪽 빌드 모두 기본 상한 먼저 1회, 높은 상한 먼저 1회.
    const caps = step<2 ? [45,60] : [60,45];
    function place() {
      const [name,x,z,angle,pitch] = shots[phase%3];
      gfx.fpsCap=caps[Math.floor(phase/3)];
      yaw=angle;
      player.pos.set(x,FieldView.low(x,z)+1.7,z);
      player.vel.set(0,0,0);
      player.yaw=angle;player.pitch=pitch;
      FieldView.camera(0);
      intervals=[];calls=triangles=cpu=begin=last=warmUntil=0;
      show((step+1)+'/4 · '+label+' · '+name+' · '+gfx.fpsCap+' 상한');
    }
    place();
    const drawn = FieldView.drawn;
    FieldView.drawn = (ts,update,render)=>{
      drawn(ts,update,render);
      if (stopped) return;
      const now = performance.now();
      lastDraw = now;
      if (!warmUntil) warmUntil = now + (phase===0 ? 3500 : 1200);
      if (now < warmUntil) return;
      if (run.w!==canvas.width || run.h!==canvas.height || !playing || FieldLand.U.uRidge.value<.99 ||
          FieldView.field.phase!=='play' || errorBox.textContent) return fail('화면 크기 또는 플레이 상태 변경');
      if (!begin) { begin=last=now; return; }
      intervals.push(now-last);last=now;
      calls+=renderer.info.render.calls;
      triangles+=renderer.info.render.triangles;
      cpu+=update+render;
      const ms=now-begin;
      player.yaw=yaw+.22*Math.sin(ms/duration*Math.PI*2);
      if (ms<duration) return;
      const n=intervals.length;
      intervals.sort((a,b)=>a-b);
      if (renderer.getContext().getError()) return fail('WebGL 오류');
      run.samples.push({shot:phase%3,cap:gfx.fpsCap,n,ms:round(ms),p95:round(intervals[Math.ceil(n*.95)-1]),
        max:round(intervals[n-1]),over50:intervals.filter(d=>d>50).length,
        cpu:round(cpu/n),calls:round(calls/n),tris:Math.round(triangles/n)});
      if (++phase<6) return place();
      runs.push(run);
      if (runs.length===4) return finish(runs);
      stop();
      sessionStorage.setItem(key,JSON.stringify(runs));
      location.replace('/fps?order='+order+'&step='+(step+1));
    };
    lastDraw=performance.now();
    setInterval(()=>{ if (!stopped && performance.now()-lastDraw>15000) fail('그리기 응답 지연'); },1000);
  }
  const timer=setInterval(()=>{
    if (!physReady || stopped) return;
    clearInterval(timer);
    try { start(); } catch(e) { fail(e.message); }
  },100);
})();
