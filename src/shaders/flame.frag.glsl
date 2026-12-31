// 카메라에서 본 불길의 온도. 아래쪽은 덩어리, 끝으로 갈수록 얇게 끊어지는 혀 모양.
uniform vec2 uGain;
uniform float uTime;
uniform sampler2D uFlow;
in vec3 w;
in vec2 uv;
flat in vec4 shape;
in float fade;
out vec4 outColor;
vec3 flame(float k) {
  vec3 c = mix(vec3(0.22,0.018,0.042),vec3(0.93,0.052,0.033),smoothstep(0.0,0.38,k));
  c = mix(c,vec3(1.0,0.48,0.07),smoothstep(0.35,0.72,k));
  return mix(c,vec3(1.0,0.95,0.71),smoothstep(0.65,1.0,k));
}
void main() {
  float mode = shape.x, heat = shape.y, seed = shape.z, a, solid = 0.88;
  float x = abs(uv.x), y = uv.y * 0.5 + 0.5, d = length(uv);
  if (mode < 0.5) {
    float core = 1.0 - smoothstep(0.04,0.36,x);
    heat *= 0.57 + 0.43 * core;
    a = 0.66 * core + 0.42 * (1.0-x);
    solid = 0.32 + 0.48 * core;
  } else if (mode < 1.5) {
    vec2 p = vec2(uv.x * 0.28 + seed, y * 0.38 - uTime * 0.87);
    vec3 wind = texture(uFlow,p).rgb;
    vec3 vein = texture(uFlow,p * vec2(1.8,1.4) - vec2(seed, uTime * 0.4)).rgb;
    float bend = (wind.r - 0.5) * y * 0.85 + 0.15 * sin(seed*17.0 + y*6.0 + uTime*8.0) * y;
    float v = 1.0 - y - abs(uv.x + bend) * 0.92 + (wind.r + vein.g - 1.0)*0.47;
    a = smoothstep(0.01,0.16,v) * smoothstep(0.0,0.18,y) * (1.0 - smoothstep(0.84,1.0,y));
    heat *= 0.26 + floor(clamp(v + wind.g * 0.13,0.0,1.0)*5.0)*0.19;
    solid = 0.72;
  } else if (mode < 2.5) {
    a = pow(max(0.0,1.0-d),2.6);
    solid = 0.05;
  } else if (mode < 3.5) {
    float rib = abs(uv.x - 0.15 * sin(uv.y*3.14));
    a = 1.0 - smoothstep(0.72,0.92,rib + pow(abs(uv.y),1.3));
    heat += (rib < 0.1 ? 0.29 : 0.08 * sign(uv.x));
  } else if (mode < 4.5) {
    // 붉은 별. 맥동하는 표면을 따라 어두운 균열과 백열하는 테두리가 안으로 쏠린다.
    vec2 p = vec2(atan(uv.y,uv.x) * 0.31831, d + uTime * 0.67);
    vec3 n = texture(uFlow,p + vec2(uTime * 0.11,0.0)).rgb;
    float shell = d + 0.11 * n.r + 0.08 * n.g;
    float rim = 1.0 - smoothstep(0.02,0.15,abs(shell-0.74));
    float pit = 1.0 - smoothstep(0.0,0.56,d);
    a = 1.0 - smoothstep(0.78,0.87,shell);
    heat *= 0.09 + 0.8 * rim + 0.8 * pit + 0.58 * (1.0 - smoothstep(0.02,0.26,n.b));
    solid = 0.97;
  } else {
    a = 1.0 - smoothstep(0.58,0.9,d);
    heat += 0.25 * (1.0-d);
    solid = 0.98;
  }
  a *= fade;
  if (a < 0.01) discard;
  // 여러 불혀와 잔광이 겹쳐도 적의 공격 테두리에 빛이 쌓이지 않게 한다.
  float visibility = 1.0 - seeWarn(w);
  a *= visibility * visibility;
  if (a < 0.005) discard;
  vec3 c = mix(flame(heat) * uGain.x, vec3(0.15,0.10,0.14), shape.w);
  outColor = vec4(c * a, solid * a);
}
