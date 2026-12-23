/* 폰 세로와 가로에서 같은 봇이 받는 피해를 견준다. 규칙만 돌린다: node docs/sense-map.measure.mts [무리마다 판 수, 기본 300] [피하기를 놓치는 비율, 기본 0.34]
   봇은 화면에 보이는 적과 화살표에만 0.3~0.55초 늦게 반응하고, 피하기를 가끔 놓친다. 사람의 피해를 대신하지 않는다.
   보이는 폭과 카메라 자리는 실제 페이지에서 잰 값이다 */
import F from '../src/field-rules.ts';
import I from '../invasion-rules.js';
const DT = 1 / 60, TAU = Math.PI * 2, N = +process.argv[2] || 300, MISS = +process.argv[3] || 0.34;
const VIEW: Record<string, { half: number; back: number; side: number; map: boolean }> = { '폰 세로': { half: 0.358, back: 8.44, side: 0.45, map: true }, '폰 가로': { half: 0.718, back: 4.96, side: 1.46, map: true }, '세로, 화살표 못 봄': { half: 0.358, back: 8.44, side: 0.45, map: false }, '가로, 화살표 못 봄': { half: 0.718, back: 4.96, side: 1.46, map: false } };
function play(pack: number, seed: number, v: typeof VIEW[string]) {
  const old = Math.random, R = F.rng(seed * 131 + pack); Math.random = F.rng(seed); const run = I.createRun(1, { range: true }), field = F.createField(), me: any = { x: 0, y: 0, z: 0, gait: 'walk' }, world = { goal: () => null, strike() {}, integrity: () => 1, crush: () => [], mind: field.mind, move: field.move, knocked: field.knocked };
  field.fill(run); for (const p of field.packs) if (p.i !== pack) for (const f of p.foes) f.dead = true; run.foes = run.foes.filter(f => !f.dead); const foes: any[] = field.packs[pack].foes, P = F.PACKS[pack], A = Math.atan2(4 - P.x, 60 - P.z);
  me.x = P.x + Math.sin(A) * 11; me.z = P.z + Math.cos(A) * 11; let face = A + Math.PI, took = 0, hits = 0, t = 0, fire = 1, side = 1; const S = field.sense, known = new Map<any, { at: number; plan: number }>(), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), eye = () => { const s = Math.sin(face), c = Math.cos(face); me.eye = { x: me.x - s * v.back - c * v.side, z: me.z - c * v.back + s * v.side, face, half: v.half }; };
  eye(); field.step(DT, run, me); for (const f of foes) S.hit(f, me);
  for (; t < 60 && foes.some(f => !f.dead); t += DT) {
    const live = foes.filter(f => !f.dead), seen = live.filter(f => S.onScreen(f.x, f.y + 1, f.z)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)), arrows = v.map ? S.threats() : [];
    for (const f of live) { const threat = ['windup', 'dash', 'leap'].includes(f.act); if (!threat) { known.delete(f); continue; } if (!known.has(f) && (seen.includes(f) || arrows.some((q: any) => q.foe === f))) known.set(f, { at: t + 0.3 + 0.25 * R(), plan: R() < MISS ? -1 : 0.1 + 0.2 * R() }); }
    const to = arrows[0] || seen[0], want = to ? Math.atan2(to.x - me.x, to.z - me.z) : face + 1, d = wrap(want - face); face += Math.max(-3 * DT, Math.min(3 * DT, d)); if (R() < 0.008) side = -side;
    const w = [...known.values()].find(k => t >= k.at && k.plan > 0 && field.threat(k.plan)); if (w && field.dodgeRest <= 0) { const s = Math.cos(face) * side, c = -Math.sin(face) * side, o = field.dodge(s, c, true, () => 0); if (o) { for (let i = 0; i < 12; i++) { const q = F.slide(me.x + s * 0.5, me.z + c * 0.5, F.BODY.r, 0); me.x = q.x; me.z = q.z; } w.plan = -1; } }
    const near = seen[0] ? Math.hypot(seen[0].x - me.x, seen[0].z - me.z) : 9, step = 5.5 * DT, q = F.slide(me.x + (Math.cos(face) * side * 0.8 - Math.sin(face) * (near < 6 ? 0.6 : 0)) * step, me.z + (-Math.sin(face) * side * 0.8 - Math.cos(face) * (near < 6 ? 0.6 : 0)) * step, F.BODY.r, 0); me.x = q.x; me.z = q.z;
    if ((fire -= DT) <= 0 && seen[0] && Math.abs(d) < 0.14 && near < 25) { fire = 1.6; const f = seen[0]; run.wound(f, 34 * (0.7 + 0.6 * R()), 'fire', 0, 0, 0); }
    const hp = field.hp = 100; eye(); field.step(DT, run, me); run.step(DT, world); field.tick(DT); run.events.length = field.events.length = 0; if (field.hp < hp - 0.5) { took += hp - field.hp; hits++; }
  } Math.random = old; return { took, hits, t };
}
const rate: Record<string, number> = {}; console.log(`무리 일곱, 무리마다 ${N}판\n보는 법 | 받은 피해/판 | 맞은 수/판 | 판 길이(초) | 표준 오차`);
for (const [name, v] of Object.entries(VIEW)) { const all: number[] = []; let hits = 0, time = 0; for (let i = 0; i < 7; i++) for (let s = 1; s <= N; s++) { const r = play(i, s, v); all.push(r.took); hits += r.hits; time += r.t; } const m = all.reduce((a, b) => a + b, 0) / all.length, sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length); rate[name] = m; console.log(`${name} | ${m.toFixed(1)} | ${(hits / all.length).toFixed(2)} | ${(time / all.length).toFixed(1)} | ±${(sd / Math.sqrt(all.length)).toFixed(1)}`); }
console.log(`세로와 가로의 차이 ${((rate['폰 세로'] / rate['폰 가로'] - 1) * 100).toFixed(1)}% (기준 25%), 화살표를 못 볼 때 ${((rate['세로, 화살표 못 봄'] / rate['가로, 화살표 못 봄'] - 1) * 100).toFixed(1)}%`);
