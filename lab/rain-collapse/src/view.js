'use strict';
/* 시험장의 화면. 규칙(rules.js)의 값을 읽어 그리기만 하고 고치지 않는다.
   바닥의 넘어갈 쪽 표시는 규칙의 pre를 그대로 그린다: 화면이 따로 어림하면 보인 쪽과 넘어간 쪽이 어긋날 수 있다. */
(function (root) {
  const THREE = root.THREE, R = root.RainRules, S = root.Shapes, { L, C, U, Geo } = S, { clamp, smooth, DEG, DRUMS, PIECES, MAXP, WALL0, BRICK, FIELD } = R;
  const RND = Math.random, fr = (a, b) => a + (b - a) * RND(), mix = (a, b, k) => a + (b - a) * k; // 보기에만 쓰는 난수. 규칙의 난수와 섞이지 않는다
  const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const DUST = [rgb('#a08c74'), rgb('#8a7762'), rgb('#6f6052')], MUD = [rgb('#7a5a40'), rgb('#5c412c'), rgb('#93765a')], ROCK = [rgb('#8d8880'), rgb('#6d6a66'), rgb('#a5a097')], FUR = [rgb('#7a4a34'), rgb('#4a342e'), rgb('#a87850')], EMBER = [rgb('#ffd36a'), rgb('#ff7a20')], WIND = [rgb('#e9f6ff'), rgb('#bfe3f7')], DROP = [rgb('#9cc4de'), rgb('#cfe6f4')], SMOKE = [rgb('#8b857f'), rgb('#a59e96')];
  const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _r = new THREE.Matrix4(), _e = new THREE.Euler(), _c = new THREE.Color();
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

  class View {
    constructor(canvas, opt = {}) {
      this.phone = !!opt.phone; this.t = 0; this.blind = false; this.gloom = 0; this.trauma = 0; this.dip = 0; this.scale = 1; this.cam = { yaw: 0, pitch: 0.27, x: 0, z: 0, set: false };
      const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: !this.phone, powerPreference: 'high-performance' });
      gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.info.autoReset = false;
      const sc = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 260);
      U.uTex.value = S.textures(); this.wetData = new Uint8Array(FIELD.n * FIELD.n * 4); U.uWet.value = this.wetTex = new THREE.DataTexture(this.wetData, FIELD.n, FIELD.n); this.wetTex.magFilter = this.wetTex.minFilter = THREE.LinearFilter; this.wetTex.needsUpdate = true;
      this.sky(); this.land(); this.stones(); this.beasts(); this.wizard(); this.marks(); this.storm(); this.bits(); this.glow(); this.prev = new Float64Array(PIECES * 7); this.foeView = new Map(); this.look = { run: 0, face: Math.PI, tilt: 0, cast: 0, kick: 0 };
    }
    /* 불길과 번개. 둘 다 스스로 빛나는 상자이고, 개수에 상한이 있다 */
    glow() {
      const g = new Geo(); for (const [x, y, z, a, h, t] of [[0, 0.18, 0, 0.21, 0.2, [0.62, 0.05, 0.004]], [0.06, 0.46, 0.04, 0.15, 0.2, [0.85, 0.13, 0.008]], [-0.03, 0.76, -0.02, 0.08, 0.17, [0.95, 0.3, 0.02]], [-0.22, 0.2, 0.1, 0.1, 0.22, [0.75, 0.08, 0.006]], [0.23, 0.16, -0.12, 0.09, 0.18, [0.9, 0.2, 0.012]], [0.02, 0.2, 0.2, 0.08, 0.16, [1, 0.5, 0.05]]]) g.box(x, y, z, a, h, a, { tint: t, layer: L.glow, ry: x * 5, faces: 'xXYzZ' });
      this.flame = this.inst(g.build(), R.FIRE.max * 3, false); this.flame.receiveShadow = false;
      const b = new THREE.BoxGeometry(1, 1, 1); this.zap = new THREE.InstancedMesh(b, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, fog: false }), 90); this.zap.frustumCulled = false; this.zap.renderOrder = 7; this.zap.visible = false; for (let i = 0; i < 90; i++) this.zap.setColorAt(i, _c.setRGB(1, 1, 1)); this.scene.add(this.zap); this.arcs = []; this.charge = new Float32Array(FIELD.n * FIELD.n); this.flash = 0;
    }
    /** 꺾인 번개 한 줄기 */
    arc(a, b, n, wild, w, life) { const p = [a]; for (let i = 1; i < n; i++) { const k = i / n, q = wild * Math.sin(k * Math.PI) ** 0.5; p.push([mix(a[0], b[0], k) + fr(-q, q), mix(a[1], b[1], k) + fr(-q, q) * 0.4, mix(a[2], b[2], k) + fr(-q, q)]); } p.push(b); this.arcs.push({ p, w, t: 0, life }); }
    drawGlow(sim, T, dt, ui) {
      let n = 0; for (const a of this.arcs) { a.t += dt; const k = 1 - a.t / a.life; if (k <= 0) continue; const w = a.w * (0.45 + 0.55 * k) * (Math.sin(a.t * 90) > -0.4 ? 1 : 0.35); for (let i = 1; i < a.p.length && n < 90; i++) { const [p, q] = [a.p[i - 1], a.p[i]]; _v.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const l = _v.length() || 0.01; _q.setFromUnitVectors(_v2.set(0, 0, 1), _v.divideScalar(l)); this.zap.setMatrixAt(n, _m.compose(_v.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), _q, _s.set(w, w, l + w))); this.zap.setColorAt(n++, _c.setRGB(0.12 + 0.75 * k * k, 0.62 + 0.35 * k, 1)); } }
      this.arcs = this.arcs.filter(a => a.t < a.life); this.zap.count = n; this.zap.visible = n > 0; if (n) { this.zap.instanceMatrix.needsUpdate = true; this.zap.instanceColor.needsUpdate = true; } this.flash = Math.max(0, this.flash - dt * 5);
      // 번개를 고르면 전기가 통할 웅덩이가 은은하게 빛나고, 함께 감전될 적마다 고리가 뜬다
      const show = sim.phase === 'play' && ui && (sim.hero.cast ? sim.hero.cast.spell === 'bolt' : ui.spell === 'bolt'), plan = this.plan = show ? sim.boltPlan(sim.hero.cast ? sim.hero.cast.aim : sim.reach('bolt', sim.aim)) : null, lit = plan ? new Set(plan.cells) : null;
      const D = this.wetData, W = sim.wind(); for (let k = 0; k < this.charge.length; k++) { const c = this.charge[k] = Math.max(0, this.charge[k] - dt * 1.7); D[k * 4 + 1] = 255 - sim.fuel[k] * 0.255; D[k * 4 + 2] = sim.fire[k] ? 255 : 0; D[k * 4 + 3] = 255 * Math.min(1, Math.max(c, lit && lit.has(k) ? 0.3 : 0)); }
      let f = 0; if (sim.burning) for (let k = 0; k < sim.fire.length; k++) { if (!sim.fire[k]) continue; const x = (k % FIELD.n + 0.5) * FIELD.cell - FIELD.half, z = ((k / FIELD.n | 0) + 0.5) * FIELD.cell - FIELD.half, big = Math.min(1, (1000 - sim.fuel[k]) / 150 + 0.35) * Math.min(1, sim.fuel[k] / 260 + 0.25);
        for (let j = 0; j < 3; j++) { const h = Math.sin(k * 12.9 + j * 4.1) * 0.5, g = Math.sin(k * 7.3 + j * 2.7) * 0.5, y = big * (0.95 + 0.35 * Math.sin(T * (9 + j) + k * 1.7 + j)); _e.set(W.z * 0.34 * W.k, k + j * 2 + Math.floor(T * 7 + j) * 0.8, -W.x * 0.34 * W.k, 'XZY'); this.flame.setMatrixAt(f, _m.compose(_v.set(x + h * 1.7, 0, z + g * 1.7), _q.setFromEuler(_e), _s.set(0.9 * big + 0.3, y + 0.15, 0.9 * big + 0.3))); this.flame.fx.setXYZW(f++, 0, 0, 0, 0.75 + 0.25 * Math.sin(T * 13 + k)); }
        if (RND() < dt * 1.1) this.spit(x + fr(-0.9, 0.9), fr(0.8, 1.5), z + fr(-0.9, 0.9), W.x * 3 * W.k, fr(1.2, 2.4), W.z * 3 * W.k, fr(1.2, 2.2), fr(0.14, 0.3), SMOKE[RND() * 2 | 0], { g: 0.6, d: 0.5, grow: 0.8, spin: fr(-1, 1) }); if (RND() < dt * 1.3) this.spit(x + fr(-0.9, 0.9), fr(0.4, 1.2), z + fr(-0.9, 0.9), W.x * 4 * W.k + fr(-0.6, 0.6), fr(1.5, 3.5), W.z * 4 * W.k + fr(-0.6, 0.6), fr(0.6, 1.3), fr(0.03, 0.07), EMBER[RND() * 2 | 0], { g: -0.6, d: 0.4 }); }
      this.flame.visible = f > 0; this.flame.count = f; if (f) { this.flame.instanceMatrix.needsUpdate = true; this.flame.fx.needsUpdate = true; }
      if (RND() < dt * (sim.gust ? 26 : 5)) { const h = sim.hero, a = fr(-9, 9), b = fr(-14, 2); this.spit(h.x + a, fr(0.3, 3), h.z + b, W.x * 9 * W.k + 0.01, fr(-0.2, 0.2), W.z * 9 * W.k, fr(0.5, 0.9), 0.035, WIND[0], { g: 0, d: 0.3, long: [W.x, W.z], spin: 0 }); } // 바람이 부는 쪽으로 흐르는 가는 줄
    }
    sky() {
      const sc = this.scene; sc.fog = new THREE.Fog(0xb9cfd8, 34, 120);
      this.hemi = new THREE.HemisphereLight(0xcfe6ff, 0x5d5a3c, 1.5); this.sun = new THREE.DirectionalLight(0xffe2b0, 3.1); this.sun.position.set(-17, 26, 13); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -25; c.right = c.top = 25; c.near = 4; c.far = 70; this.sun.shadow.mapSize.setScalar(this.phone ? 1024 : 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; sc.add(this.hemi, this.sun);
      const m = this.dome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uG: { value: 0 }, uTime: U.uTime },
        vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 vP; uniform float uG, uTime; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
          float cl(vec2 p) { vec2 i = floor(p); return h(floor(i / 5.0)) * 0.5 + h(floor(i / 2.0) + 9.0) * 0.3 + h(i + 3.0) * 0.2; }
          void main() { vec3 d = normalize(vP); float y = max(0.0, d.y); vec3 day = mix(vec3(0.70, 0.80, 0.80), vec3(0.20, 0.42, 0.68), pow(y, 0.55)), wet = mix(vec3(0.34, 0.39, 0.42), vec3(0.13, 0.16, 0.20), pow(y, 0.5)); vec3 c = mix(day, wet, uG);
          if (d.y > 0.03) { float k = cl(d.xz / (d.y + 0.12) * 7.0 + uTime * 0.03); c = mix(c, mix(vec3(0.95, 0.95, 0.90), vec3(0.24, 0.27, 0.30), uG), step(0.63 - uG * 0.2, k) * smoothstep(0.03, 0.2, d.y) * 0.75); }
          gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n} ` })); m.renderOrder = -10; sc.add(m);
    }
    inst(geo, n, shadow = true) { // 같은 모양 여러 개를 한 번에 그린다
      const m = new THREE.InstancedMesh(geo, this.mat || (this.mat = S.solid(true)), n); m.fx = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); geo.setAttribute('aFx', m.fx); m.fx.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, _c.setRGB(1, 1, 1)); } this.scene.add(m); return m;
    }
    land() {
      const g = new THREE.PlaneGeometry(240, 240); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, S.ground()); m.receiveShadow = true; this.scene.add(m);
      // 둘레: 소나무·바위·언덕. 들판의 끝(18.6 m) 밖에만 놓는다
      const w = new Geo(), B = (x, y, z, a, b, c, t, o) => w.box(x, y, z, a, b, c, { tint: S.jit(t, 0.1), ...o }), rr = S.rr, rnd = S.rnd;
      for (let i = 0; i < 74; i++) {
        const a = i / 74 * 6.283 + rr(-0.04, 0.04), d = rr(24, 44), x = Math.sin(a) * d * 1.08, z = Math.cos(a) * d, k = rr(0.8, 1.5); if (z > 18 && Math.abs(x) < 9) continue;
        B(x, 0.9 * k, z, 0.22 * k, 0.9 * k, 0.22 * k, C.wood, { layer: L.wood, ry: a }); let y = 1.5 * k, s = 1.75 * k; const t = rnd() < 0.5 ? C.leaf : C.leaf2; for (let j = 0; j < 4; j++) { B(x, y + 0.45 * k, z, s, 0.5 * k, s, t, { layer: L.fur, ry: a + j * 0.5, faces: 'xXYzZy' }); y += 0.95 * k; s *= 0.7; }
      }
      for (let i = 0; i < 30; i++) { const a = rr(0, 6.283), d = rr(20.5, 25), s = rr(0.3, 1.1); B(Math.sin(a) * d, s * 0.35, Math.cos(a) * d, s, s * 0.6, s * 0.8, rnd() < 0.3 ? C.moss : C.cool, { ry: rr(0, 3), rx: rr(-0.2, 0.2) }); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, d = rr(66, 96), s = rr(9, 17); for (let j = 0; j < 4; j++) B(Math.sin(a) * d + rr(-4, 4), s * (0.12 + j * 0.2), Math.cos(a) * d + rr(-4, 4), s * (1.3 - j * 0.3), s * 0.13, s * (1.2 - j * 0.28), j === 3 ? C.cool : [0.15, 0.26, 0.11], { layer: j === 3 ? 0 : L.fur, ry: a, faces: 'xXYzZ' }); }
      for (const [x, z] of [[-19.4, -19.4], [19.4, -19.4], [-19.4, 19.4], [19.4, 19.4]]) { B(x, 0.7, z, 0.35, 0.7, 0.35, C.stone); B(x, 1.45, z, 0.45, 0.1, 0.45, C.cool); }
      const mesh = new THREE.Mesh(w.build(), S.solid(false)); mesh.castShadow = false; mesh.receiveShadow = true; this.scene.add(mesh);
      // 풀포기. 젖으면 눕는 대신 진흙에 잠긴 것처럼 작아진다
      const n = this.phone ? 420 : 760, t = new Geo(); for (const [x, z, h, r] of [[0, 0, 0.16, 0.2], [0.09, 0.03, 0.11, -0.3], [-0.08, 0.05, 0.13, 0.4], [0.02, -0.08, 0.1, 0.1]]) t.box(x, h, z, 0.018, h, 0.018, { tint: S.jit([0.27, 0.44, 0.09], 0.14), layer: L.grass, rz: r * 0.7, ry: r * 4, faces: 'xXYzZ' });
      this.tuft = this.inst(t.build(), n, false); this.tuft.receiveShadow = false; this.tufts = Array.from({ length: n }, (_, i) => { const x = rr(-21, 21), z = rr(-21, 21), s = rr(0.5, 1.05); this.tuft.setColorAt(i, _c.setRGB(rr(0.8, 1.25), rr(0.85, 1.15), 0.9)); return { x, z, s, r: rr(0, 6.28), k: -1 }; });
    }
    stones() {
      const W = 0.7, H = 0.48, mk = (f) => { const g = new Geo(); f(g); return g.build(); }, st = { tint: C.stone }, N = MAXP;
      this.drums = [ // 밑동, 몸통 셋, 머리
        [this.inst(mk(g => { g.drum(W * 1.06, H, 0.17, { tint: [0.33, 0.31, 0.28] }); for (const [x, z] of [[-0.5, 0.745], [0.3, 0.76], [0.745, -0.2], [-0.75, 0.1]]) g.box(x, -0.2, z, 0.16, 0.13, 0.05, { tint: C.moss, layer: L.fur, ry: Math.abs(x) > 0.6 ? 1.57 : 0 }); }), N), 0],
        [this.inst(mk(g => { g.drum(W, H - 0.012, 0.19, st); for (let k = 0; k < 4; k++) g.box(Math.sin(k * 1.5708) * 0.705, 0.02, Math.cos(k * 1.5708) * 0.705, 0.17, 0.2, 0.012, { tint: [0.2, 0.19, 0.18], ry: k * 1.5708 }); }), N), 1],
        [this.inst(mk(g => { g.drum(W * 0.97, H - 0.012, 0.2, { tint: [0.43, 0.41, 0.375] }); g.box(0.4, 0.1, 0.62, 0.2, 0.2, 0.08, { tint: C.moss, layer: L.fur }); }), N * 2), 2],
        [this.inst(mk(g => { g.drum(W * 0.95, H, 0.2, st); g.box(0, H * 0.8, 0, W * 1.03, H * 0.19, W * 1.03, { tint: C.cool }); }), N), 4],
        [this.inst(mk(g => { g.drum(W * 1.1, H * 0.72, 0.16, { tint: [0.45, 0.43, 0.39] }); g.drum(W * 0.94, H * 0.99, 0.2, st); g.box(-0.16, H, 0.1, W * 0.5, 0.05, W * 0.5, { tint: C.moss, layer: L.fur, ry: 0.3 }); }), N), 5]];
      this.skirt = this.inst(mk(g => { for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, s = 0.2 + (k * 7 % 5) * 0.035; g.box(Math.sin(a) * 0.86, 0.05, Math.cos(a) * 0.86, s, 0.075 + (k % 3) * 0.03, 0.17, { tint: S.jit([0.25, 0.17, 0.1], 0.2), ry: a + 0.3 }); } g.box(0, 0.012, 0, 0.72, 0.012, 0.72, { tint: [0.05, 0.034, 0.022], ry: 0.4 }); }), N, false);
      this.brick = this.inst(mk(g => { g.box(0, 0, 0, BRICK[0], BRICK[1] - 0.01, BRICK[2], { tint: [0.36, 0.33, 0.29] }); g.box(0.1, BRICK[1], 0.02, 0.26, 0.02, 0.2, { tint: C.moss, layer: L.fur }); }), PIECES - WALL0);
      for (const [m, k0] of this.drums) for (let i = 0; i < m.count; i++) { const id = i % N; m.setColorAt(i, id < R.STONES.length ? _c.setRGB(...S.jit(R.STONES[id][6] ? [1.3, 1.22, 1.02] : [1, 1, 1], 0.07)) : _c.setRGB(1.05, 0.74, 0.52)); }
      this.shot = this.inst(mk(g => { g.box(0, 0, 0, 0.3, 0.26, 0.28, { tint: C.cool, ry: 0.4 }); g.box(0.05, 0.02, 0, 0.24, 0.31, 0.24, { tint: C.stone, rz: 0.5 }); }), 8);
    }
    beasts() {
      const p = S.foeParts(), n = 26; this.foeMax = n; this.parts = { torso: this.inst(p.torso.build(), n), head: this.inst(p.head.build(), n), arm: this.inst(p.arm.build(), n * 2), leg: this.inst(p.leg.build(), n * 2), tail: this.inst(p.tail.build(), n) };
      const hg = new Geo(); for (const s of [-1, 1]) for (const [x, y, z, a, b, c] of [[0.24, 0.2, 0.12, 0.11, 0.09, 0.1], [0.38, 0.17, 0.22, 0.09, 0.08, 0.13], [0.4, 0.1, 0.42, 0.07, 0.07, 0.14], [0.35, 0.12, 0.62, 0.045, 0.045, 0.1]]) hg.box(s * x, y, z, a, b, c, { tint: S.jit(C.bone, 0.08), layer: L.slab }); hg.box(0, 0.16, 0.26, 0.2, 0.11, 0.1, { tint: C.bone, layer: L.slab }); this.horn = this.inst(hg.build(), 6);
      for (const k in this.parts) for (let i = 0; i < this.parts[k].count; i++) this.parts[k].setColorAt(i, _c.setRGB(1.25, 1.2, 1.2));
    }
    wizard() {
      const p = S.heroParts(), g = this.hero = new THREE.Group(), mk = (k) => { const m = this.inst(p[k].build(), 1); this.scene.remove(m); m.setMatrixAt(0, _m.identity()); m.instanceMatrix.needsUpdate = true; return m; };
      g.body = mk('body'); g.head = mk('head'); g.armL = mk('arm'); g.armR = mk('arm'); g.legL = mk('leg'); g.legR = mk('leg'); g.staff = mk('staff');
      g.head.position.set(0, 1.2, 0); g.armL.position.set(0.33, 1.13, 0); g.armR.position.set(-0.33, 1.13, 0); // 지팡이는 화면 오른쪽 손에
      g.legL.position.set(-0.13, 0.2, 0); g.legR.position.set(0.13, 0.2, 0); g.staff.position.set(0, -0.45, 0.06); g.armR.add(g.staff); g.add(g.body, g.head, g.armL, g.armR, g.legL, g.legR); this.scene.add(g);
    }
    /* 바닥 표시: 0 띠(기둥이 넘어갈 자리), 1 고리(마법이 떨어질 자리), 2 적의 체력 막대 */
    marks() {
      const flat = (n, vs, fs, up) => {
        const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
        const a = {}; for (const k of ['iA', 'iB', 'iC']) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); }
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime }, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = up; this.scene.add(m);
        const k = { m, n: 0, put(A, B, D) { if (this.n >= n) return; a.iA.set(A, this.n * 4); a.iB.set(B, this.n * 4); a.iC.set(D, this.n * 4); this.n++; }, flush() { g.instanceCount = this.n; m.visible = this.n > 0; for (const q in a) a[q].needsUpdate = true; this.n = 0; } }; return k;
      };
      const OUT = '\n#include <colorspace_fragment>\n';
      // iA: x, z, 방향 x, 방향 z · iB: 길이, 폭, 진하기, 확실함(0~1, 2=유령) · iC: 차오름, 연쇄, y, 번호
      this.lane = flat(40, `attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vB, vC; void main() { vB = iB; vC = iC; vP = vec2(position.x * iB.y, position.y * iB.x); vec2 d = iA.zw, s = vec2(-d.y, d.x), p = iA.xy + d * vP.y + s * vP.x; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, iC.z, p.y, 1.0); }`,
        `uniform float uTime; varying vec2 vP; varying vec4 vB, vC; void main() {
          vec2 p = (floor(vP * 12.0) + 0.5) / 12.0; float w = vB.y * 0.5, l = vB.x, ghost = step(1.5, vB.w), sure = min(1.0, vB.w), x = abs(p.x);
          float edge = max(step(w - 0.13, x), step(l - 0.16, p.y)), sp = 1.0 + 2.6 * sure, chev = step(fract((p.y + x * 0.75) * 0.62 - uTime * sp * 0.62), 0.36) * step(x, w - 0.24);
          vec3 c = mix(vec3(1.0, 0.66, 0.12), vec3(1.0, 0.13, 0.05), smoothstep(0.45, 0.95, sure)); c = mix(c, vec3(0.35, 0.85, 1.0), ghost);
          float blink = 0.8 + 0.2 * step(0.5, fract(uTime * (2.0 + 6.0 * sure))); float dash = mix(1.0, step(0.4, fract(p.y * 1.1)), vC.y);
          float a = 0.17 + 0.25 * sure * (1.0 - ghost) + edge * 0.62 * dash * blink + chev * mix(0.42, 0.3, ghost) + step(p.y, l * vC.x) * 0.3; a *= smoothstep(0.55, 1.1, p.y) * vB.z * mix(1.0, 0.62, vC.y);
          if (a < 0.02) discard; gl_FragColor = vec4(c, min(0.92, a)); ${OUT} }`, 3);
      // iA: x, z, 반지름, 두께 · iB: rgb, 진하기 · iC: 차오름, 돎, y, 점선
      this.ring = flat(34, `attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vA, vB, vC; void main() { vA = iA; vB = iB; vC = iC; vP = vec2(position.x, position.y - 0.5) * 2.0 * (iA.z + 0.1); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + vP.x, iC.z, iA.y + vP.y, 1.0); }`,
        `uniform float uTime; varying vec2 vP; varying vec4 vA, vB, vC; void main() { vec2 p = (floor(vP * 12.0) + 0.5) / 12.0; float d = length(p), a = atan(p.y, p.x) / 6.2832 + 0.5, e = step(vA.z - vA.w, d) * step(d, vA.z), dash = mix(1.0, step(0.42, fract(a * 24.0 + uTime * vC.y)), vC.w);
          float k = e * dash * 0.85 + step(d, vA.z) * 0.07 + step(d, vA.z * vC.x) * 0.2; if (k < 0.02) discard; gl_FragColor = vec4(vB.rgb, k * vB.a); ${OUT} }`, 3);
      // iA: x, y, z, 폭 · iB: 남은 비율, 방금 깎인 비율, 진하기
      this.bar = flat(30, `attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vB; void main() { vB = iB; vP = vec2(position.x + 0.5, position.y); vec4 c = viewMatrix * vec4(iA.xyz, 1.0); c.xy += vec2(position.x * iA.w, (position.y - 0.5) * 0.16); gl_Position = projectionMatrix * c; }`,
        `varying vec2 vP; varying vec4 vB; void main() { float b = step(0.2, vP.y) * step(vP.y, 0.8) * step(0.03, vP.x) * step(vP.x, 0.97), x = (vP.x - 0.03) / 0.94; vec3 c = vec3(0.03); if (b > 0.5) c = x < vB.x ? vec3(0.9, 0.2, 0.1) : x < vB.y ? vec3(1.0, 0.9, 0.7) : vec3(0.1, 0.07, 0.06); gl_FragColor = vec4(c, vB.z); ${OUT} }`, 5);
    }
    storm() {
      const n = this.phone ? 900 : 1500, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
      const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const t = S.rnd() * 6.283, r = Math.sqrt(S.rnd()); a.set([Math.sin(t) * r, Math.cos(t) * r, S.rnd(), S.rnd()], i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      this.drops = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uRain: U.uRain },
        vertexShader: `attribute vec4 iA; uniform float uTime; uniform vec4 uRain; varying float vA; void main() { float top = 12.5, len = 0.55 + iA.w * 0.6, y = top - mod(uTime * (19.0 + iA.w * 7.0) + iA.z * 60.0, top + 1.0); vec3 p = vec3(uRain.x + iA.x * uRain.z, y, uRain.y + iA.y * uRain.z);
          vec2 d = normalize(cameraPosition.xz - p.xz); p.xz += vec2(-d.y, d.x) * position.x * 0.035; p.y = max(0.0, p.y + position.y * len); p.x += p.y * 0.06; vA = step(iA.z, uRain.w) * (0.35 + 0.4 * iA.w) * smoothstep(1.5, 4.0, distance(cameraPosition, p)); gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.72, 0.85, 0.95, vA);\n#include <colorspace_fragment>\n}' })); this.drops.frustumCulled = false; this.drops.renderOrder = 6; this.drops.visible = false; this.scene.add(this.drops);
      const q = new Geo(); q.box(0, 0, 0, 1, 1, 1, { tint: [0.62, 0.62, 0.62], layer: L.slab }); this.cloud = this.inst(q.build(), 54, false); this.cloud.receiveShadow = false; this.cloud.material = new THREE.MeshLambertMaterial({ color: 0x8e99a4, emissive: 0x39424b, fog: false });
      this.puffs = Array.from({ length: 54 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 54); const k = S.rr(0.75, 1.1); this.cloud.setColorAt(i, _c.setRGB(0.62 * k, 0.66 * k, 0.72 * k)); return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: S.rr(-0.7, 0.9) * (1.2 - r), s: S.rr(1.3, 2.3) * (1.25 - r * 0.6), w: S.rr(0, 6) }; });
    }
    /* 파편·먼지·물방울: 모두 작은 상자 */
    bits() {
      const g = new THREE.BoxGeometry(1, 1, 1), n = this.bitMax = this.phone ? 520 : 900; const m = this.bit = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, _c.setRGB(1, 1, 1)); } m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); this.P = Array.from({ length: n }, () => ({ on: false })); this.at = 0;
    }
    /** g 중력, d 공기 저항, w 기다림, up 커지는 정도 */
    spit(x, y, z, vx, vy, vz, life, size, c, o) { const i = this.at = (this.at + 1) % this.bitMax, p = this.P[i]; Object.assign(p, { on: true, x, y, z, vx, vy, vz, t: 0, life, size, g: -14, d: 0, w: 0, grow: 0, long: null, spin: fr(-9, 9), rx: fr(0, 6), ry: fr(0, 6), b: 0.3 }, o); this.bit.setColorAt(i, _c.setRGB(...c)); this.bit.instanceColor.needsUpdate = true; }
    dust(x, y, z, n, r, sp, pal = DUST, size = 1) { for (; n > 0; n--) { const a = fr(0, 6.283), k = Math.sqrt(RND()) * r; this.spit(x + Math.sin(a) * k, y + fr(0, 0.25), z + Math.cos(a) * k, Math.sin(a) * sp * fr(0.3, 1), fr(0.4, 1.9), Math.cos(a) * sp * fr(0.3, 1), fr(0.5, 1.3), fr(0.12, 0.34) * size, pal[n % pal.length], { g: 0.3, d: 2.6, grow: 0.7, spin: fr(-1.5, 1.5) }); } }
    chips(x, y, z, n, sp, pal = ROCK, size = 1) { for (; n > 0; n--) { const a = fr(0, 6.283), v = sp * fr(0.3, 1); this.spit(x + Math.sin(a) * 0.35, y + fr(-0.2, 0.3), z + Math.cos(a) * 0.35, Math.sin(a) * v, fr(1.5, 6.5), Math.cos(a) * v, fr(0.7, 1.5), fr(0.05, 0.19) * size, pal[n % pal.length]); } }
    shake(k) { this.trauma = Math.min(1, this.trauma + k); }

    /** 규칙의 사건을 눈에 보이는 것으로 */
    event(e, sim) {
      const wet = e.x === undefined ? 0 : sim.softAt(e.x, e.z), near = e.x === undefined ? 1 : clamp(1.25 - Math.hypot(e.x - sim.hero.x, e.z - sim.hero.z) / 30, 0.25, 1), pal = wet > 0.4 ? MUD : DUST;
      if (e.type === 'cast') this.look.cast = 1;
      else if (e.type === 'rise') { this.chips(e.x, 0.1, e.z, 22, 3.4, wet > 0.4 ? MUD : ROCK); this.dust(e.x, 0.05, e.z, 18, 0.8, 3, pal, 1.3); this.shake(0.25 * near); }
      else if (e.type === 'risen') { this.dust(e.x, 0.05, e.z, 8, 0.9, 2, pal); this.shake(0.12 * near); }
      else if (e.type === 'push') { const n = 34; for (let i = 0; i < n; i++) { const b = fr(-3.4, -0.6), s = fr(-1, 1), v = fr(11, 19); this.spit(e.x + e.dx * b - e.dz * s, fr(0.6, 5.2), e.z + e.dz * b + e.dx * s, e.dx * v, fr(-0.5, 0.5), e.dz * v, fr(0.22, 0.5), fr(0.05, 0.1), WIND[i % 2], { g: 0, d: 2.2, w: fr(0, 0.12), long: [e.dx, e.dz], spin: 0 }); } if (e.id >= 0) this.dust(e.x - e.dx * 0.6, 0.1, e.z - e.dz * 0.6, 10, 0.5, 2, pal); this.look.kick = 1; }
      else if (e.type === 'bolt') {
        const y = 0.3; this.arc([e.x + fr(-3, 3), 24, e.z + fr(-3, 3)], [e.x, y, e.z], 13, 1.1, 0.26, 0.36); this.arc([e.x + fr(-3, 3), 24, e.z + fr(-3, 3)], [e.x + fr(-0.5, 0.5), y, e.z + fr(-0.5, 0.5)], 9, 1.6, 0.07, 0.24); for (const [x, z, h] of e.hit.slice(0, 9)) this.arc([e.x, 0.35, e.z], [x, h * 0.6, z], 6, 0.5, 0.13, 0.5); for (const k of e.cells) this.charge[k] = 1; this.flash = 1;
        this.chips(e.x, 0.2, e.z, 14, 4.5, e.cells.length ? DROP : EMBER, 0.9); for (const k of e.cells) for (let i = 0; i < 2; i++) this.spit((k % FIELD.n + RND()) * 2 - 20, 0.05, ((k / FIELD.n | 0) + RND()) * 2 - 20, fr(-0.6, 0.6), fr(2, 5), fr(-0.6, 0.6), fr(0.3, 0.7), fr(0.04, 0.08), [0.6, 0.95, 1], { b: 0, w: fr(0, 0.18) }); this.shake(0.4 * near); this.look.kick = 1;
      }
      else if (e.type === 'fling') this.shake(0.12);
      else if (e.type === 'shatter') { this.chips(e.x, e.y, e.z, 14, 4.2, ROCK, 1.2); this.dust(e.x, e.y, e.z, 5, 0.3, 2); this.shake(0.08 * near); }
      else if (e.type === 'ram') { this.chips(e.x, e.y, e.z, 24, 5, ROCK, 1.2); this.dust(e.x, e.y * 0.5, e.z, 16, 0.6, 3.2, DUST, 1.3); this.shake(0.45 * near); }
      else if (e.type === 'snort') for (let i = 0; i < 8; i++) this.spit(e.x + fr(-0.3, 0.3), 1, e.z + fr(-0.3, 0.3), fr(-1.5, 1.5), fr(0.3, 1.2), fr(-1.5, 1.5), 0.6, 0.14, [0.85, 0.85, 0.82], { g: 0.4, d: 2.5, grow: 0.8 });
      else if (e.type === 'steam') for (let i = 0; i < Math.min(40, 10 * e.n); i++) this.spit(e.x + fr(-1, 1) * (1 + e.n * 0.4), 0.2, e.z + fr(-1, 1) * (1 + e.n * 0.4), fr(-0.4, 0.4), fr(1.2, 3), fr(-0.4, 0.4), fr(0.9, 1.8), fr(0.2, 0.42), [0.82, 0.86, 0.88], { g: 0.6, d: 0.9, grow: 0.9, spin: fr(-1, 1) });
      else if (e.type === 'throw') { this.look.kick = 1; this.shake(0.07); }
      else if (e.type === 'rock') { this.chips(e.x, e.y, e.z, 12, 4); this.dust(e.x, e.y, e.z, 6, 0.2, 2); this.shake(0.12 * near); }
      else if (e.type === 'fall') { this.dust(e.x - e.hx * 0.6, 0.05, e.z - e.hz * 0.6, 14, 0.6, 1.8, pal, 1.2); this.chips(e.x - e.hx * 0.7, 0.2, e.z - e.hz * 0.7, 10, 2.4, wet > 0.4 ? MUD : ROCK); this.shake(0.16 * near); }
      else if (e.type === 'clash') { this.chips(e.x, e.y, e.z, 22, 4.5); this.dust(e.x, e.y, e.z, 12, 0.5, 2.6, DUST, 1.2); this.shake(0.4 * near); }
      else if (e.type === 'land' || e.type === 'smash') { // 옆으로 밀려나는 먼지 벽. 끝(가장 빨랐던 곳)일수록 크다
        const n = this.phone ? 64 : 110, k0 = clamp(e.speed / 12, 0.35, 1.2); for (let i = 0; i < n; i++) { const l = Math.sqrt(RND()) * e.h, s = i & 1 ? 1 : -1, v = (1.5 + 5.5 * l / e.h) * k0 * fr(0.5, 1), x = e.x + e.hx * (l + e.w) - e.hz * s * e.w, z = e.z + e.hz * (l + e.w) + e.hx * s * e.w; this.spit(x, fr(0.05, 0.4), z, -e.hz * s * v + e.hx * fr(0, 1.5), fr(0.5, 2.6) * k0, e.hx * s * v + e.hz * fr(0, 1.5), fr(0.9, 2), fr(0.13, 0.34) * (0.7 + 0.6 * l / e.h), pal[i % 3], { g: 0.1, d: 2.9, grow: 0.8, spin: fr(-1.5, 1.5) }); }
        if (wet > 0.4) for (let i = 0; i < n * 0.6; i++) { const l = Math.sqrt(RND()) * e.h, s = i & 1 ? 1 : -1, v = fr(1, 4.5) * k0; this.spit(e.x + e.hx * (l + e.w) - e.hz * s * e.w, 0.1, e.z + e.hz * (l + e.w) + e.hx * s * e.w, -e.hz * s * v, fr(3, 8.5) * k0, e.hx * s * v, fr(0.7, 1.2), fr(0.06, 0.14), DROP[i % 2], { b: 0 }); }
        for (let l = 0.6; l < e.h; l += 0.8) this.chips(e.x + e.hx * (l + e.w), 0.3, e.z + e.hz * (l + e.w), this.phone ? 4 : 6, 3 + l * 0.5, l % 1.6 < 0.8 ? ROCK : wet > 0.4 ? MUD : ROCK, 1.25); this.shake((0.55 + 0.25 * Math.min(1, e.hits / 3)) * near); this.dip = Math.max(this.dip, near);
      }
      else if (e.type === 'crumble') { this.dust(e.x, 1.2, e.z, 24, 0.8, 1.6, DUST, 1.2); this.chips(e.x, 1.6, e.z, 16, 2); this.shake(0.15 * near); }
      else if (e.type === 'brick') this.dust(e.x, e.y, e.z, 4, 0.3, 1.6);
      else if (e.type === 'harm') this.shake(0.3);
      else if (e.type === 'hurt') {
        const big = e.kind === 'brute', b = big ? 2 : 1; this.chips(e.x, e.y * 0.5, e.z, e.dead ? 24 * b : 7, e.dead ? 4 : 2.4, FUR, 1.1 * b); if (!e.dead) return;
        for (let i = 0; i < 12 * b; i++) this.spit(e.x + fr(-0.4, 0.4) * b, fr(0.2, 0.9) * b, e.z + fr(-0.4, 0.4) * b, fr(-0.7, 0.7), fr(1, 3), fr(-0.7, 0.7), fr(0.8, 1.7), fr(0.03, 0.08), EMBER[i & 1], { g: 1.4, d: 1 });
      }
    }
    /** 걸음 전에 부른다: 두 걸음 사이를 잇기 위해 지난 자리를 적어 둔다 */
    before(sim) { this.prev.set(sim.pose); }

    /* ---------------- 매 장 ---------------- */
    draw(sim, dt, k, ui) {
      const T = this.t += dt; U.uTime.value = T; const h = sim.hero, rain = sim.rains[sim.rains.length - 1];
      const on = rain ? smooth(rain.lead * 0.45, rain.lead + 0.5, rain.t) * (1 - smooth(rain.lead + rain.last - 0.7, rain.lead + rain.last, rain.t)) : 0, gloom = rain ? smooth(0, rain.lead + 0.4, rain.t) * (1 - smooth(rain.lead + rain.last - 1.5, rain.lead + rain.last, rain.t)) : 0;
      this.gloom += (gloom - this.gloom) * Math.min(1, dt * 3); const g = this.gloom; if (rain) U.uRain.value.set(rain.x, rain.z, rain.r, on); else U.uRain.value.w = 0; this.drops.visible = on > 0.01;
      this.sun.intensity = mix(3.1, 1.0, g); this.sun.color.setRGB(mix(1, 0.72, g), mix(0.86, 0.82, g), mix(0.66, 0.95, g)); this.hemi.intensity = mix(1.5, 1.25, g); this.hemi.color.setRGB(mix(0.78, 0.55, g), mix(0.88, 0.66, g), mix(1, 0.78, g)); this.dome.material.uniforms.uG.value = g; this.scene.fog.color.setRGB(mix(0.56, 0.16, g), mix(0.68, 0.2, g), mix(0.70, 0.23, g)); this.scene.fog.near = mix(34, 16, g); this.scene.fog.far = mix(125, 80, g); U.uSky.value.setRGB(mix(0.45, 0.30, g), mix(0.62, 0.37, g), mix(0.78, 0.44, g));
      for (let i = 0; i < sim.wet.length; i++) this.wetData[i * 4] = sim.wet[i] * 0.255; this.drawGlow(sim, T, dt, ui); this.wetTex.needsUpdate = true; this.sun.intensity += 5 * this.flash; this.hemi.intensity += 2.4 * this.flash;
      this.drawCloud(rain, T); this.drawTufts(sim); this.drawPieces(sim, k, T, dt, ui); this.drawMarks(sim, k, T, ui); this.drawFoes(sim, k, T, dt); this.drawHero(sim, k, T, dt, ui); this.drawBits(dt); this.drawCamera(sim, k, T, dt, ui);
      this.dome.position.copy(this.camera.position); if (this.blind) return; this.gl.info.reset(); this.gl.render(this.scene, this.camera);
    }
    drawCloud(r, T) {
      this.cloud.visible = !!r; if (!r) return; const a = smooth(0, r.lead + 0.3, r.t) * (1 - smooth(r.lead + r.last - 0.6, r.lead + r.last, r.t));
      this.puffs.forEach((p, i) => { const s = p.s * a * (1 + 0.05 * Math.sin(T * 1.3 + p.w)); _m.compose(_v.set(r.x + p.x * r.r * (0.4 + 0.6 * a), 14.5 + p.y + (1 - a) * 3, r.z + p.z * r.r * (0.4 + 0.6 * a)), _q.identity(), _s.set(s, s * 0.55, s)); this.cloud.setMatrixAt(i, _m); }); this.cloud.instanceMatrix.needsUpdate = true;
    }
    drawTufts(sim) { let any = false; this.tufts.forEach((t, i) => { const w = sim.softAt(t.x, t.z), k = Math.max(0.05, Math.round((1 - w * 0.75) * Math.min(1, sim.fuel[sim.cell(t.x, t.z)] / 1000 + 0.02) * 24) / 24); if (k === t.k) return; t.k = k; any = true; _m.compose(_v.set(t.x, 0, t.z), _q.setFromEuler(_e.set((1 - k) * 0.9, t.r, 0)), _s.set(t.s, t.s * k, t.s)); this.tuft.setMatrixAt(i, _m); }); if (any) this.tuft.instanceMatrix.needsUpdate = true; }
    drawPieces(sim, k, T, dt, ui) {
      const act = sim.hero.cast, aim = sim.phase !== 'play' || !ui ? null : act ? act.spell === 'push' && act.aim : ui.spell === 'push' && sim.hero.rest.push <= 0 && sim.reach('push', sim.aim); this.gusts = aim ? new Set(sim.gustStones(aim)) : null; // 바람을 고르면 날아갈 돌이 빛난다
      const P = sim.pose, Q = this.prev, read = (i) => { const o = i * 7; if ((P[o] - Q[o]) ** 2 + (P[o + 1] - Q[o + 1]) ** 2 + (P[o + 2] - Q[o + 2]) ** 2 > 4) { _v.set(P[o], P[o + 1], P[o + 2]); _q.set(P[o + 3], P[o + 4], P[o + 5], P[o + 6]); return; } _v.set(mix(Q[o], P[o], k), mix(Q[o + 1], P[o + 1], k), mix(Q[o + 2], P[o + 2], k)); _q.set(Q[o + 3], Q[o + 4], Q[o + 5], Q[o + 6]).slerp(_q2.set(P[o + 3], P[o + 4], P[o + 5], P[o + 6]), k); };
      const N = MAXP; for (const p of sim.pillars) {
        const id = p.id, sunk = p.state === 'rubble' ? smooth(R.TOPPLE.lie, R.TOPPLE.lie + R.TOPPLE.sink, p.t) * 1.5 : 0, wet = p.x === undefined ? 0 : sim.wetAt(p.x, p.z), lean = p.state === 'stand' ? Math.hypot(p.tx, p.tz) / p.limit : 0;
        // 끝에 가까울수록 떨고, 틈에서 돌가루가 떨어진다
        const edge = p.state === 'stand' && p.pre.on ? smooth(0.55, 1, Math.max(lean, p.pre.sure)) : 0, j = edge * 0.022;
        if (edge > 0.05 && RND() < dt * (3 + 26 * edge)) { const u = (1 + (RND() * 5 | 0)) / 6 * p.h, a = fr(0, 6.28); this.spit(p.x + p.tx * u + Math.sin(a) * p.w, u, p.z + p.tz * u + Math.cos(a) * p.w, Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5, fr(0.5, 1), fr(0.03, 0.09), (RND() < 0.5 ? DUST : ROCK)[RND() * 3 | 0]); if (RND() < edge * 0.6) this.dust(p.x + p.pre.x * p.w, 0.05, p.z + p.pre.z * p.w, 1, 0.4, 1, wet > 0.5 ? MUD : DUST, 0.7); }
        if (p.state === 'fall' && RND() < dt * 40) this.dust(p.x + p.hx * p.w, 0.05, p.z + p.hz * p.w, 1, 0.6, 1.4, wet > 0.5 ? MUD : DUST);
        const flash = p.up < 1 && p.kind === 'raised' ? 0.25 * (1 - p.up) : 0;
        for (let d = 0; d < DRUMS; d++) {
          const i = id * DRUMS + d, [m, slot] = d === 0 ? [this.drums[0][0], id] : d === 1 ? [this.drums[1][0], id] : d === 5 ? [this.drums[4][0], id] : d === 4 ? [this.drums[3][0], id] : [this.drums[2][0], id + (d - 2) * N];
          if (!sim.live[i]) { m.setMatrixAt(slot, HIDE); continue; } read(i); const fly = sim.live[i] === 4, ready = this.gusts && this.gusts.has(i); if (!fly) _v.y -= sunk; else if (RND() < dt * 40) this.spit(_v.x, _v.y, _v.z, 0, 0, 0, 0.3, 0.09, WIND[1], { g: 0 }); if (j) { const n = Math.sin(T * 71 + d * 1.7 + id) * j * d / 5; _v.x += n; _v.z += Math.cos(T * 63 + d * 2.1) * j * d / 5; }
          m.setMatrixAt(slot, _m.compose(_v, _q, _s.set(p.w / 0.7, p.h / DRUMS / 0.96, p.w / 0.7))); m.fx.setXYZW(slot, p.state === 'rubble' ? 0.8 : p.crack || 0, ready ? 0.1 + 0.1 * Math.sin(T * 9) : flash, wet * 0.5, 0);
        }
        // 밑동의 흙. 기둥이 사라진 자리에는 파인 자국이 남는다
        const s = p.x === undefined || p.state === 'none' ? 0 : p.kind === 'raised' && p.state !== 'stand' && p.state !== 'fall' ? 1 - smooth(R.TOPPLE.lie, R.TOPPLE.lie + 1, p.t) : 1; this.skirt.setMatrixAt(id, s ? _m.compose(_v.set(p.x, 0, p.z), _q.setFromEuler(_e.set(0, id * 1.3, 0)), _s.set(p.w / 0.7 * s, (1 + lean * 0.9) * s, p.w / 0.7 * s)) : HIDE); this.skirt.fx.setXYZW(id, 0, 0, wet * 0.8, 0);
      }
      for (const b of sim.walls) { const s = b.i - WALL0; if (!sim.live[b.i]) { this.brick.setMatrixAt(s, HIDE); continue; } read(b.i); if (!b.up && sim.live[b.i] !== 4) _v.y -= smooth(R.TOPPLE.lie, R.TOPPLE.lie + R.TOPPLE.sink, b.t) * 0.8; this.brick.setMatrixAt(s, _m.compose(_v, _q, _s.set(1, 1, 1))); this.brick.fx.setXYZW(s, 0, this.gusts && this.gusts.has(b.i) ? 0.12 : 0, sim.wetAt(b.x, b.z) * 0.7, 0); }
      for (const m of [...this.drums.map(d => d[0]), this.skirt, this.brick]) { m.instanceMatrix.needsUpdate = true; m.fx.needsUpdate = true; }
      for (let i = 0; i < 8; i++) { const o = sim.rocks[i]; this.shot.setMatrixAt(i, o ? _m.compose(_v.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(T * 9, T * 4, 0)), _s.set(1, 1, 1)) : HIDE); if (o && RND() < dt * 40) this.dust(o.x, o.y, o.z, 1, 0.1, 0.3, DUST, 0.5); } this.shot.instanceMatrix.needsUpdate = true;
    }
    drawMarks(sim, k, T, ui) {
      for (const p of sim.pillars) {
        if (p.state === 'stand' && p.pre.on) { const q = p.pre; if (q.from >= 0 || p.push || p.soft > 0.12 || q.sure > 0.6) this.lane.put([p.x, p.z, q.x, q.z], [p.h + p.w, p.w * 2.1, smooth(0, 0.35, q.age) * 0.85 + 0.15, q.own ? q.sure : Math.min(0.95, q.sure)], [0, q.own ? 0 : 1, 0.05 + p.id * 0.0012, p.id]); }
        if (p.state === 'fall') this.lane.put([p.x, p.z, p.hx, p.hz], [p.h + p.w, p.w * 2.1, 1, 1], [clamp(Math.sin(p.ang), 0, 1), 0, 0.05 + p.id * 0.0012, p.id]);
      }
      for (const f of sim.foes) if (!f.dead && (f.act === 'aim' || f.act === 'charge')) { const p = sim.inWay(f), left = p ? Math.hypot(p.x - f.x, p.z - f.z) : R.RAM.far - f.run; this.lane.put([f.x, f.z, f.dx, f.dz], [left, 1.5, 1, 1], [f.act === 'aim' ? f.t / R.RAM.aim : 1, 0, 0.1, 60 + f.id]); } // 돌진할 길
      for (const r of sim.rains) this.ring.put([r.x, r.z, r.r, 0.12], [0.55, 0.8, 1, 0.5 * (1 - smooth(r.lead + r.last - 1, r.lead + r.last, r.t))], [0, 0.4, 0.04, 1]);
      const show = sim.phase === 'play' && ui && ui.spell, h = sim.hero, c = h.cast;
      const draw = (spell, a, at, fill) => {
        if (spell === 'rain') this.ring.put([a.x, a.z, R.SPELLS.rain.r, 0.16], [0.45, 0.8, 1, 1], [fill, 0.5, 0.07, 1]);
        if (spell === 'pillar') { const bad = !c && sim.blocked(a.x, a.z); this.ring.put([a.x, a.z, 0.95, 0.13], bad ? [1, 0.2, 0.1, 1] : [1, 0.72, 0.35, 1], [fill, 0.3, 0.075, 0]); }
        if (spell === 'push') { if (at) this.lane.put([at.p.x, at.p.z, at.x, at.z], [at.p.h + at.p.w, at.p.w * 2.1, 1, 2], [fill, 0, 0.08, 99]); else this.ring.put([a.x, a.z, 0.8, 0.1], [0.6, 0.9, 1, 0.55], [0, 0.6, 0.07, 1]); }
        if (spell === 'push' && this.gusts) for (const i of this.gusts) this.ring.put([sim.pose[i * 7], sim.pose[i * 7 + 2], 0.95, 0.12], [0.6, 0.95, 1, 0.9], [0, 0, 0.09, 0]);
        if (spell === 'push' && this.gusts && this.gusts.size) this.ring.put([a.x, a.z, 1.15, 0.12], [0.6, 0.95, 1, 1], [fill, 1.2, 0.071, 1]);
        if (spell === 'bolt' && this.plan) { const q = this.plan, W = sim.wind(); this.ring.put([q.x, q.z, 0.7, 0.13], q.fire >= 0 ? [1, 0.45, 0.1, 1] : [0.55, 0.9, 1, 1], [fill, 0, 0.073, 0]); for (const f of q.hit) this.ring.put([f.x, f.z, R.KINDS[f.kind].r + 0.35, 0.12], [0.45, 0.9, 1, 1], [0.6 + 0.4 * Math.sin(T * 14), 1, 0.074, 0]); if (q.fire >= 0) this.lane.put([q.x, q.z, W.x, W.z], [2.2 + 2.6 * W.k, 1.5, 0.75, 0.3], [0, 0, 0.072, 98]); }
        if (spell === 'rock' && a.foe === undefined) this.ring.put([a.x, a.z, 0.45, 0.12], [1, 0.9, 0.6, 0.6], [0, 0, 0.07, 0]);
      };
      if (c) draw(c.spell, c.spell === 'rock' ? sim.aim : c.aim, c.at, c.t / R.SPELLS[c.spell].cast); else if (show && h.rest[ui.spell] <= 0) { const a = sim.reach(ui.spell, sim.aim); draw(ui.spell, a, ui.spell === 'push' ? sim.pushTarget(a) : null, 0); }
      this.lane.flush(); this.ring.flush();
    }
    drawFoes(sim, k, T, dt) {
      const P = this.parts, seen = new Set(); let n = 0, horns = 0; const put = (m, i, fl, glow, wet) => { m.setMatrixAt(i, _m2); m.fx.setXYZW(i, 0, fl, wet, glow); };
      for (const f of sim.foes) {
        if (f.dead || n >= this.foeMax) continue; seen.add(f.id); const K = R.KINDS[f.kind], ram = f.kind === 'ram', aim = f.act === 'aim' ? Math.min(1, f.t / 0.35) : 0, rush = f.act === 'charge' ? 1 : 0; let v = this.foeView.get(f.id); if (!v) this.foeView.set(f.id, v = { run: RND() * 6, hp: K.hp, y: 0, land: 0 });
        const x = mix(f.px, f.x, k), z = mix(f.pz, f.z, k), sp = Math.hypot(f.vx, f.vz), air = f.y > 0.05, walk = (f.act === 'walk' || rush) && sp > 0.3 && !air, big = f.kind === 'brute'; v.run += dt * (walk ? (big ? 2.2 : rush ? 2 : 3.4) * sp : aim ? 9 : 0); if (v.air && !air) { v.land = 0.28; this.dust(f.x, 0, f.z, 4, 0.3, 1.4); } v.air = air; v.land = Math.max(0, v.land - dt); v.hp += (f.hp - v.hp) * Math.min(1, dt * 3);
        const wind = f.act === 'windup' ? Math.min(1, f.t / R.BITE.windup) : 0, bite = f.act === 'rest' ? Math.max(0, 1 - f.t * 4.5) : 0, stun = f.act === 'stun' ? 1 - smooth(f.stun - 0.4, f.stun, f.t) : 0, flash = Math.max(0, 1 - f.hit * 8), mud = sim.softAt(f.x, f.z), sw = walk ? Math.sin(v.run) : 0;
        const crouch = 0.14 * wind + 0.22 * stun + 0.5 * v.land, s = K.size, hop = walk ? Math.abs(Math.sin(v.run)) * (big ? 0.05 : 0.1) : 0;
        _e.set((air ? f.t * 5 : 0) + 0.5 * bite - 0.28 * wind + 0.2 * aim + 0.24 * rush + (walk ? Math.cos(v.run) * 0.07 : 0), f.face + Math.sin(T * 30) * 0.05 * stun, walk ? Math.sin(v.run) * 0.06 : Math.sin(T * 9) * 0.06 * stun, 'YXZ');
        _m.compose(_v.set(x + Math.sin(f.face) * (bite * 0.4 - wind * 0.12), f.y + hop + bite * 0.15 - mud * 0.07 * s, z + Math.cos(f.face) * (bite * 0.4 - wind * 0.12)), _q.setFromEuler(_e), _s.set(s * (1 + crouch * 0.4), s * (1 - crouch * 0.9), s * (1 + crouch * 0.4)));
        const rot = [[0.06 * sw, 0, 0], [-0.1 - 0.35 * wind + 0.35 * bite + 0.3 * stun + 0.45 * aim + 0.4 * rush, (walk ? 0 : Math.sin(T * 2 + f.id) * 0.3) * (1 - wind), 0], [sw * 0.95 - 0.9 * wind, 0, -0.12], [-sw * 0.95 - 0.9 * wind, 0, 0.12], [-sw * 0.9, 0, 0], [aim ? Math.sin(v.run) * 0.9 : sw * 0.9, 0, 0], [0.35 + 0.5 * wind, Math.sin(T * 5 + f.id) * 0.4, 0]];
        S.PARTS.forEach(([name, px, py, pz], i) => { _r.makeRotationFromEuler(_e.set(...rot[i], 'XYZ')).setPosition(px, py, pz); _m2.multiplyMatrices(_m, _r); const at = i === 3 || i === 5 ? n + this.foeMax : n, hue = ram ? [0.85, 1.05, 1.5] : f.burn > 0 ? [1.5, 0.8, 0.5] : [1.25, 1.2, 1.2]; P[name].setColorAt(at, _c.setRGB(...hue)); put(P[name], at, flash, Math.max(wind, aim, rush) + 0.1, Math.max(mud * 0.5, f.wet > 0 ? 0.55 : 0)); if (ram && name === 'head' && horns < 6) { put(this.horn, horns++, flash, 0, 0); } });
        if (f.burn > 0 && RND() < dt * 26) this.spit(x + fr(-0.4, 0.4) * s, fr(0.3, 0.9) * s, z + fr(-0.4, 0.4) * s, fr(-0.4, 0.4), fr(1.2, 2.6), fr(-0.4, 0.4), fr(0.3, 0.7), fr(0.07, 0.17) * s, EMBER[RND() * 2 | 0], { g: 2, d: 1 }); if (f.wet > 0 && mud < 0.3 && RND() < dt * 9) this.spit(x + fr(-0.3, 0.3) * s, fr(0.3, 0.8) * s, z + fr(-0.3, 0.3) * s, 0, 0, 0, 0.5, 0.045, DROP[1], { b: 0 }); if (aim && RND() < dt * 30 || rush && RND() < dt * 45) this.dust(x - f.dx * 0.7, 0.05, z - f.dz * 0.7, 1, 0.4, 2, mud > 0.4 ? MUD : DUST, 1.1);
        if (wind > 0.02) this.ring.put([x + Math.sin(f.face) * 0.7 * s, z + Math.cos(f.face) * 0.7 * s, 0.7, 0.1], [1, 0.25, 0.08, wind], [wind, 0, 0.09, 0]);
        if (f.hp < K.hp) this.bar.put([x, f.y + K.h + (big ? 0.55 : 0.4), z, big ? 1.5 : 0.85], [Math.max(0, f.hp / K.hp), Math.max(0, v.hp / K.hp), 1, 0], [0, 0, 0, 0]);
        if (walk && mud > 0.4 && RND() < dt * 5) this.chips(f.x, 0.05, f.z, 1, 1.2, MUD, 0.7); n++;
      }
      for (let i = n; i < this.foeMax; i++) for (const name in P) { P[name].setMatrixAt(i, HIDE); if (name === 'arm' || name === 'leg') P[name].setMatrixAt(i + this.foeMax, HIDE); }
      for (const name in P) { P[name].instanceMatrix.needsUpdate = true; P[name].instanceColor.needsUpdate = true; P[name].fx.needsUpdate = true; } for (let i = horns; i < 6; i++) this.horn.setMatrixAt(i, HIDE); this.horn.instanceMatrix.needsUpdate = true; this.horn.fx.needsUpdate = true; this.bar.flush(); this.ring.m.visible = this.ring.m.geometry.instanceCount > 0;
      for (const id of this.foeView.keys()) if (!seen.has(id)) this.foeView.delete(id);
    }
    drawHero(sim, k, T, dt, ui) {
      const h = sim.hero, g = this.hero, o = this.look, sp = Math.hypot(h.vx, h.vz), casting = !!h.cast, over = sim.phase === 'lost'; o.run += dt * sp * 2.6; const want = casting || o.kick > 0.1 || sp < 0.4 ? Math.PI - this.cam.yaw : Math.atan2(h.vx, h.vz); let a = want - o.face; a = Math.atan2(Math.sin(a), Math.cos(a)); o.face += a * Math.min(1, dt * 11);
      o.cast += ((casting ? 1 : 0) - o.cast) * Math.min(1, dt * 12); o.kick = Math.max(0, o.kick - dt * 3.2); o.down = (o.down || 0) + ((over ? 1 : 0) - (o.down || 0)) * Math.min(1, dt * 5); const w = Math.min(1, sp / 3), s = Math.sin(o.run) * w, kick = o.kick * o.kick;
      g.position.set(mix(h.px, h.x, k), Math.abs(Math.cos(o.run)) * 0.05 * w - sim.softAt(h.x, h.z) * 0.06, mix(h.pz, h.z, k)); g.rotation.set(0.1 * w - 1.35 * o.down, o.face, 0, 'YXZ'); g.scale.setScalar(1.08);
      g.legL.rotation.x = s * 0.9; g.legR.rotation.x = -s * 0.9; g.armL.rotation.set(-s * 0.6 - 0.5 * o.cast, 0, 0.12); g.armR.rotation.set(-0.35 + s * 0.3 - 1.35 * o.cast - 0.9 * kick, 0, -0.14 - 0.15 * o.cast); g.staff.rotation.set(0.35 - 0.1 * o.cast + s * -0.3 + 0.7 * kick, 0, 0.14); g.head.rotation.set(-0.05 - 0.15 * o.cast, 0, Math.sin(T * 1.7) * 0.02); g.body.scale.y = 1 + Math.sin(T * 2.1) * 0.008;
      const fl = h.hurt < 0.18 ? 0.8 : 0, col = o.cast * (casting ? h.cast.t / R.SPELLS[h.cast.spell].cast : 0.6); for (const m of [g.body, g.head, g.armL, g.armR, g.legL, g.legR, g.staff]) { m.fx.setXYZW(0, 0, fl, sim.wetAt(h.x, h.z) * 0.3, col * 0.7); m.fx.needsUpdate = true; }
      if (casting && RND() < dt * 30) { g.staff.localToWorld(_v2.set(0, 0.95, 0)); const a = fr(0, 6.28); this.spit(_v2.x + Math.sin(a) * 0.6, _v2.y + fr(-0.4, 0.4), _v2.z + Math.cos(a) * 0.6, -Math.sin(a) * 1.6, 0.4, -Math.cos(a) * 1.6, 0.35, fr(0.03, 0.06), h.cast.spell === 'rain' ? DROP[1] : h.cast.spell === 'push' ? WIND[0] : h.cast.spell === 'bolt' ? [0.6, 0.95, 1] : EMBER[0], { g: 0 }); }
    }
    drawBits(dt) {
      let i = 0; for (const p of this.P) {
        const at = i++; if (!p.on) continue; if (p.w > 0) { p.w -= dt; this.bit.setMatrixAt(at, HIDE); continue; } p.t += dt; if (p.t >= p.life) { p.on = false; this.bit.setMatrixAt(at, HIDE); continue; }
        const d = Math.exp(-dt * p.d); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.size * 0.4 && p.vy < 0) { p.y = p.size * 0.4; p.vy *= -p.b; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; }
        const q = p.t / p.life, s = p.size * (1 + p.grow * q * 2) * (p.grow ? Math.sqrt(1 - q) : Math.min(1, (1 - q) * 3)); p.rx += p.spin * dt; if (p.long) { _q.setFromUnitVectors(_v2.set(0, 0, 1), _v.set(p.long[0], 0, p.long[1])); _s.set(s * 0.5, s * 0.5, s * 12); } else { _q.setFromEuler(_e.set(p.rx, p.ry, 0)); _s.setScalar(s); } this.bit.setMatrixAt(at, _m.compose(_v.set(p.x, p.y, p.z), _q, _s));
      }
      this.bit.instanceMatrix.needsUpdate = true;
    }
    drawCamera(sim, k, T, dt, ui) {
      const c = this.cam, h = sim.hero, cam = this.camera, x = mix(h.px, h.x, k), z = mix(h.pz, h.z, k), tall = cam.aspect < 0.8, fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw); if (!c.set) { c.x = x; c.z = z; c.set = true; } const f = 1 - Math.exp(-dt * 16); c.x += (x - c.x) * f; c.z += (z - c.z) * f;
      // 눈높이는 바닥의 띠가 납작해 보이지 않을 만큼 높인다
      const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), side = tall ? 0.4 : 0.9, up = tall ? 3.3 : cam.aspect > 1.9 ? 2.55 : 2.9; let dist = tall ? 6.6 : 5.8; const px = c.x - fz * side, pz = c.z + fx * side;
      for (const p of sim.pillars) if ((p.state === 'stand' || p.state === 'fall') && p.up > 0.3) { const dx = p.x - px, dz = p.z - pz, s = -(dx * fx + dz * fz), l = Math.abs(dx * fz - dz * fx), m = p.w * 1.3 + 0.25; if (s > 0 && l < m) dist = Math.min(dist, Math.max(1.4, s - m)); } c.dist = c.dist === undefined || dist < c.dist ? dist : c.dist + (dist - c.dist) * Math.min(1, dt * 3); dist = c.dist;
      this.trauma = Math.max(0, this.trauma - dt * 1.5); this.dip = Math.max(0, this.dip - dt * 4); const q = this.trauma * this.trauma, n = (s) => Math.sin(T * 47 + s * 9.1) * 0.6 + Math.sin(T * 83 + s * 4.7) * 0.4;
      cam.position.set(px - fx * cp * dist + n(1) * q * 0.16, Math.max(0.35, up + sp * dist + n(2) * q * 0.2 - this.dip * this.dip * 0.09), pz - fz * cp * dist + n(3) * q * 0.16); cam.rotation.set(-c.pitch + n(4) * q * 0.012, -c.yaw + n(5) * q * 0.01, n(6) * q * 0.03, 'YXZ'); cam.updateMatrixWorld();
    }
    /** 화면 가운데가 가리키는 광선 (흔들림을 뺀 것) */
    ray() { const c = this.cam, cp = Math.cos(c.pitch); return { o: this.camera.position, x: Math.sin(c.yaw) * cp, y: -Math.sin(c.pitch), z: -Math.cos(c.yaw) * cp }; }
    size(w, h, dpr) { this.gl.setPixelRatio(dpr * this.scale); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 70 : w / h > 1.9 ? 46 : 52; this.camera.updateProjectionMatrix(); }
    fresh() { this.cam.set = false; this.cam.yaw = 0; this.cam.pitch = 0.27; this.trauma = this.dip = 0; this.foeView.clear(); this.arcs = []; this.charge.fill(0); this.flash = 0; for (const p of this.P) p.on = false; for (let i = 0; i < this.bitMax; i++) this.bit.setMatrixAt(i, HIDE); this.look.down = 0; this.look.face = Math.PI; for (const t of this.tufts) t.k = -1; }
  }
  root.RainView = View;
})(globalThis);
