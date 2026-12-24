/* 들판의 단추와 표시: 자리와 테두리의 셈만 한다 (화면이 필요 없다. 시험은 docs/hud.test.mts)
   테두리의 모양이 마법의 형태이고, 안의 그림과 색이 속성이다. 알돌이 고른 "테두리로 구분하기" 시안을 따른다 */
type Disc = { x: number; y: number; d: number };
type Box = { x: number; y: number; w: number; h: number };
export type Layout = {
  w: number; h: number; left: boolean; wide: boolean; tiny: boolean; blink: Disc; jump: Disc; slots: Disc[]; land: Disc; wild: Disc[]; joy: Disc; zone: Box; map: Box; boss: Box; under: number;
  top: { stat: Box; goods: Box; menu: Box; name: Box; tight: boolean }; act: { x: number; y: number; at: string }; tag: { x: number; y: number; up: number; at: string }; say: { x: number; y: number; w: number };
};
const HudRules = (() => {
  const DOT = 1.5, PAD = 5; // 도트 하나의 크기(px), 단추 둘레에 남기는 도트 수 (그림자와 고른 테의 빛)
  const SIZE = { row: 44, least: 44 }; // 윗줄의 높이, 단추의 가장 작은 지름(px)
  /* ---------------- 테두리 모양. 단추의 반지름을 1로 본 자리(x 오른쪽, y 아래)가 안쪽인가 ---------------- */
  const SHAPE = {
    bolt: (x, y) => x * x + y * y <= 0.93, // 탄: 원
    blade: (x, y) => { const s = 0.84, r = 1.02; if (Math.abs(x) > s || Math.abs(y) > s) return false; const a = x < 0 && y < 0 ? [-x, -y] : x > 0 && y > 0 ? [x, y] : null; if (!a) return true; const u = a[0] - (s - r), v = a[1] - (s - r); return u < 0 || v < 0 || u * u + v * v <= r * r; }, // 칼날: 마주 보는 두 모서리만 둥글다
    whirl: (x, y) => { const r = Math.hypot(x, y), t = (Math.atan2(y, x) / 6.2832 * 6 + r * 0.5 + 9.15) % 1; return r <= 0.82 + 0.25 * t * t; }, // 회오리: 여섯 톱니
    erupt: (x, y) => { const a = Math.abs(x); if (y > 0.86 || a > 0.9 || (y > 0.62 && a > 0.9 - (y - 0.62) * 0.7)) return false; return y >= -1.12 + a * 1.18 || y > -0.06; }, // 솟음: 아래는 평평하고 위가 뾰족하다
    wall: (x, y) => { const a = Math.abs(x); if (a > 0.95 || y > 0.8) return false; return y >= (a < 0.2 || a > 0.56 ? -0.84 : -0.46); }, // 벽: 네모나고 위에 총안이 둘 파였다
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
    wall: ['#.#.#.#', '#######', '###.###', '#######', '#.###.#', '#######'],
  };
  const DIGIT = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'] };
  /* 손으로 찍은 그림. 글자마다 색이 다르다 (HUD.INK 참고) */
  const ART = {
    ground: ['....www......', '..wwwwwww....', '.wwwwwwwww...', '..b..b..b....', '..b..b..b....', '........sss..', '.......sSsss.', '.......sSsss.', '..kk...sSsss.', '.kkkk..sssss.', 'kkkkkkkkkkkkk'],
    blink: ['..............', 'd...m....w....', 'dd..mm...ww...', '.dd..mm...ww..', '..dd..mm...ww.', '...dd..mm...ww', '..dd..mm...ww.', '.dd..mm...ww..', 'dd..mm...ww...', 'd...m....w....', '..............'],
    rain: ['...wwww......', '..wwwwwwww...', '.wwwwwwwwwww.', 'wwwwwwwwwwwww', '.wwwwwwwwwww.', '.............', '..b...b...b..', '..b...b...b..', '.....b...b...', '.b...b...b...', '.b...........'],
    stone: ['...sss...', '..sssss..', '..sSsss..', '..sSsss..', '..sssss..', '...sss...', '..sSsss..', '..sSsss..', '..sssss..', '.kksssskk', 'kkkkkkkkk'],
    bolt: ['.......yy', '......yy.', '.....yy..', '....yyyyy', '.......y.', '......y..', '.....y...', '....y....', '...yw....', '..y......', '.y.......'],
    thunder: ['..wwwwwww..', '.wwwwwwwww.', 'wwwwwwwwwww', '.wwwwwwwww.', '....yyy....', '...yyy.....', '..yyyyyy...', '....yyy....', '...yy......', '..yy.......', '..y........'],
    push: ['.....www.....', '....w...w....', '........w....', 'wwwwwwww..ww.', '.........w..w', '............w', 'wwwwwwwwwwww.', '.............', '..wwwwwww....', '.........w...', '.......ww....'],
    step: ['......g....', '......gg...', '......ggg..', 'gggggggggg.', 'ggggggggggg', 'gggggggggg.', '......ggg..', '......gg...', '......g....'],
    jump: ['.....w.....', '....www....', '...wwwww...', '..wwwwwww..', '.wwwwwwwww.', '....www....', '....www....', '....www....', '...........', '..mm...mm..', '.dd.....dd.'],
    eye: ['.....wwwwwww.....', '...ww.......ww...', '.ww....mmm....ww.', 'w.....mdddm.....w', 'w.....mdwdm.....w', '.ww....mmm....ww.', '...ww.......ww...', '.....wwwwwww.....'],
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
  /* 알돌이 고른 B안: 1080×2139 화면(CSS로 411×815)에 그린 시안의 단추 중심과 지름(px)을 그대로 적었다. 엄지가 닿는 오른쪽 아래 모서리에서 잰다.
     마법 칸은 1 불, 2 물, 3 바람, 4 바위로 시작한다. 번개 둘과 지형 셋이 펼쳐지는 자리는 시안에 없어 그 틈에 맞췄다 (까닭은 docs/BLINK_HUD.md) */
  type Spot = [number, number, number];
  const MOCK = { w: 1080, h: 2139, dpr: 2.625 }, SPOT: { slots: Spot[]; blink: Spot; jump: Spot; land: Spot; bolt: Spot; thunder: Spot; port: Spot[]; wide: Spot[] } = {
    slots: [[622, 2020, 150], [658, 1850, 150], [950, 1672, 150], [776, 1718, 150], [628, 1610, 130]], blink: [958, 2006, 166], jump: [803, 1955, 128], land: [515, 1752, 122], bolt: [908, 1838, 132], thunder: [788, 1544, 126],
    port: [[515, 1496, 122], [383, 1575, 122], [262, 1670, 122]], wide: [[437, 1887, 122], [418, 2039, 122], [277, 1966, 122]], // 펼친 비, 돌기둥, 떠밀기. 세로는 조이스틱 위로, 가로는 조이스틱과 사이가 넓은 왼쪽 아래로
  };
  // size: 단추를 키우는 만큼(1이 기본), seats: 설정에서 옮긴 만큼 [오른쪽, 아래]. 오른손 배치로 적혀 있고, 왼손잡이면 함께 뒤집힌다
  type Seat = [number, number];
  function layout(w: number, h: number, safe?: { t?: number; r?: number; b?: number; l?: number }, o?: { left?: boolean; size?: number; seats?: Record<string, Seat>; raw?: boolean }): Layout {
    const S = { t: 0, r: 0, b: 0, l: 0, ...(safe || {}) }, left = !!(o && o.left), wide = w > h, tiny = w <= 339 || h <= 340, sl = left ? S.r : S.l, sr = left ? S.l : S.r;
    const lift = wide ? 12 : tiny ? 0 : h < 760 ? 14 : 20, moved = o && o.seats && Object.keys(o.seats).length ? o.seats : null, short = MOCK.w / MOCK.dpr;
    // 시안의 폭에 견준 비율. 작은 화면은 0.9까지만 줄이고(단추 44px), 키울 때는 조이스틱과 윗줄과 조준점에 닿지 않을 만큼만
    const k = Math.max(0.9, Math.min(Math.max(0.9, Math.min(1.08, Math.min(w, h) / short)) * (o && o.size || 1), wide ? Math.min((h - S.b - S.t - 64) / 251, (w / 2 - sr - 44) / 239) : Math.min((w - sl - sr - 114) / 203, (w - sl - sr - 8) / 335, (h - S.b - S.t - 250) / 251)));
    const sag = tiny && !wide ? Math.min(8, S.b * 0.3) : 0, slip = tiny && wide ? Math.min(10, sr * 0.4) : 0; // 아주 작은 화면에서는 시안의 바깥 여백(아래 19, 옆 15px)을 안전영역과 겹쳐 써서 조준점을 비운다
    const disc = ([x, y, d]: Spot): Disc => ({ x: Math.round(w - sr + slip - (MOCK.w - x) / MOCK.dpr * k), y: Math.round(h - S.b + sag - (MOCK.h - y) / MOCK.dpr * k), d: Math.max(SIZE.least, Math.round(d / MOCK.dpr * k)) });
    const L = { w, h, left, wide, tiny, blink: disc(SPOT.blink), jump: disc(SPOT.jump), slots: SPOT.slots.map(disc), land: disc(SPOT.land), wild: [...(wide ? SPOT.wide : SPOT.port), SPOT.bolt, SPOT.thunder].map(disc) } as Layout; // wild: 비, 돌기둥, 떠밀기(지형 묶음을 펼쳤을 때만 보인다), 번개 화살, 낙뢰
    const edge = (d: Disc) => d.x - d.d / 2, still = () => [L.blink, L.jump, L.land, ...L.slots, L.wild[3], L.wild[4]], want = tiny ? 96 : wide ? 108 : 120, room = (wide ? edge(L.wild[2]) : edge(L.slots[0])) - 10 - sl, m = Math.max(4, Math.min(14, room - 96)); let arcLeft = Math.min(...still().map(edge)), arcTop = Math.min(...still().map(d => d.y - d.d / 2)), joy = Math.max(96, Math.min(want, room - m));
    const stick = () => ({ x: sl + m + joy / 2, y: h - S.b - (wide ? tiny ? S.b ? 4 : 10 : 16 : Math.max(2, lift + 8 - sag)) - joy / 2, d: joy }); L.joy = stick(); while (joy > 96 && [L.land, ...L.wild.slice(0, 3)].some(d => Math.hypot(d.x - L.joy.x, d.y - L.joy.y) < (d.d + joy) / 2 + 8)) { joy = Math.max(96, joy - 2); L.joy = stick(); } // 지형 묶음을 펼쳐도 조이스틱을 덮지 않는다
    if (moved) { for (const [id, d] of [['blink', L.blink], ['jump', L.jump], ['joy', L.joy], ...[...L.slots, L.land, ...L.wild].map(q => ['slots', q])] as [string, Disc][]) if (moved[id]) { d.x += moved[id][0]; d.y += moved[id][1]; } arcLeft = Math.min(...still().map(edge)); arcTop = Math.min(...still().map(d => d.y - d.d / 2)); }
    /* 윗줄: 한 줄 44px. 왼쪽 위 그 아래가 미니맵 자리다 (minimap-view.ts) */
    const top = S.t + 8, H = SIZE.row, menu = { x: w - S.r - 8 - H, y: top, w: H, h: H }, tight = !wide || w < 640, goods = { w: tight ? 76 : 172, h: H, y: top } as Box; goods.x = menu.x - 6 - goods.w; const stat = { x: S.l + 8, y: top, w: wide ? Math.min(210, w * 0.28 | 0) : w <= 339 ? 112 : w <= 375 ? 126 : 146, h: H };
    const gapL = stat.x + stat.w + 6, gapR = goods.x - 6, nameW = Math.min(wide ? 132 : 116, gapR - gapL); L.top = { stat, goods, menu, tight, name: { x: gapR - nameW, y: top, w: nameW, h: H } };
    const map = wide && !tiny ? 104 : 88, under = top + H + 8; L.map = { x: S.l + 8, y: under, w: map, h: map };
    /* 엄지가 닿은 곳이 조이스틱의 가운데가 되는 자리 */
    const zoneTop = Math.round(Math.max(wide ? under + map + 8 : h * 0.6, h * 0.5));
    L.zone = { x: 0, y: zoneTop, w: Math.round(Math.min(arcLeft - 8, wide ? w * 0.42 : w)), h: h - zoneTop };
    // 폭이 좁으면 지형 묶음의 아래쪽만 쓴다.
    if (!wide && L.zone.w < L.joy.x + joy / 2 + 6) {
      const low = Math.round(L.land.y + L.land.d / 2 + 5);
      L.zone.w = Math.round(Math.min(edge(L.slots[0]), edge(L.slots[1])) - 8);
      if (low > zoneTop) { L.zone.y = low; L.zone.h = h - low; }
    }
    // 조이스틱을 옮겼거나 다른 단추를 옮겨 자리가 좁아졌으면 터치 영역도 조이스틱을 따라간다.
    if (moved && (moved.joy || L.zone.w < L.joy.x + joy / 2)) {
      L.zone = { x: L.joy.x - joy / 2 - 8, y: L.joy.y - joy / 2 - 8, w: joy + 16, h: joy + 16 };
    }
    /* 공방 열기와 마법 이름 */
    const over = Math.min(...[L.land, L.slots[4]].map(d => d.y - d.d / 2)), mid = Math.round((L.joy.x + joy / 2 + arcLeft) / 2);
    L.act = wide && tiny ? { x: sl + 8, y: under + map + 4, at: 'start' } : wide ? { x: mid, y: h - S.b - 12 - 44, at: 'mid' } : over < h / 2 + 98 ? { x: sl + 8, y: Math.max(Math.round(h / 2 - 76), under + 100), at: 'start' } : { x: sl + 14, y: Math.round(h / 2 + 50), at: 'start' };
    L.tag = wide && tiny ? { x: mid, y: h - S.b - 44, up: 0, at: 'mid' } : wide ? { x: mid, y: h - S.b - 14 - 34, up: 52, at: 'mid' } : { x: w - sr - 12, y: arcTop - 44 >= h / 2 + 32 ? arcTop - 44 : Math.round(h / 2 - 78), up: 0, at: 'end' };
    /* 왼손잡이: 손으로 누르는 것과 그 옆의 것만 뒤집는다. 읽는 윗줄은 그대로 둔다. 미니맵 자리는 단추의 반대쪽으로 간다 */
    if (left) {
      for (const d of [L.blink, L.jump, L.joy, L.land, ...L.slots, ...L.wild]) d.x = w - d.x; L.zone.x = w - L.zone.w - L.zone.x; L.act.x = w - L.act.x; L.tag.x = w - L.tag.x; if (L.act.at === 'start') L.act.at = 'end'; if (L.tag.at === 'end') L.tag.at = 'start'; if (wide) L.map.x = w - S.r - 8 - map;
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
    const all: [string, Disc][] = [['blink', L.blink], ['jump', L.jump], ['joy', L.joy], ...[...L.slots, L.land, ...L.wild].map(d => ['slots', d] as [string, Disc])], bad = new Set<string>(), T = L.top, rects = [T.stat, T.goods, T.menu, T.name, L.map, { ...L.boss, h: L.wide ? L.boss.h : 96 }];
    all.forEach(([id, d], i) => { const r = d.d / 2; if (d.x - r < S.l + 2 || d.x + r > L.w - S.r - 2 || d.y + r > L.h - S.b - 2 || d.y - r < S.t + 2) bad.add(id); for (const b of rects) { const x = Math.max(b.x, Math.min(b.x + b.w, d.x)), y = Math.max(b.y, Math.min(b.y + b.h, d.y)); if (Math.hypot(x - d.x, y - d.y) < r + 2) bad.add(id); } for (const [name, q] of all.slice(i + 1)) if (name !== id && Math.hypot(q.x - d.x, q.y - d.y) < r + q.d / 2 + 3) { bad.add(id); bad.add(name); } });
    return [...bad];
  }
  /** 묶음 단추가 따라 그릴 마법 하나: 지금 쓸 수 있는 것, 없으면 마력이 되는 것 가운데 가장 덜 쉬는 것, 그것도 없으면 마력이 가장 가까운 것.
      마력(need)과 쉬는 시간(rest)을 서로 다른 마법에서 따오면 셋을 다 못 쓰는데도 쓸 수 있게 보인다 */
  function soonest<T extends { need: number; rest: number }>(g: T[]): T {
    const rich = g.filter(w => w.need >= 1); if (rich.length) return rich.reduce((a, b) => b.rest < a.rest ? b : a);
    return g.reduce((a, b) => b.need > a.need ? b : a);
  }
  return { clash, DOT, PAD, SIZE, SHAPE, GLYPH, DIGIT, ART, MOCK, SPOT, dots, plate, turn, layout, soonest };
})();
export default HudRules;
