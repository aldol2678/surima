/* 가마솥의 물: 속성의 색 하나 또는 둘이 돌며 섞이고, 거품이 올라와 터진다.
   uBoil 거품의 양과 빠르기, uSwirl 도는 빠르기, uGlow 스스로 내는 빛, uCrust 굳은 껍질(흙, 용암), uKick 무언가 빠졌을 때의 물결 */
uniform float uTime, uBoil, uSwirl, uGlow, uCrust, uKick, uTwo;
uniform vec3 uA, uB;
varying vec2 vP;

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0)), f.x), f.y); }

void main() {
  float r = length(vP); if (r > 1.0) discard;
  // 가운데일수록 빨리 돈다
  float turn = uTime * (0.25 + 1.6 * uSwirl) * (1.3 - r), c = cos(turn), s = sin(turn); vec2 q = mat2(c, -s, s, c) * vP;
  float band = noise(q * 2.6 + vec2(0.0, uTime * 0.12)) * 0.65 + noise(q * 6.0 - uTime * 0.2) * 0.35;
  vec3 col = mix(uA, uB, uTwo * smoothstep(0.38, 0.62, band + 0.14 * sin(atan(q.y, q.x) * 2.0 + r * 5.0)));
  col *= 0.62 + 0.5 * band;
  // 거품: 칸마다 하나씩 자라다가 터진다
  float pop = 0.0, grid = mix(3.5, 7.0, uBoil);
  for (int k = 0; k < 2; k++) {
    vec2 g = vP * grid + float(k) * 7.3, id = floor(g), f = fract(g) - 0.5; float seed = h2(id + float(k) * 3.1);
    float live = fract(uTime * (0.35 + 1.5 * uBoil) * (0.6 + seed) + seed * 9.0), size = 0.12 + 0.3 * live * (0.5 + seed);
    float d = length(f + (vec2(h2(id + 1.7), h2(id + 4.2)) - 0.5) * 0.4), on = step(seed, uBoil * 1.25) * (1.0 - smoothstep(0.8, 1.0, live));
    pop += on * (smoothstep(size, size * 0.72, d) * 0.35 + smoothstep(size * 0.3, 0.0, length(f + vec2(0.06, -0.08) * size * 4.0)) * 0.7 + smoothstep(0.03, 0.0, abs(d - size)) * 0.5);
  }
  col += pop * (0.35 + 0.65 * uGlow) * mix(vec3(1.0), uA, 0.35);
  // 껍질: 어두운 판과 그 틈의 빛
  float plate = noise(q * 3.3 + 11.0), crack = smoothstep(0.08, 0.0, abs(plate - 0.5)) + smoothstep(0.05, 0.0, abs(noise(q * 5.5 + 3.0) - 0.5)) * 0.6;
  vec3 crust = mix(vec3(0.07, 0.05, 0.045), uA * (1.3 + uGlow), min(1.0, crack));
  col = mix(col, crust, uCrust * smoothstep(0.25, 0.6, plate + 0.25));
  // 빠진 자리의 물결과 가장자리의 그늘
  col += uKick * 0.5 * smoothstep(0.04, 0.0, abs(fract(r * 3.0 - uTime * 2.2) - 0.5) - 0.42) * (1.0 - r);
  col *= mix(1.0, 0.45, smoothstep(0.72, 1.0, r));
  gl_FragColor = vec4(col * (0.55 + 0.9 * uGlow), 1.0);
  #include <colorspace_fragment>
}
