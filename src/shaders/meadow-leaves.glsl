uniform sampler2D uFronds;
varying vec4 vFrond;
vec3 leafPaint(vec3 p, float kind, float level) {
  vec2 uv = clamp(vFrond.xy, .011, .989);
  vec4 texel = texture2D(uFronds, vec2((vFrond.z + uv.x) / 8.0, uv.y));
  if (texel.a < .49) discard;
  bool pine = kind > .8, birch = kind > .5 && !pine;
  float exposure = texel.r * .78 + level * .56 + vFrond.w - .38;
  float band = floor(exposure * 8.0) / 8.0;
  vec3 deep = vec3(.009,.022,.042);
  vec3 shade = pine ? vec3(.013,.064,.076) : vec3(.029,.079,.046);
  vec3 mid = pine ? vec3(.038,.15,.119) : vec3(.102,.205,.035);
  vec3 top = pine ? vec3(.216,.292,.075) : vec3(.403,.458,.049);
  vec3 sun = vec3(.97,.676,.083);
  if (birch) {
    shade = vec3(.122,.049,.048);
    mid = vec3(.439,.165,.026);
    top = vec3(.97,.434,.043);
    sun = vec3(1.62,.947,.173);
  }
  vec3 leaf = mix(deep,shade,smoothstep(-.125,.25,band));
  leaf = mix(leaf,mid,smoothstep(.25,.5,band));
  leaf = mix(leaf,top,smoothstep(.5,.75,band));
  leaf = mix(leaf,sun,smoothstep(.75,1.0,band));
  leaf += vec3(.87,.6,.15) * step(1.06,exposure);
  leaf *= .58 + .42 * cloudShade(p.xz) + spell(p,vec3(0.,1.,0.));
  return dull(season(leaf,smoothstep(.14,.8,exposure))) * (1.0 - .25 * wetAt(p.xz));
}
