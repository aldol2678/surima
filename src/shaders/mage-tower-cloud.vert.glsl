/* 마탑의 목에 걸린 구름 띠와 수정의 빛. aQ.xy != 0이면 카메라를 보는 판이다 (수정의 빛) */
attribute vec2 aQ;
varying vec3 vW; varying vec2 vQ; varying float vZ;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0); mv.xy += aQ; vW = position; vQ = aQ; vZ = -mv.z;
  vec4 p = projectionMatrix * mv; if (vZ > uFar.z) p.z = towerNdc(vZ) * p.w;
  gl_Position = p;
}
