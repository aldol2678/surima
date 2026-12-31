/* 벽돌에 박아 넣는 금 무늬. 모두 네모 칸으로 그린 작은 그림이라 받을 파일이 없다: 여기 적힌 글자판을 그대로 텍스처로 굽는다.
   한 칸은 11×11: 테두리 하나, 빈 줄 하나, 가운데 7×7 글자. 글자 스물두 자는 수리마 룬(src/rune-rules.js)의 이동 여덟, 발동 여덟, 형태 여섯을 옮긴 것이다.
   화소의 뜻: R 금이 박힌 자리, G 켜지는 차례(0→1), B 가는 줄(1)과 굵은 줄(0) */
const RUNES: Record<string, string> = {
  직진: '...#... ..###.. .##.##. #..#..# ...#... ...#... ...#...', 추적: '.#####. #.....# #.#.#.# #.....# .##.##. ...#... ..#....', 왕복: '.#..... ###.... .#...#. .#...#. .#...#. ....### .....#.', 공전: '.###..# #...#.. #.#.#.. #...#.. .###... ......# #...###',
  분열: '#.....# ##...## .##.##. ..###.. ...#... ...#... ...#...', 부착: '####... #...#.. #...#.. ####... #.#.... #..#... #...###', 파동: '.###... #...#.. ....#.. ...#... ..#.... ..#...# ...###.', 순간이동: '##..... .#..#.. .#.###. ..#.#.. .###.#. ..#..#. .....##',
  도착: '...#... ...#... #..#..# .##.##. ..###.. ....... #######', 접촉: '#.....# .#...#. ..#.#.. ...#... ..#.#.. .#...#. #.....#', 시간차: '####### .#...#. ..###.. ...#... ..#.#.. .#.#.#. #######', 접근: '.#####. #.....# ..###.. .#...#. ...#... ..###.. ...#...',
  젖음: '...#... ..#.#.. ..#.#.. .#...#. #..#..# #.##..# .#####.', 연소: '...#... ..##... ..#.#.. .#..##. #..#..# #.##..# .#####.', 완충: '####### #.....# #.###.# #.....# #.###.# .#...#. ..###..', 잔흔: '..###.. .##..#. ##..... ##..... .##..#. ..###.. .......',
  광선: '#..#..# #..#..# #..#..# ...#... .#.#.#. .#.#.#. ...#...', 부채: '#..#..# #..#..# .#.#.#. .#.#.#. ..###.. ...#... ...#...', 별비: '#...#.. .#...#. ....... ..#...# ...#... ....... #...#..', 지뢰: '...#... ..#.#.. .#...#. #..#..# .#...#. ..#.#.. ...#...',
  마법진: '..###.. .#.#.#. #..#..# ####### #..#..# .#.#.#. ..###..', 사슬: '.###... #...#.. #.###.. .##.##. ..###.# ..#...# ...###.',
};
export const NAMES = Object.keys(RUNES);
const N = 11, COLS = 8, W = 128, H = 128;
/* 무늬의 번호. 0은 민무늬. sod(풀이 붙은 흙)는 도구 상자가 NIGHT 갈래로 만들어졌을 때만 그려진다 */
export const TILE = { plain: 0, rune: 1, phase: 23, key: 31, nest: 32, rock: 33, wall: 34, light: 35, turf: 36, ember: 37, sod: 38 } as const;
/* 달의 모습: 네모 칸으로 그린 지름 d의 달. turn은 0 그믐, 0.5 보름, 1 다시 그믐. 빛나는 칸이면 1, 어두운 칸이면 0, 밖이면 -1 */
export function phase(d: number, turn: number, x: number, y: number): number {
  const c = (d - 1) / 2, u = x - c, v = y - c, r = d / 2 - 0.08; if (Math.hypot(u, v) > r) return -1; const half = Math.sqrt(Math.max(0, r * r - v * v)), edge = Math.cos(turn * Math.PI * 2) * half; return (turn <= 0.5 ? u >= edge - 0.01 : u <= -edge + 0.01) ? 1 : 0;
}
/* 땅의 표식: 네모 칸 49×49. 성벽처럼 이가 난 테두리, 마주 겹친 두 네모, 여덟 달, 가운데 초승달 */
export const MARK = 49;
/* 표식이 놓인 자리(화소). 셰이더의 uMarkAt */
export const MARKS = { moon: [0, 64], star: [49, 64] } as const;
function mark(set: (x: number, y: number, order: number, thin: number) => void): void {
  const c = (MARK - 1) / 2, ring = (r: number, thin: number, gap?: (a: number) => boolean): void => { for (let y = 0; y < MARK; y++) for (let x = 0; x < MARK; x++) { const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c); if (Math.abs(d - r) < 0.52 && !(gap && gap(a))) set(x, y, r / 25, thin); } };
  ring(23.4, 0); ring(21.6, 0, a => (((a / Math.PI * 24) % 1 + 1) % 1) > 0.5); ring(11.4, 1); ring(9.6, 0);
  for (let i = -15; i <= 15; i++) { for (const [x, y] of [[i, -15], [i, 15], [-15, i], [15, i]] as const) if (Math.hypot(x, y) > 11.8) set(c + x, c + y, 0.62, 1); if (Math.abs(i) <= 10.5 * 2) { const q = 21 - Math.abs(i); for (const s of [-1, 1]) if (Math.hypot(i, q) > 11.8 && q > 0) set(c + i, c + s * q, 0.7, 1); } }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 - Math.PI / 2, px = Math.round(c + Math.cos(a) * 17), py = Math.round(c + Math.sin(a) * 17); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const p = phase(5, (i + 0.5) / 8, x + 2, y + 2); if (Math.abs(x) + Math.abs(y) < 5) set(px + x, py + y, -1, 0); if (p === 1 || (p === 0 && (Math.abs(x) === 2 || Math.abs(y) === 2))) set(px + x, py + y, 0.8 + i * 0.02, p === 1 ? 0 : 1); } }
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const u = x - 7, v = y - 7; if (Math.hypot(u, v) <= 7.1 && Math.hypot(u - 3.1, v + 1.2) > 5.7) set(c + u, c + v, 0.1 + 0.2 * (y / 15), 0); } // 망토에 있는 달
}
/* 별의 표식: 이가 난 테두리와 톱니 고리, 여덟 갈래로 뻗은 별, 그 사이의 마름모, 가운데 네모별. 달의 표식과 겹치는 모양이 없다 */
function star(set: (x: number, y: number, order: number, thin: number) => void): void {
  const c = (MARK - 1) / 2; for (let y = 0; y < MARK; y++) for (let x = 0; x < MARK; x++) {
    const u = x - c, v = y - c, d = Math.hypot(u, v), a = Math.atan2(v, u), part = ((a / Math.PI * 4) % 1 + 1) % 1, near = Math.min(part, 1 - part), ray = near * Math.PI / 4 * d; // ray: 여덟 갈래에서 벗어난 거리(칸)
    if (Math.abs(d - 23.4) < 0.55) set(x, y, 0.95, 0); else if (Math.abs(d - 21.7) < 0.52 && (((a / Math.PI * 20) % 1 + 1) % 1) > 0.5) set(x, y, 0.88, 0);
    else if (d < 20.6 && d > 7.4 && Math.abs(ray - (20.6 - d) * 0.26) < 0.5) set(x, y, d / 26, 0); else if (Math.abs(d - 7) < 0.5) set(x, y, 0.28, 1);
    else if (d < 6 && Math.min(Math.abs(u), Math.abs(v)) < 1.4 - 0.2 * d) set(x, y, 0.05 + 0.03 * d, 0);
    const e = (Math.floor(a / Math.PI * 4) + 0.5) * Math.PI / 4, m = Math.abs(u - Math.cos(e) * 16.6) + Math.abs(v - Math.sin(e) * 16.6); if (m < 2.6 && m > 1.2) set(x, y, 0.72, 1);
  }
}
export interface Sheet { w: number; h: number; px: Uint8Array }
export function bake(): Sheet {
  const px = new Uint8Array(W * H * 4), dot = (x: number, y: number, order: number, thin: number): void => { const i = (y * W + x) * 4; if (order < 0) { px[i] = 0; return; } px[i] = 255; px[i + 1] = Math.round(Math.min(1, order) * 255); px[i + 2] = thin * 255; }, tile = (n: number, f: (x: number, y: number) => [number, number] | null): void => { const X = n % COLS * N, Y = Math.floor(n / COLS) * N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = f(x, y); if (q) dot(X + x, Y + y, q[0], q[1]); } };
  const frame = (x: number, y: number): boolean => { const a = Math.min(x, N - 1 - x), b = Math.min(y, N - 1 - y); return Math.min(a, b) === 0 && Math.max(a, b) > 0; }; // 모서리가 빠진 테두리
  NAMES.forEach((k, i) => { const g = RUNES[k]!.trim().split(' ').map(s => s.slice(0, 7)); tile(TILE.rune + i, (x, y) => frame(x, y) ? [0.1, 1] : g[y - 2]?.[x - 2] === '#' ? [0.3 + 0.7 * (y - 2) / 7, 0] : null); });
  for (let i = 0; i < 8; i++) tile(TILE.phase + i, (x, y) => { const p = phase(9, (i + 0.5) / 8, x - 1, y - 1); return p === 1 ? [0.5, 0] : p === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => phase(9, 0, x - 1 + a!, y - 1 + b!) < 0) ? [0.2, 1] : null; });
  tile(TILE.key, (x, y) => '########### #.........# #.#######.# #.#.....#.# #.#.###.#.# #.#.#.#.#.# #.#.#...#.# #.#.#####.# #.#.......# #.######### #..........'.split(' ')[y]![x] === '#' ? [x / N, 0] : null); // 되돌아드는 무늬
  tile(TILE.nest, (x, y) => { const r = Math.max(Math.abs(x - 5), Math.abs(y - 5)); return r === 5 ? [0.1, 1] : r === 3 || r === 0 || (r === 1) ? [0.4, 0] : null; });
  mark((x, y, o, t) => { if (x >= 0 && y >= 0 && x < MARK && y < MARK) dot(Math.round(x), 64 + Math.round(y), o, t); }); star((x, y, o, t) => dot(MARKS.star[0] + x, MARKS.star[1] + y, o, t)); return { w: W, h: H, px };
}
const ArcInlay = { NAMES, TILE, MARK, MARKS, N, COLS, phase, bake };
export default ArcInlay;
