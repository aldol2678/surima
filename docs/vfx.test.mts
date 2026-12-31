/* 마법 그림의 공용 엔진(src/vfx-rules.ts, vfx-parts.ts, vfx.ts)의 약속을 화면 없이 확인한다: node docs/vfx.test.mts
 * index.html에 담긴 three.js와 스크립트를 그대로 읽는다 (WebGL은 쓰지 않는다). 그림이 어떻게 보이는지는 docs/vfx.e2e.mts와 시험장(lab/spell-vfx)에서 본다 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SCRIPTS } from '../rust-core/scripts.mts';
const html = fs.readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8'), packed = [...html.matchAll(/<script[^>]*src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"/g)].map(m => Buffer.from(m[1]!, 'base64').toString('utf8')), G = globalThis as any;
const need = new Set(['src/workshop-parts.ts', 'workshop-rules.js', 'src/vfx-rules.ts', 'src/vfx-parts.ts', 'src/vfx.ts']); vm.runInThisContext(packed[0]!); SCRIPTS.forEach((s, i) => { if (need.has(s.file)) vm.runInThisContext(packed[i + 1]! + (s.file.endsWith('.js') ? `\nglobalThis.${s.global} = ${s.global};` : '')); });
const { Vfx, WorkshopRules: W, THREE } = G, R = Vfx.R, P = Vfx.P, PROPS = Object.keys(W.PROPS), FORMS = Object.keys(W.FORMS), OLD = ['fire', 'water', 'wind', 'earth', 'steam', 'lava', 'storm'];
let n = 0; const test = (name: string, f: () => string | void) => { const more = f(); n++; console.log('확인  ' + name + (more ? '\n      ' + more : '')); };
const make = (o: any = {}) => { const fx = new Vfx.SpellFx({ tier: 3, cell: 8, ...o }); fx.atlas.finish(); return fx; }, v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), run = (fx: any, s: number, f?: () => void) => { for (let i = Math.round(s * 60); i > 0; i--) { if (f) f(); fx.update(1 / 60); } };
const sound = (fx: any) => { for (const l of fx.layers.all) for (let i = 0; i < l.data.length; i++) if (!Number.isFinite(l.data[i])) return false; return true; };
/* 게임이 부르는 차례 그대로 한 번 쏜다: 모으기 → 발사 → 비행 → 착탄 → 흔적 */
function cast(fx: any, prop: string, form: string, c = 1): { gather: number; fly: number; hit: number } {
  const tip = v(0.4, 1.5, 0), dir = v(0, 0, 1), at = v(0, form === 'bolt' ? 0.5 : 0, 12), sum = () => { const q = fx.counts(); return q.sprites + q.cubes + q.marks + q.bodies; }, g = { prop, form, c: 0, tip, feet: v(), dir, aim: at, r: 2.5 };
  run(fx, 0.4 * c + 0.05, () => { g.c = Math.min(c, g.c + 0.05); fx.gather(g); }); const gather = sum(); fx.gather(null); fx.launch({ prop, form, c, tip, dir });
  const far = form === 'bolt' || form === 'blade', pos = far ? tip.clone() : at.clone(), vel = far ? v(0, 0, 30) : v(0, 0, 1); let t = 0;
  const k = fx.craft({ prop, form, c, pos, vel, size: form === 'bolt' ? 0.3 : 1.6, half: form === 'wall' ? 2 : undefined, high: form === 'wall' ? 2.5 : undefined, thick: 0.5, grow: () => Math.min(1, t * 4), wait: () => Math.min(1, t * 2) });
  run(fx, 0.3, () => { t += 1 / 60; if (far) pos.addScaledVector(vel, 1 / 60); }); const fly = sum(); k.stop(); fx.impact({ prop, form, c, at, r: 2.5, dir, grass: true }); fx.update(1 / 60); const hit = sum(); run(fx, 0.5); return { gather, fly, hit };
}

test(`속성 ${PROPS.length} × 형태 ${FORMS.length} = ${PROPS.length * FORMS.length}가지가 모두 모으기·비행·착탄에서 그려지고, 셈에 이상한 수가 없다`, () => {
  assert.equal(PROPS.length, 29); assert.equal(FORMS.length, 5); const fx = make(); let least = 1e9; for (const p of PROPS) for (const f of FORMS) { fx.reset(); const q = cast(fx, p, f); assert.ok(q.gather > 0 && q.fly > 0 && q.hit > 0, `${p} ${f} ${JSON.stringify(q)}`); assert.ok(sound(fx), `${p} ${f}: 이상한 수`); least = Math.min(least, q.hit); } return `착탄에 가장 적게 쓴 것 ${least}개`;
});
test('공방의 속성과 형태는 모두 표에서 찾아지고, 색띠와 그림의 이름에 빈 곳이 없다', () => {
  for (const f of FORMS) assert.ok(R.FORMS[f], f); const row = (k: string, at: string) => assert.ok(k in R.ROW, `${at}: 색띠 ${k}`), art = (k: string, at: string) => assert.ok(k === 'cube' || k in R.ART, `${at}: 그림 ${k}`);
  for (const p of PROPS) { const E = R.recipe(p); assert.ok(E && E.name, p); row(E.skin.row, p); row(E.skin.row2, p); row(E.mark.row, p); art(E.gather.art, p); art(E.gather.art2, p); row(E.gather.row, p); row(E.gather.row2, p); assert.ok(E.gather.way in R.WAYS, `${p}: 모으는 길 ${E.gather.way}`); for (const q of [...E.puffs ?? [], ...E.shed, ...E.linger, ...E.orbit]) { art(q.art, p); row(q.row, p); } }
  for (const [k, S] of Object.entries<any>(R.STATUS)) for (const q of [...S.on ?? [], ...(S.ring ? [S.ring] : []), ...(S.cling ? [S.cling] : [])]) { art(q.art, k); row(q.row, k); }
});
test('조합을 따로 적은 곳이 없다: 속성 표에 형태 이름의 칸이 없고, 형태 표에 속성 이름의 칸이 없다', () => {
  const walk = (o: any, bad: string[], at: string) => { for (const [k, x] of Object.entries<any>(o)) { assert.ok(!bad.includes(k), `${at}.${k}`); if (x && typeof x === 'object') walk(x, bad, `${at}.${k}`); } };
  walk(R.ELEMENTS, FORMS.filter(f => f !== 'wall'), 'ELEMENTS'); walk(R.FORMS, PROPS, 'FORMS'); // wall 칸은 형태가 아니라 장막인가 덩이인가의 갈래다
});
test('새 속성과 새 형태는 한 줄이면 짝지어진다: 표에 더하면 나머지 모두와 그려진다', () => {
  const props = { ...W.PROPS, mud: { ...W.PROPS.water, id: 'mud', name: '진흙', of: ['water', 'earth'] } }; R.learn(props); R.FORMS.ring = { ...R.FORMS.erupt }; try { const fx = make(); for (const f of FORMS) assert.ok(cast(fx, 'mud', f).hit > 0, f); for (const p of OLD) { fx.reset(); fx.impact({ prop: p, form: 'ring', c: 1, at: v(), r: 2 }); fx.update(1 / 60); assert.ok(fx.counts().sprites > 0, p); } } finally { delete R.FORMS.ring; }
});
test('속성마다 윤곽과 움직임이 다르다: 손으로 적은 속성은 모으는 길과 그림의 짝이 겹치지 않는다', () => {
  const seen = new Map<string, string>(); for (const p of Object.keys(R.ELEMENTS)) { if (!PROPS.includes(p) || W.PROPS[p].dense || p.startsWith('dense-') || p.includes('-')) continue; const g = R.recipe(p).gather, k = `${g.way} ${g.art} ${g.art2}`; assert.ok(!seen.has(k), `${p}와 ${seen.get(k)}: ${k}`); seen.set(k, p); } assert.ok(seen.size >= 15, String(seen.size)); return `${seen.size}가지`;
});
test('게임의 난수를 쓰지 않는다: 쏘는 동안 Math.random을 부르지 않고, 같은 씨앗이면 똑같다', () => {
  const [a, b, c] = [make({ seed: 7 }), make({ seed: 7 }), make({ seed: 8 })], real = Math.random; let called = 0; Math.random = () => { called++; return real(); }; try { for (const fx of [a, b, c]) for (const p of PROPS) for (const f of FORMS) cast(fx, p, f, 0.6); } finally { Math.random = real; }
  assert.equal(called, 0); assert.deepEqual(a.layers.sprites.data, b.layers.sprites.data); assert.deepEqual(a.layers.cubes.data, b.layers.cubes.data); assert.notDeepEqual(a.layers.sprites.data, c.layers.sprites.data);
});
test('엔진을 만들 때도 게임의 난수가 밀리지 않는다', () => { const real = Math.random; let called = 0; Math.random = () => { called++; return 0.5; }; try { const fx = Vfx.make({ tier: 1, cell: 8 }); assert.equal(Vfx.make({ tier: 1, cell: 8 }), fx, '한 벌만 만든다'); } finally { Math.random = real; } assert.equal(called, 0); });
test('번쩍임은 어느 1초 안에서도 세 번을 넘지 않고, 끄면 하나도 없다', () => {
  const at: number[] = [], fx = make(), was = fx.mayFlash.bind(fx); fx.mayFlash = () => { const y = was(); if (y) at.push(fx.time); return y; }; let i = 0; run(fx, 8, () => { if (i++ % 4 === 0) fx.impact({ prop: PROPS[i % 29], form: FORMS[i % 5], c: 1, at: v(i % 7, 0.4, 9), r: 2.5 }); });
  let most = 0; for (const t of at) most = Math.max(most, at.filter(q => q >= t && q < t + 1).length); assert.ok(most <= 3 && at.length > 8, `${most}번, 모두 ${at.length}`); const off = make(); off.opts.flash = false; assert.equal(off.mayFlash(), false); return `가장 잦을 때 1초에 ${most}번`;
});
test('살짝 쏘면 멈춤·흔들림이 없고, 가득이면 있으며, 끄면 모두 0이다', () => {
  const hit = (c: number, o = {}) => { const fx = make(); Object.assign(fx.opts, o); fx.impact({ prop: 'fire', form: 'bolt', c, at: v(0, 0.4, 9), r: 2.5 }); const hold = fx.feel.hold; let shake = 0; run(fx, 0.5, () => { shake = Math.max(shake, fx.feel.shake); }); return [hold, shake]; };
  assert.deepEqual(hit(0.3), [0, 0]); const full = hit(1); assert.ok(full[0]! > 0 && full[0]! <= 0.07 && full[1]! > 0, String(full)); assert.deepEqual(hit(1, { shake: false, freeze: false }), [0, 0]);
});
test('모은 만큼 커진다: 가득 모은 것이 살짝 쏜 것보다 입자가 많고, 짙은 속성은 제 속성보다 많다', () => {
  const count = (p: string, c: number) => { const fx = make(); fx.impact({ prop: p, form: 'bolt', c, at: v(0, 0.4, 0), r: 2.6 }); fx.update(1 / 60); const q = fx.counts(); return q.sprites + q.cubes; }; const line = OLD.slice(0, 4).map(p => { const a = count(p, 0.1), b = count(p, 1); assert.ok(b > a * 1.5, `${p} ${a} ${b}`); const d = count('dense-' + p, 1); assert.ok(d > b, `짙은 ${p} ${d} ≤ ${b}`); return `${p} ${a}→${b}→짙음 ${d}`; }); return line.join(', ');
});
test('줄이는 단계마다 입자가 줄고, 넘치게 쏘아도 단계의 예산을 넘지 않는다', () => {
  const got = [0, 1, 2, 3].map(t => { const fx = make({ tier: t }); let most = 0, i = 0; run(fx, 3, () => { if (i++ % 3 === 0) fx.impact({ prop: PROPS[i % 29], form: FORMS[i % 5], c: 1, at: v(i % 5, 0.4, 9), r: 3 }); const q = fx.counts(); most = Math.max(most, q.sprites + q.cubes); }); assert.ok(sound(fx)); return most; });
  got.forEach((k, t) => { assert.ok(k <= R.TIERS[t].most * 1.05, `단계 ${t}: ${k} > ${R.TIERS[t].most}`); if (t) assert.ok(k > got[t - 1]!, got.join(' ')); }); return `한꺼번에 ${got.join(' / ')}개`;
});
test('마법의 빛은 셋까지이고, 지팡이의 자리(0번)는 건드리지 않는다', () => { const fx = make(); fx.u.uL.value[0].set(1, 2, 3, 4); for (let i = 0; i < 9; i++) fx.impact({ prop: 'lava', form: 'bolt', c: 1, at: v(i, 0.4, 9), r: 2.5 }); run(fx, 0.1); assert.deepEqual(fx.u.uL.value[0].toArray(), [1, 2, 3, 4]); assert.ok(fx.lit.length <= 3 && fx.lit.length > 0); });
test('다 끝나면 아무것도 남지 않고, 비우면 바로 비워진다', () => {
  const fx = make(); for (const p of PROPS) cast(fx, p, 'bolt'); run(fx, 26); let q = fx.counts(); assert.deepEqual([q.sprites, q.cubes, q.marks, q.calls], [0, 0, 0, 0], JSON.stringify(q)); assert.equal(fx.crafts.length + fx.acts.length + fx.trails.length + fx.arcs.length + fx.lamps.length, 0);
  cast(fx, 'fire', 'whirl'); fx.reset(); fx.update(1 / 60); q = fx.counts(); assert.deepEqual([q.sprites, q.cubes, q.marks], [0, 0, 0]);
});
test('솟음은 때가 될 때까지 기다리고, 벽은 게임이 준 폭과 높이 안에 선다', () => {
  for (const p of PROPS) { const fx = make(), half = 2.2, high = 2.6; fx.craft({ prop: p, form: 'wall', c: 1, pos: v(), vel: v(0, 0, 1), size: half, half, high, thick: 0.5, grow: () => 1 }); run(fx, 0.2); const panel = fx.layers.bodies[P.SHAPE.panel], cubes = fx.layers.cubes; let wide = 0, tall = 0;
    for (let i = 0; i < panel.was; i++) { const d = panel.data, at = i * panel.stride; wide = Math.max(wide, Math.abs(d[at]) + d[at + 3]); tall = Math.max(tall, d[at + 1] + d[at + 18]); } for (let i = 0; i < cubes.was; i++) { const d = cubes.data, at = i * cubes.stride; wide = Math.max(wide, Math.abs(d[at]) + d[at + 8] * 0.5); tall = Math.max(tall, d[at + 1] + d[at + 8] * d[at + 9] * 0.5); }
    assert.ok(wide > half * 0.85 && wide < half * 1.25, `${p}: 반폭 ${wide.toFixed(2)}`); assert.ok(tall > high * 0.8 && tall < high * 1.2, `${p}: 높이 ${tall.toFixed(2)}`); }
});
test('적의 예고 자리는 여섯까지 받고, 비우면 없어진다. 예고를 덮으면 테두리가 나온다', () => {
  const fx = make(); fx.warnings([{ x0: 1, z0: 2, r: 1.5 }, { x0: 0, z0: 0, x1: 0, z1: 9, r: 1 }]); assert.deepEqual(fx.u.uKeepR.value, [1.5, 1, 0, 0, 0, 0]); assert.deepEqual(fx.u.uKeep.value[1].toArray(), [0, 0, 0, 9]); assert.equal(fx.u.uKeepOn.value.x, 2);
  run(fx, 0.2); assert.equal(fx.layers.edges.was, 0, '덮지 않으면 게임의 예고 그대로다'); fx.impact({ prop: 'fire', form: 'erupt', c: 1, at: v(1, 0, 2), r: 2.5 }); run(fx, 0.2); assert.ok(fx.layers.edges.was > 0, '덮으면 테두리'); fx.warnings([]); fx.update(1 / 60); assert.equal(fx.u.uKeepOn.value.x, 0); assert.equal(fx.layers.edges.was, 0);
});
test('상태 효과: 게임의 상태 열 가지가 모두 몸 둘레에서 그려진다', () => { for (const k of Object.keys(R.STATUS)) { const fx = make(); run(fx, 0.8, () => fx.status(k, 3, 2, 0, 5, 0.5, 1.4, 1 / 60)); const q = fx.counts(); assert.ok(q.sprites + q.cubes > 0, k); assert.ok(sound(fx), k); } assert.ok(Object.keys(R.STATUS).length >= 10); });
test('스스로 줄이기: 느리면 2.5초 안에 내리고, 넉넉하면 천천히 올린다', () => { const g = new R.Governor(33.3); let t = 2, s = 0; while (t === 2 && s < 9) { t = g.step(45, t); s += 0.045; } assert.ok(t === 1 && s < 2.5, String(s)); s = 0; while (t === 1 && s < 60) { t = g.step(12, t); s += 0.012; } assert.ok(t === 2 && s > 3, String(s)); });
test('스스로 줄이기는 마법이 떠 있을 때만 일하고, 사람이 고른 단계를 넘지 않으며, 설정을 바꾸면 새로 잰다', () => {
  const fx = make({ tier: 2 }); fx.setTier(2); for (let i = 0; i < 200; i++) fx.pace(50); assert.equal(fx.tierAt, 2, '아무것도 없으면 그대로다');
  const heavy = (ms: number, n: number) => { for (let i = 0; i < n; i++) { if (i % 20 === 0) fx.impact({ prop: 'fire', form: 'bolt', c: 1, at: v(0, 0.4, 0), r: 2.5 }); fx.setTier(2); fx.update(1 / 60); fx.pace(ms); } };
  heavy(50, 45); assert.equal(fx.tierAt, 1, '느리면 내린다'); heavy(33.3, 600); assert.equal(fx.tierAt, 2, '30 fps를 제때 그리면 되돌린다'); heavy(16, 900); assert.equal(fx.tierAt, 2, '고른 단계를 넘지 않는다');
  heavy(50, 45); assert.equal(fx.tierAt, 1); fx.setTier(3); assert.equal(fx.tierAt, 3, '설정을 바꾸면 새로 잰다');
});
test('그림 한 장: 열여섯 모양이 네 장씩이고, 빈 칸이 없으며, 모양이 서로 다르다', () => {
  const C = 48, A = new P.Atlas(C); A.finish(); const cell = (i: number, j: number) => { const m: number[] = []; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) m.push(A.data[((j * C + y) * A.w + i * C + x) * 4 + 3] > 127 ? 1 : 0); return m; }; assert.deepEqual([A.w, A.h], [C * 16, C * 4]);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { const k = cell(i, j).reduce((s, x) => s + x, 0) / C / C; assert.ok(k > 0.01 && k < 0.9, `${i},${j}: ${k.toFixed(3)}`); }
  /* 겉모양과 안쪽 밝기를 함께 견준다 (색은 빼고): 0이면 같은 그림, 1이면 겹치는 곳이 없다 */
  const tone = (i: number) => { const m: number[] = []; for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const at = (y * A.w + i * C + x) * 4; m.push(A.data[at + 3] > 127 ? 0.25 + A.data[at] / 340 : 0); } return m; }, all = Array.from({ length: 16 }, (_, i) => tone(i)), names = Object.keys(R.ART), far: [number, string][] = [];
  for (let i = 0; i < 16; i++) for (let j = 0; j < i; j++) { let d = 0, most = 0; all[i]!.forEach((x, k) => { const y = all[j]![k]!; d += Math.abs(x - y); most += Math.max(x, y); }); far.push([d / most, `${names[j]}·${names[i]}`]); } far.sort((a, b) => a[0] - b[0]); assert.ok(far[0]![0] > 0.25, String(far[0])); return '가장 닮은 짝: ' + far.slice(0, 3).map(q => `${q[1]} 다름 ${(q[0] * 100).toFixed(0)}%`).join(', ');
});
test('시작 화면과 필드가 아틀라스를 함께 쓰고 퇴장 즉시 높이·예고·그림을 비운다', () => {
  const fx = Vfx.make({ tier: 0, cell: 8 });
  assert.ok(!Vfx.paint(8));
  assert.equal(fx.atlas.col, 1);
  fx.atlas.finish();
  assert.ok(Vfx.paint(8));
  fx.warnings([{ x0: 0, z0: 2, r: 1.5, y: -.25 }, { x0: 1, z0: 0, x1: 1, z1: 8, r: 1, y: 1.25 }]);
  assert.deepEqual(fx.u.uKeepHeight.value, [-.25, 1.25, 0, 0, 0, 0]);
  cast(fx, 'fire', 'whirl');
  fx.reset();
  assert.equal(fx.busy, false);
  assert.equal(fx.u.uBentOn.value, 0);
  assert.deepEqual(fx.u.uKeepHeight.value, Array(6).fill(0));
  assert.deepEqual(fx.u.uKeepOn.value.toArray(), [0, 0]);
  assert.ok(fx.layers.all.every((l: any) => !l.mesh.visible && !l.geo.instanceCount));
});
console.log(`모두 확인 ${n}가지`);
