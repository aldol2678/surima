/* 비와 무너짐의 화면: 빗줄기와 구름, 젖은 땅의 지도, 넘어질 자리·기둥 위의 화살·땅의 틈·겨눈 자리, 소리, 누르고 끌어 겨누는 조작.
 * 외우고, 솟고, 밀고, 무너지고, 튀는 그림은 마법 그림의 공용 부품(K.fx, src/vfx.ts)이 그린다: 돌기둥은 흙 솟음, 떠밀기는 바람 칼날과 같은 그림이다.
 * 언제 무엇이 일어나는지는 rain-rules.ts가 정하고, 들판의 재질은 field-land.ts가 나눠 쓴다 (land.U). 셰이더는 src/shaders/에 있다.
 */
import RainRules, { type Look, type Pillar, type Rain, type RainEvent, type Spell } from './rain-rules.ts';
import { type Weather } from './weather-rules.ts';
import fallV from './shaders/rain-fall.vert.glsl';
import fallF from './shaders/rain-fall.frag.glsl';
import stormV from './shaders/storm.vert.glsl';
import stormF from './shaders/storm.frag.glsl';
import arrowV from './shaders/fall-arrow.vert.glsl';
import arrowF from './shaders/fall-arrow.frag.glsl';

type P3 = { x: number; y: number; z: number };
type Aim = { spell: Spell; look: Look; ok: boolean };
type Quad = (x: number, z: number, len: number, half: number, rot: number, kind: number, p: number, y: number, c: number[], a: number) => void;
/** 겨누기가 바깥에 묻는 것. look의 dx·dz는 끌어서 옮긴 만큼(m, 화면의 오른쪽과 아래쪽) */
type Ask = { look(dx: number, dz: number): Look; can(): boolean; why(spell: Spell, k?: Look): string; cast(spell: Spell, k: Look): boolean };

const { T } = RainRules, SIZE = 48, CELL = T.cell; // 젖음의 지도: 2 m 칸 48×48. 주인공을 따라다닌다
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [1, 0.62, 0.18], RED = [1, 0.27, 0.12], TIP = { amber: [1, 0.46, 0.05], red: [0.95, 0.06, 0.03], wind: [0.30, 0.85, 0.24] }, SKY = [0.55, 0.80, 1], STONE = [1, 0.80, 0.46], WIND = [0.74, 1, 0.66], NO = [0.75, 0.42, 0.40];

function makeView(K: any, land: any, o: { group: any; quad: Quad; phone: boolean }) {
  const U = land.U, px = new Uint8Array(SIZE * SIZE), tex = new THREE.DataTexture(px, SIZE, SIZE, THREE.RedFormat, THREE.UnsignedByteType), { quad, phone, group } = o;
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; U.uWet.value = tex; U.uWetAt.value.set(-48, -48);
  let mapT = 0, dry = true, near = 0, on = 0; const seen: { drops: number; marks: number; arrows: number } = { drops: 0, marks: 0, arrows: 0 };

  /* ---------------- 빗줄기, 구름, 장막 ---------------- */
  const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', shader = (v: string, f: string, side: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: U, vertexShader: land.COMMON + v, fragmentShader: land.COMMON + f.replace('//OUT', OUT) });
  const many = phone ? 520 : 1300, drops = (() => {
    const n = many, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); let s = 77; const rnd = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < n; i++) { a[i * 4] = rnd(); a[i * 4 + 1] = rnd() * 6.2832; a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, shader(fallV, fallF, THREE.DoubleSide)); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; group.add(m); return m;
  })();
  const storm = (() => {
    const pos: number[] = [], part: number[] = [], idx: number[] = [], N = 28, ring = (r: number, y: number, p: number) => { const at = pos.length / 3; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); part.push(p); } return at; }, join = (a: number, b: number) => { for (let i = 0; i < N; i++) idx.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
    let was = ring(0.001, 1, 0); for (const r of [0.35, 0.7, 1]) { const at = ring(r, 1 - r * r, 0); join(was, at); was = at; } join(ring(1, 0, 1), ring(1, 1, 1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, shader(stormV, stormF, THREE.DoubleSide)); m.frustumCulled = false; m.renderOrder = 3.5; m.visible = false; group.add(m); return m;
  })();

  /* ---------------- 기둥 위의 화살: 넘어질 쪽 ----------------
     바닥의 띠는 비와 풀, 쫓아오는 적에 가려 읽기 어렵다. 화살은 기둥에 붙어 있고, 화면 밖으로 나가지 않고, 무엇에도 가리지 않는다 */
  const arrows = (() => {
    const pos: number[] = [], nor: number[] = [], hull: number[] = [];
    const face = (dark: number, ...v: number[][]) => { // 볼록한 면 하나. 테두리는 뒤집어서 뒷면만 보이게 한다
      const [a, b, c] = v, u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
      for (let i = 1; i + 1 < v.length; i++) for (const q of dark ? [v[0], v[i + 1], v[i]] : [v[0], v[i], v[i + 1]]) { pos.push(...q); nor.push(...n.map(x => x / l)); hull.push(dark); }
    };
    // 네모난 자루와 네모뿔 촉. o: 테두리만큼 부풀린다
    const shape = (dark: number, o: number) => {
      const r = 0.20 + o, h = 0.60 + o * 1.5, a = -o, b = 1.05 - o, tip = 2.1 + o * 2.4, ring = (m: number, z: number) => [[m, m, z], [-m, m, z], [-m, -m, z], [m, -m, z]], A = ring(r, a), B = ring(r, b), H = ring(h, b);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(dark, A[i], A[j], B[j], B[i]); face(dark, H[i], H[j], [0, 0, tip]); } face(dark, A[3], A[2], A[1], A[0]); face(dark, H[3], H[2], H[1], H[0]);
    };
    shape(1, 0.10); shape(0, 0);
    const n = 16, g = new THREE.InstancedBufferGeometry(), at = (k: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aHull', new THREE.Float32BufferAttribute(hull, 1)); const A = at('iA', 4), B = at('iB', 4), C = at('iC', 3);
    const mat = shader(arrowV, arrowF, THREE.FrontSide); mat.depthWrite = true; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; group.add(m); let k = 0;
    return {
      start() { k = 0; },
      /** p가 (x, z)쪽으로 넘어진다. flash: 1이면 깜박인다 */
      add(p: Pillar, x: number, z: number, size: number, c: number[], flash: number) { if (k >= n || p.a > 1.05) return; const s = Math.sin(p.a) * p.h; A.setXYZW(k, p.x + p.hx * s, p.foot + Math.cos(p.a) * p.h, p.z + p.hz * s, size); B.setXYZW(k, x, z, flash, p.w); C.setXYZ(k, c[0], c[1], c[2]); k++; },
      end() { g.instanceCount = k; m.visible = k > 0; seen.arrows = k; if (k) A.needsUpdate = B.needsUpdate = C.needsUpdate = true; },
      off() { m.visible = false; seen.arrows = 0; },
    };
  })();

  function wetMap(rain: Rain, me: P3, air?: Weather) {
    const x0 = Math.floor(me.x / CELL) - SIZE / 2, z0 = Math.floor(me.z / CELL) - SIZE / 2; px.fill(0); const ice = !!air && air.frost() > 0; dry = rain.wet.size === 0 && !ice;
    if (!dry) for (let j = 1; j < SIZE - 1; j++) for (let i = 1; i < SIZE - 1; i++) { const v = rain.wet.get(RainRules.cellKey(x0 + i, z0 + j)) || 0, p = ice ? air!.pool((x0 + i + 0.5) * CELL, (z0 + j + 0.5) * CELL) : 0; if (v || p) px[j * SIZE + i] = Math.min(255, Math.round(Math.max(v / T.wet.full, p) * 255)); }
    U.uWetAt.value.set(x0 * CELL, z0 * CELL); tex.needsUpdate = true;
  }
  /* ---------------- 바닥의 표시 ---------------- */
  const rot = (x: number, z: number) => Math.atan2(x, z);
  // 넘어질 자리: 땅의 띠와 그 위의 낮은 빛 벽
  function lane(x: number, z: number, h: number, w: number, r: number, k: number, y: number, c: number[], a: number) { quad(x, z, h + w, w * 1.25, r, 3, k, y, c, a); quad(x, z, h + w, 0.9, r, 7, k, 0.02, c, a * 0.9); }
  function marks(rain: Rain, me: P3, eye: P3, aim: Aim | null) {
    seen.marks = 0; arrows.start(); const gust = aim && aim.spell === 'push' ? rain.aimPush(aim.look) : null;
    for (const p of rain.pillars) {
      if (!p.pre.on) continue; const s = p.pre, sure = p.state === 'fall' || p.due !== null, near2 = sure ? 1 : clamp(p.a / p.limit, 0, 1), k = p.state === 'fall' ? 1 : s.age / T.show, hot = sure || s.why === 'ram' || s.why === 'chain' && near2 > 0.6;
      const d = p.state === 'fall' ? { x: p.hx, z: p.hz } : s; lane(p.x, p.z, p.h, p.w, rot(d.x, d.z), sure ? clamp(k, 0, 1) : near2, 0.02, hot ? RED : AMBER, sure ? 0.95 : 0.34 + 0.5 * near2); seen.marks++;
      if (!gust || gust.pillar !== p) arrows.add(p, d.x, d.z, sure ? 1.2 : 0.62 + 0.38 * near2, hot ? TIP.red : TIP.amber, sure && rain.covers(p, d, me.x, me.z, 0.4) ? 1 : 0); // 주인공이 그 자리에 서 있으면 깜박인다
    }
    for (const g of rain.gaps) { const l = Math.hypot(g.bx - g.ax, g.bz - g.az), k = Math.min(smooth(0, T.gap.open, g.t), smooth(T.gap.last, T.gap.last - 0.6, g.t)); quad(g.ax, g.az, l, T.gap.w * 1.5, rot(g.bx - g.ax, g.bz - g.az), 4, k, 0.03, [(g.ax * 0.37 + 100) % 1, smooth(1.1, 0, g.t), 0], 1); }
    const c = rain.casting; if (c) { const k = c.t / c.full; if (c.spell === 'rain') quad(c.spot.x, c.spot.z, T.rain.r, T.rain.r, 0, 5, 0, 0.04, SKY, 0.3 + 0.6 * k); else if (c.spell === 'stone') quad(c.spot.x, c.spot.z, 1.2, 1.2, 0, 5, 0, 0.04, STONE, 0.4 + 0.6 * k); }
    if (gust && gust.pillar) arrows.add(gust.pillar, gust.dir.x, gust.dir.z, 1.1, TIP.wind, 0); arrows.end(); if (!aim) return; const k = aim.look, at = rain.spot(aim.spell, k), col = aim.ok ? { rain: SKY, stone: STONE, push: WIND }[aim.spell] : NO;
    if (aim.spell === 'rain') quad(at.x, at.z, T.rain.r, T.rain.r, 0, 5, 0, 0.05, col, 0.95);
    else if (aim.spell === 'stone') { quad(at.x, at.z, 1.25, 1.25, 0, 5, 0, 0.05, col, 1); const s = rain.softAt(at.x, at.z); if (s > 0.2) lane(at.x, at.z, 4, 0.62, rot(k.ux, k.uz), s, 0.045, AMBER, 0.45); const d = Math.hypot(eye.x - at.x, eye.z - at.z) || 1, ax = (eye.z - at.z) / d, az = -(eye.x - at.x) / d; quad(at.x - ax * 0.66, at.z - az * 0.66, 1.32, 4, rot(ax, az), 8, 0, 0, col, 0.9); }
    else { const g = gust!; quad(k.x, k.z, T.gust.foe, 3.4, rot(k.ux, k.uz), 6, 0, 0.05, col, 0.75); if (g.pillar) { const p = g.pillar; lane(p.x, p.z, p.h, p.w, rot(g.dir.x, g.dir.z), clamp(p.a / p.limit, 0, 1), 0.055, WIND, 0.85); quad(p.x, p.z, p.w + 0.55, p.w + 0.55, 0, 5, 0, 0.055, WIND, 1); } }
  }
  /* ---------------- 한 프레임 ---------------- */
  function frame(dt: number, rain: Rain, me: P3, eye: P3, aim: Aim | null, air?: Weather, quiet = 0, bare = false) {
    const r = rain.rains[rain.rains.length - 1], L = T.rain.lead, end = L + T.rain.last;
    on = r ? smooth(L * 0.45, L + 0.5, r.t) * (1 - smooth(end - 0.7, end, r.t)) : 0; drops.geometry.instanceCount = Math.round(many * (1 - 0.75 * quiet)); /* quiet: 거인의 공격이 닿기 직전에는 빗줄기를 줄인다 */ const cloud = r ? smooth(0, L + 0.4, r.t) * (1 - smooth(end - 1.5, end, r.t)) : 0; if (r) U.uRain.value.set(r.x, r.z, T.rain.r, cloud);
    else U.uRain.value.w = 0; near = r ? Math.hypot(me.x - r.x, me.z - r.z) : 99; const gloom = Math.max(U.mood || 0, cloud * smooth(T.rain.r * 2.6, T.rain.r * 0.9, r ? Math.hypot(eye.x - r.x, eye.z - r.z) : 99)); /* U.mood: 그 구역의 하늘이 본디 흐린 정도 (field-view가 넣는다) */ U.uGloom.value += (gloom - U.uGloom.value) * Math.min(1, dt * 5);
    drops.visible = on > 0.01; storm.visible = cloud > 0.01; seen.drops = drops.visible ? drops.geometry.instanceCount : 0;
    if ((mapT -= dt) <= 0) { mapT = T.wet.every; if (rain.wet.size || !dry || air && air.frost() > 0) wetMap(rain, me, air); }
    if (bare) { arrows.off(); seen.marks = 0; } else marks(rain, me, eye, aim); parts(dt, rain); // bare: 거인의 장면에서는 넘어질 쪽을 가리키는 화살표를 감춘다. 그동안 주인공은 다치지 않는다
  }
  /* 이어지는 그림: 외우는 자리, 하늘이 바뀌는 동안, 밀려 나가는 바람 */
  type Push = { x: number; z: number; ux: number; uz: number; t: number; info: any; stop(): void }; let push: Push | null = null; const RUN = 0.42; // 바람이 끝까지 가는 초
  function parts(dt: number, rain: Rain) {
    const F = K.fx, c = rain.casting; if (c && c.spell === 'stone') F.emit('rumble', '', c.spot, 1.05, dt, 0.4 + 0.9 * c.t / c.full); if (c && c.spell === 'rain') F.emit('raincall', '', c.spot, T.rain.r, dt, 0.4 + c.t / c.full);
    for (const r of rain.rains) if (r.t < T.rain.lead + 0.4) F.emit('raincall', 'up', r, T.rain.r, dt, 1.2 * (1 - r.t / (T.rain.lead + 0.4)));
    if (push) { // 폭은 떠미는 부채꼴(G.angle) 그대로, 거리는 G.foe까지
      const p = push, k = clamp((p.t += dt) / RUN, 0, 1), d = 0.6 + (T.gust.foe - 0.6) * (1 - (1 - k) * (1 - k)), half = Math.max(0.5, d * Math.tan(T.gust.angle * Math.PI / 180)); p.info.pos.x = p.x + p.ux * d; p.info.pos.z = p.z + p.uz * d; p.info.pos.y = (land.dug ? land.dug(p.info.pos.x, p.info.pos.z) : 0) + 0.75; p.info.size = half;
      F.emit('sweep', '', p.info.pos, half, dt, 1 - 0.6 * k); F.press(p.info.pos.x, p.info.pos.z, half * 1.1, 0.95 * (1 - k * 0.5)); if (k >= 1) { p.stop(); push = null; }
    }
  }
  function off() { if (push) { push.stop(); push = null; } on = 0; U.uRain.value.w = 0; U.uGloom.value = 0; drops.visible = storm.visible = false; arrows.off(); px.fill(0); tex.needsUpdate = true; dry = true; }

  /* ---------------- 소리와 먼지 ---------------- */
  const { hiss, tone, buzz } = K, play = (name: string, x: number, y: number, z: number, r: number, k = 1, dir?: { x: number; z: number }) => K.fx.play(name, { x, y, z }, r, { k, dir: dir && { x: dir.x, y: 0, z: dir.z } });
  const thud = (x: number, z: number, big: number) => { const at = { x, z }; tone(58, 24, 0.9, 0.55 * big, { at }); hiss(420, 70, 0.8, 0.5 * big, { at }); hiss(1700, 300, 0.18, 0.3 * big, { at }); };
  const WORK: Record<string, (e: any, me: P3) => void> = {
    cast(e) { if (e.spell === 'rain') { tone(196, 392, 1.1, 0.12); hiss(500, 1900, 1.1, 0.1); } else if (e.spell === 'stone') { tone(70, 46, 0.6, 0.3); hiss(240, 120, 0.6, 0.26, { at: e }); } },
    rain(e) { hiss(160, 60, 1.6, 0.34, { at: e, a: 0.3 }); tone(48, 34, 1.8, 0.3, { at: e, a: 0.4 }); },
    rise(e) { thud(e.x, e.z, 0.7); K.fx.impact({ prop: 'earth', form: 'erupt', c: 0.9, at: { x: e.x, y: 0.05, z: e.z }, r: 1.6, size: 0.95, share: 0.9, grass: true }); K.quake = Math.max(K.quake, 0.16); },
    stuck(e) { hiss(700, 300, 0.12, 0.25, { at: e }); },
    gust(e, me) {
      hiss(380, 2400, 0.34, 0.5); hiss(1400, 500, 0.4, 0.26, { w: 0.05 }); if (push) push.stop(); const vel = { x: e.ux * 18, y: 0, z: e.uz * 18 }, info = { prop: 'wind', form: 'blade', c: 0.95, pos: { x: me.x + e.ux * 0.6, y: 0.75, z: me.z + e.uz * 0.6 }, vel, size: 0.5 };
      K.fx.launch({ prop: 'wind', form: 'blade', c: 0.9, tip: { x: me.x + e.ux * 0.5, y: 1.1, z: me.z + e.uz * 0.5 }, dir: { x: e.ux, y: 0, z: e.uz } }); const c = K.fx.craft(info); push = { x: me.x, z: me.z, ux: e.ux, uz: e.uz, t: 0, info: c.info, stop: () => c.stop() };
      if (e.g.pillar) hiss(260, 110, 0.7, 0.3, { at: e.g.pillar, w: 0.12 });
    },
    fall(e) { const at = { x: e.x, z: e.z }; tone(52, 26, 1.3, 0.55, { at, a: 0.2 }); hiss(300, 90, 1.1, 0.4, { at, a: 0.2 }); play('grind', e.x, 0.1, e.z, 1.6); },
    knock(e) { const q = e.p as Pillar; hiss(2100, 500, 0.12, 0.45, { at: e }); tone(120, 60, 0.2, 0.4, { at: e }); play('chip', e.x, q.foot + q.h * 0.7, e.z, 1.4); },
    land(e) { slam(e, 1); }, break(e) { slam(e, 0.7); },
    rammed(e) { hiss(900, 200, 0.25, 0.5, { at: e }); play('chip', e.x, 0.8, e.z, 1.7, 1.2); },
    gap(e) { tone(44, 22, 1.4, 0.6, { at: e }); hiss(900, 120, 0.7, 0.45, { at: e }); const l = Math.hypot(e.bx - e.ax, e.bz - e.az); play('rift', (e.ax + e.bx) / 2, 0.05, (e.az + e.bz) / 2, l / 2, Math.min(1.6, 0.5 + l / 9), { x: e.az - e.bz, z: e.bx - e.ax }); K.quake = Math.max(K.quake, 0.2); buzz(22); },
    trap(e) { play('scuff', e.x, 0.2, e.z, 1.2); hiss(500, 160, 0.3, 0.4, { at: e }); },
  };
  // 땅에 누운 기둥: 길이를 따라 먼지가 양옆으로 터진다. 진흙이면 낮게 튄다
  function slam(e: any, big: number) {
    const mud = e.soft > 0.5, half = e.h / 2, side = { x: e.hz, z: -e.hx }, tx = e.x + e.hx * e.h, tz = e.z + e.hz * e.h; thud(e.x + e.hx * e.h * 0.6, e.z + e.hz * e.h * 0.6, big);
    play(mud ? 'splat' : 'slam', e.x + e.hx * half, 0.1, e.z + e.hz * half, half, big, side); play('chip', tx, 0.4, tz, 1.7, big); K.fx.lamp({ x: tx, y: 0.8, z: tz }, 0, 5, [1, 0.7, 0.4], 0.5, 0.18, 0.04); K.quake = Math.max(K.quake, 0.34 * big); buzz(30);
  }
  const event = (e: RainEvent, me: P3) => { const f = WORK[e.type]; if (f) f(e, me); };
  return { frame, event, off, seen, get near() { return near; }, get on() { return on; } };
}

/* ---------------- 누르는 동안 자리를 보이고, 떼면 쓴다 ----------------
   폰: 단추를 누른 채 끌면 자리가 옮겨 간다. 단추에서 FAR보다 멀리 끌면 그만둔다. PC: 글쇠를 누르는 동안 조준점을 따른다 */
const DRAG = 0.085, AWAY = 170; // 1 px마다 m, 그만두는 거리(px)
function aiming(ask: Ask) {
  let now: { spell: Spell; id: unknown; x: number; y: number; dx: number; dy: number; out: boolean } | null = null;
  const look = () => ask.look(now ? now.dx * DRAG : 0, now ? now.dy * DRAG : 0);
  return {
    down(spell: Spell, id: unknown, x = 0, y = 0) { if (now || !ask.can()) return false; now = { spell, id, x, y, dx: 0, dy: 0, out: false }; return true; },
    move(id: unknown, x: number, y: number) { if (!now || now.id !== id) return; now.dx = x - now.x; now.dy = y - now.y; if (Math.hypot(now.dx, now.dy) < 8) now.dx = now.dy = 0; now.out = Math.hypot(now.dx, now.dy) > AWAY; },
    up(id: unknown) { if (!now || now.id !== id) return false; const k = look(), { spell, out } = now; now = null; return !out && ask.can() && ask.cast(spell, k); },
    cancel(id?: unknown) { if (now && (id === undefined || now.id === id)) now = null; },
    shown(): Aim | null { if (!now) return null; if (!ask.can()) { now = null; return null; } if (now.out) return null; const k = look(); return { spell: now.spell, look: k, ok: ask.why(now.spell, k) === '' }; },
    get spell() { return now && !now.out ? now.spell : null; },
  };
}
const RainView = { makeView, aiming };
export default RainView;
