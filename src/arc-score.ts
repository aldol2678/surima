/* 큰 마법의 악보: 구간과 신호, 그리고 그것을 따라가는 연주. 화면을 모르는 순수한 규칙이라 어떤 원소의 마법도 함께 쓴다.
   그림은 모두 "시드와 시각"만으로 정해진다. 그래서 멈추고, 느리게 하고, 되감아도 같은 그림이 나오고, 중단한 뒤에 늦게 터지는 것이 없다.
     악보 = ArcScore.compose({ length, spans, cues })
     연주 = ArcScore.play(악보)      매 프레임 연주.step(dt) → 그 사이에 지나간 신호
   신호는 시각 순서로 한 번씩만 나온다. 프레임이 길어도 빠지지 않고, 멈춘 동안의 시간은 쌓이지 않는다. */
export interface Cue { readonly t: number; readonly name: string; readonly i: number }
export interface Score { readonly length: number; readonly spans: Readonly<Record<string, readonly [number, number]>>; readonly cues: readonly Cue[] }
export type Rng = () => number;

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/* 한 프레임에 나아가는 가장 긴 시간(초). 탭을 떠났다가 돌아와도 밀린 것을 한꺼번에 쏘지 않는다 */
const STRIDE = 0.1;

/* 시드에서 나오는 난수. 같은 시드와 이름이면 언제나 같다 */
function rng(seed: number, lane = 0): Rng {
  let s = (Math.imul(seed | 0, 0x9E3779B1) ^ Math.imul(lane + 1 | 0, 0x85EBCA6B)) | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* 세 빙결 주문은 씨앗까지 같은 잡음 지도를 쓴다.
   128칸의 보간 계수를 가로와 세로 모두에 쓰고, 각 줄의 격자 위치는 한 번만 구한다.
   난수 호출 순서와 Float32 누적 순서는 #89 그대로다. 처음 필요할 때 64 KiB만 보관한다. */
let grainBytes: Uint8Array | null = null;
let baking: Generator<void, Uint8Array> | null = null;
// 준비 도중 필드를 떠나면 보간용 임시 배열만 놓아 준다.
function cancelGrain(): void { baking = null; }
function primeGrain(): boolean {
  if (grainBytes) return true;
  const step = (baking ??= bakeGrain()).next();
  if (!step.done) return false;
  grainBytes = step.value; baking = null;
  return true;
}
function grain(): Uint8Array {
  while (!primeGrain()) { /* 유휴 시간에 마치지 못한 채널만 그린다. */ }
  return grainBytes!;
}
function* bakeGrain(): Generator<void, Uint8Array> {
  const N = 128, random = rng(4177), px = new Uint8Array(N * N * 4);
  const values = new Float32Array(N * N), grid = new Float32Array(64 * 64);
  const left = new Uint8Array(N), right = new Uint8Array(N), mix = new Float64Array(N), line = new Float64Array(N * 64);
  for (let c = 0; c < 4; c++) {
    values.fill(0);
    let amp = 1;
    for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.56) {
      for (let i = 0; i < cells * cells; i++) grid[i] = random();
      for (let x = 0; x < N; x++) {
        const u = x * cells / N, i = Math.floor(u), f = u - i;
        left[x] = i; right[x] = (i + 1) % cells; mix[x] = f * f * (3 - 2 * f);
      }
      // 같은 두 격자 줄을 여러 번 가로 보간하지 않는다.
      for (let y = 0; y < cells; y++) {
        const row = y * cells;
        for (let x = 0; x < N; x++) {
          const a = mix[x]!;
          line[y*N+x] = grid[row+left[x]!]! * (1-a) + grid[row+right[x]!]! * a;
        }
      }
      for (let y = 0; y < N; y++) {
        const row = y * N, top = left[y]! * N, bottom = right[y]! * N, b = mix[y]!;
        for (let x = 0; x < N; x++) values[row+x]! += amp * (line[top+x]! * (1-b) + line[bottom+x]! * b);
      }
      if (c === 0 && cells === 8) yield;
    }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < values.length; i++) { lo = Math.min(lo, values[i]!); hi = Math.max(hi, values[i]!); }
    for (let i = 0; i < values.length; i++) px[i * 4 + c] = Math.round((values[i]! - lo) / (hi - lo) * 255);
    if (c < 3) yield;
  }
  return px;
}

function compose(o: { length: number; spans: Record<string, readonly [number, number]>; cues: readonly { t: number; name: string; i?: number }[] }): Score {
  if (!(o.length > 0)) throw Error('악보의 길이가 없다');
  for (const [k, [a, b]] of Object.entries(o.spans)) if (!(a >= 0 && b > a && b <= o.length + 1e-6)) throw Error(`구간 ${k}이(가) 악보를 벗어난다`);
  const cues = o.cues.map((c, n) => ({ c: { t: c.t, name: c.name, i: c.i ?? 0 }, n }));
  for (const { c } of cues) if (!(c.t >= 0 && c.t <= o.length)) throw Error(`신호 ${c.name}이(가) 악보를 벗어난다`);
  cues.sort((a, b) => a.c.t - b.c.t || a.n - b.n);
  return { length: o.length, spans: o.spans, cues: cues.map(q => q.c) };
}

type State = 'ready' | 'on' | 'done' | 'cut';
class Player {
  readonly score: Score; t = 0; rate = 1; held = false; state: State = 'ready'; private next = 0;
  constructor(score: Score) { this.score = score; }
  get live(): boolean { return this.state === 'on' || this.state === 'ready'; }
  /* 아직 나오지 않은 신호의 수. 끝나거나 중단하면 0이다 */
  get waiting(): number { return this.live ? this.score.cues.length - this.next : 0; }
  step(dt: number): readonly Cue[] {
    if (!this.live || this.held || !(dt > 0)) return NONE;
    this.state = 'on'; this.t = Math.min(this.score.length, this.t + Math.min(dt, STRIDE) * this.rate);
    const from = this.next, cues = this.score.cues; while (this.next < cues.length && cues[this.next]!.t <= this.t + 1e-9) this.next++;
    if (this.t >= this.score.length) this.state = 'done';
    return this.next > from ? cues.slice(from, this.next) : NONE;
  }
  /* 되감기와 건너뛰기. 지나친 신호는 울리지 않는다 */
  seek(t: number): void { if (this.state === 'cut') return; this.t = clamp(t, 0, this.score.length); const cues = this.score.cues; this.next = 0; while (this.next < cues.length && cues[this.next]!.t <= this.t) this.next++; this.state = this.t >= this.score.length ? 'done' : 'on'; }
  /* 중단. 남은 신호는 다시는 나오지 않는다 */
  cut(): void { if (this.live) this.state = 'cut'; }
  span(name: string): number { return at(this.score, name, this.t); }
}
const NONE: readonly Cue[] = [];

/* 구간의 진행 0~1 */
function at(score: Score, name: string, t: number): number { const s = score.spans[name]; if (!s) throw Error(`구간 ${name}이(가) 없다`); return clamp((t - s[0]) / (s[1] - s[0]), 0, 1); }

/* ---------------- 움직임의 결 ---------------- */
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const out = (x: number, p = 3): number => 1 - Math.pow(1 - clamp(x, 0, 1), p);
const into = (x: number, p = 3): number => Math.pow(clamp(x, 0, 1), p);
/* 살짝 넘쳤다가 제자리에 앉는다 */
const settle = (x: number, over = 1.5): number => { const t = clamp(x, 0, 1) - 1; return 1 + (over + 1) * t * t * t + over * t * t; };
/* 켜졌다가 꺼지는 봉우리. rise 동안 오르고 fall 동안 식는다 */
const swell = (t: number, rise: number, hold: number, fall: number): number => t <= 0 ? 0 : t < rise ? smooth(0, rise, t) : t < rise + hold ? 1 : Math.pow(clamp(1 - (t - rise - hold) / fall, 0, 1), 1.8);
/* 빠르게 돌다가 end에 맞춰 멎는 바퀴. 끝난 뒤에는 rest로 천천히 돈다. 모두 라디안 */
const windDown = (t: number, end: number, turn: number, rest: number): number => t < end ? -turn * Math.pow(1 - t / end, 2.2) : rest * (t - end) * smooth(end, end + 0.35, t);

const ArcScore = { STRIDE, rng, grain, primeGrain, cancelGrain, compose, play: (s: Score): Player => new Player(s), at, clamp, mix: (a: number, b: number, t: number): number => a + (b - a) * t, smooth, out, into, settle, swell, windDown };
export type ArcPlayer = Player;
export default ArcScore;
