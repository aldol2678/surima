/* 오늘의 날씨의 규칙(src/weather-rules.ts) 단위 시험. 비·번개·들판 규칙에 이은 것까지 본다. 브라우저 없이: node docs/weather.test.mts */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import A, { type Sky, type Weather } from '../src/weather-rules.ts';
import R, { type Io, type Post } from '../src/rain-rules.ts';
import B from '../src/bolt-rules.ts';
import F from '../src/field-rules.ts';
import I from '../invasion-rules.js';
import Core from '../wasm-core.js';
const { T } = A, DT = 1 / 60, DEG = Math.PI / 180, bytes = fs.readFileSync(path.join(import.meta.dirname, '../house.wasm'));
let n = 0; const test = (name: string, f: () => void) => { Math.random = F.rng(5); f(); n++; console.log('확인  ' + name); };
const air = (sky: Sky | null, o = {}) => { const w = A.createWeather({ zone: 'dusk', random: F.rng(3), ...o }); if (sky) w.hold(sky); return w; };
const off = (d: { x: number; z: number }, w: { x: number; z: number }) => Math.acos(Math.max(-1, Math.min(1, d.x * w.x + d.z * w.z))) / DEG;

test('달력: 첫날은 맑고, 다섯 날씨가 닷새 안에 한 번씩 오고, 같은 날씨가 이어지지 않는다. 같은 날은 언제나 같다', () => {
  for (const zone of ['dusk', 'x1', 'x2', 'x3']) { assert.equal(A.today(zone, 0), 'clear'); for (let d = 0; d < 400; d++) { assert.notEqual(A.today(zone, d), A.today(zone, d + 1), `${zone} ${d}`); assert.equal(A.today(zone, d), A.today(zone, d)); } }
  for (let t = 0; t < 40; t++) assert.deepEqual([...A.forecast('dusk', t * 5, 5)].sort(), [...A.KINDS].sort()); assert.equal(A.KINDS.length, 5, '넷과 맑음을 넘기지 않는다'); console.log('      해 지는 들녘의 열흘: ' + A.forecast('dusk', 0, 10).map(k => A.NAME[k]).join(' '));
});
test('구역: 비를 여러 번 적은 구역에는 비가 잦고, 구역을 건너면 그 구역의 하늘로 바뀐다', () => {
  A.ZONES.wet = ['clear', 'rain', 'gale', 'rain', 'cold', 'rain']; const l = A.forecast('wet', 0, 600); assert.equal(l.filter(k => k === 'rain').length, 300);
  const day = Array.from({ length: 40 }, (_, i) => i).find(d => A.today('wet', d) !== A.today('dusk', d))!, w = air(null, { day }); assert.equal(w.now, A.today('dusk', day)); w.enter('wet'); assert.equal(w.now, A.today('dusk', day), '땅은 아직이다'); for (let t = 0; t < 4.1; t += DT) w.step(DT, true); assert.equal(w.now, A.today('wet', day)); delete A.ZONES.wet;
});
test('비 젖은 골짜기: 여드레에 나흘이 비고, 나머지 넷도 한 번씩 온다. 첫날은 맑고, 첫 들판의 날씨는 그대로다', () => {
  for (let t = 0; t < 50; t++) assert.deepEqual(A.forecast('valley', t * 8, 8).sort(), ['clear', 'cold', 'drought', 'gale', 'rain', 'rain', 'rain', 'rain']);
  assert.equal(A.today('valley', 0), 'clear'); assert.deepEqual(A.forecast('dusk', 0, 10), ['clear', 'gale', 'cold', 'rain', 'drought', 'clear', 'gale', 'drought', 'rain', 'cold']); console.log('      골짜기의 열흘: ' + A.forecast('valley', 0, 10).map(k => A.NAME[k]).join(' '));
});
test('하루: 밖에서 넉넉히 지내고 돌아와야 간다', () => { const w = air(null); w.step(T.day.out - 1, true); assert.equal(w.home(), false); w.step(500, false); assert.equal(w.home(), false, '마을에서 보낸 시간은 세지 않는다'); w.step(2, true); assert.equal(w.home(), true); assert.equal(w.day, 1); assert.equal(w.home(), false); assert.deepEqual(w.forecast(2), A.forecast('dusk', 1, 2)); });
test('바뀔 때: 하늘과 소리가 2초 먼저, 그다음 땅과 배율이다. 값은 튀지 않는다', () => {
  const w = air('clear'); w.hold('rain', false); assert.deepEqual(w.events.splice(0), [{ type: 'sky', sky: 'rain' }]); let last = w.power(['lightning']), sky = 0; const said: number[] = [];
  for (let t = DT; t < 5; t += DT) { w.step(DT, true); const p = w.power(['lightning']); assert.ok(p >= last - 1e-12 && p - last < 0.02, '튐'); last = p; if (t < T.shift.sky - DT) { assert.equal(p, 1); assert.equal(w.damp(), 0); } assert.ok(w.inSky('rain') >= sky && Math.abs(w.inSky('rain') + w.inSky('clear') - 1) < 1e-9); sky = w.inSky('rain'); for (const e of w.events.splice(0)) said.push(t); }
  assert.equal(last, 1.5); assert.equal(said.length, 1); assert.ok(said[0] >= 2 && said[0] < 4);
});
test('배율: 날씨마다 한 표에서 나온다. 섞은 속성은 재료의 평균이고, 맑은 날은 모두 1이다', () => {
  const P = (k: Sky, ...e: string[]) => air(k).power(e); assert.equal(P('rain', 'lightning'), 1.5); assert.equal(P('rain', 'fire'), 0.7); assert.equal(P('drought', 'fire'), 1.5); assert.equal(P('drought', 'water'), 0.7); assert.ok(Math.abs(P('drought', 'fire', 'water') - 1.1) < 1e-9); assert.equal(P('gale', 'wind'), 1.5); assert.equal(P('cold', 'ice'), 1.5);
  for (const e of ['fire', 'water', 'wind', 'earth', 'lightning', 'ice']) assert.equal(P('clear', e), 1); assert.equal(P('gale', 'earth'), 1); assert.equal(air('drought').chain(), 0); assert.equal(air('rain').chain(), 5);
});
test('강풍: 뜻을 두고 넘긴 것은 35도까지만 휘고, 저절로 무너지는 것은 바람 아래쪽 35도 안으로 간다', () => {
  const w = air('gale'); for (let i = 0; i < 360; i++) { const d = { x: Math.sin(i * DEG), z: Math.cos(i * DEG) }, b = w.bend(d), f = w.drift(d); assert.ok(off(d, b) <= T.gale.bend + 1e-6); assert.ok(off(b, w.wind) <= off(d, w.wind) + 1e-6); assert.ok(off(f, w.wind) <= T.gale.bend + 1e-6, off(f, w.wind) + ''); assert.ok(Math.abs(Math.hypot(b.x, b.z) - 1) < 1e-9); }
  const c = air('clear'), d = { x: 0.6, z: 0.8 }; assert.equal(c.bend(d), d); assert.equal(c.drift(d), d);
});
test('강풍: 바람 아래에 있는 적만 1.3배 멀리서 알아챈다', () => { const w = air('gale'), me = { x: 0, z: 0 }; assert.equal(w.sight(w.wind.x * 9, w.wind.z * 9, me), 1.3); assert.equal(w.sight(-w.wind.x * 9, -w.wind.z * 9, me), 1); assert.equal(air('rain').sight(3, 3, me), 0.8); assert.equal(air('cold').sight(3, 3, me), 0.9); });
test('가뭄의 들불: 마른 풀로만 번지고, 스물네 곳을 넘지 않고, 저절로 꺼진다. 다른 날씨에는 붙지 않는다', () => {
  for (const k of ['clear', 'rain', 'gale', 'cold'] as Sky[]) assert.equal(air(k).ignite(0, 0), false); let most = 0, sum = 0;
  for (let s = 0; s < 60; s++) { const w = air('drought', { random: F.rng(s), dry: (x: number) => x < 4 }); for (let i = 0; i < 12; i++) w.ignite(-i * 3, 0); let t = 0, all = 0; while (w.flames.length && t < 120) { const was = w.flames.length; w.step(DT, true); t += DT; all += Math.max(0, w.flames.length - was); most = Math.max(most, w.flames.length); assert.ok(w.flames.length <= T.fire.most); assert.ok(w.flames.every(f => f.x < 4)); } assert.ok(t < 120, '꺼지지 않는다'); sum += all; }
  console.log(`      열두 곳에 놓은 불: 한꺼번에 가장 많이 ${most}곳, 새로 옮겨붙은 곳 평균 ${(sum / 60).toFixed(1)}`); const w = air('drought'); w.ignite(0, 0); assert.ok(w.ablaze(1, 0) && !w.ablaze(3, 0)); assert.equal(w.douse(1, 1, 1), 1); assert.equal(w.flames.length, 0);
});

/* ---------------- 비와 무너짐에 이은 것 ---------------- */
function world(sky: Sky, tall = 5) {
  const core = Core.makeFacade(new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports), a = air(sky), HY = 0.6, me = { x: 0, z: -8 }, events: any[] = []; core.setDurability(true); core.clearPieces();
  const parts = Array.from({ length: tall }, (_, i) => { const y = HY + i * HY * 2; core.setPiece(i, [0, y, 0, 0, 0, 0, 1, 0.6, HY, 0.6, 1.4, 1, 1, 1, 0, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]); core.setTough(i, 60, 1); return i; }), post: Post = { tag: 1, parts, tough: parts.map(() => 60), x: 0, z: 0, foot: 0, h: tall * HY * 2, w: 0.6, round: true };
  const io: Io = { foes: () => [], hurt() {}, daze() {}, bend() {}, trap() {}, burnHero() {}, loose: () => [], raise: () => null }; core.setSupports(parts.map(() => [])); const rain = R.createRain(core, io, { random: F.rng(1), air: a }); rain.put([post]);
  const w = { core, a, rain, me, events, go(s: number) { for (let t = 0; t < s - 1e-9; t += DT) { core.stepPieces(DT); a.step(DT, true); rain.step(DT, me); events.push(...rain.events.splice(0)); } }, look: (px: number, pz: number) => { const x = px - me.x, z = pz - me.z, l = Math.hypot(x, z) || 1; return { x: me.x, z: me.z, ux: x / l, uz: z / l, px, pz }; } }; return w;
}
test('강풍: 같은 기둥의 밑동을 스무 방향에서 부수면 모두 바람 아래쪽 35도 안으로 눕는다. 맑은 날은 그렇지 않다', () => {
  const count = (sky: Sky) => { let hit = 0; for (let i = 0; i < 20; i++) { const w = world(sky); w.me.x = Math.sin(i / 20 * 6.283) * 8; w.me.z = Math.cos(i / 20 * 6.283) * 8; w.core.wear(0, 999, true); w.go(6); const e = w.events.find(e => e.type === 'land'); assert.ok(e, '넘어가지 않았다'); if (off({ x: e.hx, z: e.hz }, w.a.wind) <= T.gale.bend + 0.5) hit++; for (const l of w.rain.log) assert.ok(l.off <= 15, '보인 쪽과 어긋났다'); } return hit; };
  const g = count('gale'), c = count('clear'); console.log(`      바람 아래쪽 35도 안: 강풍 ${g}/20, 맑음 ${c}/20`); assert.ok(g > 18); assert.ok(c < 8);
});
test('땅: 온종일 비면 반쯤 무르고, 한파에는 웅덩이와 소나기 자리가 언다. 맑은 날의 땅은 날씨가 없을 때와 같다', () => {
  const r = world('rain').rain; assert.equal(r.wetAt(50, 50), T.rain.wet); assert.ok(r.softAt(50, 50) > 0.4 && r.softAt(50, 50) < 0.8); assert.ok(r.raining(99, 99)); assert.equal(r.iceAt(0, 0), 0);
  const c = world('cold'); let ice = 0; for (let i = 0; i < 4000; i++) { const x = (i % 63) * 3.1, z = Math.floor(i / 63) * 3.3; if (c.rain.iceAt(x, z) > 0.5) ice++; assert.equal(c.rain.softAt(x, z), 0); } console.log(`      한파에 저절로 언 땅: ${(ice / 40).toFixed(1)}%`); assert.ok(ice > 100 && ice < 1000);
  let spot = 0; while (c.rain.iceAt(spot, 0) > 0) spot++; c.me.x = spot; c.rain.cast('rain', c.look(spot, 0)); c.go(6); assert.equal(c.rain.raining(spot, 0), false, '한파의 소나기는 눈이다'); assert.equal(c.rain.power(['fire'], spot, 0), 1); assert.ok(c.rain.iceAt(spot, 0) > 0.9);
  assert.equal(world('clear').rain.groundHash(), (() => { const core = Core.makeFacade(new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports); return R.createRain(core, {} as Io).groundHash(); })()); for (const k of A.KINDS) if (k !== 'clear') assert.notEqual(world(k).rain.groundHash(), world('clear').rain.groundHash());
});
test('기둥: 한파에는 절반만 깎여도 부서진다', () => { const fell = (k: Sky) => { const w = world(k); w.core.wear(0, 60 * 0.55, true); w.go(2); return w.events.some(e => e.type === 'crack'); }; assert.equal(fell('clear'), false); assert.equal(fell('gale'), false); assert.equal(fell('cold'), true); assert.equal(air('drought').holds(true), 0.8); assert.equal(air('drought').holds(false), 1); });
test('땅의 상태: 네 날씨에서 소나기를 내리고 30초를 돌려도, 30·60·120프레임의 해시가 같다', () => {
  for (const k of A.KINDS) { const h = [30, 60, 120].map(f => { const w = world(k); w.rain.cast('rain', w.look(3, 5)); for (let i = 0; i < 30 * f; i++) { w.a.step(1 / f, true); w.rain.step(1 / f, w.me); } return w.rain.groundHash(); }); assert.equal(h[0], h[1], k); assert.equal(h[1], h[2], k); }
});
test('번개: 가뭄에는 옮아가지 않고, 비에는 다섯까지 옮아간다', () => {
  const foes = Array.from({ length: 9 }, (_, i) => ({ id: i, kind: 'fox', x: i * 3, y: 0, z: 0, r: 0.5, h: 1 })), hops = (k: Sky) => { const a = air(k), b = B.createBolt({ foes: () => foes, wet: () => true, wetAt: () => true, raining: () => a.pours(), chain: () => a.chain(), blocked: () => false, aim: () => ({ from: { x: 0, y: 1, z: -5 }, o: { x: 0, y: 0.5, z: -5 }, d: { x: 0, y: 0, z: 1 }, end: { x: 0, y: 0.5, z: 20 } }), hurt() {}, daze() {} }); return b.planBolt({ from: { x: 0, y: 1, z: -5 }, o: { x: 0, y: 0.5, z: -5 }, d: { x: 0, y: 0, z: 1 }, end: { x: 0, y: 0.5, z: 20 } }).hops.length; };
  assert.equal(hops('drought'), 0); assert.equal(hops('clear'), 3); assert.equal(hops('rain'), 5);
});

/* ---------------- 들판의 적에 이은 것 ---------------- */
function stage(sky: Sky, ice = 0) {
  const run = I.createRun(1, { range: true }), field = F.createField(), me = { x: 0, y: 0, z: 33 }, a: Weather = air(sky), log: any[] = []; field.io.air = () => a; field.io.ice = () => ice; field.io.rain = () => a.pours(); field.fill(run);
  const w = { goal: () => null, strike() {}, integrity: () => 1, crush: () => [], mind: field.mind, move: field.move, knocked: field.knocked }; return { run, field, me, a, log, go(s: number, each?: () => void) { for (let t = 0; t < s; t += DT) { if (each) each(); a.step(DT, true); field.step(DT, run, me); run.step(DT, w); for (const e of run.events.splice(0)) if (e.type === 'die') field.killed(e.foe, e.cause); log.push(...field.events.splice(0)); } }, one: (kind: string) => { const f = run.foes.find((f: any) => f.kind === kind); for (const p of field.packs) p.foes = p.foes.filter((o: any) => o === f); run.foes = [f]; return f; } };
}
test('날씨만으로는 누구의 체력도 줄지 않는다: 네 날씨에서 5분씩', () => {
  for (const k of A.KINDS) { const g = stage(k, k === 'cold' ? 1 : 0); g.me.x = 200; g.me.z = -200; g.field.hp = 60; let low = 99; g.go(300, () => { low = Math.min(low, g.field.hp); }); assert.ok(low >= 60, k); assert.ok(g.run.foes.length > 10 && g.run.foes.every((f: any) => f.hp === f.max), k); }
});
test('한파: 젖은 적은 1.8초 얼고, 녹은 뒤 5초 동안은 다시 얼지 않는다. 불을 맞으면 녹는다. 우두머리는 느려지기만 한다', () => {
  const g = stage('cold'), f = g.one('fox'); g.field.struck(f, 'water'); g.go(0.1); assert.ok(f.frozen > 1.5 && f.daze > 1.5); g.field.struck(f, 'water'); g.go(2.2); assert.equal(f.frozen, 0); g.field.struck(f, 'water'); g.go(0.1); assert.equal(f.frozen, 0); assert.equal(g.log.filter(e => e.type === 'freeze').length, 1); g.go(6); g.field.struck(f, 'water'); g.go(0.1); assert.ok(f.frozen > 0); g.field.struck(f, 'fire'); assert.equal(f.frozen, 0);
  const b = stage('cold'), G = b.one('giant'); b.field.struck(G, 'water'); b.go(0.1); assert.equal(G.frozen, 0); assert.ok(G.chill > 0); assert.equal(b.log.filter(e => e.type === 'freeze')[0].whole, false); const c = stage('clear'), h = c.one('fox'); c.field.struck(h, 'water'); c.go(0.2); assert.ok(!h.frozen && h.wet > 2);
});
test('얼음: 내달리던 뿔멧이 미끄러져 넘어진다. 마른 땅에서는 넘어지지 않는다', () => {
  const run = (ice: number) => { const g = stage('cold', ice), f = g.one('horn'); f.act = 'dash'; f.t = 0; f.swing = {}; f.bit = true; g.go(0.5); return f.act === 'stun' && g.log.some(e => e.type === 'slip'); }; assert.equal(run(1), true); assert.equal(run(0), false);
});
test('들불: 가뭄에 불길 위의 적이 타고, 주인공은 다치지 않는다', () => { const g = stage('drought'), f = g.one('fox'), hp = f.hp; g.me.x = f.x + 40; g.a.ignite(f.x, f.z, 0); g.go(1.2); assert.ok(f.burn > 0 || f.hp < hp); g.me.x = 0; g.me.z = 33; const me = stage('drought'); me.run.foes = []; for (const p of me.field.packs) p.foes = []; for (let i = 0; i < 10; i++) me.a.ignite(me.me.x, me.me.z); me.go(3); assert.equal(me.field.hp, 100); });
test('얼음 마법: 한 번 맞으면 느려지고, 잠시 뒤 다시 맞으면 언다. 젖은 적은 바로 언다. 회오리처럼 잇달아 맞아도 단번에 얼지 않는다', () => {
  const g = stage('clear'), f = g.one('fox'); for (let i = 0; i < 12; i++) { g.field.struck(f, 'ice'); g.go(0.03); } assert.ok(!f.frozen && f.chill > 2); g.go(0.4); g.field.struck(f, 'ice'); assert.ok(f.frozen > 1.5 && f.daze > 1.5); g.go(2.2); assert.equal(f.frozen, 0); g.field.struck(f, 'ice'); assert.equal(f.frozen, 0, '녹은 뒤 얼마 동안은 다시 얼지 않는다');
  const w = stage('clear'), a = w.one('fox'); w.field.struck(a, 'water'); w.field.struck(a, 'ice'); assert.ok(a.frozen > 1.5); w.field.struck(a, 'fire'); assert.equal(a.frozen, 0);
  const s = stage('clear'), b = s.one('fox'); s.field.struck(b, 'water-ice'); assert.ok(!b.frozen && b.wet > 0 && b.chill > 0); s.field.struck(b, 'water-ice'); assert.ok(b.frozen > 0);
  const o = stage('clear'), G = o.one('giant'); o.field.struck(G, 'water'); o.field.struck(G, 'ice'); assert.ok(!G.frozen && G.chill > 0, '우두머리는 느려지기만 한다');
});
console.log(`모두 확인 ${n}가지`);
