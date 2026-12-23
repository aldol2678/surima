'use strict';
/* 픽셀 질감, 상자로 짓는 모양, 재질 하나. 그림 파일은 쓰지 않는다: 모두 이 코드가 만든다.
   질감 만들기·상자 쌓기(Geo)·떼의 몸(foeParts)은 본편의 dungeon-view.js(커밋 7b1c866)에서 옮겨 와 풀밭·진흙·주인공을 더했다. */
(function (root) {
  const THREE = root.THREE, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let sd = 20261; const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rr = (a, b) => a + (b - a) * rnd();
  const jit = (c, a) => { const k = 1 + rr(-a, a), w = rr(-a, a) * 0.35; return [c[0] * (k + w), c[1] * k, c[2] * (k - w)]; };
  const L = { stone: 0, slab: 1, wood: 2, metal: 3, cloth: 4, crack: 5, fur: 6, grass: 7, noise: 8, glow: 12 };

  /* 64×64 픽셀, 1 m = 16 픽셀 */
  function textures() {
    const S = 64, N = 9, data = new Uint8Array(S * S * N * 4);
    const put = (l, x, y, r, g, b) => { const i = (l * S * S + (y & 63) * S + (x & 63)) * 4; data[i] = clamp(r, 0, 255); data[i + 1] = clamp(g === undefined ? r : g, 0, 255); data[i + 2] = clamp(b === undefined ? r : b, 0, 255); data[i + 3] = 255; };
    const noise = (cell) => { const n = S / cell, g = Array.from({ length: n * n }, rnd); return (x, y) => g[(y / cell | 0) % n * n + (x / cell | 0) % n]; };
    const soft = (cell) => { const n = S / cell, g = Array.from({ length: n * n }, rnd), at = (i, j) => g[(j % n) * n + i % n]; return (x, y) => { const u = x / cell, v = y / cell, i = u | 0, j = v | 0, f = (t) => t * t * (3 - 2 * t), a = f(u - i), b = f(v - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
    const a = noise(8), b = noise(4), c = noise(2), d = noise(1), a2 = noise(16), s1 = soft(16), s2 = soft(8), s3 = soft(4), grain = Array.from({ length: 8 * 64 }, rnd);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 118 + (a(x, y) - 0.5) * 34 + (b(x, y) - 0.5) * 34 + (c(x, y) - 0.5) * 30 + (d(x, y) - 0.5) * 20; if (d(y, x) > 0.965) v -= 46; if (c(y, x) > 0.94) v += 30; put(0, x, y, v, v * 0.985, v * (0.95 + a2(x, y) * 0.1));
      v = 120 + (a(y, x) - 0.5) * 26 + (b(x, y) - 0.5) * 20 + (d(x, y) - 0.5) * 22; if (d(y, x) > 0.98) v -= 40; put(1, x, y, v);
      const plank = y >> 3; v = 112 + (grain[plank * 64 + (x + plank * 13 & 63)] - 0.5) * 24 + ((y & 7) === 0 ? -58 : (y & 7) === 7 ? 18 : 0) + (rnd() - 0.5) * 22; put(2, x, y, v, v * 0.97, v * 0.92);
      v = 120 + (c(x, y) - 0.5) * 40 + ((x + y) % 11 === 0 ? 30 : 0) + (d(x, y) - 0.5) * 16; put(3, x, y, v);
      v = 116 + ((x ^ y) & 1 ? 8 : -8) + (a(x, y) - 0.5) * 30 + ((x & 15) < 2 ? -22 : 0); put(4, x, y, v); put(5, x, y, 0, 0, 0);
      v = 112 + (b(x, y) - 0.5) * 50 + (d(x, y) - 0.5) * 60; put(6, x, y, v, v * 0.96, v * 0.92);
      v = 116 + (s2(x, y) - 0.5) * 34 + (c(x, y) - 0.5) * 24 + (d(x, y) - 0.5) * 30; if (d(y, x) > 0.93) v += 34; put(7, x, y, v * 0.96, v, v * 0.9);
      put(8, x, y, (s1(x, y) * 0.62 + s2(x, y) * 0.38) * 255, s3(x, y) * 255, d(x, y) * 255); // r 웅덩이 자리, g 얼룩, b 알갱이
    }
    // 금: r = 처음 생기는 금, g = 곧 무너질 때 더 생기는 금
    const line = (ch, x, y, ang, len, forks) => { for (let i = 0; i < len; i++) { ang += (rnd() - 0.5) * 0.9; x += Math.cos(ang); y += Math.sin(ang); if (x < 0 || y < 0 || x >= 64 || y >= 64) return; for (const ox of [0, 1]) data[(5 * S * S + (y & 63) * S + ((x | 0) + ox & 63)) * 4 + ch] = 255; if (forks && rnd() < 0.07) line(ch, x, y, ang + (rnd() < 0.5 ? 1 : -1), len * 0.5, 0); } };
    line(0, 30, 2, 1.5, 66, 1); line(0, 40, 34, 0.2, 26, 0); line(1, 6, 10, 0.8, 60, 1); line(1, 56, 40, 2.9, 40, 0); line(1, 20, 60, -1.2, 40, 1);
    const t = new THREE.DataArrayTexture(data, S, S, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  /* 상자를 쌓아 모양을 만드는 도구 */
  class Geo {
    constructor() { this.p = []; this.n = []; this.t = []; this.b = []; this.o = []; this.i = []; }
    quad(v, n, tint, layer, w, h) { const at = this.p.length / 3, ox = (rnd() * 64 | 0) / 16, oy = (rnd() * 64 | 0) / 16; for (let k = 0; k < 4; k++) { this.p.push(...v[k]); this.n.push(...n); this.t.push(...tint.map(x => clamp(Math.sqrt(x) * 255, 0, 255)), layer); this.b.push(k === 1 || k === 2 ? w : 0, k > 1 ? h : 0, w, h); this.o.push(ox, oy); } this.i.push(at, at + 1, at + 2, at, at + 2, at + 3); }
    box(x, y, z, hx, hy, hz, o) {
      const { tint = [0.4, 0.4, 0.4], layer = 0, faces = 'xXyYzZ', ry = 0, rx = 0, rz = 0 } = o || {}, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
      const rot = ([a, b, c]) => { [a, b] = [a * cz - b * sz, a * sz + b * cz]; [b, c] = [b * cx - c * sx, b * sx + c * cx]; return [a * cy + c * sy, b, -a * sy + c * cy]; };
      const F = { X: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], hz, hy], x: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], hz, hy], Y: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], hx, hz], y: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], hx, hz], Z: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], hx, hy], z: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], hx, hy] };
      const NN = { X: [1, 0, 0], x: [-1, 0, 0], Y: [0, 1, 0], y: [0, -1, 0], Z: [0, 0, 1], z: [0, 0, -1] };
      for (const f of faces) { const q = F[f]; this.quad(q.slice(0, 4).map(v => { const r = rot([v[0] * hx, v[1] * hy, v[2] * hz]); return [r[0] + x, r[1] + y, r[2] + z]; }), rot(NN[f]), tint, layer, q[4] * 2, q[5] * 2); }
      return this;
    }
    drum(hw, hh, cut, o) { // 모서리를 깎은 기둥 토막
      const a = hw, c = hw - cut, ring = [[c, a], [a, c], [a, -c], [c, -a], [-c, -a], [-a, -c], [-a, c], [-c, a]], { tint, layer = 0 } = o;
      for (let k = 0; k < 8; k++) { const [x0, z0] = ring[k], [x1, z1] = ring[(k + 1) % 8], l = Math.hypot(x1 - x0, z1 - z0), nx = x0 + x1, nz = z0 + z1, m = Math.hypot(nx, nz); this.quad([[x0, -hh, z0], [x1, -hh, z1], [x1, hh, z1], [x0, hh, z0]], [nx / m, 0, nz / m], tint, layer, l, hh * 2); }
      for (const s of [1, -1]) { this.box(0, 0, 0, a, hh, c, { ...o, faces: s > 0 ? 'Y' : 'y' }); for (const q of [1, -1]) { const v = [[-c, a], [c, a], [a, c], [-a, c]].map(([x, z]) => [x, hh * s, z * q]); if (s * q < 0) v.reverse(); this.quad(v, [0, s, 0], tint, layer, c * 2, cut); } }
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true)); g.setAttribute('aB', f(this.b, 4)); g.setAttribute('aO', f(this.o, 2)); g.setIndex(this.i); return g;
    }
  }

  const U = { uTex: { value: null }, uWet: { value: null }, uTime: { value: 0 }, uRain: { value: new THREE.Vector4(0, 0, 9, 0) }, uSky: { value: new THREE.Color(0.5, 0.7, 0.9) } };
  const WET = `uniform sampler2D uWet; float wetOf(vec2 p) { vec2 q = (p + 20.0) / 40.0; vec2 e = step(vec2(0.0), q) * step(q, vec2(1.0)); return texture2D(uWet, q).r * e.x * e.y; } vec4 landOf(vec2 p) { vec2 q = (p + 20.0) / 40.0; vec2 e = step(vec2(0.0), q) * step(q, vec2(1.0)); return texture2D(uWet, q) * e.x * e.y; }`;
  /** 돌·나무·천·털을 모두 그리는 재질. 인스턴스마다 aFx = (금, 번쩍임, 젖음, 빛) */
  function solid(inst) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.defines = inst ? { INST: 1 } : {}; m.customProgramCacheKey = () => 'solid' + !!inst;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aT, aB; attribute vec2 aO;\n#ifdef INST\nattribute vec4 aFx;\n#endif\nvarying vec4 vT, vB, vF; varying vec2 vO; varying float vLy;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvT = vec4(aT.rgb * aT.rgb, 0.0); vLy = floor(aT.a * 255.0 + 0.5); vB = aB; vO = aO;\n#ifdef INST\nvF = aFx;\n#else\nvF = vec4(0.0);\n#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTex; varying vec4 vT, vB, vF; varying vec2 vO; varying float vLy;`)
        .replace('#include <map_fragment>', `
          float glow = step(9.5, vLy); vec3 tx = texture(uTex, vec3((vB.xy + vO) * 0.25, glow > 0.5 ? 3.0 : vLy)).rgb * 2.05;
          vec2 q = vB.xy * 16.0, sz = vB.zw * 16.0; float far = fwidth(q.x) + fwidth(q.y), k = clamp(1.7 - far * 1.1, 0.0, 1.0), e = 1.0;
          if (q.y > sz.y - 1.0) e = 1.34; else if (q.y < 1.0) e = 0.55; if (q.x < 1.0 || q.x > sz.x - 1.0) e *= 0.8;
          diffuseColor.rgb = vT.rgb * tx * mix(0.98, e, k); diffuseColor.rgb *= mix(1.0, 0.55, vF.z);
          if (vF.x > 0.03) { vec3 r = texture(uTex, vec3(clamp(vB.xy / max(vB.zw, vec2(0.1)), 0.01, 0.99), 5.0)).rgb; float g = (r.r * step(vB.y / max(vB.w, 0.1), 0.15 + vF.x * 1.6) + r.g * step(0.5, vF.x)) * step(0.62 - vF.x * 0.6, fract(vO.x * 7.31 + vO.y * 3.17)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.01, 0.01), min(1.0, g) * 0.85); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow * vT.rgb * (0.55 + vF.w * 1.3); totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.0, 0.82, 0.55), vF.y * 0.75);`);
    };
    return m;
  }
  /** 땅: 마르면 풀밭, 젖으면 색이 짙어지다가 진흙과 웅덩이가 된다 */
  function ground() {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.customProgramCacheKey = () => 'ground';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uTime; uniform vec4 uRain; uniform vec3 uSky; varying vec3 vW; ${WET}
          float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }`)
        .replace('#include <map_fragment>', `
          vec2 px = floor(vW.xz * 16.0) / 16.0; vec3 g = texture(uTex, vec3(vW.xz * 0.25, 7.0)).rgb * 2.05, big = texture(uTex, vec3(vW.xz / 23.0, 8.0)).rgb, fine = texture(uTex, vec3(vW.xz / 9.0 + 0.37, 8.0)).rgb, grit = texture(uTex, vec3(vW.xz * 0.25, 0.0)).rgb * 2.05;
          float w = wetOf(px); w += (fine.g - 0.5) * 0.32 * smoothstep(0.02, 0.2, w); float soft = smoothstep(0.3, 0.68, w), pud = smoothstep(0.0, 0.05, soft * 0.62 - fine.r - 0.06) * step(0.4, w);
          vec3 lawn = mix(vec3(0.17, 0.33, 0.065), vec3(0.27, 0.40, 0.09), big.r) * g; lawn = mix(lawn, vec3(0.33, 0.25, 0.12) * grit, smoothstep(0.66, 0.74, big.g * 0.5 + fine.r * 0.5));
          vec3 mud = mix(vec3(0.135, 0.076, 0.036), vec3(0.075, 0.042, 0.022), fine.g) * grit; float gone = step(fine.b * 0.8 + 0.1, soft);
          diffuseColor.rgb = mix(lawn * mix(1.0, 0.5, smoothstep(0.0, 0.4, w)), mud, gone);
          vec2 c = floor(px * 1.4), f = fract(px * 1.4) - 0.5; float ph = fract(uTime * 1.3 + hash(c)), ring = step(abs(length(f + (hash(c + 7.0) - 0.5) * 0.4) - ph * 0.42), 0.045) * (1.0 - ph) * uRain.w * step(distance(vW.xz, uRain.xy), uRain.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.035, 0.04), pud); float calm = 1.0 - 0.75 * landOf(px).a;
          // land: g 탄 정도, b 불, a 전기. 불길의 앞은 알갱이대로 들쭉날쭉하다
          vec4 land = landOf(px); float ash = smoothstep(0.0, 0.12, land.g * 1.15 - fine.r * 0.55 - 0.1), hot = step(0.25 + fine.r * 0.45, land.b); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.03, 0.028), vec3(0.15, 0.14, 0.13), step(0.62, fine.b)) * grit, ash * (1.0 - gone));
          float edge = hot * step(fract(fine.b * 7.0 + uTime * 0.9 + hash(floor(px * 4.0))), 0.45), zap = land.a * step(0.4, w) * step(abs(fract(fine.g * 3.0 + big.r * 5.0 + floor(uTime * 22.0) * 0.37) - 0.5), 0.05 + 0.1 * land.a), sheen = land.a * step(0.45, w) * 0.22;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 look = normalize(cameraPosition - vW); float fr = 0.16 + 0.6 * pow(1.0 - max(0.0, look.y), 3.0); totalEmissiveRadiance += uSky * calm * pud * fr * (0.85 + 0.3 * fine.g) + uSky * ring * (0.12 + 0.5 * pud) * smoothstep(0.1, 0.4, w) + uSky * soft * (1.0 - pud) * step(0.93, fine.b) * 0.22;
          totalEmissiveRadiance += vec3(1.0, 0.26, 0.03) * (hot * 0.28 + edge * 0.85) + vec3(0.06, 0.62, 1.0) * (zap * 1.9 + sheen * 1.6);`);
    };
    return m;
  }

  const C = { stone: [0.40, 0.385, 0.36], cool: [0.29, 0.30, 0.335], gold: [0.85, 0.52, 0.16], wood: [0.30, 0.17, 0.085], moss: [0.13, 0.24, 0.07], bone: [0.72, 0.64, 0.5], clay: [0.33, 0.235, 0.16], leaf: [0.075, 0.20, 0.07], leaf2: [0.11, 0.27, 0.075] };
  // 떼: 재를 뒤집어쓴 작은 짐승 (던전 첫 방의 적)
  function foeParts() {
    const fur = [0.24, 0.135, 0.09], soot = [0.1, 0.07, 0.065], pale = [0.42, 0.29, 0.2], F = (g, x, y, z, a, b, c, t, o) => g.box(x, y, z, a, b, c, { tint: jit(t, 0.08), layer: L.fur, ...o });
    const torso = new Geo(); F(torso, 0, 0, 0, 0.27, 0.22, 0.3, fur); F(torso, 0, 0.12, -0.05, 0.3, 0.13, 0.24, soot); F(torso, 0, -0.08, 0.16, 0.2, 0.15, 0.17, pale);
    for (const [x, y, z, s] of [[0, 0.33, 0.05, 0.09], [-0.12, 0.3, -0.1, 0.07], [0.12, 0.3, -0.12, 0.075], [0, 0.27, -0.24, 0.06]]) { torso.box(x, y, z, s * 0.55, s * 1.3, s * 0.55, { tint: soot, ry: 0.6, rx: -0.35 }); torso.box(x, y + s * 0.9, z - s * 0.4, s * 0.3, s * 0.6, s * 0.3, { tint: [1, 0.22, 0.03], layer: L.glow, ry: 0.6, rx: -0.35 }); }
    const head = new Geo(); F(head, 0, 0.04, 0.12, 0.25, 0.19, 0.2, fur); F(head, 0, 0.2, 0.1, 0.27, 0.05, 0.21, soot); F(head, 0, -0.08, 0.35, 0.14, 0.09, 0.07, pale); F(head, 0, -0.02, 0.43, 0.05, 0.035, 0.02, soot);
    for (const s of [-1, 1]) { F(head, s * 0.2, 0.35, 0.05, 0.075, 0.17, 0.045, fur, { rz: -s * 0.32 }); F(head, s * 0.205, 0.35, 0.085, 0.04, 0.12, 0.02, [0.5, 0.2, 0.16], { rz: -s * 0.32 }); head.box(s * 0.115, 0.055, 0.325, 0.062, 0.055, 0.012, { tint: [1, 0.74, 0.16], layer: L.glow }); F(head, s * 0.12, 0.135, 0.33, 0.085, 0.024, 0.02, soot, { rz: s * 0.3 }); F(head, s * 0.07, -0.18, 0.39, 0.02, 0.035, 0.018, C.bone, { layer: L.metal }); }
    const limb = (len, w, paw) => { const g = new Geo(); F(g, 0, -len / 2, 0, w, len / 2 + 0.03, w, fur); F(g, 0, -len, 0.05, w * 1.25, 0.05, w * 1.6, paw); for (const s of [-1, 0, 1]) F(g, s * w * 0.8, -len, 0.05 + w * 1.7, 0.016, 0.02, 0.035, C.bone, { layer: L.metal }); return g; };
    const tail = new Geo(); F(tail, 0, 0, -0.13, 0.05, 0.05, 0.14, fur); F(tail, 0, 0.05, -0.32, 0.065, 0.065, 0.09, soot);
    return { torso, head, arm: limb(0.32, 0.075, soot), leg: limb(0.22, 0.09, soot), tail };
  }
  const PARTS = [['torso', 0, 0.44, 0], ['head', 0, 0.6, 0.2], ['arm', -0.27, 0.42, 0.18], ['arm', 0.27, 0.42, 0.18], ['leg', -0.18, 0.28, -0.18], ['leg', 0.18, 0.28, -0.18], ['tail', 0, 0.46, -0.28]];
  // 주인공: 뒤에서 보이는 옷자락과 모자가 알아보기 쉽게. 앞이 +z다. F1의 모형이 나오면 바꿀 임시 모습
  function heroParts() {
    const robe = [0.085, 0.115, 0.36], deep = [0.05, 0.065, 0.22], skin = [0.62, 0.40, 0.27], G = (g, x, y, z, a, b, c, t, o) => g.box(x, y, z, a, b, c, { tint: jit(t, 0.05), layer: L.cloth, ...o });
    const body = new Geo(); G(body, 0, 0.2, 0, 0.33, 0.14, 0.27, deep); G(body, 0, 0.45, 0, 0.29, 0.14, 0.23, robe); G(body, 0, 0.78, 0, 0.25, 0.21, 0.19, robe); G(body, 0, 1.08, 0, 0.29, 0.13, 0.19, robe); G(body, 0, 0.62, 0, 0.27, 0.045, 0.21, C.wood, { layer: L.wood }); G(body, 0, 0.62, 0.21, 0.06, 0.06, 0.02, C.gold, { layer: L.metal }); G(body, 0, 0.075, 0, 0.345, 0.03, 0.285, C.gold, { layer: L.metal });
    G(body, 0, 0.78, -0.23, 0.2, 0.46, 0.035, [0.42, 0.07, 0.06], { rx: 0.1 }); G(body, 0, 0.36, -0.285, 0.21, 0.03, 0.04, C.gold, { layer: L.metal, rx: 0.1 }); // 등에 붉은 망토
    const head = new Geo(); G(head, 0, 0.14, 0, 0.16, 0.15, 0.15, skin, { layer: L.slab }); G(head, 0, 0.05, 0.13, 0.13, 0.13, 0.05, [0.78, 0.76, 0.72]); for (const s of [-1, 1]) head.box(s * 0.065, 0.17, 0.152, 0.022, 0.03, 0.006, { tint: [0.02, 0.02, 0.04] });
    G(head, 0, 0.285, 0, 0.37, 0.028, 0.35, deep); G(head, 0, 0.325, 0, 0.2, 0.035, 0.19, C.gold, { layer: L.metal }); G(head, 0, 0.42, -0.01, 0.18, 0.1, 0.17, robe); G(head, 0, 0.58, -0.05, 0.125, 0.09, 0.115, robe, { rx: -0.2 }); G(head, 0.01, 0.72, -0.12, 0.075, 0.075, 0.07, robe, { rx: -0.5 }); G(head, 0.03, 0.8, -0.2, 0.045, 0.045, 0.045, C.gold, { layer: L.metal });
    const arm = new Geo(); G(arm, 0, -0.17, 0, 0.085, 0.2, 0.09, robe); G(arm, 0, -0.35, 0.01, 0.11, 0.06, 0.115, deep); G(arm, 0, -0.44, 0.02, 0.055, 0.05, 0.06, skin, { layer: L.slab });
    const leg = new Geo(); G(leg, 0, -0.1, 0.02, 0.085, 0.1, 0.12, C.wood, { layer: L.wood });
    const staff = new Geo(); for (let k = 0; k < 7; k++) G(staff, Math.sin(k * 1.7) * 0.012, -0.75 + k * 0.23, 0, 0.032, 0.12, 0.032, C.wood, { layer: L.wood, ry: k * 0.5 }); for (const s of [-1, 1]) G(staff, s * 0.1, 0.86, 0, 0.03, 0.12, 0.03, C.gold, { layer: L.metal, rz: s * 0.35 }); staff.box(0, 0.93, 0, 0.075, 0.095, 0.075, { tint: [0.35, 0.8, 1], layer: L.glow, ry: 0.78 });
    return { body, head, arm, leg, staff };
  }
  root.Shapes = { L, C, U, WET, Geo, textures, solid, ground, foeParts, heroParts, PARTS, rnd, rr, jit, clamp };
})(globalThis);
