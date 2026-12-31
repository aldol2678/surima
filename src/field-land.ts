import Isle from './bestiary.ts';
import mossGiantGlb from '../lab/moss-giant-blender/moss-giant.glb';
/* 필드 사냥의 풍경: 땅·풀·나무·물·하늘·먼 산, 길잡이, 사냥감과 물건의 모양. 규칙과 자리는 field-rules.ts, 싸움과 소리는 field-view.ts에 있다.
 * 빛은 하나로 정해져 있다: 서쪽 호수 위로 기운 낮은 해. 그림자는 땅 지도 한 장에 미리 그려 두고, 움직이는 것만 발밑에 길게 눕힌다 (그림자맵을 쓰지 않는다).
 * 많은 것은 묶어 그린다: 나무·덤불·바위·풀은 인스턴싱, 부서지는 물건과 사냥감은 BatchedMesh. 가까운 나무만 자세한 모양을 쓴다.
 * 필드에 처음 들어갈 때 만들고, 모양은 정해진 씨앗에서 나온다 (다른 모드의 난수를 건드리지 않는다). 가져온 파일은 없다.
 */
import T from './tall-grass.ts';
import F from './field-rules.ts';
import MageTowerRules from './mage-tower-rules.ts';
import EvidenceRules from './evidence-rules.ts';
import MageTower from './mage-tower.ts';
import WEATHER from './shaders/weather.glsl';
import LEAVES from './shaders/meadow-leaves.glsl';
import CLIFF from './shaders/meadow-cliff.glsl';
import MEADOW_A from './shaders/meadow-a.glsl';
import WET from './shaders/wet-ground.glsl';
import MARK from './shaders/ground-mark.glsl';
import DUG from './shaders/dig-ground.glsl'; // 파인 땅 (dig-view.ts)
import BENT from './shaders/bent-grass.glsl';

const FieldLand = (() => {
  const land: any = {};
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, S01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let R = F.rng(1); const rr = (a, b) => a + (b - a) * R();
  const SUN = (() => { const v = [-0.6, 0.3, 0.74], l = Math.hypot(...v); return v.map(x => x / l); })(), FLAT = Math.hypot(SUN[0], SUN[2]), CAST = [-SUN[0] / FLAT, -SUN[2] / FLAT]; // CAST: 그림자가 눕는 쪽
  land.SUN = SUN; land.CAST = CAST;
  const B = F.BOUNDS, MW = B.x1 - B.x0, MH = B.z1 - B.z0, LOW = 3, TALL = 15; // 땅 지도: 1 m가 한 점

  /* ============================================================ 셰이더가 함께 쓰는 것 ============================================================ */
  // 첫 사냥터 한 곳만. 마을(반경 52m)과 숲·골짜기를 포함하지 않는다.
  const meadow = { value: 0 }, ridge = { value: 0 };
  land.ridgeEnabled = true;
  land.meadowEnabled = true;
  land.meadowWeight = (x: number, z: number) =>
    land.meadowEnabled ? 1 - S01(27, 40, Math.hypot(x - 6, z - 106)) : 0;
  const U = land.U = { uMeadow: meadow, uRidge: ridge, uTime: { value: 0 }, uMap: { value: null }, uNoise: { value: null }, uEye: { value: null }, uFoot: { value: new THREE.Vector3() }, uWind: { value: 1 }, uL: null, uLc: null, uHaze: { value: 0.0052 }, uSee: { value: null }, uCol: { value: 0 }, uWet: { value: null }, uWetAt: { value: new THREE.Vector2() }, uRain: { value: new THREE.Vector4(0, 0, 9, 0) }, uGloom: { value: 0 }, uDug: { value: null }, uDugAt: { value: new THREE.Vector2(1e6, 1e6) }, uSky: { value: new THREE.Vector4() }, uLand: { value: new THREE.Vector4() }, uBlow: { value: new THREE.Vector2(CAST[0], CAST[1]) }, uSun: { value: new THREE.Vector3(3.9, 1.98, 0.74) },
    uBentA: null, uBentB: null, uBentOn: null, uKeep: null, uKeepR: null, uKeepOn: null }; // uSky부터는 오늘의 날씨 (weather-view.ts), 셋째 줄은 마법의 엔진(vfx.ts)이 주는 눕는 풀과 적의 예고
  const v3 = (a) => `vec3(${a.map(x => x.toFixed(4)).join(', ')})`;
  const COMMON = `
    #define S ${v3(SUN)}
    uniform float uTime, uHaze, uWind; uniform sampler2D uMap, uNoise;
    ${WEATHER}
    vec2 mapUv(vec2 p) { return (p - vec2(${B.x0.toFixed(1)}, ${B.z0.toFixed(1)})) / vec2(${MW.toFixed(1)}, ${MH.toFixed(1)}); }
    vec3 skyAt(vec3 d) {
      float h = max(d.y, 0.0), s = max(dot(d, S), 0.0), w = 0.5 + 0.5 * dot(normalize(d.xz + 0.0001), normalize(S.xz));
      vec3 c = mix(mix(vec3(0.34, 0.36, 0.47), vec3(1.02, 0.50, 0.19), w * w), mix(vec3(0.15, 0.25, 0.46), vec3(0.56, 0.40, 0.36), w * w), smoothstep(0.0, 0.24, h));
      c = mix(c, vec3(0.045, 0.115, 0.31), smoothstep(0.1, 0.72, h));
      return dull(c + vec3(1.0, 0.52, 0.18) * pow(s, 7.0) * 0.42 * exp(-h * 2.2));
    }
    vec3 air(vec3 c, vec3 w) {
      vec3 v = w - cameraPosition; float l = length(v) + 0.001; vec3 d = v / l; float f = 1.0 - exp(-pow(l * uHaze, 1.4));
      f = max(f, smoothstep(5.0, -1.0, w.y) * (1.0 - exp(-max(0.0, l - 14.0) * 0.012)) * 0.42);
      return mix(c, skyAt(normalize(vec3(d.x, max(d.y, 0.0) * 0.5 + 0.03, d.z))) * 0.94, min(f, 0.965));
    }
    float cloudShade(vec2 p) { return (0.72 + 0.28 * smoothstep(0.36, 0.56, texture2D(uNoise, p * 0.0042 + uTime * 0.0011).r)) * (1.0 - 0.74 * max(overcast(p), uGloom * 0.6)); }`;
  const SCENERY = COMMON + MEADOW_A;
  const SPELL = `
    uniform vec4 uL[4]; uniform vec3 uLc[4];
    vec3 spell(vec3 p, vec3 n) { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.001, k = max(0.0, 1.0 - l / uL[i].w); c += uLc[i] * k * k * (0.3 + 0.7 * max(0.0, dot(n, d / l))); } return c; }`;
  const OUT = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>`;
  land.COMMON = COMMON; const uni = (more?) => ({ ...U, ...more });

  /* 단단한 것과 잎: 나무, 바위, 길잡이, 집, 부서지는 물건, 사냥감이 모두 이 셰이더 하나를 쓴다
     aC = 색(제곱근)·가려짐, aK = 잎(흔들리고 빛이 비친다)·스스로 빛남 */
  const SOLID_V = `
    #ifdef INST
      varying vec3 vRest;
    #endif
    #ifdef CANOPY
      attribute vec4 aFrond;
      varying vec4 vFrond;
    #endif
    #include <batching_pars_vertex>
    ${COMMON}
    attribute vec4 aC; attribute vec2 aK;
    #ifdef INST
      attribute vec4 iP, iR;
    #endif
    #ifdef SKIN
      attribute vec4 aB, aW; uniform vec4 uBone[SKIN * 3], uState; uniform vec3 uRoot, uDye[6]; varying vec3 vB;
    #endif
    varying vec3 vN, vW, vC; varying vec4 vK; varying vec3 vS;
    void main() {
      mat4 m = modelMatrix; vS = vec3(0.0); vec4 w; vec3 n; float vary = 0.0, lit = 1.0;
      #ifdef USE_BATCHING
        float id = getIndirectIndex(gl_DrawID); m = modelMatrix * getBatchingMatrix(id); vS = getBatchingColor(id).rgb; w = m * vec4(position, 1.0); n = mat3(m) * normal;
        vary = fract(sin(id * 12.98) * 437.5) - 0.5; lit = texture2D(uMap, mapUv(m[3].xz)).g;
      #elif defined(INST)
        vec3 q = position * iP.w; n = normal; q = vec3(q.x * iR.x + q.z * iR.y, q.y, -q.x * iR.y + q.z * iR.x); n = vec3(n.x * iR.x + n.z * iR.y, n.y, -n.x * iR.y + n.z * iR.x); w = vec4(q + iP.xyz, 1.0); vary = iR.z;
        lit = iR.w; vRest = w.xyz;
        #ifdef CANOPY
          vec3 right = vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
          vec3 up = vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
          w.xyz += (aFrond.x * right + aFrond.y * up) * iP.w;
          float side = dot(right, S) * (aFrond.z - .5) * .47;
          float light = clamp(dot(q.xz, S.xz) * .144 / iP.w, -.29, .29) + side + vary * .12;
          vFrond = vec4(aFrond.zw, floor(aK.y * 8.0 + .5), light);
        #endif
      #elif defined(SKIN)
        ivec4 b = ivec4(aB + 0.5) * 3; vec4 p = vec4(position, 1.0), r0 = uBone[b.x] * aW.x + uBone[b.y] * aW.y + uBone[b.z] * aW.z + uBone[b.w] * aW.w, r1 = uBone[b.x + 1] * aW.x + uBone[b.y + 1] * aW.y + uBone[b.z + 1] * aW.z + uBone[b.w + 1] * aW.w, r2 = uBone[b.x + 2] * aW.x + uBone[b.y + 2] * aW.y + uBone[b.z + 2] * aW.z + uBone[b.w + 2] * aW.w;
        w = vec4(dot(r0, p), dot(r1, p), dot(r2, p), 1.0); n = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)); vS = uState.rgb; lit = texture2D(uMap, mapUv(uRoot.xz)).g; vB = (position - normal * 0.01) * 20.0;
      #else
        w = m * vec4(position, 1.0); n = mat3(m) * normal;
      #endif
      vN = normalize(n); vC = aC.rgb * aC.rgb * (1.0 + vary * vec3(0.34, 0.24, 0.14)) * (1.0 - 0.34 * wetAt(w.xz)); vK = vec4(aC.a, aK.x, aK.y, lit);
      ${F.forestEnabled ? `
        #ifdef INST
          if (aK.x > 0.0 && iP.x < -62.0 && iP.z >= 219.0 && iP.z < 294.0) {
            // 나무마다 주홍빛에서 황금빛까지 다르게 물들고, 숲 어귀는 푸른빛이 남는다.
            vec3 crown = mix(vec3(.54,.115,.026), vec3(.86,.56,.042), smoothstep(-.47,.42,vary));
            float wood = smoothstep(62.0,78.0,-iP.x) * smoothstep(219.0,229.0,iP.z) * (1.0-smoothstep(284.0,294.0,iP.z));
            vC = mix(vC, crown * (.55 + .72 * aC.g) * (1.0 - .28 * wetAt(w.xz)), .84 * wood);
          }
        #endif` : ''}
      #ifdef SKIN
        int dye = int(aK.x * 10.2 + 0.5); if (dye > 0) vC *= uDye[dye - 1] * 2.0; vK.y = 0.0; // 물들인 곳의 색은 밝기만 적혀 있다 (0.5 = 그대로)
      #else
      if (aK.x > 0.0) { float g = texture2D(uNoise, w.xz * 0.011 - uTime * vec2(0.028, 0.019)).r; float t = uTime * 1.7 + dot(w.xyz, vec3(0.31, 0.4, 0.27)); w.xyz += (vec3(uBlow.x, 0.0, uBlow.y) * 0.954 * (g - 0.32) * 0.75 + vec3(sin(t), sin(t * 1.3) * 0.4, cos(t * 0.8)) * 0.075) * aK.x * uWind; }
      #endif
      vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const SOLID_F = `
    ${COMMON} ${SPELL}
    #ifdef INST
      varying vec3 vRest;
      ${MEADOW_A}
    #endif
    varying vec3 vN, vW, vC; varying vec4 vK; varying vec3 vS;
    #ifdef CANOPY
      ${LEAVES}
    #endif
    #if defined(INST) || defined(SEE)
      uniform vec4 uSee; uniform float uCol;
    #endif
    #ifdef SKIN
      uniform float uFade; varying vec3 vB;
    #endif
    float dots() { return fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584)))); }
    void main() {
      vec3 n = normalize(vN), v = vW - cameraPosition;
      #if defined(INST) || defined(SEE)
        if (uSee.w > 0.0) { vec3 h = uSee.xyz - cameraPosition; float l = length(h), t = dot(v, h) / l; if (t < l - 0.7) { float q = length(v - h / l * t) / (uSee.w * (0.3 + 0.7 * max(t, 0.0) / l)); if (q < 1.0 && 0.14 + 0.86 * smoothstep(0.62, 1.0, q) < dots()) discard; } } // 주인공을 가리는 것은 성글게 비친다
      #endif
      #ifdef SEE
        if (uSee.w > 0.0) {
          vec3 h = uSee.xyz - cameraPosition, k = normalize(h); float side = length(v - k * dot(v, k));
          if (max(smoothstep(1.3, 2.8, length(v)), smoothstep(1.0, 1.5, side)) < dots()) discard; // 카메라 코앞에서 주인공 쪽을 막은 등불이나 들보도 비켜 준다. 옆에 선 것은 그대로 둔다
          float l = length(h.xz), t = dot(v.xz, h.xz) / l; if (t < l - 0.4 && 1.0 - 0.68 * uCol * (1.0 - smoothstep(1.7, 2.2, length(v.xz - h.xz / l * t))) < dots()) discard; // 사이에 낀 선돌은 기둥째 비친다: 그 너머의 적도 읽힌다
        }
      #endif
      #ifdef SKIN
        if (uFade < 1.0 && uFade < dots()) discard;
      #endif
       float far = length(v), leaf = vK.y, ao = vK.x, d = dot(n, S); v /= far;
      #ifdef INST
        if (leaf > 0.1 && far < 5.0 && smoothstep(2.4, 5.0, far) < dots()) discard; // 코앞의 잎은 비켜 준다
      #endif
      #ifdef CANOPY
        if (leaf > .1) {
          gl_FragColor = vec4(air(leafPaint(vW,leaf,ao),vW),1.0);${OUT}
          return;
        }
      #endif
      vec3 an = abs(n); vec2 q = an.y > 0.6 ? vW.xz : an.x > an.z ? vW.zy : vW.xy; 
      #ifdef SKIN
        vec3 bx = floor(vB), bf = min(fract(vB), 1.0 - fract(vB)); float bw = fwidth(vB.x) + fwidth(vB.y) + fwidth(vB.z), grain = 0.3 + 0.32 * fract(sin(dot(bx, vec3(12.99, 78.23, 37.72))) * 437.58); // 5 cm 네모마다 색이 조금씩 다르다
        grain -= 0.4 * (1.0 - smoothstep(0.0, 0.07 + bw * 0.5, min(bf.x, min(bf.y, bf.z)))) * clamp(1.3 - bw * 1.6, 0.0, 1.0);
      #else
        float grain = texture2D(uNoise, q * mix(0.31, 0.12, step(0.01, leaf))).b;
      #endif
      vec3 c = vC * (0.74 + 0.52 * grain);
      #ifndef SKIN
        if (uLand.y + uLand.w > 0.0) c = leaf > 0.1 ? season(c, 0.3 + 0.35 * smoothstep(0.0, 0.8, n.y)) : mix(c, vec3(0.52, 0.61, 0.72), uLand.w * smoothstep(0.35, 0.85, n.y + (grain - 0.5) * 0.5) * 0.8); // 가뭄에는 잎이 마르고, 한파에는 위를 보는 면에 눈이 얹힌다
      #endif
      #ifdef MOSS
        c = mix(c, vec3(0.10, 0.17, 0.035) * (0.7 + 0.6 * grain), smoothstep(0.45, 0.8, n.y + (grain - 0.5) * 0.7) * 0.8);
      #endif
      #ifdef USE_BATCHING_COLOR
        c *= mix(1.0, 0.16, vS.b);
      #endif
      #ifdef HELD
        c *= 0.62;
      #endif
      float lam = mix(max(0.0, d), max(0.0, d * 0.62 + 0.38), leaf), sun = lam * vK.w * mix(0.35 + 0.65 * ao, 1.0, 0.25);
      vec3 amb = mix(vec3(0.25, 0.20, 0.16), vec3(0.34, 0.42, 0.62), n.y * 0.5 + 0.5) * (0.25 + 0.75 * ao);
      float thru = leaf * pow(max(0.0, dot(v, S)), 2.0) * (0.35 + 0.65 * ao) * vK.w, 
        rim = pow(1.0 - max(0.0, -dot(n, v)), 3.0) * max(0.0, dot(v, S) * 0.6 + 0.4) * vK.w;
      #ifdef SKIN
        amb = amb * 1.75 + vec3(0.16, 0.12, 0.08) * max(0.0, -dot(n, v)); rim = 0.0; // 늘 보이는 몸이라 해를 등져도 색이 읽히게 한다
      #endif
      vec3 o = c * (amb + SUNC * sun + SUNC * vec3(0.8, 1.0, 0.4) * thru * 0.75 + spell(vW, n) * 1.4) + vec3(1.0, 0.62, 0.28) * rim * 0.16 * (1.0 - leaf * 0.5);
      o = mix(o, vC * (1.6 + 0.5 * sin(uTime * 2.1 + vW.y)), vK.z);
      #ifdef USE_BATCHING_COLOR
        if (vS.g > 0.55) o = mix(o, vec3(1.7, 0.48, 0.06) * (0.6 + grain), (vS.g - 0.5) * (0.7 + 0.3 * sin(uTime * 17.0 + vW.y * 9.0))); else if (vS.g > 0.05) o = mix(o, vec3(0.12, 0.42, 0.95), vS.g);
        if (vS.r > 0.5) o = mix(o, vec3(2.0, 1.75, 1.4), (vS.r - 0.5) * 1.5); else o = mix(o, vec3(1.9, 0.34, 0.05), min(0.85, vS.r * (0.5 + 5.0 * pow(1.0 - max(0.0, -dot(n, v)), 2.0)))); // 준비할 때는 테두리부터 달아오른다
      #endif
      #ifdef INST
        o = grovePaint(o, vW, vRest, n, leaf, far);
      #endif
      gl_FragColor = vec4(air(o, vW), 1.0);${OUT}
    }`;
  const solidMat = (defines) => new THREE.ShaderMaterial({ defines: defines || {}, uniforms: uni(), vertexShader: SOLID_V, fragmentShader: SOLID_F.replace(/USE_BATCHING_COLOR/g, (defines || {}).STATE ? 'STATE' : 'NO_STATE') });

  /* 뼈가 있는 몸 (주인공). bones: 뼈의 수
     그림자: 몸을 해의 반대쪽 땅에 눕힌 모양을 작은 그림(cast)에 먼저 그리고, 땅에 깐 판(patch)이 그것을 흐리게 비춘다. 바로 눕혀 그리면 겹친 곳이 두 번 어두워진다 */
  const LIE = { w: 1.3, a: -1.2, b: 8.8 }; // 그림이 덮는 땅: 옆으로 ±w, 그림자 쪽으로 a~b (m)
  land.skin = (bones, own) => {
    const u = { ...uni(), ...own }, body = new THREE.ShaderMaterial({ defines: { SKIN: bones, STATE: 1 }, uniforms: u, vertexShader: SOLID_V, fragmentShader: SOLID_F.replace(/USE_BATCHING_COLOR/g, 'STATE') }), target = new THREE.WebGLRenderTarget(64, 256, { depthBuffer: false, generateMipmaps: false }), l = Math.hypot(SUN[0], SUN[2]), D = `const vec2 T = vec2(${(-SUN[0] / l).toFixed(5)}, ${(-SUN[2] / l).toFixed(5)}); const vec3 E = vec3(${LIE.w.toFixed(2)}, ${LIE.a.toFixed(2)}, ${LIE.b.toFixed(2)});`;
    const cast = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: `${D} attribute vec4 aB, aW; uniform vec4 uBone[${bones * 3}]; uniform vec3 uBase;
        void main() { ivec4 b = ivec4(aB + 0.5) * 3; vec4 p = vec4(position, 1.0), r0 = uBone[b.x] * aW.x + uBone[b.y] * aW.y + uBone[b.z] * aW.z + uBone[b.w] * aW.w, r1 = uBone[b.x + 1] * aW.x + uBone[b.y + 1] * aW.y + uBone[b.z + 1] * aW.z + uBone[b.w + 1] * aW.w, r2 = uBone[b.x + 2] * aW.x + uBone[b.y + 2] * aW.y + uBone[b.z + 2] * aW.z + uBone[b.w + 2] * aW.w;
          vec3 w = vec3(dot(r0, p), dot(r1, p), dot(r2, p)) - uBase; float s = dot(w.xz, T) + max(0.0, w.y) * ${(l / SUN[1]).toFixed(4)}; gl_Position = vec4(dot(w.xz, vec2(-T.y, T.x)) / E.x, (s - E.y) / (E.z - E.y) * 2.0 - 1.0, 0.0, 1.0); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.ShaderMaterial({ uniforms: { ...u, uLie: { value: target.texture } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      vertexShader: `${COMMON} ${D} uniform vec3 uBase; varying vec2 vU; varying float vL; varying vec3 vW; void main() { vU = uv; vec2 g = T * mix(E.y, E.z, uv.y) + vec2(-T.y, T.x) * (uv.x * 2.0 - 1.0) * E.x; vW = vec3(uBase.x + g.x, uBase.y + 0.03, uBase.z + g.y); vL = texture2D(uMap, mapUv(uBase.xz)).g; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `${COMMON} uniform sampler2D uLie; uniform float uFade; varying vec2 vU; varying float vL; varying vec3 vW; void main() { vec2 e = vec2(0.012 + 0.03 * vU.y, 0.004 + 0.006 * vU.y); float a = 0.25 * (texture2D(uLie, vU + e).r + texture2D(uLie, vU - e).r + texture2D(uLie, vU + vec2(e.x, -e.y)).r + texture2D(uLie, vU + vec2(-e.x, e.y)).r);
        a *= vL * mix(0.62, 0.34, vU.y) * mix(0.4, 1.0, uFade) * smoothstep(60.0, 30.0, length(vW - cameraPosition)) * texture2D(uMap, mapUv(vW.xz)).g; if (a < 0.01) discard; gl_FragColor = vec4(0.13, 0.095, 0.12, a); }` })); // 이미 그늘진 땅은 더 어둡게 하지 않는다
    patch.frustumCulled = false; patch.renderOrder = 1; const scene2 = new THREE.Scene(), cam2 = new THREE.Camera();
    return { body, patch, link(geo) { const m = new THREE.Mesh(geo, cast); m.frustumCulled = false; scene2.add(m); }, draw(renderer) { const t = renderer.getRenderTarget(), n = renderer.shadowMap.needsUpdate, c = renderer.getClearColor(_clear), k = renderer.getClearAlpha(); renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene2, cam2); renderer.setRenderTarget(t); renderer.setClearColor(c, k); renderer.shadowMap.needsUpdate = n; } };
  };
  const _clear = new THREE.Color();

  /* ============================================================ 모양 짓기: 삼각형마다 색이 조금씩 다른 다면체 ============================================================ */
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const turn = (o) => { const [rx, ry, rz] = [o.rx || 0, o.ry || 0, o.rz || 0], [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]; return ([a, b, c]) => { [a, b] = [a * cz - b * sz, a * sz + b * cz]; [b, c] = [b * cx - c * sx, b * sx + c * cx]; return [a * cy + c * sy, b, -a * sy + c * cy]; }; };
  const ICO = (() => {
    const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(t => t.map(i => v[i])), split = (l) => l.flatMap(([a, b, c]) => { const m = (p, q) => unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]), x = m(a, b), y = m(b, c), z = m(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
    return [f, split(f)];
  })();
  class G {
    p: number[]; n: number[]; c: number[]; k: number[];
    constructor() { this.p = []; this.n = []; this.c = []; this.k = []; }
    tri(a, b, c, col, o, na?, nb?, nc?, ao?) { // o: { leaf, glow, ao }
      const n = na ? null : unit(cross(sub(b, a), sub(c, a))), A = ao || [o.ao, o.ao, o.ao];
      [[a, na], [b, nb], [c, nc]].forEach(([v, m], i) => { this.p.push(...v); this.n.push(...(n || m)); for (const x of col) this.c.push(clamp(Math.sqrt(Math.max(0, x)) * 255, 0, 255)); this.c.push(255 * clamp(A[i] === undefined ? 1 : A[i], 0, 1)); this.k.push(255 * (o.leaf || 0), 255 * (o.glow || 0)); });
      return this;
    }
    tone(col, j) { const k = 1 + rr(-1, 1) * (j === undefined ? 0.13 : j), w = rr(-0.05, 0.05); return [col[0] * (k + w), col[1] * k, col[2] * (k - w)]; }
    box(x, y, z, hx, hy, hz, col, o?) {
      o = o || {}; const T = turn(o), top = o.top === undefined ? 1 : o.top, P = (a, b, c) => { const k = b > 0 ? top : 1, q = T([a * hx * k, b * hy, c * hz * k]); return [q[0] + x, q[1] + y, q[2] + z]; };
      for (const [a, b, c, d] of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) { const t = this.tone(col, o.j), q = [a, b, c, d].map(v => P(...(v as [number, number, number]))), u = o.grad ? [a, b, c, d].map(v => v[1] > 0 ? 1 : 1 - o.grad) : [1, 1, 1, 1]; this.tri(q[0], q[1], q[2], t, o, null, null, null, [u[0], u[1], u[2]]).tri(q[0], q[2], q[3], t, o, null, null, null, [u[0], u[2], u[3]]); }
      return this;
    }
    // 위아래 굵기가 다른 통. jag: 위 테두리가 들쭉날쭉한 정도, bend: 휘어짐
    tube(x, y, z, r0, r1, h, n, col, o?) {
      o = o || {}; const T = turn(o), at = (r, a, t, k?) => { const j = o.jag && k ? 1 - o.jag * (k % 2) : 1, q = T([Math.sin(a) * r * j + (o.bend || 0) * t * t, t * h - (o.jag && k % 2 ? 0 : 0), Math.cos(a) * r * j]); return [q[0] + x, q[1] + y, q[2] + z]; }, seg = o.seg || 1, tw = R() * 6;
      for (let s = 0; s < seg; s++) for (let i = 0; i < n; i++) { const a = tw + i / n * 6.2832, b = tw + (i + 1) / n * 6.2832, t0 = s / seg, t1 = (s + 1) / seg, R0 = mix(r0, r1, t0), R1 = mix(r0, r1, t1), t = this.tone(col, o.j), ao = [mix(o.ao0 === undefined ? 1 : o.ao0, 1, t0), mix(o.ao0 === undefined ? 1 : o.ao0, 1, t1)], A = at(R0, a, t0), C = at(R0, b, t0), D = at(R1, b, t1), E = at(R1, a, t1); this.tri(A, C, D, t, o, null, null, null, [ao[0], ao[0], ao[1]]); if (R1 > 0.001) this.tri(A, D, E, t, o, null, null, null, [ao[0], ao[1], ao[1]]); }
      if (o.cap) for (let i = 0; i < n; i++) { const a = tw + i / n * 6.2832, b = tw + (i + 1) / n * 6.2832; this.tri(at(r1, a, 1), at(r1, b, 1), at(0, 0, 1), o.capCol || this.tone(col, o.j), o); }
      return this;
    }
    // 울퉁불퉁한 덩어리. round: 법선을 둥글게 (잎 뭉치), shards: 겉에 솟은 잎 조각 수
    blob(x, y, z, rx, ry, rz, col, o) {
      o = o || {}; const T = turn(o), list = ICO[o.sub === undefined ? 1 : o.sub], seed = R() * 99, rough = o.rough === undefined ? 0.16 : o.rough, core = o.core || [x, y - ry * 0.4, z], base = o.base === undefined ? 0.45 : o.base;
      const push = (d) => { const k = 1 + (F.noise(d[0] * 1.7 + seed, d[1] * 1.7 + d[2] * 2.3 + seed) - 0.5) * 2 * rough, q = T([d[0] * rx * k, d[1] * ry * k, d[2] * rz * k]); return [q[0] + x, q[1] + y, q[2] + z]; };
      const nor = (p, d) => { const a = unit(sub(p, core)), b = T(d); return unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); }, lit = (d) => mix(base, 1, S01(-0.9, 0.75, d[1]));
      for (const f of list) { const p = f.map(push), t = this.tone(o.tip ? col.map((c, i) => mix(c, o.tip[i], S01(-0.2, 1, (f[0][1] + f[1][1] + f[2][1]) / 3))) : col, o.j); if (o.round) this.tri(p[0], p[1], p[2], t, o, nor(p[0], f[0]), nor(p[1], f[1]), nor(p[2], f[2]), f.map(lit)); else this.tri(p[0], p[1], p[2], t, o, null, null, null, f.map(lit)); }
      for (let i = 0; i < (o.shards || 0); i++) { const d = unit([rr(-1, 1), rr(-0.7, 1), rr(-1, 1)]), p = push(d), n = nor(p, d), s = (o.leafSize || 0.3) * rr(0.7, 1.4), a = unit(cross(n, [rr(-1, 1), rr(-1, 1), rr(-1, 1)])), b = cross(n, a), q = (u, w, e) => [p[0] + a[0] * u * s + b[0] * w * s + n[0] * e * s, p[1] + a[1] * u * s + b[1] * w * s + n[1] * e * s, p[2] + a[2] * u * s + b[2] * w * s + n[2] * e * s], t = this.tone(o.tip && d[1] > 0 ? o.tip : col, 0.2), l = lit(d); this.tri(q(-0.7, -0.4, -0.1), q(0.7, -0.4, -0.1), q(0, 0.9, 0.75), t, o, n, n, n, [l, l, l]).tri(q(0.7, -0.4, -0.1), q(-0.7, -0.4, -0.1), q(0, 0.9, 0.75), t, o, n, n, n, [l, l, l]); }
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry(), f = (k, a, n, norm?) => g.setAttribute(k, new THREE.BufferAttribute(a, n, !!norm));
      f('position', new Float32Array(this.p), 3); f('normal', new Float32Array(this.n), 3); f('aC', new Uint8Array(this.c), 4, true); f('aK', new Uint8Array(this.k), 2, true); g.setIndex(Array.from({ length: this.p.length / 3 }, (_, i) => i));
      return g;
    }
  }
  // 주인공을 가릴 때만 비치는 재질로 바꾼다: 버리는 픽셀이 있는 재질은 폰의 그래픽 칩에서 더 비싸다
  const SEEN = new Map(); land.see = (m, on) => { if (on === !!m.userData.see) return; if (!SEEN.has(m.material) && on) { const a = m.material, b = a.clone(); b.defines = { ...a.defines, SEE: 1 }; b.uniforms = a.uniforms; SEEN.set(a, b); m.userData.plain = a; } m.userData.see = on; m.material = on ? SEEN.get(m.userData.plain) || SEEN.get(m.material) : m.userData.plain; };
  land.G = G; land.seed = (n) => { R = F.rng(n); };
  const C = land.C = { bark: [0.15, 0.09, 0.055], pale: [0.62, 0.58, 0.5], pine: [0.045, 0.115, 0.05], pineTip: [0.12, 0.2, 0.06], oak: [0.095, 0.165, 0.035], oakTip: [0.27, 0.29, 0.06], birch: [0.27, 0.27, 0.05], birchTip: [0.55, 0.40, 0.07], gold: [0.62, 0.33, 0.045], goldTip: [1.0, 0.66, 0.13], stone: [0.36, 0.335, 0.3], dark: [0.2, 0.19, 0.185], moss: [0.14, 0.2, 0.05], wood: [0.33, 0.19, 0.095], plank: [0.42, 0.27, 0.14], cloth: [0.55, 0.1, 0.06], cream: [0.78, 0.66, 0.46], brass: [0.8, 0.5, 0.16], blue: [0.18, 0.62, 1.0], ember: [1.0, 0.45, 0.1] };

  /* ============================================================ 땅 지도: 길 · 그림자 · 높이 · 풀 ============================================================ */
  function makeMap() {
    const N = MW * MH, px = new Uint8Array(N * 4), lit = new Float32Array(N).fill(1), shade = (x, z, r, k) => {
      const i0 = Math.max(0, Math.floor(x - r - B.x0)), i1 = Math.min(MW - 1, Math.ceil(x + r - B.x0)), j0 = Math.max(0, Math.floor(z - r - B.z0)), j1 = Math.min(MH - 1, Math.ceil(z + r - B.z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i + 0.5 + B.x0 - x, j + 0.5 + B.z0 - z) / r; if (d < 1) { const v = 1 - k * (1 - d * d) * Math.min(1, (1 - d) * 3); lit[j * MW + i] = Math.min(lit[j * MW + i] * (0.4 + 0.6 * v), v); } }
    };
    const long = (x, z, h, trunk, crown, k) => { const L = h * 1.9; for (let t = 0; t < L * 0.55; t += 0.6) shade(x + CAST[0] * t, z + CAST[1] * t, trunk + 0.55, 0.72 * k); for (let t = L * 0.42; t < L; t += 0.8) { const u = (t / L - 0.71) / 0.29; shade(x + CAST[0] * t, z + CAST[1] * t, Math.max(0.8, crown * Math.sqrt(Math.max(0, 1 - u * u))), 0.8 * k); } shade(x, z, trunk * 2 + 1.2, 0.6); };
    const { trees, rocks } = F.scenery();
    for (const t of trees) if (F.edge(t.x, t.z) < 16 && !covered(t)) long(t.x, t.z, (t.kind === 'pine' ? 10.5 : 7.5) * t.s, 0.3 * t.s, (t.kind === 'pine' ? 1.7 : 2.5) * t.s, 1);
    for (const r of rocks) { shade(r.x, r.z, r.s * 1.7, 0.6); shade(r.x + CAST[0] * r.s * 1.3, r.z + CAST[1] * r.s * 1.3, r.s * 1.2, 0.75); }
    for (const t of F.TRADERS) {
      shade(t.cx, t.cz, 3.4, .57);
      for (let d = 1; d < 6; d++) shade(t.cx + CAST[0]*d, t.cz + CAST[1]*d, 2.65, .33);
    }
    long(F.TREE.x, F.TREE.z, 24, 2.4, 9.5, 0.9); long(F.TOWER.x, F.TOWER.z, 17, 2.6, 2.8, 1);
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const x = B.x0 + i + 0.5, z = B.z0 + j + 0.5, k = j * MW + i, d = F.edge(x, z), y = d > 40 ? 12 : F.groundY(x, z), home = Math.hypot(x, z), stream = F.streamD(x, z), lake = F.lakeAt(x, z);
      let path = d > 6 ? 0 : S01(2.6, 0.9, F.pathD(x, z)); if (home < 34) path = Math.max(path, S01(9, 5, Math.abs(home - 6)) * 0.62, S01(13, 6, Math.hypot(x - 8, z - 10)) * 0.8);
      if (z > 29 && z < 47) for (const t of F.TRADERS) {
        path = Math.max(path, S01(4.5, 2.6, Math.hypot(x - t.cx, z - t.cz)),
          S01(3.7, 1.9, Math.hypot(x - t.x, z - t.z)), S01(2.4, 1.1, F.toLine([[2,36],[t.x,t.z]], x, z)));
      }
      for (const s of F.SPOTS) path = Math.max(path, S01(s.r * 0.75, s.r * 0.2, Math.hypot(x - s.x, z - s.z)) * (s.id === 'ring' ? 0.75 : 0.55));
      let g = (1 - path * 1.25) * S01(11, 5, d) * S01(1.6, 3.2, stream) * (lake > 0.1 ? S01(1, -1.5, d) : 1) * mix(0.55, 1, S01(26, 44, home)); if (y < -0.1) g = 0;
      px[k * 4] = 255 * path; px[k * 4 + 1] = 255 * lit[k]; px[k * 4 + 2] = 255 * clamp((y + LOW) / TALL, 0, 1); px[k * 4 + 3] = 255 * clamp(g, 0, 1);
    }
    const t = new THREE.DataTexture(px, MW, MH, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  function makeNoise() {
    const N = 128, px = new Uint8Array(N * N * 4), oct = (n) => { const g = Array.from({ length: n * n }, () => R()); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p, r) => g[(r % n) * n + p % n]; return mix(mix(q(i, j), q(i + 1, j), s), mix(q(i, j + 1), q(i + 1, j + 1), s), t); }; };
    const fbm = (n, k) => { const o = Array.from({ length: k }, (_, i) => oct(n << i)); return (u, v) => { let s = 0, w = 0, a = 1; for (const f of o) { s += f(u, v) * a; w += a; a *= 0.55; } return s / w; }; }, a = fbm(4, 4), b = fbm(3, 5), c = fbm(16, 3), d = fbm(8, 3);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, k = (j * N + i) * 4, e = (x) => clamp((x - 0.5) * 1.7 + 0.5, 0, 1); px[k] = 255 * e(a(u, v)); px[k + 1] = 255 * e(b(u, v)); px[k + 2] = 255 * e(c(u, v)); px[k + 3] = 255 * (1 - Math.abs(e(d(u, v)) * 2 - 1)); }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  const GRASS_TONE = `
    vec3 grassTone(vec2 p) {
      vec4 a = texture2D(uNoise, p * 0.017), b = texture2D(uNoise, p * 0.071 + 0.3);
      vec3 c = mix(vec3(0.05, 0.12, 0.028), vec3(0.125, 0.185, 0.032), smoothstep(0.3, 0.7, a.r));
      ${F.forestEnabled ? `
        float grove = smoothstep(61.0,78.0,-p.x) * smoothstep(218.0,229.0,p.y) * (1.0-smoothstep(284.0,294.0,p.y));
        c = mix(c, vec3(.33,.165,.032), grove * smoothstep(.21,.84,b.r * .56 + a.b * .44));` : ''}
      return season(mix(c, vec3(0.30, 0.215, 0.05), smoothstep(0.56, 0.88, a.g * 0.65 + b.r * 0.45) * 0.7), 0.35 + 0.5 * smoothstep(0.35, 0.65, b.g)); }`;
  // 땅: 칸(CELL)마다 메시 하나. 화면 밖의 칸은 그리지 않는다
  function makeGround(group) {
    const relief: number[] = land.relief = [];
    const mat = new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: `varying vec3 vW, vN; void main() { vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, fragmentShader: `
      ${SCENERY} ${SPELL} ${GRASS_TONE} ${WET} ${DUG} varying vec3 vW, vN;
      void main() {
        float low = dugBase(vW.y); vec4 m = texture2D(uMap, mapUv(vW.xz)), a = texture2D(uNoise, vW.xz * 0.055), b = texture2D(uNoise, vW.xz * 0.23), e = texture2D(uNoise, vW.xz * 0.9);
        vec3 face = normalize(cross(dFdx(vW), dFdy(vW))), n = normalize(mix(vN, face, smoothstep(0.98, 0.86, vN.y) * dugFacet()));
        vec3 g = grassTone(vW.xz) * (0.66 + 0.5 * e.b) * (0.86 + 0.28 * b.b);
        float path = smoothstep(0.34, 0.58, m.r + (b.r - 0.5) * 0.42 + (e.b - 0.5) * 0.18); vec3 dirt = mix(vec3(0.21, 0.135, 0.072), vec3(0.33, 0.225, 0.125), a.r * 0.6 + b.r * 0.4) * (0.84 + 0.32 * e.b); { vec2 u = vW.xz * 2.6, f; vec2 id = floor(u); f = fract(u) - 0.5; vec4 h = texture2D(uNoise, (id + 0.5) * 0.1372); vec2 o2 = (h.rg - 0.5) * 0.6; float r = length((f - o2) * vec2(1.0, 0.8 + h.b * 0.6)), sz = 0.05 + 0.2 * smoothstep(0.55, 0.9, h.b), peb = smoothstep(sz, sz * 0.72, r); dirt = mix(dirt * (1.0 - 0.35 * smoothstep(sz * 1.7, sz, r)), vec3(0.36, 0.32, 0.27) * (0.65 + 0.6 * h.a) * (0.75 + 0.6 * smoothstep(-0.12, 0.12, dot(f - o2, normalize(S.xz)))), peb * smoothstep(34.0, 12.0, length(vW - cameraPosition))); }
        dirt = mix(dirt, vec3(0.50, 0.58, 0.68), uLand.w * 0.42 * smoothstep(0.35, 0.6, b.g)); vec3 c = mix(g, dirt, path);
        float steep = smoothstep(0.82, 0.6, vN.y + (b.r - 0.5) * 0.3); vec3 rock = mix(vec3(0.25, 0.225, 0.2), vec3(0.42, 0.36, 0.29), smoothstep(0.35, 0.65, texture2D(uNoise, vec2(vW.x + vW.z, vW.y * 3.2) * 0.03).r)) * (0.65 + 0.7 * b.b); c = mix(c, rock, steep);
        c = mix(c, vec3(0.36, 0.285, 0.17) * (0.8 + 0.4 * e.b), smoothstep(0.12, -0.12, low) * (1.0 - steep)); c *= mix(1.0, 0.45, smoothstep(-0.2, -0.5, low)); c = dugSoil(c, vW.xz, path); // 물가의 모래와 젖은 바닥, 파인 자리의 흙
        float eye = length(vW - cameraPosition), wet = max(wetAt(vW.xz) * smoothstep(0.7, 0.9, n.y), dugWet()); vec4 mud = vec4(c, 0.0); if (wet > 0.004) mud = wetGround(c, vW.xz, eye, wet); c = mud.rgb;
        float sun = pow(max(0.0, dot(n, S)), 0.62) * m.g * cloudShade(vW.xz);
        vec3 o = c * (mix(vec3(0.17, 0.14, 0.12), vec3(0.24, 0.33, 0.56), n.y * 0.5 + 0.5) * (0.5 + 0.5 * m.g) + SUNC * sun * 0.86 + spell(vW, n) * 1.5);
        o = fieldPaint(o, vW, path, steep, eye);
        if (mud.a > 0.0) { vec3 d = (vW - cameraPosition) / eye, q = reflect(d, normalize(vec3((b.r - 0.5) * 0.10, 1.0, (b.g - 0.5) * 0.10))); q.y = abs(q.y); float up = 1.0 - max(0.0, -d.y); o = mix(o, skyAt(q), mud.a * (0.22 + 0.78 * up * up * up)) + dull(vec3(0.55, 0.60, 0.66)) * ripples(vW.xz, eye) * 0.55; }
        gl_FragColor = vec4(air(o, vW), 1.0);${OUT}
      }` });
    const Q = 2, H = F.CELL / Q, tiles = new Map(), point = land.groundPoint = (x, z) => { const y = F.groundY(x, z); return [...unit([F.groundY(x - 1, z) - F.groundY(x + 1, z), 2, F.groundY(x, z - 1) - F.groundY(x, z + 1)]), y]; }; // 2 m마다 한 점
    // 파인 땅: 같은 칠에 흙을 더한 재질, 그리고 파인 8 m 묶음만큼 본디 메시를 비우는 일
    land.dugMaterial = () => new THREE.ShaderMaterial({ defines: { DUG: 1 }, uniforms: mat.uniforms, fragmentShader: mat.fragmentShader, vertexShader: 'attribute vec4 aSoil; attribute vec2 aMark; attribute float aLow; varying vec4 vSoil; varying vec2 vMark; varying float vLow; ' + mat.vertexShader.replace('vN = normal;', 'vN = normal; vSoil = aSoil; vMark = aMark; vLow = aLow;') });
    land.hole = (cx, cz, on) => { const x = cx * 8 - B.x0, z = cz * 8 - B.z0, a = Math.floor(x / F.CELL), b = Math.floor(z / F.CELL), idx = tiles.get(a + ',' + b); if (!idx) return; const i0 = (x - a * F.CELL) / Q, j0 = (z - b * F.CELL) / Q; for (let j = j0; j < j0 + 8 / Q; j++) for (let i = i0; i < i0 + 8 / Q; i++) { const p = j * (H + 1) + i; [p, p + H + 1, p + 1, p + 1, p + H + 1, p + H + 2].forEach((v, k) => { idx.array[(j * H + i) * 6 + k] = on ? 0 : v; }); } idx.needsUpdate = true; };
    for (let cz = B.z0; cz < B.z1; cz += F.CELL) for (let cx = B.x0; cx < B.x1; cx += F.CELL) {
      let least = 1e9; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) least = Math.min(least, F.edge(cx + a * 10, cz + b * 10)); if (least > 52) continue;
      const pos = new Float32Array((H + 1) * (H + 1) * 3), nor = new Float32Array(pos.length), idx = [];
      for (let j = 0; j <= H; j++) for (let i = 0; i <= H; i++) { const x = cx + i * Q, z = cz + j * Q, k = (j * (H + 1) + i) * 3, q = point(x, z), y = q[3], n = q.slice(0, 3); pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; nor.set(n, k); if (F.basePoint(x, z, y)) relief.push(x, z, pos[k + 1]);
        if (i < H && j < H) { const a = j * (H + 1) + i; idx.push(a, a + H + 1, a + 1, a + 1, a + H + 1, a + H + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); tiles.set((cx - B.x0) / F.CELL + ',' + (cz - B.z0) / F.CELL, g.index); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 0.5; group.add(m); // 풀·나무·주인공 뒤에 그려, 가려질 땅을 칠하지 않는다
    }
  }
  /* ---------------- 하늘·먼 산·물 ---------------- */
  function makeSky(group) {
    const at = 'vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww;';
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uni(), vertexShader: `varying vec3 vD; void main() { vD = position; ${at} }`, fragmentShader: `
      ${SCENERY} varying vec3 vD;
      void main() {
        vec3 d = normalize(vD), c = skyAt(d); float s = max(dot(d, S), 0.0), h = max(d.y, 0.0);
        vec2 p = d.xz / (d.y + 0.16); vec4 a = texture2D(uNoise, p * 0.085 + uTime * 0.0009), b = texture2D(uNoise, p * vec2(0.21, 0.27) - uTime * 0.0014);
        float k = smoothstep(0.47, 0.8, a.g * 0.72 + b.r * 0.36) * smoothstep(0.015, 0.16, d.y), top = smoothstep(0.4, 0.95, a.g * 0.6 + b.b * 0.5);
        vec3 lit = mix(vec3(0.40, 0.31, 0.40), vec3(1.7, 0.78, 0.33), pow(s, 2.0) * 0.8 + 0.14 + top * 0.22); c = mix(c, dull(lit), k * 0.8);
        c += vec3(1.0, 0.56, 0.22) * (pow(s, 26.0) * 0.4 + pow(s, 260.0) * 1.3) * (1.0 - k * 0.4) * (1.0 - veil()) + vec3(7.0, 4.6, 2.3) * smoothstep(0.99925, 0.99965, s) * (1.0 - k * 0.6) * (1.0 - veil());
        gl_FragColor = vec4(sunsetPaint(c, d), 1.0);${OUT}
      }` })); sky.frustumCulled = false; sky.renderOrder = 1; group.add(sky);
    // 먼 산 세 겹: 뒤로 갈수록 높고 하늘에 가깝다
    const pos = [], col = [], idx = [];
    [[290, 62, 96, 0.8, 11], [276, 40, 80, 0.62, 47], [262, 23, 72, 0.44, 83]].forEach(([r, tall, n, far, sd]) => {
      const at0 = pos.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, u = i % n, q = Math.abs(F.noise(u * 0.31 + sd, sd) - 0.5) * 2, h = tall * (0.32 + 0.5 * F.noise(u * 0.15 + sd, 7.7) + 0.55 * (1 - q) * F.noise(u * 0.07 + sd, 3.1)) + (F.noise(u * 1.3 + sd, 1) - 0.5) * tall * 0.2; pos.push(Math.sin(a) * r, -26, Math.cos(a) * r, Math.sin(a) * r, h, Math.cos(a) * r); col.push(far, 0, far, h / tall); if (i < n) { const k = at0 + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(col, 2)); g.setIndex(idx);
    const far = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, uniforms: uni(), vertexShader: `attribute vec2 aF; varying vec2 vF; varying vec3 vD; void main() { vF = aF; vD = position; vec3 q = position; q.y -= cameraPosition.y * 0.6; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * q, 1.0); gl_Position = p.xyww; }`, fragmentShader: `
      ${SCENERY} uniform float uRidge; varying vec2 vF; varying vec3 vD;
      void main() { vec3 d = normalize(vD); float a = atan(d.x, d.z), n = texture2D(uNoise, vec2(a * 2.4, vD.y * 0.008 + a)).r, snow = smoothstep(0.66, 0.8, vF.y + (n - 0.5) * 0.5) * step(0.7, vF.x), l = 0.62 + 0.7 * n;
        vec3 c = mix(vec3(0.13, 0.17, 0.16), vec3(0.23, 0.27, 0.36), vF.x) * l; c = mix(c, vec3(1.05, 0.86, 0.72) * l, snow * 0.75); vec3 s = skyAt(normalize(vec3(d.x, 0.05, d.z)));
        vec3 ridge = mix(c, s, clamp(vF.x * 0.82 + smoothstep(26.0, -6.0, vD.y) * 0.45, 0.0, 0.97));
        vec3 dusk = mix(vec3(0.069,0.056,0.125), vec3(0.57,0.20,0.25), vF.x);
        if (uRidge > 0.0) {
          // 호수 너머에 떨어져 있는 침엽수 두 줄. 하늘에 고정된 각도 격자.
          float az = floor(a * 460.0) / 460.0;
          float depth = floor(d.y * 460.0) / 460.0;
          float hill = texture2D(uNoise, vec2(az * .34, .78)).r;
          float y = depth - .094 * hill;
          for (int j = 0; j < 2; j++) {
            float x = az * (103.0 - float(j) * 28.0);
            float h = .011 + .032 * dab(vec2(floor(x),float(j))).g;
            float tree = h * (1.0 - abs(fract(x) - .5) * 2.0);
            float row = step(y + .037 * float(j),tree);
            vec3 ink = mix(vec3(.147,.093,.184),vec3(.058,.061,.111),float(j));
            dusk = mix(dusk, ink, uRidge * row * (.64 + .14 * float(j)));
          }
        }
        gl_FragColor = vec4(mix(ridge, dusk * (0.75 + 0.2 * floor(n * 3.0)), 0.95 * uMeadow * meadowFair()), 1.0);${OUT} }` })); far.frustumCulled = false; far.renderOrder = 1.5; group.add(far);
  }
  function makeWater(group) {
    const g = new THREE.PlaneGeometry(MW, MH).rotateX(-Math.PI / 2).translate((B.x0 + B.x1) / 2, F.WATER, (B.z0 + B.z1) / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: uni(), vertexShader: 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: `
      ${SCENERY} ${SPELL} varying vec3 vW;
      void main() {
        vec3 v = vW - cameraPosition; float l = length(v); v /= l; vec4 a = texture2D(uNoise, vW.xz * 0.06 + uTime * vec2(0.012, 0.007)), b = texture2D(uNoise, vW.xz * 0.19 - uTime * vec2(0.009, 0.02)); float depth = clamp((F_LOW - texture2D(uMap, mapUv(vW.xz)).b * F_TALL), 0.0, 3.0) + ${F.WATER.toFixed(2)};
        vec2 w = (vec2(a.r + b.g, a.g + b.r) - 1.0) * 0.16 / (1.0 + l * 0.02) * (1.0 - uLand.w); vec3 n = normalize(vec3(w.x, 1.0, w.y)), r = reflect(v, n); r.y = abs(r.y); float fr = 0.05 + 0.95 * pow(1.0 - max(0.0, -dot(v, n)), 4.0);
        vec3 c = mix(mix(vec3(0.13, 0.17, 0.11), vec3(0.02, 0.075, 0.085), smoothstep(0.0, 1.6, depth)), skyAt(r) * 0.92, clamp(fr, 0.0, 0.9)); float s = max(0.0, dot(r, S)); c += vec3(1.0, 0.68, 0.34) * (pow(s, 260.0) * 9.0 + pow(s, 26.0) * 0.45) * (1.0 - veil());
        c = brookPaint(c, vW, l);
        float foam = smoothstep(0.24, 0.05, depth + (b.r - 0.5) * 0.3) * step(0.0, depth); c = mix(c, vec3(0.85, 0.82, 0.74), foam * 0.45); if (uLand.w > 0.0) { vec4 h = texture2D(uNoise, vW.xz * 0.11), q = texture2D(uNoise, vW.xz * 0.43); float crack = smoothstep(0.03, 0.0, abs(h.g - 0.5)) + 0.5 * smoothstep(0.03, 0.0, abs(q.b - 0.5)); c = mix(c, mix(mix(vec3(0.17, 0.34, 0.45), vec3(0.44, 0.60, 0.70), q.r), skyAt(r), 0.25 + 0.5 * fr) + crack * 0.16, uLand.w * 0.94); } c += spell(vW, n) * 0.4;
        gl_FragColor = vec4(air(c, vW), smoothstep(-0.02, 0.1, depth) * max(uLand.w, mix(0.72, 0.97, clamp(fr + depth * 0.5, 0.0, 1.0))));${OUT}
      }`.replace('F_LOW', LOW.toFixed(1)).replace('F_TALL', TALL.toFixed(1)) })); m.renderOrder = 1.8; m.frustumCulled = false; group.add(m);
  }

  /* ============================================================ 나무·덤불·바위 ============================================================ */
  const leaf = (o) => ({ leaf: 0.5, round: 1, ...o });
  const SHAPES = {
    oak() { const g = new G(); g.tube(0, 0, 0, 0.42, 0.2, 3.4, 7, C.bark, { ao0: 0.4, seg: 2, bend: 0.15 }); g.tube(0.1, 2.3, 0, 0.16, 0.07, 1.9, 5, C.bark, { rz: -0.8 }); g.tube(0, 2.1, 0.1, 0.15, 0.06, 1.9, 5, C.bark, { rx: 0.9 }); const o = (a?) => leaf({ tip: C.oakTip, shards: 26, leafSize: 0.34, core: [0, 3.6, 0], ...a }); g.blob(0.1, 5.4, 0, 2.1, 1.7, 2.0, C.oak, o()); g.blob(1.45, 4.3, 0.3, 1.45, 1.15, 1.4, C.oak, o()); g.blob(-1.35, 4.5, 0.55, 1.45, 1.2, 1.35, C.oak, o()); g.blob(0.15, 4.2, -1.4, 1.5, 1.15, 1.3, C.oak, o()); g.blob(0.2, 3.9, 1.6, 1.3, 1.0, 1.2, C.oak, o({ base: 0.3 })); return g; },
    oakFar() { const g = new G(); g.tube(0, 0, 0, 0.42, 0.2, 3.4, 4, C.bark, { ao0: 0.4 }); g.blob(0.1, 5.3, 0, 2.2, 1.8, 2.1, C.oak, leaf({ tip: C.oakTip, sub: 0, core: [0, 3.6, 0] })); g.blob(0.1, 4.2, 0.1, 2.6, 1.15, 2.4, C.oak, leaf({ sub: 0, core: [0, 3.6, 0], base: 0.3 })); return g; },
    pine() { const g = new G(); g.tube(0, 0, 0, 0.32, 0.08, 9.4, 6, C.bark, { ao0: 0.35 }); for (let i = 0; i < 7; i++) { const t = i / 6, r = mix(2.35, 0.55, Math.pow(t, 0.85)), y = mix(1.5, 8.6, t), h = mix(2.5, 1.9, t), n = 11, tw = i * 0.7; for (let k = 0; k < n; k++) { const a = tw + k / n * 6.2832, b = tw + (k + 0.5) / n * 6.2832, c = tw + (k + 1) / n * 6.2832, l = r * rr(0.86, 1.12), P = (q, u, w) => [Math.sin(q) * u, y + w, Math.cos(q) * u], tip = P(b, l, -0.35 - 0.1 * r), nn = (q, u) => unit([Math.sin(q), u, Math.cos(q)]); g.tri(P(a, l * 0.62, 0.05), tip, P(b, 0.03, h), g.tone(C.pineTip, 0.2), leaf({}), nn(a, 0.35), nn(b, 0.55), nn(b, 1.2), [0.6, 1, 0.55]).tri(tip, P(c, l * 0.62, 0.05), P(b, 0.03, h), g.tone(C.pine, 0.2), leaf({}), nn(b, 0.55), nn(c, 0.35), nn(b, 1.2), [1, 0.6, 0.55]).tri(P(a, l * 0.62, 0.05), P(c, l * 0.62, 0.05), tip, g.tone(C.pine, 0.1).map(x => x * 0.55), leaf({}), [0, -1, 0], [0, -1, 0], [0, -1, 0], [0.2, 0.2, 0.5]); } } return g; },
    pineFar() { const g = new G(); g.tube(0, 0, 0, 0.3, 0.15, 2.2, 3, C.bark, { ao0: 0.4 }); for (let i = 0; i < 4; i++) { const t = i / 3; g.tube(0, mix(1.4, 7.4, t), 0, mix(2.2, 0.8, t), 0, mix(3.4, 2.4, t), 6, i % 2 ? C.pine : C.pine.map((x, k) => mix(x, C.pineTip[k], 0.45)), { leaf: 0.5, ao0: 0.75 }); } return g; },
    birch() { const g = new G(); for (let i = 0; i < 6; i++) { g.tube(0.02 * i, i * 1.05, 0, 0.17 - i * 0.02, 0.15 - i * 0.02, 1.05, 6, C.pale, { ao0: i ? 0.95 : 0.4, j: 0.1 }); g.box(0.02 * i + 0.09, i * 1.05 + 0.5, 0.08, 0.07, 0.035, 0.07, C.dark); } const o = (a?) => leaf({ tip: C.birchTip, shards: 34, leafSize: 0.24, core: [0, 4.4, 0], leaf: 0.75, ...a }); g.blob(0.1, 6.6, 0, 1.15, 1.35, 1.1, C.birch, o()); g.blob(0.7, 5.2, 0.35, 1.0, 0.95, 0.95, C.birch, o()); g.blob(-0.65, 5.4, -0.2, 1.05, 0.95, 1, C.birch, o()); g.blob(0.05, 4.4, 0.5, 0.95, 0.75, 0.85, C.birch, o({ base: 0.35 })); return g; },
    birchFar() { const g = new G(); g.tube(0, 0, 0, 0.17, 0.1, 4.6, 4, C.pale, { ao0: 0.5 }); g.blob(0, 5.7, 0, 1.4, 1.9, 1.35, C.birch, leaf({ tip: C.birchTip, sub: 0, core: [0, 4.4, 0] })); return g; },
    bush() { const g = new G(), o = (a?) => leaf({ tip: C.oakTip, shards: 30, leafSize: 0.24, leaf: 0.35, core: [0, 0, 0], base: 0.25, sub: 0, ...a }); g.blob(0, 0.42, 0, 0.8, 0.62, 0.72, C.oak, o()); g.blob(0.6, 0.3, 0.2, 0.5, 0.42, 0.48, C.oak, o()); return g; },
    fern() { const g = new G(); for (let i = 0; i < 9; i++) { const a = i * 0.7 + rr(-0.2, 0.2), l = rr(0.7, 1.05), s = Math.sin(a), c = Math.cos(a), P = (t, w) => [s * l * t + c * w, Math.sin(t * 2.4) * 0.52, c * l * t - s * w], n = unit([s * 0.4, 1, c * 0.4]), t = g.tone(i % 3 ? [0.10, 0.2, 0.04] : [0.42, 0.24, 0.05], 0.2), o = { leaf: 0.4 }; for (const [p, q, r2, ao] of [[P(0, 0.02), P(0.5, 0.15), P(0.5, -0.15), [0.3, 0.9, 0.9]], [P(0.5, -0.15), P(0.5, 0.15), P(1, 0), [0.9, 0.9, 1]]]) { g.tri(p, q, r2, t, o, n, n, n, ao).tri(q, p, r2, t, o, n, n, n, [ao[1], ao[0], ao[2]]); } } return g; },
    rock() { const g = new G(); g.blob(0, 0.32, 0, 0.98, 0.66, 0.86, C.stone, { rough: 0.32, base: 0.45, j: 0.1 }); return g; },
    slabrock() { const g = new G(); g.blob(0, 0.4, 0, 0.82, 0.86, 0.72, C.stone, { rough: 0.4, base: 0.4, j: 0.1 }); g.blob(0.62, 0.16, 0.4, 0.4, 0.3, 0.36, C.stone, { rough: 0.3, sub: 0 }); return g; },
    // 눈앞에 심는 풀 한 포기: 이파리 일곱. 높이는 셰이더가 정한다
  };
  // 눈에 보이는 것만 골라 묶음에 싣는다
  // 4종의 잎과 4종의 솔가지. 픽셀 단위로 색 단계와 가장자리를 미리 찍어 둔다.
  // 매 프레임 카메라 좌표에서 노이즈를 만들면 걸을 때 나뭇잎이 끓어 보인다.
  function leafAtlas() {
    const r = F.rng(34771), N = 48, width = 8 * N;
    const pixels = new Uint8Array(width * N * 4);
    for (let tile = 0; tile < 8; tile++) {
      const pine = tile >= 4;
      function tuft(x: number, y: number, w: number, h: number, light: number) {
        for (let j = Math.floor(y - h); j <= y + h; j++) {
          for (let i = Math.floor(x - w); i <= x + w; i++) {
            if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
            const u = (i - x) / w, v = (j - y) / h, d = u * u + v * v;
            if (d > .76 + r() * .57) continue;
            const k = 4 * (i + tile * N + j * width);
            const ink = light + 27 * Math.floor(1.8 * v) - 20 * d + 26 * (r() - .5);
            pixels[k] = Math.max(1, Math.min(255, ink));
            pixels[k + 3] = 255;
          }
        }
      }
      function spray(x: number, y: number, w: number, h: number, light: number) {
        tuft(x, y, w, h, light);
        for (let i = 0; i < 17; i++) {
          const a = r() * 6.28, v = Math.sin(a), radius = .46 + r() * .75;
          tuft(x + w * Math.cos(a) * radius, y + h * v * radius,
            1 + r() * 2, .7 + r() * 2, light + v * 26 + 52 * (r() - .5));
        }
      }
      if (pine) {
        for (let row = 0; row < 6; row++) {
          const spread = 17 - row * 2.8;
          for (const side of [-1, 1]) {
            for (let i = 4; i >= 0; i--) {
              const d = i / 4;
              spray(24 + side * d * spread, 14 + row * 5.4 - d * (9 - row) + r() * 2,
                4 - d, 5 - d, 76 + row * 17 + r() * 45 - d * 14);
            }
          }
        }
      } else {
        tuft(24, 22, 16, 15, 88);
        for (let row = 0; row < 5; row++) {
          const spread = [10, 15, 15, 12, 7][row];
          for (let i = -2; i <= 2; i++) {
            const x = i * spread / 2 + (r() - .5) * 4;
            spray(24 + x, 9 + row * 6 + (r() - .5) * 5 - .006 * x * x,
              5 + r() * 3, 4 + r() * 3, 49 + row * 34 + r() * 42 - Math.abs(x) * 1.5);
          }
        }
      }
    }
    const atlas = new THREE.DataTexture(pixels, width, N);
    atlas.magFilter = THREE.NearestFilter;
    atlas.minFilter = THREE.NearestMipmapLinearFilter;
    atlas.generateMipmaps = true;
    atlas.needsUpdate = true;
    return atlas;
  }

  // 가지 끝은 3차원 위치에 고정하고 잎 뭉치만 카메라 쪽으로 연다.
  function groveTree(g: G, kind: string) {
    const pine = kind === 'pine', white = kind === 'birch';
    const r = F.rng(pine ? 722 : white ? 95 : 388);
    const bark = white ? [.55, .39, .24] : [.16, .062, .048];
    const clusters: number[][] = [];
    function limb(a: number[], b: number[], base: number, tip: number, sides = 4) {
      const ring = (p: number[], rad: number, i: number) => {
        const angle = i * 2 * Math.PI / sides;
        return [p[0] + Math.cos(angle) * rad, p[1], p[2] + Math.sin(angle) * rad];
      };
      for (let i = 0; i < sides; i++) {
        const lo = ring(a, base, i), hi = ring(b, tip, i);
        const lo2 = ring(a, base, i + 1), hi2 = ring(b, tip, i + 1);
        g.tri(lo, hi, hi2, bark, {}).tri(lo, hi2, lo2, bark, {});
      }
    }
    const fork = [pine ? 0 : .10, pine ? 3.25 : 2.15, -.04];
    limb([0, -.48, 0], fork, white ? .25 : .35, white ? .15 : .22, 7);
    limb(fork, [0, pine ? 9.4 : 6, 0], white ? .15 : .22, .045, 5);
    if (pine) {
      for (let row = 0; row < 5; row++) {
        const radius = 1.62 - row * .235, y = 2.28 + row * 1.42;
        clusters.push([0, y + .65, 0, 4.5 - row * .53, 3.5 - row * .15, .34 + row * .095]);
        for (let i = 0; i < 6; i++) {
          const a = 1.047 * i + row * 2.4;
          const x = radius * Math.cos(a), z = radius * Math.sin(a);
          clusters.push([x, y + r() * .55, z, 2.2 - row * .21, 1.44 + r() * .45, .64 + row * .074]);
        }
      }
      clusters.push([0, 9.31, 0, 1.86, 3.61, 1]);
    } else {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4, dist = (1.44 + r() * .92) * (white ? .73 : 1);
        const x = dist * Math.cos(a), z = dist * Math.sin(a);
        const h = 3.22 + r() * 1.47 + (white ? .75 : 0);
        const knuckle = [x * .67, h - .84, z * .47];
        limb(fork, knuckle, .148, .098);
        limb(knuckle, [x, h, z], .098, .05);
        clusters.push([x, h + .19, z, 2.54 + r(), 2 + r() * .72, .47 + r() * .25]);
        clusters.push([x * .62, h + 1.67, z * .65, 3.12, 2.86, .68 + r() * .26]);
      }
      clusters.push([0, white ? 7.17 : 6.52, 0, 3.4, 2.65, 1]);
    }
    return canopy(g, clusters, pine, white, r);
  }
  function canopy(g: G, clusters: number[][], pine: boolean, white: boolean, r: () => number) {
    const firstLeaf = g.p.length / 3;
    const frond = new Float32Array((g.p.length / 3 + 6 * clusters.length) * 4);
    let k = g.p.length / 3 * 4;
    const up = [0, 1, 0];
    for (const [x, y, z, w, h, level] of clusters) {
      const p = [x, y, z], tile = (pine ? 4 : 0) + Math.floor(r() * 4);
      const o = { leaf: pine ? .92 : white ? .6 : .35, ao: level, glow: tile / 8 };
      for (let i = 0; i < 2; i++) g.tri(p, p, p, [0, 0, 0], o, up, up, up);
      for (const [u, v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
        frond.set([(u - .5) * w, (v - .5) * h, u, v], k);
        k += 4;
      }
    }
    const geo = g.build();
    geo.setAttribute('aFrond', new THREE.BufferAttribute(frond, 4));
    // 각 잎 사각형의 두 번째 삼각형은 같은 위치·UV의 두 꼭짓점을 공유한다.
    if (IS_TOUCH) for (let i = firstLeaf; i < geo.index.count; i += 6) {
      geo.index.array[i + 3] = i;
      geo.index.array[i + 4] = i + 2;
    }
    return geo;
  }

  // 바깥 비탈에만 붙이는 절리와 잔디 턱. 원래 지면, 충돌, 물가, 그림자 지도는 유지한다.
  function escarpment(g: G) {
    const r = F.rng(2219), data: number[] = [];
    const stone = [.3, .2, .2];
    for (let j = 0; j < 28; j++) {
      const z = 59 + j * 3.55 + .6 * (r() - .5);
      for (let i = -22; i <= 22; i++) {
        const x = i * 3.55 + (j % 2) * 1.77 + .84 * (r() - .5);
        const d = F.edge(x, z);
        if (d < 3.2 || d > 30 || F.lakeAt(x, z) > .04) continue;
        const y = F.groundY(x, z);
        if (y < 1.3) continue;
        const hx = 1.53 + r() * 1.16, hz = 1.48 + r() * 1.34;
        const ring = [[-1,-.64],[-.57,-1],[.6,-1],[1,-.57],[1,.56],[.6,1],[-.69,1],[-1,.62]]
          .map(([u,v]) => [hx * u + .38 * (r() - .5), hz * v + .38 * (r() - .5)]);
        if (ring.some(([u,v]) => F.edge(x + u * 1.15, z + v * 1.15) < .65)) continue;
        const top = Math.round(y / 4.3) * 4.3 + 1.98 + r() * 2.11 - (d < 7 ? 1.8 : 0);
        const lean = (r() - .5) * .19;
        const tint = r();
        const at = (k: number, drop: number, scale: number) => {
          const [u,v] = ring[k % ring.length];
          return [x + u * scale, top - drop + u * lean, z + v * scale];
        };
        function face(a: number[], b: number[], c: number[]) {
          g.tri(a, b, c, stone, {});
          for (const p of [a, b, c]) data.push(top - p[1] + (p[0] - x) * lean, tint);
        }
        for (let k = 0; k < ring.length; k++) {
          const a = at(k, 0, 1), b = at(k + 1, 0, 1);
          const c = at(k, .48, .93), e = at(k + 1, .48, .93);
          const f = at(k, 11, 1.14), h = at(k + 1, 11, 1.14);
          face([x, top, z], b, a);
          face(a, b, c); face(b, e, c);
          face(c, e, f); face(e, h, f);
        }
      }
    }
    const geo = g.build();
    geo.setAttribute('aShelf', new THREE.Float32BufferAttribute(data, 2));
    return geo;
  }
  // 같은 메시 안에서 연속된 면을 작은 묶음으로 검사한다. 원래 순서를 유지하며
  // 보이는 묶음의 인덱스만 앞에 모은다. 카메라가 움직여도 목록이 같으면 전송하지 않는다.
  function visibleRanges(geo, stride: number) {
    const index = geo.index, full = index.array.slice(), xyz = geo.attributes.position;
    const spans = [];
    for (let first = 0; first < full.length; first += stride) {
      const end = Math.min(full.length, first + stride);
      const bounds = new THREE.Box3(), point = new THREE.Vector3();
      for (let i = first; i < end; i++) bounds.expandByPoint(point.fromBufferAttribute(xyz, full[i]));
      spans.push({ part: full.subarray(first, end), bounds, keep: true });
    }
    index.setUsage(THREE.DynamicDrawUsage);
    const box = new THREE.Box3();
    return (frustum, dy: number, pad: number) => {
      let dirty = false;
      for (const span of spans) {
        box.copy(span.bounds).expandByScalar(pad);
        box.min.y += dy; box.max.y += dy;
        const keep = !frustum || frustum.intersectsBox(box);
        if (keep !== span.keep) { span.keep = keep; dirty = true; }
      }
      if (!dirty) return;
      let count = 0;
      for (const span of spans) if (span.keep) {
        index.array.set(span.part, count);
        count += span.part.length;
      }
      geo.setDrawRange(0, count);
      if (count > 0) {
        index.clearUpdateRanges(); index.addUpdateRange(0, count); index.needsUpdate = true;
      }
    };
  }
  function makeRidge(kit, group, sets, count, phone) {
    const material = solidMat({ INST: 1, CANOPY: 1 });
    material.uniforms.uFronds = { value: leafAtlas() };
    for (const name of ['pine','oak','birch']) {
      const src = groveTree(new G(), name);
      const s = kit.inst(src, count(name), [['iP', 4], ['iR', 4]], material);
      for (const attr of ['aC','aK','aFrond']) s.g.setAttribute(attr, src.attributes[attr]);
      sets['grove' + name] = s;
      group.add(s.m);
    }
    const cliff = new THREE.Mesh(escarpment(new G()), new THREE.ShaderMaterial({
      uniforms: uni(),
      vertexShader: `
        attribute vec2 aShelf;
        varying vec2 vShelf;
        varying vec3 vPoint, vFace;
        uniform float uRidge;
        void main() {
          vShelf = aShelf; vFace = normal; vPoint = position;
          vPoint.y -= 12.0 * (1.0 - uRidge);
          gl_Position = projectionMatrix * viewMatrix * vec4(vPoint,1.0);
        }`,
      fragmentShader: `
        ${SCENERY} ${SPELL} ${CLIFF}
        void main() {
          gl_FragColor = vec4(air(cliffPaint(), vPoint),1.0);${OUT}
        }`
    }));
    group.add(cliff);
    // 큰나무의 줄기와 뿌리는 그대로 두고 원래 잎의 시작 인덱스까지만 그린다.
    const clusters: number[][] = [], r = F.rng(843);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4, y = 12 + i * .395 + r() * 1.2;
      const radius = (9.6 - .56 * (y - 12)) * (.68 + r() * .35);
      clusters.push([Math.cos(a) * radius,y,Math.sin(a) * radius,7 + r()*3,5 + r()*2,.54 + (y-12) * .038]);
    }
    const src = canopy(new G(), clusters, false, true, r);
    const gold = kit.inst(src, 1, [['iP', 4], ['iR', 4]], material);
    for (const attr of ['aC','aK','aFrond']) gold.g.setAttribute(attr, src.attributes[attr]);
    gold.a.iP.set([F.TREE.x,0,F.TREE.z,1]);
    gold.a.iR.set([1,0,.6,1]);
    gold.n = 1; gold.flush();
    group.add(gold.m);
    // 한 바위는 여덟 면 × 면당 다섯 삼각형. 셰이더의 높이 이동도 검사에 포함한다.
    return { cliff, crown: gold.m, clip: phone ? visibleRanges(cliff.geometry, 8 * 5 * 3) : null };
  }
  function makeWoods(kit, group, phone, goldTree, scenery) {
    const plain = solidMat({ INST: 1 }), mossy = solidMat({ INST: 1, MOSS: 1 }), sets = {}, set = (name, cap, mat?) => { const src = SHAPES[name]().build(), s = kit.inst(src, cap, [['iP', 4], ['iR', 4]], mat || plain); s.g.setAttribute('aC', src.attributes.aC); s.g.setAttribute('aK', src.attributes.aK); group.add(s.m); return sets[name] = s; };
    const { trees, rocks } = F.scenery(), n = (k) => trees.filter(t => t.kind === k).length;
    set('oak', 70); set('pine', 90); set('birch', 40); set('oakFar', n('oak')); set('pineFar', n('pine')); set('birchFar', n('birch')); set('bush', 150); set('fern', 170); set('rock', rocks.length, mossy); set('slabrock', rocks.length, mossy);
    const list = trees.map((t, i) => ({ x: t.x, y: t.y, z: t.z, s: t.s, c: Math.cos(t.ry), w: Math.sin(t.ry), v: ((i * 37) % 100) / 50 - 1, l: F.edge(t.x, t.z) > 4 ? 0.8 : 1, near: t.kind, far: t.kind + 'Far', lim: 235, r: 5 })).filter(t => !covered(t)); // 마탑이 선 자리의 나무는 그리지 않는다
    rocks.forEach((r, i) => list.push({ x: r.x, y: r.y, z: r.z, s: r.s, c: Math.cos(r.ry), w: Math.sin(r.ry), v: ((i * 53) % 100) / 100 - 0.5, l: 1, near: i % 2 ? 'rock' : 'slabrock', far: i % 2 ? 'rock' : 'slabrock', lim: 150, r: 2 }));
    R = F.rng(808); // 덤불과 고사리: 숲 가장자리와 나무 밑에 모여 난다. 부딪히지 않는다
    for (let i = 0; i < 5200; i++) { const x = rr(-90, 92), z = rr(24, 304), a = R(), d = F.edge(x, z); if (d > 4 || d > -0.6 && F.lakeAt(x, z) > 0.1 || F.pathD(x, z) < 2.6 || F.streamD(x, z) < 2.8 || F.SPOTS.some(s => Math.hypot(x - s.x, z - s.z) < s.r * 0.9)) continue; const wood = F.noise(x * 0.07 + 3, z * 0.07) > 0.56; if (a > (d > -7 ? 0.42 : wood ? 0.2 : 0.02)) continue; const k = R() < 0.42 ? 'bush' : 'fern', ry = R() * 6; list.push({ x, y: d > 0 ? F.groundY(x, z) - 0.1 : F.landBase(x, z), z, s: rr(0.7, 1.45), c: Math.cos(ry), w: Math.sin(ry), v: rr(-1, 1), l: 0.9, near: k, far: null, r: 1.5 }); }
    R = F.rng(909); // 골짜기의 덤불과 고사리. 물가에 고사리가 많다
    for (let i = 0; i < 4600; i++) { const x = rr(-90, 92), z = rr(304, 600), a = R(), d = F.edge(x, z), wet = F.streamD(x, z); if (d > 4 || d > -0.6 && F.lakeAt(x, z) > 0.1 || F.pathD(x, z) < 2.6 || wet < 2.8 || Math.abs(z - F.PASS.z) < 5 && Math.abs(x - F.PASS.x) < 16) continue; const wood = F.noise(x * 0.07 + 3, z * 0.07) > 0.56; if (a > (d > -7 ? 0.42 : wet < 8 ? 0.3 : wood ? 0.2 : 0.03)) continue; const k = R() < (wet < 8 ? 0.2 : 0.4) ? 'bush' : 'fern', ry = R() * 6; list.push({ x, y: d > 0 ? F.groundY(x, z) - 0.1 : F.landBase(x, z), z, s: rr(0.7, 1.45), c: Math.cos(ry), w: Math.sin(ry), v: rr(-1, 1), l: 0.9, near: k, far: null, r: 1.5 }); }
    // 경계에서는 나무별로 다른 고정 문턱에서 한 그루씩 교체한다.
    let art;
    const objectIds = F.rng(917739);
    const NEAR = phone ? 40 : 62, tuft = phone ? 38 : 60, q = phone ? 190 : 235;
    // 들녘의 시야에 들어올 수 있는 후보만 미리 고른다. 원래 순서와 거리 판정은 그대로 둔다.
    // 고공 비행이나 별도 카메라가 이 범위를 벗어나면 전체 목록을 쓴다.
    const local = phone ? list.filter(t => Math.abs(t.z - 106) <= 60 + (t.far ? q : tuft)) : list;
    let clipScenery;
    let pending = false, dirX = 0, dirZ = 0, slope = 0;
    function prepare(frustum) {
      if (pending) {
        pending = false;
        instances(U.uEye.value, dirX, dirZ, slope);
      }
      if (!phone || !art) return;
      if (ridge.value > 0) {
        art.clip(frustum, -12 * (1 - ridge.value), .02);
        // 표지판·야영지·갈대는 같은 지오메트리다. 흔들리는 갈대의 최대 변위까지 보수적으로 잡는다.
        const pad = .05 + Math.abs(U.uWind.value) * (.5 * U.uBlow.value.length() + .12);
        clipScenery(frustum, 0, pad);
      }
    }
    function step(eye, fx, fz, tan) {
      if (ridge.value && !art) {
        // THREE의 UUID도 Math.random을 쓴다. 동기 생성 동안만 식별자 난수를 분리해
        // 불씨·적·카메라 흔들림을 결정하는 게임 난수의 차례를 그대로 둔다.
        const gameplay = Math.random;
        try {
          Math.random = objectIds;
          art = makeRidge(kit, group, sets, n, phone);
          if (phone) clipScenery = visibleRanges(scenery.geometry, 48 * 3);
        } finally {
          Math.random = gameplay;
        }
      }
      if (art) {
        if (phone && art.cliff.visible && !ridge.value) clipScenery(null, 0, 0);
        art.cliff.visible = ridge.value > 0;
        art.crown.visible = ridge.value > .49;
        goldTree.geometry.setDrawRange(0, art.crown.visible ? goldTree.userData.trunk : Infinity);
      }
      // 45 FPS 상한 등으로 그리기를 건너뛴 프레임에서는 인스턴스 버퍼도 갱신하지 않는다.
      pending = phone && ridge.value > 0;
      if (pending) { dirX = fx; dirZ = fz; slope = tan; }
      else instances(eye, fx, fz, tan);
    }
    function instances(eye, fx, fz, tan) {
      const candidates = phone && ridge.value && Math.abs(eye.z - 106) <= 60 ? local : list;
      for (const t of candidates) {
        const dx = t.x - eye.x, dz = t.z - eye.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (f < -t.r || side > Math.max(0, f) * tan + t.r * 2) continue; const d2 = dx * dx + dz * dz, near = d2 < NEAR * NEAR; if (d2 > q * q) continue; const low = land.dug && d2 < 1e4 ? t.far ? land.dug(t.x, t.z) : Math.min(land.dug(t.x - 0.7, t.z), land.dug(t.x + 0.7, t.z), land.dug(t.x, t.z - 0.7), land.dug(t.x, t.z + 0.7)) : 0; if (!t.far && (low < -0.08 || land.dug && d2 < 1e4 && land.dug(t.x, t.z) > 0.08)) continue; // 파인 자리의 덤불은 사라지고, 잔돌은 내려앉는다
        const grove = ridge.value > 0 && sets['grove' + t.near] && t.z > 51 && t.z < 179 &&
          d2 < 108 * 108 && ridge.value > .5 + .46 * t.v;
        let s = grove ? sets['grove' + t.near] : sets[near ? t.near : t.far]; if (!t.far) { if (d2 > tuft * tuft) continue; s = sets[t.near]; } if (s.n >= s.cap) { if (!t.far) continue; s = sets[t.far]; if (s.n >= s.cap) continue; }
        const i = s.n++ * 4, P = s.a.iP, Q = s.a.iR; P[i] = t.x; P[i + 1] = t.y + low; P[i + 2] = t.z; P[i + 3] = t.s * (t.far ? 1 : Math.min(1, (tuft - Math.sqrt(d2)) / 8)); Q[i] = t.c; Q[i + 1] = t.w; Q[i + 2] = t.v * 0.55; Q[i + 3] = t.l;
      }
      for (const k in sets) sets[k].flush();
    }
    return { step, prepare };
  }
  /* ---------------- 풀과 들꽃: 눈앞의 네모난 땅을 따라다니며 같은 자리에 다시 난다 ---------------- */
  // A tuft is wrapped around the eye by spot() in the vertex shader. Keep
  // the original seeds and order. Omit roots on bare ground and whole tufts
  // outside a camera plane, without thinning the visible grass.
  function grassVisibility(blades, petals) {
    const clip = new THREE.Matrix4(), frustum = new THREE.Frustum();
    const map = U.uMap.value.image.data;
    function batch(mesh) {
      const g = mesh.geometry, attr = g.attributes.iA, all = attr.array.slice();
      attr.setUsage(THREE.DynamicDrawUsage);
      return (n, radius, threshold) => {
        const { x: cx, y: cz, z: size } = land.patch.value;
        const a = attr.array, half = size * .5, planes = frustum.planes;
        let end = 0, changed = false;
        seed: for (let i = 0; i < n * 4; i += 4) {
          const u = all[i] * size, v = all[i + 1] * size;
          const x = u - Math.floor((u - cx) / size) * size - half;
          const z = v - Math.floor((v - cz) / size) * size - half;
          // At a wrap seam the shader's float32 modulo may choose the other
          // edge. Leave those seeds in place, even on a high ridge.
          if (Math.abs(x - cx) < half - .01 && Math.abs(z - cz) < half - .01) {
            // makeMap is a linear-filtered RGBA map at one texel/metre.
            // Take extrema across all four taps. Near a float32 tap boundary
            // we simply keep the seed. Never approximate the shader's mix.
            const tx = x - B.x0 - .5, tz = z - B.z0 - .5;
            const ix = Math.floor(tx), iz = Math.floor(tz);
            if (ix >= 0 && ix < MW - 1 && iz >= 0 && iz < MH - 1 &&
                Math.abs(tx - ix - .5) < .49 && Math.abs(tz - iz - .5) < .49) {
              const l = (iz * MW + ix) * 4, r = l + MW * 4;
              if (Math.max(map[l+3], map[l+7], map[r+3], map[r+7]) < threshold) continue;
              const near = Math.abs(x - U.uFoot.value.x) < 1.2 && Math.abs(z - U.uFoot.value.z) < 1.2;
              const pad = radius + (near ? 1.1 * Math.abs(U.uWind.value) : 0);
              // uDug.g displaces soil by at most 1.6 m. Include tip height
              // above that and the maximum downward displacement from sway.
              const lo = Math.min(map[l+2], map[l+6], map[r+2], map[r+6]) * TALL / 255 - LOW - 1.8 - .32 * pad * pad;
              const hi = Math.max(map[l+2], map[l+6], map[r+2], map[r+6]) * TALL / 255 - LOW + 3;
              for (let j = 0; j < 6; j++) {
                const {normal,constant} = planes[j];
                if (normal.x*x + normal.z*z + normal.y*(normal.y < 0 ? lo : hi) + constant < -pad) continue seed;
              }
            }
          }
          if (a[end] !== all[i] || a[end + 1] !== all[i + 1] || a[end + 2] !== all[i + 2] || a[end + 3] !== all[i + 3]) {
            a[end] = all[i]; a[end + 1] = all[i + 1]; a[end + 2] = all[i + 2]; a[end + 3] = all[i + 3];
            changed = true;
          }
          end += 4;
        }
        g.instanceCount = end / 4;
        if (changed) {
          attr.clearUpdateRanges(); attr.addUpdateRange(0, end); attr.needsUpdate = true;
        }
      };
    }
    const grass = batch(blades), flowers = batch(petals);
    return (camera, n, count) => {
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(clip);
      // Maximum rotated blade span plus sway() for the current wind. Add
      // pressure separately near the player, even if they are in the air.
      const sway = Math.abs(U.uWind.value) * (.73 * U.uBlow.value.length() + .11);
      // Round the shader's .12 and .50 alpha thresholds down with margin.
      grass(n, 1.5 + sway * 1.03, 29);
      flowers(count, .25 + sway * .77, 126);
      return frustum;
    };
  }
  function makeGrass(kit, group, count, size, flowers) {
    const pos = [], up = [], idx = []; R = F.rng(77);
    for (let b = 0; b < 7; b++) { const a = b * 2.4, l = b ? 0.17 * Math.sqrt(b) : 0, x = Math.sin(a) * l, z = Math.cos(a) * l, w = rr(0.028, 0.05), t = a + rr(-1, 1), h = rr(0.65, 1.1), k = pos.length / 3, lean = rr(0.12, 0.42), c = Math.cos(t) * w, s = Math.sin(t) * w; pos.push(x - c, 0, z - s, x + c, 0, z + s, x + s / w * lean * 0.35 - c * 0.7, h * 0.55, z - c / w * lean * 0.35 - s * 0.7, x + s / w * lean * 0.35 + c * 0.7, h * 0.55, z - c / w * lean * 0.35 + s * 0.7, x + s / w * lean, h, z - c / w * lean); up.push(0, 0, 0.55, 0.55, 1); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const make = (geo2, n, extra, vs, fs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo2.index; for (const k in geo2.attributes) g.setAttribute(k, geo2.attributes[k]); for (const k in extra) g.setAttribute(k, extra[k]); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni({ uC: land.patch }), vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; group.add(m); return m; };
    geo.setAttribute('aU', new THREE.Float32BufferAttribute(up, 1));
    const place = `uniform sampler2D uDug; uniform vec2 uDugAt; vec3 dugAt(vec2 p) { vec3 d = texture2D(uDug, (p - uDugAt) / 72.0).rgb; return vec3(d.r, (d.g * 255.0 - 128.0) / 80.0, d.b); } /* 사라진 풀, 땅의 높이, 그을음 (dig-view.ts) */
      uniform vec4 uC; uniform vec3 uEye, uFoot; attribute vec4 iA; attribute float aU; varying vec3 vC, vW; varying vec2 vK;
      vec3 sway(vec2 p, float h) { float g = texture2D(uNoise, p * 0.013 - uTime * vec2(0.032, 0.021)).r, t = uTime * 2.3 + p.x * 0.7 + p.y * 0.5; vec2 w = uBlow * (g * 1.25 - 0.28) * 0.75 + vec2(sin(t), cos(t * 0.83)) * 0.075, a = p - uFoot.xz; float l = length(a) + uFoot.y; w += a / (l + 0.01) * smoothstep(1.15, 0.15, l) * 1.05; /* 발밑의 풀은 옆으로 눕는다 */ return vec3(w.x, -dot(w, w) * 0.32, w.y) * h * uWind; }
      vec2 spot(out vec4 m, out float k) { vec2 p = uC.xy + mod(iA.xy * uC.z - uC.xy, uC.z) - uC.z * 0.5; m = texture2D(uMap, mapUv(p)); vec2 d = abs(p - uC.xy) / (uC.z * 0.5); k = smoothstep(1.0, 0.72, max(d.x, d.y)) * smoothstep(0.5, 2.3, length(p - uEye.xz)); return p; }`; // 카메라 코앞의 풀은 눕혀 앞을 가리지 않게 한다
    // 포기당 7잎. 기존 정점 5개와 삼각형 3개를 그대로 쓰되 가까운 잎을
    // 카메라 쪽으로 살짝 펼치고, 뿌리에 고정한 작은 격자로 윤곽을 자른다.
    const roots: number[] = [];
    for (let j = 0; j < pos.length; j += 15) {
      for (let v = 0; v < 5; v++) roots.push((pos[j] + pos[j + 3]) / 2, (pos[j + 2] + pos[j + 5]) / 2, pos[j + 13]);
    }
    const blades = make(geo, count, { aRoot: new THREE.Float32BufferAttribute(new Float32Array(roots), 3) }, `${COMMON} ${GRASS_TONE} ${BENT} ${place}
      uniform float uMeadow;
      attribute vec3 aRoot;
      varying vec3 vBlade;
      void main() { vec4 m; float k; vec2 p = spot(m, k); float patchy = texture2D(uNoise, p * 0.045).r, h = m.a * k * (0.26 + 0.42 * iA.z + 0.34 * smoothstep(0.35, 0.7, patchy)) * step(0.12, m.a); vec3 dug = dugAt(p); h *= 1.0 - dug.r * 0.92; if (dug.r > 0.9) h = 0.0; vec3 bent = bentAt(p); h *= (1.0 - 0.78 * bent.x) * (1.0 - 0.72 * warned(p)); float a = iA.w * 6.283, c = cos(a), s = sin(a); vec3 q = vec3(position.x * c + position.z * s, position.y * h, -position.x * s + position.z * c); q.xz *= 0.75 + h * 0.8;
        int corner = gl_VertexID % 5;
        float xSide = corner == 4 ? 0.0 : (corner % 2 == 0 ? -1.0 : 1.0);
        float height = corner < 2 ? 0.0 : 1.0;
        float paint = uMeadow * (1.0 - smoothstep(12.0, 21.0, length(p - uEye.xz)));
        vBlade = vec3(xSide, height, paint);
        if (paint > 0.0) {
          vec2 root = vec2(aRoot.x*c + aRoot.y*s, -aRoot.x*s + aRoot.y*c);
          vec2 side = vec2(viewMatrix[0][0], viewMatrix[2][0]);
          vec2 patchPos = root + side * (xSide * 0.115 + (iA.z - 0.5) * height * 0.13);
          q = mix(q, vec3(patchPos.x, height * aRoot.z * h * 0.83, patchPos.y), paint);
        }
        vec3 w = vec3(p.x, m.b * ${TALL.toFixed(1)} - ${LOW.toFixed(1)} - 0.04 + dug.y, p.y) + q + sway(p, h * mix(aU * aU, height * 0.52, paint)); vec3 g = grassTone(p) * (1.0 - 0.44 * max(wetAt(p), bent.z)) * (1.0 - 0.8 * max(dug.b, bent.y)); vC = mix(g * 0.72, mix(g * 1.6, season(vec3(0.50, 0.36, 0.09), 0.6), 0.12 + 0.42 * iA.z * smoothstep(0.4, 0.75, patchy)), aU) * (0.8 + 0.4 * iA.w); vK = vec2(mix(aU, height, paint), m.g * cloudShade(p)); vW = w; if (h < 0.05) w.y = -90.0; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      `${SCENERY} ${SPELL} varying vec3 vC, vW; varying vec2 vK;
      varying vec3 vBlade;
      void main() {
        if (vBlade.z > 0.0) {
          vec2 cell = floor(vec2(vBlade.x * 2.5 + 2.5, vBlade.y * 8.0));
          float top = cell.x == 1.0 ? 8.0 : cell.x == 4.0 ? 6.0 : cell.x == 2.0 ? 5.0 : 3.0;
          if (cell.y >= mix(8.0, top, vBlade.z)) discard;
        }
        vec3 v = normalize(vW - cameraPosition); float t = pow(max(0.0, dot(v, S)), 3.0); vec3 o = vC * (vec3(0.22, 0.32, 0.48) * (0.4 + 0.6 * vK.x) + SUNC * vK.y * (0.30 + 0.34 * vK.x + t * vK.x * 0.95) + spell(vW, vec3(0.0, 1.0, 0.0)) * 1.4); gl_FragColor = vec4(air(bladePaint(o, vW, vK.x), vW), 1.0);${OUT} }`);

    const fg = new G(); for (let i = 0; i < 5; i++) { const a = i * 1.2566; fg.tri([0, 0, 0], [Math.sin(a - 0.5) * 0.07, 0.02, Math.cos(a - 0.5) * 0.07], [Math.sin(a + 0.3) * 0.09, 0.035, Math.cos(a + 0.3) * 0.09], [1, 1, 1], {}); } const fb = fg.build(); fb.setAttribute('aU', new THREE.Float32BufferAttribute(new Float32Array(15).fill(1), 1));
    const petals = make(fb, flowers, {}, `${COMMON} ${BENT} ${place}
      void main() { vec4 m; float k; vec2 p = spot(m, k); vec3 dug = dugAt(p); float f = texture2D(uNoise, p * 0.028 + 0.2).g, on = step(dug.r, 0.3) * step(0.52, f + iA.z * 0.12) * step(0.5, m.a) * step(0.3, k), h = 0.42 + 0.34 * iA.z; vec3 bent = bentAt(p); h *= 1.0 - 0.8 * max(max(bent.x, bent.y), warned(p)); vec3 w = vec3(p.x, m.b * ${TALL.toFixed(1)} - ${LOW.toFixed(1)} + h + dug.y, p.y) + position * on * (0.9 + iA.w * 0.9) + sway(p, h); float c = texture2D(uNoise, p * 0.02).r; vC = c < 0.42 ? vec3(0.95, 0.88, 0.72) : c < 0.56 ? vec3(0.95, 0.52, 0.06) : vec3(0.42, 0.22, 0.75); vK = vec2(1.0, m.g * cloudShade(p)); vW = w; if (on < 0.5) w.y = -90.0; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      `${COMMON} varying vec3 vC, vW; varying vec2 vK; void main() { gl_FragColor = vec4(air(vC * (vec3(0.36, 0.42, 0.52) + SUNC * vK.y * 0.42), vW), 1.0);${OUT} }`);
    return grassVisibility(blades, petals);
  }

  /* ============================================================ 길잡이와 고정된 것 ============================================================ */
  function makeStatics(group) {
    const all = [];
    R = F.rng(4242); const add = (g, moss?) => { const m = new THREE.Mesh(g.build(), solidMat(moss ? { MOSS: 1 } : {})); m.matrixAutoUpdate = false; group.add(m); all.push(m); return m; };
    /* 금빛 큰나무 */
    { const T = F.TREE, g = new G(); g.tube(T.x, -0.4, T.z, 2.7, 1.5, 6.5, 11, C.bark, { ao0: 0.35, seg: 3 }); g.tube(T.x, 6, T.z, 1.52, 0.8, 7, 9, C.bark, { seg: 2, rz: 0.06 }); for (let i = 0; i < 9; i++) { const a = i * 0.7 + rr(-0.15, 0.15), l = rr(3.2, 5.2); g.tube(T.x + Math.sin(a) * l, -0.6, T.z + Math.cos(a) * l, 0.22, 0.95, l * 0.9, 5, C.bark, { rx: -Math.cos(a) * 1.05, rz: Math.sin(a) * 1.05, ao0: 0.45 }); }
      for (let i = 0; i < 8; i++) { const a = i * 0.79, y = rr(7.5, 11); g.tube(T.x + Math.sin(a) * 0.6, y, T.z + Math.cos(a) * 0.6, 0.6, 0.16, rr(6, 8), 6, C.bark, { rx: Math.cos(a) * 0.95, rz: -Math.sin(a) * 0.95 }); }
      const trunk = g.p.length / 3;
      const o = (a?) => leaf({ tip: C.goldTip, shards: 70, leafSize: 0.7, core: [T.x, 11, T.z], leaf: 0.6, base: 0.35, ...a }); g.blob(T.x, 19.5, T.z, 6.2, 4.4, 6.0, C.gold, o()); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, l = rr(5.4, 7.2); g.blob(T.x + Math.sin(a) * l, rr(12.2, 16.5), T.z + Math.cos(a) * l, rr(3.6, 4.7), rr(2.3, 3.1), rr(3.6, 4.7), C.gold, o()); } g.blob(T.x, 24, T.z, 3.8, 2.7, 3.6, C.gold, o()); add(g).userData.trunk = trunk; }
    /* 무너진 망루의 몸통: 부서지지 않는다. 꼭대기에 푸른 돌이 아직 빛난다 */
    { const T = F.TOWER, g = new G(), h = 0.55; for (let r = 0; r < 31; r++) { const n = 12, tall = (a) => 31 - 14 * S01(-0.3, 1, Math.sin(a + 0.9)) - (F.noise(a * 3 + 9, 2) * 5); for (let i = 0; i < n; i++) { const a = (i + (r % 2) * 0.5) / n * 6.2832; if (r > tall(a) || r > 5 && r < 10 && i === 3 || r > 14 && r < 18 && (i === 8 || i === 2)) continue; const k = 2.55 + rr(-0.05, 0.07); g.box(T.x + Math.sin(a) * k, h * r + h / 2, T.z + Math.cos(a) * k, 0.65, h / 2 - 0.012, 0.36, R() < 0.2 ? C.dark : C.stone, { ry: a, grad: r < 3 ? 0.4 : 0.12 }); } }
      for (let i = 0; i < 3; i++) g.box(T.x + rr(-0.4, 0.4), 9.3 + i * 0.1, T.z + rr(-1.4, 1.4), 2.2, 0.12, 0.16, C.wood, { ry: rr(-0.3, 0.3) }); g.tube(T.x, 9.4, T.z, 0.5, 0.35, 2.4, 6, C.stone); g.blob(T.x, 13, T.z, 0.6, 1.3, 0.6, C.blue, { sub: 0, rough: 0.1, glow: 1 }); for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), l = rr(3.3, 7.5); g.box(T.x + Math.sin(a) * l, 0.12, T.z + Math.cos(a) * l, rr(0.2, 0.55), rr(0.16, 0.34), rr(0.2, 0.4), C.stone, { ry: rr(0, 3), rx: rr(-0.4, 0.4), rz: rr(-0.4, 0.4) }); } g.box(T.x + 2.9, 5.6, T.z + 1.1, 0.03, 1.5, 0.55, C.cloth, { ry: 0.35 }); add(g, true); }
    /* 선돌 터 뒤의 큰 바위 손: 멀리서도 보인다 */
    { const g = new G(); for (const [x, z, h, w, lean] of F.HAND) { const y = F.groundY(x, z) - 3; g.box(x, y + h / 2, z, w, h / 2, w * 0.62, C.stone, { top: 0.55, rz: lean, ry: 0.2, grad: 0.35, j: 0.05 }); g.box(x + lean * 6, y + h * 0.72, z - w * 0.4, w * 0.24, h * 0.09, 0.3, C.blue, { glow: 0.55, rz: lean, ry: 0.2 }); } add(g, true); }
    /* 목을 막은 돌무더기: 이긴 거인이 양옆으로 치운다. 왼쪽과 오른쪽을 따로 묶는다 (land.pass, land.part) */
    const keep = R; R = F.rng(4343); // 아래 둘은 난수를 따로 쓴다: 마을 문과 야영지의 모양이 전과 같다
    { const half = [new G(), new G()]; for (const [x, z, r, h] of F.PASS.rocks) { const g = half[x < F.PASS.x + 1 ? 0 : 1]; g.blob(x, h * 0.36, z, r * 1.08, h * 0.62, r * 0.98, C.stone, { rough: 0.2, sub: 1 }); for (let i = 0; i < 3; i++) { const a = rr(0, 6.28), l = rr(r * 0.6, r * 1.25), s = rr(0.5, 1.1); g.blob(x + Math.sin(a) * l, s * 0.45, z + Math.cos(a) * l - 0.6, s, s * 0.7, s * 0.9, R() < 0.3 ? C.dark : C.stone, { rough: 0.25, sub: 1 }); } }
      for (let i = 0; i < 5; i++) { const x = F.PASS.x + rr(-9, 9); half[x < F.PASS.x ? 0 : 1].box(x, rr(3.2, 5.2), F.PASS.z + rr(-0.8, 0.8), rr(1.4, 2.6), rr(0.5, 0.9), rr(0.7, 1.2), C.stone, { ry: rr(-0.5, 0.5), rz: rr(-0.35, 0.35), grad: 0.25 }); } land.pass = new THREE.Group(); land.pass.matrixAutoUpdate = false; for (const g of half) { const m = add(g, true); all.pop(); land.pass.add(m); } group.add(land.pass); land.pass.visible = !F.world.open; }
    /* 내의 징검돌 (길이 내를 건너는 곳) */
    { const g = new G(); for (const [x, z, ax, az] of [[-1, 447, 0.83, 0.56]]) for (let i = -4; i <= 4; i++) g.blob(x + ax * i * 1.05 + Math.sin(i * 1.9) * 0.2, -0.2, z + az * i * 1.05, 0.66, 0.24, 0.5, C.stone, { rough: 0.12, sub: 1 });
      /* 실험일지의 물때 돌 둘과 기록판: 부서지지 않는다. 메시를 늘리지 않으려고 징검돌에 함께 담는다 */
      for (const s of Object.values(EvidenceRules.STONES)) { const wet = [0.05, 0.075, 0.045]; g.box(s.x, s.mark / 2 - 0.2, s.z, 0.46, s.mark / 2 + 0.2, 0.34, wet, { ry: 0.35, j: 0.06 }); g.box(s.x, (s.mark + s.h) / 2, s.z, 0.43, (s.h - s.mark) / 2, 0.31, C.stone, { ry: 0.35, top: 0.8, j: 0.05 }); g.box(s.x, s.mark, s.z, 0.49, 0.07, 0.37, C.pale, { ry: 0.35 }); g.box(s.x, s.mark - 0.17, s.z, 0.475, 0.025, 0.355, [0.4, 0.42, 0.28], { ry: 0.35 }); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.6; g.blob(s.x + Math.sin(a) * 0.7, 0.02, s.z + Math.cos(a) * 0.7, 0.24, 0.15, 0.2, C.stone, { rough: 0.2, sub: 0 }); } }
      { const b = EvidenceRules.BOARD, ry = 2.2, s = Math.sin(ry), c = Math.cos(ry), at = (r, u, d) => [b.x + c * r + s * d, u, b.z - s * r + c * d], put = (r, u, d, hx, hy, hz, col, o?) => { const [x, y, z] = at(r, u, d); g.box(x, y, z, hx, hy, hz, col, { ry, ...o }); };
        put(0, 0.1, 0, 0.75, 0.2, 0.5, C.dark); put(0, 0.98, 0, 0.6, 0.72, 0.1, C.stone, { top: 0.92, j: 0.05 }); put(0, 1.74, 0, 0.66, 0.07, 0.16, C.dark); for (let i = 0; i < 5; i++) put(i % 2 ? 0.05 : -0.04, 1.44 - i * 0.2, 0.108, 0.42 - (i * 7 % 3) * 0.08, 0.03, 0.012, C.blue, { glow: 0.75 }); }
      add(g); } R = keep;
    /* 마을 문, 공방, 징검돌, 이정표, 야영지 */
    const g = new G(), T = F.GATE; for (const s of [-1, 1]) { g.box(T.x + s * T.half, 2.5, T.z, 0.3, 2.5, 0.3, C.wood, { grad: 0.4 }); g.box(T.x + s * T.half, 0.3, T.z, 0.5, 0.4, 0.5, C.stone); g.box(T.x + s * (T.half - 0.75), 3.5, T.z, 0.1, 0.1, 0.1, C.wood); g.box(T.x + s * (T.half - 0.75), 3.1, T.z, 0.16, 0.24, 0.16, C.ember, { glow: 0.9 }); g.box(T.x + s * (T.half - 0.75), 3.38, T.z, 0.21, 0.05, 0.21, C.dark); for (let i = 0; i < 7; i++) { const x = T.x + s * (T.half + 0.9 + i * 0.95); g.tube(x, -0.1, T.z + Math.sin(i * 1.3) * 0.16, 0.2, 0.17, rr(1.7, 2.2), 6, C.wood, { ao0: 0.4 }); g.tube(x, 1.85, T.z + Math.sin(i * 1.3) * 0.16, 0.18, 0, 0.42, 6, C.plank); } g.box(T.x + s * (T.half + 3.6), 1.2, T.z, 3.1, 0.1, 0.08, C.wood); }
    g.box(T.x, 4.75, T.z, T.half + 0.9, 0.24, 0.3, C.wood); g.box(T.x, 5.15, T.z, T.half + 0.35, 0.16, 0.24, C.plank); g.box(T.x, 4.15, T.z, 1.35, 0.36, 0.07, C.plank); g.box(T.x, 4.15, T.z + 0.08, 0.16, 0.2, 0.03, C.brass, { rz: 0.78 });
    const K = F.STALL; { const X = K.x, Z = K.z; for (const a of [-1, 1]) for (const b of [-1, 1]) g.tube(X + a * 2, 0, Z + b * 1.5, 0.12, 0.1, 2.7 + (b < 0 ? 0.5 : 0), 6, C.wood, { ao0: 0.5 }); for (let i = 0; i < 8; i++) g.box(X - 1.98 + i * 0.565, 2.98, Z, 0.285, 0.05, 1.95, i % 2 ? C.cloth : C.cream, { rx: 0.17 }); g.box(X, 0.9, Z + 1.1, 1.8, 0.08, 0.42, C.plank); for (const a of [-1, 1]) g.box(X + a * 1.5, 0.45, Z + 1.1, 0.12, 0.45, 0.34, C.wood); for (let i = 0; i < 7; i++) { const c = [C.blue, C.ember, [0.3, 0.8, 0.3], [0.7, 0.3, 0.9]][i % 4]; g.tube(X - 1.4 + i * 0.44, 0.98, Z + 1.05 + (i % 2) * 0.16, 0.085, 0.07, 0.2, 6, c, { glow: 0.55 }); g.tube(X - 1.4 + i * 0.44, 1.18, Z + 1.05 + (i % 2) * 0.16, 0.035, 0.035, 0.1, 5, C.cream); }
      g.blob(X, 0.72, Z - 0.35, 0.8, 0.66, 0.8, C.dark, { rough: 0.04, sub: 1 }); g.tube(X, 1.12, Z - 0.35, 0.72, 0.66, 0.16, 12, C.dark); g.tube(X, 1.1, Z - 0.35, 0.6, 0.6, 0.08, 12, C.blue, { cap: 1, capCol: [0.25, 0.75, 1], glow: 0.9 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.box(X + Math.sin(a) * 0.62, 0.12, Z - 0.35 + Math.cos(a) * 0.62, 0.1, 0.1, 0.36, C.wood, { ry: a }); } g.box(X - 1.75, 1.7, Z - 1.35, 0.1, 0.9, 0.5, C.wood); for (let i = 0; i < 3; i++) g.box(X - 1.6, 1.0 + i * 0.6, Z - 1.35, 0.18, 0.04, 0.5, C.plank); }
    for (let i = 0; i < 5; i++) g.blob(2 + Math.sin(i * 1.7) * 0.4, -0.2, 115.9 + i * 1.05, 0.62, 0.24, 0.42, C.stone, { rough: 0.12, sub: 1 }); // 개울의 징검돌
    for (const [x, z, a] of [[6.6, 74, 0.2], [5.2, 124, 0.9], [11.5, 141, -0.4], [11.5, 214, 0.1]]) { g.tube(x, 0, z, 0.11, 0.09, 2.3, 6, C.wood, { ao0: 0.4 }); g.box(x + 0.34, 1.95, z, 0.62, 0.15, 0.05, C.plank, { ry: a, rz: 0.05 }); g.box(x - 0.3, 1.58, z, 0.52, 0.14, 0.05, C.plank, { ry: a + 2.6, rz: -0.06 }); }
    { const [X, Z] = [F.SPOTS[0].x + 5.5, F.SPOTS[0].z - 4]; for (const s of [-1, 1]) g.box(X + s * 0.85, 1.0, Z, 0.06, 1.35, 1.7, C.cream, { rz: s * 0.62 }); for (const s of [-1, 1]) g.tube(X, 0, Z + s * 1.75, 0.06, 0.05, 2.3, 5, C.wood); for (let i = 0; i < 8; i++) g.blob(X - 3 + Math.sin(i * 0.79) * 0.72, 0.08, Z + 1.4 + Math.cos(i * 0.79) * 0.72, 0.19, 0.15, 0.17, C.stone, { sub: 0 }); for (let i = 0; i < 4; i++) g.box(X - 3, 0.16, Z + 1.4, 0.5, 0.07, 0.07, C.dark, { ry: i * 0.8, rz: 0.15 }); }
    /* 호숫가 갈대와 물에 잠긴 기둥 */
    for (let i = 0; i < 420; i++) { const z = rr(96, 214), x = rr(-66, -30), d = F.edge(x, z); if (Math.abs(d - 0.8) > 1.6 || F.lakeAt(x, z) < 0.3) continue; for (let k = 0; k < 4; k++) { const a = x + rr(-0.5, 0.5), b = z + rr(-0.5, 0.5), h = rr(1.1, 2.1), w = rr(-0.14, 0.14), n = [0, 1, 0], t = g.tone([0.3, 0.3, 0.09], 0.25); g.tri([a - 0.03, -0.6, b], [a + 0.03, -0.6, b], [a + w, h, b + w], t, { leaf: 0.5 }, n, n, n, [0.4, 0.4, 1]).tri([a + 0.03, -0.6, b], [a - 0.03, -0.6, b], [a + w, h, b + w], t, { leaf: 0.5 }, n, n, n, [0.4, 0.4, 1]); if (k === 0) g.tube(a + w * 0.8, h * 0.8, b + w * 0.8, 0.05, 0.05, 0.26, 4, C.wood, { leaf: 0.5 }); } }
    for (const [x, z, h] of [[-58, 158, 3.4], [-62, 164, 2.2], [-57, 170, 4.4], [-64, 151, 1.4]]) g.tube(x, -2.5, z, 0.75, 0.68, h + 2.5, 9, C.stone, { cap: 1 });
    add(g).userData.scenery = true; return all;
  }

  /* ============================================================ 부서지는 물건과 사냥감의 모양 ============================================================ */
  land.pieceShapes = () => {
    R = F.rng(515); const S = {}, list = (k, f, n) => { S[k] = Array.from({ length: n }, (_, i) => { const g = new G(); f(g, i); return g; }); };
    list('crate', (g) => { g.box(0, 0, 0, 0.94, 0.94, 0.94, C.plank, { grad: 0.3 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(a * 0.9, 0, b * 0.9, 0.12, 1, 0.12, C.wood, { grad: 0.3 }); g.box(0, a * 0.9, b * 0.9, 0.8, 0.12, 0.12, C.wood); g.box(a * 0.9, b * 0.9, 0, 0.12, 0.12, 0.8, C.wood); } for (const s of [-1, 1]) g.box(0, 0, s * 0.95, 0.1, 1.05, 0.04, C.wood, { rz: 0.78 }); }, 1);
    list('gem', (g) => { for (const [x, z, h, w, a] of [[0, 0, 1.1, 0.17, 0], [0.17, 0.05, 0.7, 0.11, -0.3], [-0.15, 0.1, 0.62, 0.1, 0.32], [0.02, -0.17, 0.52, 0.1, 0.1]]) { g.tube(x, -0.55, z, w, w * 1.15, h * 0.7, 5, C.blue, { rz: a, glow: 0.8, j: 0.3 }); g.tube(x - Math.sin(a) * h * 0.7, -0.55 + Math.cos(a) * h * 0.7, z, w * 1.15, 0, h * 0.3, 5, [0.6, 0.9, 1], { rz: a, glow: 0.9, j: 0.2 }); } g.blob(0, -0.5, 0, 0.32, 0.16, 0.3, C.stone, { sub: 0 }); }, 1);
    list('log', (g, i) => { const l = 1; g.tube(0, 0, -l, 0.29, 0.27, 2 * l, 9, C.bark, { rx: Math.PI / 2, cap: 1, capCol: [0.62, 0.44, 0.24] }); g.tube(0, 0, l, 0.27, 0.01, 0.01, 9, [0.62, 0.44, 0.24], { rx: Math.PI / 2 }); for (let k = 0; k < 9; k++) g.tri([Math.sin(k * 0.698) * 0.29, Math.cos(k * 0.698) * 0.29, -l], [Math.sin((k + 1) * 0.698) * 0.29, Math.cos((k + 1) * 0.698) * 0.29, -l], [0, 0, -l], [0.6, 0.42, 0.23], {}); g.box(0.2, 0.18, i ? 0.3 : -0.35, 0.06, 0.1, 0.06, C.bark, { rz: -0.7 }); }, 2);
    list('brick', (g) => { g.box(0, 0, 0, 0.985, 0.97, 0.98, R() < 0.35 ? C.dark : C.stone, { grad: 0.16, j: 0.07 }); }, 5);
    list('drum', (g, i) => { g.tube(0, -1, 0, 1, 0.97, 1.94, 10, C.stone, { cap: 1, j: 0.07, ao0: 0.72 }); g.tube(0, 0.92, 0, 0.98, 1.0, 0.08, 10, C.dark, { cap: 1 }); if (i) g.box(0.6, 0.1, 0.7, 0.18, 0.3, 0.12, C.dark, { ry: 0.7 }); }, 2);
    list('slab', (g, i) => { g.box(0, 0, 0, 1, 1, 1, C.stone, { top: 0.96, grad: 0.15, j: 0.06 }); if (i) { g.box(0, 0.05, 1.0, 0.09, 0.6, 0.035, C.blue, { glow: 0.5 }); g.box(0.24, 0.3, 1.0, 0.24, 0.09, 0.035, C.blue, { glow: 0.5, rz: 0.5 }); g.box(0, 0.05, -1.0, 0.09, 0.6, 0.035, C.blue, { glow: 0.5 }); g.box(-0.2, -0.2, -1.0, 0.24, 0.09, 0.035, C.blue, { glow: 0.5, rz: 0.5 }); } }, 2);
    return S;
  };
  // #63: approved Blender geometry only; existing rigs, material, hitboxes and gameplay are unchanged.
  // The bundled GLB is the exact lab asset. Keep procedural shapes as fallback and preserve their RNG consumption.
  const giantNames = ['giantBody', 'giantHead', 'giantArm', 'giantFist', 'giantLeg'];
  let giantParts: Record<string, any> | null | undefined;
  function loadGiant() {
    if (giantParts !== undefined) return giantParts;
    try {
      const b = Uint8Array.from(atob(mossGiantGlb), c => c.charCodeAt(0)).buffer;
      const v = new DataView(b), n = v.getUint32(12, true);
      if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(4, true) !== 2 || v.getUint32(8, true) !== b.byteLength) throw Error('invalid moss giant GLB');
      const d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n)));
      const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array }, out = {};
      const get = (i, k): Int8Array | Uint8Array | Int16Array | Uint16Array => {
        const a = d.accessors[i], w = d.bufferViews[a.bufferView], A = T[a.componentType];
        const stride = (w.byteStride || k * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT;
        const q = new A(b, 28 + n + w.byteOffset + (a.byteOffset || 0), stride * a.count);
        if (stride === k) return q;
        const r = new A(a.count * k);
        for (let j = 0; j < a.count; j++) for (let c = 0; c < k; c++) r[j * k + c] = q[j * stride + c];
        return r;
      };
      for (const o of d.nodes) {
        if (o.mesh === undefined) continue;
        const m = d.meshes[o.mesh];
        if (!giantNames.includes(m.name) || out[m.name]) continue;
        const p = m.primitives[0], a = p.attributes, g = new THREE.BufferGeometry();
        const f = (k, x, c, u = false) => g.setAttribute(k, new THREE.BufferAttribute(x, c, u));
        const e = o.scale[0] / 32767;
        f('position', Float32Array.from(get(a.POSITION, 3), x => x * e), 3);
        f('normal', Float32Array.from(get(a.NORMAL, 3), x => x / 127), 3);
        f('aC', get(a.COLOR_0, 4).map((x, i) => i % 4 === 3 ? x : Math.sqrt(x / 255) * 255 + 0.5), 4, true);
        f('aK', get(a.TEXCOORD_0, 2), 2, true);
        g.setIndex([...get(p.indices, 1)]);
        if (g.index.count % 3 || g.index.array.some(x => x >= g.attributes.position.count)) throw Error('invalid moss giant indices');
        out[m.name] = g;
      }
      if (!giantNames.every(n => out[n])) throw Error('missing moss giant part');
      giantParts = out;
    } catch {
      giantParts = null;
    }
    return giantParts;
  }
  // 사냥감마다 움직이는 부위들. 자리는 field-view.ts의 자세가 정한다
  land.foeShapes = () => {
    R = F.rng(99); const P = {}, part = (k, f) => { const g = new G(); f(g); P[k] = g; }, fur = [0.36, 0.13, 0.045], furTip = [0.56, 0.27, 0.07], belly = [0.72, 0.56, 0.36], soot = [0.06, 0.045, 0.045], eye = [1, 0.72, 0.16], bone = [0.75, 0.66, 0.48], hide = [0.2, 0.155, 0.13], hideTip = [0.33, 0.27, 0.2], glow = { glow: 1, j: 0 };
    /* 덤불여우: 등과 꼬리가 마른 덤불이다 */
    part('foxBody', (g) => { g.blob(0, 0, 0, 0.24, 0.23, 0.46, fur, { rough: 0.12 }); g.blob(0, -0.07, 0.16, 0.17, 0.15, 0.24, belly, { sub: 0 }); g.blob(0, 0.13, -0.05, 0.22, 0.17, 0.38, furTip, { shards: 34, leafSize: 0.15, rough: 0.2, leaf: 0.12, round: 1 }); });
    part('foxHead', (g) => { g.blob(0, 0.02, 0.06, 0.2, 0.17, 0.2, fur, { rough: 0.08 }); g.box(0, -0.05, 0.27, 0.075, 0.065, 0.13, belly, { top: 0.8 }); g.box(0, -0.01, 0.4, 0.035, 0.03, 0.025, soot); for (const s of [-1, 1]) { g.tube(s * 0.12, 0.12, 0, 0.09, 0, 0.27, 4, fur, { rz: -s * 0.28 }); g.tube(s * 0.125, 0.13, 0.03, 0.05, 0, 0.19, 4, soot, { rz: -s * 0.28 }); g.box(s * 0.105, 0.05, 0.215, 0.036, 0.024, 0.02, eye, { ...glow, ry: s * 0.4, rz: s * 0.35 }); g.blob(s * 0.16, -0.04, 0.05, 0.07, 0.09, 0.09, belly, { sub: 0 }); } });
    part('foxLeg', (g) => { g.tube(0, -0.4, 0, 0.045, 0.085, 0.44, 5, fur); g.box(0, -0.42, 0.03, 0.055, 0.035, 0.08, soot); });
    part('foxTail', (g) => { g.blob(0, 0.03, -0.32, 0.15, 0.15, 0.34, fur, { shards: 30, leafSize: 0.16, leaf: 0.15, round: 1 }); g.blob(0, 0.07, -0.62, 0.11, 0.11, 0.17, belly, { sub: 0, shards: 8, leafSize: 0.12 }); });
    /* 뿔멧: 이끼 낀 바위 등, 크게 휜 뿔 */
    part('hornBody', (g) => { g.blob(0, 0, 0, 0.52, 0.5, 0.82, hide, { rough: 0.12 }); g.blob(0, 0.26, 0.28, 0.5, 0.36, 0.5, hideTip, { shards: 40, leafSize: 0.2, rough: 0.2, round: 1 }); g.blob(0, 0.42, -0.22, 0.34, 0.2, 0.42, C.stone, { sub: 0, rough: 0.3 }); g.blob(0.05, 0.54, -0.18, 0.24, 0.11, 0.3, C.moss, { sub: 0 }); g.blob(0, 0.1, -0.84, 0.1, 0.1, 0.12, soot, { sub: 0 }); });
    part('hornHead', (g) => { g.blob(0, 0, 0.1, 0.3, 0.3, 0.34, hide, { rough: 0.1 }); g.box(0, -0.1, 0.42, 0.17, 0.14, 0.16, hideTip, { top: 0.85 }); g.box(0, -0.06, 0.585, 0.12, 0.08, 0.02, soot); for (const s of [-1, 1]) { g.box(s * 0.17, 0.08, 0.36, 0.05, 0.03, 0.03, eye, { ...glow, rz: s * 0.4, ry: s * 0.4 }); g.tube(s * 0.22, 0.14, 0.06, 0.13, 0.1, 0.36, 6, bone, { rz: -s * 1.35 }); g.tube(s * 0.55, 0.21, 0.06, 0.105, 0.07, 0.36, 6, bone, { rz: -s * 0.7, rx: 0.75 }); g.tube(s * 0.75, 0.38, 0.27, 0.072, 0, 0.42, 6, bone, { rx: 1.15, rz: s * 0.25 }); g.tube(s * 0.13, -0.16, 0.48, 0.04, 0, 0.2, 5, bone, { rx: 0.5 }); g.tube(s * 0.3, 0.02, -0.02, 0.09, 0.02, 0.22, 4, hide, { rz: -s * 1.7 }); } });
    part('hornLeg', (g) => { g.tube(0, -0.62, 0, 0.12, 0.2, 0.68, 6, hide); g.tube(0, -0.7, 0, 0.14, 0.125, 0.13, 6, soot); });
    /* 떠돌이 홀씨: 갓털을 펼치고 떠다니는 씨앗 */
    part('sporeCore', (g) => { g.blob(0, 0, 0, 0.3, 0.36, 0.3, [0.34, 0.3, 0.12], { rough: 0.1 }); g.blob(0, -0.02, 0.17, 0.2, 0.2, 0.17, [0.85, 0.95, 0.45], { sub: 0, glow: 0.75 }); for (const s of [-1, 1]) g.box(s * 0.09, 0.03, 0.335, 0.035, 0.06, 0.02, soot); });
    part('sporeCap', (g) => { for (let i = 0; i < 22; i++) { const a = i * 2.4, u = 0.25 + 0.75 * ((i * 7) % 22) / 22, l = 0.85, x = Math.sin(a) * u, z = Math.cos(a) * u, y = Math.sqrt(1.15 - u * u) * 0.75, e = [x * l, y * l + 0.1, z * l], n = unit([x, y + 0.4, z]), o = { leaf: 0.5 }; g.tri([-0.012, 0.1, 0], [0.012, 0.1, 0], e, [0.8, 0.76, 0.55], o, n, n, n); for (let k = 0; k < 4; k++) { const b = k * 1.57 + i; const p = [e[0] + Math.sin(b) * 0.2, e[1] + 0.09, e[2] + Math.cos(b) * 0.2], q = [e[0] + Math.sin(b + 0.5) * 0.17, e[1] + 0.1, e[2] + Math.cos(b + 0.5) * 0.17]; g.tri(e, p, q, [1, 0.96, 0.8], o, n, n, n).tri(e, q, p, [1, 0.96, 0.8], o, n, n, n); } } });
    part('sporeRoot', (g) => { for (let i = 0; i < 6; i++) { const a = i * 1.05; g.tube(Math.sin(a) * 0.12, -0.25 - 0.55, Math.cos(a) * 0.12, 0.005, 0.035, rr(0.45, 0.62), 4, [0.42, 0.34, 0.16], { rx: -Math.cos(a) * 0.25, rz: Math.sin(a) * 0.25, leaf: 0.3 }); } });
    /* 이끼거인: 바위로 쌓은 몸, 가슴에 푸른 심장 */
    const rock = (g, x, y, z, a, b, c, o?) => g.blob(x, y, z, a, b, c, [0.2, 0.185, 0.165], { rough: 0.24, base: 0.5, j: 0.09, ...o }), moss = (g, x, y, z, a, b, c) => g.blob(x, y, z, a, b, c, C.moss, { tip: [0.3, 0.34, 0.07], shards: 46, leafSize: 0.26, round: 1, leaf: 0.12, core: [x, y - 1, z] });
    part('giantBody', (g) => { rock(g, 0, 0.1, 0, 1.45, 1.35, 1.05); rock(g, 0, -1.15, 0, 0.95, 0.7, 0.8); rock(g, -0.85, 0.85, -0.05, 0.85, 0.7, 0.85); rock(g, 0.85, 0.85, -0.05, 0.85, 0.7, 0.85); moss(g, 0, 1.2, -0.25, 1.25, 0.42, 0.85); moss(g, -1.05, 1.32, 0, 0.72, 0.32, 0.68); moss(g, 1.05, 1.32, 0, 0.72, 0.32, 0.68); g.blob(0, 0.15, 0.92, 0.36, 0.42, 0.2, C.blue, { sub: 0, glow: 0.9 }); for (let i = 0; i < 6; i++) g.box(Math.sin(i * 1.05) * 0.55, 0.15 + Math.cos(i * 1.05) * 0.6, 0.93, 0.05, 0.2, 0.04, C.blue, { rz: -i * 1.05, glow: 0.6 }); g.tube(0.5, 1.5, -0.3, 0.09, 0.04, 1.3, 5, C.bark, { rz: -0.3 }); g.blob(0.85, 2.85, -0.3, 0.5, 0.4, 0.5, C.gold, leaf({ tip: C.goldTip, sub: 0, shards: 16 })); });
    part('giantHead', (g) => { rock(g, 0, 0.12, 0, 0.55, 0.5, 0.52); rock(g, 0, -0.18, 0.2, 0.46, 0.26, 0.36, { sub: 0 }); g.box(0, 0.24, 0.42, 0.46, 0.1, 0.16, C.dark, { rx: 0.2 }); for (const s of [-1, 1]) g.box(s * 0.2, 0.09, 0.5, 0.09, 0.055, 0.05, eye, glow); moss(g, 0, 0.52, -0.08, 0.5, 0.2, 0.46); });
    part('giantArm', (g) => { rock(g, 0, -0.55, 0, 0.42, 0.75, 0.42); rock(g, 0, -1.3, 0.08, 0.4, 0.4, 0.42, { sub: 0 }); moss(g, 0, -0.1, 0, 0.42, 0.26, 0.42); });
    part('giantFist', (g) => { rock(g, 0, -0.5, 0, 0.46, 0.75, 0.46); rock(g, 0, -1.25, 0.05, 0.66, 0.55, 0.66); for (let i = 0; i < 3; i++) rock(g, -0.4 + i * 0.4, -1.5, 0.45, 0.22, 0.26, 0.26, { sub: 0 }); g.box(0, -0.45, 0.42, 0.06, 0.34, 0.05, C.blue, { glow: 0.6 }); });
    part('giantLeg', (g) => { rock(g, 0, -0.4, 0, 0.5, 0.66, 0.5); rock(g, 0, -1.15, 0.12, 0.58, 0.46, 0.7); moss(g, 0, -0.78, 0.25, 0.4, 0.16, 0.42); });
    part('boulder', (g) => { rock(g, 0, 0, 0, 1, 0.92, 0.95); g.blob(0.1, 0.72, 0, 0.6, 0.3, 0.55, C.moss, { sub: 0 }); });
    part('bird', (g) => { for (const s of [-1, 1]) { g.tri([0, 0, 0.16], [s * 0.55, 0.0, -0.06], [0, 0, -0.14], [0.08, 0.07, 0.09], {}).tri([0, 0, -0.14], [s * 0.55, 0.0, -0.06], [0, 0, 0.16], [0.08, 0.07, 0.09], {}); } });
    /* 이긴 거인의 몸에 피는 작은 꽃: 다섯 잎과 노란 가운데 */
    part('bloom', (g) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + 0.5, c = a - 0.5, n = [0, 1, 0], o = { leaf: 0.3 }, col = [0.98, 0.5, 0.68], t = [Math.sin(a) * 0.17, 0.1, Math.cos(a) * 0.17], u = [Math.sin(b) * 0.11, 0.075, Math.cos(b) * 0.11], w = [Math.sin(c) * 0.11, 0.075, Math.cos(c) * 0.11], z = [0, 0.05, 0]; g.tri(z, w, t, col, o, n, n, n).tri(z, t, u, col, o, n, n, n).tri(z, t, w, col, o, n, n, n).tri(z, u, t, col, o, n, n, n); } g.blob(0, 0.09, 0, 0.045, 0.04, 0.045, [1, 0.78, 0.2], { sub: 0, glow: 0.25 }); g.box(0, -0.06, 0, 0.014, 0.14, 0.014, C.moss); });
    /* 거인의 몸에 앉은 새. 나는 새는 bird */
    part('perch', (g) => { const dark = [0.13, 0.14, 0.2], pale = [0.86, 0.78, 0.62]; g.blob(0, 0.17, 0, 0.12, 0.13, 0.19, dark, { sub: 1, rx: -0.45 }); g.blob(0, 0.15, 0.07, 0.09, 0.1, 0.13, pale, { sub: 1, rx: -0.45 }); g.blob(0, 0.34, 0.1, 0.085, 0.08, 0.09, dark, { sub: 1 }); g.box(0, 0.33, 0.2, 0.02, 0.018, 0.05, [0.95, 0.6, 0.15]); g.box(0, 0.12, -0.24, 0.045, 0.015, 0.13, dark, { rx: 0.35 }); });
    // 실루엣 시험용 부품. 본체·머리·좌우 부위 네 축만 써서 기존 묶음 그리기에 싣는다.
    for (const b of Isle.list) {
      const { rig, skill, key } = b;
      const tint = (hex: string) => [1,3,5].map(i => Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2));
      const c = tint(b.coat), t = tint(b.trim), h = b.height, w = b.radius;
      if (b.id==='108') {
        // Independent six-legged stump silhouette: split heartwood, rings, and gold sap.
        const bark=[.195,.105,.045], inner=[.48,.27,.09], sap=[1,.57,.11];
        part(key,g=>{
          // G.tube's origin is its base, not its midpoint. Keep trunk firmly on the ground.
          g.tube(0,-1.60,0,1.38,1.02,3.36,11,bark,{cap:1,j:.12,ao0:.53,seg:3,bend:.13,jag:.15});
          for(let j=0;j<11;j++){const a=j*Math.PI*2/11;
            g.tube(Math.sin(a)*1.10,-1.46,Math.cos(a)*1.10,.20,.09,3.1,5,j%3?bark:inner,{rz:Math.sin(a)*.11,rx:-Math.cos(a)*.11,j:.12,seg:2});
            g.blob(Math.sin(a)*.94,-1.13,Math.cos(a)*.94,.43,.37,.43,C.moss,{sub:0,rough:.23});
          }
          // Three exposed growth rings and clustered amber eyes read from any side of the arena.
          for(let side=0;side<3;side++){const a=side*Math.PI*2/3,nx=Math.sin(a),nz=Math.cos(a), tx=Math.cos(a),tz=-Math.sin(a), r=1.22;
            g.blob(nx*r,-.02,nz*r,.67,.76,.19,inner,{sub:1,rough:.08,ry:a});
            for(let j=0;j<4;j++){const u=.18+j*.13;for(let i=0;i<18;i++){
              const t=i*Math.PI/9,x=Math.sin(t)*u;g.box(nx*(r+.18)+tx*x,Math.cos(t)*u*1.09,nz*(r+.18)+tz*x,.033,.067,.026,j===0?sap:bark,{ry:a,rz:-t,glow:j===0?.58:0});
            }}
            for(const dx of [-.33,.33])g.box(nx*(r+.12)+tx*dx,.77,nz*(r+.12)+tz*dx,.12,.075,.04,sap,{ry:a,glow:.85});
          }
        });
        part(key+'Head',g=>{
          g.tube(0,-.36,0,.98,.68,.85,9,bark,{cap:1,capCol:inner,j:.16,jag:.24});
          for(let j=0;j<6;j++){const a=j*Math.PI/3;
            g.tube(Math.sin(a)*.57,-.07,Math.cos(a)*.57,.23,.035,1.65,6,bark,{rz:-Math.sin(a)*.68,rx:Math.cos(a)*.68});
            g.blob(Math.sin(a)*.95,.85,Math.cos(a)*.95,.66,.43,.66,j%2?C.gold:C.goldTip,leaf({tip:C.goldTip,sub:0,shards:18}));
          }
          g.blob(0,.65,0,.78,.36,.74,C.gold,leaf({tip:C.goldTip,sub:1,shards:26}));
        });
        part(key+'Foot',g=>{
          // Paired roots point inward along local -z, connecting each support to the trunk.
          for(const s of [-1,1]){
            g.tube(s*.53,.06,.61,.13,.32,2.80,7,bark,{rx:-1.32,rz:s*.13,j:.12,seg:2});
            g.tube(s*.27,.56,-1.92,.34,.47,1.00,7,bark,{rx:-1.08,rz:s*.2,j:.10});
            g.blob(s*.48,.11,.14,.35,.29,.52,inner,{sub:0,rough:.16});
            g.box(s*.48,.29,.16,.13,.08,.12,sap,{glow:.55});
          }
        });
        part(key+'Crest',g=>{for(let j=0;j<18;j++){const a=j*Math.PI/9;g.box(Math.sin(a)*.88,Math.cos(a)*.88,0,.10,.15,.08,sap,{glow:.9,rz:-a});}});
        continue;
      }

      const wings = ['bee','bat','moth','pecker'].includes(rig), legs = ['stag','goat','squirrel','newt'].includes(rig);
      const y = Isle.center(b), deep = legs || rig === 'seal' ? w*1.32 : w*.78;
      part(key, g => {
        g.blob(0,0,0,w*.82,h*.24,deep,c,{rough:.07});
        g.blob(0,-h*.09,deep*.33,w*.61,h*.135,deep*.69,t,{rough:.04});
        if (rig === 'shell' || rig === 'toad') {
          for (let i=0;i<3;i++) {
            const q = 1-i*.15;
            g.box(0,h*(.12+.105*i),-w*.2,w*q,h*.058,w*.72*q,c,{ry:i*.18,top:.92});
            g.box(0,h*(.16+.105*i),-w*.2,w*q,h*.012,w*.74*q,i===2?C.moss:t,{ry:i*.18});
          }
        } else if (rig === 'snail') {
          g.blob(0,h*.2,-.12,w*.88,h*.36,w*.8,c,{});
          for (const s of [-1,1]) for (let j=0;j<12;j++) {
            const r = w*j*.046;
            g.box(s*w*(.9-j*.013),h*.2+r*Math.sin(j*.62),-.12+r*Math.cos(j*.62),.045,.055,.055,t);
          }
        } else if (rig === 'bell' || rig === 'reed') {
          if (rig === 'bell') g.blob(0,.16,0,w*1.19,.38,w*1.19,t,{rough:.04});
          for (let j=0;j<9;j++) {
            const a=j*.7;
            g.tube(w*.48*Math.sin(a),-.82,w*.48*Math.cos(a),.02,.08,rig==='reed'?1.4+j%3*.16:.9,4,j%2?c:t,{rz:.18*Math.sin(a),bend:.09});
          }
        } else if (rig === 'siphon') {
          for(const s of [-1,0,1]) {
            g.tube(s*.48,-y,0,.29,.22,1.3,7,c,{cap:true});
            g.tube(s*.48,1.25-y,0,.29,.28,.14,8,t,{cap:true,capCol:soot});
          }
        } else if (rig === 'halo') {
          for(let j=0;j<12;j++) g.box(Math.sin(j*.524)*.77,Math.cos(j*.524)*.77,0,.16,.1,.1,t,{rz:-j*.524,glow:.5});
        } else if (rig === 'squirrel') {
          for(let j=0;j<5;j++) g.blob(0,.1*j,-.53-j*.065,.24,.24,.22,j%2?c:t,{sub:0});
        } else if (rig === 'newt' || rig === 'goby' || rig === 'seal') {
          g.blob(0,0,-deep,w*.38,h*.23,w*.85,t,{sub:0});
          if(rig==='newt') g.box(0,.16,-deep,.035,.18,w*.72,c,{rx:.18});
        } else if (rig === 'shrimp') {
          for(let j=0;j<4;j++) g.box(0,.18,-.16*j,w*.77,.11,.12,j%2?c:C.moss,{rx:.32});
        } else if (rig === 'wader') g.tube(0,0,.19,.12,.085,.83,6,c,{rx:.21});
        if (legs) for(const s of [-1,1]) g.box(s*w*.52,-y*.6,-deep*.51,w*.15,y*.53,w*.15,c);
        if (b.id === '027') {
          // Seed-pod tail and gold collar distinguish the forest bat from both cave bats.
          g.blob(0,-h*.12,-deep*.87,w*.35,h*.18,w*.45,t,{rough:.13,sub:0});
          for(let j=0;j<5;j++){ const a=j*1.2566;g.blob(Math.sin(a)*w*.61,.06,Math.cos(a)*w*.61,w*.18,.13,w*.18,t,{sub:0}); }
        }
        if (rig === 'bee') for(const j of [-1,1]) g.box(0,j*.13,0,w*.84,.05,.32,soot);
      });
      part(key+'Head',g=>{
        const size = w*(rig==='toad'?.64:rig==='wader'?.43:.53);
        g.blob(0,0,0,size,size*.88,size,c,{rough:.055});
        for(const s of [-1,1]) {
          g.blob(s*size*.49,size*.12,size*.77,size*.24,size*.31,size*.18,soot,{sub:0});
          g.box(s*size*.49,size*.18,size*.92,size*.094,size*.14,.025,eye,glow);
          if (rig==='goat'||rig==='stag') {
            g.tube(s*.19,.15,0,.12,.03,.77,6,t,{rz:-s*.42,rx:-.3});
            if (rig==='stag') for(const j of [1,2]) g.tube(s*(.18+.1*j),.19*j,-.08*j,.06,.015,.35,5,t,{rz:s*.28});
          }
          if (rig==='snail'||rig==='shrimp'||rig==='moth') g.tube(s*.13,0,.1,.04,.025,.41,4,t,{rz:-s*.39,rx:.4});
          if (rig==='bat'||rig==='squirrel') g.tube(s*.16,.14,0,.14,.016,.34,5,t,{rz:-s*.25});
        }
        if (b.id==='027') {
          for(let j=0;j<5;j++){const a=(j-2)*.55;
            g.tube(Math.sin(a)*size*.63,size*.52,0,.033,.015,size*.8,5,C.bark,{rz:-a*.65});
            g.blob(Math.sin(a)*size*.87,size*(1.05+.12*Math.cos(a)),0,size*.3,size*.32,size*.27,t,{sub:0,rough:.15});
          }
        }
        if (rig==='wader'||rig==='pecker') {
          g.tube(0,0,.12,.11,.014,rig==='wader'?.84:skill==='fall'?.48:.33,5,t,{rx:1.57});
          g.box(0,size,-.06,.06,.18,.09,t,{rx:-.45});
        }
      });
      for (const s of [-1,1]) part(key+s,g=>{
        if (b.id==='027') {
          const o={leaf:0.13}, v=[[0,.23,0],[s*w*1.82,.46,0],[s*w*1.04,-.63,-.12],[s*w*.48,-.27,.04]], n=[0,0,1];
          for(let j=1;j<3;j++){g.tri(v[0],v[j],v[j+1],c,o,n,n,n);g.tri(v[0],v[j+1],v[j],c,o,[0,0,-1],[0,0,-1],[0,0,-1]);}
          for(let j=0;j<3;j++)g.blob(s*w*(.4+j*.31),.12-j*.14,.025,.15,.075,.06,t,{sub:0});
        } else if (wings) {
          const bat=rig==='bat', fold=skill==='mirror';
          for(let j=0;j<3;j++) {
            const q=bat?1-j*.18:1-j*.1;
            g.blob(s*w*q*(bat?1.04:.73),.34-j*.29,-j*.1,w*q*(bat?1.17:.94),.33,.09,j===1?c:t,{sub:fold?0:1,rz:s*(.45-.42*j)});
          }
          g.box(s*w*.91,.22,.085,.105,.11,.025,c,{rz:.75});
          if(rig==='bee') g.blob(s*.22,-.29,0,.17,.19,.17,t,{sub:0});
        } else if (rig==='mantis'||rig==='shrimp') {
          g.box(s*.17,-.03,.22,.12,.13,.38,c,{ry:s*.45});
          g.box(s*.31,.19,.59,.09,.42,.14,t,{rx:skill==='parry'?-.4:.42,top:.16});
        } else if(legs||rig==='wader') {
          g.box(0,-y*.52,0,w*.16,y*.5,w*.14,rig==='wader'?t:c);
          g.box(0,-y+.06,.05,w*.19,.08,w*.23,soot);
        } else if(rig==='toad'||rig==='shell') {
          for (const j of [-1,0,1]) g.box(s*w*.29,-.18,j*w*.43,w*.26,.16,.13,c,{rz:-s*.6});
        } else g.blob(s*.12,-.05,0,w*.45,.12,.26,t,{sub:0,rz:-s*.4});
      });
    }
    const replacement = loadGiant();
    if (replacement) for (const n of giantNames) P[n].build = () => replacement[n].clone();
    return P;
  };
  // 마을 조각: 본체가 만든 모양을 그대로 가져와 이 풍경의 빛을 받게 한다
  land.fromMesh = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, out = new G(), p = g.attributes.position.array, q = g.attributes.normal.array, c = ((r, g, b) => { if (g > r * 1.35 && g > b * 1.2) return [0.35, 0.35, 0.35].map((k, i) => [r, g, b][i] * k * 0.8 + [0.105, 0.17, 0.035][i] * (1 - k)); const l = r * 0.3 + g * 0.6 + b * 0.1, w = [1.08, 0.98, 0.86]; return [r, g, b].map((v, i) => mix(v, l * w[i], 0.22) * 0.78); })(color.r, color.g, color.b); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, p[i * 3 + 1]); hi = Math.max(hi, p[i * 3 + 1]); } for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map(k => [p[(i + k) * 3], p[(i + k) * 3 + 1], p[(i + k) * 3 + 2]]), m = [0, 1, 2].map(k => [q[(i + k) * 3], q[(i + k) * 3 + 1], q[(i + k) * 3 + 2]]); out.tri(v[0], v[1], v[2], out.tone(c, 0.05), {}, m[0], m[1], m[2], v.map(a => 0.8 + 0.2 * (a[1] - lo) / (hi - lo || 1))); } return out; };
  land.batch = (kit, shapes, count, defs) => kit.batch(shapes, count, solidMat({ STATE: 1, ...defs }));

  /* ============================================================ 바닥에 눕는 것: 긴 그림자, 돌진하는 길. cap: 한꺼번에 그리는 수, order: 그리는 차례 ============================================================ */
  land.makeQuads = (kit, cap = 128, order = 1.9) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    const s = kit.inst(g, cap, [['iA', 4], ['iB', 4], ['iC', 4]], new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: uni(),
      vertexShader: 'attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vC; varying vec2 vK, vM, vZ; void main() { vP = position.xz; vC = iC; vK = iB.yz; float s = sin(iB.x), c = cos(iB.x), a = position.x * iA.w, b = iB.y > 1.5 && iB.y < 2.5 || abs(iB.y - 5.0) < 0.5 ? (position.z * 2.0 - 1.0) * iA.z : position.z * iA.z; vM = vec2(a, position.z * iA.z); vZ = iA.zw; vec3 at = vec3(iA.x + a * c + b * s, 0.035 + iB.w, iA.y - a * s + b * c); if (iB.y > 6.5) at = vec3(iA.x + b * s, iB.w + (position.x * 0.5 + 0.5) * iA.w, iA.y + b * c); vec4 v = viewMatrix * vec4(at, 1.0); if (iB.y > 2.5) v.xyz *= 0.85; else if (iB.y > 0.5) v.xyz *= 0.94; gl_Position = projectionMatrix * v; }', // 비와 무너짐의 표시(3~8)는 화면의 같은 자리에서 깊이만 당겨, 앞을 가린 풀 위로 보인다. 적의 예고(1, 2)는 주인공의 발 위로 올라오지 않을 만큼만 당긴다
      // 종류: 0 그림자, 1 돌진 예고 (1.25: 네 변이 또렷한 것. 거인의 길은 이 네모의 안이 곧 맞는 자리다), 2 둥근 예고 (p = 0→1로 차오르고, 다 차면 떨어진다)
      fragmentShader: 'uniform float uTime; uniform sampler2D uNoise; const vec3 S = ' + v3(SUN) + '; varying vec2 vP; varying vec4 vC; varying vec2 vK, vM, vZ;\n' + MARK + '\nvoid main() { if (vK.x > 2.5) gl_FragColor = groundMark(vK.x, vP, vM, vZ, vK.y, vC); else if (vK.x < 0.5) { float e = length(vec2(vP.x, max(0.0, abs(vP.y - 0.45) * 2.0 - 0.3))); gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.35, e) * (1.0 - vP.y * 0.45)); } else if (vK.x > 1.5) { vec2 q = vec2(vP.x, vP.y * 2.0 - 1.0); float r = length(q), w = fwidth(r) * 1.5, rim = smoothstep(1.0, 1.0 - w, r) * smoothstep(0.90 - w, 0.92, r), fill = smoothstep(vK.y, vK.y - 0.06 - w, r), lead = smoothstep(0.07 + w, 0.0, abs(r - vK.y)), tick = step(0.55, fract(atan(q.x, q.y) * 1.9099 + uTime * 0.35)) * smoothstep(0.76, 0.78, r) * smoothstep(0.88, 0.86, r); if (r > 1.0) discard; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0, 0.75, 0.35), lead * 0.7), vC.a * (0.13 + rim * 0.75 + fill * 0.30 + lead * 0.5 + tick * 0.4)); } else { float hard = step(1.1, vK.x), far = (1.0 - vP.y) * vZ.x, e = mix(smoothstep(1.0, 0.93, abs(vP.x)), 1.0, hard), side = max(smoothstep(0.8, 0.9, abs(vP.x)), hard * max(step(far, 0.3), step(vP.y * vZ.x, 0.12))), arrow = step(0.62, fract(vP.y * 7.0 + abs(vP.x) * 0.55 - uTime * 1.4)), fill = step(vP.y, vK.y); gl_FragColor = vec4(vC.rgb, vC.a * e * (0.16 + side * 0.6 + arrow * 0.2 + fill * 0.26) * mix(smoothstep(1.0, 0.86, vP.y), 1.0, hard)); } }' })); s.m.renderOrder = order; return s;
  };

  /* ============================================================ 한데 모으기 ============================================================ */
  land.patch = { value: null };
  // 손에 든 지팡이: 던전의 모양을 이 풍경의 빛으로 그린다
  land.held = (kit) => { const g = kit.staffShape().build(), t = g.attributes.aT.array, n = t.length / 4, c = new Uint8Array(n * 4), k = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { c[i * 4] = t[i * 4]; c[i * 4 + 1] = t[i * 4 + 1]; c[i * 4 + 2] = t[i * 4 + 2]; c[i * 4 + 3] = 255; if (t[i * 4 + 3] > 9) k[i * 2 + 1] = 150; } for (const a of ['aT', 'aB', 'aO']) g.deleteAttribute(a); g.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(k, 2, true)); const m = new THREE.Mesh(g, solidMat({ HELD: 1 })); m.frustumCulled = false; m.scale.setScalar(1 / 8); return m; };
  land.plain = (c) => { const m = new THREE.MeshLambertMaterial({ flatShading: true }); m.color.setRGB(...c); m.userData.shared = true; return m; };
  const covered = (t) => MageTowerRules.hides(t.x, t.z);
  land.build = (kit, phone) => {
    const group = new THREE.Group(), NEAR = phone ? [1900, 3400, 5200] : [5000, 9500, 15000], SIZE = phone ? [30, 36, 42] : [46, 58, 68]; let size = SIZE[1], lv = -1;
    R = F.rng(6061); U.uNoise.value = makeNoise(); U.uMap.value = makeMap(); U.uEye.value = new THREE.Vector3(); U.uSee.value = new THREE.Vector4(0, 0, 0, 0); U.uL = kit.U.uL; U.uLc = kit.U.uLc; for (const k of ['uBentA', 'uBentB', 'uBentOn', 'uKeep', 'uKeepR', 'uKeepOn']) U[k] = kit.fx.u[k]; land.patch.value = new THREE.Vector4(0, 0, size, 0);
    makeGround(group); makeSky(group); makeWater(group); const statics = makeStatics(group); const flowerCount = phone ? 260 : 900, prepareGrass = makeGrass(kit, group, NEAR[2], size, flowerCount); const woods = makeWoods(kit, group, phone, statics.find(m => m.userData.trunk), statics.find(m => m.userData.scenery)); const tower = MageTower.make(group, phone, { common: COMMON, uniforms: U, edge: F.edge }); // 마을 뒤의 마탑
    const tall = T.makeTallGrass(group, { patches: F.GRASS, inside: F.grassIn, random: F.rng(1313), phone, uniforms: uni(), head: COMMON + GRASS_TONE + BENT, body: SCENERY + SPELL, out: OUT }); // 숨는 풀숲
    return { group, statics, grass(level) { if (level === lv) return; lv = level; size = land.patch.value.z = SIZE[level]; }, prepareGrass(camera) { woods.prepare(prepareGrass(camera, NEAR[lv < 0 ? 2 : lv], flowerCount)); }, step(dt, eye, yaw, fov, aspect, foot) {
      meadow.value = land.meadowWeight(foot.x, foot.z);
      ridge.value = land.ridgeEnabled ? meadow.value : 0;
      U.uTime.value += dt; U.uEye.value.copy(eye); U.uFoot.value.set(foot.x, foot.high, foot.z); const fx = -Math.sin(yaw), fz = -Math.cos(yaw), tan = Math.tan(fov * Math.PI / 360) * aspect * 1.08 + 0.05; land.patch.value.x = eye.x + fx * size * 0.36; land.patch.value.y = eye.z + fz * size * 0.36; woods.step(eye, fx, fz, tan); tall.step(eye.x, eye.z, Math.max(0, lv)); return tower.step(eye, foot); }, tower };
  };
  return land;
})();
export default FieldLand;
