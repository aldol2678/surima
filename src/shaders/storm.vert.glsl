/* 비구름과 비의 장막. aPart: 0 구름(납작한 지붕), 1 장막(원통). 크기는 비의 반지름에 맞춘다. 앞에 COMMON이 붙는다 */
attribute float aPart;
varying vec3 vW, vP;
varying float vPart;

void main() {
  vP = position;
  vPart = aPart;
  float h = aPart < 0.5 ? 27.0 + position.y * 3.5 : position.y * 28.0;
  vec2 lean = vec2(0.085, -0.05) * h * step(0.5, aPart);
  vW = vec3(uRain.x + position.x * uRain.z * (aPart < 0.5 ? 2.5 : 1.0) + lean.x, h, uRain.y + position.z * uRain.z * (aPart < 0.5 ? 2.5 : 1.0) + lean.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
