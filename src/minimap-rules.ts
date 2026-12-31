/* 미니맵과 구역 지도의 규칙. 화면을 쓰지 않는다: 자리와 방향, 땅의 색, 지도의 배치를 셈한다.
   그리는 것은 minimap-view.ts, 무엇이 보이는지는 enemy-sense.ts의 marks와 threats가 정한다.
   방향은 enemy-sense와 같다: face는 보는 쪽이고 (sin face, cos face)가 앞이다 */
export type Line = readonly (readonly number[])[];
export type Land = {
  routeState?(): { terrain: string; obstacles: string } | undefined;
  BOUNDS: { x0: number; z0: number; x1: number; z1: number }; STREAM: Line; STREAM_HALF: number; RIVER: Line; RIVER_HALF: number; ZONES: readonly Zone[]; zoneOf(z: number): Zone; regionAt?(x:number,z:number): Zone; forestEnabled?: boolean; world: { open: boolean; forestOpen?: boolean }; PASS: { x: number; z: number }; PATHS: readonly Line[]; GRASS: Line; VILLAGE: { r: number };
  FOREST_BOSS?: { x:number; z:number; challenge:number };
  FOREST_PACKS?: readonly { id:string; x:number; z:number; kinds: readonly string[] }[];
  TRADERS: readonly { id: 'merchant' | 'smith'; x: number; z: number; name: string; title: string; r: number }[];
  MARKS: Record<string, { name: string; x: number; z: number }>; STALL: { x: number; z: number };
  edge(x: number, z: number): number; lakeAt(x: number, z: number): number; scenery(): { rocks: readonly { x: number; z: number; s: number }[]; trees: readonly { x: number; z: number; s: number }[] };
  GATE: { x: number; z: number; half: number }; solids(): { near(x: number, z: number): readonly (readonly number[])[] };
};
export type Box = { x: number; y: number; w: number; h: number };
export type Place = { right: number; up: number; out: boolean };
export type Zone = { id: string; small: string; name: string; from: number };
export type Area = { x0: number; x1: number; z0: number; z1: number };
export type Sheet = { map: Box; face: number; scale: number; title: Box; legend: Box; column: boolean; close: Box; world: Box; area: Area };

const RADIUS = 40;                                            // 미니맵에 보이는 반지름(m). PLAN_ACTION 미니맵
const forestMode = typeof document !== "undefined" && !!document.querySelector('meta[name="surima-region"][content="forest-f06"]');
const AREA = { x0: forestMode ? -120 : -92, x1: 92, z0: -58, z1: 312 };           // 첫 구역의 지도에 담는 땅. 갈 수 있는 곳에 가장자리를 조금 더한 것
const WORLD = { x0: forestMode ? -120 : -92, x1: 92, z0: -58, z1: 632 };          // 월드맵과 미니맵, 길찾기가 담는 땅: 두 구역 모두
const AREAS: Record<string, Area> = { meadow: AREA, valley: { x0: -92, x1: 92, z0: 286, z1: 632 }, forest: { x0: -120, x1: -50, z0: 208, z1: 300 }, world: WORLD };
const STEP = 1;                                               // 땅의 색은 1 m마다 셈한다. 길과 개울은 선으로 긋는다
const TONE = {                                                // 88px에서도 갈라져 보이게 밝기를 벌려 둔다: 숲 < 물 < 풀밭 < 풀숲 < 길
  wood: [35, 41, 31], rim: [22, 26, 21], meadow: [106, 116, 62], water: [58, 118, 156], town: [150, 132, 92],
  path: '#e3c78f', pathRim: '#6d5a36', stream: '#4d93bd', streamRim: '#274b5f', grass: '#4f8f45', grassRim: '#1f3d1d', grassEar: '#efe6d2', rock: '#d6cdbd', rockRim: '#37332d',
} as const;
// 양피지에 그린 큰 지도의 색. 숲은 비워 두어 종이가 비친다
const PAPER = {
  wood: null, rim: [84, 52, 26], meadow: [206, 190, 122], water: [104, 142, 152], town: [232, 200, 138],
  path: '#8a5a2c', stream: '#6c96a2', streamRim: '#3f5f68', grass: '#8c9c4e', grassEar: '#5c6a2c', rock: '#8d7a62', tree: '#6f7a3c', trunk: '#5a3b1f',
} as const;

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// 땅의 색 두 장: 숲과 풀밭(px), 그 위에 얹는 호수(lake). 길과 개울은 그 사이에 선으로 긋는다. 한 번만 만들어 두고 돌려서 쓴다
type Tone = { wood: readonly number[] | null; rim: readonly number[]; meadow: readonly number[]; water: readonly number[]; town: readonly number[] };
function ground(F: Pick<Land, 'edge' | 'lakeAt' | 'regionAt'>, T: Tone = TONE, AREA: Area = WORLD): { w: number; h: number; px: Uint8ClampedArray; lake: Uint8ClampedArray } {
  const w = (AREA.x1 - AREA.x0) / STEP, h = (AREA.z1 - AREA.z0) / STEP, px = new Uint8ClampedArray(w * h * 4), wet = new Uint8ClampedArray(w * h * 4);
  const gold = T.wood ? [159, 100, 37] : [246, 185, 76];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = AREA.x0 + (i + 0.5) * STEP, z = AREA.z0 + (j + 0.5) * STEP, d = F.edge(x, z), far = smooth(3, 18, d); // 걸어갈 수 없는 먼 물가는 네모반듯하므로 구불구불하게 그린다. 가까운 물가는 그대로다
    const lake = d > -2 ? smooth(0.25, 0.5, F.lakeAt(x + far * 5 * Math.sin(z * 0.11), z + (z > 400 ? 1 : Math.sign(z - 155)) * far * (6 + 0.55 * d + 5 * Math.sin(x * 0.14 + 1))) - smooth(20, 40, d + 6 * Math.sin(z * 0.09 + 2) + 3 * Math.sin(z * 0.23)) * 0.6) * smooth(-0.5, 1.2, d) : 0;
    const inside = 1 - smooth(-0.8, 0.8, d), rim = 1 - smooth(1.5, 4.5, Math.abs(d)), town = 1 - smooth(22, 30, Math.hypot(x, z)), k = (j * w + i) * 4;
    const meadow = x < -70 && F.regionAt?.(x,z).id === 'forest' ? gold : T.meadow;
    for (let c = 0; c < 3; c++) {
      const out = T.wood ? T.wood[c] + (T.rim[c] - T.wood[c]) * rim : T.rim[c], land = meadow[c] + (T.town[c] - meadow[c]) * town; px[k + c] = out + (land - out) * inside; wet[k + c] = T.water[c];
    }
    px[k + 3] = T.wood ? 255 : 255 * Math.max(inside, rim); wet[k + 3] = 255 * lake;
  }
  return { w, h, px, lake: wet };
}

// 보는 쪽을 위로 돌린 자리. right·up은 radius를 1로 본 값이고, out이면 그 밖이다
function place(me: { x: number; z: number }, face: number, x: number, z: number, radius: number): Place {
  const fx = Math.sin(face), fz = Math.cos(face), dx = x - me.x, dz = z - me.z, right = (dz * fx - dx * fz) / radius, up = (dx * fx + dz * fz) / radius;
  return { right, up, out: Math.max(Math.abs(right), Math.abs(up)) > 1 };
}
// 네모난 미니맵 밖의 것을 테두리로 당긴다. 방향은 그대로다
function pull(p: Place, most: number): Place { const m = Math.max(Math.abs(p.right), Math.abs(p.up)); return m <= most ? p : { right: p.right / m * most, up: p.up / m * most, out: p.out }; }

// 화면 밖 공격의 화살표가 놓일 자리. turn: 보는 쪽에서 오른쪽이 +. 조준점 둘레의 타원 위이고, 아래쪽 단추에 닿지 않는다
function arrow(turn: number, w: number, h: number): { x: number; y: number; turn: number } {
  const t = wrap(turn), rx = w > h ? Math.min(w * 0.19, 190) : Math.min(w / 2 - 34, 170), ry = w > h ? Math.min(h * 0.31, 220) : Math.min(h * 0.2, 170);
  return { x: w / 2 + Math.sin(t) * rx, y: h / 2 - Math.cos(t) * ry, turn: t };
}

/* 구역 지도 한 장의 배치. 구역은 세로로 길다: 세로 화면에서는 마을이 아래, 가로 화면에서는 마을이 왼쪽이다 */
function sheet(w: number, h: number, safe?: { t?: number; r?: number; b?: number; l?: number }, area: Area = AREA): Sheet {
  const S = { t: 0, r: 0, b: 0, l: 0, ...(safe || {}) }, wide = w > h, L = (area.z1 - area.z0), W = (area.x1 - area.x0), pad = 12;
  const close = { x: w - S.r - 8 - 48, y: S.t + 8, w: 48, h: 46 }, x0 = S.l + pad, y0 = S.t + pad, knob = (x: number, y: number): Box => ({ x: x + 6, y: y + 6, w: 92, h: 44 }); // knob: 월드맵과 구역 지도를 오가는 단추. 지도 자리의 왼쪽 위 구석에 둔다: 구역 지도에서는 숲 위이고, 좁고 긴 월드맵에서는 빈 곳이다
  if (wide) {
    const col = w < 700 ? 190 : w < 1000 ? 224 : 270, legend = { x: w - S.r - pad - col, y: close.y + close.h + 10, w: col, h: h - S.b - pad - (close.y + close.h + 10) }, title = { x: legend.x, y: close.y, w: close.x - 8 - legend.x, h: 48 };
    const bw = legend.x - 16 - x0, bh = h - S.b - pad - y0, scale = Math.min(bw / L, bh / W), mw = L * scale, mh = W * scale;
    const map = { x: x0 + (bw - mw) / 2, y: y0 + (bh - mh) / 2, w: mw, h: mh }; return { map, face: Math.PI / 2, scale, title, legend, column: true, close, world: knob(x0, y0), area };
  }
  const title = { x: x0, y: close.y, w: close.x - 8 - x0, h: 48 }, lh = 150, legend = { x: x0, y: h - S.b - pad - lh, w: w - S.l - S.r - pad * 2, h: lh }, top = close.y + close.h + 10, bw = w - S.l - S.r - pad * 2, bh = legend.y - 12 - top, scale = Math.min(bw / W, bh / L), mw = W * scale, mh = L * scale;
  const map = { x: x0 + (bw - mw) / 2, y: top + (bh - mh) / 2, w: mw, h: mh }; return { map, face: 0, scale, title, legend, column: false, close, world: knob(x0, top), area };
}

// 도트 그림. 점 하나가 한 칸이고, 글자는 INK의 색이다
const INK: Record<string, string> = { k: '#160c07', w: '#fff3da', g: '#ffd15c', o: '#d98a2b', s: '#cfc6b6', d: '#8d8577', b: '#7fd4ff', r: '#d4553a', n: '#7c5230' };
const GLYPH: Record<string, readonly string[]> = {
  merchant: ['..kkkkk..', '..kgogk..', '..kknkk..', '.kgggggk.', 'kgogwgogk', 'kggwwwggk', 'kgogwgook', '.koooook.', '..kkkkk..'],
  smith: ['.kkk.....', 'kwwsk....', 'ksssdk...', '.ksdknk..', '..kkknnk.', '....kgnnk', '.....kgok', '......kk.', '.........'],
  ancient: ['k..kkk..k', 'nkkgogkkn', 'knngggnnk', '.knnnnnk.', '..kwkwk..', '..knonk..', '.knnnnnk.', 'knkk.kkok', 'kk..k..kk'],
  pollen: ['.kk...kk.', 'kbwk.kwbk', 'kbkkkkkbk', '.kgkgkgk.', 'kggkgkggk', 'kggkgkggk', '.kkkkkkk.', '...kkk...', '....k....'],
  paw: ['..kk.kk..', '..kw.wk..', 'k.kk.kk.k', 'kwk...kwk', '.k.kkk.k.', '..krrrk..', '.krrrrrk.', '.krkkkrk.', '..k...k..'],
  tree: ['..kkkkk..', '.kggggok.', 'kggwggook', 'kggggoook', 'kgggooook', '.kkoookk.', '...knk...', '..kknkk..', '..knnnk..'],
  ruin: ['.kk.kkk..', '.ksksdk..', '.kssddk..', '..ksdk...', '..kbdk...', '..ksdk...', '..ksdk...', '.kssddk..', '.kkkkkk..'],
  ring: ['....kkk..', 'kkk.ksk..', 'ksk.ksdkk', 'ksk.ksdsk', 'kskkkkksk', 'ksk.ksksk', 'kkk.kskkk', '....ksk..', '....kkk..'],
  flag: ['.k.......', '.knkkkk..', '.knrrrrk.', '.knrrrrrk', '.knrrrrk.', '.knkkkk..', '.kn......', '.kn......', '.kk......'],
  tower: ['....b....', '...kbk...', '..kkkkk..', '...ksk...', '.kkkkkkk.', '..kssdk..', 'kkkkkkkkk', '.kssssdk.', '.kkkkkkk.'], // 마탑이 선 뒤의 마을 표시
  stall: ['.kkkkkkk.', 'krwrwrwrk', 'krwrwrwrk', '.kkkkkkk.', '.kn...nk.', '.kn.b.nk.', '.knbbbnk.', '.knkkknk.', '.kk...kk.'],
};

// 지도에서 누른 자리(px)가 세계의 어디인가. place의 반대다
function unplace(S: Sheet, px: number, py: number): { x: number; z: number } {
  const right = (px - S.map.x - S.map.w / 2) / S.scale, up = (S.map.y + S.map.h / 2 - py) / S.scale, fx = Math.sin(S.face), fz = Math.cos(S.face), X = (S.area.x0 + S.area.x1) / 2, Z = (S.area.z0 + S.area.z1) / 2;
  return { x: X + up * fx - right * fz, z: Z + up * fz + right * fx };
}

const MinimapRules = { RADIUS, AREA, WORLD, AREAS, STEP, TONE, PAPER, INK, GLYPH, ground, place, pull, arrow, sheet, unplace };
export default MinimapRules;
