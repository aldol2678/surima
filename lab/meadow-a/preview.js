// 비교 페이지에서만 불러온다. /a.html, /base.html은 수정하지 않은 단일 파일이다.
(() => {
  const spots = [
    ['노을 개울', -12, 112, 1.96, -0.05],
    ['여우 야영지', -2, 100, -1.57, -0.09],
    ['망루 길', 1, 99, 3, -0.04],
  ];
  const style = document.createElement('style');
  style.textContent = `
    body.lookbook > :not(#game-canvas):not(#lookbook){display:none!important}
    body.lookbook #game-canvas{display:block!important;visibility:visible!important;pointer-events:none}
    #lookbook{position:fixed;z-index:2147483646;inset:0;display:grid;align-content:end;justify-content:center;justify-items:center;
      background:linear-gradient(transparent 74%,#10152177);padding-bottom:max(12px,env(safe-area-inset-bottom));pointer-events:all;
      color:#fff2cd;font:600 13px/1.4 system-ui,sans-serif;text-shadow:0 1px 4px #121827}
    #lookbook p{margin:0 0 6px;background:#10192de0;padding:4px 12px;border-radius:16px}
    #lookbook nav{display:flex;align-items:center;gap:3px;background:#10192df5;padding:5px;border:1px solid #efc57580;border-radius:15px}
    #lookbook button{appearance:none;margin:0;min-width:46px;width:auto;height:auto;min-height:42px;
      padding:4px clamp(7px,2vw,16px);box-shadow:none;border:0;border-radius:10px;background:transparent;
      color:#f8f3e0;font:bold 14px system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
    #lookbook button[aria-pressed=true]{color:#221d29;background:#ffdb89}
    #lookbook button:focus-visible{outline:2px solid #9cdbff}
    #lookbook #play-here{color:#8beadf}
    #lookbook button:disabled{opacity:.5}
    @media(max-height:440px){#lookbook{padding-bottom:4px}#lookbook p{display:none}#lookbook button{min-height:34px}}
  `;
  document.head.append(style);
  const bar = document.createElement('aside');
  bar.id = 'lookbook';
  bar.innerHTML = '<p role="status">해 지는 들녘을 불러오는 중…</p><nav aria-label="풍경 비교"><button id="old-look" disabled>기존</button><button id="new-look" disabled>A안</button><button id="next-view" disabled>다음 풍경 ›</button><button id="play-here" disabled>여기서 플레이</button></nav>';
  const buttons = bar.querySelectorAll('button');
  const [old, next, cycle, play] = buttons;
  const status = bar.querySelector('p');
  document.body.append(bar);
  document.body.classList.add('lookbook');
  let index = 0;
  function choose(enabled) {
    FieldLand.meadowEnabled = enabled;
    preStartDirty = true;  // 비교 중에는 전환할 때만 다시 그린다.
    old.setAttribute('aria-pressed', String(!enabled));
    next.setAttribute('aria-pressed', String(enabled));
    status.textContent = '해 지는 들녘  ·  ' + spots[index][0] + '  ' + (index + 1) + '/3';
  }
  function go(i) {
    index = i;
    const [,x,z,yaw,pitch] = spots[i];
    player.pos.set(x, FieldView.low(x,z)+1.7, z);
    player.vel.set(0,0,0);
    player.yaw = yaw;
    player.pitch = pitch;
    FieldView.camera(0);
    FieldView.frame(1/60,1/60);
    choose(FieldLand.meadowEnabled);
  }
  old.onclick = () => choose(false);
  next.onclick = () => choose(true);
  cycle.onclick = () => go((index+1)%spots.length);
  play.onclick = () => {
    document.body.classList.remove('lookbook');
    style.remove();
    bar.remove();
    started = true;
    beginPlay();
  };
  function setup() {
    if (!physReady) return;
    clearInterval(timer);
    try {
      if (!FieldView.enter()) throw Error('field');
      startOverlay.classList.add('hidden');
      started = false;
      FieldView.air.hold('clear');
      go(0);
      for (const button of buttons) button.disabled = false;
    } catch (e) {
      console.error(e);
      status.innerHTML = '<a style="color:white" href="/a.html">게임 시작 화면으로 열기</a>';
    }
  }
  const timer = setInterval(setup,100);
  setup();
})();
