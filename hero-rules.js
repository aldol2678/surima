/* 주인공의 규칙: 화면마다 다른 카메라 자리, 떨어지는 탄을 조준점에 맞히는 각도, 몸이 향하는 쪽.
 * 그리는 것은 hero-view.js, 움직임과 소리의 원본은 hero-motion.js에 있다. 화면 없이 도는 셈만 둔다 (시험: docs/hero.test.mts).
 */
(function (root, make) { const api = make(); if (typeof module === 'object' && module.exports) module.exports = api; else root.HeroRules = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

  /* ---------------- 카메라. 거리 m, 위아래 시야각 도. side: 주인공을 왼쪽으로 비켜 세우는 정도 (화면 너비의 몫), up: 가슴 위로 띄우는 높이 ---------------- */
  const VIEWS = [ // 너비 ÷ 높이 순서. 사이의 화면은 이어서 셈한다
    { at: 0.6, dist: 8.5, fight: 10, fov: 78, side: 0.07, up: 1.55 }, // 폰 세로
    { at: 1.3, dist: 5.4, fight: 6.6, fov: 56, side: 0.13, up: 0.5 },
    { at: 16 / 9, dist: 5, fight: 6.2, fov: 50, side: 0.15, up: 0.42 }, // PC
    { at: 2.1, dist: 5, fight: 6.2, fov: 44, side: 1 / 6, up: 0.36 }, // 폰 가로
  ];
  function viewOf(aspect) {
    let i = 0; while (i < VIEWS.length - 2 && aspect > VIEWS[i + 1].at) i++; const a = VIEWS[i], b = VIEWS[i + 1], t = clamp((aspect - a.at) / (b.at - a.at), 0, 1), o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o;
  }
  const HAT = 1.95, SINK = -0.42, LIFT = 3, WIDEN = 0.3; // 깊은 구덩이의 벽을 등졌을 때: 모자의 높이, 모자가 내려가도 되는 화면의 자리(-1이 맨 아래), 가장 높이 띄우는 높이, 좁은 만큼 시야를 넓히는 정도(90도까지 남은 것의 몫)
  const PIVOT = 1.35, NEAR = 2.3, RISE = 1.5; // 카메라가 도는 가운데(가슴)의 높이, 이보다 당겨지면 몸이 성글어진다, 땅에 놓는 마법을 겨눌 때 올라가는 높이
  const half = (v, aspect) => Math.tan(v.fov * RAD / 2) * aspect; // 1 m 앞에서 보이는 폭의 절반
  const widthAhead = (aspect, ahead, fight) => { const v = viewOf(aspect); return 2 * ((fight ? v.fight : v.dist) + ahead) * half(v, aspect); };
  const sideOf = (v, aspect, dist) => 2 * v.side * half(v, aspect) * dist;

  /* ---------------- 조준: (x, y, z)만큼 떨어진 곳을 지나게 쏘는 방향 (길이 1). 낮은 쪽 길을 고른다 ----------------
     처음 속도는 방향 × speed에 위로 up을 더한 것이다 (index.html의 FORM.bolt). 본편의 탄은 먼저 빨라지고(vel) 나서 움직이므로 떨어진 길이는 g·t·(t + dt) / 2이다 */
  function loft(x, y, z, fly, dt) {
    const { speed, grav: g, up } = fly;
    const far = Math.hypot(x, z), h = dt === undefined ? 1 / 60 : dt; let t = Math.max(1e-4, Math.hypot(x, y, z) / speed);
    for (let i = 0; i < 12; i++) { const vy = y / t + g * (t + h) / 2 - up, s = Math.hypot(far / t, vy); if (!(s < 1e6)) break; const k = s / speed; t *= clamp(k, 0.5, 1.6); if (Math.abs(k - 1) < 1e-6) break; }
    const vy = y / t + g * (t + h) / 2 - up, s = Math.hypot(far / t, vy); if (!(Math.abs(s / speed - 1) < 0.02)) { if (far < 1e-4) return { x: 0, y: y < 0 ? -1 : 1, z: 0, t: Infinity }; const l = far; return { x: x / l * Math.SQRT1_2, y: Math.SQRT1_2, z: z / l * Math.SQRT1_2, t: Infinity }; } // 닿지 않는 거리: 가장 멀리 나가는 각도
    return { x: x / t / s, y: vy / s, z: z / t / s, t };
  }
  const FLY = { light: { speed: 44, grav: 2.5, up: 0 }, heavy: { speed: 33, grav: 8, up: 1.4 } }; // index.html의 FORM.bolt와 같아야 한다

  /* ---------------- 몸이 향하는 쪽: 겨눌 때는 조준한 쪽을 보고 옆걸음, 아니면 가는 쪽을 본다 ----------------
     a: 조준한 쪽에서 가는 쪽까지의 각도. 앞·옆·뒤의 몫과 아랫몸을 트는 각도를 돌려준다 */
  function gait(a) {
    a = wrap(a); const c = Math.cos(a), s = Math.sin(a), f = Math.max(0, c) ** 2, b = Math.max(0, -c) ** 2, w = s * s; // 앞이나 뒤로 비스듬하면 허리를 틀어 앞걸음이나 뒷걸음을 더 쓴다
    const front = c >= -0.26, lean = front ? a : wrap(a - Math.PI), twist = lean * 0.55 * Math.min(1, (f + b) * 1.6), k = Math.min(1, (f + b) * 1.35);
    return { run: front ? k : 0, back: front ? 0 : k, left: (1 - k) * (s < 0 ? 0 : 1), right: (1 - k) * (s < 0 ? 1 : 0), twist, w };
  }
  const near = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt)), nearAngle = (from, to, rate, dt) => from + wrap(to - from) * (1 - Math.exp(-rate * dt));

  /* ---------------- 옷 색 ---------------- */
  const DYES = { // 로브, 망토, 테두리 (선형 값)
    night: { name: '남색', robe: [0.028, 0.05, 0.215], cape: [0.016, 0.025, 0.115], trim: [0.58, 0.31, 0.065] },
    wine: { name: '진홍', robe: [0.25, 0.018, 0.03], cape: [0.11, 0.009, 0.018], trim: [0.58, 0.33, 0.08] },
    moss: { name: '숲색', robe: [0.022, 0.125, 0.048], cape: [0.011, 0.058, 0.027], trim: [0.55, 0.36, 0.09] },
    violet: { name: '보라', robe: [0.12, 0.028, 0.255], cape: [0.054, 0.013, 0.12], trim: [0.46, 0.43, 0.54] },
    ash: { name: '잿빛', robe: [0.135, 0.135, 0.15], cape: [0.05, 0.05, 0.062], trim: [0.5, 0.13, 0.035] },
    cream: { name: '흰색', robe: [0.5, 0.43, 0.32], cape: [0.23, 0.045, 0.03], trim: [0.52, 0.28, 0.065] },
  };
  const cleanDye = (k) => Object.prototype.hasOwnProperty.call(DYES, k) ? k : 'night';

  return { VIEWS, PIVOT, NEAR, RISE, HAT, SINK, LIFT, WIDEN, FLY, DYES, clamp, mix, soft, wrap, near, nearAngle, viewOf, half, widthAhead, sideOf, loft, gait, cleanDye };
});
