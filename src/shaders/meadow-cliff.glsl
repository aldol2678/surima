// 단층면은 세로 결, 가로 틈, 비탈 위 풀과 그늘에 늘어진 이끼 순으로 그린다.
varying vec2 vShelf;
varying vec3 vPoint, vFace;
vec3 cliffPaint() {
  vec3 n = normalize(vFace);
  float depth = vShelf.x, seed = vShelf.y;
  vec2 id = floor(vec2(abs(n.x) > abs(n.z) ? vPoint.z : vPoint.x, vPoint.y) * 7.0);
  id.x += floor(seed * 97.0);
  vec3 speck = dab(id);
  float detail = 1.0 - smoothstep(28.0, 78.0, distance(vPoint, cameraPosition));
  float grain = (speck.r - .5) * detail;
  vec2 block = floor(vec2(id.x + floor(id.y * .16), id.y + id.x * .25) / vec2(3.0, 19.0));
  vec3 flake = dab(block);
  float light = dot(n, S) * .49 + seed * .26 + flake.g * .31 + grain * .26;
  float seam = step(.79, flake.b) * step(mod(id.x + floor(id.y * .16), 3.0), .5);
  float layer = mod(id.y + floor(seed * 17.0 + flake.b * 1.4 + id.x * .28), 16.0);
  light -= .38 * seam + .36 * step(.56, flake.r) * step(layer, .1) + .18 * smoothstep(2.4, 6.8, depth);
  light += .19 * step(14.5, layer) + .16 * step(.8, flake.r);
  vec3 stone = mix(vec3(.039,.029,.067), vec3(.14,.099,.155), step(.026,light));
  stone = mix(stone, vec3(.255,.174,.202), step(.26,light));
  stone = mix(stone, vec3(.39,.24,.236), step(.49,light));
  stone = mix(stone, vec3(.76,.434,.28), step(.73,light));
  stone = mix(stone, vec3(1.23,.92,.53), step(.93,light));
  vec3 tendril = dab(vec2(floor(id.x * .5), floor(seed * 34.0)));
  float hang = .25 + .45 * tendril.g + 2.51 * pow(tendril.r, 5.0) + .35 * grain;
  if (depth < hang) {
    vec3 tuft = dab(floor(vPoint.xz * 4.0));
    float tips = dot(n, S) * .29 + tuft.b * .4 + grain * .55 - depth * .48 + .2;
    stone = mix(vec3(.021,.052,.050), vec3(.079,.136,.036), step(.18,tips));
    stone = mix(stone, vec3(.265,.31,.041), step(.39,tips));
    stone = mix(stone, vec3(.84,.595,.059), step(.62,tips));
  } else if (depth < hang + .19) stone *= .39;
  return dull(season(stone, max(0.0,n.y))) * (.58 + .42 * cloudShade(vPoint.xz) + spell(vPoint,n));
}
