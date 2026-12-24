/* 솥 위로 오르는 김과 불티, 마법 구슬 둘레의 빛: 점 하나가 입자 하나다. 움직임은 모두 여기서 계산하고 자바스크립트는 숫자 몇 개만 바꾼다.
   aSeed: 입자마다 정해진 난수 넷. uKind 0 김(크고 흐리다), 1 불티(작고 밝다, 빨리 튀어 오른다), 2 구슬의 빛(제자리에서 숨쉰다) */
attribute vec4 aSeed;
uniform float uTime, uAmount, uSwirl, uRise, uSpread, uSize, uKind, uView, uBurst;
varying float vAlpha, vHot;

void main() {
  float speed = mix(0.32, 0.55, aSeed.y) * (1.0 + uKind * 1.6 + uBurst * 1.5), live = fract(uTime * speed + aSeed.x);
  float ang = aSeed.z * 6.2832 + live * (1.5 + 7.0 * uSwirl) * (aSeed.w - 0.3), rad = sqrt(aSeed.y) * uSpread * (0.55 + live * (0.9 + uBurst));
  vec3 p = vec3(cos(ang) * rad, live * uRise * (0.55 + aSeed.w * 0.7) * (1.0 + uBurst * 0.6), sin(ang) * rad);
  if (uKind > 0.5 && uKind < 1.5) p.y = uRise * (live * 1.9 - live * live * 1.5) * (0.5 + aSeed.w);   // 불티는 튀었다가 떨어진다
  if (uKind > 1.5) p = vec3(0.0);
  float on = step(aSeed.x, uAmount);                                                              // 양이 줄면 뒤 번호부터 사라진다
  vAlpha = on * smoothstep(0.0, 0.12, live) * (1.0 - smoothstep(0.55, 1.0, live)); vHot = 1.0 - live;
  if (uKind > 1.5) { vAlpha = uAmount; vHot = 1.0; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = uSize * (uKind < 0.5 ? 0.45 + live * 1.3 : uKind < 1.5 ? 0.6 + aSeed.w * 0.6 : 1.0 + 0.08 * sin(uTime * 5.0));
  gl_PointSize = max(1.0, size * projectionMatrix[1][1] * uView * 0.5 / max(0.1, -mv.z));
  gl_Position = projectionMatrix * mv;
}
