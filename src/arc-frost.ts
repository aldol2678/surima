/* 땅과 풀의 서리. 게임의 땅·풀·들꽃 셰이더에 서리의 자리(uFrost)를 덧달아, 얼어붙은 원이나 길 안의 풀빛과 흙빛을 얼음빛으로 물들인다. 서리가 든 풀은 흔들림도 거의 멎어 굳고, 길에서는 바람이 쓸고 간 쪽으로 눕는다.
   본편의 글자(src/field-land.ts)는 고치지 않고, 이미 만들어진 재질의 셰이더만 바꿔 다시 엮는다. uninstall()은 원래 글자로 되돌린다.
     왜 아직 field-land.ts에 넣지 않는가: 이 마법들은 아직 본편에 없다. 지금 넣으면 아무도 쓰지 않는 셈이 모든 사람의 풀 정점마다 붙고 본편의 바이트가 바뀐다.
     마법을 본편에 올리는 날 아래 네 조각을 field-land.ts로 옮기고 이 파일의 install을 지우면 된다. 그때까지는 docs/ice-spells.test.mts가 field-land.ts의 원문에서 덧댈 자리를 찾아, 어긋나면 바로 알린다.
   서리가 없을 때(uFrost.w = 0)는 잡음 그림을 읽지 않는다. 셋 가운데 하나라도 덧대지 못하면 모두 되돌리고 까닭을 알린다: 풀만 얼고 땅은 그대로인 화면은 없다. */
import type { Frost as Spec } from './arc-air.ts';

/* edge: 테두리까지의 거리(m, 안쪽이 음수). 원이거나, uFrostWay.z가 0보다 크면 나팔꼴 길이다 (길의 반너비는 arc-road.glsl·arc-blizzard-rules.ts와 같은 식)
   frostAt: 얼어붙은 정도. 테두리의 폭은 반지름을 따른다. 반만 언 자리가 평균해서 테두리 위에 놓이므로, 보이는 서리와 판정 반경이 어긋나지 않는다 */
const HELPER = `
uniform vec4 uFrost, uFrostWay; uniform vec3 uFrostK;
float frostEdge(vec2 p) { vec2 q = p - uFrost.xy; if (uFrostWay.z <= 0.0) return length(q) - uFrost.z; float s = dot(q, uFrostWay.xy), hw = mix(uFrostWay.w, uFrost.z, pow(clamp(s / uFrostWay.z, 0.0, 1.0), 0.72)); return max(abs(q.x * uFrostWay.y - q.y * uFrostWay.x) - hw, max(s - uFrostK.y, 0.4 - s)); }
float frostAt(vec2 p, float d) { float w = clamp(uFrost.z * 0.17, 0.3, 2.6), fz = texture2D(uNoise, p * 0.09).r * 0.65 + texture2D(uNoise, p * 0.37).g * 0.35 + (texture2D(uNoise, p * 0.021).b - 0.5) * 0.45; return uFrost.w * smoothstep(0.35 * w, -0.35 * w, d + (fz - 0.5) * 2.0 * w * uFrostK.x); }
`;
const READ = ' float iced = 0.0, laid = 0.0; if (uFrost.w > 0.0) { float fd = frostEdge(p); iced = frostAt(p, fd); laid = uFrostK.z * smoothstep(2.3, 0.5, fd); }';
/* 길에서 쓸린 풀은 한쪽으로 눕고, 드러난 뒷면이 희끗하다 */
const LAID = '+ sway(p, h * aU * aU) * (1.0 - 0.92 * max(iced, laid)) + vec3(uFrostWay.x, -0.62, uFrostWay.y) * (1.25 * h * aU * aU * laid);';
const GRASS = `vC *= 1.0 + 0.45 * laid * aU; if (iced > 0.002) { float tipk = clamp(aU, 0.0, 1.0), dusk = clamp(uGloom * 1.6, 0.0, 1.0); vec3 iceD = mix(vec3(0.13, 0.38, 0.74), vec3(0.40, 0.76, 1.16), tipk), iceT = mix(vec3(0.15, 0.44, 0.72), vec3(0.54, 0.86, 1.04), tipk); float lum = dot(vC, vec3(0.30, 0.59, 0.11)); vec3 ice = mix(iceD, iceT, dusk) * mix(0.72, 1.18, smoothstep(0.10, 0.60, lum)); vC = mix(vC, ice, min(1.0, iced * mix(0.72, 0.93, tipk))); } `;
const PETAL = `if (iced > 0.002) { float dusk = clamp(uGloom * 1.6, 0.0, 1.0); vC = mix(vC, mix(vec3(0.24, 0.66, 1.10), vec3(0.54, 0.84, 1.02), dusk), min(1.0, iced * 0.92)); } `;
const GROUND = `if (uFrost.w > 0.0) { float fa = frostAt(vW.xz, frostEdge(vW.xz)); if (fa > 0.002) { float fz = texture2D(uNoise, vW.xz * 0.09).r * 0.65 + texture2D(uNoise, vW.xz * 0.37).g * 0.35; float dusk = clamp(uGloom * 1.6, 0.0, 1.0); vec3 frc = mix(mix(vec3(0.20, 0.46, 0.86), vec3(0.40, 0.68, 1.04), fz), mix(vec3(0.30, 0.52, 0.68), vec3(0.52, 0.76, 0.86), fz), dusk); float fsun = pow(max(0.0, dot(n, S)), 0.62) * m.g * cloudShade(vW.xz); vec3 fro = frc * (mix(vec3(0.17, 0.14, 0.12), vec3(0.24, 0.33, 0.56), n.y * 0.5 + 0.5) * (0.5 + 0.5 * m.g) * 1.25 + SUNC * fsun * 0.82); fro += vec3(0.30, 0.52, 0.72) * pow(fz, 4.0) * 0.28; o = mix(o, fro, min(1.0, fa * mix(1.0, 0.62, path) * 0.95)); } } `;

/* 덧댈 자리. find: 이 글자들이 모두 있으면 그 재질이다. put: [원래 글자, 바꾼 글자]. 모두 딱 한 번씩 나와야 한다 */
export interface Patch { readonly name: 'grass' | 'petal' | 'ground'; readonly stage: 'vertexShader' | 'fragmentShader'; readonly find: readonly string[]; readonly put: readonly (readonly [string, string])[] }
const MAIN: readonly [string, string] = ['void main() {', HELPER + 'void main() {'], SPOT: readonly [string, string] = ['vec2 p = spot(m, k);', 'vec2 p = spot(m, k);' + READ], LIT = 'vK = vec2(1.0, m.g * cloudShade(p));';
export const PATCHES: readonly Patch[] = [
  { name: 'grass', stage: 'vertexShader', find: ['sway(p, h * aU * aU)', 'grassTone(p)'], put: [MAIN, SPOT, ['+ sway(p, h * aU * aU);', LAID], ['vK = vec2(aU, m.g * cloudShade(p));', GRASS + 'vK = vec2(aU, m.g * cloudShade(p));']] },
  { name: 'petal', stage: 'vertexShader', find: ['vC = c < 0.42 ?', 'spot(m, k)'], put: [MAIN, SPOT, [LIT, PETAL + LIT]] },
  { name: 'ground', stage: 'fragmentShader', find: ['dugSoil(c, vW.xz, path)', 'grassTone(vW.xz)'], put: [MAIN, ['gl_FragColor = vec4(air(o, vW), 1.0);', GROUND + 'gl_FragColor = vec4(air(o, vW), 1.0);']] },
];
/* 덧댄 글자. 자리를 딱 하나씩 찾지 못하면 null */
export function apply(p: Patch, text: string): string | null { for (const [a, b] of p.put) { if (text.split(a).length !== 2) return null; text = text.replace(a, () => b); } return text; }

interface Kept { mt: any; stage: Patch['stage']; text: string }
class Frost {
  readonly u: any = { value: new THREE.Vector4(0, 0, 0, 0) }; readonly way: any = { value: new THREE.Vector4(0, 0, 0, 0) }; readonly k: any = { value: new THREE.Vector3(1, 0, 0) }; // k: 거칠기, 길이 언 거리, 풀이 눕는 정도
  private world: any = null; private kept: Kept[] = []; private lost: string[] = []; private dug = false;
  /* 필드의 재질을 찾아 덧댄다. 필드에 다시 들어가면 재질이 새로 만들어지고 파인 땅의 재질은 처음 팔 때 나타나므로, 시전할 때마다 불러 새것만 덧댄다. 못 덧댄 것의 이름을 돌려준다: 비었으면 모두 됐다 */
  install(): readonly string[] {
    const world = FieldView.set?.group ?? null; if (!world) return ['field']; if (this.world !== world) { this.uninstall(); this.world = world; }
    const seen = new Set<string>(), ready: { mt: any; p: Patch; text: string }[] = [], lost = new Set<string>(), done = new Set<any>();
    world.traverse((o: any): void => {
      const mt = o.isMesh ? o.material : null; if (!mt?.isShaderMaterial || done.has(mt)) return; done.add(mt);
      for (const p of PATCHES) { const text: string = mt[p.stage]; if (!p.find.every(s => text.includes(s))) continue; seen.add(p.name); if (text.includes('uFrost,')) continue; const next = mt.uniforms.uNoise ? apply(p, text) : null; if (next) ready.push({ mt, p, text: next }); else lost.add(p.name); }
    });
    for (const p of PATCHES) if (!seen.has(p.name)) lost.add(p.name); this.dug = !!FieldView.earth?.any; if (lost.size) { this.uninstall(); this.world = world; this.lost = [...lost]; return this.lost; }
    for (const { mt, p, text } of ready) { this.kept.push({ mt, stage: p.stage, text: mt[p.stage] }); mt[p.stage] = text; mt.uniforms.uFrost = this.u; mt.uniforms.uFrostWay = this.way; mt.uniforms.uFrostK = this.k; mt.needsUpdate = true; } return this.lost = [];
  }
  /* 처음 글자로 되돌린다 */
  uninstall(): void { this.off(); for (const { mt, stage, text } of this.kept) { mt[stage] = text; delete mt.uniforms.uFrost; delete mt.uniforms.uFrostWay; delete mt.uniforms.uFrostK; mt.needsUpdate = true; } this.kept.length = 0; this.lost = []; this.world = null; }
  set(f: Spec): void { if (!this.dug && FieldView.earth?.any) this.install(); /* 얼어 있는 동안 처음 파인 땅도 언다 */ if (this.lost.length || !this.kept.length) return; const w = f.way; this.u.value.set(f.x, f.z, f.r, f.k); this.way.value.set(w?.dx ?? 0, w?.dz ?? 0, w?.length ?? 0, w?.r0 ?? 0); this.k.value.set(f.rough, w?.front ?? 0, w?.lay ?? 0); }
  off(): void { this.u.value.set(0, 0, 0, 0); this.way.value.set(0, 0, 0, 0); this.k.value.set(1, 0, 0); }
  state(): { on: boolean; patched: number; lost: readonly string[] } { return { on: this.u.value.w > 0, patched: this.kept.length, lost: this.lost }; }
}
let one: Frost | null = null;
/* 필드에 하나뿐이다. THREE가 있어야 만들어지므로 처음 부를 때 만든다 */
const ArcFrost = { get: (): Frost => one ??= new Frost(), PATCHES, apply };
export default ArcFrost;
