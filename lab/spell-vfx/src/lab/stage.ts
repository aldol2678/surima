/* 시험장의 땅: 게임의 들판(field-land.js)과 주인공(hero-view.js)을 그대로 세우고, 표적과 적의 예고, 밤을 더한다. */
import type { SpellFx, Surface } from '../engine/index.ts';
import { cutTarget } from './cut.ts';

export const HOME = { x: -6, z: 200 }, FAR = 17, SPREAD = 0.34; // 선 자리(둘레 10 m에 나무도 바위도 없다), 표적까지의 거리, 두 표적 사이 각도의 반
export interface Block { x: number; z: number; hx: number; hz: number; y0: number; y1: number; surface: Surface }
const at = (a: number, d: number): [number, number] => [HOME.x - Math.sin(a) * d, HOME.z - Math.cos(a) * d];
export const TARGET: Record<Surface, { x: number; z: number; yaw: number }> = { grass: { x: at(SPREAD, FAR)[0], z: at(SPREAD, FAR)[1], yaw: SPREAD }, stone: { x: at(-SPREAD, FAR)[0], z: at(-SPREAD, FAR)[1], yaw: -SPREAD } };
const PAD = { x: TARGET.stone.x, z: TARGET.stone.z, h: 5.2 }; // 돌바닥
export const surfaceAt = (x: number, z: number): Surface => (Math.abs(x - PAD.x) < PAD.h && Math.abs(z - PAD.z) < PAD.h ? 'stone' : 'grass');

/* ---------------- 풀이 마법의 자국을 따르게 한다 (docs/SPELL_VFX.md 4절과 같은 줄) ---------------- */
const BENT = `
  uniform vec4 uBentA[8], uBentB[8]; uniform vec4 uPad; uniform float uBentOn;
  vec3 bentAt(vec2 p) { vec3 b = vec3(0.0); if (uBentOn > 0.5) for (int i = 0; i < 8; i++) { float r = uBentB[i].x; if (r <= 0.0) continue; vec2 a = uBentA[i].xy, d = uBentA[i].zw - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 0.0001), 0.0, 1.0), k = smoothstep(1.12, 0.78, length(p - a - d * t) / r + (fract(p.x * 7.3 + p.y * 3.1) - 0.5) * 0.25); b = max(b, uBentB[i].yzw * k); } return b; }
`;
/* ---------------- 시험장의 밤: 게임의 들판에는 아직 밤이 없다. 다 칠한 색을 달빛 색으로 누르되, 마법의 빛이 닿은 만큼은 되살린다 ---------------- */
const NIGHT = `
  uniform float uNight; vec3 gSpell = vec3(0.0);
  vec3 nightOf(vec3 c) { float l = dot(c, vec3(0.3, 0.55, 0.15)); vec3 cool = mix(c, vec3(l), 0.55) * vec3(0.10, 0.155, 0.31); return mix(c, cool + c * min(gSpell * 0.42, vec3(1.0)), uNight); }
`;
function patchLand(group: any, own: any): void {
  const seen = new Set<any>(); group.traverse((o: any) => {
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (seen.has(m) || !m.isShaderMaterial || !m.fragmentShader.includes('<tonemapping_fragment>')) continue; seen.add(m); Object.assign(m.uniforms, own);
      let f = m.fragmentShader as string; f = f.replace(/(max\(0\.0, dot\(n, d \/ l\)\)\); \}) return c; \}/, '$1 gSpell = c; return c; }'); f = NIGHT + f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = nightOf(gl_FragColor.rgb);\n      #include <tonemapping_fragment>');
      if (f.includes('260.0) * 1.3')) f = f.replace('gl_FragColor = vec4(c, 1.0);', 'if (uNight > 0.5) { vec3 g = floor(d * 150.0); float q = fract(sin(dot(g, vec3(12.99, 78.23, 37.72))) * 43758.5); c += vec3(9.0, 10.0, 12.0) * step(0.9972, q) * smoothstep(0.5, 0.15, length(fract(d * 150.0) - 0.5)) * smoothstep(0.02, 0.3, d.y) * (1.0 - k); } gl_FragColor = vec4(c, 1.0);');
      if (m.vertexShader.includes('w = vec4(q + iP.xyz, 1.0);')) m.vertexShader = m.vertexShader.replace('void main()', 'uniform vec4 uClear[4];\n      void main()').replace('w = vec4(q + iP.xyz, 1.0);', 'w = vec4(q + iP.xyz, 1.0); for (int i = 0; i < 4; i++) if (distance(iP.xz, uClear[i].xy) < uClear[i].z) w = vec4(0.0, -99.0, 0.0, 1.0);'); // 쏘는 길목의 덤불과 고사리만 치운다 (나무와 바위는 10 m 안에 없다)
      m.fragmentShader = f;
      if (m.vertexShader.includes('vec2 spot(')) {
        let v = m.vertexShader as string; const main = v.indexOf('void main()'); v = v.slice(0, main) + BENT + v.slice(main); const blade = v.includes('float patchy');
        if (blade) { v = v.replace('float a = iA.w * 6.283,', 'vec3 bn = bentAt(p); vec2 pd = abs(p - uPad.xy); h *= 1.0 - bn.x * 0.84; if (max(pd.x, pd.y) < uPad.z) h = 0.0; float a = iA.w * 6.283,'); v = v.replace('vK = vec2(aU, m.g * cloudShade(p));', 'vC = mix(vC, vec3(0.022, 0.017, 0.014), bn.y * 0.93); vC *= mix(1.0, 0.5, bn.z); vK = vec2(aU, m.g * cloudShade(p));'); if (!v.includes('bn.x') || !v.includes('bn.z')) throw new Error('풀 셰이더의 자리를 찾지 못했다'); }
        else v = v.replace('if (on < 0.5)', 'vec2 pd = abs(p - uPad.xy); if (on < 0.5 || bentAt(p).x > 0.3 || max(pd.x, pd.y) < uPad.z)');
        m.vertexShader = v;
      }
      m.needsUpdate = true;
    }
  });
}

export function buildStage(phone: boolean): any {
  const G = globalThis as any, K = DungeonView.kit, L = FieldLand; K.fxReady(); const world = L.build(K, phone), group = world.group, before = new THREE.Group(); before.add(...K.meshes()); K.stand({ floorAt: () => 0, wet: 0.1, day: 1, canAim: () => false });
  const hero = HeroView.create(); group.add(hero.group); const quads = L.makeQuads(K); quads.m.renderOrder = 6; group.add(quads.m); // 적의 예고는 어떤 효과보다도 나중에 그린다
  /* 표적: 짚 허수아비와 돌기둥, 돌바닥 */
  const make = (f: (g: any) => void): any => { const g = new L.G(); f(g); return g; }, C = L.C; L.seed(4242);
  const dummy = make(g => { g.tube(0, 0, 0, 0.09, 0.07, 1.9, 6, C.wood); g.box(0, 1.25, 0, 0.62, 0.06, 0.06, C.wood); g.tube(0, 0.62, 0, 0.3, 0.27, 0.86, 8, [0.55, 0.4, 0.15], { cap: 1, j: 0.2 }); g.blob(0, 1.75, 0, 0.23, 0.24, 0.23, [0.6, 0.45, 0.18], { rough: 0.12 }); g.box(0, 0.95, 0, 0.32, 0.05, 0.32, C.cloth); g.box(0, 1.5, 0, 0.17, 0.05, 0.17, C.cloth); });
  const floor = make(g => { const n = 5, s = PAD.h / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = 0.78 + 0.4 * (((i * 7 + j * 11) % 5) / 5); g.box((i * 2 + 1 - n) * s, -0.09, (j * 2 + 1 - n) * s, s * 0.965, 0.115, s * 0.965, C.stone.map((v: number) => v * k), { j: 0.05 }); } g.box(0, -0.12, 0, PAD.h * 0.99, 0.11, PAD.h * 0.99, [0.09, 0.08, 0.07]); });
  const shapes = L.foeShapes(), horn: [string, number, number, number][] = [['hornBody', 0, 0.98, 0], ['hornHead', 0, 1, 0.78], ['hornLeg', -0.32, 0.83, 0.48], ['hornLeg', 0.32, 0.83, 0.48], ['hornLeg', -0.32, 0.83, -0.48], ['hornLeg', 0.32, 0.83, -0.48]], names = ['hornBody', 'hornHead', 'hornLeg']; // field-view.js의 뿔멧
  const set = L.batch(K, [dummy, floor, ...names.map(n => shapes[n])], 2 + horn.length), id = [set.b.addInstance(set.ids[0]), set.b.addInstance(set.ids[1]), ...horn.map(p => set.b.addInstance(set.ids[2 + names.indexOf(p[0])]))], black = new THREE.Color(0, 0, 0), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
  for (const i of id) set.b.setColorAt(i, black); set.b.setMatrixAt(id[0], m4.makeRotationY(TARGET.grass.yaw + 0.25).setPosition(TARGET.grass.x, 0, TARGET.grass.z)); set.b.setMatrixAt(id[1], m4.makeRotationY(0).setPosition(PAD.x, 0, PAD.z)); group.add(set.b);
  const pillar = cutTarget(); pillar.group.position.set(TARGET.stone.x, 0, TARGET.stone.z); group.add(pillar.group);
  const own = { uNight: { value: 0 }, uBentA: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uBentB: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uBentOn: { value: 1 }, uClear: { value: [new THREE.Vector4(HOME.x, HOME.z, 7, 0), new THREE.Vector4(HOME.x, HOME.z - 9, 8, 0), new THREE.Vector4(TARGET.grass.x, TARGET.grass.z, 7, 0), new THREE.Vector4(TARGET.stone.x, TARGET.stone.z, 8, 0)] }, uPad: { value: new THREE.Vector4(PAD.x, PAD.z, PAD.h + 0.1, 0) } }; patchLand(group, own);
  G.scene.add(group); group.add(before);
  const blocks: Block[] = [{ x: TARGET.grass.x, z: TARGET.grass.z, hx: 0.34, hz: 0.34, y0: 0, y1: 2, surface: 'grass' }, { x: TARGET.stone.x, z: TARGET.stone.z, hx: 0.62, hz: 0.62, y0: 0, y1: 2.9, surface: 'stone' }];
  const stage = {
    world, group, before, hero, quads, pillar, blocks, own, warn: false, warnT: 0, foe: { x: 0, z: 0 },
    /* 적의 예고: 모형 뿔멧이 땅을 물들인다. 색과 모양은 게임의 것 */
    foes(dt: number, s: Surface, fx: SpellFx): void {
      const t = TARGET[s], a = t.yaw + (s === 'grass' ? 0.2 : -0.2), x = HOME.x - Math.sin(a) * 13.5, z = HOME.z - Math.cos(a) * 13.5, face = Math.atan2(HOME.x - x, HOME.z - z); stage.warnT = (stage.warnT + dt) % 2.2; const p = Math.min(1, stage.warnT / 1.5); stage.foe.x = x; stage.foe.z = z;
      horn.forEach((q, i) => { set.b.setVisibleAt(id[2 + i], stage.warn); if (stage.warn) { m4.makeRotationY(face).setPosition(x, 0, z); m5.makeTranslation(q[1], q[2], q[3]); set.b.setMatrixAt(id[2 + i], m4.multiply(m5)); set.b.setColorAt(id[2 + i], black.setRGB(0.5 * p, 0, 0)); black.setRGB(0, 0, 0); } });
      if (!stage.warn) { fx.warnings([]); return; } const tx = t.x + Math.cos(t.yaw) * 1.4, tz = t.z - Math.sin(t.yaw) * 1.4; fx.warnings([{ x0: x, z0: z, x1: x + Math.sin(face) * 9.8, z1: z + Math.cos(face) * 9.8, r: 0.95 }, { x0: tx, z0: tz, r: 1.9 }]); const quad = (qx: number, qz: number, len: number, w: number, rot: number, kind: number, alpha: number): void => { const i = quads.n++ * 4; quads.a.iA.set([qx, qz, len, w], i); quads.a.iB.set([rot, kind, p, 0.05], i); quads.a.iC.set([1, 0.2, 0.06, alpha], i); };
      quad(x + Math.sin(face) * 0.8, z + Math.cos(face) * 0.8, 9, 0.95, face, 1, 0.85); quad(tx, tz, 1.9, 1.9, 0, 2, 0.85);
    },
    bend(fx: SpellFx): void { for (let i = 0; i < 8; i++) { own.uBentA.value[i].fromArray(fx.grassA, i * 4); own.uBentB.value[i].fromArray(fx.grassB, i * 4); } },
  };
  return stage;
}
