// Playwright addInitScript 전용. 빌드의 HTML 바이트, 실행 순서, 입력, 시계는 바꾸지 않는다.
export function observe({save, preset}) {
  if (preset) localStorage.setItem('wizard-sandbox:gfx:v1',JSON.stringify({v:1,preset}));
  if (save) {
    localStorage.setItem('wizard-sandbox:workshop:v1', JSON.stringify(save));
    localStorage.setItem('wizard-sandbox:journey:v1', JSON.stringify({v:1, guide:{state:'skip'}, foes:{fox:7}}));
  }
  const now = () => Math.round(performance.now() * 10) / 10;
  const m = window.w1 = {long:[], frames:[], compile:[], enters:0, clicks:0};
  const send = (event, data) => window.w1Signal(JSON.stringify({event, data}));
  new PerformanceObserver(batch => {
    for (const t of batch.getEntries()) m.long.push([Math.round(t.startTime),Math.round(t.duration)]);
  }).observe({type:'longtask', buffered:true});

  // 동일한 함수와 인자로 호출하고 반환값도 그대로 넘긴다.
  const wrap = (target, key, before, after) => {
    const fn = target[key];
    target[key] = function(...args) {
      const id = before?.(...args);
      const result = fn.apply(this, args);
      after?.(id);
      return result;
    };
  };
  const point = e => {
    const r = e.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};
  };
  const xy = () => [player.pos.x,player.pos.z];
  function ready(button) {
    m.physReady = physReady && now();
    m.button = now();
    m.label = button.textContent;
    button.addEventListener('click', e => {
      m.clicks++;
      m.click ??= now();
      m.trusted = e.isTrusted;
    }, true);
    wrap(FieldView, 'enter', () => {m.enters++; m.enter = now();}, () => {m.entered = now();});
    wrap(renderer, 'compile', () => now(), from => m.compile.push([from,now()]));
    wrap(window, 'beginPlay', () => {m.begin = now();});
    wrap(window,'openShop', () => {m.shopOpen ??= now();});
    wrap(Music,'follow', null, () => {
      if (Music.playing()==='field') m.fieldMusic ??= now();
      if (Music.playing()==='workshop') m.shopMusic ??= now();
    });
    wrap(window, 'stepPlayer', null, () => {
      if (m.input && !m.applied && Math.hypot(player.pos.x-m.from[0],player.pos.z-m.from[1]) > 0.001) {
        m.applied = now();
        m.to = xy();
      }
    });
    function input(e) {
      if (!m.playing || m.input || !e.isTrusted) return;
      if (e.code !== 'KeyW' && !(e.type === 'pointermove' && e.pointerType === 'touch' && joyId !== null)) return;
      m.input = now();
      m.from = xy();
    }
    document.addEventListener('keydown', input, true);
    document.addEventListener('pointermove', input, true);
    document.addEventListener('pointerdown', e => {
      if (m.moved && e.isTrusted) m.castDown ??= now();
    }, true);
    wrap(window, 'release', () => {
      if (m.moved && !m.release) {m.release = now(); m.mana = mana;}
    });
    wrap(SurimaSheets,'launch', (fx,o) => {
      if (m.release && !m.launch) {m.launch = now(); m.effect = o.prop + '-' + o.form;}
    });
    wrap(SurimaSheets,'impact', () => {if (m.launch) m.impact ??= now();});
    wrap(renderer, 'render', (target,c) => target === scene && c === camera && rule.field, field => {
      if (!field) return;
      const t = now();
      m.render ??= t;
      m.frames.push(t);
      if (m.applied && !m.moved) {
        m.moved = t;
        m.seen = xy();
        m.hidden = document.hidden || !startOverlay.classList.contains('hidden');
        send('moved');
      }
      if (m.launch && !m.castRender) {
        m.castRender = t;
        m.spent = m.mana - mana;
        send('cast');
      }
      if (shop.open && shop.field && !m.workshop) {
        m.workshop = t;
        send('workshop');
      }
    });
    new MutationObserver((_,observer) => {
      if (!playing || !rule.field) return;
      observer.disconnect();
      m.playing = now();
      m.control = IS_TOUCH ? 'touch' : document.pointerLockElement===canvas ? 'locked' : freeMouse ? 'free' : 'other';
      send('playing', IS_TOUCH ? point(joyEl) : null);
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    send('button',point(button));
  }

  // initPhysics가 setPhysMode에서 physReady와 disabled를 같은 작업 안에서 바꾼다.
  const watcher = new MutationObserver(() => {
    const button = document.getElementById('field-btn');
    if (!button || button.disabled || !physReady) return;
    watcher.disconnect();
    ready(button);
  });
  watcher.observe(document,{subtree:true,attributes:true,attributeFilter:['disabled']});
}

export function sample() {
  const nav = performance.getEntriesByType('navigation')[0];
  const {textures,geometries} = renderer.info.memory;
  const report = SurimaSheets.report();
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    ...w1, end: Math.round(performance.now()),
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
    download: Math.round(nav.responseEnd), ttfb: Math.round(nav.responseStart),
    dom: Math.round(nav.domInteractive),
    navBytes: [nav.encodedBodySize, nav.transferSize],
    gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    audio: {state:AC?.state, mute:Settings.get('sound.mute'), music:Music.playing()},
    sheets: {cache:report.cache, loading:report.loading, faults:report.faults, errors:report.errors},
    memory:{heap:performance.memory.usedJSHeapSize, textures, geometries},
    error: document.getElementById('error-box').textContent,
    preset:gfx.preset, dpr:devicePixelRatio, size:[innerWidth,innerHeight],
    pixels:[canvas.width,canvas.height], save:shopSave().mats.stone
  };
}
