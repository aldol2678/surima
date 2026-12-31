/* 고리의 홀. 원점은 마법진 한가운데, 남쪽(+z)은 마을로 나가는 문이다. */
varying vec3 vWorld;
uniform float uTime, uLit;
uniform vec2 uHero, uMaster;
uniform vec3 uTint;
uniform vec4 uDoors[16];
const float TAU = 6.2831853;

// 가는 선은 비스듬히 볼 때 한 화소 안에 차지하는 몫만큼만 밝힌다.
float stroke(float d, float width, float aa) {
  return clamp((width + aa - abs(d)) / (2.0 * aa), 0.0, min(1.0, width / aa));
}
float grain(vec2 at) {
  vec3 p = fract(at.xyx * vec3(0.1031, 0.1137, 0.1379));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
void main() {
  vec2 p = vWorld.xz;
  float r = length(p), turn = atan(p.x, p.y + 0.00001) / TAU;
  float aa = max(0.002, 0.5 * fwidth(r));
  float across = max(0.002, 0.5 * fwidth(p.x));
  vec2 tangent = vec2(p.y, -p.x) / max(r, 0.001);
  float along = max(0.002, 0.5 * (abs(dot(tangent, dFdx(p))) + abs(dot(tangent, dFdy(p)))));

  // 돌의 줄눈을 한 단씩 어긋나게 하고, 빛이 닿는 쪽 모서리만 밝힌다.
  float row = floor(r / 1.5), count = 8.0 * (1.0 + floor(row * 0.5));
  float col = turn * count + 0.5 * mod(row, 2.0);
  float side = abs(fract(col) - 0.5) * TAU * r / count;
  float edge = 0.75 - abs(mod(r, 1.5) - 0.75);
  float gap = max(stroke(side, 0.017, along), stroke(edge, 0.017, aa));
  float bevel = max(stroke(side - 0.043, 0.015, along), stroke(edge - 0.043, 0.015, aa));
  float tone = 0.82 + 0.32 * grain(vec2(row, floor(mod(col + 0.5, count))));
  tone += (grain(floor(p * 18.0)) - 0.5) * 0.10 * (1.0 - smoothstep(0.015, 0.06, aa));
  tone *= 1.0 - 0.68 * gap + 0.18 * bevel;
  vec3 stone = mix(vec3(0.058, 0.105, 0.157), vec3(0.030, 0.043, 0.080), smoothstep(4.0, 12.5, r));
  stone = stone * 0.68 + uTint * (0.026 + 0.05 * exp(-0.5 * abs(r - 4.5)));
  float lamp = (fract(turn * 16.0) - 0.5) * TAU * r / 16.0;
  vec2 offset = vec2(lamp, r - 15.0);
  stone += vec3(0.46, 0.145, 0.027) * exp(-0.46 * dot(offset, offset));
  vec3 c = stone * tone * (1.0 - 0.75 * smoothstep(15.0, 16.0, r));

  // 정문부터 마법진까지 이어지는 놋쇠 상감.
  float lane = abs(p.x) - 1.65;
  float knot = abs(lane) + abs(mod(p.y, 2.25) - 1.125) * 0.65;
  float trim = max(stroke(abs(lane) - 0.072, 0.019, across), stroke(knot - 0.15, 0.022, across + aa * 0.65));
  float brass = max(stroke(r - 12.12, 0.03, aa), stroke(r - 5.10, 0.025, aa));
  brass = max(brass, trim * step(0.0, p.y) * smoothstep(4.55, 4.72, r));
  c += vec3(0.245, 0.127, 0.035) * brass;

  // 북쪽 벽부터 센 문 번호. 문 한가운데를 향한 화살촉에 차례로 빛이 흐른다.
  if (r > 8.0) {
    float sector = 8.0 - 16.0 * turn;
    vec4 door = uDoors[int(mod(floor(sector + 0.5) + 7.0, 16.0))];
    if (door.w > 0.0) {
      float x = abs(fract(sector + 0.5) - 0.5) * TAU * r / 16.0;
      float spill = exp(-0.64 * abs(r - 15.75)) * (1.0 - smoothstep(1.15, 2.54, x));
      c += door.rgb * tone * spill * (0.35 + 0.2 * cos(x * 7.0 + r * 3.0 - uTime));
      float arrow = r + x * 0.67;
      float mark = stroke(abs(arrow - 13.32) - 0.30, 0.087, aa + along * 0.67);
      c += door.rgb * mark * (1.0 - smoothstep(0.51, 0.61, x)) * (0.71 + 0.40 * sin(uTime * 2.8 - arrow * 2.6));
      float path = stroke(x - r * 0.121, 0.035, along) * smoothstep(11.1, 13.6, r);
      c += (door.rgb * 0.52 + vec3(0.29, 0.15, 0.05)) * path;
    }
  }

  // 아홉 꽃잎을 한 조각으로 접어 그린다. 남쪽에서부터 내 서클만큼 보석이 켜진다.
  if (r < 6.0) {
    float sector = 9.0 * turn + 0.5;
    float on = step(mod(floor(sector), 9.0) + 0.5, uLit);
    float a = abs(fract(sector) - 0.5) * TAU / 9.0;
    vec2 q = r * vec2(sin(a), cos(a));
    float petal = length(q - vec2(-1.22, 1.98)) - 1.76;
    float gem = q.x + abs(q.y - 3.90) * 0.80;
    float border = abs(r - 4.41);
    float core = abs(r - 0.76);
    float pulse = 1.0 + 0.08 * sin(1.5 * uTime);
    vec3 light = uTint * 1.67 * pulse;
    vec3 gold = vec3(0.96, 0.53, 0.17);

    // 마법진의 빛이 안팎의 돌에 번진다.
    float glow = 0.22 * exp(-3.0 * border) + 0.14 * exp(-4.0 * abs(petal)) + 0.24 * exp(-r * r);
    c += light * (glow + on * 0.4 * exp(-4.0 * gem));
    float petalAA = along + 0.6 * aa * abs(q.y - 1.98);
    float petalLine = stroke(petal, 0.037, petalAA);
    float seam = stroke(q.x, 0.022, along) * stroke(r - 2.06, 0.66, aa);
    c += gold * (seam + stroke(petal + 0.15, 0.015, petalAA) + stroke(r - 3.38, 0.026, aa));
    c += light * (petalLine + stroke(core, 0.046, aa) + stroke(border, 0.062, aa));
    float star = stroke(q.x + r * 0.22, 0.128, aa);
    c += vec3(2.2, 1.86, 1.13) * (star + stroke(r - 4.56, 0.019, aa));

    float links = smoothstep(0.40, 0.52, q.x);
    float ticks = abs(fract(sector * 8.0 + 0.5) - 0.5) * TAU * r / 72.0;
    c += gold * links * (stroke(r - 3.90, 0.028, aa) + stroke(ticks, 0.025, along) * stroke(r - 3.90, 0.13, aa));
    float gemAA = along + 0.8 * aa;
    c += gold * stroke(gem - 0.35, 0.034, gemAA);
    c += mix(gold * 0.18, light * 1.6, on) * stroke(gem, 0.22, gemAA);
    c += vec3(1.8, 1.55, 1.08) * on * stroke(gem, 0.084, gemAA);
  }

  c *= 0.46 + 0.54 * smoothstep(0.17, 0.73, distance(p, uHero));
  c *= 0.38 + 0.62 * smoothstep(0.35, 1.03, distance(p, uMaster));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
