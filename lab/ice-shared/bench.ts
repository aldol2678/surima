/* 빙결 시험장 셋이 함께 쓰는 성능 재기. 방법과 기준은 황금 시험장의 것(lab/golden-barrage/src/bench.ts, 기획서 A8)과 같다: 끈 한 차례와 켠 한 차례를 번갈아 재고, 실제로 그린 프레임 사이의 간격을 모은다.
   다른 점: 끈 차례에는 시전하지 않고, 땅과 풀의 서리(src/arc-frost.ts)도 떼어 낸다. 서리의 셰이더는 언 땅이 없어도 붙어 있는 동안 값을 치르므로, 그대로 두면 대조군이 본편보다 느려 차이가 가려진다.
   떼고 붙일 때 셰이더를 다시 엮는 멈칫은 재기 전에 지나가게 둔다. 게임에서는 마법을 준비할 때 한 번 치르는 값이라 '첫 시전'의 불러오기에 넣는다.
   주소: ?bench=mid&pairs=10 (low·mid·high). 결과는 화면과 #ice-bench의 data-log에 남는다 */
import ArcFrost from '../../src/arc-frost.ts';
import Golden from '../golden-barrage/src/bench.ts';
import type { Side } from '../golden-barrage/src/bench.ts';

declare let vsyncMs: number; // 본편이 어림한 화면의 주기 (index.html의 렌더 페이싱)

type Grade = 'low' | 'mid' | 'high';
/* 재는 데 필요한 것만. 시험장 셋이 모두 이 꼴이다 */
export interface BenchLab { host: any; panel: any; pick: any; vary: boolean; loop: boolean; rate: number; seed: number; nightTo: number; load(grade?: any): Promise<void>; cast(): Promise<boolean>; cut(): void; go(id: string): void; pace(r: number): void }
const REST = 1, WARM = 3, r2 = (v: number): number => Math.round(v * 100) / 100, mid = (q: number[]): number => q.length ? q.slice().sort((a, b) => a - b)[q.length >> 1]! : 0;

let sheet: HTMLElement | null = null;
function tell(text: string, log: object | null): void {
  if (!sheet) { sheet = document.createElement('div'); sheet.id = 'ice-bench'; sheet.setAttribute('role', 'status'); sheet.style.cssText = "position:fixed;z-index:61;left:14px;right:14px;top:max(14px,env(safe-area-inset-top));max-width:560px;box-sizing:border-box;padding:12px 14px;border-radius:10px;background:rgba(13,17,22,.92);color:#e8f4fc;font:12.5px/1.6 system-ui,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;white-space:pre-wrap;pointer-events:none"; document.body.append(sheet); }
  sheet.textContent = text; delete sheet.dataset.done; if (log) { sheet.dataset.log = JSON.stringify(log); sheet.dataset.done = '1'; }
}

async function measure(lab: BenchLab, frost: boolean, grade: Grade, pairs: number, cap: number): Promise<any> {
  const size = (): string => { const c = renderer.getContext(); return `${c.drawingBufferWidth}×${c.drawingBufferHeight}`; }, was = { pick: lab.pick, vary: lab.vary, loop: lab.loop, rate: lab.rate, seed: lab.seed, cap: gfx.fpsCap }; let alive = true, last = 0, frame = -1, gaps: number[] | null = null, tick = 0, calls = 0, hidden = document.hidden, span = 0; const ticks: number[] = [];
  const beat = (ts: number): void => { if (!alive) return; requestAnimationFrame(beat); if (gaps && tick) ticks.push(ts - tick); tick = ts; if (document.hidden || !playing) hidden = true; const f = renderer.info.render.frame; if (f === frame) return; frame = f; if (gaps && last) { gaps.push(ts - last); calls = Math.max(calls, renderer.info.render.calls); } last = ts; };
  const until = (f: () => boolean): Promise<void> => new Promise(ok => { const look = (): void => { if (f()) ok(); else requestAnimationFrame(look); }; look(); }), wait = (s: number): Promise<void> => { const t = performance.now() + s * 1000; return until(() => performance.now() >= t); };
  const turn = async (on: boolean): Promise<{ gaps: number[]; dig: number; calls: number }> => {
    lab.cut(); if (frost) { if (on) ArcFrost.get().install(); else ArcFrost.get().uninstall(); } await wait(REST); calls = last = 0; gaps = []; const t = performance.now(); if (on) { if (!await lab.cast()) throw Error('시전하지 못했습니다'); span = lab.host.show.score.length; }
    await until(() => performance.now() - t >= span * 1000); const got = { gaps, dig: 0, calls }; gaps = null; lab.cut(); return got;
  };
  requestAnimationFrame(beat); if (cap) gfx.fpsCap = cap; // 저장하지 않는다. 상한에 가려진 차이를 볼 때만 푼다
  try {
    lab.go('plain'); lab.pick = grade; lab.vary = false; lab.loop = false; lab.pace(1); lab.nightTo = 0; const t0 = performance.now(); await lab.load(grade); const load = Math.round(performance.now() - t0); await wait(1); const begin = size();
    tell('첫 시전', null); const one = await turn(true), first = { load, worst: r2(Math.max(0, ...one.gaps)) }; for (let i = 1; i < WARM; i++) { tell(`예열 ${i + 1}/${WARM}`, null); await turn(true); }
    const off: any[] = [], on: any[] = []; for (let i = 0; i < pairs; i++) for (const k of i % 2 ? [true, false] : [false, true]) { tell(`재는 중 ${i + 1}/${pairs} · ${k ? '연출 켬' : '연출 끔'}`, null); (k ? on : off).push(await turn(k)); }
    const A = Golden.sum(off), B = Golden.sum(on), h = off.length >> 1, gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return { grade, pairs, span: r2(span), first, off: A, on: B, change: Golden.verdict(A, B), drift: [Golden.sum(off.slice(0, h)).mid, Golden.sum(off.slice(h)).mid], screenMs: [r2(mid(ticks)), r2(vsyncMs)], buffer: [begin, size()], ratio: devicePixelRatio, screen: `${innerWidth}×${innerHeight}`, cap: gfx.fpsCap, preset: gfx.preset, gpu: String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), agent: navigator.userAgent, hidden };
  } finally { alive = false; gaps = null; gfx.fpsCap = was.cap; lab.cut(); if (frost) ArcFrost.get().install(); lab.pick = was.pick; lab.vary = was.vary; lab.loop = was.loop; lab.seed = was.seed; lab.pace(was.rate); lab.panel.sync(); }
}
/* 사람이 읽는 표 */
function show(r: any): string { const line = (n: string, s: Side): string => `${n}  중앙값 ${s.mid}ms · p95 ${s.p95}ms · 50ms 초과 ${s.slow}% · 가장 긴 프레임 ${s.worst}ms · 그리기 ${s.calls}회 (${s.frames}프레임)`; return [line('연출 끔', r.off), line('연출 켬', r.on), `변화  p95 ${r.change.p95 > 0 ? '+' : ''}${r.change.p95}% · 50ms 초과 ${r.change.slow > 0 ? '+' : ''}${r.change.slow}%p → ${r.change.ok ? '기준 안' : '기준 밖'}`, `첫 시전  불러오기 ${r.first.load}ms · 가장 긴 프레임 ${r.first.worst}ms`, `${r.gpu} · ${r.buffer[1]} · 화면 주기 ${r.screenMs[0]}ms · 상한 ${r.cap}fps${r.hidden ? ' · 가려지거나 멈춘 적이 있어 다시 재야 합니다' : ''}`].join('\n'); }

let busy: Promise<any> | null = null;
/* frost: 땅의 서리를 쓰는 마법인지 */
function run(lab: BenchLab, frost: boolean, grade: Grade, pairs = 10, cap = 0): Promise<any> { return busy ??= (async () => { try { const r = await measure(lab, frost, grade, pairs, cap); tell(show(r), r); return r; } catch (e) { tell(`재지 못했습니다: ${(e as Error).message}`, {}); throw e; } finally { busy = null; } })(); }
/* 주소에 ?bench가 있으면 잰다. 시험장에 들어간 뒤에 부른다 */
function ask(lab: BenchLab, frost: boolean): void { const q = new URLSearchParams(location.search), g = q.get('bench'); if (g === 'low' || g === 'mid' || g === 'high') void run(lab, frost, g, +(q.get('pairs') || 10), +(q.get('cap') || 0)).catch(() => {}); }
const Bench = { run, ask, show };
export default Bench;
