// 공격 범위 안에만 그린다. 어두운 바깥선과 밝은 안쪽 선으로 불꽃·얼음 양쪽에서 경계를 보인다.
uniform float uTime;
varying vec2 vP, vZ;
varying vec4 vC;
varying vec2 vK;
void main() {
  float p = clamp(vK.y, 0.0, 1.0);
  bool disc = vK.x > 1.5;
  vec2 q = vec2(vP.x, vP.y * 2.0 - 1.0);
  float d = disc ? length(q) : abs(q.x);
  float edge = (1.0 - d) * vZ.y;
  if (!disc) edge = min(edge, min(vP.y, 1.0 - vP.y) * vZ.x);
  float pixel = clamp(fwidth(edge), 0.018, 0.12);
  float stroke = max(0.058, pixel * 1.18);
  float border = 1.0 - smoothstep(stroke * 2.2, stroke * 2.2 + pixel, edge);
  float ink = 1.0 - smoothstep(0.0, stroke, edge);
  float along = disc ? d : vP.y;
  float w = clamp(fwidth(along), 0.005, 0.14);
  float lead = 1.0 - smoothstep(w, w + (disc ? 0.06 : 0.014), abs(along - p));
  float fill = 1.0 - smoothstep(p - w, p + w, along);
  float arrow = 0.0;
  if (disc) {
    if (d > 1.0) discard;
    arrow = step(0.53, fract(atan(q.x, q.y + 0.00001) * 1.90986 + uTime * 0.32))
          * smoothstep(0.64, 0.76, d) * (1.0 - border);
  } else {
    float chevron = fract(vP.y * min(7.0, vZ.x * 0.68) + d * 0.43 - uTime * 1.12);
    arrow = smoothstep(0.56, 0.68, chevron) * (1.0 - smoothstep(0.84, 0.99, chevron));
  }
  vec3 hot = mix(vC.rgb, vec3(1.0,0.91,0.59), max(lead * 0.88, arrow * 0.58));
  vec3 rim = mix(vC.rgb, vec3(1.0,0.83,0.50), 0.36 + 0.27 * p);
  vec3 color = mix(mix(hot, rim, border), vec3(0.18,0.026,0.06), ink);
  float alpha = max(0.17 + fill * 0.23 + lead * 0.48 + arrow * 0.32, border);
  gl_FragColor = vec4(color, min(1.0, vC.a * (alpha + 0.16 * border)));
}
