/* 구름 띠: 가까울수록 짙다. 가까이서는 관과 수정을 가리고, 멀리서는 옅은 띠만 남는다
   uCloud: 탑의 x, z, 띠의 반지름, 짙기(0~1). uGlow: 수정의 색 */
uniform vec4 uCloud; uniform vec3 uGlow; uniform float uHalo;
varying vec3 vW; varying vec2 vQ; varying float vZ;
void main() {
  gl_FragDepth = towerNdc(vZ) * 0.5 + 0.5;
  if (uHalo > 0.5) { float r = length(vQ) / uHalo, k = pow(max(0.0, 1.0 - r), 2.6); gl_FragColor = vec4(uGlow * k * (0.9 + 0.12 * sin(uTime * 1.3)), 1.0); } // 수정의 빛 (더해 그린다)
  else {
    vec2 q = vW.xz - uCloud.xy; float r = length(q) / uCloud.z; vec2 p = vW.xz * 0.011 + vW.y * 0.07;
    float a = texture2D(uNoise, p + uTime * vec2(0.004, 0.0015)).g, b = texture2D(uNoise, p * 2.7 - uTime * vec2(0.003, 0.006)).r;
    float k = smoothstep(0.36, 0.7, a * 0.75 + b * 0.45 + 0.3 * (1.0 - r) - 0.18 * r) * (1.0 - smoothstep(0.35, 1.0, r)) * uCloud.w; // 가장자리는 덩어리째 풀린다
    vec3 v = normalize(vW - cameraPosition); float s = max(0.0, dot(v, S));
    vec3 c = mix(vec3(0.40, 0.31, 0.40), vec3(1.7, 0.78, 0.33), pow(s, 2.0) * 0.6 + 0.16 + b * 0.22) + uGlow * 0.35 * (1.0 - smoothstep(0.0, 0.45, r)); // 구름 속에 수정의 빛이 번진다
    gl_FragColor = vec4(towerAir(dull(c), vW, 0.5), k);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
