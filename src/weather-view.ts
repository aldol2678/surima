/* 날씨의 화면과 소리: 하늘빛, 땅의 빛깔, 내리는 것(드로우콜 하나), 바람 소리, 들불, 얼어붙는 순간. 언제 무엇이 바뀌는지는 weather-rules.ts가 정한다.
 * 들판의 재질은 field-land.ts가 나눠 쓴다 (land.U). 셰이더는 src/shaders/weather.glsl과 weather-fall.*
 */
import WeatherRules, { type Sky, type Weather } from './weather-rules.ts';
import fallV from './shaders/weather-fall.vert.glsl';
import fallF from './shaders/weather-fall.frag.glsl';

type P3 = { x: number; y: number; z: number };
const { NAME, TELL, T } = WeatherRules, mix = (a: number, b: number, t: number) => a + (b - a) * t;
// 날씨마다의 햇빛, 안개, 바람
const LOOK: Record<Sky, { sun: number[]; haze: number; blow: number }> = {
  clear: { sun: [3.9, 1.98, 0.74], haze: 0.0052, blow: 1 }, rain: { sun: [0.62, 0.66, 0.74], haze: 0.0092, blow: 1.15 }, drought: { sun: [4.5, 2.45, 0.92], haze: 0.0064, blow: 0.55 },
  gale: { sun: [2.2, 1.32, 0.66], haze: 0.0112, blow: 2.7 }, cold: { sun: [1.55, 1.45, 1.40], haze: 0.0078, blow: 0.8 },
};
const KIND: Partial<Record<Sky, number>> = { rain: 0, cold: 1, gale: 2 };
const KEY = 'wizard-sandbox:weather:v1';
/** 며칠째인가. 다른 저장과 따로 둔다: 없거나 읽지 못하면 첫날이다 */
function load(): number { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.v === 1 && Number.isInteger(o.day) && o.day >= 0 ? o.day : 0; } catch (e) { return 0; } }
function save(day: number) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, day })); } catch (e) {} }

function makeView(K: any, land: any, o: { group: any; phone: boolean; mark: (x: number, z: number, r: number, c: number[], a: number) => void; low: (x: number, z: number) => number }) {
  const U = land.U, { group, phone, mark, low } = o, KINDS = WeatherRules.KINDS, own = { uKind: { value: 0 }, uMany: { value: 0 } }, seen = { fall: 0, fires: 0, fireY: 0 };
  const fall = (() => {
    const n = phone ? 460 : 1100, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); let s = 4177; const rnd = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < n * 4; i++) a[i] = rnd(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...own }, vertexShader: land.COMMON + fallV, fragmentShader: land.COMMON + fallF.replace('//OUT', '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n') })); m.frustumCulled = false; m.renderOrder = 4.2; m.visible = false; group.add(m); return m;
  })();
  const { hiss, tone, shard, glow, bell } = K, R = Math.random, jit = (a: number) => (R() - 0.5) * 2 * a;
  function frame(dt: number, air: Weather, eye: P3) {
    const s = (k: Sky) => air.inSky(k), g = (k: Sky) => air.onLand(k), sum = (f: (k: Sky) => number) => KINDS.reduce((n, k) => n + s(k) * f(k), 0);
    U.uSky.value.set(s('rain'), s('drought'), s('gale'), s('cold')); U.uLand.value.set(air.damp(), g('drought'), g('gale'), g('cold')); U.uSun.value.set(sum(k => LOOK[k].sun[0]), sum(k => LOOK[k].sun[1]), sum(k => LOOK[k].sun[2])); U.uHaze.value = sum(k => LOOK[k].haze);
    const w = g('gale'), b = sum(k => LOOK[k].blow), x = mix(land.CAST[0], air.wind.x, w), z = mix(land.CAST[1], air.wind.z, w), l = Math.hypot(x, z) || 1; U.uBlow.value.set(x / l * b, z / l * b); U.uWind.value = 1 + 0.5 * w;
    let kind: Sky = 'clear', most = 0; for (const k of ['rain', 'gale', 'cold'] as Sky[]) if (s(k) > most) { most = s(k); kind = k; } fall.visible = most > 0.02; if (fall.visible) { own.uKind.value = KIND[kind]!; own.uMany.value = kind === 'gale' ? most * (0.55 + 0.45 * air.gust()) : most; } seen.fall = fall.visible ? fall.geometry.instanceCount : 0;
    seen.fires = air.flames.length; for (const f of air.flames) burn(f, dt, eye);
  }
  function burn(f: { x: number; z: number; t: number }, dt: number, eye: P3) {
    const k = Math.min(1, f.t * 3, (T.fire.life - f.t) * 1.6); if (Math.hypot(f.x - eye.x, f.z - eye.z) > 60 || k <= 0) return; const r = T.fire.r, y = low(f.x, f.z); // 파인 땅에서는 그 바닥에서 탄다
    seen.fireY = y;
    for (let n = dt * (phone ? 16 : 30) * k; n > 0; n--) if (R() < n) shard(f.x + jit(r) * 0.8, y + 0.1, f.z + jit(r) * 0.8, jit(0.3), 1.2 + R() * 2, jit(0.3), 0.35 + R() * 0.35, 0.1 + R() * 0.16, [1, 0.78, 0.25], [0.9, 0.2, 0.04], { g: 2 });
    glow(f.x, y + 0.5, f.z, 1.7, [1, 0.45, 0.1], 0.5 * k); mark(f.x, f.z, r * 1.35, [0.05, 0.035, 0.02], 0.75 * Math.min(1, (T.fire.life - f.t) * 0.8)); if (R() < dt * 2.5) hiss(2600, 900, 0.12, 0.05, { at: f });
  }
  function off() { U.uSky.value.set(0, 0, 0, 0); U.uLand.value.set(0, 0, 0, 0); U.uSun.value.set(...LOOK.clear.sun); U.uHaze.value = LOOK.clear.haze; U.uBlow.value.set(land.CAST[0], land.CAST[1]); U.uWind.value = 1; fall.visible = false; seen.fall = seen.fires = 0; }

  /* ---------------- 소리 ---------------- */
  /** loop(진동수, 좁기, 종류, 크기, 흔들림)으로 계속 나는 소리를 만들어 둔다. 크기는 volume이 바꾼다 */
  let wind: any[] = []; type Loop = (f: number, q: number, type: string, gain: number, rate: number) => any;
  function sounds(loop: Loop) { wind = [loop(420, 1.6, 'bandpass', 0.0001, 0.19), loop(1250, 2.4, 'bandpass', 0.0001, 0.41), loop(3000, 0.5, 'highpass', 0.0001, 3.1), loop(620, 0.6, 'lowpass', 0.0001, 0.6)]; }
  function volume(air: Weather) { if (!wind.length) return; const g = air.inSky('gale'), c = air.inSky('cold'), r = air.inSky('rain'), v = [0.13 * g * (0.5 + 0.5 * air.gust()) + 0.03 * c, 0.05 * g * air.gust() + 0.018 * c, 0.05 * r, 0.11 * r]; wind.forEach((w, i) => { w.gain.value = 0.0001 + v[i]; }); }
  function hush() { wind = []; }
  // 하늘이 먼저 말한다
  const VOICE: Record<Sky, () => void> = {
    clear() { bell(784, 0.05, 0); bell(1175, 0.05, 0.16); }, rain() { hiss(160, 60, 1.6, 0.34, { a: 0.3 }); tone(48, 34, 1.8, 0.3, { a: 0.4 }); }, drought() { hiss(5200, 4200, 1.4, 0.06, { a: 0.4, type: 'bandpass', q: 6 }); tone(392, 370, 1.4, 0.04, { a: 0.4 }); },
    gale() { hiss(300, 1500, 1.7, 0.3, { a: 0.8 }); }, cold() { for (let i = 0; i < 5; i++) bell(1568 + i * 330, 0.035, i * 0.11); hiss(4200, 900, 1.2, 0.08, { a: 0.3 }); },
  };
  const change = (k: Sky) => VOICE[k]();
  /** 젖은 적이 얼어붙는다. whole: 다 얼었는가 (우두머리는 느려지기만 한다) */
  function freeze(f: P3, r: number, h: number, whole: boolean) { for (let i = 0; i < (phone ? 12 : 24); i++) { const a = R() * 6.283, v = 0.6 + R() * 2; shard(f.x + Math.sin(a) * r, f.y + R() * h, f.z + Math.cos(a) * r, Math.sin(a) * v, R() * 1.6, Math.cos(a) * v, 0.4 + R() * 0.5, 0.06 + R() * 0.12, [0.92, 1, 1], [0.35, 0.7, 0.95], { g: -5, d: 2 }); } hiss(6000, 2200, 0.22, 0.2, { at: f }); if (whole) for (let i = 0; i < 3; i++) bell(1760 + i * 440, 0.05, i * 0.05, f); }
  function slip(f: P3) { hiss(3400, 700, 0.35, 0.3, { at: f }); for (let i = 0; i < 12; i++) shard(f.x + jit(0.6), f.y + 0.1, f.z + jit(0.6), jit(2.4), 1 + R() * 2, jit(2.4), 0.5, 0.05 + R() * 0.08, [0.92, 1, 1], [0.5, 0.75, 0.9], { g: -9 }); }

  /* ---------------- 말: 이름과 예보 ---------------- */
  return { frame, off, sounds, volume, hush, change, freeze, slip, seen };
}
/** 의뢰 창에 꽂히는 예보. 앞으로의 날씨와, 무엇이 세지고 약해지는가 */
const DAYS = ['오늘', '내일', '모레'], WORD: Record<string, string> = { fire: '불', water: '물', wind: '바람', earth: '흙', lightning: '번개', ice: '얼음' };
/** 세지고 약해지는 속성. known: 지금 쓸 수 있는 속성 */
function changes(k: Sky, known: (e: string) => boolean) { return Object.entries(T.sky[k].power).filter(([e]) => known(e)).map(([e, v]) => ({ el: e, name: WORD[e], up: v > 1, rate: v })); }
function board(list: Sky[], known: (e: string) => boolean, art: (k: string, z: number) => string, far?: { name: string; list: Sky[] } | null) {
  return `<section class="wt-board" aria-label="날씨 예보">${list.map((k, i) => `<div class="wt-day wt-${k}">${art('w_' + k, i ? 2 : 3)}<b><small>${DAYS[i]}</small>${NAME[k]}</b><p>${changes(k, known).map(c => `<em class="${c.up ? 'up' : 'low'}">${c.name} ${c.up ? '강해짐' : '약해짐'}</em>`).join(' ')}${i && changes(k, known).length ? '' : `<span>${i ? TELL[k].split(' · ')[0] : TELL[k]}</span>`}</p></div>`).join('')}${far ? `<p class="wt-far"><b>${far.name}</b> ${far.list.map((k, i) => `<span>${DAYS[i]} ${NAME[k]}</span>`).join(' · ')}</p>` : ''}</section>`;
}
const WeatherView = { makeView, board, changes, load, save, KEY };
export default WeatherView;
