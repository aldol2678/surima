/* 번개 줄: 흰 심, 그 둘레의 빛, 바깥의 어두운 테. 밝은 하늘과 풀 앞에서도 보이게 더하지 않고 덮어 그린다. 미리 보기(vCalm)는 흐르는 점선이다 */
varying vec4 vC;
varying vec2 vP;
varying float vCalm;

void main() {
  float e = 1.0 - abs(vP.x), core = smoothstep(0.45, 0.7, e), glow = smoothstep(0.0, 0.55, e), rim = smoothstep(0.0, 0.16, e) * (1.0 - smoothstep(0.16, 0.34, e));
  float dash = vCalm > 0.5 ? step(0.45, fract(vP.y * 9.0 - uTime * 2.2)) : 1.0;
  vec3 c = mix(mix(vC.rgb, vec3(0.05, 0.08, 0.2), rim * 0.7), vec3(1.0), core) * (1.0 + 0.8 * core);
  gl_FragColor = vec4(c, vC.a * max(core, glow * 0.8) * dash);
  #include <colorspace_fragment>
}
