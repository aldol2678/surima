/* 시험판에만 들어가는 부분. trial.mts가 본편의 맨 끝에 붙인다 */
(() => {
  'use strict';
  const T = window.giantTrial, NAMES = ['giantBody', 'giantHead', 'giantArm', 'giantFist', 'giantLeg', 'giantLeg'], V = FieldView;
  let made = null, fail = '', now = true, slots = null, was = [], ids = {};
  try { made = (/*READ*/)(Uint8Array.from(atob('/*GLB*/'), (c) => c.charCodeAt(0)).buffer); for (const n of NAMES) if (!made[n]) throw Error(n); } catch (e) { made = null; now = false; fail = '블렌더 모양을 읽지 못함'; console.error(e); }

  /* 새 모양을 사냥감 묶음에 더하고, 거인의 여섯 자리가 어느 모양을 가리킬지만 바꾼다. 자세와 빛과 그리기 횟수는 그대로다 */
  function join() {
    if (slots || !made) return; const b = V.set.beasts, g = b.geometry, G = Object.values(made), sum = (f) => G.reduce((n, q) => n + f(q), 0);
    slots = [...V.set.free.giant, ...[...V.views.values()].filter((v) => v.f.kind === 'giant').map((v) => v.slot)]; was = slots.map((s) => s.map((i) => b.getGeometryIdAt(i)));
    b.setGeometrySize(g.attributes.position.count + sum((q) => q.attributes.position.count), g.index.count + sum((q) => q.index.count)); for (const n in made) ids[n] = b.addGeometry(made[n]);
  }
  function wear() { if (slots) slots.forEach((s, k) => s.forEach((slot, i) => V.set.beasts.setGeometryIdAt(slot, now ? ids[NAMES[i]] : was[k][i]))); label(); }
  /* 도감의 그림도 고른 거인으로. 본편은 그림을 이름으로 한 번만 그려 두므로, 두 거인의 이름을 다르게 준다 */
  const shapes = FieldLand.foeShapes, art = V.beastArt;
  FieldLand.foeShapes = () => { const S = shapes(); if (V.set && V.set.beasts && made) for (const n in made) { const old = S[n].build.bind(S[n]); S[n].build = () => now ? made[n].clone() : old(); } return S; };
  V.beastArt = (kind, known) => art(kind, kind === 'giant' && now ? (known ? 1 : 0) : known);

  /** 거인 앞에서 시작한다. 이겼던 기록과 등장을 본 기록을 지워, 등장과 승리를 늘 온전히 보여 준다 */
  T.enter = () => {
    const book = Journey.pack(); book[3] = ['skip', '', 0]; Journey.load(book); const s = Journey.save(); if (s.foes) delete s.foes.giant; localStorage.removeItem('wizard-sandbox:giant:v1');
    if (!V.enter()) return false; join(); wear(); const f = V.field.boss, x = f.hx, z = f.hz - 24; placeAt({ x, z, yaw: Math.PI, pitch: 0 }); player.pos.y = 1.7 + FieldRules.groundY(x, z); V.camera(0); return true;
  };
  let total = 0; const after = (n, f) => { const goal = total + n, look = () => total >= goal ? f() : setTimeout(look, 30); look(); }; // 게임이 n장을 그린 뒤에
  const again = () => { leaveInvasion(); enterField(); };
  function win() {
    const d = V.field, f = d && d.boss; if (!f || f.dead || d.rested === f || d.phase !== 'play') return; if (d.scene) { if (d.scene.kind !== 'rise') return; V.skip(); after(3, win); return; }
    if (Math.hypot(f.x - player.pos.x, f.z - player.pos.z) > 14) { const x = f.x + Math.sin(f.face) * 10, z = f.z + Math.cos(f.face) * 10; placeAt({ x, z, yaw: f.face, pitch: 0 }); player.pos.y = 1.7 + FieldRules.groundY(x, z); after(3, win); return; } // 옮긴 그 순간에 이기면 게임은 주인공이 자리를 떴다고 보고 장면을 접는다
    Object.assign(f, { act: 'chase', t: 0, hold: false, hp: 1 }); run.wound(f, 9, 'spell', 0, 0, 0);
  }

  const css = document.createElement('style'), box = document.createElement('div'), key = (k) => IS_TOUCH ? '' : ' <kbd>' + k + '</kbd>';
  css.textContent = `#sr-transfer { display: none !important; } #giant-trial { position: fixed; z-index: 19; right: calc(8px + env(safe-area-inset-right)); top: 36%; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; font: 700 13px/1.2 "Noto Sans KR", system-ui, sans-serif; touch-action: manipulation; }
    body:not(.playing) #giant-trial { display: none; } #giant-trial button { font: inherit; min-height: 40px; padding: 6px 12px; color: #ffedc3; background: #241920e6; border: 1px solid #edc578; border-radius: 9px; cursor: pointer; } #giant-trial [data-do=swap] { background: #2f4a1ee6; } #giant-trial small { display: block; font-size: 11px; font-weight: 500; color: #d9cda8; margin-top: 2px; } #giant-trial kbd { font: inherit; opacity: .7; }
    @media (orientation: portrait) and (max-height: 640px) { #giant-trial { right: auto; left: calc(8px + env(safe-area-inset-left)); top: 40%; align-items: flex-start; } } /* 작은 폰에서는 주문 단추를 피해 왼쪽에 */
    #giant-trial:not(.open) .more { display: none; } #giant-trial [data-do=more] { min-width: 40px; min-height: 32px; padding: 2px 10px; } @media (max-height: 480px) { body:not(.field-scene) #giant-trial { top: auto; bottom: calc(8px + env(safe-area-inset-bottom)); right: auto; left: 43%; transform: translateX(-50%); flex-direction: row-reverse; align-items: flex-end; } }`;
  box.id = 'giant-trial'; box.innerHTML = `<button type="button" data-do="swap"></button><button type="button" data-do="more" aria-label="시험 단추 더 보기">⋯</button><button type="button" class="more" data-do="again">처음부터 다시${key('F4')}</button><button type="button" class="more" data-do="win">바로 이기기${key('F9')}</button>`;
  document.head.append(css); document.body.append(box); const main = box.querySelector('[data-do=swap]'); let shown = 0, rate = '';
  function label() { main.innerHTML = '거인: <b>' + (now ? '블렌더' : '지금') + '</b>' + key('F2') + '<small>' + (fail || (rate ? '초당 ' + rate + '장' : '눌러서 바꾸기')) + '</small>'; }
  const DO = { swap: () => { if (made) { now = !now; rate = ''; shown = 0; wear(); } }, more: () => box.classList.toggle('open'), again, win };
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchstart', 'touchend', 'click']) box.addEventListener(t, (e) => { e.stopPropagation(); const b = t === 'click' && e.target.closest('button'); if (b) { b.blur(); DO[b.dataset.do](); } }); // 장면을 건너뛰거나 마법이 나가지 않게 여기서 멈춘다
  window.addEventListener('keydown', (e) => { const k = { F2: 'swap', F4: 'again', F9: 'win' }[e.code]; if (!k || e.repeat || !V.on || !document.body.classList.contains('playing')) return; e.preventDefault(); e.stopImmediatePropagation(); DO[k](); }, true);
  /* 실제로 그린 장수를 2초마다 적는다 */
  const draw = renderer.render; renderer.render = function (s, c) { if (s === scene && c === camera) { shown++; total++; } return draw.apply(this, arguments); }; let t0 = performance.now(); setInterval(() => { const t = performance.now(), n = shown / (t - t0) * 1000; t0 = t; shown = 0; if (n > 0 && isFinite(n) && V.on) { rate = n.toFixed(0); label(); } }, 2000);
  Object.assign(T, { swap: DO.swap, again, win }); Object.defineProperties(T, { now: { get: () => now }, slots: { get: () => slots } }); label();
})();
