/* 빗줄기: 줄기 하나가 얇은 판 하나다. 앞에 COMMON이 붙는다
   position: x -1~1, y 0~1. iA: 자리(반지름 0~1, 각), 씨앗, 빠르기 */
attribute vec4 iA;
varying vec3 vK;

void main() {
  float top = 26.0, fall = uTime * (21.0 + iA.w * 8.0) + iA.z * 90.0, y = top - mod(fall, top + 2.0), turn = floor(fall / (top + 2.0));
  // 떨어질 때마다 자리를 옮긴다
  float a = iA.y + turn * 2.4, r = sqrt(fract(iA.x + turn * 0.618)) * uRain.z;
  vec2 lean = vec2(0.085, -0.05);
  vec3 foot = vec3(uRain.x + cos(a) * r, 0.0, uRain.y + sin(a) * r);
  float len = 1.1 + iA.w * 0.9, h = max(0.0, y) + position.y * len;
  vec3 w = foot + vec3(lean.x * h, h, lean.y * h), v = w - cameraPosition;
  float l = length(v);
  vec3 side = normalize(vec3(v.z, 0.0, -v.x) + 1e-4);
  w += side * position.x * max(0.011, l * 0.00095); // 멀어도 한 점은 넘게
  vK = vec3(position.y, position.x, uRain.w * smoothstep(0.6, 2.2, l) * step(iA.z, uRain.w * 1.2) * (0.5 + 0.5 * iA.w));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
