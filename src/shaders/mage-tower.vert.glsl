/* 마탑의 돌. 앞에 field-land의 COMMON과 mage-tower-depth.glsl이 붙는다
   aC = 색, aK = (빛나는 곳의 번호, 가려짐). 번호: 1~9 단의 고리, 11~19 단의 창, 20 수정 */
attribute vec3 aC; attribute vec2 aK;
varying vec3 vW, vN, vC; varying vec2 vK; varying float vZ;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0); vW = position; vN = normal; vC = aC; vK = aK; vZ = -mv.z;
  vec4 p = projectionMatrix * mv; if (vZ > uFar.z) p.z = towerNdc(vZ) * p.w; // 먼 꼭짓점이 그리는 거리의 끝에서 잘리지 않게 한다
  gl_Position = p;
}
