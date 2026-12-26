/* 전후 비교와 확인용 그림을 시험장에서 찍는다: node lab/spell-vfx/tools/film.mts [이름…]   → lab/spell-vfx/img/*.jpg
   같은 탄 하나를 옛 그림과 지금 그림이 함께 따라가므로 두 칸은 같은 순간이다. 먼저 tools/build.mts로 시험장을 만든다 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), LAB = path.join(import.meta.dirname, '..'), IMG = path.join(LAB, 'img'), only = process.argv.slice(2);
interface Cell { prop: string; form: string; c?: number; hold?: number; at?: number; sky?: number; gray?: boolean; name: string; sides?: ('before' | 'after')[] }
interface Sheet { cols: number; w: number; h: number; vp: [number, number]; play?: boolean; warn?: boolean; level?: number; crop?: [number, number, number, number]; cells: Cell[] }

const b = await chromium.launch(), open = async (vp: [number, number]) => { const p = await (await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1 })).newPage(); p.on('pageerror', (e: Error) => { console.error(e.stack); process.exitCode = 1; }); await p.goto('file://' + path.join(LAB, 'spell-vfx-lab.html') + '?film'); await p.waitForFunction(() => document.body.classList.contains('ready')); return p; };
const first = await open([300, 260]), [KEYS, NAMES]: [string[], string[]] = await first.evaluate(() => { const w = window as any; return [w.LAB.KEYS, w.LAB.KEYS.map((k: string) => w.WorkshopRules.PROPS[k].name)]; }); await first.context().close();
const every = (form: string, o: Partial<Cell>): Cell[] => KEYS.map((prop, i) => ({ prop, form, c: 1, name: NAMES[i]!, ...o })), of = (props: string[], form: string, o: Partial<Cell> = {}): Cell[] => props.map(prop => ({ prop, form, c: 1, name: NAMES[KEYS.indexOf(prop)]!, ...o }));
const both: ('before' | 'after')[] = ['before', 'after'], pair = { sides: both }, big = { cols: 5, w: 150, h: 130, vp: [300, 260] as [number, number] }, AT: Record<string, number> = { bolt: 5, blade: 9, whirl: 60, erupt: 10, wall: 40 }; // 착탄 뒤(탄, 솟음) 또는 놓은 뒤 몇 프레임째인가
const seven = ['fire', 'water', 'wind', 'earth', 'lightning', 'steam', 'ice'];
const SHEETS: Record<string, Sheet> = {
  ...Object.fromEntries(Object.keys(AT).map(f => ['compare-' + f, { ...big, cells: every(f, { ...pair, at: AT[f]! }) }])),
  gather: { ...big, cells: every('bolt', { ...pair, hold: 66 }) },
  /* 불에서 온 다섯의 모으기: 앞은 살짝, 뒤는 가득 */
  'gather-fire': { cols: 5, w: 220, h: 200, vp: [440, 400], cells: [24, 72].flatMap(hold => ['fire', 'dense-fire', 'storm', 'lava', 'steam'].map(p => ({ ...of([p], 'bolt', { hold, sides: ['after'] })[0]!, name: NAMES[KEYS.indexOf(p)] + (hold < 60 ? ' 살짝' : ' 가득') }))) },
  /* 색을 빼고 작은 폰 크기로: 윤곽만으로 갈리는가 */
  'gray-bolt': { cols: 10, w: 110, h: 100, vp: [220, 200], level: 1, cells: every('bolt', { at: 5, gray: true, sides: ['after'] }) }, 'gray-whirl': { cols: 10, w: 110, h: 100, vp: [220, 200], level: 1, cells: every('whirl', { at: 60, gray: true, sides: ['after'] }) },
  /* 살짝과 가득, 짙은 것과 겹친 것 */
  power: { cols: 8, w: 170, h: 150, vp: [340, 300], cells: ['fire', 'water', 'earth', 'lightning'].flatMap(p => [0.05, 1].map(c => of([p], 'bolt', { c, at: 5, name: NAMES[KEYS.indexOf(p)] + (c < 1 ? ' 살짝' : ' 가득'), sides: ['after'] })[0]!)).concat(['fire', 'dense-fire', 'storm', 'lava', 'ice', 'dense-ice', 'water-ice', 'wind-ice'].map(p => of([p], 'erupt', { at: 10, sides: ['after'] })[0]!)) },
  /* 낮과 밤, 날씨 */
  night: { cols: 7, w: 200, h: 180, vp: [400, 360], cells: [0, 5].flatMap(sky => of(seven, 'bolt', { at: 5, sky, name: undefined as any, sides: ['after'] })).concat([0, 5].flatMap(sky => of(seven, 'whirl', { at: 60, sky, sides: ['after'] }))).map((c, i) => ({ ...c, name: NAMES[KEYS.indexOf(c.prop)] + (c.sky ? ' 밤' : ' 낮') })) },
  sky: { cols: 5, w: 220, h: 200, vp: [440, 400], cells: ['fire', 'water', 'wind', 'ice'].flatMap(p => [0, 1, 2, 3, 4].map(sky => ({ ...of([p], 'erupt', { at: 12, sky, sides: ['after'] })[0]!, name: NAMES[KEYS.indexOf(p)] + ' · ' + ['맑음', '비', '가뭄', '강풍', '한파'][sky] }))) },
  /* 불, 번개와 헷갈리지 않는가 */
  storm: { cols: 5, w: 220, h: 200, vp: [440, 400], cells: ['bolt', 'blade', 'whirl', 'erupt', 'wall'].flatMap(f => ['fire', 'storm', 'lightning', 'steam', 'cloud'].map(p => of([p], f, { at: AT[f]!, sides: ['after'] })[0]!)) },
  /* 플레이 시점에서 적의 예고 (가운데를 잘라 크게) */
  warn: { cols: 2, w: 320, h: 260, vp: [780, 1092], play: true, warn: true, level: 1, crop: [0.3, 0.37, 0.45, 0.45 * 780 / 1092 * 260 / 320], cells: ['fire', 'steam', 'storm', 'earth', 'ice', 'cloud'].flatMap(p => of([p], 'erupt', { ...pair, at: 8 })) },
};
fs.mkdirSync(IMG, { recursive: true });
for (const [name, s] of Object.entries(SHEETS)) {
  if (only.length && !only.includes(name)) continue; const p = await open(s.vp), url: string = await p.evaluate((s: Sheet) => {
    const w = window as any, L = w.LAB, T = L.TARGET.dummy, g = (x: number, z: number): number => w.FieldRules.groundY(x, z), HOME = { x: -6, z: 200 }, dx = HOME.x - T.x, dz = HOME.z - T.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, n = s.cells.reduce((v, c) => v + (c.sides || ['after']).length, 0), cols = s.cols * (s.cells[0]!.sides || ['after']).length, out = document.createElement('canvas'), pen = out.getContext('2d')!, cap = 20; out.width = cols * s.w; out.height = Math.ceil(n / cols) * (s.h + cap); pen.fillStyle = '#17110e'; pen.fillRect(0, 0, out.width, out.height); pen.font = '700 13px "Noto Sans KR", "Noto Sans CJK KR", system-ui, sans-serif'; pen.textBaseline = 'middle';
    if (s.level !== undefined) L.setLevel(s.level); L.stage.warn = !!s.warn; const run = (n: number): void => { for (let i = 0; i < n; i++) L.step(1 / 60); }, y = g(T.x, T.z), canvas = document.getElementById('view') as HTMLCanvasElement, hits = { n: 0 }; L.shots.onHit = () => { hits.n++; }; let k = 0, sky = 0; L.S.view = 'both';
    for (const c of s.cells) {
      L.setSky(c.sky || 0); if ((c.sky || 0) !== sky) { sky = c.sky || 0; run(30); } L.setView('both'); L.pick(c.prop); L.pickForm(c.form); const on = c.form === 'erupt' || c.form === 'whirl' || c.form === 'wall';
      if (!s.play) L.eye(c.hold ? { at: { x: HOME.x + 1.9, y: g(HOME.x, HOME.z) + 2.3, z: HOME.z + 1.3 }, to: { x: HOME.x + 0.15, y: g(HOME.x, HOME.z) + 1.85, z: HOME.z - 0.55 } } : c.form === 'blade' ? { at: { x: T.x + ux * 7 + uz * 7, y: y + 3, z: T.z + uz * 7 - ux * 7 }, to: { x: T.x + ux * 7, y: y + 0.9, z: T.z + uz * 7 } } : { at: { x: T.x + ux * 7.4, y: y + 3.1, z: T.z + uz * 7.4 }, to: { x: T.x, y: y + 1.15, z: T.z } });
      L.aimAt({ x: T.x, y: y + (on ? 0 : 1.05), z: T.z }); run(s.play ? 4 : 2);
      if (c.hold) { L.press(); run(c.hold); } else { hits.n = 0; L.fireNow(c.c ?? 1); if (c.form === 'bolt' || c.form === 'erupt') for (let i = 0; i < 200 && !hits.n; i++) L.step(1 / 60); run(c.at || 6); }
      for (const side of c.sides || ['after']) { L.S.view = side; const o = L.S.view; L.draw(); L.S.view = o; const x = k % cols * s.w, yy = Math.floor(k / cols) * (s.h + cap); pen.filter = c.gray ? 'grayscale(1)' : 'none'; const [cx, cy, cw, ch] = s.crop || [0, 0, 1, 1]; pen.drawImage(canvas, cx * canvas.width, cy * canvas.height, cw * canvas.width, ch * canvas.height, x, yy + cap, s.w - 2, s.h - 2); pen.filter = 'none'; pen.fillStyle = side === 'before' ? '#b9a48c' : '#ffe2a8'; pen.fillText((c.sides || []).length > 1 ? (side === 'before' ? '전 · ' : '후 · ') + c.name : c.name, x + 5, yy + cap / 2); k++; }
      L.S.view = 'both'; if (c.hold) { L.release(); (window as any).dispatchEvent(new Event('blur')); } run(2);
    }
    return out.toDataURL('image/jpeg', 0.86);
  }, s); fs.writeFileSync(path.join(IMG, name + '.jpg'), Buffer.from(url.split(',')[1]!, 'base64')); console.log(name + '.jpg', fs.statSync(path.join(IMG, name + '.jpg')).size, 'B'); await p.context().close();
}
await b.close();
