/* 공방 미리 보기의 모션 규칙: 어떤 모션이 몇 초 동안 어떤 차례로 흐르는지, 속성에 따라 솥이 어떻게 보이는지.
   화면(DOM, three.js)을 모른다. 그리는 일은 workshop-brew.ts, 누르는 일은 workshop-view.ts가 한다.
   약속: 모션은 조작을 막지 않는다. 규칙(재료, 저장)은 누르는 순간에 끝나 있고 모션은 그 뒤를 따라 보여 주기만 한다.
         그래서 어느 때든 건너뛰어도(skip) 남는 상태가 같다. 가장 긴 모션도 LIMIT초를 넘지 않는다 */

/** 솥의 모습. 색은 '#rrggbb', 나머지는 0~1 (glow만 1을 조금 넘는다) */
export type Look = { a: string; b: string; two: number; boil: number; steam: number; swirl: number; glow: number; spark: number; crust: number };
type Fx = Omit<Look, 'a' | 'b' | 'two'>;
type Named = { id: string; css: string };
type PropRow = { id: string; els: string[]; css: string };

// 원소마다의 솥. 표(workshop-parts.json)에 새 원소가 생기면 여기 없더라도 PLAIN과 그 원소의 색으로 보인다
const FX: Record<string, Fx> = {
  fire: { boil: 0.9, steam: 0.35, swirl: 0.3, glow: 1.05, spark: 1, crust: 0 },      // 잘게 끓고 불티가 튄다
  water: { boil: 0.5, steam: 0.12, swirl: 0.18, glow: 0.45, spark: 0, crust: 0 },    // 굵은 거품이 느리게 오른다
  wind: { boil: 0.12, steam: 0.6, swirl: 1, glow: 0.55, spark: 0, crust: 0 },        // 거품 없이 빠르게 돌고 김이 감겨 오른다
  earth: { boil: 0.28, steam: 0.08, swirl: 0.06, glow: 0.25, spark: 0, crust: 0.5 }, // 걸쭉하고 껍질이 덮인다
  ice: { boil: 0.06, steam: 0.5, swirl: 0.12, glow: 0.7, spark: 0, crust: 0.35 },    // 거의 끓지 않고 찬 김이 가라앉으며 살얼음이 낀다
};
const PLAIN: Fx = { boil: 0.5, steam: 0.4, swirl: 0.4, glow: 0.6, spark: 0.2, crust: 0 };
// 두 원소가 만나면 더해지는 것 (원소 id를 가나다 아닌 알파벳 차례로 이어 적는다)
const MEET: Record<string, Partial<Fx>> = {
  'fire+water': { steam: 1, boil: 0.8, spark: 0, glow: 0.7 },   // 김이 자욱하다
  'fire+wind': { spark: 1, swirl: 1, steam: 0.5 },              // 불티가 소용돌이친다
  'earth+fire': { crust: 0.9, glow: 1.2, boil: 0.35, spark: 0.4 }, // 검은 껍질 틈으로 빛이 샌다
};
const KEYS: (keyof Fx)[] = ['boil', 'steam', 'swirl', 'glow', 'spark', 'crust'];

/** 속성 하나의 솥 모습. 섞은 속성은 원소들의 가운데 값에 MEET를 덮는다 */
function lookOf(prop: PropRow | undefined, elements: Named[]): Look {
  if (!prop) return { a: '#8a8f98', b: '#8a8f98', two: 0, ...PLAIN, glow: 0.2, boil: 0.1, steam: 0.1, spark: 0 };
  const els = prop.els.length ? prop.els : [prop.id], css = (id: string) => (elements.find(e => e.id === id) || prop).css, fx: Fx = { ...PLAIN };
  for (const k of KEYS) fx[k] = els.reduce((sum, id) => sum + (FX[id] || PLAIN)[k], 0) / els.length;
  Object.assign(fx, MEET[els.slice().sort().join('+')] || {});
  return { a: css(els[0]), b: css(els[els.length - 1]), two: els.length > 1 ? 1 : 0, ...fx };
}

/* ---------------- 모션의 시간표 ---------------- */
export type Kind = 'toss' | 'make' | 'equip' | 'later' | 'forge' | 'unforge';
/** 박자: [이름, 길이(초)]. 차례대로 흐른다 */
const SEQ: Record<Kind, [string, number][]> = {
  toss: [['fly', 0.42], ['splash', 0.28]],                                   // 고른 부품이 솥으로 날아 들어간다
  make: [['boil', 0.55], ['rise', 0.5]],                                     // 끓어오르고, 완성된 마법이 떠오른다. 그다음은 칸을 고를 때까지 떠 있다
  equip: [['fly', 0.4], ['land', 0.3]],                                      // 고른 칸으로 날아간다 (land는 화면의 칸이 반짝이는 동안)
  later: [['sink', 0.35]],                                                   // 칸에 끼우지 않고 내 마법으로 들어간다
  forge: [['go', 0.26], ['heat', 0.3], ['hit1', 0.24], ['hit2', 0.24], ['shape', 0.22], ['back', 0.3]], // 모루에서 달구고 두 번 두드려 모양을 바꾼다
  unforge: [['cool', 0.45]],                                                 // 식히며 원래 모양으로
};
const LIMIT = 1.6, FIRE_AFTER = 0.18; // FIRE_AFTER: 모션이 끝나고 다음 시험 사격까지
const lengthOf = (kind: Kind) => SEQ[kind].reduce((sum, b) => sum + b[1], 0);

export type Motion = { kind: Kind; t: number; done: boolean; skipped: boolean; data: unknown };
const start = (kind: Kind, data?: unknown): Motion => ({ kind, t: 0, done: false, skipped: false, data });
/** 지금 어느 박자의 어디쯤인가. k는 그 박자 안에서 0~1, all은 모션 전체에서 0~1 */
function at(m: Motion): { beat: string; k: number; all: number; index: number } {
  const seq = SEQ[m.kind], total = lengthOf(m.kind); let left = Math.min(m.t, total);
  for (let i = 0; i < seq.length; i++) { const d = seq[i][1]; if (left < d || i === seq.length - 1) return { beat: seq[i][0], k: Math.min(1, left / d), all: Math.min(1, m.t / total), index: i }; left -= d; }
  return { beat: seq[0][0], k: 0, all: 0, index: 0 };
}
/** 시간을 흘린다. 이번 걸음에 지나간 박자의 이름을 차례대로 돌려준다 (소리와 불티를 한 번씩만 내기 위해) */
function step(m: Motion, dt: number): string[] {
  if (m.done) return []; const before = at(m).index, total = lengthOf(m.kind);
  m.t = Math.min(total, m.t + Math.max(0, dt)); const now = at(m).index, passed: string[] = [];
  for (let i = before; i < now; i++) passed.push(SEQ[m.kind][i][0]);
  if (m.t >= total) { m.done = true; passed.push(SEQ[m.kind][SEQ[m.kind].length - 1][0]); }
  return passed;
}
/** 건너뛴다: 남은 박자를 모두 지나간 것으로 치고 끝낸다 */
function skip(m: Motion): string[] { if (m.done) return []; m.skipped = true; return step(m, LIMIT * 2); }

const ease = (k: number) => k * k * (3 - 2 * k), out = (k: number) => 1 - (1 - k) * (1 - k), back = (k: number) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
/** 던진 것이 그리는 길: 0에서 1로 가며 가운데에서 가장 높다 */
const arc = (k: number, high: number) => 4 * high * k * (1 - k);

export default { FX, PLAIN, MEET, SEQ, LIMIT, FIRE_AFTER, lookOf, lengthOf, start, at, step, skip, ease, out, back, arc };
