precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec4 uHero;
in vec3 position;
in vec4 iA, iB, iC;
out vec3 w;
out vec2 uv;
flat out vec4 shape;
out float fade;

void main() {
  // 같은 버퍼에 양 끝을 고정한 띠와 카메라를 보는 불꽃을 담는다.
  uv = position.xy;
  vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
  vec3 up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
  if (iA.w < 0.5) {
    vec3 delta = iB.xyz - iA.xyz;
    vec2 axis = vec2(dot(delta, right), dot(delta, up));
    axis /= max(length(axis), 0.0001);
    w = mix(iA.xyz, iB.xyz, 0.5 + 0.5 * uv.y) + (axis.x * up - axis.y * right) * uv.x * iB.w;
  } else {
    float c = cos(iB.z), s = sin(iB.z);
    vec2 q = mat2(c, s, -s, c) * (uv * iB.xy);
    w = iA.xyz + right * q.x + up * q.y;
  }
  vec3 d = iA.xyz - cameraPosition;
  float t = clamp(dot(uHero.xyz - cameraPosition, d) / max(dot(d,d), 0.0001), 0.0, 1.0);
  float nearHero = distance(uHero.xyz, cameraPosition + t*d);
  fade = iC.y * mix(0.25, 1.0, smoothstep(0.05, uHero.w + 0.35, nearHero));
  shape = vec4(iA.w, iC.x, iC.z, iC.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
