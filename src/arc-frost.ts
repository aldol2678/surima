/* 땅과 풀의 서리. 게임의 땅·풀·들꽃 셰이더에 서리의 자리(uFrost)를 덧달아, 얼어붙은 원이나 길 안의 풀빛과 흙빛을 얼음빛으로 물들인다. 서리가 든 풀은 흔들림도 거의 멎어 굳고, 길에서는 바람이 쓸고 간 쪽으로 눕는다.
   field-land.ts의 땅·풀·들꽃 재질은 같은 유니폼을 참조한다. 뒤에 생기는 파인 땅도 함께 갱신된다.
   서리가 없을 때(uFrost.w = 0)는 잡음 그림을 읽지 않는다. */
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

class Frost {
  readonly uniforms = {
    uFrost: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFrostWay: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFrostK: { value: new THREE.Vector3(1, 0, 0) },
  };
  set(f: Spec): void {
    const w = f.way;
    this.uniforms.uFrost.value.set(f.x, f.z, f.r, f.k);
    this.uniforms.uFrostWay.value.set(w?.dx ?? 0, w?.dz ?? 0, w?.length ?? 0, w?.r0 ?? 0);
    this.uniforms.uFrostK.value.set(f.rough, w?.front ?? 0, w?.lay ?? 0);
  }
  off(): void {
    this.uniforms.uFrost.value.set(0, 0, 0, 0);
    this.uniforms.uFrostWay.value.set(0, 0, 0, 0);
    this.uniforms.uFrostK.value.set(1, 0, 0);
  }
}
let one: Frost | null = null;
const ArcFrost = { get: (): Frost => one ??= new Frost(), HELPER, READ, LAID, GRASS, PETAL, GROUND };
export default ArcFrost;
