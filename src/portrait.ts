/* 도감과 캐릭터 창의 그림. 들판의 모델을 작은 화면에 한 번 그려 도트로 옮긴다. 모델이 바뀌면 그림도 따라 바뀐다.
   빛은 셋으로 나누고 둘레에 검은 선을 둘러 HUD와 메뉴의 도트와 같은 느낌을 낸다 */
type Part = { geo: any; x: number; y: number; z: number };
type Shot = { parts?: Part[]; hero?: { geo: any; own: Record<string, unknown>; bones: number }; at: number[]; size: number; yaw: number; tilt?: number; shade?: boolean };

const Portrait = (() => {
  const VERT = `
    attribute vec4 aC; attribute vec2 aK; varying vec3 vC, vN; varying float vG;
    #ifdef SKIN
      attribute vec4 aB, aW; uniform vec4 uBone[SKIN * 3]; uniform vec3 uDye[6];
    #endif
    void main() {
      vec3 p = position, n = normal; vC = aC.rgb * aC.rgb * mix(0.55, 1.0, aC.a); vG = aK.y;
      #ifdef SKIN
        ivec4 b = ivec4(aB + 0.5) * 3; vec4 q = vec4(position, 1.0), r0 = uBone[b.x] * aW.x + uBone[b.y] * aW.y + uBone[b.z] * aW.z + uBone[b.w] * aW.w, r1 = uBone[b.x + 1] * aW.x + uBone[b.y + 1] * aW.y + uBone[b.z + 1] * aW.z + uBone[b.w + 1] * aW.w, r2 = uBone[b.x + 2] * aW.x + uBone[b.y + 2] * aW.y + uBone[b.z + 2] * aW.z + uBone[b.w + 2] * aW.w;
        p = vec3(dot(r0, q), dot(r1, q), dot(r2, q)); n = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)); int dye = int(aK.x * 10.2 + 0.5); if (dye > 0) vC *= uDye[dye - 1] * 2.0;
      #endif
      vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
    }`, FRAG = `
    varying vec3 vC, vN; varying float vG;
    void main() { float l = dot(normalize(vN), normalize(vec3(-0.5, 0.75, 0.6))), s = l > 0.62 ? 1.75 : l > 0.12 ? 1.15 : 0.6; vec3 c = vC * mix(s, 2.2, vG); gl_FragColor = vec4(pow(clamp(c * 1.25, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); }`;
  let world: any = null, eye: any = null;
  // n: 한 변의 도트 수. 그린 캔버스를 돌려준다. 그리지 못하면(그래픽 칩을 잃은 동안) 빈 캔버스다
  function take(o: Shot, n = 48): HTMLCanvasElement {
    const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d')!; world = world || new THREE.Scene(); eye = eye || new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    const made: any[] = [], mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, ...(o.hero ? { defines: { SKIN: o.hero.bones }, uniforms: { uBone: o.hero.own.uBone, uDye: o.hero.own.uDye } } : {}) });
    const add = (geo: any, a = 0, b = 0, c = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.position.set(a, b, c); world.add(m); made.push(m); }; if (o.hero) add(o.hero.geo); for (const p of o.parts || []) add(p.geo, p.x, p.y, p.z);
    const [ax, ay, az] = o.at, t = o.tilt === undefined ? 0.2 : o.tilt, h = o.size / 2; eye.left = -h; eye.right = h; eye.top = h; eye.bottom = -h; eye.updateProjectionMatrix(); eye.position.set(ax + Math.sin(o.yaw) * Math.cos(t) * 30, ay + Math.sin(t) * 30, az + Math.cos(o.yaw) * Math.cos(t) * 30); eye.lookAt(ax, ay, az); eye.updateMatrixWorld();
    const to = new THREE.WebGLRenderTarget(n, n, { generateMipmaps: false }), px = new Uint8Array(n * n * 4), R = renderer, was = R.getRenderTarget(), color = R.getClearColor(new THREE.Color()), alpha = R.getClearAlpha(), auto = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate;
    R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false; R.setRenderTarget(to); R.setClearColor(0, 0); R.clear(); R.render(world, eye); try { R.readRenderTargetPixels(to, 0, 0, n, n, px); } catch (e) { /* 그릴 수 없다 */ } R.setRenderTarget(was); R.setClearColor(color, alpha); R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = need;
    for (const m of made) world.remove(m); mat.dispose(); to.dispose();
    const img = x.createImageData(n, n), full = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && px[((n - 1 - j) * n + i) * 4 + 3] > 127;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, q = ((n - 1 - j) * n + i) * 4, on = full(i, j); if (!on && !(full(i - 1, j) || full(i + 1, j) || full(i, j - 1) || full(i, j + 1))) continue; for (let c = 0; c < 3; c++) img.data[k + c] = !on ? [28, 15, 10][c] : o.shade ? [70, 48, 34][c] : Math.round(px[q + c] / 17) * 17; img.data[k + 3] = 255; }
    x.putImageData(img, 0, 0); return cv;
  }
  return { take };
})();
export default Portrait;
