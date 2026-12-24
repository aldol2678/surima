/* 비구름: 하늘 한 조각이 어두워진다. 장막: 멀리서 비 오는 곳이 보인다 */
varying vec3 vW, vP;
varying float vPart;

void main() {
  float k = uRain.w, a;
  vec3 c;
  if (vPart < 0.5) {
    float r = length(vP.xz);
    vec4 n = texture2D(uNoise, vW.xz * 0.017 + uTime * 0.006), m = texture2D(uNoise, vW.xz * 0.052 - uTime * 0.009);
    float puff = n.r * 0.65 + m.g * 0.45;
    a = smoothstep(1.0, 0.45, r + (0.5 - puff) * 0.9) * k * 0.96;
    c = mix(vec3(0.070, 0.080, 0.105), vec3(0.21, 0.22, 0.27), smoothstep(0.35, 0.75, puff));
    c += vec3(1.0, 0.50, 0.20) * smoothstep(0.55, 1.0, r) * max(0.0, dot(normalize(vP.xz + 1e-4), normalize(S.xz))) * 0.45; // 해를 보는 가장자리
  } else {
    float u = atan(vP.z, vP.x) / 6.2831853; // 한 바퀴에 무늬가 딱 맞게 돌고(12, 32번), 이어지는 자리에서 흐린 밉맵을 고르지 않게 한다
    float n = textureLod(uNoise, vec2(u * 12.0, vP.y * 0.22 + uTime * 0.55), 0.0).r, m = textureLod(uNoise, vec2(u * 32.0, vP.y * 0.5 + uTime * 0.9), 0.0).g;
    a = k * (0.10 + 0.32 * smoothstep(0.45, 0.8, n * 0.6 + m * 0.45)) * smoothstep(0.0, 0.10, vP.y) * smoothstep(2.0, 9.0, distance(vW, cameraPosition));
    c = vec3(0.30, 0.36, 0.44);
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a);
  //OUT
}
