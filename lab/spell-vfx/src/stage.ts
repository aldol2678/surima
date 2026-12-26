/* 시험장의 땅: 게임의 들판(field-land.ts), 날씨(weather-view.ts), 주인공(hero-view.js)을 그대로 세우고, 표적과 적의 예고, 밤을 더한다. */
import { cutTarget } from './cut.ts';
import type { Block } from './shots.ts';

export const HOME = { x: -6, z: 200 }, FAR = 17, SPREAD = 0.34; // 선 자리(둘레 10 m에 나무도 바위도 없다), 표적까지의 거리, 두 표적 사이 각도의 반
const at = (a: number, d: number): [number, number] => [HOME.x - Math.sin(a) * d, HOME.z - Math.cos(a) * d];
export type Spot = 'dummy' | 'pillar';
export const TARGET: Record<Spot, { x: number; z: number; yaw: number }> = { dummy: { x: at(SPREAD, FAR)[0], z: at(SPREAD, FAR)[1], yaw: SPREAD }, pillar: { x: at(-SPREAD, FAR)[0], z: at(-SPREAD, FAR)[1], yaw: -SPREAD } };
export const SKIES: [string, string][] = [['clear', '맑음'], ['rain', '비'], ['drought', '가뭄'], ['gale', '강풍'], ['cold', '한파'], ['night', '밤']];

/* ---------------- 시험장의 밤: 게임의 들판에는 아직 밤이 없다. 다 칠한 색을 달빛 색으로 누르되, 마법의 빛이 닿은 만큼은 되살린다 ---------------- */
const NIGHT = `
  uniform float uNight; vec3 gSpell = vec3(0.0);
  vec3 nightOf(vec3 c) { float l = dot(c, vec3(0.3, 0.55, 0.15)); vec3 cool = mix(c, vec3(l), 0.55) * vec3(0.10, 0.155, 0.31); return mix(c, cool + c * min(gSpell * 0.42, vec3(1.0)), uNight); }
`;
/* 게임의 땅이 옛 그림을 그릴 때는 풀이 눕지 않는다. 쏘는 길목의 덤불만 치운다 */
function patchLand(group: any, own: any): number {
  const seen = new Set<any>(); let lit = 0; group.traverse((o: any) => {
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (seen.has(m) || !m.isShaderMaterial || !m.fragmentShader.includes('<tonemapping_fragment>')) continue; seen.add(m); Object.assign(m.uniforms, own);
      let f = m.fragmentShader as string; const was = f; f = f.replace(/(max\(0\.0, dot\(n, d \/ l\)\)\); \}) return c; \}/, '$1 gSpell = c; return c; }'); if (f !== was) lit++; f = f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = nightOf(gl_FragColor.rgb);\n      #include <tonemapping_fragment>');
      m.fragmentShader = NIGHT + f; const put = 'w = vec4(q + iP.xyz, 1.0);';
      if (m.vertexShader.includes(put)) m.vertexShader = m.vertexShader.replace('void main()', 'uniform vec4 uClear[4];\n      void main()').replace(put, put + ' for (int i = 0; i < 4; i++) if (distance(iP.xz, uClear[i].xy) < uClear[i].z) w = vec4(0.0, -99.0, 0.0, 1.0);');
      m.needsUpdate = true;
    }
  }); return lit;
}
const soft = (v: number): number => 1.22 * v / (v + 1.4);

export function buildStage(phone: boolean): any {
  const G = globalThis as any, K = DungeonView.kit, O = DungeonOld.kit, L = FieldLand, F = FieldRules; K.fxReady(); O.fxReady(); const world = L.build(K, phone), group = world.group, now = new THREE.Group(), before = new THREE.Group(); now.add(...K.meshes()); before.add(...O.meshes()); const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6f9a52, 0.8), sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.color.setRGB(1, 0.72, 0.42); sun.position.set(L.SUN[0] * 60, L.SUN[1] * 60, L.SUN[2] * 60); before.add(hemi, sun, sun.target, new THREE.AmbientLight(0xffffff, 0.12)); // 옛 흙벽만 쓰는 빛: 들판의 값 그대로
  const calm = { floorAt: (x: number, z: number) => F.groundY(x, z), wet: 0.1, day: 1, canAim: () => true }; const stand = (): void => { K.stand(calm); O.stand(calm); }; stand();
  const hero = HeroView.create(); group.add(hero.group); const alarm = L.makeQuads(K, 128, 6); group.add(alarm.m); // 적의 예고는 게임에서처럼 어떤 효과보다도 나중에 그린다
  /* 표적: 짚 허수아비와 돌기둥 */
  const make = (f: (g: any) => void): any => { const g = new L.G(); f(g); return g; }, C = L.C; L.seed(4242);
  const dummy = make(g => { g.tube(0, 0, 0, 0.09, 0.07, 1.9, 6, C.wood); g.box(0, 1.25, 0, 0.62, 0.06, 0.06, C.wood); g.tube(0, 0.62, 0, 0.3, 0.27, 0.86, 8, [0.55, 0.4, 0.15], { cap: 1, j: 0.2 }); g.blob(0, 1.75, 0, 0.23, 0.24, 0.23, [0.6, 0.45, 0.18], { rough: 0.12 }); g.box(0, 0.95, 0, 0.32, 0.05, 0.32, C.cloth); g.box(0, 1.5, 0, 0.17, 0.05, 0.17, C.cloth); });
  const shapes = L.foeShapes(), horn: [string, number, number, number][] = [['hornBody', 0, 0.98, 0], ['hornHead', 0, 1, 0.78], ['hornLeg', -0.32, 0.83, 0.48], ['hornLeg', 0.32, 0.83, 0.48], ['hornLeg', -0.32, 0.83, -0.48], ['hornLeg', 0.32, 0.83, -0.48]], names = ['hornBody', 'hornHead', 'hornLeg']; // field-view.ts의 뿔멧
  const set = L.batch(K, [dummy, ...names.map(n => shapes[n])], 1 + horn.length), id = [set.b.addInstance(set.ids[0]), ...horn.map(p => set.b.addInstance(set.ids[1 + names.indexOf(p[0])]))], tint = new THREE.Color(0, 0, 0), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), D = TARGET.dummy, P = TARGET.pillar;
  for (const i of id) set.b.setColorAt(i, tint); set.b.setMatrixAt(id[0], m4.makeRotationY(D.yaw + 0.25).setPosition(D.x, F.groundY(D.x, D.z), D.z)); group.add(set.b);
  const pillar = cutTarget(); pillar.group.position.set(P.x, F.groundY(P.x, P.z), P.z); group.add(pillar.group);
  const own = { uNight: { value: 0 }, uClear: { value: [new THREE.Vector4(HOME.x, HOME.z, 7, 0), new THREE.Vector4(HOME.x, HOME.z - 9, 8, 0), new THREE.Vector4(D.x, D.z, 7, 0), new THREE.Vector4(P.x, P.z, 8, 0)] } };
  /* 날씨: 게임의 것 그대로. 소리만 없다 */
  const air = WeatherRules.createWeather({ zone: 'dusk', random: F.rng(5) }), sky = WeatherView.makeView(K, L, { group, phone, mark: () => {}, low: (x: number, z: number) => F.groundY(x, z) });
  const lit = patchLand(group, own); if (!lit) throw new Error('들판 셰이더에서 마법의 빛을 찾지 못했다'); G.scene.add(group, now, before);
  const blocks: Block[] = [{ x: D.x, z: D.z, hx: 0.34, hz: 0.34, y1: 2 }, { x: P.x, z: P.z, hx: 0.62, hz: 0.62, y1: 2.9 }], AMB = { x: 0, y: 0, z: 0 }, SUNC = { x: 0, y: 0, z: 0 }, SUND = { x: L.SUN[0], y: L.SUN[1], z: L.SUN[2] };
  const stage = {
    world, group, now, before, hero, alarm, pillar, blocks, own, air, stand, sky: 'clear', warn: false, warnT: 0,
    setSky(k: string): void { stage.sky = k; own.uNight.value = k === 'night' ? 1 : 0; pillar.mat.uniforms.uNight.value = own.uNight.value; air.hold(k === 'night' ? 'clear' : k); },
    /* 엔진에 지금의 빛과 날씨를 알린다. 낮은 field-view.ts의 tellFx와 같은 셈이다 */
    weather(dt: number, eye: any): void {
      const fx = K.fx, U = L.U, night = own.uNight.value; air.step(dt, true); air.events.length = 0; sky.frame(dt, air, eye); const rain = air.inSky('rain'), dull = 1 - 0.3 * rain, s = U.uSun.value;
      if (night) { Object.assign(AMB, { x: 0.24, y: 0.29, z: 0.46 }); Object.assign(SUNC, { x: 0.1, y: 0.13, z: 0.22 }); } else { AMB.x = 0.46 * dull; AMB.y = 0.48 * dull; AMB.z = 0.56 * dull; SUNC.x = soft(s.x); SUNC.y = soft(s.y); SUNC.z = soft(s.z); }
      fx.setLight(AMB, SUND, SUNC); Object.assign(fx.air, { wet: rain, cold: air.onLand('cold'), dry: air.onLand('drought'), dark: night ? 1 : 0.3 * rain }); fx.air.wind[0] = U.uBlow.value.x * 0.5; fx.air.wind[1] = U.uBlow.value.y * 0.5;
      if (dt > 0 && rain > 0.25) fx.emit('rain', '', { x: HOME.x, z: HOME.z - 6 }, 9, dt, rain);
    },
    /* 적의 예고: 모형 뿔멧이 땅을 물들인다. 색과 모양은 게임의 것 */
    foes(dt: number, spot: Spot): void {
      const t = TARGET[spot], a = t.yaw + (spot === 'dummy' ? 0.2 : -0.2), x = HOME.x - Math.sin(a) * 13.5, z = HOME.z - Math.cos(a) * 13.5, face = Math.atan2(HOME.x - x, HOME.z - z); stage.warnT = (stage.warnT + dt) % 2.2; const p = Math.min(1, stage.warnT / 1.5), y = F.groundY(x, z);
      horn.forEach((q, i) => { set.b.setVisibleAt(id[1 + i], stage.warn); if (stage.warn) { m4.makeRotationY(face).setPosition(x, y, z); m5.makeTranslation(q[1], q[2], q[3]); set.b.setMatrixAt(id[1 + i], m4.multiply(m5)); set.b.setColorAt(id[1 + i], tint.setRGB(0.5 * p, 0, 0)); } });
      if (!stage.warn) { K.fx.warnings([]); return; } const tx = t.x + Math.cos(t.yaw) * 1.4, tz = t.z - Math.sin(t.yaw) * 1.4; K.fx.warnings([{ x0: x, z0: z, x1: x + Math.sin(face) * 9.8, z1: z + Math.cos(face) * 9.8, r: 0.95 }, { x0: tx, z0: tz, r: 1.9 }]);
      const quad = (qx: number, qz: number, len: number, w: number, rot: number, kind: number): void => { const i = alarm.n++ * 4; alarm.a.iA.set([qx, qz, len, w], i); alarm.a.iB.set([rot, kind, p, F.groundY(qx, qz) + 0.05], i); alarm.a.iC.set([1, 0.2, 0.06, 0.85], i); };
      quad(x + Math.sin(face) * 0.8, z + Math.cos(face) * 0.8, 9, 0.95, face, 1); quad(tx, tz, 1.9, 1.9, 0, 2);
    },
  };
  return stage;
}
