/* 들판의 단추와 표시: 자리와 테두리의 셈만 한다 (화면이 필요 없다. 시험은 docs/hud.test.mts)
   테두리의 모양이 마법의 형태이고, 안의 그림과 색이 속성이다. 알돌이 고른 "테두리로 구분하기" 시안을 따른다 */
type Disc = { x: number; y: number; d: number };
type Box = { x: number; y: number; w: number; h: number };
export type Layout = {
  w: number; h: number; left: boolean; wide: boolean; tiny: boolean; cast: Disc; blink: Disc; jump: Disc; slots: Disc[]; wild: Disc[]; joy: Disc; zone: Box; map: Box; boss: Box; under: number;
  top: { stat: Box; goods: Box; pause: Box; name: Box; tight: boolean }; act: { x: number; y: number; at: string }; tag: { x: number; y: number; up: number; at: string }; say: { x: number; y: number; w: number };
};
const HudRules = (() => {
  const DOT = 1.5, PAD = 5; // 도트 하나의 크기(px), 단추 둘레에 남기는 도트 수 (그림자와 고른 테의 빛)
  const SIZE = { cast: 76, blink: 56, jump: 52, slot: 48, pause: 44, row: 44 };
  /* ---------------- 테두리 모양. 단추의 반지름을 1로 본 자리(x 오른쪽, y 아래)가 안쪽인가 ---------------- */
  const SHAPE = {
    bolt: (x, y) => x * x + y * y <= 0.93, // 탄: 원
    blade: (x, y) => { const s = 0.84, r = 1.02; if (Math.abs(x) > s || Math.abs(y) > s) return false; const a = x < 0 && y < 0 ? [-x, -y] : x > 0 && y > 0 ? [x, y] : null; if (!a) return true; const u = a[0] - (s - r), v = a[1] - (s - r); return u < 0 || v < 0 || u * u + v * v <= r * r; }, // 칼날: 마주 보는 두 모서리만 둥글다
    whirl: (x, y) => { const r = Math.hypot(x, y), t = (Math.atan2(y, x) / 6.2832 * 6 + r * 0.5 + 9.15) % 1; return r <= 0.82 + 0.25 * t * t; }, // 회오리: 여섯 톱니
    erupt: (x, y) => { const a = Math.abs(x); if (y > 0.86 || a > 0.9 || (y > 0.62 && a > 0.9 - (y - 0.62) * 0.7)) return false; return y >= -1.12 + a * 1.18 || y > -0.06; }, // 솟음: 아래는 평평하고 위가 뾰족하다
    cleave: (x, y) => { const n = (x - y) / 1.4142; if (Math.abs(n) < 0.05) return false; const o = n > 0 ? 0.09 : -0.09, u = x - o, v = y - o; return u * u + v * v <= 0.88; }, // 가르기: 비스듬한 금
    // 땅과 하늘을 바꾸는 마법은 마법 칸과 모양이 다르다. 비는 구름, 나머지는 방패
    sky: (x, y) => y < 0.62 && (y > -0.1 && Math.abs(x) < 0.92 - Math.max(0, y - 0.3) * 0.6 || (x + 0.48) ** 2 + (y - 0.12) ** 2 < 0.27 || (x - 0.52) ** 2 + (y - 0.14) ** 2 < 0.24 || (x - 0.02) ** 2 + (y + 0.3) ** 2 < 0.38),
    land: (x, y) => y > -0.84 && Math.abs(x) < 0.88 && y < 1.04 - Math.abs(x) * Math.abs(x) * 0.95,
    empty: (x, y) => x * x + y * y <= 0.8, // 빈 칸: 조금 작은 원
  };
  // 테두리를 아직 못 외운 사람을 위한 작은 표시. 원은 표시가 없는 것이 표시다
  const GLYPH = {
    blade: ['.....##', '....###', '...###.', '.####..', '###....', '#......'],
    whirl: ['.#####.', '#.....#', '#.###.#', '#.#.#.#', '#.##..#', '#....#.', '.####..'],
    erupt: ['...#...', '...#...', '..###..', '..###..', '.#####.', '#.###.#', '##...##'],
  };
  const DIGIT = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'] };
  /* 손으로 찍은 그림. 글자마다 색이 다르다 (HUD.INK 참고) */
  const ART = {
    blink: ['..............', 'd...m....w....', 'dd..mm...ww...', '.dd..mm...ww..', '..dd..mm...ww.', '...dd..mm...ww', '..dd..mm...ww.', '.dd..mm...ww..', 'dd..mm...ww...', 'd...m....w....', '..............'],
    rain: ['...wwww......', '..wwwwwwww...', '.wwwwwwwwwww.', 'wwwwwwwwwwwww', '.wwwwwwwwwww.', '.............', '..b...b...b..', '..b...b...b..', '.....b...b...', '.b...b...b...', '.b...........'],
    stone: ['...sss...', '..sssss..', '..sSsss..', '..sSsss..', '..sssss..', '...sss...', '..sSsss..', '..sSsss..', '..sssss..', '.kksssskk', 'kkkkkkkkk'],
    bolt: ['.......yy', '......yy.', '.....yy..', '....yyyyy', '.......y.', '......y..', '.....y...', '....y....', '...yw....', '..y......', '.y.......'],
    thunder: ['..wwwwwww..', '.wwwwwwwww.', 'wwwwwwwwwww', '.wwwwwwwww.', '....yyy....', '...yyy.....', '..yyyyyy...', '....yyy....', '...yy......', '..yy.......', '..y........'],
    push: ['.....www.....', '....w...w....', '........w....', 'wwwwwwww..ww.', '.........w..w', '............w', 'wwwwwwwwwwww.', '.............', '..wwwwwww....', '.........w...', '.......ww....'],
    step: ['......g....', '......gg...', '......ggg..', 'gggggggggg.', 'ggggggggggg', 'gggggggggg.', '......ggg..', '......gg...', '......g....'],
    jump: ['.....w.....', '....www....', '...wwwww...', '..wwwwwww..', '.wwwwwwwww.', '....www....', '....www....', '....www....', '...........', '..mm...mm..', '.dd.....dd.'],
    eye: ['.....wwwwwww.....', '...ww.......ww...', '.ww....mmm....ww.', 'w.....mdddm.....w', 'w.....mdwdm.....w', '.ww....mmm....ww.', '...ww.......ww...', '.....wwwwwww.....'],
    pause: ['ww..ww', 'ww..ww', 'ww..ww', 'ww..ww', 'ww..ww', 'ww..ww', 'ww..ww', 'ww..ww'],
    heart: ['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
    drop: ['...b...', '..bbb..', '..bbb..', '.bcbbb.', '.bbbbb.', '..bbb..'],
  };
  /* ---------------- 테두리 단추 하나를 도트로 찍는다 ---------------- */
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const GOLD = ['#fff0c4', '#e3ac4e', '#83541f'].map(hex), DIM = ['#e2bd7c', '#a77c42', '#5a3b1f'].map(hex), INK = hex('#150a05'), LINE = hex('#1d0f08'), WHITE = [255, 255, 255];
  const dots = (px) => Math.round(px / DOT);
  // n: 단추의 지름(도트). 돌려주는 것: 한 변 W의 색(rgba), 안쪽(face)과 테(rim)의 자리
  function plate(form, n, o) {
    const W = n + PAD * 2, c = PAD + n / 2, r = n / 2, S = SHAPE[form], inside = new Uint8Array(W * W), edge = [], rgba = new Uint8ClampedArray(W * W * 4), face = new Uint8Array(W * W), rim = new Uint8Array(W * W), base = hex(o.base), deep = hex(o.deep), metal = o.dim ? DIM : GOLD, body = o.body === undefined ? 1 : o.body;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) inside[j * W + i] = S((i + 0.5 - c) / r, (j + 0.5 - c) / r) ? 1 : 0;
    const at = (i, j) => i >= 0 && j >= 0 && i < W && j < W && inside[j * W + i] === 1;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (at(i, j) && !(at(i - 1, j) && at(i + 1, j) && at(i, j - 1) && at(i, j + 1))) edge.push(i, j);
    const put = (k, col, a) => { rgba[k * 4] = col[0]; rgba[k * 4 + 1] = col[1]; rgba[k * 4 + 2] = col[2]; rgba[k * 4 + 3] = a * 255; };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; let D = 1e9, ei = 0, ej = 0; for (let e = 0; e < edge.length; e += 2) { const d = Math.hypot(edge[e] - i, edge[e + 1] - j); if (d < D) { D = d; ei = edge[e]; ej = edge[e + 1]; } }
      if (!inside[k]) { // 바깥: 고른 칸은 속성 색으로 빛나고, 아니면 아래로 그림자만 진다
        if (o.on && D < 1.5) put(k, mix(base, WHITE, 0.55), 1); else if (o.on && D < 2.9) put(k, base, 0.55); else if (at(i, j - 2) || at(i, j - 1)) put(k, [8, 4, 2], 0.5); continue;
      }
      D += 1; const x = (i + 0.5 - c) / r, y = (j + 0.5 - c) / r, a = D > 1 ? Math.atan2(ej - j, ei - i) : Math.atan2(y, x), lit = -(Math.cos(a) * 0.55 + Math.sin(a) * 0.83), grain = ((i * 7 + j * 13 + (i * j) % 5) % 6) / 6 - 0.4;
      if (D < 1.9) put(k, INK, 1);
      else if (D < 4) { const l = lit + grain * 0.35; put(k, o.on ? mix(base, l > 0 ? [255, 250, 235] : [30, 12, 5], Math.min(0.6, Math.abs(l) * 0.6)) : metal[l > 0.45 ? 0 : l > -0.3 ? 1 : 2], 1); rim[k] = 1; }
      else if (D < 5) put(k, LINE, 1);
      else { face[k] = 1; const g = Math.max(0, 1 - Math.hypot(x, y + 0.12) * 1.5); put(k, mix(mix(deep, base, (o.on ? 0.16 : 0.06) + g * (o.on ? 0.5 : 0.42)), [8, 4, 3], (D < 6.6 && y < 0 ? 0.45 : 0) + (grain > 0.3 ? 0.07 : 0)), body); }
    }
    return { W, rgba, face, rim, inside };
  }
  // 위에서 시계 방향으로 도는 각 (0~1). 재사용 시간의 부채꼴과 테의 게이지가 쓴다
  const turn = (i, j, W) => { const a = Math.atan2(i + 0.5 - W / 2, W / 2 - j - 0.5) / (Math.PI * 2); return a < 0 ? a + 1 : a; };

  /* ---------------- 자리 ---------------- */
  // 시전 단추 둘레의 자리: [도, 반지름]. 각은 오른쪽이 0, 위가 90
  const polar = (c, deg, r) => ({ x: Math.round(c.x + Math.cos(deg * Math.PI / 180) * r), y: Math.round(c.y - Math.sin(deg * Math.PI / 180) * r) });
  const ARC = [184.5, 160, 134.5, 110, 86], OUTER = [[[141.1, 53], [122.3, 47.5], [102.5, 55], [143, -57], [84, 58]], [[184.4, 58], [167.7, 60.8], [123.3, 48], [143, -57], [84, 58]], [[154.4, 96], [146.7, 46], [98, 74], [143, -56]], [[182.3, 113.2], [123.3, 48.2], [177, 57.3], [143, -56]]]; // 마법 1~4, 가르기 · 그 바깥에 비, 돌기둥, 떠밀기, 번개 화살(시전 단추 곁), 낙뢰. 작은 화면 둘은 낙뢰를 놓을 자리가 없어 번개 화살 단추를 끌어서 쓴다. 차례로 세로, 가로, 폭 320 세로, 높이 320 가로의 [도, 마법 칸에서 바깥으로 나간 거리]
  // size: 단추를 키우는 만큼(1이 기본), seats: 설정에서 옮긴 만큼 [오른쪽, 아래]. 오른손 배치로 적혀 있고, 왼손잡이면 함께 뒤집힌다
  type Seat = [number, number];
  function layout(w: number, h: number, safe?: { t?: number; r?: number; b?: number; l?: number }, o?: { left?: boolean; size?: number; seats?: Record<string, Seat>; raw?: boolean }): Layout {
    const S = { t: 0, r: 0, b: 0, l: 0, ...(safe || {}) }, left = !!(o && o.left), wide = w > h, tiny = w <= 339 || h <= 340, gap = tiny ? 9 : 11, sl = left ? S.r : S.l, sr = left ? S.l : S.r;
    const lift = wide ? 12 : tiny ? 10 : h < 760 ? 14 : 20, side = wide ? 14 : 12, arc = tiny ? 136 : 140, moved = o && o.seats && Object.keys(o.seats).length ? o.seats : null;
    // 커진 단추가 조이스틱이나 윗줄에 닿지 않을 만큼만 키운다. 아주 작은 화면은 자리가 빠듯해 줄이지도 않는다
    const k = Math.max(tiny ? 1 : 0.92, Math.min(o && o.size || 1, Math.max(1, Math.min((w - sr - sl - side - 114) / (arc + 62), (h - S.b - S.t - lift - (wide ? 100 : 250)) / (arc + 112))))), big = (d) => Math.round(d * k), Z = { cast: big(SIZE.cast), blink: big(SIZE.blink), jump: big(SIZE.jump), slot: big(SIZE.slot) };
    const C = { x: w - sr - side - Z.cast / 2, y: h - S.b - lift - Z.cast / 2 }, R = arc * k, out = OUTER[(wide ? 1 : 0) + (tiny ? 2 : 0)], disc = (p, d) => ({ x: p.x, y: p.y, d });
    const L = { w, h, left, wide, tiny, cast: disc(C, Z.cast), blink: disc(polar(C, 190, Z.cast / 2 + Z.blink / 2 + gap), Z.blink), jump: disc(polar(C, 90, Z.cast / 2 + Z.jump / 2 + gap), Z.jump), slots: ARC.map(a => disc(polar(C, a, R), Z.slot)), wild: out.map(([a, far]) => disc(polar(C, a, R + far * k), Z.slot)) } as Layout;
    let arcLeft = (wide ? L.wild : L.slots)[0].x - Z.slot / 2, arcTop = Math.min(L.wild[2].y, L.slots[4].y) - Z.slot / 2; const want = wide ? (h <= 340 ? 96 : 108) : 120, room = arcLeft - 10 - sl, m = Math.max(4, Math.min(14, room - 96)), joy = Math.max(96, Math.min(want, room - m));
    L.joy = disc({ x: sl + m + joy / 2, y: h - S.b - (wide ? tiny ? S.b ? 4 : 10 : 16 : lift + 8) - joy / 2 }, joy);
    if (moved) { for (const [id, d] of [['cast', L.cast], ['blink', L.blink], ['jump', L.jump], ['joy', L.joy], ...L.slots.map(q => ['slots', q]), ...L.wild.map(q => ['slots', q])] as [string, Disc][]) if (moved[id]) { d.x += moved[id][0]; d.y += moved[id][1]; } const own = [L.cast, L.blink, L.jump, ...L.slots, ...L.wild]; arcLeft = Math.min(...own.map(d => d.x - d.d / 2)); arcTop = Math.min(...own.map(d => d.y - d.d / 2)); }
    /* 윗줄: 한 줄 44px. 왼쪽 위 그 아래가 미니맵 자리다 (minimap-view.ts) */
    const top = S.t + 8, H = SIZE.row, pause = { x: w - S.r - 8 - SIZE.pause, y: top, w: SIZE.pause, h: H }, tight = !wide || w < 640, goods = { w: tight ? 76 : 172, h: H, y: top } as Box; goods.x = pause.x - 6 - goods.w; const stat = { x: S.l + 8, y: top, w: wide ? Math.min(210, w * 0.28 | 0) : w <= 339 ? 112 : w <= 375 ? 126 : 146, h: H };
    const gapL = stat.x + stat.w + 6, gapR = goods.x - 6, nameW = Math.min(wide ? 132 : 116, gapR - gapL); L.top = { stat, goods, pause, tight, name: { x: gapR - nameW, y: top, w: nameW, h: H } };
    const map = wide && !tiny ? 104 : 88, under = top + H + 8; L.map = { x: S.l + 8, y: under, w: map, h: map };
    /* 엄지가 닿은 곳이 조이스틱의 가운데가 되는 자리 */
    const zoneTop = Math.round(Math.max(wide ? under + map + 8 : h * 0.6, h * 0.5)); L.zone = { x: 0, y: zoneTop, w: Math.round(Math.min(arcLeft - gap, wide ? w * 0.42 : w)), h: h - zoneTop }; if (!wide) { const edge = Math.round(L.wild[0].x - Z.slot / 2 - 5), under2 = L.wild[0].y + Z.slot / 2 + 5; if (edge < L.zone.w) { if (edge >= L.joy.x + joy / 2 + 6) L.zone.w = edge; else if (under2 > zoneTop) { L.zone.y = under2; L.zone.h = h - under2; } } } if (moved && (moved.joy || L.zone.w < L.joy.x + joy / 2)) L.zone = { x: L.joy.x - joy / 2 - 8, y: L.joy.y - joy / 2 - 8, w: joy + 16, h: joy + 16 };
    /* 공방 열기와 마법 이름 */
    const mid = Math.round((L.joy.x + joy / 2 + arcLeft) / 2);
    L.act = wide && tiny ? { x: sl + 8, y: under + map + 4, at: 'start' } : wide ? { x: mid, y: h - S.b - 12 - 44, at: 'mid' } : L.wild[0].y - Z.slot / 2 < h / 2 + 98 ? { x: sl + 8, y: Math.max(Math.round(h / 2 - 76), under + 100), at: 'start' } : { x: sl + 14, y: Math.round(h / 2 + 50), at: 'start' };
    L.tag = wide && tiny ? { x: Math.round((L.joy.x + joy / 2 + L.wild[2].x - Z.slot / 2) / 2), y: Math.max(L.wild[0].y - Z.slot / 2 - 42, L.act.y + 44), up: 0, at: 'mid' } : wide ? { x: mid, y: h - S.b - 14 - 34, up: 52, at: 'mid' } : { x: w - sr - side, y: arcTop - 44 >= h / 2 + 32 ? arcTop - 44 : Math.round(h / 2 - 78), up: 0, at: 'end' };
    /* 왼손잡이: 손으로 누르는 것과 그 옆의 것만 뒤집는다. 읽는 윗줄은 그대로 둔다. 미니맵 자리는 단추의 반대쪽으로 간다 */
    if (left) {
      for (const d of [L.cast, L.blink, L.jump, L.joy, ...L.slots, ...L.wild]) d.x = w - d.x; L.zone.x = w - L.zone.w - L.zone.x; L.act.x = w - L.act.x; L.tag.x = w - L.tag.x; if (L.act.at === 'start') L.act.at = 'end'; if (L.tag.at === 'end') L.tag.at = 'start'; if (wide) L.map.x = w - S.r - 8 - map;
    }
    const seat = L.map.x < w / 2 ? L.map.x + map + 8 : L.map.x - 8; if (wide) { // 우두머리 체력은 가운데에. 낮은 화면에서는 미니맵 자리와 부채꼴 사이로 좁힌다
      let lo = Math.max(S.l + 8, L.map.x < w / 2 ? L.map.x + map + 10 : 0), hi = Math.min(w - S.r - 8, L.map.x < w / 2 ? w : L.map.x - 10); for (const d of [...L.slots, ...L.wild, L.jump]) if (d.y - d.d / 2 < under + 40 + 8) { if (left) lo = Math.max(lo, d.x + d.d / 2 + 10); else hi = Math.min(hi, d.x - d.d / 2 - 10); }
      const half = Math.min(190, w / 2 - lo, hi - w / 2); L.boss = half > 100 ? { x: Math.round(w / 2 - half), w: Math.round(half * 2), y: under, h: 40 } : { x: lo, w: Math.min(380, hi - lo), y: under, h: 40 };
    } else L.boss = { x: seat, w: w - S.r - 8 - seat, y: under, h: 44 }; if (!wide && L.map.x > w / 2) { L.boss.x = S.l + 8; L.boss.w = L.map.x - 16 - S.l; }
    L.under = top + H; L.say = wide ? { x: Math.round(L.boss.x + L.boss.w / 2), y: under, w: L.boss.w } : { x: Math.round(w / 2), y: under + map + 10, w: w - 24 };
    return moved && !o.raw && clash(L, S).length ? layout(w, h, safe, { ...o, seats: undefined }) : L; // 옮긴 자리가 이 화면에 맞지 않으면 처음 자리로. 가로에서 알림은 우두머리 체력 자리를 잠깐 덮는다. 더 내려오면 조준점을 가린다
  }
  // 화면을 벗어나거나 서로, 또는 윗줄과 미니맵에 겹치는 단추의 이름
  function clash(L: Layout, S: { t: number; r: number; b: number; l: number }): string[] {
    const all: [string, Disc][] = [['cast', L.cast], ['blink', L.blink], ['jump', L.jump], ['joy', L.joy], ...[...L.slots, ...L.wild].map(d => ['slots', d] as [string, Disc])], bad = new Set<string>(), T = L.top, rects = [T.stat, T.goods, T.pause, T.name, L.map, { ...L.boss, h: L.wide ? L.boss.h : 96 }];
    all.forEach(([id, d], i) => { const r = d.d / 2; if (d.x - r < S.l + 2 || d.x + r > L.w - S.r - 2 || d.y + r > L.h - S.b - 2 || d.y - r < S.t + 2) bad.add(id); for (const b of rects) { const x = Math.max(b.x, Math.min(b.x + b.w, d.x)), y = Math.max(b.y, Math.min(b.y + b.h, d.y)); if (Math.hypot(x - d.x, y - d.y) < r + 2) bad.add(id); } for (const [name, q] of all.slice(i + 1)) if (name !== id && Math.hypot(q.x - d.x, q.y - d.y) < r + q.d / 2 + 3) { bad.add(id); bad.add(name); } });
    return [...bad];
  }
  return { clash, DOT, PAD, SIZE, SHAPE, GLYPH, DIGIT, ART, ARC, OUTER, dots, plate, turn, layout };
})();
export default HudRules;
