/* 기기에서 재는 성능 비교 (기획서 A8). 연출만 끈 한 차례(6.9초)와 켠 한 차례를 번갈아 재고, 실제로 그린 프레임 사이의 간격을 모은다. 그 뒤로 1.5초 더 피어오르는 불티는 그릴 것이 한 번뿐이라 넣지 않는다 (넣으면 평균이 좋아 보인다).
   차례마다 먼저 땅을 메운다. 그대로 두면 끈 차례도 앞서 판 구덩이를 그리고, 켠 차례는 이미 파인 땅이라 덜 파서 차이가 가려진다. 파는 순간의 멈칫은 p95에 묻히므로 그 1초의 가장 긴 프레임을 따로 적는다.
   첫 시전의 지연은 따로 적고, 예열 세 번은 셈에 넣지 않는다. 순서와 발열의 영향은 앞뒤 절반의 대조군을 견줘 본다. */
import ArcBarrageRules from '../../../src/arc-barrage-rules.ts';
import ArcGround from '../../../src/arc-ground.ts';
import type { LabDesk } from './main.ts';

declare let vsyncMs: number; // 본편이 어림한 화면의 주기 (index.html의 렌더 페이싱)

const SPAN = ArcBarrageRules.T.rest, REST = 0.35, WARM = 3, DIG = [ArcBarrageRules.T.fire - 0.05, ArcBarrageRules.T.fire + 0.95] as const;
export interface Side { n: number; frames: number; mid: number; p95: number; slow: number; calls: number; worst: number; dig: [number, number] } // worst: 가장 긴 프레임. dig: 땅을 파는 1초의 가장 긴 프레임 [차례들의 가운데 값, 가장 나쁜 값]
interface Run { gaps: number[]; dig: number; calls: number }
const pick = (q: number[], k: number): number => q.length ? q[Math.min(q.length - 1, Math.floor(q.length * k))]! : 0, r2 = (v: number): number => Math.round(v * 100) / 100;
function sum(runs: Run[]): Side { const q = runs.flatMap(r => r.gaps).sort((a, b) => a - b), d = runs.map(r => r.dig).sort((a, b) => a - b); return { n: runs.length, frames: q.length, mid: r2(pick(q, 0.5)), p95: r2(pick(q, 0.95)), slow: r2(q.length ? q.filter(v => v > 50).length / q.length * 100 : 0), calls: Math.max(0, ...runs.map(r => r.calls)), worst: r2(q.at(-1) ?? 0), dig: [r2(pick(d, 0.5)), r2(d.at(-1) ?? 0)] }; }
/* 기획서의 조건: p95가 20% 넘게 늘거나, 50ms를 넘긴 프레임이 5%p 이상 늘면 조정하고 다시 잰다 */
function verdict(off: Side, on: Side): { p95: number; slow: number; ok: boolean } { const p95 = off.p95 > 0 ? r2((on.p95 / off.p95 - 1) * 100) : 0, slow = r2(on.slow - off.slow); return { p95, slow, ok: p95 <= 20 && slow < 5 }; }
function gpu(): string { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }

/* pairs: 대조군과 실험군의 짝 수. 순서는 짝마다 뒤집는다 */
async function run(lab: LabDesk, grade: 'low' | 'mid' | 'high', pairs = 10, tell: (text: string) => void = () => {}, cap = 0): Promise<any> {
  const size = (): string => { const c = renderer.getContext(); return `${c.drawingBufferWidth}×${c.drawingBufferHeight}`; }, host = lab.host, was = { pick: lab.pick, vary: lab.vary, loop: lab.loop, rate: lab.rate, seed: lab.seed, cap: gfx.fpsCap }; let alive = true, last = 0, frame = -1, gaps: number[] | null = null, dig = 0, from = 0, tick = 0, calls = 0, hidden = document.hidden; const ticks: number[] = [];
  const beat = (ts: number): void => { if (!alive) return; requestAnimationFrame(beat); if (gaps && tick) ticks.push(ts - tick); tick = ts; if (document.hidden || !playing) hidden = true; const f = renderer.info.render.frame; if (f === frame) return; frame = f; if (gaps && last) { gaps.push(ts - last); const at = (ts - from) / 1000; if (at > DIG[0] && at < DIG[1]) dig = Math.max(dig, ts - last); calls = Math.max(calls, renderer.info.render.calls); } last = ts; };
  const until = (f: () => boolean): Promise<void> => new Promise(ok => { const look = (): void => { if (f()) ok(); else requestAnimationFrame(look); }; look(); }), wait = (s: number): Promise<void> => { const t = performance.now() + s * 1000; return until(() => performance.now() >= t); };
  const span = async (on: boolean): Promise<Run> => {
    host.off = !on; ArcGround.fill(); await wait(REST); await until(() => !FieldView.earth?.seen.waiting); calls = dig = last = 0; gaps = []; const t = from = performance.now(); if (!await lab.cast()) throw Error('시전하지 못했습니다');
    await until(() => performance.now() - t >= SPAN * 1000); const got = { gaps, dig, calls }; gaps = null; lab.cut(); host.off = false; return got;
  };
  requestAnimationFrame(beat); if (cap) gfx.fpsCap = cap; // 저장하지 않는다. 상한에 가려진 차이를 볼 때만 푼다
  try {
    lab.go('plain'); lab.pick = grade; lab.vary = false; lab.loop = false; lab.pace(1); lab.nightTo = 0; await lab.load(grade); await wait(1); const begin = size();
    tell('첫 시전'); const one = await span(true), first = { load: Math.round(lab.took), worst: r2(Math.max(...one.gaps.slice(0, 60))), dig: r2(one.dig) }; for (let i = 1; i < WARM; i++) { tell(`예열 ${i + 1}/${WARM}`); await span(true); }
    const off: Run[] = [], on: Run[] = []; for (let i = 0; i < pairs; i++) for (const k of i % 2 ? [true, false] : [false, true]) { tell(`재는 중 ${i + 1}/${pairs} · ${k ? '연출 켬' : '연출 끔'}`); (k ? on : off).push(await span(k)); }
    const A = sum(off), B = sum(on), h = off.length >> 1; return { grade, pairs, first, off: A, on: B, change: verdict(A, B), drift: [sum(off.slice(0, h)).mid, sum(off.slice(h)).mid], screenMs: [r2(pick(ticks.sort((a, b) => a - b), 0.5)), r2(vsyncMs)], buffer: [begin, size()], ratio: devicePixelRatio, screen: `${innerWidth}×${innerHeight}`, cap: gfx.fpsCap, preset: gfx.preset, gpu: gpu(), agent: navigator.userAgent, hidden };
  } finally { alive = false; gaps = null; host.off = false; gfx.fpsCap = was.cap; lab.cut(); ArcGround.fill(); lab.pick = was.pick; lab.vary = was.vary; lab.loop = was.loop; lab.seed = was.seed; lab.pace(was.rate); lab.panel.sync(); }
}
/* 사람이 읽는 표. 기록은 복사해 붙일 수 있게 그대로 둔다 */
function show(r: any): string { const line = (n: string, s: Side): string => `${n}  중앙값 ${s.mid}ms · p95 ${s.p95}ms · 50ms 초과 ${s.slow}% · 그리기 ${s.calls}회 (${s.frames}프레임)`; return [line('연출 끔', r.off), line('연출 켬', r.on), `변화  p95 ${r.change.p95 > 0 ? '+' : ''}${r.change.p95}% · 50ms 초과 ${r.change.slow > 0 ? '+' : ''}${r.change.slow}%p → ${r.change.ok ? '기준 안' : '기준 밖'}`, `땅을 파는 1초의 가장 긴 프레임  끔 ${r.off.dig[0]}ms → 켬 ${r.on.dig[0]}ms (가장 나쁜 차례 ${r.on.dig[1]}ms)`, `첫 시전  불러오기 ${r.first.load}ms · 가장 긴 프레임 ${r.first.worst}ms · 땅을 팔 때 ${r.first.dig}ms`, `${r.gpu} · ${r.buffer[1]} · 화면 주기 ${r.screenMs[0]}ms · 상한 ${r.cap}fps${r.hidden ? ' · 가려지거나 멈춘 적이 있어 다시 재야 합니다' : ''}`].join('\n'); }
const Bench = { run, show, sum, verdict };
export default Bench;
