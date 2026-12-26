/* 던전 첫 방의 화면: 방을 짓고 빛을 굽는다, 조각과 떼를 묶어 그린다, 마법의 파편과 빛, 소리, 입장 연출, 화면 표시.
 * 규칙과 치수는 dungeon-rules.js, 벽 충돌은 Rust 코어(walls.rs)에 있다. 게임 본체(index.html)의 변수와 함수를 그대로 쓴다.
 * 자유·침략 모드의 난수를 건드리지 않도록, 방에 처음 들어갈 때까지 아무것도 만들지 않는다.
 * 그림과 소리는 모두 이 파일의 코드가 만든다. 가져온 파일은 없다.
 */
(function (root) {
  'use strict';
  const D = root.DungeonRules, R3 = D.ROOM, AL = D.ALTAR, PL = D.PILLAR;
  const view = { on: false };
  root.DungeonView = view;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hex = (h) => { const n = parseInt(h.slice(1), 16), f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; };
  // 방 모양은 언제나 같다: 정해진 씨앗
  let sd = 20261;
  const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const RND = () => Math.random(), fr = (a, b) => a + (b - a) * Math.random(); // 싸우는 동안의 효과

  /* ============================================================ 질감 (64×64 픽셀, 1 m = 16 픽셀) ============================================================ */
  const LAYER = { stone: 0, slab: 1, wood: 2, metal: 3, cloth: 4, crack: 5, fur: 6 }, RUNE = 10, EMBER = 11, EYE = 12, SHINE = 13;
  function makeTextures() {
    const S = 64, N = 7, data = new Uint8Array(S * S * N * 4);
    const put = (l, x, y, r, g, b) => { const i = (l * S * S + (y & 63) * S + (x & 63)) * 4; data[i] = clamp(r, 0, 255); data[i + 1] = clamp(g === undefined ? r : g, 0, 255); data[i + 2] = clamp(b === undefined ? r : b, 0, 255); data[i + 3] = 255; };
    const noise = (cell) => { const n = S / cell, g = Array.from({ length: n * n }, rnd); return (x, y) => g[(y / cell | 0) % n * n + (x / cell | 0) % n]; };
    const a = noise(8), b = noise(4), c = noise(2), d = noise(1), a2 = noise(16);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 118 + (a(x, y) - 0.5) * 34 + (b(x, y) - 0.5) * 34 + (c(x, y) - 0.5) * 30 + (d(x, y) - 0.5) * 20; if (d(y, x) > 0.965) v -= 46; if (c(y, x) > 0.94) v += 30;
      put(0, x, y, v, v * 0.985, v * (0.95 + a2(x, y) * 0.1));
      v = 120 + (a(y, x) - 0.5) * 26 + (b(x, y) - 0.5) * 20 + (d(x, y) - 0.5) * 22; if (d(y, x) > 0.98) v -= 40; put(1, x, y, v);
      const plank = y >> 3, g = noise.w || (noise.w = Array.from({ length: 8 * 64 }, rnd)); v = 112 + (g[plank * 64 + (x + plank * 13 & 63) >> 0] - 0.5) * 24 + ((y & 7) === 0 ? -58 : (y & 7) === 7 ? 18 : 0) + (rnd() - 0.5) * 22; put(2, x, y, v, v * 0.97, v * 0.92);
      v = 120 + (c(x, y) - 0.5) * 40 + ((x + y) % 11 === 0 ? 30 : 0) + (d(x, y) - 0.5) * 16; put(3, x, y, v);
      v = 116 + ((x ^ y) & 1 ? 8 : -8) + (a(x, y) - 0.5) * 30 + ((x & 15) < 2 ? -22 : 0); put(4, x, y, v);
      put(5, x, y, 0, 0, 0);
      v = 112 + (b(x, y) - 0.5) * 50 + (d(x, y) - 0.5) * 60; put(6, x, y, v, v * 0.96, v * 0.92);
    }
    // 금: r = 처음 생기는 금, g = 곧 무너질 때 더 생기는 금 (꺾인 선을 픽셀로 긋는다)
    const line = (ch, x, y, ang, len, forks, thin) => { for (let i = 0; i < len; i++) { ang += (rnd() - 0.5) * 0.9; x += Math.cos(ang); y += Math.sin(ang); if (x < 0 || y < 0 || x >= 64 || y >= 64) return; for (const [ox, oy] of thin ? [[0, 0], [1, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) data[(5 * S * S + ((y | 0) + oy & 63) * S + ((x | 0) + ox & 63)) * 4 + ch] = 255; if (forks && rnd() < 0.07) line(ch, x, y, ang + (rnd() < 0.5 ? 1 : -1), len * 0.5, 0, thin); } };
    line(0, 30, 2, 1.5, 66, 1, 1); line(0, 40, 34, 0.2, 26, 0, 1); line(1, 6, 10, 0.8, 60, 1, 1); line(1, 56, 40, 2.9, 40, 0, 1);
    const t = new THREE.DataArrayTexture(data, S, S, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }

  /* ============================================================ 재질: 돌·나무·털을 모두 이 셰이더 하나로 그린다
     움직이지 않는 방은 빛을 꼭짓점에 구워 두고(화로 넷의 몫을 따로 담아 하나씩 켜고 흔들 수 있다), 움직이는 것은 같은 빛을 꼭짓점마다 셈한다.
     마법의 빛 넷은 둘 다에 더한다. 그림자 지도·법선 지도·후처리는 쓰지 않는다. ============================================================ */
  const U = {
    uTex: { value: null }, uFire: { value: null }, uFireAt: { value: [] }, uMoon: { value: 1 }, uAmb: { value: null }, uL: { value: [] }, uLc: { value: [] },
    uRune: { value: 1 }, uTime: { value: 0 }, uFog: { value: null }, uCap: { value: 0 }, uDay: { value: 0 },
  };
  const SPREAD = 0.1; // 달빛이 1 m 내려올 때마다 넓어지는 폭
  const LIGHT = `
    uniform vec4 uFire; uniform vec3 uFireAt[4]; uniform float uMoon; uniform vec3 uAmb; uniform vec4 uL[4]; uniform vec3 uLc[4];
    const vec3 FIRE = vec3(1.0, 0.36, 0.085), MOON = vec3(0.36, 0.55, 1.0);
    vec3 roomLight(vec3 p, vec3 n) {
      vec3 c = vec3(0.0);
      for (int i = 0; i < 4; i++) { vec3 d = uFireAt[i] - p; float l = length(d), q = l / 2.6; c += FIRE * uFire[i] * (3.4 / (1.0 + q * q)) * max(0.0, 1.0 - l / 14.0) * (0.22 + 0.78 * max(0.0, dot(n, d / l))); }
      vec3 a = vec3(0.0, 2.2, ${AL.z.toFixed(1)}) - p; float l = length(a), k = max(0.0, 1.0 - l / 11.0), r = length(a.xz);
      c += MOON * uMoon * (k * k * 0.75 * (0.35 + 0.65 * max(0.0, dot(n, a / l))) + (1.0 - smoothstep(${(AL.hole + 0.6).toFixed(1)}, ${(AL.hole + 1.4).toFixed(1)}, r)) * (0.35 + 1.9 * max(0.0, n.y)));
      return c;
    }
    vec3 spellLight(vec3 p, vec3 n) {
      vec3 c = vec3(0.0);
      for (int i = 0; i < 4; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.001, k = max(0.0, 1.0 - l / uL[i].w); c += uLc[i] * k * k * (0.3 + 0.7 * max(0.0, dot(n, d / l))); }
      return c;
    }`;
  const VERT = `
    #include <batching_pars_vertex>
    ${LIGHT}
    uniform float uRune, uTime;
    #ifdef CUT
      uniform vec3 uTint; uniform float uLayer;
    #else
      attribute vec4 aT, aB; attribute vec2 aO;
    #endif
    #ifdef BAKED
      attribute vec4 aFire; attribute vec2 aMoon;
    #endif
    varying vec3 vTint, vLight, vW; varying vec4 vB, vX; varying vec2 vO; varying float vLayer;
    void main() {
      mat4 m = modelMatrix; vec3 inst = vec3(0.0, 0.0, 1.0);
      #ifdef USE_BATCHING
        float id = getIndirectIndex(gl_DrawID); m = modelMatrix * getBatchingMatrix(id); inst = getBatchingColor(id).rgb;
      #endif
      vec4 w = m * vec4(position, 1.0); vec3 n = normalize(mat3(m) * normal);
      #ifdef CUT
        vec3 an = abs(normal); vec2 q = an.y > 0.6 ? position.xz : an.x > an.z ? position.zy : position.xy;
        vTint = uTint; vLayer = uLayer; vB = vec4(q + 40.0, 99.0, 99.0); vO = vec2(0.0); float ly = uLayer;
      #else
        float ly = floor(aT.a * 255.0 + 0.5); vTint = aT.rgb * aT.rgb; vLayer = ly < 9.5 ? ly : 3.0; vB = aB; vO = aO;
      #endif
      float glow = ly < 9.5 ? 0.0 : ly < 10.5 ? uRune * 2.2 : ly < 11.5 ? (0.5 + uFire.x) * 1.7 : ly < 12.5 ? inst.b * 3.0 : 2.4;
      #ifdef BAKED
        vLight = (FIRE * dot(aFire, uFire) * 3.4 + MOON * aMoon.x * uMoon * 2.3 + uAmb * (0.7 + 0.3 * n.y)) * (0.35 + 0.65 * aMoon.y);
      #else
        vLight = roomLight(w.xyz, n) + uAmb * (0.7 + 0.3 * n.y);
      #endif
      vLight += spellLight(w.xyz, n);
      vX = vec4(inst.rg, glow, 0.0); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    precision highp sampler2DArray;
    uniform sampler2DArray uTex; uniform vec3 uFog; uniform float uTime, uMoon;
    varying vec3 vTint, vLight, vW; varying vec4 vB, vX; varying vec2 vO; varying float vLayer;
    void main() {
      vec3 t = texture(uTex, vec3((vB.xy + vO) * 0.25, vLayer)).rgb * 2.05;
      vec2 q = vB.xy * 16.0, s = vB.zw * 16.0; float far = fwidth(q.x) + fwidth(q.y), k = clamp(1.7 - far * 1.1, 0.0, 1.0);
      float e = 1.0; if (q.y > s.y - 1.0) e = 1.42; else if (q.y < 1.0) e = 0.5; if (q.x < 1.0 || q.x > s.x - 1.0) e *= 0.74;
      vec3 c = vTint * t * mix(0.97, e, k) * vLight;
      if (vX.x > 0.01) {
        vec3 r = texture(uTex, vec3(clamp(vB.xy / max(vB.zw, vec2(0.1)), 0.01, 0.99), 5.0)).rgb; float g = (r.r + r.g * step(0.45, vX.x)) * step(vX.x > 0.45 ? 0.3 : 0.5, fract(vO.x * 7.31 + vO.y * 3.17)); // 면의 절반에만 금을 낸다
        c = mix(c, vec3(0.004, 0.006, 0.012), min(1.0, g) * 0.7); // 첫 금은 어둡게
        c += vec3(0.03, 0.3, 0.95) * min(1.0, g) * step(0.45, vX.x) * (0.95 + 0.45 * sin(uTime * 2.2 + vW.y * 1.6)); // 푸른 금 = 떨어뜨릴 수 있다
      }
      c = mix(c, vTint * vX.z, min(1.0, vX.z));
      c = mix(c, vec3(1.0, 0.72, 0.4) * (0.4 + 0.6 * vTint.r / max(0.02, vTint.r + 0.12)), vX.y * 0.38);
      vec3 v = vW - cameraPosition; float d = length(v), f = 1.0 - exp(-d * d * 0.0011), low = smoothstep(1.1, 0.0, vW.y) * min(0.5, d * 0.022);
      vec3 fog = uFog * (1.0 + 1.6 * uMoon * exp(-0.11 * dot(vW.xz - vec2(0.0, ${AL.z.toFixed(1)}), vW.xz - vec2(0.0, ${AL.z.toFixed(1)}))));
      c = mix(c, fog, clamp(f * (1.0 - min(0.8, vX.z * 0.3)) + low, 0.0, 0.92));
      float mx = max(c.r, max(c.g, c.b)); if (mx > 0.7) c *= (0.7 + 0.5 * (1.0 - exp((0.7 - mx) / 0.9))) / mx; // 아주 밝아져도 색조가 남게 눌러 준다
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const makeMat = (defines, extra) => new THREE.ShaderMaterial({ defines: defines || {}, uniforms: { ...U, ...extra }, vertexShader: VERT, fragmentShader: FRAG });

  /* ---------------- 상자를 쌓아 모양을 만드는 도구 ---------------- */
  class Geo {
    constructor() { this.p = []; this.n = []; this.t = []; this.b = []; this.o = []; this.i = []; }
    quad(v, n, tint, layer, w, h) {
      const at = this.p.length / 3, ox = (rnd() * 64 | 0) / 16, oy = (rnd() * 64 | 0) / 16;
      for (let k = 0; k < 4; k++) { this.p.push(...v[k]); this.n.push(...n); this.t.push(...tint.map(x => clamp(Math.sqrt(x) * 255, 0, 255)), layer); this.b.push(k === 1 || k === 2 ? w : 0, k > 1 ? h : 0, w, h); this.o.push(ox, oy); }
      this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    // o: { tint, layer, faces('xXyYzZ' 중 그릴 면), ry, rx, rz }
    box(x, y, z, hx, hy, hz, o) {
      const { tint = [0.4, 0.4, 0.4], layer = 0, faces = 'xXyYzZ', ry = 0, rx = 0, rz = 0 } = o || {};
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
      const rot = ([a, b, c]) => { [a, b] = [a * cz - b * sz, a * sz + b * cz]; [b, c] = [b * cx - c * sx, b * sx + c * cx]; return [a * cy + c * sy, b, -a * sy + c * cy]; };
      const F = { X: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], hz, hy], x: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], hz, hy], Y: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], hx, hz], y: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], hx, hz], Z: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], hx, hy], z: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], hx, hy] };
      const NN = { X: [1, 0, 0], x: [-1, 0, 0], Y: [0, 1, 0], y: [0, -1, 0], Z: [0, 0, 1], z: [0, 0, -1] };
      for (const f of faces) { const q = F[f]; this.quad(q.slice(0, 4).map(v => { const r = rot([v[0] * hx, v[1] * hy, v[2] * hz]); return [r[0] + x, r[1] + y, r[2] + z]; }), rot(NN[f]), tint, layer, q[4] * 2, q[5] * 2); }
      return this;
    }
    // 모서리를 깎은 기둥 토막
    drum(hw, hh, cut, o) {
      const a = hw, c = hw - cut, ring = [[c, a], [a, c], [a, -c], [c, -a], [-c, -a], [-a, -c], [-a, c], [-c, a]].map(([x, z]) => [x, z]), { tint, layer = 0 } = o;
      for (let k = 0; k < 8; k++) { const [x0, z0] = ring[k], [x1, z1] = ring[(k + 1) % 8], l = Math.hypot(x1 - x0, z1 - z0), n = [(x0 + x1), 0, (z0 + z1)], m = Math.hypot(n[0], n[2]); this.quad([[x0, -hh, z0], [x1, -hh, z1], [x1, hh, z1], [x0, hh, z0]], [n[0] / m, 0, n[2] / m], tint, layer, l, hh * 2); }
      this.box(0, 0, 0, a, hh, c, { ...o, faces: 'Yy' });
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
      g.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(this.b), 4)); g.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(this.o), 2));
      g.setIndex(this.i);
      return g;
    }
  }

  /* ============================================================ 방 짓기 ============================================================ */
  const C = { wall: [0.30, 0.245, 0.225], cool: [0.235, 0.25, 0.32], floor: [0.33, 0.27, 0.235], trim: [0.40, 0.34, 0.30], dark: [0.12, 0.11, 0.13], wood: [0.36, 0.2, 0.1], gold: [0.85, 0.52, 0.16], red: [0.2, 0.045, 0.042], iron: [0.12, 0.115, 0.13], moss: [0.13, 0.22, 0.1], blue: [0.10, 0.62, 1.0], bone: [0.72, 0.64, 0.5] };
  const jit = (c, a) => { const k = 1 + rr(-a, a), w = rr(-a, a) * 0.35; return [c[0] * (k + w), c[1] * k, c[2] * (k - w)]; };
  const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
  function buildRoom() {
    const g = new Geo(), { x: X, z0, z1, h: H } = R3;
    /* 벽: 길이가 다른 벽돌을 어긋나게 쌓는다. 위로 갈수록 차갑고, 군데군데 튀어나오거나 빠져 있다 */
    const course = 0.6875;
    const wall = (len, place) => {
      for (let r = 0; r < 16; r++) for (let u = -rr(0, 0.8); u < len;) {
        const w = rr(0.85, 1.7), a = Math.max(0, u), b = Math.min(len, u + w); u += w; if (b - a < 0.12) continue;
        const out = rnd() < 0.07 ? rr(0.12, 0.2) : rnd() < 0.05 ? -0.12 : rr(0, 0.055), y = (r + 0.5) * course;
        place((a + b) / 2, y, (b - a) / 2 - 0.012, course / 2 - 0.012, out, jit(blend(C.wall, C.cool, clamp((y - 2.5) / 7, 0, 0.85)), 0.2));
      }
    };
    wall(z1 - z0, (u, y, hu, hv, d, t) => g.box(-X + d - 0.3, y, z0 + u, 0.3, hv, hu, { tint: t, faces: 'XYyZz' }));
    wall(z1 - z0, (u, y, hu, hv, d, t) => g.box(X - d + 0.3, y, z0 + u, 0.3, hv, hu, { tint: t, faces: 'xYyZz' }));
    wall(X * 2, (u, y, hu, hv, d, t) => { const x = -X + u; if (Math.abs(x) - hu < D.DOOR.half && y < D.DOOR.h - 0.2 && Math.abs(x) < D.DOOR.half + 0.4) return; g.box(x, y, z0 + d - 0.3, hu, hv, 0.3, { tint: t, faces: 'ZYyXx' }); });
    wall(X * 2, (u, y, hu, hv, d, t) => g.box(-X + u, y, z1 - d + 0.3, hu, hv, 0.3, { tint: t, faces: 'zYyXx' }));
    // 벽 아래 턱과 위 띠
    for (const s of [-1, 1]) for (let z = z0 + 0.7; z < z1; z += 1.4) { g.box(s * (X - 0.14), 0.22, z, 0.16, 0.22, 0.68, { tint: jit(C.trim, 0.12), faces: s < 0 ? 'XYZz' : 'xYZz' }); g.box(s * (X - 0.16), 7.2, z, 0.18, 0.16, 0.68, { tint: jit(C.trim, 0.12), faces: s < 0 ? 'XYyZz' : 'xYyZz' }); }
    /* 바닥: 1 m 판석. 가운데 길은 붉은 융단이 덮고, 제단 둘레에는 이끼가 낀다 */
    for (let x = -X + 0.5; x < X; x++) for (let z = z0 + 0.5; z < z1; z++) {
      const d = Math.hypot(x - AL.x, z - AL.z), low = rnd() < 0.05 ? 0.05 : rr(0, 0.022);
      let t = jit(C.floor, 0.17); if (rnd() < clamp(1.25 - d / 5.5, 0, 0.6)) t = blend(t, C.moss, 0.6);
      g.box(x, -0.2 - low, z, 0.49, 0.2, 0.49, { tint: t, layer: 1, faces: 'YxXzZ' });
    }
    g.box(0, -0.3, (z0 + z1) / 2, X, 0.02, (z1 - z0) / 2, { tint: [0.02, 0.018, 0.02], faces: 'Y' });
    for (let z = 14.5, k = 0; z > AL.z + 3.2; z -= 0.5, k++) {
      const worn = z < 9 ? 0.75 : 1, l = rnd() < 0.2 / worn ? rr(0.1, 0.5) : 0, r = rnd() < 0.2 / worn ? rr(0.1, 0.5) : 0; if (k === 21 || k === 22 || k === 31) continue;
      g.box((l - r) / 2, 0.012, z, 0.86 - (l + r) / 2, 0.014, 0.25, { tint: jit(C.red, 0.12), layer: 4, faces: 'YxX' });
      if (!l) g.box(-0.93, 0.014, z, 0.07, 0.016, 0.25, { tint: jit(C.gold, 0.2), layer: 4, faces: 'YxX' }); if (!r) g.box(0.93, 0.014, z, 0.07, 0.016, 0.25, { tint: jit(C.gold, 0.2), layer: 4, faces: 'YxX' });
    }
    /* 천장: 0.5 m 칸으로 둥근 구멍을 뚫고, 그 위 우물을 달빛이 내려온다 */
    const hole = (x, z) => Math.hypot(x - AL.x, z - AL.z) < AL.hole;
    for (let x = -X + 0.5; x < X; x++) for (let z = z0 + 0.5; z < z1; z++) {
      if (Math.abs(x - AL.x) < 4 && Math.abs(z - AL.z) < 4) { for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) if (!hole(x + a, z + b)) g.box(x + a, H + 0.4 - rr(0, 0.1), z + b, 0.25, 0.4, 0.25, { tint: jit(C.cool, 0.2), faces: 'yxXzZ' }); }
      else g.box(x, H + 0.4 - rr(0, 0.12), z, 0.49, 0.4, 0.49, { tint: jit(C.cool, 0.18), faces: 'yxXzZ' });
    }
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; for (let r = 0; r < 4; r++) g.box(AL.x + Math.sin(a) * (AL.hole + 0.3), H + 0.9 + r * 0.6, AL.z + Math.cos(a) * (AL.hole + 0.3), 0.24, 0.29, 0.2, { tint: jit(C.cool, 0.25), ry: a, faces: 'zy' }); }
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; g.box(AL.x + Math.sin(a) * (AL.hole + 0.25), H - 0.08, AL.z + Math.cos(a) * (AL.hole + 0.25), 0.33, 0.2, 0.24, { tint: jit(C.trim, 0.15), ry: a }); }
    g.box(AL.x, H + 3.5, AL.z, AL.hole + 0.45, 0.05, AL.hole + 0.45, { tint: [0.5, 0.72, 1.0], layer: SHINE, faces: 'y' });
    // 구멍 가장자리의 뿌리
    for (let k = 0; k < 16; k++) { const a = rr(0, 6.28), l = rr(0.4, 1.9); let x = AL.x + Math.sin(a) * (AL.hole + 0.05), z = AL.z + Math.cos(a) * (AL.hole + 0.05); for (let y = 0; y < l; y += 0.28) { g.box(x, H - 0.2 - y, z, 0.035, 0.15, 0.035, { tint: k % 3 ? C.moss : [0.16, 0.1, 0.06], rz: rr(-0.25, 0.25), faces: 'xXzZ' }); x += rr(-0.05, 0.05); if (k % 3 && rnd() < 0.6) g.box(x + rr(-0.08, 0.08), H - 0.2 - y, z, 0.08, 0.05, 0.08, { tint: jit([0.17, 0.32, 0.12], 0.25), ry: a }); } }
    /* 기둥 받침, 기둥 머리, 기둥 사이를 잇는 계단식 아치 */
    const stoneBox = (x, y, z, a, b, c, o) => g.box(x, y, z, a, b, c, { tint: jit(C.trim, 0.13), ...o });
    for (const p of D.pillars()) {
      stoneBox(p.x, 0.16, p.z, PL.foot, 0.16, PL.foot, { faces: 'xXYzZ' }); stoneBox(p.x, 0.41, p.z, PL.foot * 0.86, 0.09, PL.foot * 0.86, { faces: 'xXYzZ' });
      stoneBox(p.x, PL.top + 0.2, p.z, 0.95, 0.2, 0.95); stoneBox(p.x, PL.top + 0.55, p.z, 1.15, 0.16, 1.15);
      stoneBox(p.x, (PL.top + 0.7 + H) / 2, p.z, 0.8, (H - PL.top - 0.7) / 2, 0.8, { faces: 'xXzZ' });
    }
    for (const z of PL.z) {
      for (let k = 0; k <= 12; k++) { const x = -PL.x + 0.9 + (k + 0.5) * (PL.x * 2 - 1.8) / 13, e = Math.pow(Math.abs(x) / PL.x, 2.4), b = H - 0.75 - e * 1.05; g.box(x, (b + H) / 2, z, (PL.x * 2 - 1.8) / 26 - 0.008, (H - b) / 2, 0.42, { tint: jit(blend(C.trim, C.cool, 0.4), 0.14), faces: 'xXyzZ' }); }
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = s * (PL.x + 0.95 + k * 0.62), b = H - 0.8 - Math.pow(Math.abs(k - 1.5) / 2, 2) * 0.9; g.box(x, (b + H) / 2, z, 0.3, (H - b) / 2, 0.4, { tint: jit(C.trim, 0.14), faces: 'xXyzZ' }); }
      // 벽에 붙은 반기둥
      for (const s of [-1, 1]) for (let y = 0.4; y < H; y += 0.98) g.box(s * (X - 0.2), y + 0.09, z, 0.24, 0.475, 0.62, { tint: jit(blend(C.wall, C.cool, y / 14), 0.15), faces: s < 0 ? 'XYyzZ' : 'xYyzZ' });
    }
    for (const s of [-1, 1]) for (let i = 0; i + 1 < PL.z.length; i++) {
      const a = PL.z[i], b = PL.z[i + 1], n = Math.round((a - b - 1.8) / 0.62); for (let k = 0; k < n; k++) { const z = a - 0.9 - (k + 0.5) * (a - b - 1.8) / n, e = Math.pow(Math.abs(z - (a + b) / 2) / ((a - b) / 2), 2.4), y0 = H - 0.95 - e * 1.0; g.box(s * PL.x, (y0 + H) / 2, z, 0.4, (H - y0) / 2, (a - b - 1.8) / n / 2 - 0.008, { tint: jit(blend(C.trim, C.cool, 0.4), 0.14), faces: 'xXyzZ' }); }
    }
    /* 제단: 계단 셋과 돌상, 가장자리 금테, 촛불 */
    AL.tiers.forEach(([hw, top], i) => {
      const lo = i ? AL.tiers[i - 1][1] : 0;
      if (i < 3) { const n = Math.round(hw * 2 / 0.72); for (let k = 0; k < n; k++) { const u = -hw + (k + 0.5) * hw * 2 / n, q = hw / n - 0.008, hh = (top - lo) / 2, d = 0.42; for (const [x, z, a, b, f] of [[u, hw - d, q, d, 'YZxX'], [u, -hw + d, q, d, 'YzxX'], [hw - d, u, d, q, 'YXzZ'], [-hw + d, u, d, q, 'YxzZ']]) g.box(AL.x + x, lo + hh, AL.z + z, a, hh, b, { tint: jit(blend(C.trim, C.cool, 0.45), 0.12), faces: f }); } }
      else { g.box(AL.x, (lo + top) / 2 - 0.08, AL.z, hw * 0.82, (top - lo) / 2 - 0.08, hw * 0.82, { tint: C.cool }); g.box(AL.x, top - 0.09, AL.z, hw, 0.09, hw, { tint: C.trim }); g.box(AL.x, top - 0.2, AL.z, hw * 0.93, 0.03, hw * 0.93, { tint: C.gold, layer: 3 }); for (const [a, b, r] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, 0], [-1, 0, Math.PI / 2]]) for (const [u, v, w, h] of [[0, 0, 0.05, 0.2], [0, 0.17, 0.16, 0.035], [0, -0.17, 0.16, 0.035], [0.13, 0, 0.035, 0.12], [-0.13, 0, 0.035, 0.12]]) g.box(AL.x + a * hw * 0.83 + (b ? u : 0), 1.27 + v, AL.z + b * hw * 0.83 + (a ? u : 0), w, h, 0.012, { tint: C.blue, layer: RUNE, ry: r }); }
    });
    candles.length = 0;
    for (const [x, z, y] of [[-1.85, 2.45, 0.3], [-1.55, 2.6, 0.3], [1.95, 2.5, 0.3], [2.5, 1.4, 0.3], [-2.55, 1.2, 0.3], [-1.2, 1.85, 0.6], [1.3, 1.9, 0.6], [1.85, 0.9, 0.6], [-1.95, -0.6, 0.6], [2.55, -1.3, 0.3], [-2.5, -1.8, 0.3]]) { const h = rr(0.09, 0.2); g.box(AL.x + x, y + h, AL.z + z, 0.055, h, 0.055, { tint: C.bone, layer: 3 }); g.box(AL.x + x, y + h * 2 + 0.05, AL.z + z, 0.018, 0.05, 0.018, { tint: [1, 0.62, 0.2], layer: SHINE }); candles.push([AL.x + x, y + h * 2 + 0.07, AL.z + z]); }
    /* 화로: 쇠 받침과 숯 */
    for (const b of D.BRAZIERS) {
      const I = (x, y, z, a, c, d, o) => g.box(b.x + x, y, b.z + z, a, c, d, { tint: jit(C.iron, 0.2), layer: 3, ...o });
      I(0, 0.07, 0, 0.36, 0.07, 0.36); I(0, 0.45, 0, 0.09, 0.35, 0.09); I(0, 0.55, 0, 0.14, 0.05, 0.14, { tint: C.gold }); I(0, 0.88, 0, 0.26, 0.08, 0.26); I(0, 1.05, 0, 0.42, 0.1, 0.42); I(0, 1.13, 0, 0.45, 0.03, 0.45, { tint: C.gold });
      for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) I(x, 1.22, z, 0.045, 0.13, 0.045);
      for (let k = 0; k < 14; k++) g.box(b.x + rr(-0.3, 0.3), 1.17 + rr(0, 0.07), b.z + rr(-0.3, 0.3), 0.075, 0.05, 0.075, { tint: k % 3 ? [1, 0.3, 0.05] : [0.05, 0.03, 0.03], layer: k % 3 ? EMBER : 0, ry: rr(0, 3) });
    }
    /* 문: 검은 나무와 쇠띠, 푸른 룬의 고리 */
    const dz = z0 + 0.1, DH = D.DOOR.h, W = D.DOOR.half;
    for (const s of [-1, 1]) { for (let y = 0.45; y < DH + 0.4; y += 0.9) g.box(s * (W + 0.42), y, dz + 0.1, 0.44, 0.44, 0.42, { tint: jit(C.trim, 0.14) }); for (let k = 0; k < 5; k++) g.box(s * (k + 0.5) * W / 5, DH / 2, dz - 0.12, W / 10 - 0.012, DH / 2, 0.12, { tint: jit([0.2, 0.115, 0.07], 0.2), layer: 2, faces: 'ZxX' }); }
    for (let k = -3; k <= 3; k++) { const a = Math.abs(k) / 3; g.box(k * 0.78, DH + 0.5 - a * a * 0.45 + 0.25, dz + 0.12, 0.38, 0.55, 0.46, { tint: jit(C.trim, 0.14), rz: -k * 0.11 }); }
    g.box(0, DH + 0.72, dz + 0.55, 0.3, 0.42, 0.1, { tint: C.gold, layer: 3 });
    for (const y of [0.8, 2.0, 4.9, 6.0]) g.box(0, y, dz + 0.03, W, 0.09, 0.04, { tint: jit(C.iron, 0.2), layer: 3 });
    const run3 = (x, y, a, b, r) => g.box(x, y, dz + 0.06, a, b, 0.03, { tint: C.blue, layer: RUNE, rz: r || 0 });
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (k % 6 !== 3) run3(Math.sin(a) * 1.62, 3.45 + Math.cos(a) * 1.62, 0.17, 0.045, -a); if (k % 3 === 0) run3(Math.sin(a) * 1.28, 3.45 + Math.cos(a) * 1.28, 0.05, 0.13, -a); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.sin(a) * 0.72, y = Math.cos(a) * 0.72, c = Math.sin(a + 1.047) * 0.72, e = Math.cos(a + 1.047) * 0.72; run3((x + c) / 2, 3.45 + (y + e) / 2, 0.36, 0.04, Math.atan2(e - y, c - x)); }
    run3(0, 3.45, 0.13, 0.13, Math.PI / 4);
    /* 석상 둘: 두건을 쓰고 칼을 짚은 파수꾼 */
    for (const s of [-1, 1]) {
      const at = (x, y, z, a, b, c, o) => g.box(s * D.STATUE.x + x, y, D.STATUE.z + z, a, b, c, { tint: jit(blend(C.cool, C.trim, 0.35), 0.12), ...o });
      at(0, 0.4, 0, 0.85, 0.4, 0.8); at(0, 0.86, 0, 0.72, 0.06, 0.68); at(0, 1.75, -0.05, 0.52, 0.85, 0.36); at(0, 2.75, -0.05, 0.62, 0.32, 0.38); at(0, 3.0, -0.05, 0.78, 0.17, 0.42);
      for (const q of [-1, 1]) { at(q * 0.68, 2.5, 0.12, 0.17, 0.5, 0.2, { rx: -0.35 }); at(q * 0.4, 2.1, 0.42, 0.3, 0.13, 0.13, { rz: q * 0.5 }); at(q * 0.27, 3.45, 0, 0.12, 0.34, 0.34); }
      at(0, 3.75, -0.02, 0.36, 0.13, 0.36); at(0, 3.92, -0.08, 0.2, 0.1, 0.24); at(0, 3.4, -0.1, 0.22, 0.3, 0.2, { tint: [0.02, 0.02, 0.03] });
      for (const q of [-1, 1]) at(q * 0.09, 3.46, 0.11, 0.045, 0.025, 0.01, { tint: C.blue, layer: RUNE });
      at(0, 1.5, 0.52, 0.09, 0.7, 0.035); at(0, 2.2, 0.52, 0.3, 0.05, 0.06, { tint: C.gold, layer: 3 }); at(0, 2.42, 0.52, 0.05, 0.18, 0.05);
    }
    /* 깃발: 옆벽의 칸마다 하나씩, 아래가 찢어져 있다 */
    const flag = (x, z, ry, len, w, hue) => {
      const cs = Math.cos(ry), sn = Math.sin(ry), put = (u, y, a, b, t, l, d) => g.box(x + u * cs + sn * d, y, z - u * sn + cs * d, a, b, 0.02, { tint: t, layer: l, ry, faces: 'ZxXyY' });
      const top = 8.3; g.box(x + sn * 0.1, top + 0.08, z + cs * 0.1, w + 0.16, 0.05, 0.05, { tint: C.gold, layer: 3, ry });
      for (let k = 0; k < 7; k++) { const u = (k - 3) * w * 2 / 7, tear = rr(0, 0.9) * (k % 2 ? 1 : 0.5), l = (len - tear) / 2, d = 0.06 + Math.sin(k * 1.1) * 0.035; put(u, top - l, w / 7, l, jit(hue, 0.14), 4, d); if (k === 0 || k === 6) put(u, top - l, w / 22, l, C.gold, 4, d + 0.012); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.52; g.box(x + Math.cos(a) * 0.4 * cs + sn * 0.12, top - 1.35 + Math.sin(a) * 0.4, z - Math.cos(a) * 0.4 * sn + cs * 0.12, 0.23, 0.045, 0.012, { tint: C.gold, layer: 3, ry, rz: a + Math.PI / 2, faces: 'Z' }); }
      put(0, top - 1.35, 0.1, 0.1, C.gold, 3, 0.12);
    };
    for (const s of [-1, 1]) for (const z of [13.2, 7.25, 1.75, -6.6]) flag(s * (X - 0.1), z, -s * Math.PI / 2, rr(3.4, 4.3), 0.62, z === -6.6 ? [0.09, 0.1, 0.32] : C.red);
    for (const s of [-1, 1]) flag(s * 3.75, z0 + 0.1, 0, 4.2, 0.42, [0.09, 0.1, 0.32]);
    /* 구석의 돌더미, 사슬, 흩어진 책과 뼈: 누군가 먼저 다녀갔다 */
    const pile = (x, z, r, n) => { for (let k = 0; k < n; k++) { const a = rr(0, 6.28), d = r * Math.sqrt(rnd()), q = rr(0.09, 0.32) * (1.25 - d / r * 0.6), y = Math.max(0, (r - d) * 0.42); g.box(clamp(x + Math.sin(a) * d, -X + 0.2, X - 0.2), y * rnd() + q * 0.5, z + Math.cos(a) * d, q, q * 0.72, q * rr(0.7, 1.2), { tint: jit(blend(C.wall, C.trim, rnd()), 0.2), ry: rr(0, 3), rx: rr(-0.4, 0.4) }); } };
    pile(-7, 5.1, 1.1, 20); pile(7.1, -0.8, 1.0, 18); pile(-7.1, -3.4, 0.9, 13); pile(7.1, 11.2, 0.6, 9); pile(6.9, -12, 1.1, 18); pile(-2.6, -10.6, 0.5, 6);
    for (const [x, z, l] of [[-2.2, 4.5, 2.3], [2.9, -1, 1.8], [-6.1, 7, 2.8], [6.2, 2, 2.4], [1.9, 10, 1.6]]) { for (let k = 0; k < l / 0.17; k++) g.box(x, H - 0.75 - k * 0.17, z, k % 2 ? 0.035 : 0.013, 0.07, k % 2 ? 0.013 : 0.035, { tint: C.iron, layer: 3, faces: 'xXzZ' }); const y = H - 0.9 - l; g.box(x, y, z, 0.17, 0.035, 0.17, { tint: C.iron, layer: 3 }); g.box(x, y - 0.42, z, 0.19, 0.04, 0.19, { tint: C.iron, layer: 3 }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x + a * 0.14, y - 0.21, z + b * 0.14, 0.02, 0.2, 0.02, { tint: C.iron, layer: 3 }); g.box(x, y - 0.34, z, 0.05, 0.05, 0.05, { tint: C.bone }); }
    for (const [x, z, a, t] of [[-5.4, 13.6, 0.4, C.red], [-5.1, 13.2, 1.2, [0.1, 0.16, 0.36]], [-5.75, 13.1, 2.1, [0.12, 0.27, 0.14]], [2.2, 11.8, 0.8, C.red], [-3.4, 3.0, 2.4, [0.1, 0.16, 0.36]]]) { g.box(x, 0.05, z, 0.17, 0.045, 0.23, { tint: t, layer: 4, ry: a }); g.box(x, 0.05, z, 0.16, 0.03, 0.235, { tint: C.bone, ry: a }); }
    for (const [x, z] of [[6.2, 5.4], [-1.9, 9.6]]) { g.box(x, 0.12, z, 0.12, 0.11, 0.13, { tint: C.bone, ry: 0.5 }); g.box(x + 0.3, 0.04, z + 0.12, 0.2, 0.03, 0.035, { tint: C.bone, ry: 0.9 }); g.box(x + 0.22, 0.04, z - 0.2, 0.17, 0.03, 0.035, { tint: C.bone, ry: -0.4 }); g.box(x + 0.05, 0.13, z + 0.12, 0.03, 0.025, 0.02, { tint: C.dark, ry: 0.5 }); }
    return bake(g);
  }
  const candles = [];
  /* 빛 굽기: 화로 넷과 달빛이 기둥과 제단에 가려지는 것까지 꼭짓점마다 한 번만 셈한다 */
  function bake(g) {
    const n = g.p.length / 3, fire = new Uint8Array(n * 4), moon = new Uint8Array(n * 2);
    const cols = D.pillars().map(p => [p.x - PL.half, 0, p.z - PL.half, p.x + PL.half, PL.top + 1, p.z + PL.half]), low = D.pillars().map(p => [p.x - PL.foot, 0, p.z - PL.foot, p.x + PL.foot, PL.base - 0.02, p.z + PL.foot]);
    const altar = AL.tiers.map(([h, t], i) => [AL.x - h + 0.02, i ? AL.tiers[i - 1][1] : 0, AL.z - h + 0.02, AL.x + h - 0.02, t - 0.03, AL.z + h - 0.02]), all = [...cols, ...low, ...altar, ...[-1, 1].map(s => [s * D.STATUE.x - 0.6, 0, D.STATUE.z - 0.5, s * D.STATUE.x + 0.6, 3.9, D.STATUE.z + 0.4])];
    const cut = (ax, ay, az, bx, by, bz, list) => { for (const b of list) { let t0 = 0.004, t1 = 0.996; for (let k = 0; k < 3 && t0 < t1; k++) { const a = k === 0 ? ax : k === 1 ? ay : az, d = (k === 0 ? bx : k === 1 ? by : bz) - a; if (Math.abs(d) < 1e-9) { if (a < b[k] || a > b[k + 3]) t1 = -1; continue; } const p = (b[k] - a) / d, q = (b[k + 3] - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 < t1) return true; } return false; };
    const soft = [[-0.22, 0.05, 0.14], [0.2, 0.25, -0.18], [0.02, 0.45, 0.2]];
    for (let i = 0; i < n; i++) {
      const nx = g.n[i * 3], ny = g.n[i * 3 + 1], nz = g.n[i * 3 + 2], x = g.p[i * 3] + nx * 0.06, y = g.p[i * 3 + 1] + ny * 0.06, z = g.p[i * 3 + 2] + nz * 0.06;
      D.BRAZIERS.forEach((b, k) => {
        const dx = b.x - x, dy = 1.75 - y, dz = b.z - z, l = Math.hypot(dx, dy, dz); if (l > 14) return;
        let see = 0; for (const s of soft) if (!cut(x, y, z, b.x + s[0], 1.6 + s[1], b.z + s[2], all)) see++;
        const q = l / 2.6, v = 1 / (1 + q * q) * (1 - l / 14) * (0.22 + 0.78 * Math.max(0, (nx * dx + ny * dy + nz * dz) / l)) * (0.07 + 0.93 * see / 3);
        fire[i * 4 + k] = clamp(v * 255, 0, 255);
      });
      const ax = AL.x - x, ay = 2.4 - y, az = AL.z - z, l = Math.hypot(ax, ay, az), r = Math.hypot(ax, az), R = AL.hole + (R3.h - y) * SPREAD, k = Math.max(0, 1 - l / 11.5);
      let m = k * k * 0.42 * (0.3 + 0.7 * Math.max(0, (nx * ax + ny * ay + nz * az) / l)) * (cut(x, y, z, AL.x, 2.6, AL.z, cols) ? 0.12 : 1);
      m += (1 - ease((r - R + 0.35) / 0.7)) * (y > R3.h - 0.3 ? 0.55 : 0.14 + 0.86 * Math.max(0, ny)); // 빛줄기 안
      moon[i * 2] = clamp(m * 255, 0, 255);
      // 구석 그늘: 벽과 바닥이 만나는 곳, 기둥과 제단 발치
      const wallD = Math.min(R3.x - Math.abs(x), z - R3.z0, R3.z1 - z), up = Math.min(Math.abs(y), Math.abs(R3.h - y)); let d = ny > 0.5 ? wallD : Math.abs(ny) > 0.5 ? wallD : up;
      if (y < 0.3) { for (const b of low) d = Math.min(d, Math.max(b[0] - x, x - b[3], b[2] - z, z - b[5])); const h = AL.tiers[0][0]; d = Math.min(d, Math.max(Math.abs(x - AL.x) - h, Math.abs(z - AL.z) - h)); }
      moon[i * 2 + 1] = clamp((0.25 + 0.75 * ease(Math.max(0, d) / 1.5)) * 255, 0, 255);
    }
    const geo = g.build(); geo.setAttribute('aFire', new THREE.BufferAttribute(fire, 4, true)); geo.setAttribute('aMoon', new THREE.BufferAttribute(moon, 2, true));
    return geo;
  }

  /* ---------------- 부서지는 조각과 떼의 모양 ---------------- */
  function pieceShapes() {
    const S = {}, st = (a) => jit(blend(C.trim, C.wall, 0.35), a === undefined ? 0.05 : a), hd = (PL.top - PL.base) / PL.drums / 2, w = PL.half;
    S.drum = [0, 1, 2].map(k => new Geo().drum(w, hd - 0.006, 0.26, { tint: st(0.12) }));
    S.foot = [new Geo().drum(w * 1.12, hd - 0.006, 0.2, { tint: st() }).box(0, -hd + 0.1, 0, w * 1.17, 0.1, w * 1.17, { tint: st() })];
    S.cap = [new Geo().drum(w, hd - 0.006, 0.26, { tint: st() }).box(0, hd - 0.13, 0, w * 1.2, 0.12, w * 1.2, { tint: st() }).box(0, hd - 0.36, 0, w * 1.08, 0.05, w * 1.08, { tint: C.gold, layer: 3 })];
    S.brick = [0, 1].map(() => new Geo().box(0, 0, 0, 0.34, 0.3, 0.49, { tint: st(0.2) }));
    const crate = (s) => { const g = new Geo(), t = () => jit(C.wood, 0.16); g.box(0, 0, 0, s * 0.93, s * 0.93, s * 0.93, { tint: t(), layer: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(a * s * 0.88, 0, b * s * 0.88, s * 0.12, s, s * 0.12, { tint: jit(C.iron, 0.1), layer: 3 }); g.box(0, a * s * 0.88, b * s * 0.88, s, s * 0.12, s * 0.12, { tint: t(), layer: 2 }); g.box(a * s * 0.88, b * s * 0.88, 0, s * 0.12, s * 0.12, s, { tint: t(), layer: 2 }); } return g; };
    S.crate = [crate(1)];
    const urn = new Geo(), clay = [0.4, 0.17, 0.08]; [[-1.2, 0.5, 0.15], [-0.75, 0.82, 0.32], [-0.1, 1, 0.36], [0.55, 0.78, 0.3], [0.95, 0.46, 0.13], [1.2, 0.62, 0.12]].forEach(([y, r, h], i) => urn.drum && (() => { const q = new Geo().drum(r, h, r * 0.42, { tint: i === 2 ? jit(clay, 0.1) : jit(blend(clay, C.gold, i === 3 ? 0.35 : 0), 0.1), layer: 3 }); for (let k = 0; k < q.p.length; k += 3) q.p[k + 1] += y; const off = urn.p.length / 3; urn.p.push(...q.p); urn.n.push(...q.n); urn.t.push(...q.t); urn.b.push(...q.b); urn.o.push(...q.o); urn.i.push(...q.i.map(v => v + off)); })());
    S.urn = [urn];
    return S;
  }
  // 떼: 재를 뒤집어쓴 작은 짐승. 등에 꺼져 가는 불씨 돌기가 있다. 조각마다 관절의 자리(at)를 갖는다
  function foeParts() {
    const fur = [0.24, 0.135, 0.09], soot = [0.1, 0.07, 0.065], pale = [0.42, 0.29, 0.2], F = (g, x, y, z, a, b, c, t, o) => g.box(x, y, z, a, b, c, { tint: jit(t, 0.08), layer: 6, ...o });
    const torso = new Geo(); F(torso, 0, 0, 0, 0.27, 0.22, 0.3, fur); F(torso, 0, 0.12, -0.05, 0.3, 0.13, 0.24, soot); F(torso, 0, -0.08, 0.16, 0.2, 0.15, 0.17, pale);
    for (const [x, y, z, s] of [[0, 0.33, 0.05, 0.09], [-0.12, 0.3, -0.1, 0.07], [0.12, 0.3, -0.12, 0.075], [0, 0.27, -0.24, 0.06]]) { torso.box(x, y, z, s * 0.55, s * 1.3, s * 0.55, { tint: soot, ry: 0.6, rx: -0.35 }); torso.box(x, y + s * 0.9, z - s * 0.4, s * 0.3, s * 0.6, s * 0.3, { tint: [1, 0.22, 0.03], layer: EYE, ry: 0.6, rx: -0.35 }); }
    const head = new Geo(); F(head, 0, 0.04, 0.12, 0.25, 0.19, 0.2, fur); F(head, 0, 0.2, 0.1, 0.27, 0.05, 0.21, soot); F(head, 0, -0.08, 0.35, 0.14, 0.09, 0.07, pale); F(head, 0, -0.02, 0.43, 0.05, 0.035, 0.02, soot);
    for (const s of [-1, 1]) { F(head, s * 0.2, 0.35, 0.05, 0.075, 0.17, 0.045, fur, { rz: -s * 0.32 }); F(head, s * 0.205, 0.35, 0.085, 0.04, 0.12, 0.02, [0.5, 0.2, 0.16], { rz: -s * 0.32 }); head.box(s * 0.115, 0.055, 0.325, 0.062, 0.055, 0.012, { tint: [1, 0.74, 0.16], layer: EYE }); F(head, s * 0.12, 0.135, 0.33, 0.085, 0.024, 0.02, soot, { rz: s * 0.3 }); F(head, s * 0.07, -0.18, 0.39, 0.02, 0.035, 0.018, C.bone, { layer: 3 }); }
    const limb = (len, w, paw) => { const g = new Geo(); F(g, 0, -len / 2, 0, w, len / 2 + 0.03, w, fur); F(g, 0, -len, 0.05, w * 1.25, 0.05, w * 1.6, paw); for (const s of [-1, 0, 1]) F(g, s * w * 0.8, -len, 0.05 + w * 1.7, 0.016, 0.02, 0.035, C.bone, { layer: 3 }); return g; };
    const tail = new Geo(); F(tail, 0, 0, -0.13, 0.05, 0.05, 0.14, fur); F(tail, 0, 0.05, -0.32, 0.065, 0.065, 0.09, soot);
    return { torso, head, arm: limb(0.32, 0.075, soot), leg: limb(0.22, 0.09, soot), tail };
  }
  function relicShape() { const g = new Geo(); g.box(0, 0, 0, 0.17, 0.17, 0.17, { tint: [0.35, 0.75, 1], layer: SHINE }); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(a * 0.17, 0, b * 0.17, 0.03, 0.2, 0.03, { tint: C.gold, layer: 3 }); g.box(0, a * 0.17, b * 0.17, 0.2, 0.03, 0.03, { tint: C.gold, layer: 3 }); g.box(a * 0.17, b * 0.17, 0, 0.03, 0.03, 0.2, { tint: C.gold, layer: 3 }); } return g; }
  // 지팡이: 금빛 고리와 여섯모 수정
  // 여덟 배로 크게 지어 줄여 그린다: 손에 든 것은 눈에 가까우니 픽셀이 그만큼 촘촘하다
  function staffShape() {
    const g = new Geo(), k8 = 8, B = (x, y, z, a, b, c, o) => g.box(x * k8, y * k8, z * k8, a * k8, b * k8, c * k8, o), wood = [0.24, 0.125, 0.06], dim = [0.5, 0.27, 0.075];
    for (let k = 0; k < 9; k++) B(Math.sin(k * 1.3) * 0.006, 0.085 - k * 0.085, 0, 0.021 - (k % 2) * 0.004, 0.044, 0.021 - (k % 2) * 0.004, { tint: jit(wood, 0.25), layer: 2, ry: k * 0.5 });
    for (const y of [-0.02, -0.19]) B(0, y, 0, 0.026, 0.009, 0.026, { tint: dim, layer: 3, ry: 0.4 });
    B(0, 0.132, 0, 0.034, 0.012, 0.034, { tint: dim, layer: 3 }); B(0, 0.156, 0, 0.024, 0.016, 0.024, { tint: C.gold, layer: 3 });
    for (const q of [-1, 1]) B(q * 0.035, 0.168, 0, 0.022, 0.008, 0.014, { tint: dim, layer: 3, rz: q * 0.7 });
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); B(x * 0.12, 0.3 + y * 0.12, 0, 0.0145, 0.0095, 0.0125, { tint: jit(dim, 0.16), layer: 3, rz: -a }); B(x * 0.1075, 0.3 + y * 0.1075, 0, 0.0128, 0.004, 0.008, { tint: C.gold, layer: 3, rz: -a }); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; if (k !== 4) { B(Math.sin(a) * 0.137, 0.3 + Math.cos(a) * 0.137, 0, 0.0085, 0.011, 0.0085, { tint: C.gold, layer: 3, rz: -a }); B(Math.sin(a) * 0.12, 0.3 + Math.cos(a) * 0.12, 0.0135, 0.004, 0.004, 0.002, { tint: [1, 0.72, 0.3], layer: SHINE, rz: -a }); } }
    return g;
  }
  function batch(shapes, count, mat) {
    const geos = shapes.map(s => s.build()), b = new THREE.BatchedMesh(count, geos.reduce((n, g) => n + g.attributes.position.count, 0), geos.reduce((n, g) => n + g.index.count, 0), mat);
    b.perObjectFrustumCulled = false; b.sortObjects = false; b.frustumCulled = false;
    const ids = geos.map(g => b.addGeometry(g)); for (const g of geos) g.dispose();
    return { b, ids };
  }

  /* ============================================================ 묶어 그리는 효과 셋: 단단한 파편 · 바닥 무늬 · 빛무리
     파편은 불투명한 작은 상자라 폰에서 겹쳐 그리는 비용이 적다. 값은 화면 색 그대로다 (톤매핑을 거치지 않는다). ============================================================ */
  const CAP = () => (IS_TOUCH ? 600 : 1500);
  const rgbOf = (h) => { const n = typeof h === 'number' ? h : parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  // 성질마다 색 넷: 심 → 몸 → 껍질 → 바깥. 순서는 언제나 같고 색만 바뀐다
  const PAL = {
    fire: ['#fff0c0', '#ff9428', '#e23a0c', '#4a2018'], water: ['#eafcff', '#62c8ff', '#1e6fe0', '#a8dcff'], wind: ['#fbffe6', '#b8f57a', '#4fc46a', '#e2ffd4'], earth: ['#ffdf9e', '#c08a50', '#7d5c3c', '#4c3d32'],
    steam: ['#ffe9b0', '#ff8f2c', '#b7bbea', '#7f86c4'], storm: ['#fff6cc', '#ffb03a', '#9be45c', '#e2560c'], lava: ['#fff2a0', '#ff6a10', '#c01c04', '#30140e'],
  };
  const pal = {}; for (const k in PAL) pal[k] = PAL[k].map(rgbOf);
  /* 새 속성(F4)은 그림과 소리를 옛 일곱 가운데 하나(look)에서 빌리고, 색은 제 빛깔에서 만든다: 흰 쪽으로 → 제 빛깔 → 어두운 쪽으로 → 빌린 속성의 바깥 색 */
  const lookOf = (k) => (WorkshopRules.PROPS[k] || {}).look || (PAL[k] ? k : 'fire');
  const palOf = (k) => { if (pal[k]) return pal[k]; const P = WorkshopRules.PROPS[k]; if (!P) return pal.fire; const c = rgbOf(P.css), to = (v, t) => c.map((x) => x + (v - x) * t); return (pal[k] = [to(1, 0.62), c, to(0, 0.4), P.els.includes('ice') ? to(1, 0.45) : pal[P.look][3]]); }; /* 얼음은 흙의 그림을 빌리지만 흙덩이가 튀지 않는다 */
  const STONE = [rgbOf('#7b6d66'), rgbOf('#5b5562'), rgbOf('#93816f')];
  let sh, dec, glo;
  function inst(geo, cap, attrs, mat) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; if (geo.attributes.normal) g.attributes.normal = geo.attributes.normal;
    const a = {}; for (const [k, n] of attrs) { a[k] = new Float32Array(cap * n); const b = new THREE.InstancedBufferAttribute(a[k], n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
    return { m, g, a, cap, n: 0, flush() { g.instanceCount = this.n; m.visible = this.n > 0; for (const [k, w] of attrs) { const b = g.attributes[k]; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * w); b.needsUpdate = true; } this.n = 0; } };
  }
  const quadGeo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  // 효과는 던전과 필드가 한 벌을 나눠 쓴다. here: 지금 있는 곳의 바닥 높이, 파편이 튕기는 벽, 조준 원을 보일 때, 울림
  const denFloor = (x, z) => { let y = 0; for (const [h, top] of AL.tiers) if (Math.abs(x - AL.x) < h && Math.abs(z - AL.z) < h) y = top; return y; };
  const HERE = { floorAt: denFloor, wall: R3.x, wet: 0.5, canAim: () => !intro && (room.phase === 'fight' || room.phase === 'clear') }; let here = HERE;
  function fxReady() { if (sh) return; for (let i = 0; i < 4; i++) { U.uL.value.push(new THREE.Vector4(0, -9, 0, 1)); U.uLc.value.push(new THREE.Vector3()); } makeFx(); }
  function stand(o) { here = o || HERE; U.uDay.value = here.day || 0; if (bus) bus.wet.gain.value = here.wet; lights.length = 0; dec.list.length = 0; glo.list.length = 0; lowSteam.length = 0; sh.live = 0; hold = kick = quake = dim = gather = 0; }
  function makeFx() {
    const cap = CAP();
    sh = inst(new THREE.BoxGeometry(1, 1, 1), cap, [['iA', 4], ['iC', 4]], new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uL: U.uL, uLc: U.uLc, uDay: U.uDay },
      vertexShader: `attribute vec4 iA, iC; varying vec3 vC, vN; varying vec4 vL; uniform float uTime, uDay; uniform vec4 uL[4]; uniform vec3 uLc[4];
        void main() { float s = iC.a, a = s * 6.283 + uTime * (2.0 + s * 6.0), b = s * 40.0 + uTime * (1.5 + fract(s * 7.0) * 5.0); mat3 r = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)) * mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
          float far = distance(iA.xyz, cameraPosition), size = iA.w * (iA.w > 0.05 ? smoothstep(0.7, 3.4, far) : 1.0); // 눈앞을 지나는 조각이 화면을 덮지 않게
          vec3 n = r * normal, p = r * position * size + iA.xyz; float hot = smoothstep(1.35, 2.2, iC.r + iC.g + iC.b * 0.4) * smoothstep(0.12, 0.4, iC.r - iC.b);
          vec3 lit = vec3(0.5 + 0.2 * n.y + 0.08 * n.x) + uDay * vec3(0.44, 0.36, 0.28); for (int i = 1; i < 3; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.01, k = max(0.0, 1.0 - l / uL[i].w); lit += uLc[i] * k * k * (0.12 + 0.55 * max(0.0, dot(n, d / l))); }
          vC = iC.rgb * mix(min(lit, vec3(1.5)), vec3(0.98 + 0.1 * n.y), hot); vN = normal; vL = vec4(position + 0.5, s); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vC, vN; varying vec4 vL; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main() { vec3 a = abs(vN); vec2 q = a.x > 0.5 ? vL.yz : a.y > 0.5 ? vL.xz : vL.xy; vec2 g = floor(q * 4.999); float e = g.x < 0.5 || g.y < 0.5 ? 0.86 : 1.0; gl_FragColor = vec4(vC * e * (0.82 + 0.34 * h(g + floor(vL.w * 97.0) + a.xy * 7.0)), 1.0); }`,
    }));
    Object.assign(sh, { s: new Float32Array(cap * 20), live: 0 });
    const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
    const flatQuad = quadGeo(); { const p = flatQuad.attributes.position; for (let i = 0; i < 4; i++) p.setXYZ(i, p.getX(i), 0, -p.getY(i)); }
    dec = inst(flatQuad, 72, [['iA', 4], ['iC', 4], ['iK', 3]], new THREE.ShaderMaterial({
      ...PRE, uniforms: { uTime: U.uTime, uDay: U.uDay }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: `attribute vec4 iA, iC; attribute vec3 iK; varying vec2 vP; varying vec4 vC; varying vec3 vK; varying float vR; void main() { vR = iA.w; vP = position.xz; vC = iC; vK = iK; float s = sin(iK.y), c = cos(iK.y); vec3 p = vec3(position.x * c + position.z * s, 0.0, -position.x * s + position.z * c) * iA.w + iA.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      // 종류: 0 그림자 1 그을음(p = 남은 열) 2 땅이 갈라지는 예고(p = 0→1) 3 퍼지는 고리 4 빛 웅덩이 5 조준 원 6 용암
      fragmentShader: `uniform float uTime, uDay; varying vec2 vP; varying vec4 vC; varying vec3 vK; varying float vR;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float crack(vec2 p, float n) { float a = atan(p.y, p.x) / 6.2832 * n, d = length(p), c = floor(a), u = d * vR * 2.6, w = mix(h(vec2(floor(u), c)), h(vec2(floor(u) + 1.0, c)), fract(u)) - 0.5; return step(abs(fract(a) - 0.5 + w * 0.75) * d * vR * 6.2832 / n, 0.045 + 0.03 * h(vec2(c, 3.0))) * step(d, 0.55 + 0.45 * h(vec2(c, 9.0))); }
        void main() { float k = vK.x + 0.5, p = vK.z; float px = max(8.0, vR * 16.0); vec2 q = (floor(vP * px) + 0.5) / px; float d = length(q), a = 0.0; vec3 c = vec3(0.0);
          if (k < 1.0) { a = smoothstep(1.0, 0.1, length(vP)) * vC.a; }
          else if (k < 2.0 && uDay > 0.5) { float t = atan(vP.y, vP.x), l = length(vP) + 0.09 * sin(t * 5.0 + vR * 3.0) + 0.06 * sin(t * 11.0 + 1.7), e = smoothstep(1.0, 0.25, l); a = e * 0.62 * vC.a; c = vC.rgb * smoothstep(0.75, 0.1, l) * p * 0.45; } // 흙과 풀 위에서는 돌바닥의 금 대신 번진 그을음
          else if (k < 2.0) { float e = smoothstep(1.0, 0.35, d + (h(floor(vP * vR * 4.0)) - 0.5) * 0.3 + (h(q) - 0.5) * 0.08); a = e * 0.68 * vC.a; c = vC.rgb * crack(q, 11.0) * p * 1.1 + vC.rgb * e * p * 0.1; }
          else if (k < 3.0) { float g = step(d, 0.15 + p * 0.85), r = step(abs(d - 0.95) * vR, 0.09) * step(0.12, fract(atan(q.y, q.x) * 2.5 + uTime * 0.6)); c = vC.rgb * (r * 0.8 + crack(q, 13.0) * g * (0.55 + 0.6 * p) + smoothstep(1.0, 0.0, d) * p * 0.3) * step(d, 1.0) * vC.a; a = step(d, 0.97) * 0.35 * p; }
          else if (k < 4.0) { float r = smoothstep(0.34, 0.0, abs(d - p * 0.92) * vR); c = vC.rgb * r * vC.a; }
          else if (k < 5.0) { float r = max(0.0, 1.0 - length(vP)); c = vC.rgb * r * r * vC.a; }
          else if (k < 6.0) { float r = step(abs(d - 0.95) * vR, 0.075) * step(0.35, fract(atan(q.y, q.x) * 3.8197 + uTime * 0.5)) + step(abs(d - 0.95 + 0.26 / vR) * vR, 0.035) * 0.55; c = vC.rgb * r * vC.a; a = r * 0.3 * vC.a; }
          else { float n = h(floor(q * 9.0) + floor(uTime * 3.0 + h(floor(q * 9.0)) * 3.0)), e = step(d + (h(floor(q * 6.0)) - 0.5) * 0.22, 0.86); c = mix(vec3(0.72, 0.1, 0.01), vec3(1.0, 0.72, 0.18), n * n) * e * vC.a; a = e * vC.a; }
          gl_FragColor = vec4(c / max(1.0, max(c.r, max(c.g, c.b))), min(a, 1.0)); }`,
    })); dec.m.renderOrder = 2; dec.list = [];
    glo = inst(quadGeo(), 72, [['iA', 4], ['iC', 4]], new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      vertexShader: 'attribute vec4 iA, iC; varying vec2 vP; varying vec3 vC; void main() { vP = position.xy; vC = iC.rgb * iC.a; vec4 v = viewMatrix * vec4(iA.xyz, 1.0); v.xyz -= normalize(v.xyz) * min(iA.w * 0.4, -v.z * 0.4); v.xy += position.xy * iA.w; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 vP; varying vec3 vC; void main() { float d = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vC * (d * d * 0.6 + d * d * d * d * d * 0.7), 1.0); }',
    })); glo.m.renderOrder = 4; glo.list = [];
  }
  /* 파편 하나. c0에서 c1로 식으며 작아진다. o: { g 중력, d 저항, w 늦게 시작, sw 축을 도는 빠르기, cx, cz } */
  const F = 20;
  function shard(x, y, z, vx, vy, vz, life, size, c0, c1, o) {
    if (!sh) return;
    let i = sh.live; if (i >= sh.cap - 90) { i = (Math.random() * sh.live) | 0; if (sh.s[i * F + 8] > 0.09) return; } else sh.live++; // 상한에 닿으면 작은 것부터 양보한다
    const s = sh.s, k = i * F; o = o || {};
    s[k] = x; s[k + 1] = y; s[k + 2] = z; s[k + 3] = vx; s[k + 4] = vy; s[k + 5] = vz; s[k + 6] = life; s[k + 7] = life; s[k + 8] = size; s[k + 9] = o.g === undefined ? -9 : o.g; s[k + 10] = o.d || 0; s[k + 11] = o.w || 0;
    s[k + 12] = c0[0]; s[k + 13] = c0[1]; s[k + 14] = c0[2]; s[k + 15] = c1[0]; s[k + 16] = c1[1]; s[k + 17] = c1[2]; s[k + 18] = Math.random(); s[k + 19] = o.sw || 0;
    if (o.sw) { s[k + 3] = o.cx; s[k + 5] = o.cz; }
  }
  // 이번 프레임에만 보이는 파편 (날아가는 탄의 몸, 고리의 구슬)
  function now(x, y, z, size, c, seed) { if (!sh || sh.n >= sh.cap) return; const i = sh.n++ * 4, A = sh.a.iA, B = sh.a.iC; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = size; B[i] = c[0]; B[i + 1] = c[1]; B[i + 2] = c[2]; B[i + 3] = seed || 0; }
  function stepShards(dt) {
    const s = sh.s;
    for (let i = 0; i < sh.live; i++) {
      const k = i * F;
      if (s[k + 11] > 0) { s[k + 11] -= dt; continue; }
      if ((s[k + 6] -= dt) <= 0) { const l = --sh.live; if (l !== i) s.copyWithin(k, l * F, l * F + F); i--; continue; }
      const dr = Math.max(0, 1 - s[k + 10] * dt);
      if (s[k + 19]) { const cx = s[k + 3], cz = s[k + 5], a = s[k + 19] * dt, dx = s[k] - cx, dz = s[k + 2] - cz, c = Math.cos(a), q = Math.sin(a), out = 1 + s[k + 10] * dt; s[k] = cx + (dx * c - dz * q) * out; s[k + 2] = cz + (dx * q + dz * c) * out; }
      else { s[k + 3] *= dr; s[k + 5] *= dr; s[k] += s[k + 3] * dt; s[k + 2] += s[k + 5] * dt; }
      s[k + 4] = s[k + 4] * (s[k + 19] ? 1 : dr) + s[k + 9] * dt; s[k + 1] += s[k + 4] * dt;
      if (s[k + 1] < s[k + 8] * 0.5 && s[k + 4] < 0) { s[k + 1] = s[k + 8] * 0.5; s[k + 4] *= -0.35; if (!s[k + 19]) { s[k + 3] *= 0.6; s[k + 5] *= 0.6; } }
      if (here.wall && Math.abs(s[k]) > here.wall) { s[k] = Math.sign(s[k]) * here.wall; if (!s[k + 19]) s[k + 3] *= -0.4; }
    }
    const A = sh.a.iA, B = sh.a.iC;
    for (let i = 0; i < sh.live && sh.n < sh.cap; i++) {
      const k = i * F; if (s[k + 11] > 0) continue;
      const t = 1 - s[k + 6] / s[k + 7], e = Math.min(1, Math.max(0, (t - 0.18 - 0.3 * s[k + 18]) * 4.5)), q = e * e * (3 - 2 * e), // 저마다 다른 때에 빠르게 식는다: 한꺼번에 천천히 섞이면 가운데 색이 탁해진다
        n = sh.n++ * 4;
      A[n] = s[k]; A[n + 1] = s[k + 1]; A[n + 2] = s[k + 2]; A[n + 3] = s[k + 8] * Math.min(1, t * 14 + 0.4) * (1 - t * t);
      B[n] = mix(s[k + 12], s[k + 15], q); B[n + 1] = mix(s[k + 13], s[k + 16], q); B[n + 2] = mix(s[k + 14], s[k + 17], q); B[n + 3] = s[k + 18];
    }
    shown = sh.n; sh.flush();
  }
  let shown = 0;
  const some = (n) => Math.max(1, Math.round(n * (gfx.particles < 0.5 ? 0.45 : gfx.particles < 0.99 ? 0.7 : 1) * (IS_TOUCH ? 0.75 : 1)));
  const floorAt = (x, z) => here.floorAt(x, z);
  // 바닥 무늬 { kind, x, z, r, c, life, at(t) → { a, p, r } }
  function mark(kind, x, z, r, c, life, at) { const m = { kind, x, z, r, c, life, t: 0, at, rot: RND() * 6.28, y: here.floorAt(x, z, kind) + 0.05 }; dec.list.push(m); if (dec.list.length > 34) dec.list.shift(); return m; }
  function put(kind, x, y, z, r, c, a, p, rot) { if (dec.n >= dec.cap) return; const i = dec.n++, A = dec.a.iA, B = dec.a.iC, K = dec.a.iK; A[i * 4] = x; A[i * 4 + 1] = y; A[i * 4 + 2] = z; A[i * 4 + 3] = r; B[i * 4] = c[0]; B[i * 4 + 1] = c[1]; B[i * 4 + 2] = c[2]; B[i * 4 + 3] = a; K[i * 3] = kind; K[i * 3 + 1] = rot || 0; K[i * 3 + 2] = p || 0; }
  function glow(x, y, z, r, c, a) { if (!glo || glo.n >= glo.cap || a <= 0.004) return; const i = glo.n++ * 4, A = glo.a.iA, B = glo.a.iC; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = r; B[i] = c[0]; B[i + 1] = c[1]; B[i + 2] = c[2]; B[i + 3] = a; }
  function puff(x, y, z, r, c, a, life, grow) { glo.list.push({ x, y, z, r, c, a, life, t: 0, grow: grow || 0 }); }
  /* 마법의 빛: 번쩍 밝아졌다가 식는다. 가장 센 셋만 셰이더로 보낸다 */
  const lights = [];
  function light(x, y, z, range, c, power, life, peak) { if (!feel.flash) power *= 0.45; lights.push({ x, y, z, range, c, power, life, t: 0, peak: peak || 0.03 }); }
  function stepLights(dt) {
    for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.t += dt; l.v = l.t < l.peak ? 0.35 + 0.65 * l.t / l.peak : Math.pow(Math.max(0, 1 - (l.t - l.peak) / (l.life - l.peak)), 1.7); if (l.t >= l.life) lights.splice(i, 1); }
    lights.sort((a, b) => b.power * b.v - a.power * a.v);
    for (let i = 0; i < 3; i++) { const l = lights[i], v = U.uL.value[i + 1], c = U.uLc.value[i + 1]; if (!l) { c.set(0, 0, 0); continue; } v.set(l.x, l.y, l.z, l.range); const k = l.power * l.v; c.set(l.c[0] * l.c[0] * k, l.c[1] * l.c[1] * k, l.c[2] * l.c[2] * k); }
  }

  /* ---------------- 방 안의 공기: 달빛 기둥, 떠도는 먼지, 화로의 불꽃 ---------------- */
  function makeAir() {
    const g = new THREE.Group(), add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation };
    const cone = new THREE.CylinderGeometry(AL.hole, AL.hole + (R3.h + 0.6) * SPREAD, R3.h + 0.6, 48, 1, true);
    const shaft = new THREE.Mesh(cone, new THREE.ShaderMaterial({ ...add, side: THREE.BackSide, uniforms: { uMoon: U.uMoon, uTime: U.uTime },
      vertexShader: 'varying vec3 vN, vP; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(vec3(position.x, 0.0, position.z)); vP = w.xyz; vY = uv.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uMoon, uTime; varying vec3 vN, vP; varying float vY;
        void main() { vec3 v = vP - cameraPosition; float e = abs(dot(normalize(vN), normalize(vec3(v.x, 0.0, v.z)))); float a = atan(vN.x, vN.z);
          float s = 0.8 + 0.12 * sin(a * 9.0 + uTime * 0.13) + 0.1 * sin(a * 23.0 - uTime * 0.21); float i = smoothstep(0.02, 0.6, e) * (0.55 + 0.45 * e) * s * (0.46 + 0.54 * vY * vY) * (0.3 + 0.7 * smoothstep(0.0, 0.2, vY));
          gl_FragColor = vec4(mix(vec3(0.17, 0.33, 0.74), vec3(0.42, 0.62, 1.0), vY * vY) * i * uMoon * 0.86, 1.0); }` }));
    shaft.position.set(AL.x, (R3.h + 0.6) / 2, AL.z); shaft.renderOrder = 3; shaft.frustumCulled = false; g.add(shaft);
    const n = IS_TOUCH ? 130 : 190, p = new Float32Array(n * 3), q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const inside = i < n * 0.62, a = rr(0, 6.28), r = Math.sqrt(rnd()) * 3.1; p[i * 3] = inside ? Math.sin(a) * r : rr(-6.5, 6.5); p[i * 3 + 1] = rr(0.3, inside ? 10 : 5); p[i * 3 + 2] = inside ? AL.z + Math.cos(a) * r : rr(-15, 14); q[i * 3] = rnd(); q[i * 3 + 1] = rr(0.5, 1.4); q[i * 3 + 2] = inside ? 1 : 0; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(p, 3)); mg.setAttribute('aQ', new THREE.BufferAttribute(q, 3));
    const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ ...add, uniforms: { uMoon: U.uMoon, uTime: U.uTime, uCap: U.uCap, uFire: U.uFire },
      vertexShader: `attribute vec3 aQ; uniform float uTime, uMoon, uCap; uniform vec4 uFire; varying vec3 vC; void main() { float t = uTime * 0.12 * aQ.y + aQ.x * 60.0; vec3 p = position + vec3(sin(t * 1.7), 0.0, cos(t * 1.3)) * 0.35; float top = aQ.z > 0.5 ? 10.0 : 5.0; p.y = mod(position.y - uTime * 0.09 * aQ.y, top);
        float tw = 0.45 + 0.55 * sin(uTime * (1.0 + aQ.x * 2.0) + aQ.x * 90.0); vC = aQ.z > 0.5 ? vec3(0.75, 0.88, 1.0) * uMoon * tw * 0.85 : vec3(1.0, 0.66, 0.3) * tw * 0.42 * uFire.z; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uCap * 0.026 * aQ.y / -v.z, 1.0, 9.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }' }));
    motes.frustumCulled = false; motes.renderOrder = 3; g.add(motes);
    // 화로: 노랑 → 주황 → 빨강으로 식으며 작아지는 상자 불꽃과, 높이 떠오르는 불티
    const fl = 26, em = 7, all = D.BRAZIERS.length * (fl + em), fire = inst(new THREE.BoxGeometry(1, 1, 1), all, [['iA', 4], ['iC', 4]], new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uFire: U.uFire },
      // iA: 화로 안의 자리 x, 화로 x, 화로 z, 화로 안의 자리 z / iC: 난수 둘, 화로 번호, 불티인가
      vertexShader: `attribute vec4 iA, iC; uniform float uTime; uniform vec4 uFire; varying vec3 vC;
        void main() { float on = clamp(uFire[int(iC.z + 0.5)], 0.0, 1.0), ember = iC.w, t = fract(uTime * mix(1.15, 0.22, ember) * (0.75 + iC.x * 0.5) + iC.y), k = 1.0 - t;
          vec3 o = ember > 0.5 ? vec3(sin(t * 9.0 + iC.y * 50.0) * 0.5 * t + iA.x * 0.6, t * 3.6, cos(t * 7.0 + iC.y * 30.0) * 0.5 * t + iA.w * 0.6) : vec3(iA.x * (1.0 - t * 0.75) + sin(uTime * 6.0 + iC.y * 20.0) * 0.05 * t, t * (0.75 + iC.x * 0.7), iA.w * (1.0 - t * 0.75));
          float s = (ember > 0.5 ? 0.036 * k : (0.085 + iC.x * 0.12) * sqrt(k) * smoothstep(0.0, 0.1, t)) * on, a = uTime * 3.0 + iC.y * 40.0; mat3 r = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a));
          vC = ember > 0.5 ? vec3(1.0, 0.55, 0.15) : t < 0.24 ? mix(vec3(1.0, 0.95, 0.62), vec3(1.0, 0.76, 0.22), t * 4.0) : mix(vec3(1.0, 0.6, 0.12), vec3(0.8, 0.13, 0.02), (t - 0.24) * 1.4); vC *= 0.9 + 0.16 * normal.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(r * position * s * vec3(1.0, 1.35, 1.0) + vec3(iA.y, 1.2, iA.z) + o, 1.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }' }));
    D.BRAZIERS.forEach((b, i) => { for (let k = 0; k < fl + em; k++) { const j = (i * (fl + em) + k) * 4, a = rr(0, 6.28), r = Math.sqrt(rnd()) * 0.3; fire.a.iA.set([Math.sin(a) * r, b.x, b.z, Math.cos(a) * r], j); fire.a.iC.set([rnd(), rnd(), i, k < fl ? 0 : 1], j); } });
    fire.n = all; fire.flush(); fire.m.visible = true; g.add(fire.m);
    return g;
  }

  /* ============================================================ 소리: 전부 그 자리에서 합성한다. 돌로 된 큰 방의 2초 울림을 함께 만든다 ============================================================ */
  let bus = null;
  const snd = () => { const ac = audio(); if (!ac) return null; if (!bus) makeBus(ac); return ac; };
  function makeBus(ac) {
    const out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(Settings.out(ac));
    const dry = ac.createGain(), wet = ac.createGain(), conv = ac.createConvolver(), n = ac.sampleRate * 2.1 | 0, ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.7 - 0.55 * t); d[i] = lp * Math.pow(1 - t, 3.2) * (i < 900 ? i / 900 : 1); } }
    conv.buffer = ir; dry.connect(out); conv.connect(wet); wet.connect(out); wet.gain.value = here.wet; dry.connect(conv);
    bus = { ac, out, dry, wet, conv, loops: [] };
  }
  // 소리 하나를 어디에 놓을지: 방 안의 자리 → 좌우와 크기
  function place(ac, at, gain) {
    const g = ac.createGain(); let pan = 0, k = 1;
    if (at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, d = Math.hypot(dx, dz) || 1; pan = clamp((dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / d, -1, 1) * Math.min(1, d / 3) * 0.8; k = 1 / (1 + d * 0.055); }
    if (ac.createStereoPanner && pan) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus.dry); } else g.connect(bus.dry);
    return [g, gain * k];
  }
  function hiss(f0, f1, dur, gain, o) {
    const ac = snd(); if (!ac) return; o = o || {}; const t = ac.currentTime + (o.w || 0), [g, v] = place(ac, o.at, gain), s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = bus.noise || (bus.noise = noiseBuffer(ac, 2)); s.loop = true; f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const a = o.a || 0.004; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, gain, o) {
    const ac = snd(); if (!ac) return; o = o || {}; const t = ac.currentTime + (o.w || 0), [g, v] = place(ac, o.at, gain), s = ac.createOscillator();
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const a = o.a || 0.004;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); f.connect(g); } else s.connect(g); s.start(t); s.stop(t + dur + 0.05);
  }
  const bell = (f, gain, w, at) => { tone(f, f * 0.999, 2.2, gain, { w, at }); tone(f * 2.76, f * 2.75, 1.1, gain * 0.35, { w, at }); tone(f * 5.4, f * 5.38, 0.5, gain * 0.16, { w, at }); };
  const step = (w, k) => { tone(95, 45, 0.12, 0.3 * k, { w }); hiss(1400, 300, 0.1, 0.12 * k, { w }); };
  const growl = (at, w) => { tone(130 + RND() * 40, 62, 0.5, 0.13, { at, w, type: 'sawtooth', lp: 420, a: 0.08 }); hiss(500, 180, 0.45, 0.07, { at, w, a: 0.06 }); };
  // 터지는 소리는 성질이 정한다. k: 차지 0~1
  const BOOM = {
    fire(at, k) { tone(120, 34, 0.35 + 0.6 * k, 0.55 + 0.3 * k, { at }); hiss(1800, 70, 0.4 + 0.7 * k, 0.5, { at }); for (let i = 0; i < 5; i++) hiss(2600, 1200, 0.03, 0.14, { at, w: 0.12 + RND() * 0.6, type: 'bandpass' }); },
    water(at, k) { hiss(2400, 260, 0.55, 0.46, { at }); tone(210, 70, 0.3, 0.3, { at }); for (let i = 0; i < 6; i++) tone(500 + RND() * 900, 900 + RND() * 900, 0.06, 0.07, { at, w: 0.08 + RND() * 0.4 }); },
    wind(at, k) { hiss(700, 5200, 0.28, 0.34, { at, type: 'bandpass', q: 1.6 }); hiss(4200, 800, 0.4, 0.2, { at, type: 'highpass', w: 0.05 }); },
    earth(at, k) { tone(84, 30, 0.45 + 0.4 * k, 0.8, { at }); hiss(700, 70, 0.35, 0.55, { at }); for (let i = 0; i < 9; i++) hiss(1500 + RND() * 900, 500, 0.045, 0.16, { at, w: 0.1 + RND() * 0.7, type: 'bandpass', q: 3 }); },
    steam(at, k) { tone(100, 32, 0.4 + 0.5 * k, 0.6, { at }); hiss(900, 90, 0.4, 0.4, { at }); hiss(5200, 1900, 0.9 + 0.9 * k, 0.2, { at, type: 'bandpass', a: 0.05 }); },
    storm(at, k) { tone(110, 40, 0.45, 0.45, { at }); hiss(500, 3200, 0.5, 0.32, { at, type: 'bandpass' }); hiss(1600, 120, 0.7, 0.34, { at, w: 0.06 }); },
    lava(at, k) { tone(66, 26, 1, 0.8, { at }); hiss(500, 60, 0.9, 0.5, { at }); for (let i = 0; i < 4; i++) tone(90 + RND() * 60, 190, 0.12, 0.2, { at, w: 0.2 + RND() * 0.8 }); },
  };
  // 고른 효과음(src/spell-sfx.ts)을 먼저 쓰고, 아직 쓸 수 없으면 위의 코드 소리를 낸다
  const picked = (name) => { const ac = snd(); return ac && SpellSfx.ready(name, ac) ? ac : null; };
  function boom(prop, at, k) {
    prop = lookOf(prop); const name = 'impact_' + (prop === 'storm' ? 'firestorm' : prop), ac = picked(name); if (!ac) { BOOM[prop](at, k); return; }
    const [g, v] = place(ac, at, 0.8 + 0.3 * k); g.gain.value = v; SpellSfx.play(name, ac, g);
  }
  function ambience(on) {
    if (!bus) return; for (const l of bus.loops.splice(0)) { try { l.stop(); } catch (e) {} } if (!on) return;
    const ac = bus.ac, loop = (f, q, type, gain, rate) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), d = ac.createGain(); s.buffer = bus.noise || (bus.noise = noiseBuffer(ac, 2)); s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = gain; l.frequency.value = rate; d.gain.value = gain * 0.6; l.connect(d); d.connect(g.gain); s.connect(b); b.connect(g); g.connect(bus.out); s.start(); l.start(); bus.loops.push(s, l); };
    loop(190, 1.2, 'lowpass', 0.035, 0.09); loop(420, 5, 'bandpass', 0.02, 0.06); loop(900, 0.8, 'bandpass', 0.008, 2.3); // 먼 바람 둘, 불
  }
  let nextDrip = 2, nextPop = 1;
  function stepAmbience(dt) {
    if (!bus) return;
    if ((nextDrip -= dt) <= 0) { nextDrip = fr(2.2, 6); const f = fr(700, 1300), at = { x: fr(-6, 6), z: fr(-15, 5) }; tone(f, f * 1.7, 0.07, 0.05, { at }); tone(f * 1.2, f * 1.9, 0.05, 0.025, { at, w: 0.11 }); }
    if ((nextPop -= dt) <= 0) { nextPop = fr(0.12, 0.8); const b = D.BRAZIERS[RND() * 4 | 0]; hiss(fr(1500, 3600), 900, 0.025, 0.05, { at: b, type: 'bandpass', q: 2 }); }
  }
  const buzz = (ms) => { if (feel.buzz && IS_TOUCH && navigator.vibrate) navigator.vibrate(ms); };

  /* ============================================================ 마법: 성질은 색과 움직임, 형태는 모양을 정한다 ============================================================ */
  // 성질마다의 버릇: g 중력, up 위로, smoke 바깥 껍질이 오래 떠 있는가, big 조각 크기
  const WAY = { fire: { g: 1.5, up: 1, big: 1 }, water: { g: -15, up: 1.25, big: 0.8 }, wind: { g: 0, up: 0.8, big: 0.6, swirl: 9 }, earth: { g: -17, up: 1.1, big: 1.75 }, steam: { g: 1.4, up: 1, big: 1.25, smoke: 1 }, storm: { g: 1.5, up: 1, big: 0.9, swirl: 6 }, lava: { g: -14, up: 1.35, big: 1.2 } };
  const around = (r) => { const a = RND() * 6.283, d = Math.sqrt(RND()) * r; return [Math.sin(a) * d, Math.cos(a) * d, a]; };
  const FX = {
    // 둥글게 터진다 (탄)
    bolt(at, r, k, c, w, prop) {
      const ball = (n, sp, size, life, c0, c1, o) => { for (let i = some(n * k); i > 0; i--) { const a = RND() * 6.283, u = RND() * 1.7 - 0.55, h = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))), v = sp * fr(0.55, 1.1); shard(at.x + Math.sin(a) * h * r * 0.12, Math.max(0.1, at.y), at.z + Math.cos(a) * h * r * 0.12, Math.sin(a) * h * v, u * v * w.up + 1.6, Math.cos(a) * h * v, life * fr(0.6, 1.1), size * w.big * fr(0.6, 1.15), c0, c1, { g: w.g, d: 2.6, w: RND() * 0.05, ...o }); } };
      ball(20, r * 1.5, 0.3, 0.42, c[0], c[1]); ball(46, r * 2.9, 0.23, 0.6, c[1], c[2]); ball(34, r * 4, 0.16, 0.75, c[2], c[3], { w: 0.05 });
      ball(w.smoke ? 46 : 16, r * 1.9, w.smoke ? 0.34 : 0.2, w.smoke ? 1.7 : 1.1, c[3], c[3], { w: 0.1 + RND() * 0.1, d: 2, g: w.smoke ? 1.2 : w.g * 0.6 });
      ball(14, r * 2.2, 0.055, 1.9, c[1], c[2], { g: -2.4, d: 0.8 });
    },
    // 땅에서 기둥으로 솟는다: 심 → 불 → 껍질 → 바깥이 안에서부터 차례로 (솟음)
    erupt(at, r, k, c, w) {
      const col = (n, rad, v0, v1, out, size, life, c0, c1, w0, w1, o) => { for (let i = some(n * k); i > 0; i--) { const [x, z, a] = around(rad); shard(at.x + x, 0.15 + RND() * 0.4, at.z + z, Math.sin(a) * out * RND(), fr(v0, v1) * w.up, Math.cos(a) * out * RND(), life * fr(0.65, 1.15), size * w.big * fr(0.55, 1.2), c0, c1, { g: -13, d: 0.5, w: fr(w0, w1), ...o }); } };
      // 0.5초 동안 아래에서 계속 밀어 올려 하나의 굵은 기둥으로 읽히게 한다
      col(46, r * 0.16, 9, 17, 0.35, 0.34, 0.72, c[0], c[1], 0, 0.42, { d: 1.7 }); col(96, r * 0.3, 7, 15.5, 0.9, 0.29, 0.85, c[1], c[2], 0.01, 0.46, { d: 1.6 }); col(54, r * 0.42, 4, 12, 2.1, 0.2, 0.95, c[2], c[3], 0.06, 0.4, { d: 1.2 });
      // 심지: 기둥 허리에 뭉쳐 끝까지 밝다. 눈이 갈 한 곳
      for (let i = some(30 * k); i > 0; i--) { const [x, z, a] = around(r * 0.3); shard(at.x + x * 0.7, fr(1.1, 2.4), at.z + z * 0.7, Math.sin(a) * fr(0, 0.7), fr(0.6, 2.6), Math.cos(a) * fr(0, 0.7), fr(0.55, 1), fr(0.18, 0.36) * w.big, c[0].map((v, q) => mix(v, c[1][q], 0.3)), c[1], { g: 0.4, d: 1.8, w: fr(0.02, 0.34) }); }
      if (w.smoke) col(140, r * 0.34, 7, 15, 1.0, 0.3, 2.2, c[2], c[3], 0.1, 0.6, { g: -0.9, d: 1.9 }); else col(30, r * 0.6, 2, 8, 2.4, 0.18, 1.2, c[3], c[3], 0.1, 0.4);
      col(22, r * 0.5, 7, 13, 2.8, 0.06, 2.5, c[1], c[2], 0.1, 0.5, { g: -5, d: 0.5 });
      for (let i = some(13 * k); i > 0; i--) { const [x, z, a] = around(r * 0.8), v = fr(2, 5.5); shard(at.x + x, 0.2, at.z + z, Math.sin(a) * v, fr(4, 9), Math.cos(a) * v, 1.5, fr(0.14, 0.36), STONE[i % 3], STONE[1], { g: -16, w: 0.03 }); }
    },
    // 옆으로 길게 베고 지나간다 (칼날)
    blade(at, r, k, c, w, prop, dir) {
      const l = dir ? Math.hypot(dir.x, dir.z) || 1 : 1, dx = dir ? dir.x / l : 0, dz = dir ? dir.z / l : 1, y = Math.max(0.5, Math.min(2.2, at.y));
      for (let i = some(44 * k); i > 0; i--) { const u = RND() * 2 - 1, v = fr(5, 13) * (1 - 0.5 * Math.abs(u)), q = i % 3; shard(at.x - dz * u * r * 1.5, y + fr(-0.12, 0.12), at.z + dx * u * r * 1.5, dx * v - dz * u * 2.5, fr(-0.4, 2.2), dz * v + dx * u * 2.5, fr(0.25, 0.55), fr(0.07, 0.2) * w.big, c[q], c[q + 1], { g: w.g * 0.4, d: 3.4 }); }
      for (let i = some(12 * k); i > 0; i--) shard(at.x, y, at.z, fr(-3, 3) + dx * 3, fr(1, 5), fr(-3, 3) + dz * 3, 0.8, 0.07, c[1], c[2], { g: -6 });
    },
    // 돌던 것이 풀리며 흩어진다 (회오리)
    whirl(at, r, k, c, w) { for (let i = some(56 * k); i > 0; i--) { const a = RND() * 6.283, y = RND() * 4, q = r * (0.3 + y * 0.16); shard(at.x + Math.sin(a) * q, 0.2 + y, at.z + Math.cos(a) * q, 0, fr(0.5, 3), 0, fr(0.5, 1), fr(0.1, 0.24) * w.big, c[i % 3], c[i % 3 + 1], { g: 0, d: 1.6, sw: 7, cx: at.x, cz: at.z }); } },
  };
  const castOf = new WeakMap();
  let hold = 0, dim = 0, kick = 0, quake = 0, gather = 0;
  // 터지는 순간. size 1이 본 타격이고, 끝까지 차지한 마법만 멈춤·흔들림·화각이 함께 온다
  function splash(cast, at, r, size, dir) {
    const { form } = cast.plan, prop = lookOf(cast.plan.prop), c = palOf(cast.plan.prop), w = WAY[prop], /* prop: 그림을 빌려 온 옛 속성 */ full = cast.c >= 0.95, k = (0.3 + 0.7 * cast.c) * size * (cast.plan.count > 1 ? 0.6 : 1), first = size >= 1 && !castOf.has(cast);
    (FX[size >= 1 ? form : 'bolt'])(at, r * (size >= 1 ? 1 : 0.8), k, c, w, prop, dir);
    const y = Math.max(0.6, at.y), up = form === 'erupt', away = Math.hypot(at.x - camera.position.x, at.z - camera.position.z), far = Math.min(1, Math.max(0.16, (away - 1.5) / 9)); // 코앞에서 터질수록 번지는 빛을 줄인다: 화면이 하얗게 덮이면 아무것도 읽히지 않는다
    const fl = (a) => a * (feel.flash ? 1 : 0.5) * size * far, hot = c[0].map((v, q) => mix(v, c[1][q], 0.55));
    light(at.x, y + (up ? 1.6 : 0.5), at.z, 5 + r * 2.4, c[1], (1.0 + 1.9 * cast.c) * size * (0.55 + 0.45 * far), form === 'blade' ? 0.3 : up ? 0.95 : 0.62, 0.08);
    puff(at.x, y + (up ? 1.3 : 0), at.z, r * (1.1 + 0.7 * cast.c), c[1], fl(0.42), 0.42, 1.2); puff(at.x, y, at.z, r * 0.42, c[0], fl(0.7), 0.16, 1.5);
    if (size >= 1 && full && form !== 'blade') { puff(at.x, y + (up ? 1.6 : 0.2), at.z, r * 1.25, c[1], fl(0.5), 0.95, 0.5); puff(at.x, y + (up ? 1.1 : 0), at.z, r * 0.5, hot, fl(0.65), up ? 1.05 : 0.6, 0.4); }
    if (at.y < 1.8 && form !== 'blade') {
      mark(3, at.x, at.z, r * 1.5, c[1], 0.42, (t) => ({ a: (1 - t) * 0.9, p: Math.sqrt(t) }));
      if (size >= 1) mark(1, at.x, at.z, r * 0.95, prop === 'water' || prop === 'wind' ? c[2] : c[1], 6.5, (t) => ({ a: Math.min(1, (1 - t) * 3) * (prop === 'water' || prop === 'wind' ? 0.35 : 1), p: Math.pow(Math.max(0, 1 - t * 2), 2) * (prop === 'water' ? 0.3 : 0.9) }));
      if (prop === 'steam' && full) lowSteam.push({ x: at.x, z: at.z, r, t: 0 });
    }
    if (size < 1) return;
    if (first) {
      castOf.set(cast, 1); boom(prop, at, cast.c); dim = Math.max(dim, 0.2 + 0.4 * cast.c);
      if (full) { hold = feel.freeze ? 0.06 : 0; kick = 0.4; quake = form === 'blade' ? 0.16 : 0.34; buzz(60); }
    } else if (form !== 'blade') boom(prop, at, cast.c * 0.5);
  }
  const lowSteam = [];
  /* 날아가고 도는 것의 모습. crafts마다 매 프레임 그린다 */
  function drawCraft(u, dt) {
    const o = u.den, p = o.plan, L = lookOf(p.prop), c = palOf(p.prop), w = WAY[L], t = o.t = (o.t || 0) + dt, pos = o.pos;
    if (o.kind === 'bolt') {
      const bit = o.size < 0.25, s = o.size * (bit ? 1.7 : L === 'earth' ? 1.55 : 1.15); // bit: 끝 촉매 목재로 튀어 나간 불붙은 조각
      now(pos.x, pos.y, pos.z, s * 1.15, c[L === 'earth' ? 1 : 0], 0.13);
      for (let i = 0; i < 6; i++) { const a = t * 13 + i * 1.047, b = i * 2.1 + t * 5; now(pos.x + Math.sin(a) * Math.cos(b) * s * 0.75, pos.y + Math.sin(b) * s * 0.75, pos.z + Math.cos(a) * Math.cos(b) * s * 0.75, s * 0.52, c[1 + i % 2], i * 0.13); }
      glow(pos.x, pos.y, pos.z, s * 4.6, c[1], 0.8); o.lamp.x = pos.x; o.lamp.y = pos.y; o.lamp.z = pos.z; o.lamp.t = 0.05;
      for (let i = some(dt * (bit ? 110 : 150)); i > 0; i--) { const q = RND(); shard(pos.x - o.vel.x * dt * q + fr(-s, s) * 0.6, pos.y - o.vel.y * dt * q + fr(-s, s) * 0.6, pos.z - o.vel.z * dt * q + fr(-s, s) * 0.6, fr(-0.8, 0.8), fr(-0.6, 0.9), fr(-0.8, 0.8), fr(0.18, 0.45) * (bit ? 1.9 : 1), s * fr(0.25, 0.65), c[bit && RND() < 0.4 ? 0 : 1], bit && L === 'steam' ? pal.fire[2] : c[L === 'steam' ? 3 : 2], { g: w.g * 0.3 }); }
    } else if (o.kind === 'blade') {
      const l = Math.hypot(o.vel.x, o.vel.z) || 1, dx = o.vel.x / l, dz = o.vel.z / l, n = 17, R = o.size;
      for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.7, s = Math.cos(a / 2.7 * Math.PI) * 0.17 + 0.05, f = Math.cos(a) * R - R * 0.35, q = Math.sin(a) * R * 1.12; now(pos.x + dx * f - dz * q, pos.y, pos.z + dz * f + dx * q, s, c[i % 3 === 1 ? 1 : 0], 0); if (i % 2) now(pos.x + dx * (f - 0.17) - dz * q, pos.y, pos.z + dz * (f - 0.17) + dx * q, s * 0.75, c[2], 0); if (RND() < 0.45) shard(pos.x + dx * f - dz * q, pos.y, pos.z + dz * f + dx * q, fr(-0.5, 0.5), fr(-0.3, 0.6), fr(-0.5, 0.5), 0.26, s * 0.8, c[1], c[2], { g: 0 }); }
      glow(pos.x, pos.y, pos.z, R * 1.9, c[1], 0.5); o.lamp.x = pos.x; o.lamp.y = pos.y + 0.4; o.lamp.z = pos.z; o.lamp.t = 0.05;
    } else if (o.kind === 'whirl') {
      // 세 가닥의 띠가 감겨 오르는 깔때기. 심은 밝고 바깥은 짙다
      const g = o.grow(), n = some(132), R = o.size, wob = (h) => Math.sin(t * 2.2 + h * 0.9) * 0.16 * h * 0.5;
      for (let i = 0; i < n; i++) { const f = (Math.floor(i / 3) * 3 + 1.5) / n, k = i % 3, h = f * 5 * g, a = f * 8.5 - t * 10 + k * 2.094 + (i * 0.37 % 1) * 0.35, q = R * (0.2 + 0.72 * Math.pow(f, 1.35)) * g; now(pos.x + wob(h) + Math.sin(a) * q, 0.12 + h, pos.z + Math.cos(a) * q, (0.17 + 0.15 * f + 0.08 * ((i * 7) % 5) / 4) * w.big, c[(i * 5) % 7 === 0 ? 0 : 1 + (i >> 2) % 2], (i * 0.37) % 1); }
      for (let i = some(18); i > 0; i--) { const f = i / 18, a = -t * 14 + i * 2.4; now(pos.x + wob(f * 4.4) + Math.sin(a) * R * 0.12, f * 4.4 * g, pos.z + Math.cos(a) * R * 0.12, 0.15, c[0], i * 0.11); }
      for (let i = some(dt * 60); i > 0; i--) { const a = RND() * 6.283; shard(pos.x + Math.sin(a) * R, fr(0.1, 3), pos.z + Math.cos(a) * R, 0, fr(0.5, 2.4), 0, 0.5, fr(0.05, 0.13), c[1 + (i & 1)], c[3], { g: 0, sw: 7, d: 0.7, cx: pos.x, cz: pos.z }); }
      put(4, pos.x, floorAt(pos.x, pos.z) + 0.05, pos.z, R * 1.5, c[1], 0.5 * g); glow(pos.x, 1.6, pos.z, R * 1.7, c[1], 0.22 * g); o.lamp.x = pos.x; o.lamp.y = 1.6; o.lamp.z = pos.z; o.lamp.t = 0.05;
    } else if (o.kind === 'erupt') {
      const k = o.wait(); if (k >= 1) return; const R = o.size, y = floorAt(pos.x, pos.z) + 0.06;
      put(2, pos.x, y, pos.z, R, L === 'steam' ? c[1] : c[1], 0.45 + 0.55 * k, k, o.rot);
      o.lamp.x = pos.x; o.lamp.y = 0.5; o.lamp.z = pos.z; o.lamp.t = 0.05; o.lamp.power = 1.6 * k * k;
      if (RND() < dt * 46 * (0.4 + k)) { const [x, z] = around(R * 0.85); shard(pos.x + x, 0.05, pos.z + z, 0, fr(0.7, 2.2) * (0.5 + k), 0, 0.5, fr(0.05, 0.15), RND() < 0.65 ? STONE[0] : c[1], STONE[1], { g: 0.6 }); }
    }
  }
  const lampOf = (p, power, range) => { const l = { x: 0, y: -9, z: 0, range, c: palOf(p.prop)[1], power: feel.flash ? power : power * 0.6, life: 0.4, t: 0, peak: 0.03, v: 0 }; lights.push(l); return l; };
  function dress(u, kind, cast, o) {
    u.den = { kind, plan: cast.plan, rot: RND() * 6, ...o, lamp: lampOf(cast.plan, kind === 'erupt' ? 0.1 : kind === 'whirl' ? 1.1 : 1.3 + 1.2 * cast.c, kind === 'whirl' ? 6 : 8) };
    if (u.mesh) u.mesh.visible = false; // 기본 도형은 숨기고 파편으로 그린다
    if (kind === 'erupt' && !cast.den) { cast.den = 1; if (!picked('cast_burst')) { tone(46, 88, 0.62, 0.34 * (0.4 + cast.c), { at: o.pos, a: 0.12 }); hiss(120, 700, 0.6, 0.2, { at: o.pos, a: 0.3 }); } }
    if (kind === 'bolt' && (castOf.has(cast) || !picked('cast_projectile'))) hiss(900, 3000, 0.16, 0.16, { type: 'bandpass' });
    return u;
  }
  function bolt(from, to, prop, c) { // 옮겨붙는 이빨: 꺾이며 이어지는 빛줄기
    const pc = palOf(prop), n = 16; let ox = 0, oy = 0;
    for (let i = 0; i <= n; i++) { const t = i / n; ox = i % 3 ? ox * 0.5 : fr(-0.3, 0.3); oy = i % 3 ? oy * 0.5 : fr(-0.25, 0.35); shard(mix(from.x, to.x, t) + ox, mix(from.y, to.y, t) + oy, mix(from.z, to.z, t) - ox, 0, 0.3, 0, 0.32, 0.16, pc[0], pc[1], { g: 0 }); }
    puff(to.x, to.y, to.z, 1.4, pc[1], 0.8, 0.3); hiss(5200, 1500, 0.2, 0.2, { at: to, type: 'highpass' });
  }
  function pool(at, r) { const L = WorkshopRules.LAVA_POOL; mark(6, at.x, at.z, r * 1.15, [1, 1, 1], L.life, (t) => ({ a: Math.min(1, t * 9, (1 - t) * 4) })); mark(4, at.x, at.z, r * 2.6, [1, 0.35, 0.06], L.life, (t) => ({ a: 0.5 * Math.min(1, t * 9, (1 - t) * 4) })); light(at.x, 0.7, at.z, 7, [1, 0.42, 0.1], 1.6, L.life, 0.2); }
  // 약한 불의 자취: 속성의 빛깔로 남아 있다가 꺼지기 전에 깜박인다
  function trail(at, r, prop, life) { const c = palOf(prop); mark(4, at.x, at.z, r * 2.3, c[1], life, (t) => ({ a: 0.55 * Math.min(1, t * 12, (1 - t) * 5) * (t > 0.85 && Math.sin(t * life * 34) < 0 ? 0.3 : 1) })); mark(3, at.x, at.z, r * 1.05, c[1], life, (t) => ({ a: 0.5 * Math.min(1, t * 12, (1 - t) * 5), p: 0.86 + 0.14 * Math.sin(t * life * 5) })); }
  // 시전하는 순간: 지팡이 고리가 번쩍인다
  function castFlash(k) {
    const t = wandTipWorld(), p = curPlan(), c = palOf(p ? p.prop : 'fire');
    puff(t.x, t.y, t.z, 0.35 + 0.35 * k, c[1], 0.9, 0.16); light(t.x, t.y, t.z, 8, c[1], 1.4 + 1.6 * k, 0.22);
    const d = aimDir(); for (let i = some(8 + 12 * k); i > 0; i--) shard(t.x, t.y, t.z, d.x * fr(1, 4) + fr(-1, 1), d.y * 2 + fr(-0.8, 1), d.z * fr(1, 4) + fr(-1, 1), fr(0.15, 0.35), fr(0.01, 0.025), c[0], c[1], { g: 0, d: 3 });
    tone(520 + 260 * k, 210, 0.1, 0.2); hiss(2600, 700, 0.12, 0.2, { type: 'bandpass' });
  }
  // 차지: 불씨가 고리로 감겨 들고, 방이 조금 어두워진다
  function stepGather(dt) {
    const on = charging && charge > 0 && playing; gather += ((on ? charge : 0) - gather) * Math.min(1, dt * 9);
    if (!on) { if (hum) { try { hum.o.stop(); } catch (e) {} hum = null; } return; }
    const t = wandTipWorld(), p = curPlan(); if (!p) return; const c = palOf(p.prop), s = wandBase.s;
    for (let i = 0; i < 9; i++) { const f = (U.uTime.value * 1.5 + i / 9) % 1, a = i * 2.4 + U.uTime.value * 7 + f * 5, q = (1 - f) * 0.34 * s * (0.5 + charge); _a.set(Math.sin(a) * q, Math.cos(a) * q, (1 - f) * 0.1).applyQuaternion(camera.quaternion); now(t.x + _a.x, t.y + _a.y, t.z + _a.z, (0.008 + 0.017 * f) * s * (0.5 + charge), c[i % 3], i * 0.11); }
    glow(t.x, t.y, t.z, (0.14 + 0.3 * charge) * s, c[1], 0.35 + 0.55 * charge);
    if (charge >= 0.99) glow(t.x, t.y, t.z, 0.2 * s, c[0], 0.5 + 0.3 * Math.sin(U.uTime.value * 26));
    const ac = bus && bus.ac; if (ac) { if (!hum) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; g.gain.value = 0.035; o.connect(g); g.connect(bus.dry); o.start(); hum = { o, g }; } hum.o.frequency.value = 110 + 210 * charge; hum.g.gain.value = 0.02 + 0.035 * charge; }
  }
  let hum = null;
  // 본편의 점 입자 요청을 파편으로 바꿔 그린다: 방 안의 효과가 모두 같은 재질로 보인다
  function particle(smoke, x, y, z, vx, vy, vz, life, r, g, b, grav, drag) {
    const c = [r, g, b]; shard(x, y, z, vx, vy, vz, life * (smoke ? 0.9 : 1), smoke ? fr(0.1, 0.24) : fr(0.04, 0.1), c, smoke ? [r * 0.6, g * 0.6, b * 0.65] : c, { g: grav || 0, d: drag || 0 });
  }
  function dust(x, y, z, n, r, sp) { for (let i = some(n); i > 0; i--) { const [dx, dz, a] = around(r); shard(x + dx, y + RND() * 0.3, z + dz, Math.sin(a) * sp * RND(), fr(0.4, 2.2), Math.cos(a) * sp * RND(), fr(0.6, 1.6), fr(0.1, 0.32), rgbOf('#8d7c6e'), rgbOf('#463f45'), { g: 0.2, d: 2 }); } }
  function chips(x, y, z, n, sp) { for (let i = some(n); i > 0; i--) { const a = RND() * 6.283, v = sp * fr(0.3, 1); shard(x + Math.sin(a) * 0.4, y + fr(-0.3, 0.3), z + Math.cos(a) * 0.4, Math.sin(a) * v, fr(1, 5.5), Math.cos(a) * v, fr(0.7, 1.4), fr(0.06, 0.22), STONE[i % 3], STONE[1], { g: -16 }); } }

  /* ============================================================ 떼: 관절이 있는 작은 짐승 ============================================================ */
  let kit = null; const _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const PARTS = [['torso', 0, 0.44, 0], ['head', 0, 0.6, 0.2], ['arm', -0.27, 0.42, 0.18], ['arm', 0.27, 0.42, 0.18], ['leg', -0.18, 0.28, -0.18], ['leg', 0.18, 0.28, -0.18], ['tail', 0, 0.46, -0.28]];
  function addFoe(f) { const slot = kit.free.pop(); if (slot === undefined) return; views.set(f.id, { slot, run: RND() * 6, sq: 0, eye: 0, look: 0, land: 0, scale: fr(0.98, 1.14) }); for (const id of kit.foes[slot]) kit.batch.setVisibleAt(id, true); }
  function dropFoe(id) { const v = views.get(id); if (!v) return; views.delete(id); kit.free.push(v.slot); for (const i of kit.foes[v.slot]) kit.batch.setVisibleAt(i, false); }
  const views = new Map();
  function drawFoes(dt) {
    const fighting = room && room.phase !== 'intro', T = U.uTime.value;
    for (const f of run.foes) {
      const v = views.get(f.id); if (!v) continue;
      const K = InvasionRules.KINDS[f.kind], g = f.floor || 0, air = f.y > g + 0.06, sp = Math.hypot(f.vx || 0, f.vz || 0), walk = f.act === 'walk' && sp > 0.3 && !air && fighting;
      v.y = v.y === undefined || air || f.y < v.y ? f.y : Math.min(f.y, v.y + dt * 6); v.eye += ((fighting || f.lit ? 1 : 0) - v.eye) * Math.min(1, dt * 9); v.run += dt * (walk ? 3.1 * sp : 0);
      if (air) v.fly = 1; else if (v.fly) { v.fly = 0; v.land = 0.28; dust(f.x, g, f.z, 5, 0.3, 1.6); } v.land = Math.max(0, v.land - dt);
      const wind = f.act === 'windup' ? Math.min(1, f.t / K.windup) : 0, bite = f.act === 'rest' ? Math.max(0, 1 - f.t * 4.5) : 0, sleep = 1 - v.eye, hop = walk ? Math.abs(Math.sin(v.run)) * 0.11 : 0, breath = Math.sin(T * 2.4 + f.id) * 0.012;
      const crouch = 0.13 * wind + 0.12 * sleep + (v.land > 0 ? 0.16 * v.land / 0.28 : 0), sy = v.scale * (1 - crouch * 0.9 + breath), sx = v.scale * (1 + crouch * 0.4);
      _e.set((air ? f.t * 7 : 0) + 0.5 * bite - 0.28 * wind + (walk ? Math.cos(v.run) * 0.08 : 0), f.face + (wind ? Math.sin(T * 60) * 0.035 * wind : 0), air ? 0.5 : walk ? Math.sin(v.run) * 0.06 : 0, 'YXZ');
      _m.compose(_a.set(f.x + Math.sin(f.face) * (bite * 0.42 - wind * 0.12), v.y + hop + bite * 0.16, f.z + Math.cos(f.face) * (bite * 0.42 - wind * 0.12)), _q.setFromEuler(_e), _s.set(sx, sy, sx));
      const sw = walk ? Math.sin(v.run) : 0, fl = air ? Math.sin(T * 22 + f.id) : 0, ids = kit.foes[v.slot]; v.hurt = (v.hurt || 0) * Math.max(0, 1 - dt * 9); // 스치는 피해에는 번쩍이지 않는다
      _c.setRGB(0, v.hurt, v.eye * (1 + 0.9 * wind));
      const rot = [[0.06 * sw, 0, 0], [-0.1 - 0.35 * wind + 0.35 * bite + 0.35 * sleep - 0.06 * sw, (walk ? 0 : Math.sin(T * 0.9 + f.id * 2) * 0.35 * v.eye) * (1 - wind), 0], [sw * 0.95 - 0.9 * wind + fl, 0, -0.12 - 0.2 * wind], [-sw * 0.95 - 0.9 * wind - fl, 0, 0.12 + 0.2 * wind], [-sw * 0.9 - fl, 0, 0], [sw * 0.9 + fl, 0, 0], [0.35 + 0.5 * wind, Math.sin(T * 5 + f.id) * 0.4, 0]];
      PARTS.forEach(([, x, y, z], i) => { _e.set(...rot[i], 'XYZ'); _r.makeRotationFromEuler(_e).setPosition(x, y, z); _m2.multiplyMatrices(_m, _r); kit.batch.setMatrixAt(ids[i], _m2); kit.batch.setColorAt(ids[i], _c); if (i === 1) { _a.set(0, 0.05, 0.4).applyMatrix4(_m2); if (v.eye > 0.05) glow(_a.x, _a.y, _a.z, 0.34 + 0.2 * wind, wind ? [1, 0.45, 0.12] : [1, 0.74, 0.3], v.eye * (0.42 + 0.5 * wind)); } });
      put(0, f.x, floorAt(f.x, f.z) + 0.045, f.z, 0.62 + (f.y - g) * 0.12, [0, 0, 0], 0.62 / (1 + (f.y - g) * 0.6));
      if (wind > 0.02) put(2, f.x + Math.sin(f.face) * 0.6, floorAt(f.x, f.z) + 0.06, f.z + Math.cos(f.face) * 0.6, 0.85, [1, 0.25, 0.08], 0.5 * wind, wind, f.id); // 물기 전에 땅이 붉어진다
    }
  }
  function killFoe(f, cause) {
    const fur = [rgbOf('#7a4a34'), rgbOf('#4a342e'), rgbOf('#a87850')], kx = clamp(f.kx || 0, -7, 7), kz = clamp(f.kz || 0, -7, 7);
    for (let i = some(30); i > 0; i--) { const a = RND() * 6.283, v = fr(0.6, 3.6); shard(f.x + Math.sin(a) * 0.25, f.y + fr(0.15, 0.85), f.z + Math.cos(a) * 0.25, Math.sin(a) * v + kx * 0.5, fr(1.5, 6), Math.cos(a) * v + kz * 0.5, fr(0.5, 1.1), fr(0.07, 0.2), fur[i % 3], fur[1], { g: -13 }); }
    for (let i = some(14); i > 0; i--) shard(f.x + fr(-0.3, 0.3), f.y + fr(0.3, 0.8), f.z + fr(-0.3, 0.3), fr(-0.6, 0.6), fr(1, 3), fr(-0.6, 0.6), fr(0.9, 1.7), fr(0.03, 0.07), rgbOf('#ffd36a'), rgbOf('#ff4a10'), { g: 1.2, d: 1 }); // 등에 있던 불씨가 떠오른다
    puff(f.x, f.y + 0.5, f.z, 1, [1, 0.5, 0.16], 0.5, 0.25); tone(320, 90, 0.2, 0.2, { at: f, type: 'square', lp: 900 }); hiss(1300, 200, 0.18, 0.24, { at: f });
    if (cause === 'crush') { chips(f.x, 0.3, f.z, 8, 4); tone(70, 32, 0.4, 0.5, { at: f }); }
  }

  /* ============================================================ 기둥: 밑동이 부서지면 0.15초 버티다가 위가 통째로 넘어간다 ============================================================ */
  let den = [], falls = [], tickCrack = 0;
  const own = (p) => p.den && pieces[p.idx] === p;
  function movingCount() { let n = 0; for (const p of pieces) if (p.chunk || p.state === 'active') n++; return n; }
  function stepPillars(dt) {
    const by = new Map();
    for (const p of pieces) if (p.struct >= 1000) { let g = by.get(p.struct); if (!g) by.set(p.struct, g = { up: [], broke: 1e9, gone: 0 }); if (p.disturbed || p.chunk) { if (!p.chunk || p.home.y < 2.2) g.broke = Math.min(g.broke, p.home.y); g.gone++; } else g.up.push(p); }
    for (const [tag, g] of by) {
      if (!g.gone || !g.up.length) continue;
      let up = g.up.filter(p => p.home.y > g.broke); if (!up.length) continue;
      let w = falls.find(o => o.tag === tag);
      if (!w) { const [x, z] = [up[0].home.x, up[0].home.z]; falls.push(w = { tag, t: 0.15 }); dust(x, g.broke, z, 16, 0.8, 2.5); chips(x, g.broke, z, 12, 5); hiss(900, 200, 0.3, 0.3, { at: { x, z } }); for (let i = 0; i < 3; i++) hiss(2400, 700, 0.05, 0.3, { at: { x, z }, w: i * 0.05, type: 'bandpass', q: 4 }); }
      if ((w.t -= dt) > 0 || movingCount() + up.length > D.MAX_FALLING) continue; // 너무 많이 움직이는 중이면 이 기둥은 조금 더 버틴다
      falls.splice(falls.indexOf(w), 1); topple(up);
    }
  }
  // 넘어지는 쪽: 방 안쪽으로, 떼가 많이 깔리는 각도
  function topple(up) {
    let bottom = 1e9, top = 0; const x = up[0].home.x, z = up[0].home.z; for (const p of up) { bottom = Math.min(bottom, p.home.y - p.half.y); top = Math.max(top, p.home.y + p.half.y); }
    const base = x > 0 ? -Math.PI / 2 : Math.PI / 2, L = top - bottom; let best = -1, a = base;
    for (let i = -4; i <= 4; i++) { const q = base + i * 0.2, dx = Math.sin(q), dz = Math.cos(q); let s = 1 - Math.abs(i) * 0.06; for (const f of run ? run.foes : []) { const u = (f.x - x) * dx + (f.z - z) * dz, v = Math.abs((f.x - x) * dz - (f.z - z) * dx); if (u > 0 && u < L + 1 && v < 1.3) s += 1; } if (s > best) { best = s; a = q; } }
    const dx = Math.sin(a), dz = Math.cos(a), w = 0.62, W = [dz * w, 0, -dx * w], h = L / 2, V = [dx * w * h, 0, dz * w * h], R = PL.half * 0.8, ring = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([p, q]) => [x + p, bottom, z + q]);
    for (const p of up) piecePolys(p);
    makeChunk(up, pieceWorldVerts, { n: [0, 1, 0], o: [x, bottom, z], lower: ring, upper: ring }, V, W);
    tone(52, 26, 1.3, 0.6, { at: { x, z }, a: 0.2 }); hiss(300, 90, 1.1, 0.4, { at: { x, z }, a: 0.2 });
  }
  function landed(ch, x, z) { // 덩어리가 땅에 닿은 순간
    let n = 0; for (const p of ch.list) { dust(p.pos.x, 0.2, p.pos.z, 5, 0.8, 3); chips(p.pos.x, 0.5, p.pos.z, 3, 4); n++; }
    mark(3, x, z, 5, [0.6, 0.5, 0.42], 0.5, (t) => ({ a: (1 - t) * 0.5, p: Math.sqrt(t) }));
    tone(64, 24, 0.9, 0.95, { at: { x, z } }); hiss(1100, 60, 0.9, 0.7, { at: { x, z } }); for (let i = 0; i < 10; i++) hiss(fr(900, 2400), 400, 0.05, 0.2, { at: { x, z }, w: 0.1 + RND() * 0.8, type: 'bandpass', q: 3 });
    quake = Math.max(quake, n > 3 ? 0.38 : 0.16); dim = Math.max(dim, 0.25); buzz(45);
  }
  // 금: 내구도가 줄면 검은 금, 절반 아래면 푸른 금
  function showCracks() { for (const p of den) { if (!own(p) || p.disturbed) continue; const h = physEngine.toughLeft(p.idx) / (p.den.kind === 'drum' || p.den.kind === 'foot' || p.den.kind === 'cap' ? 100 : p.tough), c = h > 0.98 ? 0 : h > 0.5 ? 0.3 : 0.5 + (0.5 - h); if (p.crack !== c) { if (p.crack !== undefined && c > p.crack) chips(p.pos.x, p.pos.y, p.pos.z, 5, 3); p.crack = c; _c.setRGB(c, 0, 1); kit.stones.setColorAt(p.bid, _c); } } }
  function drawPieces() {
    for (const p of den) {
      const on = own(p) && !p.den.hide; if (on !== p.shown) { p.shown = on; kit.stones.setVisibleAt(p.bid, on); }
      if (!on) continue;
      const a = p.mesh.position, q = p.mesh.quaternion, l = p.last; if (l && l[0] === a.x && l[1] === a.y && l[2] === a.z && l[3] === q.x && l[4] === q.y && l[5] === q.z) continue;
      p.last = [a.x, a.y, a.z, q.x, q.y, q.z]; p.mesh.updateMatrix(); p.mesh.matrixWorld.copy(p.mesh.matrix); kit.stones.setMatrixAt(p.bid, p.mesh.matrixWorld);
      if (p.crack && p.disturbed) { p.crack = 0; _c.setRGB(0, 0, 1); kit.stones.setColorAt(p.bid, _c); }
      if (p.den.kind === 'crate' || p.den.kind === 'urn') { if (p.disturbed && !p.burst) { p.burst = 1; shatter(p); } }
    }
  }
  function shatter(p) { // 상자와 항아리는 조각이 되어 사라진다
    const wood = p.den.kind === 'crate', c = wood ? [rgbOf('#a0683c'), rgbOf('#6e4426'), rgbOf('#c08a54')] : [rgbOf('#b8643c'), rgbOf('#7c3c22'), rgbOf('#d89a50')], s = p.half.x;
    for (let i = some(wood ? 26 : 20); i > 0; i--) { const a = RND() * 6.283, v = fr(1, 4.5); shard(p.pos.x + fr(-s, s), p.pos.y + fr(-s, s), p.pos.z + fr(-s, s), Math.sin(a) * v, fr(1, 5), Math.cos(a) * v, fr(0.7, 1.5), s * fr(0.18, 0.5), c[i % 3], c[1], { g: -15 }); }
    p.den.hide = 1; p.pos.set(p.pos.x, -40, p.pos.z); p.vel.set(0, 0, 0); p.state = 'static'; sendPiece(p); // 조각은 땅 밑에 치워 두고 파편만 남긴다
    if (wood) { hiss(1600, 300, 0.16, 0.34, { at: p.pos }); tone(180, 70, 0.12, 0.3, { at: p.pos }); } else for (let i = 0; i < 6; i++) tone(fr(1500, 4200), 900, 0.07, 0.07, { at: p.pos, w: RND() * 0.14, type: 'triangle' });
  }

  /* ============================================================ 화면 표시 ============================================================ */
  const CSS = `
  #den, #den * { box-sizing: border-box; } #den { position: fixed; inset: 0; z-index: 8; pointer-events: none; display: none; font-family: inherit; color: #ffe9c4; } body.den #den { display: block; }
  body.den #spell-plate, body.den #hint-plate, body.den #debris-plate, body.den #phys-plate, body.den #inv-plate, body.den #loot, body.den #gfx-hud-btn, body.den #btn-jump { display: none !important; }
  .den-wood { background: linear-gradient(180deg, rgba(58,37,24,.94), rgba(33,20,14,.94)); border: 2px solid #b98a42; border-radius: 12px; box-shadow: inset 0 0 0 2px #1b0f0a, inset 0 2px 0 3px rgba(255,217,138,.16), 0 4px 0 rgba(0,0,0,.45); }
  #den-stat { position: absolute; left: calc(12px + env(safe-area-inset-left)); top: calc(12px + env(safe-area-inset-top)); width: 212px; padding: 9px 12px 9px; display: grid; gap: 6px; }
  .den-bar { display: grid; grid-template-columns: 34px 1fr; align-items: center; font-size: 13px; font-weight: 800; } .den-bar > span { position: relative; height: 18px; border-radius: 5px; background: #170c09; border: 1px solid #6b4a28; overflow: hidden; }
  .den-bar i, .den-bar u { position: absolute; left: 0; top: 0; bottom: 0; } .den-bar u { background: #ffd9a0; transition: width .5s ease .18s; } .den-bar i { background: linear-gradient(180deg, #ff7a5c, #c92c22 55%, #8f1716); transition: width .12s; } .den-bar.mp i { background: linear-gradient(180deg, #8fd0ff, #3b7fe0 55%, #2450a8); }
  .den-bar em { position: absolute; inset: 0; text-align: center; font: 800 12px/17px inherit; font-style: normal; font-family: inherit; color: #fff; text-shadow: 0 1px 2px #000; font-variant-numeric: tabular-nums; } .den-bar.low > span { border-color: #ff9d7a; } .den-bar.mp.low em { color: #ffb0a0; }
  #den-lives { font-size: 12px; font-weight: 700; color: #e3c79a; display: flex; justify-content: space-between; } #den-lives b { color: #ffb347; letter-spacing: 2px; } 
  #den-room { position: absolute; right: calc(12px + env(safe-area-inset-right)); top: calc(12px + env(safe-area-inset-top)); padding: 8px 14px; font-weight: 800; font-size: 14px; text-align: right; } #den-room span { color: #ffb98a; margin-left: 7px; font-variant-numeric: tabular-nums; }
  #den-loot { position: absolute; right: calc(14px + env(safe-area-inset-right)); top: calc(60px + env(safe-area-inset-top)); font-size: 13px; font-weight: 700; color: #ffe2ab; text-shadow: 0 1px 3px #000, 0 0 6px #000; text-align: right; }
  #den-say { position: absolute; left: 50%; top: 21%; transform: translate(-50%, 6px); width: max-content; max-width: 86vw; text-align: center; padding: 9px 20px; font-size: 16px; font-weight: 800; opacity: 0; transition: opacity .25s, transform .25s; word-break: keep-all; } #den-say.on { opacity: 1; transform: translate(-50%, 0); }
  #den-title { position: absolute; left: 0; right: 0; top: 13%; text-align: center; opacity: 0; transition: opacity .45s; text-shadow: 0 3px 0 #1a0f0a, 0 0 26px rgba(0,0,0,.95), 0 0 8px #000; } #den-title.on { opacity: 1; } #den-title small { display: block; font-size: 17px; font-weight: 700; letter-spacing: .42em; margin-right: -.42em; color: #ffc46a; } #den-title b { display: block; font-size: clamp(42px, 4.6vw, 60px); font-weight: 900; letter-spacing: .16em; margin-right: -.16em; line-height: 1.25; color: #fff3da; }
  #den-title::before, #den-title::after { content: ''; display: block; width: min(300px, 62vw); height: 2px; margin: 9px auto; background: linear-gradient(90deg, transparent, #e0a850 25%, #ffe2a0 50%, #e0a850 75%, transparent); }
  #den-vig { position: absolute; inset: 0; background: radial-gradient(ellipse 78% 70% at 50% 47%, transparent 52%, rgba(6,4,10,.62) 100%); } #den-hurt { position: absolute; inset: 0; opacity: 0; background: radial-gradient(ellipse 70% 62% at 50% 50%, transparent 62%, rgba(176,20,10,.7) 118%); } #den-dark { position: absolute; inset: 0; background: #05040a; opacity: 0; }
  #den-skip { position: absolute; right: 18px; bottom: calc(20px + env(safe-area-inset-bottom)); font-size: 13px; font-weight: 700; color: #cbb48c; opacity: 0; text-shadow: 0 1px 3px #000; }
  body.den-intro #den-key, body.den-intro #den-stat, body.den-intro #den-room, body.den-intro #den-loot, body.den-intro #crosshair, body.den-intro #craftbar, body.den-intro #touch-controls { opacity: 0 !important; pointer-events: none; } body.den-intro #den-skip { opacity: .85; }
  #den-key.off { opacity: 0; } #den-key, #den-stat, #den-room, #den-loot, body.den #craftbar { transition: opacity .35s; }
  body.den #pops div { font-size: 27px; font-weight: 900; text-shadow: 2px 2px 0 #1a0d08, -2px 2px 0 #1a0d08, 2px -2px 0 #1a0d08, -2px -2px 0 #1a0d08, 0 3px 7px #000; } body.den #toast { font-size: 19px; top: 21%; color: #ffe9c4; text-shadow: 0 2px 0 #1a0f0a, 0 0 10px #000; }
  body.den #crosshair .dot { background: #ffe9c4; }
  body.den:not(.touch) #craftbar { padding: 10px 14px; gap: 10px; background: linear-gradient(180deg, rgba(58,37,24,.94), rgba(33,20,14,.94)); border: 2px solid #b98a42; border-radius: 14px; box-shadow: inset 0 0 0 2px #1b0f0a, 0 5px 0 rgba(0,0,0,.45); }
  body.den .cslot { color: #ffe9c4; background: radial-gradient(circle at 50% 30%, #4a3020, #24150e); border: 2px solid #7d5a34; } body.den .cslot.sel { border-color: #ffd98a; box-shadow: 0 0 0 2px rgba(255,190,90,.35), 0 0 14px rgba(255,160,60,.4); } body.den .cslot i { border-color: #ffe2ab; box-shadow: inset -3px -3px 0 rgba(0,0,0,.28), inset 2px 2px 0 rgba(255,255,255,.35); }
  body.den .tc-btn, body.den #joystick { background: radial-gradient(circle at 50% 32%, rgba(84,54,34,.9), rgba(33,20,14,.92)) !important; border: 2px solid #b98a42 !important; color: #ffe9c4 !important; box-shadow: inset 0 0 0 2px #1b0f0a, 0 3px 0 rgba(0,0,0,.4) !important; } body.den #joystick { background: radial-gradient(circle, rgba(60,39,26,.5), rgba(28,17,12,.72)) !important; } body.den #joy-knob { background: radial-gradient(circle at 42% 34%, #e8bd74, #8d5f2c) !important; border: 2px solid #3a2114 !important; }
  #den-key { position: absolute; left: 50%; bottom: 108px; transform: translateX(-50%); font-size: 12px; font-weight: 700; color: #d9c096; text-shadow: 0 1px 3px #000; white-space: nowrap; } body.touch #den-key { display: none; } #den-key b { color: #fff3da; border: 1px solid #8d6a3c; border-radius: 4px; padding: 0 5px; margin: 0 4px 0 10px; background: rgba(40,24,16,.8); }
  #den-end { position: fixed; inset: 0; z-index: 40; display: none; align-items: center; justify-content: center; background: radial-gradient(ellipse at 50% 40%, rgba(10,7,12,.55), rgba(5,4,8,.93)); padding: 16px; color: #ffe9c4; } #den-end.on { display: flex; } #den-end > div { width: min(420px, 100%); padding: 24px 22px 20px; text-align: center; }
  #den-end small { color: #ffc46a; font-weight: 800; letter-spacing: .3em; margin-right: -.3em; } #den-end h1 { margin: 4px 0 12px; font-size: 32px; font-weight: 900; color: #fff3da; letter-spacing: .04em; } #den-end p { margin: 0 0 10px; font-size: 14.5px; line-height: 1.6; color: #e8d2a8; word-break: keep-all; } #den-end dl { display: grid; grid-template-columns: 1fr auto; gap: 7px 12px; margin: 14px 0; padding: 12px 14px; border: 1px solid #6b4a28; border-radius: 8px; background: rgba(15,8,6,.55); text-align: left; font-size: 14.5px; } #den-end dt { color: #cdb185; } #den-end dd { margin: 0; font-weight: 800; }
  #den-end button { display: block; width: 100%; min-height: 50px; margin-top: 10px; font: 900 17px inherit; font-family: inherit; border-radius: 10px; cursor: pointer; color: #3a1e0a; background: linear-gradient(180deg, #ffd98a, #d8953a); border: 2px solid #5a3616; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), 0 4px 0 #2b170c; } #den-end button.alt { color: #ffe9c4; background: linear-gradient(180deg, #5a3a26, #372116); border-color: #8d6a3c; }
  /* 폰: 시전 버튼을 마법 넷이 감싸고, 아래에 가르기와 구르기. 멈춤은 손이 닿지 않는 위로 */
  body.den.touch .cslot { background: radial-gradient(circle at 42% 28%, color-mix(in srgb, var(--c) 82%, #fff), color-mix(in srgb, var(--c) 72%, #2a160c) 58%, color-mix(in srgb, var(--c) 38%, #1b0f0a)); border-color: #2a180e; box-shadow: 0 0 0 1.5px #b98a42, 0 3px 0 rgba(0,0,0,.4); } body.den.touch .cslot i { position: absolute; inset: 0; width: auto; height: auto; margin: 0; border: 0; box-shadow: inset 0 -9px 14px rgba(20,8,4,.5), inset 0 6px 9px rgba(255,255,255,.32); } body.den.touch .cslot .nm { position: relative; white-space: normal; word-break: keep-all; font-size: 11.5px; font-weight: 800; line-height: 1.12; text-align: center; color: #fff; text-shadow: 0 1px 2px #000, 0 0 4px #000; overflow: visible; }
  body.den.touch .cslot.sel { border-color: #fff3da; box-shadow: 0 0 0 2px #ffd98a, 0 0 16px var(--c); }
  @media (orientation: portrait) {
    body.den.touch .cslot:nth-child(1) { right: calc(116px + env(safe-area-inset-right)); bottom: calc(82px + env(safe-area-inset-bottom)); } body.den.touch .cslot:nth-child(2) { right: calc(122px + env(safe-area-inset-right)); bottom: calc(146px + env(safe-area-inset-bottom)); }
    body.den.touch .cslot:nth-child(3) { right: calc(83px + env(safe-area-inset-right)); bottom: calc(196px + env(safe-area-inset-bottom)); } body.den.touch .cslot:nth-child(4) { right: calc(18px + env(safe-area-inset-right)); bottom: calc(196px + env(safe-area-inset-bottom)); }
    body.den.touch .cslot:nth-child(5) { right: calc(84px + env(safe-area-inset-right)); bottom: calc(20px + env(safe-area-inset-bottom)); } body.den.touch.crafted #btn-reset { right: calc(20px + env(safe-area-inset-right)); bottom: calc(22px + env(safe-area-inset-bottom)); width: 56px; height: 56px; }
    body.den.touch.crafted #btn-pause { right: calc(12px + env(safe-area-inset-right)); top: calc(58px + env(safe-area-inset-top)); bottom: auto; width: 46px; height: 46px; } body.den.touch #den-loot { top: calc(112px + env(safe-area-inset-top)); }
  }
  @media (orientation: landscape) and (max-height: 500px) { body.den.touch .cslot:nth-child(5) { right: calc(30px + env(safe-area-inset-right)); bottom: calc(10px + env(safe-area-inset-bottom)); } body.den.touch.crafted #btn-reset { right: calc(178px + env(safe-area-inset-right)); bottom: calc(20px + env(safe-area-inset-bottom)); top: auto; } body.den.touch.crafted #btn-pause { right: calc(158px + env(safe-area-inset-right)); top: calc(12px + env(safe-area-inset-top)); width: 44px; height: 44px; } }
  .start-btn.den { background: linear-gradient(180deg, #ffd98a, #d8953a); color: #35190a; box-shadow: 0 10px 30px rgba(216,149,58,.35); }
  #den-fps { position: fixed; left: 50%; top: calc(4px + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 60; padding: 5px 9px; border-radius: 6px; background: rgba(0,0,0,.72); color: #d8f5d0; font: 600 11px/1.45 ui-monospace, Menlo, Consolas, monospace; white-space: pre; cursor: pointer; }
  /* 놀고 있을 때만 보인다: 가방이나 공방 같은 창이 열리면 숨어서 창의 단추를 가리지도, 눌림을 가로채지도 않는다 */
  body:not(.playing) #den-fps { display: none; } #den-fps.small { font: 600 12px/1.25 ui-monospace, Menlo, Consolas, monospace; padding: 4px 8px; } #den-fps.small b { font-size: 19px; color: #fff; } #den-fps.small small { font-size: 10px; opacity: .85; }
  @media (orientation: portrait) { body.touch #den-fps { top: calc(104px + env(safe-area-inset-top)); left: 12px; transform: none; } #den-stat { width: 184px; } #den-title { top: 20%; } }
  @media (max-height: 480px) { #den-stat { padding: 6px 10px; gap: 4px; width: 196px; } .den-bar > span { height: 16px; } .den-bar em { line-height: 15px; } #den-title b { font-size: 40px; } #den-title { top: 14%; } #den-end > div { padding: 14px 18px; } #den-end h1 { font-size: 24px; margin: 2px 0 6px; } #den-end p { margin-bottom: 6px; font-size: 13.5px; } #den-end dl { margin: 8px 0; padding: 8px 12px; gap: 3px 12px; } #den-end button { min-height: 44px; margin-top: 7px; } }
  `;
  let ui = null;
  function makeUi() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'den';
    box.innerHTML = '<div id="den-vig"></div><div id="den-hurt"></div><div id="den-stat" class="den-wood"><div class="den-bar hp"><b>체력</b><span><u></u><i></i><em></em></span></div><div class="den-bar mp"><b>마력</b><span><i></i><em></em></span></div><div id="den-lives"><span>되살아나기</span><b></b></div></div>'
      + '<div id="den-room" class="den-wood"></div><div id="den-loot"></div><div id="den-say" class="den-wood" role="status"></div><div id="den-key"><b>WASD</b>걷기<b>왼쪽 버튼</b>꾹 눌러 시전<b>1~5</b>마법<b>R</b>구르기<b>Esc</b>멈춤</div><div id="den-dark"></div><div id="den-title"><small>' + R3.floor + '</small><b>' + R3.name + '</b></div><div id="den-skip">' + (IS_TOUCH ? '눌러서' : '아무 키나 눌러') + ' 건너뛰기</div>';
    document.body.appendChild(box);
    const end = document.createElement('div'); end.id = 'den-end'; end.setAttribute('role', 'dialog'); end.setAttribute('aria-modal', 'true'); document.body.appendChild(end);
    end.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; hideEnd(); if (b.dataset.go === 'shop') openShop(); else { enter(); beginPlay(); } });
    const q = (s) => box.querySelector(s);
    ui = { box, end, hp: q('.hp'), hpBar: q('.hp i'), hpLag: q('.hp u'), hpText: q('.hp em'), mp: q('.mp'), mpBar: q('.mp i'), mpText: q('.mp em'), lives: q('#den-lives b'), room: q('#den-room'), key: q('#den-key'), loot: q('#den-loot'), say: q('#den-say'), dark: q('#den-dark'), hurt: q('#den-hurt'), title: q('#den-title') };
  }
  const width = (el, w) => { w = w.toFixed(1) + '%'; if (el.dataset.w !== w) { el.dataset.w = w; el.style.width = w; } }, fade = (el, v) => { v = v.toFixed(2); if (el.dataset.o !== v) { el.dataset.o = v; el.style.opacity = v; } };
  let sayT = 0;
  function say(t, s) { ui.say.textContent = t; ui.say.classList.add('on'); sayT = s || 2.2; }
  function hud(dt) {
    const p = curPlan(), left = D.FOE_COUNT - run.stats.kills;
    width(ui.hpBar, room.hp); width(ui.hpLag, room.hp); setText(ui.hpText, room.hp + ' / ' + D.HERO.hp); ui.hp.classList.toggle('low', room.hp <= 30);
    width(ui.mpBar, mana / WorkshopRules.MANA.max * 100); setText(ui.mpText, Math.floor(mana) + ' / ' + WorkshopRules.MANA.max); ui.mp.classList.toggle('low', !!p && mana < p.mana);
    setText(ui.lives, '◆'.repeat(room.revives) + '◇'.repeat(D.HERO.revives - room.revives)); const t = R3.name + (left > 0 ? ' · 적 ' + left : ' · 고요하다'); setText(ui.room, t); setText(ui.loot, loot && WorkshopRules.listMats(loot) ? '주운 것 ◆ ' + WorkshopRules.listMats(loot) : '');
    ui.key.classList.toggle('off', room.time > 10);
    if (sayT > 0 && (sayT -= dt) <= 0) ui.say.classList.remove('on');
    hurtT = Math.max(0, hurtT - dt * 2.2); fade(ui.hurt, Math.min(1, hurtT + (room.hp <= 30 && room.phase === 'fight' ? 0.22 + 0.1 * Math.sin(U.uTime.value * 5) : 0)));
  }
  let hurtT = 0;
  const titleText = (small, big) => { ui.title.children[0].textContent = small; ui.title.children[1].textContent = big; };
  function hideEnd() { if (ui) ui.end.classList.remove('on'); }
  function showEnd() {
    const won = room.phase === 'done', s = run.stats;
    resultShown = true; playing = false; charging = false; charge = 0; touchJump = false; joyReset(); cleaveCancel(); document.body.classList.remove('playing'); pauseOverlay.classList.add('hidden');
    ui.end.innerHTML = '<div class="den-wood"><small>' + R3.floor + ' · ' + R3.name + '</small><h1>' + (won ? '방을 넘었다' : '공방으로 돌아간다') + '</h1><p>' + (won ? '제단의 촉매를 손에 넣었다. 공방에서 새 마법을 만들어 보자.' : room.killer + '에게 세 번 쓰러졌다. 주운 것은 그대로 남는다.<br>' + D.SUITS.why) + '</p><dl><dt>걸린 시간</dt><dd>' + Math.floor(room.time / 60) + '분 ' + Math.round(room.time % 60) + '초</dd><dt>쓰러뜨린 떼</dt><dd>' + s.kills + ' / ' + D.FOE_COUNT + (s.crushed ? ' (기둥에 깔림 ' + s.crushed + ')' : '') + '</dd><dt>주운 것</dt><dd>' + (WorkshopRules.listMats(loot) || '없음') + '</dd></dl><button type="button" data-go="shop">⚗ 공방으로</button>' + (won ? '<button type="button" class="alt" data-go="again">다시 들어가기</button>' : '') + '</div>';
    ui.end.classList.add('on'); if (document.pointerLockElement) document.exitPointerLock(); ui.end.querySelector('button').focus({ preventScroll: true });
  }

  /* 흔들림·번쩍임·멈춤·진동을 저마다 끈다. PC와 폰의 값은 따로 둔다 */
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; };
  // 흔들림, 번쩍임, 멈춤, 진동은 설정 창에서 고른다 (src/settings-rules.ts)
  const feel = { get shake() { return Settings.get('eyes.shake'); }, get flash() { return !Settings.get('eyes.flash'); }, get freeze() { return Settings.get('eyes.freeze'); }, get buzz() { return !!Settings.get('buzz'); } }, SEEN_KEY = 'wizard-sandbox:den:v1';
  function init() {
    if (/[?&]fps\b/.test(location.search)) makeMeter();
  }

  /* ---------------- 프레임 표시: 주소 끝에 ?fps를 붙이면 보인다. 누르면 처음부터 다시 잰다 ---------------- */
  let meter = null;
  function makeMeter() {
    const el = document.createElement('div'); el.id = 'den-fps'; if (!ui) makeUi(); document.body.appendChild(el);
    meter = { el, small: document.body.classList.contains('touch') && !/[?&]fps=full\b/.test(location.search), gaps: [], n: 0, late: 0, last: 0, step: 0, upd: 0, draw: 0, shown: 0, worst: 0, since: 0 };
    const clear = () => { Object.assign(meter, { gaps: [], n: 0, late: 0, worst: 0, last: 0, since: performance.now() }); el.textContent = '재는 중…'; el.classList.toggle('small', meter.small); }; el.addEventListener('pointerdown', (e) => { e.stopPropagation(); clear(); }); clear();
  }
  // 그린 프레임마다 불린다. 늦은 프레임: 30fps의 박자(33.3 ms)를 화면 한 박자의 절반 넘게 어긴 것
  view.drawn = (t, upd, draw) => {
    if (!meter) return; const m = meter, gap = m.last ? t - m.last : 0; m.last = t; if (document.hidden || gap > 1000 || !playing) { m.last = playing ? t : 0; if (gap > 1000 || !playing) return; }
    if (gap) { m.n++; m.gaps.push(gap); if (m.gaps.length > 300) m.gaps.shift(); if (gap > 33.4 + vsyncMs / 2) m.late++; m.worst = Math.max(m.worst, gap); }
    m.upd += (upd - m.upd) * 0.1; m.draw += (draw - m.draw) * 0.1; if (t - m.shown < 500 || m.gaps.length < 5) return; m.shown = t;
    const s = m.gaps.slice().sort((a, b) => a - b), at = (q) => s[Math.min(s.length - 1, s.length * q | 0)].toFixed(1), i = renderer.info.render;
    /* 폰: 한눈에 읽게 큰 글자 한 줄(fps, 33.3 ms를 넘긴 비율)과 작은 한 줄만. 주소에 ?fps=full이면 폰에서도 다 보인다 */
    if (m.small) { const fps = 1000 / (s.reduce((a, b) => a + b, 0) / s.length); m.el.innerHTML = '<b>' + fps.toFixed(0) + '</b> fps <b>' + (m.late / m.n * 100).toFixed(1) + '%</b> 늦음<br><small>느린 5% ' + at(0.95) + ' · 최대 ' + m.worst.toFixed(0) + ' ms · 물리 ' + physStepMs.toFixed(1) + ' · 조각 ' + pieces.length + ' · ' + Math.round((t - m.since) / 1000) + '초</small>'; return; }
    m.el.textContent = (1000 / (s.reduce((a, b) => a + b, 0) / s.length)).toFixed(1) + ' fps   가운데 ' + at(0.5) + '  느린 5% ' + at(0.95) + '  최대 ' + m.worst.toFixed(0) + ' ms\n33.3 ms 넘긴 프레임 ' + (m.late / m.n * 100).toFixed(2) + '% (' + m.late + '/' + m.n + ', ' + Math.round((t - m.since) / 1000) + '초)\n물리 ' + physStepMs.toFixed(1) + '  갱신 ' + m.upd.toFixed(1) + '  그리기 ' + m.draw.toFixed(1) + ' ms\n드로우콜 ' + i.calls + '  삼각형 ' + (i.triangles / 1000).toFixed(0) + 'K  파편 ' + shown + '  조각 ' + pieces.length + '\n해상도 ×' + renderer.getPixelRatio().toFixed(2) + '  상한 ' + gfx.fpsCap;
  };

  /* ============================================================ 입장 연출과 카메라 ============================================================ */
  let room = null, intro = null, endT = 0, eyeY = 0, rollT = 0, wake = [];
  const FIRE_AT = [1.6, 1.6, 1.85, 1.85], INTRO = 4.6;
  const seen = () => !!(store(SEEN_KEY) || {}).seen;
  function startIntro(short) {
    intro = { t: short ? 3.55 : 0, short, cue: 0 }; fade(ui.dark, 1); document.body.classList.add('den-intro'); U.uMoon.value = 0; U.uFire.value.set(0, 0, 0, 0);
    if (short) { intro.cue = CUES.findIndex(c => c[0] >= 3.55); for (let i = 0; i < 4; i++) lit[i] = 1; tone(66, 40, 0.5, 0.4); }
  }
  const lit = [0, 0, 0, 0];
  const CUES = [
    [0.1, () => { step(0, 0.7); step(0.32, 0.8); step(0.62, 1); }],
    [0.8, () => { tone(58, 26, 1, 0.9); hiss(700, 60, 0.9, 0.6); hiss(2600, 900, 0.06, 0.2, { w: 0.05, type: 'bandpass' }); }],
    ...FIRE_AT.map((t, i) => [t, () => { lit[i] = 0.01; const at = D.BRAZIERS[i]; hiss(300, 1900, 0.45, 0.34, { at, a: 0.05, type: 'bandpass' }); tone(90, 150, 0.3, 0.16, { at }); }]),
    [2.6, () => { tone(98, 98, 3.4, 0.09, { a: 1.1, type: 'sawtooth', lp: 380 }); tone(146.8, 146.8, 3.2, 0.06, { a: 1.3, type: 'sawtooth', lp: 420 }); const at = { x: AL.x, z: AL.z }; bell(784, 0.09, 0.1, at); bell(987.8, 0.08, 0.5, at); bell(1174.7, 0.09, 0.95, at); }],
    [3.55, () => { ui.title.classList.add('on'); }],
    [4.2, () => { for (const f of wake.slice(0, 2)) { f.lit = 1; } growl({ x: -5, z: player.pos.z - 6 }, 0); }],
    [4.4, () => { for (const f of wake.slice(2)) { f.lit = 1; } growl({ x: 5, z: player.pos.z - 6 }, 0); }],
  ];
  function endIntro() {
    if (!intro) return; intro = null; document.body.classList.remove('den-intro'); for (let i = 0; i < 4; i++) lit[i] = 1; for (const f of wake) f.lit = 1; U.uMoon.value = 1; store(SEEN_KEY, { seen: true }); room.begin(run); ambience(true); titleT = Math.max(titleT, 1.1); ui.title.classList.add('on'); fade(ui.dark, 0);
  }
  let titleT = 0;
  function skip() { if (intro && intro.t > 0.25 && (intro.short ? intro.t > 3.8 : true)) endIntro(); }
  function stepIntro(dt) {
    const o = intro; if (!playing && !o.film) return; o.t += dt; while (o.cue < CUES.length && o.t >= CUES[o.cue][0]) CUES[o.cue++][1]();
    fade(ui.dark, o.short ? 1 - ease((o.t - 3.55) / 0.3) : 1 - ease((o.t - 0.8) / 0.7)); U.uMoon.value = o.short ? ease((o.t - 3.5) / 0.5) : 0.1 * ease((o.t - 0.9) / 1) + 0.9 * ease((o.t - 2.6) / 0.9);
    if (o.t >= INTRO) { titleT = 0.55; endIntro(); }
  }
  // 카메라: 위에서 구멍과 빛줄기를 보며 내려앉는다. 한 번의 부드러운 움직임, 흔들림 없음
  function introCam() {
    if (!intro || intro.short) return; const k = ease((intro.t - 0.8) / 3.4), q = 1 - k; camera.position.set(player.pos.x, player.pos.y + 1.9 * q, player.pos.z + 1.6 * q); camera.rotation.set(mix(camera.aspect < 1 ? 0.27 : 0.21, player.pitch, k), player.yaw, 0);
  }
  let fovNow = 0;
  const baseFov = () => { const a = camera.aspect; return a >= 1 ? 70 : clamp(2 * Math.atan(Math.tan(27 * Math.PI / 180) / a) * 180 / Math.PI, 70, 84); };
  const zoom = (dt, more) => { kick = Math.max(0, kick - dt); const f = baseFov() + (kick > 0 ? 4 * Math.sin(Math.PI * (1 - kick / 0.4)) : 0) - 2 * gather + (more || 0); if (Math.abs(f - fovNow) > 0.01 || Math.abs(camera.fov - f) > 0.01) { fovNow = camera.fov = f; camera.updateProjectionMatrix(); } };
  const holdStaff = () => { const tall = camera.aspect < 1; wand.scale.setScalar(tall ? 0.52 : 0.74); wand.position.x += tall ? 0.012 : IS_TOUCH ? -0.1 : 0.07; wand.position.y += tall ? 0.045 : 0.035; wand.rotation.z -= 0.08; };
  // 지팡이 끝의 빛: 고른 마법의 색
  function staffLight(base, gem) { const tip = wandTipWorld(), pl = curPlan(), sc = palOf(pl ? pl.prop : 'fire')[1], st = U.uLc.value[0], sk = (0.42 + 1.3 * gather + 0.8 * wandFlash) * base; U.uL.value[0].set(tip.x, tip.y, tip.z, 7.5); st.set((sc[0] * 0.5 + 0.5) * sk, (sc[1] * 0.5 + 0.28) * sk, (sc[2] * 0.5 + 0.12) * sk); gem.material.uniforms.uC.value.set(...sc); glow(tip.x, tip.y, tip.z, 0.2 * wandBase.s, sc, 0.42); glow(tip.x, tip.y, tip.z, 0.42 * wandBase.s, sc, 0.2); }
  // 본체가 카메라를 잡은 다음에 부른다
  view.camera = (dt) => {
    if (!room) return;
    eyeY *= Math.max(0, 1 - dt * 11); camera.position.y -= eyeY;
    if (room.rolling > 0) { const k = Math.sin(Math.PI * (1 - room.rolling / D.ROLL.time)); camera.position.y -= 0.72 * k; camera.rotation.z += 0.16 * k * rollT; camera.rotation.x -= 0.1 * k; }
    if (room.phase === 'down' || room.phase === 'out') { const k = ease((room.phase === 'down' ? 1.6 - room.down : 2 - endT) / 0.6); camera.position.y -= 1.15 * k; camera.rotation.z += 0.42 * k; camera.rotation.x = mix(camera.rotation.x, -0.12, k); fade(ui.dark, room.phase === 'down' ? ease((1 - room.down) / 0.8) : 0); }
    zoom(dt);
    introCam(); holdStaff(); wand.visible = !intro || intro.t > 0.8; if (intro && !intro.short) { const k = ease((intro.t - 2.8) / 1.2); wand.position.y -= 0.42 * (1 - k); }
  };
  // 짧은 멈춤: 그동안 세계의 시간만 선다
  view.time = (wdt, dt) => { if (hold > 0) { hold -= dt; if (hold <= 0 || dt > 0.03) { hold = 0; } return 0; } return wdt; };

  // 이번 프레임의 마법·파편·바닥 무늬·빛무리를 모아 그릴 준비를 한다
  function effects(dt, wdt) {
    for (const u of crafts) if (u.den) drawCraft(u, wdt); if (wdt > 0 || !playing) stepGather(dt);
    for (let i = lowSteam.length - 1; i >= 0; i--) { const s = lowSteam[i]; s.t += wdt; if (s.t > 3.2) { lowSteam.splice(i, 1); continue; } if (RND() < wdt * 14) { const [x, z] = around(s.r); shard(s.x + x, 0.12, s.z + z, fr(-0.4, 0.4), fr(0.1, 0.5), fr(-0.4, 0.4), 1.4, fr(0.12, 0.3), pal.steam[3], [0.4, 0.45, 0.55], { g: 0, d: 0.6 }); } }
    stepShards(wdt > 0 ? wdt : playing && hold <= 0 && !cleave.on ? 0 : 0);
    for (let i = dec.list.length - 1; i >= 0; i--) { const m = dec.list[i]; m.t += wdt; if (m.t >= m.life) { dec.list.splice(i, 1); continue; } const v = m.at(m.t / m.life); put(m.kind, m.x, m.y, m.z, m.r, m.c, v.a, v.p, m.rot); }
    for (const p of pieces) if (p.chunk && p.pos.y > 0.8) put(0, p.pos.x, 0.05, p.pos.z, 1.1, [0, 0, 0], Math.max(0, 0.6 - p.pos.y * 0.05));
    aimMark(); for (let i = glo.list.length - 1; i >= 0; i--) { const g = glo.list[i]; g.t += wdt || (hold > 0 ? 0 : dt); if (g.t >= g.life) { glo.list.splice(i, 1); continue; } const k = 1 - g.t / g.life; glow(g.x, g.y, g.z, g.r * (1 + g.grow * (1 - k)), g.c, g.a * k * k); }
    dec.flush(); glo.flush(); stepLights(wdt);
  }

  /* ============================================================ 매 프레임 ============================================================ */
  view.frame = (dt, wdt) => {
    if (!view.on) return;
    const T = U.uTime.value += dt; tickCrack++; wandFlash = Math.max(0, wandFlash - dt * 3.2);
    if (intro) { charging = false; charge = 0; stepIntro(dt); }
    if (!run) return;
    if (titleT > 0 && (titleT -= dt) <= 0) ui.title.classList.remove('on');
    if (quake > 0 && hold <= 0) { if (feel.shake) shake = Math.max(shake, quake); quake = 0; }
    if (wdt > 0) room.step(wdt, run, { x: player.pos.x, y: player.pos.y - D.BODY.eye, z: player.pos.z });
    for (const e of room.events.splice(0)) onRoom(e);
    if (wdt > 0 && !physSuspended) stepPillars(wdt);
    if (tickCrack % 4 === 0) showCracks();
    drawPieces();
    /* 빛 */
    dim = Math.max(0, dim - dt * 0.9); const low = 1 - Math.min(0.5, dim) - 0.28 * gather, F4 = U.uFire.value;
    for (let i = 0; i < 4; i++) { if (lit[i] > 0 && lit[i] < 1) lit[i] = Math.min(1, lit[i] + dt * 2.6); const v = lit[i] <= 0 ? 0 : (lit[i] + (lit[i] < 1 ? 0.7 * Math.sin(lit[i] * Math.PI) : 0)) * (0.92 + 0.07 * Math.sin(T * 9.1 + i * 2.1) + 0.05 * Math.sin(T * 23.7 + i * 5)); F4.setComponent(i, v * low); const b = D.BRAZIERS[i]; glow(b.x, 1.65, b.z, 1.7, [1, 0.42, 0.12], 0.5 * v * low); glow(b.x, 1.5, b.z, 0.7, [1, 0.72, 0.3], 0.55 * v); }
    U.uAmb.value.copy(AMB).multiplyScalar(low); const calm = room.phase === 'clear' || room.phase === 'done'; U.uRune.value += ((calm ? 1.5 : 0.62 + 0.16 * Math.sin(T * 1.3)) * (intro ? U.uMoon.value : 1) - U.uRune.value) * Math.min(1, dt * 3);
    glow(0, 3.45, R3.z0 + 0.6, 3.2, [0.12, 0.42, 1], 0.2 * U.uRune.value); for (let i = 0; i < candles.length; i++) glow(candles[i][0], candles[i][1], candles[i][2], 0.3 + 0.03 * Math.sin(T * 11 + i * 3), [1, 0.62, 0.24], 0.6 * Math.max(0.15, U.uMoon.value));
    staffLight(intro ? ease((intro.t - 0.8) / 0.4) : 1, set.gem);
    /* 떠 있는 촉매 */
    if (!relicGone) { const y = 2.42 + Math.sin(T * 1.4) * 0.08, up = calm ? 1.5 : 1; _m.compose(_a.set(AL.x, y, AL.z), _q.setFromEuler(_e.set(0.62, T * 0.8, 0.6, 'XYZ')), _s.setScalar(1.35)); kit.batch.setMatrixAt(kit.relic, _m); glow(AL.x, y, AL.z, 1.5 * up, [0.3, 0.62, 1], 0.62 * Math.max(0.2, U.uMoon.value)); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + T * 0.55; now(AL.x + Math.sin(a) * 0.72, y + Math.sin(a * 2 + T) * 0.09, AL.z + Math.cos(a) * 0.72, i % 3 ? 0.035 : 0.065, i % 3 ? [1, 0.82, 0.42] : [0.62, 0.88, 1], 0); } }
    /* 마법과 효과 */
    drawFoes(dt); effects(dt, wdt); stepAmbience(dt); hud(dt);
    if (room.phase === 'fight' && Math.hypot(player.vel.x, player.vel.z) > 2 && player.onGround) { stride += dt * Math.hypot(player.vel.x, player.vel.z); if (stride > 2.3) { stride = 0; step(0, 0.35); } }
    if (calm && room.phase === 'clear' && Math.hypot(player.pos.x - AL.x, player.pos.z - AL.z) < 2) { const got = room.take(); if (got) { gain(got); relicGone = true; kit.batch.setVisibleAt(kit.relic, false); puff(AL.x, 2.4, AL.z, 2.4, [0.4, 0.75, 1], 1, 0.7, 1); for (let i = some(50); i > 0; i--) { const a = RND() * 6.283; shard(AL.x, 2.4, AL.z, Math.sin(a) * fr(0.4, 3), fr(0.5, 4), Math.cos(a) * fr(0.4, 3), fr(0.8, 1.8), fr(0.04, 0.13), [0.85, 0.96, 1], [0.25, 0.55, 1], { g: -2, d: 1 }); } [784, 987.8, 1174.7, 1568].forEach((f, i) => bell(f, 0.1, i * 0.12)); say('촉매를 얻었다 · ' + WorkshopRules.listMats(got), 2.4); endT = 2.2; } }
    if (endT > 0 && !resultShown && playing && (endT -= dt) <= 0) showEnd();
  };
  let stride = 0, relicGone = false;
  function aimMark() { // 솟음·회오리를 놓을 자리
    if (!playing || !here.canAim()) return; const p = curPlan(); if (!p || (p.form !== 'erupt' && p.form !== 'whirl' && p.form !== 'wall')) return;
    const s = craftSpot(p, player.pos, aimDir()); put(5, s.x, floorAt(s.x, s.z) + 0.055, s.z, WorkshopRules.radiusAt(p.radius, Math.max(0.12, charge)), palOf(p.prop)[1], charging ? 0.85 : 0.4);
  }
  function onRoom(e) {
    if (e.type === 'pack') { for (const f of e.foes) if (!views.has(f.id)) addFoe(f); if (e.n === 1) wake = e.foes; else { for (const f of e.foes) growl(f, RND() * 0.4); say('어둠 속에서 더 나온다', 1.8); } }
    else if (e.type === 'hurt') { hurtT = 0.75; if (feel.shake) shake = Math.max(shake, 0.2); buzz(30); tone(150, 60, 0.18, 0.4); hiss(900, 200, 0.14, 0.3); }
    else if (e.type === 'down') { hurtT = 1; charging = false; charge = 0; cleaveCancel(); say('쓰러졌다 · 되살아나기 ' + (e.left ? e.left + '번 남음' : '이제 없음'), 1.8); tone(110, 36, 1.1, 0.5); }
    else if (e.type === 'revive') { player.pos.set(D.START.x, D.BODY.eye, D.START.z); player.vel.set(0, 0, 0); player.yaw = D.START.yaw; player.pitch = D.START.pitch; mana = WorkshopRules.MANA.max; fade(ui.dark, 0); puff(player.pos.x, 1.2, player.pos.z - 1, 2, [1, 0.7, 0.3], 0.6, 0.6); bell(523, 0.1, 0); bell(784, 0.1, 0.12); }
    else if (e.type === 'out') { hurtT = 1; charging = false; charge = 0; cleaveCancel(); say('세 번째로 쓰러졌다', 1.8); tone(98, 30, 1.6, 0.5); endT = 2; }
    else if (e.type === 'clear') { say('방이 고요해졌다. 제단의 촉매를 집자', 4); [392, 523, 659, 784].forEach((f, i) => bell(f, 0.08, 0.3 + i * 0.16)); }
    else if (e.type === 'roll') { hiss(700, 240, 0.28, 0.26, { a: 0.03 }); dust(player.pos.x, player.pos.y - 1.6, player.pos.z, 7, 0.35, 1.5); }
  }
  // 본편 규칙의 사건. 여기서 다 처리했으면 true
  view.event = (e) => {
    const f = e.foe;
    if (e.type === 'spawn') { if (!views.has(f.id)) addFoe(f); }
    else if (e.type === 'hurt') { popDamage(f, e.damage); const v = views.get(f.id); if (v) v.hurt = Math.max(v.hurt || 0, e.damage >= 8 ? 1 : 0.18); if (e.damage >= 8) hiss(1700, 500, 0.06, 0.16, { at: f, type: 'bandpass' }); }
    else if (e.type === 'die') { popDamage(f, e.damage); lootFoe(f, e.cause); killFoe(f, e.cause); dropFoe(f.id); }
    else if (e.type === 'windup') { hiss(500, 1300, 0.3, 0.09, { at: f, a: 0.1, type: 'bandpass' }); }
    else if (e.type === 'bite') { hiss(2200, 700, 0.07, 0.16, { at: f || e, type: 'bandpass' }); }
    else if (e.type === 'gauge') { say('가르기가 준비됐다', 1.6); bell(1046, 0.08, 0); }
    return true;
  };
  view.world = {
    goal: (x, z, f) => room.goal(x, z, f), integrity: () => 1, crush: (t) => physEngine.takeCrush(t),
    strike(x, y, z, r, damage) { const p = player.pos; if (Math.hypot(p.x - x, p.z - z) < r + D.BODY.r && Math.abs(p.y - 1.1 - y) < 1.5) room.hurt(damage, '떼'); },
    move(f, dx, dy, dz) {
      const K = InvasionRules.KINDS[f.kind], rad = K.radius * 0.95, go = Math.hypot(dx, dz); let o = physEngine.walk(f.x, f.y, f.z, dx, dy, dz, rad, K.height, 0.4);
      if (o[4] && dy <= 0 && go > 1e-4 && f.act === 'walk') { // 무너진 기둥이나 담에 막히면 타고 넘는다. 화로나 기둥 받침은 길이 돌아간다
        const w = physEngine.ray(f.x, f.y + 0.45, f.z, f.x + dx / go * 0.75, f.y + 0.45, f.z + dz / go * 0.75, 0.2); if (w[1] >= 0) o = physEngine.walk(f.x, f.y, f.z, dx, dy, dz, rad, K.height, 1.45);
      } f.x = o[0]; f.y = o[1]; f.z = o[2]; f.floor = o[3];
      // 주인공 몸 안이나 턱 밑으로 파고들지 못하게 밀어낸다 (물 수 있는 거리는 그대로)
      const p = player.pos, ex = f.x - p.x, ez = f.z - p.z, l = Math.hypot(ex, ez), min = D.BODY.r + 1.2; if (l < min && l > 0.01 && Math.abs(p.y - D.BODY.eye - f.y) < 1.4) { const k = Math.min(0.12, min - l) / l, q = physEngine.walk(f.x, f.y, f.z, ex * k, 0, ez * k, K.radius * 0.95, K.height, 0.4); f.x = q[0]; f.y = q[1]; f.z = q[2]; f.floor = q[3]; }
    },
  };

  /* ---------------- 본체의 이동·맞히기가 묻는 것 ---------------- */
  view.busy = () => !!intro || !!room && (room.phase === 'down' || room.phase === 'out' || room.phase === 'done' && endT < 1.2);
  view.move = (dt) => {
    const push = room.pushOf(), vx = push ? push[0] : player.vel.x, vz = push ? push[1] : player.vel.z, was = player.pos.y - D.BODY.eye;
    const o = physEngine.walk(player.pos.x, was, player.pos.z, vx * dt, player.vel.y * dt, vz * dt, D.BODY.r, D.BODY.h, D.BODY.step);
    if (player.onGround && Math.abs(o[1] - was) > 0.02 && Math.abs(o[1] - was) < 0.5) eyeY += o[1] - was; // 계단에서 눈높이가 튀지 않게
    const down = player.onGround && player.vel.y <= 0 && o[1] - o[3] < 0.36; if (down) { if (o[1] > o[3]) eyeY -= o[1] - o[3]; o[1] = o[3]; }
    player.pos.set(o[0], o[1] + D.BODY.eye, o[2]); if (o[1] <= o[3] + 1e-6 && player.vel.y <= 0) { player.vel.y = 0; player.onGround = true; } else player.onGround = false;
  };
  // 이번 프레임에 지나온 길에서 벽이나 서 있는 조각에 닿은 자리
  view.hit = (p, radius, vel, dt) => {
    const k = vel ? dt : 0, ax = p.x - (vel ? vel.x * k : 0), ay = p.y - (vel ? vel.y * k : 0), az = p.z - (vel ? vel.z * k : 0), o = physEngine.ray(ax, ay, az, p.x, p.y, p.z, radius), floor = floorAt(p.x, p.z);
    if (o[0] >= 0) return new THREE.Vector3(mix(ax, p.x, o[0]), Math.max(0.05, mix(ay, p.y, o[0])), mix(az, p.z, o[0]));
    if (p.y <= radius + 0.02) { const q = p.clone(); q.y = Math.max(0.05, floor); return q; } return null;
  };
  view.clampSpot = (eye, s) => { const l = Math.hypot(s.x - eye.x, s.z - eye.z); if (l < 0.01) return s; let k = 1; const dx = s.x - eye.x, dz = s.z - eye.z, lim = (d, lo, hi, e) => { if (d > 0) k = Math.min(k, (hi - e) / d); else if (d < 0) k = Math.min(k, (lo - e) / d); }; lim(dx, -R3.x + 0.6, R3.x - 0.6, eye.x); lim(dz, R3.z0 + 0.8, R3.z1 - 0.6, eye.z); return s.set(eye.x + dx * Math.max(0, k), 0, eye.z + dz * Math.max(0, k)); };
  view.roll = () => {
    if (!room || intro || !playing || cleave.on) return; let mx = joyVec.x, mz = joyVec.y; if (!joyVec.mag) { mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0); } if (!mx && !mz) mz = 1; // 방향이 없으면 뒤로
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw); if (room.roll(mx * c + mz * s, -mx * s + mz * c)) rollT = mx > 0.3 ? -1 : mx < -0.3 ? 1 : 0.4;
  };

  /* ============================================================ 들어가고 나오기: 마을을 통째로 치워 두고 방을 놓는다 ============================================================ */
  function gemMesh() { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3(1, 0.6, 0.2) } }, vertexShader: 'varying vec3 vN; varying float vY; void main() { vN = normalize(normalMatrix * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uC; varying vec3 vN; varying float vY; void main() { float k = 0.5 + 0.5 * dot(vN, normalize(vec3(-0.5, 0.7, 0.6))); vec3 c = mix(uC * 0.62, mix(uC, vec3(1.0, 0.97, 0.86), 0.72), k * k); gl_FragColor = vec4(c + uC * smoothstep(0.0, 0.05, vY) * 0.12, 1.0); }' })); gem.scale.set(1, 1.35, 1); return gem; }
  let set = null, out = null; const AMB = new THREE.Color(0.092, 0.098, 0.15);
  function build() {
    sd = 20261; U.uTex.value = makeTextures(); U.uFire.value = new THREE.Vector4(); U.uAmb.value = AMB.clone(); U.uFog.value = new THREE.Vector3(0.0085, 0.0135, 0.034);
    U.uFireAt.value = D.BRAZIERS.map(b => new THREE.Vector3(b.x, 1.75, b.z));
    const mat = makeMat({ BAKED: 1 }), moving = makeMat(), group = new THREE.Group(); const hall = new THREE.Mesh(buildRoom(), mat); hall.frustumCulled = false; hall.matrixAutoUpdate = false; group.add(hall);
    fxReady(); group.add(sh.m, dec.m, glo.m, makeAir());
    const S = pieceShapes(), order = Object.keys(S), flat = order.flatMap(k => S[k]), at = {}; let n = 0; for (const k of order) { at[k] = [n, S[k].length]; n += S[k].length; }
    const list = D.pieces(), st = batch(flat, list.length, moving); group.add(st.b);
    const P = foeParts(), names = Object.keys(P), fb = batch([...names.map(k => P[k]), relicShape()], D.FOE_COUNT * PARTS.length + 1, moving), foes = []; group.add(fb.b);
    for (let i = 0; i < D.FOE_COUNT; i++) foes.push(PARTS.map(([k]) => { const id = fb.b.addInstance(fb.ids[names.indexOf(k)]); fb.b.setVisibleAt(id, false); fb.b.setColorAt(id, _c.setRGB(0, 0, 0)); return id; }));
    const relic = fb.b.addInstance(fb.ids[names.length]); fb.b.setColorAt(relic, _c.setRGB(0, 0, 1));
    const staff = new THREE.Mesh(staffShape().build(), moving); staff.frustumCulled = false; staff.scale.setScalar(1 / 8);
    // 수정: 깎은 면마다 밝기가 다르고, 지금 고른 마법의 색을 띤다
    const gem = gemMesh();
    const cut = (tint, layer) => { const m = makeMat({ CUT: 1 }, { uTint: { value: new THREE.Vector3(...tint) }, uLayer: { value: layer } }); m.userData.shared = true; return m; };
    const skins = { stone: cut(C.trim, 0), wood: cut(C.wood, 2), clay: cut([0.4, 0.17, 0.08], 3) }; capMats.set(skins.stone, cut([0.55, 0.47, 0.4], 0)); capMats.set(skins.wood, cut([0.6, 0.38, 0.2], 2)); capMats.set(skins.clay, cut([0.6, 0.3, 0.16], 3));
    set = { group, list, skins, staff, gem, at, stones: st, rubble: cut([0.3, 0.26, 0.25], 0) }; kit = { batch: fb.b, foes, relic, stones: st.b, free: [] };
    list.forEach((d, i) => { const [first, many] = at[d.kind]; d.bid = st.b.addInstance(st.ids[first + (i * 7 + d.floor) % many]); st.b.setColorAt(d.bid, _c.setRGB(0, 0, 1)); });
    view.rubble = set.rubble;
  }
  function layPieces() {
    den = set.list.map((d) => {
      const skin = d.kind === 'crate' ? set.skins.wood : d.kind === 'urn' ? set.skins.clay : set.skins.stone, box = d.kind === 'crate' ? [1, 1, 1] : d.half.map(x => x * 2);
      const mesh = new THREE.Mesh(boxGeo(d.half[0] * 2, d.half[1] * 2, d.half[2] * 2), skin); mesh.position.set(d.x, d.y, d.z); mesh.rotation.y = d.ry;
      buildTag = d.pillar >= 0 ? 1000 + d.pillar : 900; const p = new Piece(mesh, { half: new THREE.Vector3(...d.half), radius: Math.max(...d.half) * 1.05, mass: d.mass }); p.den = { ...d }; p.tough = d.tough; p.bid = d.bid; mesh.updateMatrix(); mesh.matrixWorld.copy(mesh.matrix); return p;
    }); buildTag = 0;
    // 위에 얹힌 상자와 벽돌만 받침을 갖는다. 기둥은 stepPillars가 통째로 넘어뜨린다
    for (const p of den) if (p.den.pillar < 0 && p.den.floor > 0) for (const q of den) if (q !== p && q.den.pillar < 0 && Math.abs(p.home.y - p.half.y - q.home.y - q.half.y) < 0.12 && Math.abs(p.home.x - q.home.x) < p.half.x + q.half.x && Math.abs(p.home.z - q.home.z) < p.half.z + q.half.z) p.supporters.push(q);
    for (const p of den) { p.homeSupporters = p.supporters.slice(); if (p.den.kind === 'crate') p.den.size = p.half.x; kit.stones.setVisibleAt(p.bid, true); p.shown = true; _c.setRGB(0, 0, 1); kit.stones.setColorAt(p.bid, _c); p.mesh.updateMatrix(); kit.stones.setMatrixAt(p.bid, p.mesh.matrix); }
  }
  function enter() {
    if (!physReady) return false; leaveRange(); shopHide(); if (run) leaveInvasion(); resetInstant(); if (!ui) makeUi(); prepareKits(); if (!set) build(); set.group.add(sh.m, dec.m, glo.m); stand(); titleText(R3.floor, R3.name); ui.lives.parentNode.style.display = '';
    /* 마을 치우기 */
    const keep = new Set([camera, projGroup, craftKit.mark, cleavePreview]), rest = scene.children.filter(o => !(keep.has(o) || o.isLight || o.isPoints));
    out = { children: scene.children.slice(), rest: new Set(rest), pieces: pieces.slice(), bg: scene.background.clone(), fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far], hemi: hemi.intensity, sun: sun.intensity, shaft: wand.children.filter(o => o !== crystal && !o.isLight) };
    scene.children = scene.children.filter(o => !out.rest.has(o)); scene.add(set.group); scene.background.setRGB(0.004, 0.006, 0.015); scene.fog.color.setRGB(0.012, 0.018, 0.045); scene.fog.near = 14; scene.fog.far = 60; hemi.intensity = 0.35; sun.intensity = 0;
    for (const o of out.shaft) o.visible = false; wand.add(set.staff); crystal.add(set.gem); crystalMat.visible = false; craftKit.mark.visible = false;
    pieces.length = 0; view.on = true; setRule('dungeon'); document.body.classList.add('den'); layPieces(); loadPieces(); physEngine.setWalls(D.solids());
    start(); return true;
  }
  // 방 한 판을 처음부터
  function start() {
    clearFoes(); views.clear(); kit.free = kit.foes.map((_, i) => i); for (const s of kit.foes) for (const id of s) kit.batch.setVisibleAt(id, false); kit.batch.setVisibleAt(kit.relic, true); relicGone = false;
    run = InvasionRules.createRun((Math.random() * 0x7fffffff) | 0, { range: true }); room = D.createRoom(); runEnd = 0; hideResult(); hideEnd(); falls = []; endT = 0; hurtT = 0; hold = kick = quake = dim = gather = eyeY = titleT = 0; lights.length = 0; dec.list.length = 0; glo.list.length = 0; lowSteam.length = 0; sh.live = 0; lit.fill(0); wake = [];
    mana = WorkshopRules.MANA.max; towerUp = true; craftRest = 0; loot = { stone: 0, wood: 0, tile: 0, tooth: 0 }; placeAt(rule.start); updatePointSizeCapHere(); ui.title.classList.remove('on'); ui.say.classList.remove('on');
    saveShop(); pickCraft(Math.max(0, loadout.findIndex(Boolean))); room.begin(run); for (const e of room.events.splice(0)) onRoom(e); run.events.length = 0; startIntro(seen()); view.camera(0);
    try { renderer.compile(scene, camera); } catch (e) {} preStartDirty = true;
  }
  const updatePointSizeCapHere = () => { U.uCap.value = renderer.domElement.height; };
  root.addEventListener('resize', () => { if (view.on) updatePointSizeCapHere(); });
  // leaveInvasion이 부른다: 마을을 있던 그대로 되돌린다
  view.exit = () => {
    if (!view.on) return; ambience(false); if (hum) { try { hum.o.stop(); } catch (e) {} hum = null; } hideEnd(); intro = null; document.body.classList.remove('den', 'den-intro'); ui.title.classList.remove('on'); fade(ui.dark, 0); fade(ui.hurt, 0);
    cleaveCancel(); cleave.fire = false; cleave.slow = 0; cleave.plan = null; cleaveFade = 0; cleavePreview.visible = false; cleaveHud.className = ''; clearSpells(); chunks.length = 0;
    for (const p of pieces) if (p.frag) { scene.remove(p.mesh); p.mesh.geometry.dispose(); } cleaveOriginals.clear();
    pieces.length = 0; for (const p of out.pieces) pieces.push(p); den = []; views.clear(); physEngine.setWalls([]); loadPieces(); physSuspended = false;
    scene.remove(set.group); const lamps = scene.children.filter(o => o.isLight), was = new Set(out.children); scene.children = out.children.filter(o => !o.isLight || lamps.includes(o)).concat(lamps.filter(o => !was.has(o)));
    scene.background.copy(out.bg); scene.fog.color.copy(out.fog[0]); scene.fog.near = out.fog[1]; scene.fog.far = out.fog[2]; hemi.intensity = out.hemi; sun.intensity = out.sun; for (const o of out.shaft) o.visible = true; wand.remove(set.staff); crystal.remove(set.gem); crystalMat.visible = true; wand.visible = true;
    view.on = false; room = null; out = null; fovNow = 0; applyViewport(); shadowDirty = true; preStartDirty = true;
  };
  // 필드가 함께 쓰는 도구 (field-view.ts)
  view.kit = { Geo, C, U, jit, blend, batch, inst, gemMesh, staffShape, fxReady, stand, meshes: () => [sh.m, dec.m, glo.m], effects, staffLight, holdStaff, zoom, shard, now, mark, put, glow, puff, light, some, fr, RND, rgbOf, pal, around, dust, chips,
    hiss, tone, bell, step, growl, buzz, snd, bus: () => bus, ui: () => { if (!ui) makeUi(); return ui; }, titleText, width, fade, say, stepSay(dt) { if (sayT > 0 && (sayT -= dt) <= 0) ui.say.classList.remove('on'); }, store, seed(n) { sd = n; }, rnd, rr, mix, clamp, ease, updateCap: updatePointSizeCapHere, hushHum() { if (hum) { try { hum.o.stop(); } catch (e) {} hum = null; } }, resetFov() { fovNow = 0; } };
  for (const k of ['hold', 'dim', 'kick', 'quake', 'gather']) Object.defineProperty(view.kit, k, { get: () => ({ hold, dim, kick, quake, gather })[k], set: (v) => { if (k === 'hold') hold = v; else if (k === 'dim') dim = v; else if (k === 'kick') kick = v; else if (k === 'quake') quake = v; else gather = v; } });
  view.lights = () => [...lit, U.uMoon.value]; // 시험이 연출의 순서를 볼 때 쓴다
  Object.assign(view, { init, enter, skip, splash, dress, bolt, pool, trail, castFlash, particle, landed, dropFoe, mark: (at, c, r) => mark(3, at.x, at.z, r * 1.1, rgbOf(c), 0.45, (t) => ({ a: (1 - t) * 0.7, p: Math.sqrt(t) })), bus: () => (bus && view.on ? bus.dry : null), film(t) { intro && (intro.film = 1, intro.t = t); } });
  for (const [k, f] of Object.entries({ room: () => room, intro: () => intro, feel: () => feel, shards: () => shown, den: () => den })) Object.defineProperty(view, k, { get: f });
})(typeof globalThis !== 'undefined' ? globalThis : this);
