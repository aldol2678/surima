/* 주인공의 화면: 네모로 쌓은 마법사의 모형, 뼈와 움직임 섞기, 지팡이를 쥔 팔, 옷자락, 어깨 너머 카메라, 발소리.
 * 숫자와 셈은 hero-rules.js, 움직임과 소리의 원본은 hero-motion.js, 재질은 field-land.ts(land.skin)에 있다. 언제 무엇을 하는지는 field-view.ts가 정한다.
 * three.js 객체는 필드에 처음 들어갈 때(create) 만든다: 불러올 때 만들면 난수가 쓰여 다른 모드의 결과가 달라진다.
 */
(function (root) {
  'use strict';
  const H = root.HeroRules, M = root.HeroMotion, L = root.FieldLand, K = root.DungeonView.kit, { clamp, mix, soft, near, nearAngle, wrap } = H;
  const view = {}; root.HeroView = view;
  const TAU = Math.PI * 2;

  /* ============================================================ 뼈. 묶인 자세는 팔을 벌리고 +z를 보고 선 모습이고, 오른손이 -x 쪽이다 ============================================================ */
  const BODY = Object.keys(M.rig), N = BODY.length, EXTRA = { staff: [0, 0, 0], skF: [0, 0.95, 0.1], skB: [0, 0.95, -0.1], skL: [0.1, 0.95, 0], skR: [-0.1, 0.95, 0], cape1: [0, 1.36, -0.17], cape2: [0, 0.9, -0.24], tip1: [0, 1.93, -0.04], tip2: [0, 2.09, -0.12] };
  const NAMES = BODY.concat(Object.keys(EXTRA)), NB = NAMES.length, I = {}; NAMES.forEach((n, i) => { I[n] = i; });
  const parent = BODY.map(n => M.rig[n][0] ? BODY.indexOf(M.rig[n][0]) : -1), off = BODY.map(n => M.rig[n][1]), bind = [];
  BODY.forEach((n, i) => { const p = parent[i] < 0 ? [0, 0, 0] : bind[parent[i]]; bind.push([p[0] + off[i][0], p[1] + off[i][1], p[2] + off[i][2]]); }); for (const k in EXTRA) bind.push(EXTRA[k]);
  const ARM = Math.hypot(...off[I.foreR]), FORE = Math.hypot(...off[I.handR]) + 0.05; // 위팔, 손 한가운데까지의 아래팔

  /* ---------------- 사원수. 배열 a의 i번째 자리에서 읽고 쓴다 ---------------- */
  const qmul = (o, oi, a, ai, b, bi) => { const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3]; o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz; };
  const qrot = (o, q, i, x, y, z) => { const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; return o; };
  const euler = (o, x, y, z) => { const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2); o[0] = b * c * e + a * d * f; o[1] = a * d * e - b * c * f; o[2] = a * c * f + b * d * e; o[3] = a * c * e - b * d * f; return o; }; // y, x, z 순서로 돌린다
  const arc = (o, a, b) => { let w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; if (w < 1e-4) { w = 0; x = Math.abs(a[0]) > 0.7 ? 0 : 1; y = x ? 0 : 1; z = 0; } const l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; return o; }; // a를 b로 돌리는 가장 짧은 길
  const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };

  /* ============================================================ 움직임: 한 자세는 숫자 67개 (골반 자리 3 + 사원수 16) ============================================================ */
  const P = 67; let motion = null;
  const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
  const pose = () => { const p = new Float32Array(P); for (let i = 0; i < N; i++) p[6 + i * 4] = 1; return p; };
  function sample(out, name, t) { // t: 0~1. 되풀이하는 움직임은 끝이 처음과 이어진다
    const c = M.clips[name], f = c.loop ? (t - Math.floor(t)) * c.n : clamp(t, 0, 1) * (c.n - 1), a = Math.min(c.n - 1, Math.floor(f)), b = c.loop ? (a + 1) % c.n : Math.min(c.n - 1, a + 1), k = f - a, A = c.at + a * P, B = c.at + b * P;
    for (let i = 0; i < 3; i++) out[i] = mix(motion[A + i], motion[B + i], k) / 8192;
    for (let i = 3; i < P; i += 4) { let d = 0; for (let j = 0; j < 4; j++) d += motion[A + i + j] * motion[B + i + j]; const s = d < 0 ? -k : k; let l = 0; for (let j = 0; j < 4; j++) { const v = motion[A + i + j] * (1 - k) + motion[B + i + j] * s; out[i + j] = v; l += v * v; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[i + j] *= l; }
    return out;
  }
  // a를 b 쪽으로 w만큼. mask: 뼈마다의 몫 (없으면 온몸). w가 1을 넘으면 b를 지나쳐 더 크게 움직인다
  function blend(a, b, w, mask) {
    if (Math.abs(w) < 1e-4) return a; const h = mask ? mask.hips || 0 : 1; for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * w * h;
    for (let n = 0; n < N; n++) { const k = mask ? w * (mask[BODY[n]] || 0) : w; if (!k) continue; const i = 3 + n * 4; let d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3]; const s = d < 0 ? -1 : 1; let l = 0; for (let j = i; j < i + 4; j++) { a[j] = a[j] * (1 - k) + b[j] * s * k; l += a[j] * a[j]; } l = 1 / Math.sqrt(l); for (let j = i; j < i + 4; j++) a[j] *= l; }
    return a;
  }
  const UPPER = { spine: 0.35, chest: 0.8, head: 0.5, armR: 1, foreR: 1, handR: 1, armL: 1, foreL: 1, handL: 1 };

  /* ============================================================ 모형: 5 cm 네모를 쌓고, 같은 색으로 이어진 면은 하나로 합친다 ============================================================
     색: [r, g, b] 또는 { d: 물들이는 자리 1~5, k: 밝기 }. 자리는 로브·망토·테두리·보석(고른 마법의 색)·짙은 로브 */
  const U = 0.05, INK = { skin: [0.62, 0.36, 0.22], skinLo: [0.46, 0.235, 0.14], hair: [0.30, 0.13, 0.045], hairLo: [0.19, 0.08, 0.03], eye: [0.02, 0.022, 0.04], blush: [0.62, 0.24, 0.16], boot: [0.17, 0.085, 0.04], bootLo: [0.085, 0.043, 0.022], pants: [0.075, 0.065, 0.075], belt: [0.22, 0.105, 0.045], bag: [0.33, 0.17, 0.07], paper: [0.72, 0.6, 0.4], wood: [0.27, 0.135, 0.055], woodLo: [0.16, 0.078, 0.034],
    robe: { d: 1, k: 1 }, robeHi: { d: 1, k: 1.45 }, robeLo: { d: 5, k: 1 }, cape: { d: 2, k: 1 }, capeHi: { d: 2, k: 1.5 }, capeLo: { d: 2, k: 0.6 }, trim: { d: 3, k: 1 }, trimLo: { d: 3, k: 0.55 }, gem: { d: 4, k: 1, g: 0.8 } };
  function shapes() {
    const list = [], part = (box, fn, bones, o) => list.push({ box, fn, bones, ...o }), len = Math.hypot, round = (x, z, rx, rz) => (x / rx) ** 2 + (z / rz) ** 2;
    const rows = (y, a) => Math.round((y - a) / U - 0.5);
    /* 머리. 얼굴은 앞면(+z)의 그림이다 */
    part([-4, 28, -4, 4, 35, 4], (x, y, z) => {
      if (round(x, z, 0.205, 0.2) > 1.12 || (y < 1.45 && round(x, z, 0.16, 0.16) > 1)) return 0; const face = z > 0.12, r = rows(y, 1.4);
      if (face) { if (r >= 6 || (r >= 4 && Math.abs(x) > 0.14)) return 'hair'; if ((r === 2 || r === 3) && Math.abs(Math.abs(x) - 0.075) < 0.01) return 'eye'; if (r === 1 && Math.abs(Math.abs(x) - 0.125) < 0.01) return 'blush'; return r < 1 ? 'skinLo' : 'skin'; }
      if (z > 0.02) return Math.abs(x) > 0.12 && r < 3 ? 'skin' : 'hair'; return r % 3 === 1 ? 'hairLo' : 'hair';
    }, () => [['head', 1]]);
    part([-4, 26, -5, 4, 30, 0], (x, y, z) => { const e = round(x, z + 0.02, 0.235, 0.235); return e < 1 && e > 0.55 && z < -0.02 && y > 1.32 + Math.abs(x) * 0.5 ? (Math.round(x / U + 40) % 2 ? 'hair' : 'hairLo') : 0; }, () => [['head', 1]]); // 목덜미로 내려온 머리
    /* 모자: 넓은 챙, 금빛 띠, 뒤로 꺾인 끝 */
    part([-10, 32, -10, 10, 35, 10], (x, y, z) => { const r = len(x, z * 1.02), r0 = rows(y, 1.6); if (r > 0.475) return 0; const lift = r > 0.4 ? 0 : r > 0.2 ? 1 : 2; return r0 === lift ? (r > 0.425 ? 'trimLo' : r0 === 0 ? 'cape' : 'cape') : 0; }, () => [['head', 1]]);
    const cone = (y) => { const t = (y - 1.7) / 0.6; return [0.215 * Math.pow(1 - t, 0.8) + 0.035, -0.3 * t * t * (0.35 + t), 0.05 * Math.sin(t * 3)]; };
    part([-5, 34, -9, 5, 46, 5], (x, y, z) => { if (y < 1.7 || y > 2.3) return 0; const [r, dz, dx] = cone(y), q = len(x - dx, z - dz); if (q > r) return 0; if (y < 1.8) return z > 0.15 && Math.abs(x) < 0.07 ? 'gem' : 'trim'; return y > 2.2 ? 'capeHi' : rows(y, 1.7) % 4 === 1 && q > r - 0.06 && x > 0 ? 'capeHi' : 'cape'; },
      (x, y) => { const a = soft(1.86, 2.0, y), b = soft(2.04, 2.16, y); return [['head', 1 - a], ['tip1', a * (1 - b)], ['tip2', a * b]]; }, { run: [0, 2] });
    /* 몸통: 앞섶의 금빛 줄과 허리띠, 옆구리의 주머니와 두루마리 */
    part([-5, 17, -4, 5, 28, 4], (x, y, z) => { const t = (y - 0.86) / 0.52, rx = mix(0.175, 0.225, t), rz = mix(0.15, 0.17, t); if (round(x, z, rx, rz) > 1.05 || (y > 1.34 && Math.abs(x) > 0.16)) return 0; if (y > 0.9 && y < 1.0) return z > 0.12 && Math.abs(x) < 0.06 ? 'trim' : 'belt'; return z > 0.1 && Math.abs(x) < 0.04 ? 'trim' : 'robe'; },
      (x, y) => { const a = soft(0.92, 1.0, y), b = soft(1.1, 1.22, y); return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b]]; }, { run: [0, 2], see: (v, x, y, z, m) => y > 1.21 || y < 0.89 ? 0 : v });
    part([3, 15, -2, 7, 20, 2], (x, y, z) => x > 0.17 && x < 0.3 && y > 0.79 && y < 0.95 && Math.abs(z) < 0.09 ? (y > 0.89 ? 'belt' : z > 0.04 && y > 0.84 && y < 0.89 ? 'trim' : 'bag') : 0, () => [['hips', 0.7], ['skL', 0.3]]);
    part([-7, 15, -3, -3, 20, 3], (x, y, z) => x < -0.17 && x > -0.26 && Math.abs(y - 0.87) < 0.05 && Math.abs(z) < 0.13 ? (Math.abs(z) < 0.03 ? 'trim' : 'paper') : 0, () => [['hips', 0.7], ['skR', 0.3]]);
    /* 어깨를 덮는 짧은 망토와 깃 */
    part([-7, 23, -6, 7, 29, 6], (x, y, z) => { const r = rows(y, 1.2), R = [0.315, 0.3, 0.27, 0.215, 0.17][r]; if (!R) return 0; const e = round(x, z, R, R * 0.8), i = round(x, z, R - 0.055, R * 0.8 - 0.055); if (e > 1 || i < 1 && r > 0 && r < 4) return e <= 1 && r === 3 ? 'capeLo' : 0; if (r === 0 && i < 1) return 0; return r === 0 ? 'trim' : r === 4 ? 'trimLo' : z > 0.1 && Math.abs(x) < 0.04 ? 'gem' : 'cape'; },
      (x, y) => { const s = soft(0.2, 0.33, Math.abs(x)) * 0.45; return [['chest', 1 - s], [x < 0 ? 'armR' : 'armL', s]]; }, { run: [1, 2], see: (v, x, y, z, m) => m[0] * x + m[2] * z < 0 || m[1] < 0 && y > 1.26 || y > 1.41 ? 0 : v });
    /* 팔: 끝으로 갈수록 넓은 소매 */
    for (const s of [-1, 1]) {
      const [arm, fore, hand] = s < 0 ? ['armR', 'foreR', 'handR'] : ['armL', 'foreL', 'handL'], box = (a, b, y0, y1, z) => s < 0 ? [-b, y0, -z, -a, y1, z] : [a, y0, -z, b, y1, z];
      part(box(2, 13, 21, 30, 4), (x, y, z) => { const a = Math.abs(x); if (a < 0.14 || a > 0.64) return 0; const t = soft(0.36, 0.62, a), r = 0.085 + 0.055 * t, dy = y - 1.325 + 0.045 * t, e = round(dy, z, r + 0.02 * t, r); if (e > 1.08) return 0; if (a > 0.6 && e < 0.5) return 'robeLo'; return a > 0.55 ? 'trim' : a > 0.45 && a < 0.5 ? 'robeHi' : 'robe'; },
        (x) => { const a = Math.abs(x), k = soft(0.4, 0.5, a), c = 1 - soft(0.14, 0.22, a); return [['chest', c], [arm, (1 - c) * (1 - k)], [fore, (1 - c) * k]]; }, { run: [1, 2] });
      part(box(12, 16, 24, 29, 2), (x, y, z) => { const a = Math.abs(x); return a > 0.6 && a < 0.78 && Math.abs(y - 1.325) < 0.06 && Math.abs(z) < 0.06 ? (a > 0.7 ? 'skin' : 'skinLo') : 0; }, () => [[fore, 0.3], [hand, 0.7]]);
      /* 다리와 장화 */
      const [leg, shin, foot] = s < 0 ? ['legR', 'shinR', 'footR'] : ['legL', 'shinL', 'footL'], cx = 0.1 * s;
      part([s < 0 ? -5 : -1, 0, -3, s < 0 ? 1 : 5, 17, 5], (x, y, z) => { const a = Math.abs(x - cx); if (y < 0.05) return a < 0.08 && z > -0.11 && z < 0.21 ? 'bootLo' : 0; if (y < 0.1) return a < 0.08 && z > -0.11 && z < 0.21 ? 'boot' : 0; if (y < 0.15) return a < 0.08 && z > -0.11 && z < 0.14 ? 'boot' : 0; if (y < 0.36) return a < 0.08 && Math.abs(z) < 0.09 ? (y > 0.3 ? 'bag' : 'boot') : 0; return a < 0.08 && Math.abs(z) < 0.08 && !(a > 0.06 && Math.abs(z) > 0.06) ? 'pants' : 0; },
        (x, y) => { const k = soft(0.38, 0.5, y), f = 1 - soft(0.06, 0.16, y); return [[leg, k], [shin, (1 - k) * (1 - f)], [foot, (1 - k) * f]]; }, { run: [0, 2] });
    }
    /* 로브 자락: 뼈 넷에 나눠 매단다 */
    const RX = (y) => mix(0.36, 0.18, soft(0.2, 1.05, y)), RZ = (y) => mix(0.33, 0.155, soft(0.2, 1.05, y));
    part([-7, 5, -7, 7, 16, 7], (x, y, z) => { if (y < 0.3 || y > 0.95) return 0; const e = round(x, z, RX(y), RZ(y)), i = round(x, z, RX(y) - 0.066, RZ(y) - 0.066); if (e > 1 || i < 1) return 0; if (z > 0 && Math.abs(x) < 0.055 * (1 + (0.8 - y) * 1.6) && y < 0.8) return 0; const edge = z > 0 && Math.abs(x) < 0.055 * (1 + (0.8 - y) * 1.6) + 0.062 && y < 0.8; return y < 0.36 || edge ? 'trim' : y < 0.45 ? 'robeLo' : (Math.round(Math.atan2(x, z) * 4.2) & 3) === 0 ? 'robeHi' : 'robe'; },
      (x, y, z) => { const k = soft(0.95, 0.68, y) || clamp((0.95 - y) / 0.27, 0, 1), l = len(x, z) || 1, f = z / l, s = x / l, w = [f > 0 ? f * f : 0, f < 0 ? f * f : 0, s > 0 ? s * s : 0, s < 0 ? s * s : 0]; return [['hips', 1 - k], ['skF', w[0] * k], ['skB', w[1] * k], ['skL', w[2] * k], ['skR', w[3] * k]]; }, { u: 0.06, run: [], see: (v, x, y, z, m) => y > 0.9 && m[1] > 0 || y > 0.42 && m[0] * x + m[2] * z < 0 ? 0 : v }); // 안쪽은 밑단만 보인다
    /* 등의 망토 */
    part([-8, 6, -9, 8, 28, -2], (x, y, z) => { if (y < 0.32 || y > 1.38) return 0; const t = (1.38 - y) / 1.06, w = mix(0.2, 0.36, Math.sqrt(t)), zz = -mix(0.17, 0.36, t) + Math.abs(x) ** 2 * 1.1; if (Math.abs(x) > w || Math.abs(z - zz) > 0.0251) return 0; const low = 0.32 + 0.05 * ((Math.round(x / 0.1 + 40)) & 1); if (y < low) return 0; { const mx = x, my = y - 0.94, q = Math.hypot(mx, my), c = Math.hypot(mx - 0.06, my - 0.045); if (q < 0.155 && c > 0.115 || Math.abs(mx - 0.075) + Math.abs(my - 0.05) < 0.03) return 'trim'; } return y < low + 0.05 || Math.abs(x) > w - 0.05 ? 'trimLo' : (Math.round(x / U - 0.5) & 3) === 0 ? 'capeHi' : 'cape'; },
      (x, y) => { const a = soft(1.38, 1.2, y) || clamp((1.38 - y) / 0.18, 0, 1), b = clamp((1.05 - y) / 0.3, 0, 1), s = b * b * (3 - 2 * b); return [['chest', 1 - a], ['cape1', a * (1 - s)], ['cape2', a * s]]; }, { run: [0, 2], see: (v, x, y, z, m) => m[2] > 0 ? 'capeLo' : v });
    /* 지팡이: 손이 (0, 0, 0). 굽은 고리 안에 고른 마법의 색으로 빛나는 돌 */
    part([-6, -23, -3, 6, 25, 3], (x, y, z) => { const u = 0.04; const a = Math.abs(x), b = Math.abs(z); if (y < 0.62) return a < u * 0.6 && b < u * 0.6 ? (y < -0.84 || Math.abs(y - 0.56) < 0.05 ? 'trim' : rows(y, 0) % 5 === 0 ? 'woodLo' : 'wood') : a < u * 1.6 && b < u * 1.6 && y > 0.5 && !(a > u && b > u) ? 'trim' : 0;
      const cy = y - 0.8, r = len(x, cy); if (r + b * 1.4 < 0.075) return 'gem'; if (b > u * 0.9) return 0; const ang = Math.atan2(x, cy); return r > 0.115 && r < 0.17 && !(ang > 0.15 && ang < 0.95) ? (Math.abs(ang) > 2.6 ? 'trim' : 'wood') : 0; }, () => [['staff', 1]], { u: 0.04, free: true });
    return list;
  }
  const TIP = [0, 0.8, 0]; // 보석이 있는 자리 (지팡이 뼈에서)
  function model() {
    const list = shapes(), solid = new Set(), key = (i, j, k) => (i + 64) * 16384 + (j + 64) * 128 + k + 64, pos = [], nor = [], col = [], kin = [], bi = [], bw = [], idx = [];
    const grids = list.map(p => { const u = p.u || U, [x0, y0, z0, x1, y1, z1] = p.box, n = [x1 - x0, y1 - y0, z1 - z0], g = new Array(n[0] * n[1] * n[2]).fill(0); for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) { const v = p.fn((x0 + i + 0.5) * u, (y0 + j + 0.5) * u, (z0 + k + 0.5) * u); if (v) { g[(i * n[1] + j) * n[2] + k] = v; if (!p.free) solid.add(key(x0 + i, y0 + j, z0 + k)); } } return { p, u, n, g }; });
    const DIR = []; for (let i = 0; i < 18; i++) { const y = 1 - (i + 0.5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIR.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    const open = (x, y, z, m) => { let hit = 0, all = 0; for (const d of DIR) { const c = d[0] * m[0] + d[1] * m[1] + d[2] * m[2]; if (c < 0.15) continue; all += c; for (const l of [0.07, 0.13, 0.2, 0.3]) if (solid.has(key(Math.floor((x + m[0] * 0.026 + d[0] * l) / U), Math.floor((y + m[1] * 0.026 + d[1] * l) / U), Math.floor((z + m[2] * 0.026 + d[2] * l) / U)))) { hit += c * (1 - l * 1.6); break; } } return clamp(1 - hit / all * 1.05, 0.12, 1); };
    view.parts = []; for (const { p, u, n, g } of grids) { view.parts.push(idx.length / 3);
      const at = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? 0 : g[(i * n[1] + j) * n[2] + k], o = p.box;
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        const a = (ax + 1) % 3, b = (ax + 2) % 3, c = [0, 0, 0], m = [0, 0, 0], run = p.run || [0, 1, 2], ok1 = run.includes(a), ok2 = run.includes(b); m[ax] = s; // run: 뼈의 몫이 달라지지 않는 축. 그 밖의 축으로 합치면 굽을 때 틈이 벌어진다
        for (c[ax] = 0; c[ax] < n[ax]; c[ax]++) {
          const face = []; for (let i = 0; i < n[a]; i++) for (let j = 0; j < n[b]; j++) { c[a] = i; c[b] = j; let v = at(...c); c[ax] += s; if (v && at(...c)) v = 0; c[ax] -= s; if (v && p.see) v = p.see(v, (o[0] + c[0] + 0.5) * u, (o[1] + c[1] + 0.5) * u, (o[2] + c[2] + 0.5) * u, m); face.push(v); }
          for (let i = 0; i < n[a]; i++) for (let j = 0; j < n[b]; j++) {
            const v = face[i * n[b] + j]; if (!v) continue; let w = 1, h = 1; while (ok2 && j + h < n[b] && h < 9 && face[i * n[b] + j + h] === v) h++; for (; ok1 && i + w < n[a] && w < 9; w++) { let ok = true; for (let q = 0; q < h; q++) if (face[(i + w) * n[b] + j + q] !== v) { ok = false; break; } if (!ok) break; }
            for (let q = 0; q < w; q++) for (let r = 0; r < h; r++) face[(i + q) * n[b] + j + r] = 0;
            const ink = INK[v], base = pos.length / 3; for (const [q, r] of [[0, 0], [w, 0], [w, h], [0, h]]) {
              const e = [0, 0, 0]; e[ax] = c[ax] + (s > 0 ? 1 : 0); e[a] = i + q; e[b] = j + r; const x = (o[0] + e[0]) * u, y = (o[1] + e[1]) * u, z = (o[2] + e[2]) * u; pos.push(x, y, z); nor.push(...m);
              const inx = [0, 0, 0]; inx[a] = q ? -0.02 : 0.02; inx[b] = r ? -0.02 : 0.02; let ao = p.free ? 1 : open(x + inx[0], y + inx[1], z + inx[2], m); if (m[1] < -0.5) ao *= 0.8;
              const rgb = Array.isArray(ink) ? ink : [ink.k / 2, ink.k / 2, ink.k / 2]; for (const t of rgb) col.push(Math.round(Math.sqrt(Math.min(1, t)) * 255)); col.push(Math.round(ao * 255)); kin.push(ink.d ? 25 * ink.d : 0, Math.round((ink.g || 0) * 255));
              const ws = p.bones(x, y, z).filter(t => t[1] > 0.004).sort((f, g2) => g2[1] - f[1]).slice(0, 4), sum = ws.reduce((t, f) => t + f[1], 0); let left = 255; for (let t = 0; t < 4; t++) { const f = ws[t], d = f ? (t === ws.length - 1 ? left : Math.round(f[1] / sum * 255)) : 0; left -= d; bi.push(f ? I[f[0]] : 0); bw.push(d); }
            }
            if (s > 0) idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry(), f = (k, A, a, n, nrm) => geo.setAttribute(k, new THREE.BufferAttribute(new A(a), n, nrm)); f('position', Float32Array, pos, 3); f('normal', Int8Array, nor.map(t => t * 127), 3, true); f('aC', Uint8Array, col, 4, true); f('aK', Uint8Array, kin, 2, true); f('aB', Uint8Array, bi, 4, false); f('aW', Uint8Array, bw, 4, true); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    return geo;
  }

  // 그림자용 몸: 두 배 굵은 복셀로 다시 짓는다. 흐리게 비추므로 차이가 보이지 않는다
  function shade() {
    const pos = [], bi = [], bw = [], idx = [];
    for (const p of shapes()) {
      const u = p.u || U, B = p.box, lo = [0, 1, 2].map(i => Math.floor(B[i] / 2)), n = [0, 1, 2].map(i => Math.ceil(B[i + 3] / 2) - lo[i]), g = new Uint8Array(n[0] * n[1] * n[2]), at = (c) => c.some((v, i) => v < 0 || v >= n[i]) ? 0 : g[(c[0] * n[1] + c[1]) * n[2] + c[2]];
      for (let i = B[0]; i < B[3]; i++) for (let j = B[1]; j < B[4]; j++) for (let k = B[2]; k < B[5]; k++) if (p.fn((i + 0.5) * u, (j + 0.5) * u, (k + 0.5) * u)) g[((Math.floor(i / 2) - lo[0]) * n[1] + Math.floor(j / 2) - lo[1]) * n[2] + Math.floor(k / 2) - lo[2]] = 1;
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        const a = (ax + 1) % 3, b = (ax + 2) % 3, c = [0, 0, 0]; for (c[ax] = 0; c[ax] < n[ax]; c[ax]++) for (c[b] = 0; c[b] < n[b]; c[b]++) for (let i = 0; i < n[a]; i++) {
          const on = (q) => { c[a] = q; if (q >= n[a] || !at(c)) return false; c[ax] += s; const out = !at(c); c[ax] -= s; return out; }; if (!on(i)) continue; let w = 1; while (w < 4 && on(i + w)) w++;
          const base = pos.length / 3; for (const [q, r] of [[0, 0], [w, 0], [w, 1], [0, 1]]) { const e = [0, 0, 0]; e[ax] = c[ax] + (s > 0 ? 1 : 0); e[a] = i + q; e[b] = c[b] + r; const v = e.map((t, h) => (t + lo[h]) * 2 * u); pos.push(...v); const ws = p.bones(...v).filter(t => t[1] > 0.02).sort((f, h) => h[1] - f[1]).slice(0, 4), sum = ws.reduce((t, f) => t + f[1], 0); for (let t = 0; t < 4; t++) { bi.push(ws[t] ? I[ws[t][0]] : 0); bw.push(ws[t] ? ws[t][1] / sum : 0); } }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3); i += w - 1;
        }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aB', new THREE.Uint8BufferAttribute(bi, 4)); geo.setAttribute('aW', new THREE.Float32BufferAttribute(bw, 4)); geo.setIndex(idx); view.shadeTris = idx.length / 3; return geo;
  }

  /* ============================================================ 몸 ============================================================ */
  let set = null; const root3 = { x: 0, y: 0, z: 0, yaw: 0 }, o3 = { yaw: 0 }; // o3.yaw: 카메라가 보는 쪽. 쓰러질 때는 옆으로 돌아 넘어져 몸이 보이게 한다
  const mats = new Float32Array(NB * 12), wq = new Float32Array(NB * 4), wp = new Float32Array(NB * 3), cur = pose(), t1 = pose(), t2 = pose(), t3 = pose(), rootQ = [0, 0, 0, 1], v3 = [0, 0, 0], v4 = [0, 0, 0], q1 = [0, 0, 0, 1], q2 = [0, 0, 0, 1], tip = [0, 1.5, 0];
  const S = view.state = { phase: 0, idle: 0, move: 0, run: 0, aim: 0, aimT: 0, gather: 0, shotT: 9, shotW: 0, air: 0, airT: 0, landT: 9, hitT: 9, hitW: 0, dodgeT: 9, dodge: 'dodgeF', blinkT: 9, slip: [0, 0, 0], downT: -1, down: 0, twist: 0, pitch: 0, look: 0, lean: 0, bank: 0, bob: 0, flash: 0, step: 0, ground: true, vx: 0, vz: 0, yawV: 0,
    hand: [-0.36, 0.95, 0.16], staff: [0, 1, 0], left: 0 };
  // 옷자락: 각도와 빠르기의 용수철. 순서는 앞·뒤·왼·오른 자락, 망토 위·아래, 모자 끝 둘(앞뒤·옆)
  const cloth = { a: new Float32Array(10), v: new Float32Array(10) };
  const spring = (i, to, k, d, dt) => { cloth.v[i] += ((to - cloth.a[i]) * k - cloth.v[i] * d) * dt; cloth.a[i] += cloth.v[i] * dt; return cloth.a[i]; };

  view.create = () => {
    if (set) return set; motion = new Int16Array(bytes(M.motion).buffer); const own = { uBone: { value: mats }, uState: { value: new THREE.Vector4(0, 0, 0, 1) }, uRoot: { value: new THREE.Vector3() }, uBase: { value: new THREE.Vector3() }, uDye: { value: new Float32Array(18) }, uFade: { value: 1 } }, geo = model(), skin = L.skin(NB, own); skin.link(shade()); 
    const mesh = new THREE.Mesh(geo, skin.body); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -5; // 먼저 그려 뒤에 가린 땅과 풀을 덜 칠한다
    const group = new THREE.Group(); group.add(mesh, skin.patch); set = { group, mesh, own, draw: skin.draw, tris: geo.index.count / 3 }; view.dye(view.dyeName); return set;
  };
  view.dyeName = 'night';
  view.dye = (name) => { view.dyeName = H.cleanDye(name); if (!set) return; const d = H.DYES[view.dyeName], A = set.own.uDye.value; [d.robe, d.cape, d.trim, null, d.robe.map(v => v * 0.55)].forEach((c, i) => { if (c) for (let j = 0; j < 3; j++) A[i * 3 + j] = c[j]; }); };
  view.gem = (c, k) => { const A = set.own.uDye.value; for (let j = 0; j < 3; j++) A[9 + j] = c[j] * k; };

  /* ---------------- 뼈 세우기 ---------------- */
  function place(p) { // 자세 → 뼈의 자리와 방향 (월드)
    qrot(v3, rootQ, 0, p[0], p[1], p[2]); wp[0] = root3.x + v3[0]; wp[1] = root3.y + v3[1]; wp[2] = root3.z + v3[2]; qmul(wq, 0, rootQ, 0, p, 3);
    for (let i = 1; i < N; i++) { const a = parent[i], o = off[i]; qrot(v3, wq, a * 4, o[0], o[1], o[2]); for (let j = 0; j < 3; j++) wp[i * 3 + j] = wp[a * 3 + j] + v3[j]; qmul(wq, i * 4, wq, a * 4, p, 3 + i * 4); }
  }
  const local = (o, i) => { const x = wp[i * 3] - root3.x, y = wp[i * 3 + 1] - root3.y, z = wp[i * 3 + 2] - root3.z, s = Math.sin(root3.yaw), c = Math.cos(root3.yaw); o[0] = x * c - z * s; o[1] = y; o[2] = x * s + z * c; return o; }; // 몸이 보는 쪽을 +z로 한 자리
  const world = (o, x, y, z) => { const s = Math.sin(root3.yaw), c = Math.cos(root3.yaw); o[0] = root3.x + x * c + z * s; o[1] = root3.y + y; o[2] = root3.z - x * s + z * c; return o; }, spin = (o, x, y, z) => { const s = Math.sin(root3.yaw), c = Math.cos(root3.yaw); o[0] = x * c + z * s; o[1] = y; o[2] = -x * s + z * c; return o; };
  // 팔을 손의 자리에서 거꾸로 셈해 놓는다. 팔꿈치는 pole 쪽으로 굽는다. w: 원래 움직임과 섞는 몫
  const elbow = [0, 0, 0], reach = [0, 0, 0], rest = [0, 0, 0];
  function armTo(side, to, pole, w) {
    if (w < 0.01) return; const a = I['arm' + side], f = I['fore' + side], h = I['hand' + side], sg = side === 'R' ? -1 : 1, S0 = [wp[a * 3], wp[a * 3 + 1], wp[a * 3 + 2]]; if (w < 1) { qrot(v4, wq, h * 4, sg * 0.05, 0, 0); for (let j = 0; j < 3; j++) to[j] = mix(wp[h * 3 + j] + v4[j], to[j], w); }
    for (let j = 0; j < 3; j++) reach[j] = to[j] - S0[j]; let d = Math.hypot(...reach); const max = (ARM + FORE) * 0.995; if (d > max) { for (let j = 0; j < 3; j++) { reach[j] *= max / d; to[j] = S0[j] + reach[j]; } d = max; } d = Math.max(d, 0.08); const e = [reach[0] / d, reach[1] / d, reach[2] / d], x = clamp((ARM * ARM - FORE * FORE + d * d) / (2 * d), -ARM, ARM), y = Math.sqrt(Math.max(0, ARM * ARM - x * x)), k = pole[0] * e[0] + pole[1] * e[1] + pole[2] * e[2], n = norm3([pole[0] - e[0] * k, pole[1] - e[1] * k, pole[2] - e[2] * k]);
    for (let j = 0; j < 3; j++) elbow[j] = S0[j] + e[j] * x + n[j] * y;
    const turnTo = (i, from, target) => { const b = norm3([target[0] - from[0], target[1] - from[1], target[2] - from[2]]); qrot(rest, wq, I.chest * 4, sg, 0, 0); arc(q1, rest, b); qmul(q2, 0, q1, 0, wq, I.chest * 4); for (let j = 0; j < 4; j++) wq[i * 4 + j] = q2[j]; };
    turnTo(a, S0, elbow); turnTo(f, elbow, to); for (let j = 0; j < 3; j++) wp[f * 3 + j] = elbow[j]; qrot(v3, wq, f * 4, sg * (FORE - 0.05), 0, 0); for (let j = 0; j < 3; j++) wp[h * 3 + j] = elbow[j] + v3[j]; for (let j = 0; j < 4; j++) wq[h * 4 + j] = wq[f * 4 + j];
  }
  function setBone(i, x, y, z, q, qi) { for (let j = 0; j < 4; j++) wq[i * 4 + j] = q[qi + j]; wp[i * 3] = x; wp[i * 3 + 1] = y; wp[i * 3 + 2] = z; }
  // 딸린 뼈: from 뼈에 매달린 채 몸이 보는 쪽 기준으로 (앞뒤, 옆)으로 기운다
  function hang(name, from, pitch, roll, yaw) { const i = I[name], f = I[from], b = bind[i], c = bind[f]; qrot(v3, wq, f * 4, b[0] - c[0], b[1] - c[1], b[2] - c[2]); euler(q1, pitch, yaw || 0, roll); const x = wp[f * 3] + v3[0], y = wp[f * 3 + 1] + v3[1], z = wp[f * 3 + 2] + v3[2]; q2[0] = 0; q2[1] = Math.sin(root3.yaw / 2); q2[2] = 0; q2[3] = Math.cos(root3.yaw / 2); const o = [0, 0, 0, 1]; qmul(o, 0, q2, 0, q1, 0); setBone(i, x, y, z, o, 0); }
  function upload() {
    for (let i = 0; i < NB; i++) {
      const x = wq[i * 4], y = wq[i * 4 + 1], z = wq[i * 4 + 2], w = wq[i * 4 + 3], b = bind[i], o = i * 12, r = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
      for (let j = 0; j < 3; j++) { const k = o + j * 4, m = j * 3; mats[k] = r[m]; mats[k + 1] = r[m + 1]; mats[k + 2] = r[m + 2]; mats[k + 3] = wp[i * 3 + j] - (r[m] * b[0] + r[m + 1] * b[1] + r[m + 2] * b[2]); }
    }
  }

  /* ---------------- 한 프레임의 자세 ----------------
     o: { x, y, z 발 자리, vx, vz 빠르기, vy, ground, yaw 겨눈 쪽, pitch, charging, charge, aim: {x,y,z} 겨눈 곳 } */
  const legs = [['legR', 'shinR', 'footR'], ['legL', 'shinL', 'footL']], SHOT = 0.3, SHOT_LEN = 0.62; // SHOT: 쏘는 움직임에서 팔이 가장 뻗는 때 (0~1)
  function base(o, dt) { // 온몸의 바탕: 서기 ↔ 걷기 ↔ 달리기 (앞·뒤·옆), 뛰기, 피하기, 맞기, 쓰러지기
    const sp = Math.hypot(o.vx, o.vz), dir = Math.atan2(o.vx, o.vz), g = H.gait(dir - root3.yaw), go = soft(0.25, 1.6, sp), fast = soft(2, 4.6, sp);
    S.move = near(S.move, go, 12, dt); S.run = near(S.run, fast, 10, dt); for (const k of ['fw', 'bk', 'lf', 'rt']) if (S[k] === undefined) S[k] = 0; const f = Math.min(1, dt * 11), sum = g.run + g.back + g.left + g.right || 1; S.fw += (g.run / sum - S.fw) * f; S.bk += (g.back / sum - S.bk) * f; S.lf += (g.left / sum - S.lf) * f; S.rt += (g.right / sum - S.rt) * f; S.twist = near(S.twist, sp > 0.4 ? g.twist : 0, 11, dt);
    const C = M.clips, slow = 1 - S.run, v = S.fw * mix(C.walk.v, C.run.v, S.run) + S.bk * mix(C.back.v, C.run.v * 0.8, S.run) + S.lf * C.left.v + S.rt * C.right.v || 1, cyc = S.fw * mix(C.walk.s, C.run.s, S.run) + S.bk * mix(C.back.s, C.run.s, S.run) + (S.lf + S.rt) * C.left.s || 1, rate = Math.min(1.72, sp / v), big = clamp(sp / v / Math.max(0.4, rate), 1, 1.28);
    const was = S.phase; if (S.ground) S.phase += dt * rate / cyc; S.stepped = Math.floor(S.phase * 2 + 0.55) !== Math.floor(was * 2 + 0.55) && S.move > 0.5; if (S.phase > 1000) S.phase -= 1000; S.idle += dt / C.idle.s * 0.42;
    sample(cur, 'idle', S.idle); if (S.move > 0.01) { // 몫의 차례로 섞는다
      let w = 0; const add = (name, t, k) => { if (k < 0.004) return; sample(t2, name, t); w += k; if (w === k) t1.set(t2); else blend(t1, t2, k / w); };
      add('walk', S.phase, S.fw * slow); add('run', S.phase, S.fw * S.run); add('back', S.phase + 0.5, S.bk * slow); add('run', 1 - (S.phase % 1), S.bk * S.run); add('left', S.phase, S.lf); add('right', S.phase, S.rt); blend(cur, t1, S.move * (S.ground ? big : 1));
    }
    if (S.air > 0.01) { if (S.airT < 0.34) sample(t2, 'jump', 0.25 + S.airT / 0.34 * 0.75); else sample(t2, 'air', S.airT - 0.34); blend(cur, t2, S.air * (1 - S.move * 0.25)); }
    if (S.landT < 0.34) { sample(t2, 'land', 0.12 + S.landT / 0.34 * 0.6); blend(cur, t2, (1 - soft(0.1, 0.34, S.landT)) * (1 - S.move * 0.55)); }
    if (S.gatherW > 0.01) { sample(t2, 'gather', S.idle * 2.2); blend(cur, t2, S.gatherW * (0.75 - 0.4 * S.move), UPPER); if (S.move < 0.3) blend(cur, t2, S.gatherW * 0.6 * (1 - S.move * 3.3), { hips: 1, legR: 1, shinR: 1, footR: 1, legL: 1, shinL: 1, footL: 1 }); }
    if (S.shotW > 0.01) { sample(t2, 'shoot', S.shotP); blend(cur, t2, S.shotW, UPPER); if (S.move < 0.3) blend(cur, t2, S.shotW * 0.8 * (1 - S.move * 3.3), { hips: 1, legR: 1, shinR: 1, footR: 1, legL: 1, shinL: 1, footL: 1 }); }
    if (S.hitT < 0.4) { sample(t2, 'hit', S.hitT / 0.4 * 0.8); blend(cur, t2, Math.sin(Math.PI * Math.min(1, S.hitT / 0.4 + 0.12)) * 0.75, S.move > 0.3 ? UPPER : null); }
    if (S.dodgeW > 0.01) { sample(t2, S.dodge, S.dodgeP); blend(cur, t2, S.dodgeW); }
    if (S.down > 0.01) { sample(t2, 'down', Math.min(1, S.downT / M.clips.down.s)); blend(cur, t2, S.down); }
  }
  const turnBone = (n, x, y, z) => { const i = 3 + I[n] * 4; euler(q1, x, y, z); qmul(q2, 0, q1, 0, cur, i); for (let j = 0; j < 4; j++) cur[i + j] = q2[j]; };

  view.step = (dt, o) => {
    const sp = Math.hypot(o.vx, o.vz), live = S.downT < 0;
    /* 언제 겨누는가: 모으는 동안과 쏜 뒤 잠깐 */
    S.aimT = o.charging ? 0.9 : Math.max(0, S.aimT - dt); const aiming = S.aimT > 0 && live; S.aim = near(S.aim, aiming ? 1 : 0, aiming ? 16 : 7, dt); S.gatherW = near(S.gatherW || 0, o.charging && S.shotT > 0.16 ? 1 : 0, 13, dt); S.charge = o.charging ? o.charge : 0;
    S.shotT += dt; S.shotP = S.shotT < SHOT_LEN ? SHOT + S.shotT / SHOT_LEN * 0.55 : 1; S.shotW = S.shotT < SHOT_LEN ? 1 - soft(SHOT_LEN * 0.45, SHOT_LEN, S.shotT) : 0; S.kick = Math.max(0, 1 - S.shotT / 0.2);
    S.hitT += dt; S.dodgeT += dt; S.dodgeP = S.dodgeT / S.dodgeS; S.dodgeW = S.dodgeT < S.dodgeS + 0.14 ? Math.min(1, S.dodgeT / 0.05 + 0.4) * (1 - soft(S.dodgeS * 0.8, S.dodgeS + 0.14, S.dodgeT)) : 0; if (S.downT >= 0) S.downT += dt; S.down = near(S.down, live ? 0 : 1, live ? 6 : 22, dt);
    if (o.ground && !S.ground) { S.landT = S.airT > 0.3 ? 0 : 9; S.landed = S.airT; } if (!o.ground && S.ground) S.airT = 0; S.ground = o.ground; if (!o.ground) S.airT += dt; else S.landT += dt; S.air = near(S.air, o.ground || S.dodgeW > 0.3 ? 0 : 1, 16, dt);
    /* 몸을 돌린다 */
    const want = aiming ? o.yaw : sp > 0.6 && S.dodgeW < 0.2 ? Math.atan2(o.vx, o.vz) : root3.yaw, was = root3.yaw; o3.yaw = o.yaw; root3.yaw = live ? nearAngle(root3.yaw, want, aiming ? 20 : 12, dt) : nearAngle(root3.yaw, S.fallYaw, 7, dt); const turn = dt > 0 ? wrap(root3.yaw - was) / dt : 0; S.yawV = near(S.yawV, clamp(turn, -9, 9), 9, dt);
    S.blinkT += dt; const left = S.blinkT < GONE ? 1 : 0; root3.x = o.x - S.slip[0] * left; root3.y = o.y - S.slip[1] * left; root3.z = o.z - S.slip[2] * left; base(o, dt);
    /* 기울기: 빨라지면 앞으로, 도는 쪽으로 */
    const s = Math.sin(root3.yaw), c = Math.cos(root3.yaw), fw = o.vx * s + o.vz * c, sd = o.vx * c - o.vz * s, ax = dt > 0 ? (fw - S.fwV) / dt : 0; S.fwV = fw; if (S.ax === undefined) S.ax = 0; S.ax = near(S.ax, clamp(ax, -40, 40), 10, dt);
    S.lean = near(S.lean, clamp(S.ax * 0.006 + Math.max(0, fw - 6.5) * 0.02 - S.bk * S.run * 0.22, -0.28, 0.24) * (o.ground ? 1 : 0.4), 10, dt); S.bank = near(S.bank, clamp(-S.yawV * sp * 0.0055, -0.2, 0.2), 8, dt); euler(rootQ, S.lean - 0.1 * S.run * S.fw * S.move, root3.yaw, S.bank);
    /* 겨눈 쪽으로 허리를 틀고 고개를 든다 */
    S.pitch = near(S.pitch, o.pitch, 14, dt); const look = clamp(wrap(o.yaw - root3.yaw), -1.15, 1.15) * (Math.abs(wrap(o.yaw - root3.yaw)) < 2.3 ? 1 : 0); S.look = near(S.look, S.aim > 0.5 ? 0 : look, 7, dt);
    const free = (1 - S.dodgeW) * (1 - S.down), tw = S.twist * S.aim * free, up = -S.pitch * S.aim * free; const calm = free * (1 - S.air), up2 = S.move * free * (S.run * S.fw + (S.lf + S.rt) * 1.7); turnBone('armL', 0, 0, -0.2 * calm); turnBone('hips', 0, tw, 0); turnBone('spine', up * 0.3 - up2 * 0.13, -tw * 0.55, 0); turnBone('chest', up * 0.35, -tw * 0.45 + S.look * 0.18 * free, 0); turnBone('head', up * 0.3 - S.pitch * 0.45 * (1 - S.aim) * free, S.look * 0.72 * free, 0);
    finish(o, dt);
  };
  // 발이 땅을 뚫거나 뜨지 않게 하고, 지팡이 쥔 손과 옷자락을 놓는다
  const foot = [0, 0, 0], sole = [[0, -0.09, 0.19], [0, -0.09, -0.09]], pole = [0, 0, 0], to = [0, 0, 0];
  function finish(o, dt) {
    place(cur); let low = 9; for (const l of legs) for (const p of sole) { qrot(foot, wq, I[l[2]] * 4, p[0], p[1], p[2]); low = Math.min(low, wp[I[l[2]] * 3 + 1] + foot[1] - root3.y); }
    if (S.ground && S.down < 0.5 && S.dodgeW < 0.5) { S.bob = near(S.bob, clamp(low, -0.2, 0.25), 24, dt); } else S.bob = near(S.bob, Math.min(0, low), 10, dt); for (let i = 0; i < N; i++) wp[i * 3 + 1] -= S.bob;
    /* 오른손과 지팡이: 서 있을 때는 짚고, 달릴 때는 비껴 들고, 모을 때는 세워 들고, 쏠 때는 겨눈 곳으로 내지른다 */
    const ph = S.phase * TAU, m = S.move, r = S.run, sw = Math.sin(ph), breathe = Math.sin(S.idle * TAU) * 0.008, H0 = S.goal || (S.goal = [0, 0, 0]), D = S.dir || (S.dir = [0, 1, 0]);
    const set3 = (a, x, y, z, k) => { a[0] += (x - a[0]) * k; a[1] += (y - a[1]) * k; a[2] += (z - a[2]) * k; };
    H0[0] = -0.4; H0[1] = 0.93 + breathe; H0[2] = 0.2; D[0] = -0.05; D[1] = 1; D[2] = 0.03; // 짚은 모습
    set3(H0, -0.37, 0.93 + Math.abs(sw) * 0.025, 0.1 + sw * 0.11, m); set3(D, -0.2 + sw * 0.05, 1, 0.62 + 0.5 * r - sw * 0.12, m); if (S.air > 0.01) { set3(H0, -0.46, 1.08, 0.16, S.air); set3(D, -0.35, 1, 0.55, S.air); }
    const chestY = 1.3, ready = S.aim; set3(H0, -0.31, 1.12 + sw * 0.015 * m, 0.33, ready); set3(D, -0.1, 1, 0.42, ready);
    if (S.gatherW > 0.01) { const q = S.gatherW, k = S.charge, jit = k > 0.98 ? Math.sin(S.idle * 90) * 0.006 : 0; set3(H0, -0.33 + jit, 1.22 + 0.13 * k, 0.24 - 0.08 * k, q); set3(D, -0.12, 1, 0.16 - 0.34 * k, q); }
    const pt = -S.pitch, cp = Math.cos(S.pitch), kick = S.kick || 0; if (S.shotW > 0.01) { set3(H0, -0.2, chestY - 0.02 + Math.sin(S.pitch) * 0.36, 0.52 * cp - 0.1 * (1 - kick) + 0.02, S.shotW); set3(D, 0.06, Math.sin(S.pitch) + 0.5, cp, S.shotW); }
    if (S.dodgeW > 0.01) { set3(H0, -0.4, 0.95, 0.12, S.dodgeW); set3(D, -0.3, 0.75, 0.9, S.dodgeW); } norm3(D); if (S.snap || S.near3 === undefined) { S.hand = H0.slice(); S.staff = D.slice(); S.near3 = 1; } else { const k = 1 - Math.exp(-dt * (S.shotW > 0.5 || S.dodgeW > 0.5 ? 45 : 17)); set3(S.hand, H0[0], H0[1], H0[2], k); set3(S.staff, D[0], D[1], D[2], k); norm3(S.staff); }
    S.snap = false; const hold = 1 - 0.85 * S.down; world(to, S.hand[0], S.hand[1] - S.bob * 0.5, S.hand[2]); spin(pole, -0.55, -0.75, -0.6); armTo('R', to, pole, hold);
    /* 왼손: 겨눌 때 앞으로 내밀어 빛을 받친다. 나머지는 가져온 움직임 그대로 */
    { const q = Math.max(S.gatherW * (0.6 + 0.4 * S.charge), S.shotW * 0.2) * free1(); if (q > 0.01) { world(to, 0.27, 1.06 + 0.06 * S.charge + Math.sin(S.pitch) * 0.2, 0.46); spin(pole, 0.6, -0.8, -0.3); armTo('L', to, pole, q); } }
    /* 지팡이 */
    { const h = I.handR, st = spin([0, 0, 0], S.staff[0], S.staff[1], S.staff[2]); qrot(v4, wq, I.foreR * 4, -(FORE), 0, 0); const px = wp[I.foreR * 3] + v4[0], py = wp[I.foreR * 3 + 1] + v4[1], pz = wp[I.foreR * 3 + 2] + v4[2]; if (S.down > 0.02) { st[1] = mix(st[1], 0.05, S.down); norm3(st); } arc(q1, [0, 1, 0], st); q2[0] = 0; q2[1] = Math.sin((root3.yaw + 0.5) / 2); q2[2] = 0; q2[3] = Math.cos((root3.yaw + 0.5) / 2); const q = [0, 0, 0, 1]; qmul(q, 0, q1, 0, q2, 0); let y = py; const butt = y - 0.9 * st[1] - root3.y; if (butt < 0.02 && S.shotW < 0.3) y += Math.min(0.12, 0.02 - butt); setBone(I.staff, px, y, pz, q, 0); qrot(v3, wq, I.staff * 4, TIP[0], TIP[1], TIP[2]); tip[0] = px + v3[0]; tip[1] = y + v3[1]; tip[2] = pz + v3[2]; }
    drape(o, dt); upload(); const thin = squeeze(), u = set.own; u.uRoot.value.set(root3.x, root3.y, root3.z); S.base = S.ground ? root3.y : Math.min(S.base === undefined ? 0 : S.base, root3.y); u.uBase.value.set(root3.x, S.base, root3.z); S.flash = Math.max(0, S.flash - dt * 5); u.uState.value.set(S.flash > 0 ? 0.5 + 0.35 * S.flash : 0, 0.5 * thin, 0, 1);
  }
  const free1 = () => (1 - S.dodgeW) * (1 - S.down);
  /* 블링크: 떠난 자리에서 가늘고 길게 오그라들며 흩어지고(GONE초), 닿은 자리에서 펴지며 나타난다(BACK초) */
  const GONE = 0.07, BACK = 0.2;
  const thinAt = (t) => t < GONE ? soft(0, GONE, t) : t < GONE + BACK ? 1 - soft(GONE, GONE + BACK, t) : 0;
  function squeeze() {
    const k = thinAt(S.blinkT); if (k <= 0) return 0; const pop = S.blinkT > GONE ? 0.1 * Math.sin(Math.PI * clamp((S.blinkT - GONE) / BACK, 0, 1)) : 0, f = [1 - 0.82 * k + pop, 1 + 0.55 * k - pop, 1 - 0.82 * k + pop], at = [root3.x, root3.y, root3.z];
    for (let i = 0; i < NB; i++) for (let j = 0; j < 3; j++) { const o = i * 12 + j * 4; for (let m = 0; m < 4; m++) mats[o + m] *= f[j]; mats[o + 3] += at[j] * (1 - f[j]); } return k;
  }
  const kn = [0, 0, 0], hp = [0, 0, 0];
  function drape(o, dt) {
    const s = Math.sin(root3.yaw), c = Math.cos(root3.yaw), fw = o.vx * s + o.vz * c, sd = o.vx * c - o.vz * s, vy = o.vy || 0, n = Math.max(1, Math.ceil(dt / 0.012)), h = Math.min(0.05, dt) / n; let F0 = 0.05, B0 = 0.05, L0 = 0.05, R0 = 0.05;
    /* 다리가 미는 만큼은 반드시 벌어진다 */
    for (const l of legs) { local(hp, I[l[0]]); for (const [b, k] of [[l[1], 0.72], [l[2], 0.55]]) { local(kn, I[b]); const down = Math.max(0.08, hp[1] - kn[1]), f = Math.atan2(kn[2] - hp[2], down) * k, q = Math.atan2(kn[0], down) * k; F0 = Math.max(F0, f + 0.06); B0 = Math.max(B0, -f + 0.06); L0 = Math.max(L0, q - 0.1); R0 = Math.max(R0, -q - 0.1); } }
    const T = S.idle * TAU, flut = Math.min(1, Math.abs(fw) / 8) * 0.07, wind = 0.05 + 0.03 * Math.sin(T * 0.9 + 1), lift = clamp(-vy * 0.06, -0.25, 0.55);
    for (let i = 0; i < n; i++) {
      spring(0, Math.max(F0, clamp(-fw * 0.03, -0.1, 0.5) + lift), 150, 15, h); spring(1, Math.max(B0, clamp(fw * 0.052, -0.1, 0.62) + lift + flut * Math.sin(S.phase * TAU * 2)), 150, 14, h); spring(2, Math.max(L0, clamp(-sd * 0.05, -0.05, 0.5) + lift), 150, 15, h); spring(3, Math.max(R0, clamp(sd * 0.05, -0.05, 0.5) + lift), 150, 15, h);
      const cape = clamp(fw * 0.085, -0.02, 0.82) + lift * 0.9 + wind + Math.abs(sd) * 0.02; spring(4, Math.max(cape * 0.72, cloth.a[1] * 0.55), 70, 9, h); spring(5, Math.max(cape * 1.12 + flut * 1.6 * Math.sin(S.phase * TAU * 2 - 1.1) + 0.03 * Math.sin(T * 1.3), cloth.a[1] * 0.85), 52, 6.5, h); spring(6, clamp(-sd * 0.05, -0.4, 0.4) - S.yawV * 0.03, 60, 8, h);
      spring(7, clamp(-fw * 0.035, -0.4, 0.3) - vy * 0.03 + 0.03 * Math.sin(T * 1.1), 90, 7, h); spring(8, clamp(sd * 0.03, -0.3, 0.3) + S.yawV * 0.045 + 0.03 * Math.sin(T * 0.7), 90, 7, h);
    }
    const a = cloth.a; a[0] = clamp(Math.max(a[0], F0 * 0.92), -0.1, 1.5); a[1] = clamp(Math.max(a[1], B0 * 0.92), -0.1, 1.5); a[2] = clamp(Math.max(a[2], L0 * 0.9), -0.05, 1.2); a[3] = clamp(Math.max(a[3], R0 * 0.9), -0.05, 1.2); const k = 1 - S.down * 0.6;
    hang('skF', 'hips', -a[0] * k, 0); hang('skB', 'hips', a[1] * k, 0); hang('skL', 'hips', 0, a[2] * k); hang('skR', 'hips', 0, -a[3] * k); hang('cape1', 'chest', a[4], a[6] * 0.6);
    { const b = bind[I.cape2], p = bind[I.cape1]; qrot(v3, wq, I.cape1 * 4, b[0] - p[0], b[1] - p[1], b[2] - p[2]); const x = wp[I.cape1 * 3] + v3[0], y = wp[I.cape1 * 3 + 1] + v3[1], z = wp[I.cape1 * 3 + 2] + v3[2]; hang('cape2', 'chest', a[5], a[6]); wp[I.cape2 * 3] = x; wp[I.cape2 * 3 + 1] = y; wp[I.cape2 * 3 + 2] = z; }
    const bend = (name, from, k2) => { const i = I[name], f = I[from], b = bind[i], p = bind[f]; qrot(v3, wq, f * 4, b[0] - p[0], b[1] - p[1], b[2] - p[2]); euler(q1, a[7] * k2, 0, a[8] * k2); const o2 = [0, 0, 0, 1]; qmul(o2, 0, wq, f * 4, q1, 0); setBone(i, wp[f * 3] + v3[0], wp[f * 3 + 1] + v3[1], wp[f * 3 + 2] + v3[2], o2, 0); }; bend('tip1', 'head', 1); bend('tip2', 'tip1', 1.25);
  }

  /* ---------------- 바깥에서 부르는 것 ---------------- */
  view.tip = () => tip; view.root = root3; view.bone = (n) => [wp[I[n] * 3], wp[I[n] * 3 + 1], wp[I[n] * 3 + 2]];
  view.face = (yaw) => { root3.yaw = yaw; S.yawV = 0; };
  // 쏘는 순간: 몸과 팔을 바로 쏘는 자세로 옮겨, 마법이 정말 지팡이 끝에서 나가게 한다
  view.fire = (o) => { S.blinkT = Math.max(S.blinkT, GONE); S.shotT = 0; S.aimT = 0.9; S.aim = 1; S.gatherW *= 0.3; S.pitch = o.pitch; root3.yaw = o.yaw; S.snap = true; view.step(0, { ...o, charging: false }); return tip; };
  view.hit = () => { S.hitT = 0; S.flash = 1; }; view.jumped = () => {}; view.fell = () => { S.downT = 0; S.fallYaw = root3.yaw + (Math.abs(wrap(root3.yaw + 1.35 - o3.yaw)) < Math.PI / 2 ? 1.35 : -1.35); }; view.rise = () => { S.downT = -1; S.down = 0; };
  view.dodged = (dx, dz, secs) => { const a = wrap(Math.atan2(dx, dz) - root3.yaw), k = Math.round(a / (Math.PI / 2)); S.dodge = k === 0 ? 'dodgeF' : Math.abs(k) === 2 ? 'dodgeB' : k > 0 ? 'dodgeL' : 'dodgeR'; S.dodgeT = 0; S.dodgeS = secs; };
  // (dx, dy, dz)만큼 건너뛰었다. 몸은 이미 옮겨졌고, 카메라는 SLIP초 동안 따라간다
  view.blinked = (dx, dy, dz) => { S.slip = [dx, dy, dz]; S.blinkT = 0; };
  view.reset = (x, y, z, yaw) => { Object.assign(S, { blinkT: 9, aimT: 0, aim: 0, gatherW: 0, shotT: 9, shotW: 0, air: 0, landT: 9, hitT: 9, dodgeT: 9, dodgeS: 0.4, dodgeW: 0, dodgeP: 0, downT: -1, down: 0, move: 0, run: 0, lean: 0, bank: 0, fwV: 0, look: 0, twist: 0, flash: 0, yawV: 0, snap: true, bob: 0 }); cloth.a.fill(0); cloth.v.fill(0); Object.assign(root3, { x, y, z, yaw }); };
  Object.defineProperty(view, 'set', { get: () => set });

  /* ============================================================ 어깨 너머 카메라 ============================================================
     가슴(A) → 어깨 옆(S) → 뒤(C)로 물러난다. 겨눈 줄은 S를 지나므로 주인공이 조준점을 가리지 않는다.
     o: { x, y, z 발 자리, yaw, pitch, fight, place 땅에 놓는 마법을 겨누는 중, down, more 시야각에 더할 값, sight(a, b, r) → 0~1, floor(x, z) } */
  const cam = view.cam = { x: 0, y: 0, z: 0, foot: 0, dist: 0, side: 1, up: 1, fight: 0, rise: 0, pit: 0, lift: 0, fov: 0, fade: 1, f: [0, 0, -1] };
  const FEEL = [-0.95, -0.65, -0.35, 0.35, 0.65, 0.95], SLIP = 0.26;
  // 이 자리의 카메라에서 주인공의 h m 위쪽(1이면 허리)이 땅에 가리지 않는가. 둑마루는 폭이 1 m뿐이라 카메라 가까이를 더 촘촘히 살핀다
  view.seen = (x, y, z, h = 1, tx = root3.x, tz = root3.z) => { const ty = Math.max(cam.foot, view.floor(tx, tz)) + h; for (let i = 0; i < 14; i++) { const t = i * i / 196; if (view.floor(mix(x, tx, t), mix(z, tz, t)) + 0.15 > mix(y, ty, t)) return false; } return true; };
  view.look = (dt, o) => {
    const lag = S.blinkT < SLIP ? Math.pow(1 - S.blinkT / SLIP, 2.2) : 0, body = [root3.x, root3.z]; if (lag > 0) o = { ...o, x: o.x - S.slip[0] * lag, y: o.y - S.slip[1] * lag, z: o.z - S.slip[2] * lag };
    const asp = camera.aspect, v = H.viewOf(asp), first = !(dt > 0); cam.fight = first ? 0 : near(cam.fight, o.fight ? 1 : 0, 2.4, dt); cam.rise = near(cam.rise, o.place ? H.RISE * 0.55 : 0, 8, dt); cam.pit = first || Math.abs((o.pit || 0) - cam.pit) < 1e-3 ? o.pit || 0 : near(cam.pit, o.pit || 0, 6, dt); cam.foot = first || Math.abs(o.y - cam.foot) > 4 ? o.y : near(cam.foot, o.y, 13 + 32 * cam.pit, dt); // 구덩이의 벽은 1초에 9 m씩 오르내린다. 늦게 따라가면 가슴이 땅속에 있는 셈이 되어 카메라가 등에 붙는다
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), f = cam.f; f[0] = -s * cp; f[1] = sp; f[2] = -c * cp; const want = mix(v.dist, v.fight, cam.fight) + (o.down || 0) * 1.2 + (asp < 1 ? 0 : 1.6 * cam.rise), // 가로는 위아래가 좁아, 올라가는 만큼 물러나야 주인공이 화면에 남는다
      tight = first ? 1 : clamp(cam.dist / want, 0, 1), side = H.sideOf(v, asp, want) * mix(0.3, 1, tight), up = mix(Math.min(v.up, 0.5), v.up, tight) + cam.rise, ay = cam.foot + H.PIVOT; // 가까이 당겨질수록 옆으로 덜 비켜선다: 주인공이 화면 밖으로 밀려나지 않게
    const q = o.sight(o.x, ay, o.z, o.x + c * side, ay + up, o.z - s * side, 0.28), k = q < 1 ? q * 0.98 : 1; cam.side = k < cam.side ? Math.max(k, cam.side - dt * 9) : near(cam.side, k, 4, dt); if (first) cam.side = k; const sx = o.x + c * side * cam.side, sy0 = ay + up * cam.side, sz = o.z - s * side * cam.side;
    const open = (sy) => { let free = want * o.sight(sx, sy, sz, sx - f[0] * want, sy - f[1] * want, sz - f[2] * want, 0.26); for (let i = 1; i <= 12; i++) { const d = free * i / 12, y = sy - f[1] * d; if (y < o.floor(sx - f[0] * d, sz - f[2] * d) + 0.28) { const y0 = sy - f[1] * free * (i - 1) / 12, l = o.floor(sx - f[0] * d, sz - f[2] * d) + 0.28; free = free * (i - 1) / 12 + free / 12 * clamp((y0 - l) / Math.max(1e-4, y0 - y), 0, 1); break; } } return free; }; // 땅 밑으로는 내려가지 않는다
    // 깊은 구덩이의 벽을 등지면 뒤로 물러날 자리가 없다. 벽을 넘겨다보게 띄우고, 그래도 좁은 만큼 시야를 넓힌다. 모자가 화면 아래로 빠지지 않는 데까지만 띄우고, 보는 쪽과 겨누는 쪽은 바꾸지 않는다. 구덩이 밖에서는 아무것도 하지 않는다
    const pit = cam.pit, room = (d) => pit * (90 - v.fov) * H.WIDEN * clamp(1 - d / want, 0, 1); let lift = 0;
    view.floor = o.floor; const seen = (d, y, h) => view.seen(sx - f[0] * d, y - f[1] * d, sz - f[2] * d, h, o.x, o.z);
    // 둑마루 너머로 물러나면 떨어지는 주인공이 둑에 가린다. 구덩이 안에서는 허리가 보이는 데까지만 물러난다
    const reach = (y, far = open(y)) => { if (!(pit > 0) || seen(far, y, 1)) return far; let i = 9; while (i && !seen(far * i / 10, y, 1)) i--; if (!i) return far; let a = far * i / 10, b = a + far / 10; for (let n = 0; n < 4; n++) { const m = (a + b) / 2; if (seen(m, y, 1)) a = m; else b = m; } return a; };
    // e m 띄우고 d m 물러났을 때 모자가 화면의 어디에 오는가(-1이 맨 아래). more: 그 높이에서 모자가 빠지면 -1, 뒤가 트이고 무릎까지 보이면 0, 아직이면 1
    const hat = (e, d) => { const x = o.x - sx + f[0] * d, y = cam.foot + H.HAT - sy0 - e + f[1] * d, z = o.z - sz + f[2] * d; return (x * s * sp + y * cp + z * c * sp) / Math.max(0.1, x * f[0] + y * f[1] + z * f[2]) / Math.tan((v.fov + (o.more || 0) + room(d)) * Math.PI / 360); };
    const more = (e) => { const far = open(sy0 + e); if (e > 0 && hat(e, far) <= H.SINK) return -1; const d = reach(sy0 + e, far); return hat(e, d) > H.SINK ? d >= want * 0.98 && seen(d, sy0 + e, 0.5) ? 0 : 1 : -1; };
    // 아래부터 훑어 처음 트이는 높이를, 트이는 데가 없으면 모자가 남는 가장 높은 데를 고른다. 조금 띄우면 벽에 묻히고 더 띄우면 트이는 자리가 있어 반씩 좁히기만 하면 놓친다. 딱 트이는 높이는 옆 벽을 스치므로 0.5 m 더 띄운다
    if (pit > 0 && more(0)) { const step = H.LIFT * pit / 8; let clear = 0, top = 0; for (let i = 1; i <= 8 && !clear; i++) { const k = more(i * step); if (!k) clear = i; else if (k > 0) top = i; else if (top) break; } let a = (clear ? clear - 1 : top) * step, b = a + (clear || top < 8 ? step : 0); for (let i = 0; i < 4; i++) { const m = (a + b) / 2, k = more(m); if (clear ? k : k > 0) a = m; else b = m; } lift = clear ? b : a; if (clear && !more(lift + 0.5)) lift += 0.5; }
    // 물러나는 것보다 먼저 떠서 모자가 화면을 벗어나게 되면 기다린다. 가파른 벽을 오를 때 어깨가 땅에 묻히면 물러날 거리가 0이 되므로, 묻힌 만큼은 곧바로 띄운다
    const was = cam.lift; cam.lift = first ? lift : lift || was > 1e-3 ? near(was, lift, lift < was && hat(was, cam.dist) < -0.6 ? 20 : 5, dt) : 0; if (!first && cam.lift > was && hat(cam.lift, cam.dist) < -0.8) cam.lift = was; if (pit > 0) cam.lift = Math.max(cam.lift, o.floor(sx, sz) + 0.4 - sy0); const sy = sy0 + cam.lift; let free = reach(sy);
    // 옆에 큰 벽이나 비탈이 다가오면 막히기 전부터 천천히 당긴다: 돌아볼 때 화면이 한 번에 튀지 않는다
    if (!first && o.wide) for (const a of FEEL) { const s2 = Math.sin(o.yaw + a), c2 = Math.cos(o.yaw + a), t = o.wide(sx, sy, sz, sx + s2 * cp * want, sy - f[1] * want, sz + c2 * cp * want, 0.26); if (t < 1) free = Math.min(free, want * mix(t, 1, Math.abs(a) / 1.15)); }
    if (first) cam.dist = free; else if (free < cam.dist) cam.dist = Math.min(free + 0.13, near(cam.dist, free, 20, dt)); else cam.dist = near(cam.dist, free, 3.6, dt); // 막히면 바로 당기고, 트이면 천천히 물러난다
    cam.x = sx - f[0] * cam.dist; cam.y = sy - f[1] * cam.dist; cam.z = sz - f[2] * cam.dist; cam.fade = mix(0.2, 1, soft(0.9, H.NEAR, Math.hypot(cam.x - body[0], cam.z - body[1], (cam.y - ay) * 0.7))) * (1 - 0.92 * thinAt(S.blinkT)); if (set) set.own.uFade.value = cam.fade;
    const fov = v.fov + (o.more || 0) + room(cam.dist); if (Math.abs(fov - cam.fov) > 0.01 || Math.abs(camera.fov - fov) > 0.01) { cam.fov = camera.fov = fov; camera.updateProjectionMatrix(); }
    return cam;
  };
  // 장면의 카메라가 주인공 곁을 지나는 동안 몸을 비운다. 다음 look에서 저절로 돌아온다
  view.veil = (x, y, z) => { if (set) set.own.uFade.value = Math.min(cam.fade, soft(1.1, 2.4, Math.hypot(x - root3.x, z - root3.z, Math.max(0, y - cam.foot - 2)))); };

  /* ============================================================ 소리: 가져온 소리를 그 자리에서 푼다 ============================================================ */
  let bank = null;
  function sounds(ac) { const u = bytes(M.waves); bank = {}; for (const k in M.sounds) { const [at, n] = M.sounds[k], b = ac.createBuffer(1, n, M.rate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const c = u[at + i]; d[i] = (c & 128 ? -1 : 1) * (Math.pow(256, (c & 127) / 127) - 1) / 255; } bank[k] = b; } }
  view.play = (name, gain, rate, lp) => { const b = K.bus(); if (!b) return; if (!bank) sounds(b.ac); const s = b.ac.createBufferSource(), g = b.ac.createGain(); s.buffer = bank[name]; s.playbackRate.value = rate || 1; g.gain.value = gain; if (lp) { const f = b.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); f.connect(g); } else s.connect(g); g.connect(b.dry); s.start(); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
