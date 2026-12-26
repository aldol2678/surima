uniform vec2 uGain; uniform sampler2D uRamp; varying vec3 vN, vC, vP; varying vec4 vK;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  vec3 a = step(0.5, abs(vN)), b = vP + 0.5; /* 0과 1로 끊는다: 사이 값이 조금만 어긋나도 무늬가 깨진다 */ vec2 q = a.x > 0.5 ? b.yz : a.y > 0.5 ? b.xz : b.xy, g = floor(q * 3.999); float n = h(g + floor(vK.z * 97.0) + a.xy * 7.0), edge = max(abs(q.x - 0.5), abs(q.y - 0.5));
  float heat = clamp(vK.x + (n - 0.5) * 0.2 - smoothstep(0.38, 0.5, edge) * 0.08, 0.01, 0.99); vec3 c = texture2D(uRamp, vec2(heat, vK.y)).rgb;
  gl_FragColor = vec4(min(c * mix(vC, vec3(uGain.x), smoothstep(vK.w - 0.02, vK.w + 0.16, heat)), vec3(1.0)), 1.0);
}
