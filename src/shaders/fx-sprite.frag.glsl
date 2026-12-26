/* 그림 한 장 + 색띠. 네 단으로 끊어 칠해 저폴리 들판과 어울리게 한다 */
uniform vec2 uGain; uniform sampler2D uAtlas, uRamp;
varying vec2 vP; varying vec4 vT; varying vec4 vK; varying vec3 vL, vW; varying float vG;
void main() {
  if (vK.y < 0.004 || vP.y > vG) discard;
  if (vT.w > 15.5) { float d = max(0.0, 1.0 - length(vP)); if (d <= 0.0) discard; vec3 c = texture2D(uRamp, vec2(clamp(vK.x, 0.02, 0.98), vT.z)).rgb; gl_FragColor = vec4(c * uGain.x * uGain.x * (d * d * 0.55 + d * d * d * d * 0.55) * vK.y * (1.0 - vK.z) * (1.0 - 0.82 * seeWarn(vW)), 0.0); return; }
  vec4 t = texture2D(uAtlas, vT.xy); float w = max(fwidth(t.a) * 0.8, 0.012), e = vK.z * 1.06;
  float a = smoothstep(0.5 - w, 0.5 + w, t.a) * smoothstep(e - 0.05, e + 0.05, t.g + 0.055); if (a < 0.01) discard;
  float heat = t.r * (0.45 + 0.55 * vK.x) + vK.x * 0.42 - 0.2 + (t.b - 0.5) * 0.1; heat = mix(heat, floor(heat * 5.0) / 5.0 + 0.1, 0.8);
  vec4 c = texture2D(uRamp, vec2(clamp(heat, 0.01, 0.99), vT.z)); vec3 lit = mix(vL, vec3(uGain.x), smoothstep(vK.w - 0.02, vK.w + 0.2, heat));
  a *= vK.y * (1.0 - 0.82 * seeWarn(vW)); gl_FragColor = vec4(min(c.rgb * lit, vec3(1.0)) * a, a * c.a);
}
