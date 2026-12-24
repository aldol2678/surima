/* 기둥 위의 화살. 신호라서 하늘빛에 바래지 않게 색조 보정을 거치지 않는다 */
varying vec4 vC;

void main() {
  gl_FragColor = vC;
  #include <colorspace_fragment>
}
