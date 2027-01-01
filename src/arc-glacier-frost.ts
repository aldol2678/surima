/* 땅과 풀의 서리. 게임의 땅·풀·들꽃 셰이더에 uFrost 하나를 덧달아, 찌른 자리에서 번지는 서리 테두리로 풀빛과 흙빛을 얼음빛으로 물들인다.
   풀은 서리가 들면 흔들림도 거의 멎어 얼음 결정처럼 굳는다. 본편 index.html과 게임 재질의 원본은 건드리지 않고,
   이미 만들어진 ShaderMaterial의 글자와 유니폼만 바꿔 다시 엮는다. 땅 파기·충돌·규칙과는 무관하다.
   (본편에 정식으로 올릴 때는 src/field-land.ts의 풀·땅 셰이더에 uFrost를 정식으로 넣는 편이 낫다) */

const HELPER = `
uniform vec4 uFrost; // xy 찌른 자리, z 얼어붙는 테두리의 반지름(m), w 서리의 세기(0~1)
float frostAt(vec2 p) { float fr = length(p - uFrost.xy); float fz = texture2D(uNoise, p * 0.09).r * 0.65 + texture2D(uNoise, p * 0.37).g * 0.35 + (texture2D(uNoise, p * 0.021).b - 0.5) * 0.45; return uFrost.w * smoothstep(uFrost.z + 2.0, uFrost.z - 0.6, fr + (fz - 0.5) * 5.0); }
`;
const ICE_GRASS = `{ float fr = frostAt(p); if (fr > 0.002) { float tipk = clamp(aU, 0.0, 1.0); float dusk = clamp(uGloom * 1.6, 0.0, 1.0); vec3 iceD = mix(vec3(0.13, 0.38, 0.74), vec3(0.40, 0.76, 1.16), tipk), iceT = mix(vec3(0.15, 0.44, 0.72), vec3(0.54, 0.86, 1.04), tipk); float lum = dot(vC, vec3(0.30, 0.59, 0.11)); vec3 ice = mix(iceD, iceT, dusk) * mix(0.72, 1.18, smoothstep(0.10, 0.60, lum)); vC = mix(vC, ice, min(1.0, fr * mix(0.72, 0.93, tipk))); } }`;
const ICE_PETAL = `{ float fr = frostAt(p); if (fr > 0.002) { float dusk = clamp(uGloom * 1.6, 0.0, 1.0); vC = mix(vC, mix(vec3(0.24, 0.66, 1.10), vec3(0.54, 0.84, 1.02), dusk), min(1.0, fr * 0.92)); } }`;
const ICE_GROUND = `{ if (uFrost.w > 0.0) { float fa = frostAt(vW.xz); if (fa > 0.002) { float fz = texture2D(uNoise, vW.xz * 0.09).r * 0.65 + texture2D(uNoise, vW.xz * 0.37).g * 0.35; float dusk = clamp(uGloom * 1.6, 0.0, 1.0); vec3 frc = mix(mix(vec3(0.20, 0.46, 0.86), vec3(0.40, 0.68, 1.04), fz), mix(vec3(0.30, 0.52, 0.68), vec3(0.52, 0.76, 0.86), fz), dusk); float fsun = pow(max(0.0, dot(n, S)), 0.62) * m.g * cloudShade(vW.xz); vec3 fro = frc * (mix(vec3(0.17, 0.14, 0.12), vec3(0.24, 0.33, 0.56), n.y * 0.5 + 0.5) * (0.5 + 0.5 * m.g) * 1.25 + SUNC * fsun * 0.82); fro += vec3(0.30, 0.52, 0.72) * pow(fz, 4.0) * 0.28; o = mix(o, fro, min(1.0, fa * mix(1.0, 0.62, path) * 0.95)); } } } `;

class Frost {
  readonly u: any = { value: new THREE.Vector4(0, 0, 0, 0) };
  private done = false; private missed: string[] = []; count = { grass: 0, petals: 0, ground: 0 };
  /* 필드의 재질을 찾아 서리 갈래를 덧단다. 이미 댔으면 그대로 둔다 */
  install(): boolean {
    if (this.done) return true;
    const root = FieldView.set?.group ?? scene; let found = 0, patched = 0;
    root.traverse((o: any): void => {
      if (!o.isMesh || !o.material || !o.material.isShaderMaterial) return; const mt = o.material, vs: string = mt.vertexShader || '', fs: string = mt.fragmentShader || '';
      if (mt.userData.frostPatched) { found++; patched++; return; }
      if (vs.includes('sway(p, h * aU * aU)') && vs.includes('vK = vec2(aU, m.g * cloudShade(p));')) {
        found++;
        if (this.grass(mt)) patched++;
      } else if (vs.includes('vC = c < 0.42 ? vec3(0.95, 0.88, 0.72)')) { found++; if (this.petal(mt)) patched++; }
      else if (fs.includes('dugSoil(c, vW.xz, path)') && fs.includes('grassTone(vW.xz)')) { found++; if (this.ground(mt)) patched++; }
    });
    this.done = true; return patched > 0 && patched >= found;
  }
  private commit(mt: any, vs: string, fs: string): void { mt.vertexShader = vs; mt.fragmentShader = fs; mt.uniforms.uFrost = this.u; mt.userData.frostPatched = true; mt.needsUpdate = true; }
  private grass(mt: any): boolean {
    let vs: string = mt.vertexShader; const fs: string = mt.fragmentShader;
    if (vs.includes('frostAt(')) return true;
    vs = vs.replace('void main() {', HELPER + 'void main() {');
    vs = vs.replace('+ sway(p, h * aU * aU);', '+ sway(p, h * aU * aU) * (1.0 - 0.92 * frostAt(p));');
    vs = vs.replace('vK = vec2(aU, m.g * cloudShade(p));', ICE_GRASS + ' vK = vec2(aU, m.g * cloudShade(p));');
    if (!vs.includes('frostAt(p)') || !vs.includes(ICE_GRASS)) { this.missed.push('grass'); return false; }
    this.commit(mt, vs, fs); this.count.grass++; return true;
  }
  private petal(mt: any): boolean {
    let vs: string = mt.vertexShader; const fs: string = mt.fragmentShader;
    if (vs.includes('frostAt(')) return true;
    vs = vs.replace('void main() {', HELPER + 'void main() {');
    vs = vs.replace('vC = c < 0.42 ? vec3(0.95, 0.88, 0.72) : c < 0.56 ? vec3(0.95, 0.52, 0.06) : vec3(0.42, 0.22, 0.75);', (m: string) => m + ' ' + ICE_PETAL);
    if (!vs.includes('frostAt(p)')) { this.missed.push('petal'); return false; }
    this.commit(mt, vs, fs); this.count.petals++; return true;
  }
  private ground(mt: any): boolean {
    const vs: string = mt.vertexShader; let fs: string = mt.fragmentShader;
    if (fs.includes('frostAt(')) return true;
    fs = fs.replace('void main() {', HELPER + 'void main() {');
    fs = fs.replace('gl_FragColor = vec4(air(o, vW), 1.0);', ICE_GROUND + 'gl_FragColor = vec4(air(o, vW), 1.0);');
    if (!fs.includes('frostAt(vW.xz)')) { this.missed.push('ground'); return false; }
    this.commit(mt, vs, fs); this.count.ground++; return true;
  }
  set(x: number, z: number, r: number, k: number): void { this.u.value.set(x, z, r, k); }
  off(): void { this.u.value.set(0, 0, 0, 0); }
  state(): object { return { ...this.count, failed: this.missed.slice() }; }
}
const ArcGlacierFrost = new Frost();
export default ArcGlacierFrost;
