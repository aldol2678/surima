/* 빙결 마법 셋(균열·빙옥·블리자드)의 규칙과 시험장 빌드: node docs/ice-spells.test.mts
   셋이 함께 지키는 것: 조준대로 서고, 같은 시드면 같은 그림이고, 얼어 보이는 곳이 판정 범위와 같고, 끝나기 전에 스스로 다 사라진다. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import ArcAim from '../src/arc-aim.ts';
import type { Aim, V3 } from '../src/arc-aim.ts';
import ArcFrost from '../src/arc-frost.ts';
import ArcScore from '../src/arc-score.ts';
import GA from '../src/arc-glacier-act.ts';
import G from '../src/arc-glacier-rules.ts';
import PA from '../src/arc-prison-act.ts';
import P from '../src/arc-prison-rules.ts';
import BA from '../src/arc-blizzard-act.ts';
import Z from '../src/arc-blizzard-rules.ts';

const ROOT = path.resolve(import.meta.dirname, '..'), GRADES = ['low', 'mid', 'high'] as const, FRAME = 1 / 60; type Grade = typeof GRADES[number];
const flat = (): number => 0, hills = (x: number, z: number): number => 1.4 * Math.sin(x * 0.11) + 1.1 * Math.cos(z * 0.09), far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
/* 서 있는 자리에서 yaw 쪽으로 dist만큼 앞을 겨눈다 */
const aim = (radius: number, hold: number, o: { yaw?: number; dist?: number; x?: number; z?: number } = {}): Aim => { const yaw = o.yaw ?? 0.7, a = ArcAim.ahead(yaw), from: V3 = { x: o.x ?? 0, y: 0, z: o.z ?? 0 }, d = o.dist ?? 14; return { from, at: { x: from.x + a.x * d, y: 0, z: from.z + a.z * d }, yaw, radius, hold }; };
type Opt = { seed?: number; grade?: Grade; ground?: (x: number, z: number) => number };
const glacier = (a: Aim, o: Opt = {}) => G.stage({ seed: o.seed ?? 1230, grade: o.grade ?? 'high', aim: a, ground: o.ground ?? flat }), prison = (a: Aim, o: Opt = {}) => P.stage({ seed: o.seed ?? 1230, grade: o.grade ?? 'high', aim: a, ground: o.ground ?? flat }), blizzard = (a: Aim, o: Opt = {}) => Z.stage({ seed: o.seed ?? 1230, grade: o.grade ?? 'high', aim: a, tip: { x: a.from.x, y: 1.35, z: a.from.z } });
/* 셋을 한 번에: 자리 잡기, 판정이 사는 구간, 여기가 언 곳인가, 몸짓 */
const ALL = [
  { name: '균열', make: glacier, r: [3, 7, 12, 20, 26], hold: [0.3, 1, 4, 8], up: (s: any): number => s.T.break0 - s.T.peak, covers: G.covers as any, act: GA as any, limits: G.LIMITS },
  { name: '빙옥', make: prison, r: [2, 3.5, 6.1, 9, 14], hold: [0.5, 1.22, 4, 8], up: (s: any): number => s.T.shatter - P.CLOSED, covers: P.covers as any, act: PA as any, limits: P.LIMITS },
  { name: '블리자드', make: blizzard, r: [1.2, 2, 3.35, 5, 6], hold: [0.4, 2.25, 5, 8], up: (s: any): number => s.T.holdEnd - s.T.surge1, covers: Z.covers as any, act: BA as any, limits: Z.LIMITS },
];

test('조준: 앞은 게임의 player.yaw와 같은 쪽이고, 두 점에서 얻은 방향이 그 앞과 맞는다. 범위를 벗어난 값은 끝으로 옮기고, 수가 아니면 받지 않는다', () => {
  const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`); near(ArcAim.ahead(0).z, -1); near(ArcAim.ahead(Math.PI / 2).x, -1); near(ArcAim.rightOf(ArcAim.ahead(0)).x, 1);
  for (let i = 0; i < 16; i++) { const yaw = i / 16 * Math.PI * 2 - 3, a = aim(5, 1, { yaw }), b = ArcAim.ahead(ArcAim.toward(a.from, a.at)), c = ArcAim.ahead(yaw); near(b.x, c.x); near(b.z, c.z); }
  for (const q of ALL) { const small = q.make(aim(0.01, 0.001)) as any, big = q.make(aim(999, 999)) as any; near(q.up(small), q.limits.hold[0]); near(q.up(big), q.limits.hold[1]); const size = (s: any): number => s.radius ?? s.R ?? s.L.far; near(size(small), q.limits.radius[0]); near(size(big), q.limits.radius[1]); for (const bad of [{ yaw: NaN }, { radius: Infinity }, { hold: NaN }, { at: { x: NaN, y: 0, z: 0 } }]) assert.throws(() => q.make({ ...aim(5, 1), ...bad }), /수가 아닌/); }
});
test('같은 시드, 같은 조준이면 글자 하나 다르지 않은 같은 결과다. 시드나 품질을 바꿔도 판정의 자리와 시각은 같다', () => {
  for (const q of ALL) for (const ground of [flat, hills]) {
    const a = aim(q.r[2]!, q.hold[1]!, { x: 31, z: -12 }), at = (s: any): boolean[] => { const out: boolean[] = []; for (let x = -34; x <= 34; x += 1.7) for (let z = -34; z <= 34; z += 1.7) out.push(q.covers(s, a.at.x + x, a.at.z + z)); return out; }, first = q.make(a, { ground }) as any, hit = at(first); assert.ok(hit.includes(true) && hit.includes(false));
    for (const grade of GRADES) { assert.equal(JSON.stringify(q.make(a, { grade, ground })), JSON.stringify(q.make(a, { grade, ground })), q.name); for (const seed of [1, 77, 2147483646]) { const s = q.make(a, { grade, seed, ground }) as any; assert.deepEqual(at(s), hit, `${q.name} 판정이 시드나 품질을 탄다`); assert.deepEqual(s.T, first.T); } }
    if (q.name !== '블리자드') assert.notEqual(JSON.stringify(q.make(a, { seed: 1 })), JSON.stringify(q.make(a, { seed: 2 })), '시드가 그림을 바꾼다');
  }
});
test('판정이 사는 시간: hold만큼 서 있고, 그 앞의 시각은 그대로이며 뒤는 통째로 밀린다. 악보의 신호는 늘 시각 순서다', () => {
  for (const q of ALL) { const base = q.make(aim(q.r[2]!, q.hold[1]!)) as any; for (const hold of q.hold) for (const seed of [3, 1230]) {
    const s = q.make(aim(q.r[2]!, hold), { seed }) as any, by = hold - q.up(base); assert.ok(Math.abs(q.up(s) - hold) < 1e-9, `${q.name} ${hold}`); assert.ok(Math.abs(s.score.length - base.score.length - by) < 1e-9); const cues: { t: number; name: string }[] = s.score.cues; assert.ok(cues.every((c, i) => c.t >= 0 && c.t <= s.score.length + 1e-9 && (!i || c.t >= cues[i - 1]!.t)), q.name);
    const p = ArcScore.play(s.score), got: string[] = []; for (let i = 0; i < 5000 && p.live; i++) got.push(...p.step(1 / 47).map((c: any) => c.name)); assert.equal(p.state, 'done'); assert.deepEqual(got, cues.map(c => c.name)); const half = ArcScore.play(s.score); while (half.t < 2) half.step(FRAME); half.cut(); assert.equal(half.waiting, 0); assert.equal(half.step(1).length, 0, '중간에 끊으면 남은 신호가 없다');
  } }
});
test('균열: 서리는 자라는 동안에도 녹는 동안에도 판정 원을 넘지 않고, 서 있는 동안은 판정 원과 같다. 균열과 풀 위 결정도 그 안에 든다', () => {
  for (const r of ALL[0]!.r) for (const dist of [2, 7, 14, 40]) for (const hold of [0.3, 4]) for (const seed of [1, 1230]) {
    const s = glacier(aim(r, hold, { dist, yaw: seed }), { seed, ground: hills }); let full = 0;
    for (let t = 0; t <= s.T.end; t += FRAME) { const m = G.tau(t), f = G.frost(s, m); if (!f) continue; assert.ok(Math.hypot(f.x - s.eruption.x, f.z - s.eruption.z) + f.r <= s.radius + 1e-6, `${r}m ${t.toFixed(2)}초에 판정 밖이 언다`); if (m > G.T.peak && m < s.T.melt) { assert.ok(Math.abs(f.r - s.radius) < 1e-6 && f.k === 1 && Math.hypot(f.x - s.eruption.x, f.z - s.eruption.z) < 1e-6); full++; } }
    assert.ok(full * FRAME > hold, '판정이 사는 동안 내내 얼어 있다'); const ice = s.crystals.filter(c => c.kind === 2); assert.ok(ice.length >= 28 && ice.every(c => G.covers(s, c.base.x, c.base.z))); assert.ok(Math.max(...ice.map(c => far(c.base, s.eruption))) > s.radius * 0.85, '가장자리까지 돋는다');
    for (const c of s.cracks) for (const p of c.pts) if (dist < r) assert.ok(far(p, s.eruption) <= s.radius * 1.12 + 0.5, `${r}m 균열이 ${(far(p, s.eruption) - s.radius).toFixed(1)}m 나간다`);
    for (let i = 0; i < 40; i++) { const a = i * 2.4, d = s.radius * Math.sqrt(i / 40), x = s.eruption.x + Math.cos(a) * d, z = s.eruption.z + Math.sin(a) * d, t = G.frostArrival(s, x, z), f = (m: number): number => { const q = G.frost(s, m); return q ? q.r - Math.hypot(x - q.x, z - q.z) : -1; }; assert.ok(f(t + 0.004) > -0.15 && f(t - 0.03) < 0.15, '닿는 때가 테두리와 맞는다'); }
  }
});
test('빙옥: 여섯 창이 판정 원의 둘레에 박히고, 결정면은 그 안쪽에 선다. 멀리 겨눠도 크기와 자리가 그대로다', () => {
  for (const r of ALL[1]!.r) for (const dist of [3, 9, 24, 42, 80]) for (const grade of GRADES) {
    const s = prison(aim(r, 1.22, { dist }), { grade, ground: hills }); assert.equal(s.R, r); assert.ok(far(s.target, aim(r, 1, { dist }).at) < 1e-9, '겨눈 자리에 선다'); assert.equal(s.spears.length, 6); assert.equal(s.panes.length, 12); assert.equal(s.chains.length, 9);
    for (const q of s.spears) assert.ok(Math.abs(far(q.at, s.target) - r) < r * 0.02, '창이 테두리에 박힌다'); for (const q of s.panes) for (const c of [q.a0, q.a1, q.t0, q.t1]) assert.ok(P.covers(s, c.x, c.z)); const last = Math.max(...s.panes.map(q => q.open + q.rise)); assert.ok(Math.abs(last - P.CLOSED) < 1e-9 && s.T.shatter > last, '다 닫힌 뒤부터 판정이 산다');
  }
});
test('블리자드: 판정은 시전 방향으로 벌어지는 나팔꼴이다. 방향을 돌리면 함께 돌고, 뻗는 동안에는 정면이 닿은 데까지만 맞는다', () => {
  for (const r of ALL[2]!.r) for (const dist of [6, 15, 30]) for (const yaw of [0, 1.1, -2.4, Math.PI]) {
    const s = blizzard(aim(r, 2.25, { dist, yaw, x: 5, z: 9 })), at = (u: number, w: number, t?: number): boolean => { const d = u * s.L.road; return Z.covers(s, s.from.x + s.ahead.x * d + s.right.x * w, s.from.z + s.ahead.z * d + s.right.z * w, t); }; assert.ok(Math.abs(s.L.road - dist) < 1e-9);
    for (const u of [0.05, 0.3, 0.6, 0.99]) { const h = Z.halfWidth(s, u); assert.ok(at(u, h * 0.98) && at(u, -h * 0.98) && !at(u, h * 1.02) && !at(u, -h * 1.02), `${r}m ${u}`); assert.ok(!at(u, 0, Z.reached(u) - 0.02) && at(u, 0, Z.reached(u) + 0.02), '정면이 닿은 뒤에 맞는다'); } assert.ok(Z.halfWidth(s, 0) < Z.halfWidth(s, 0.5) && Z.halfWidth(s, 0.5) < Z.halfWidth(s, 1)); assert.equal(Z.halfWidth(s, 1), r); assert.ok(!at(-0.02, 0) && !at(1.02, 0));
  }
  /* 규칙·땅의 서리·얼음 길이 같은 나팔꼴을 쓴다: 너비의 식이 세 곳에서 같아야 보이는 길과 맞는 길이 같다 */
  const bend = 'pow(clamp(s / '; for (const [f, text] of [['arc-frost.ts', 'uFrostWay.z, 0.0, 1.0), 0.72)'], ['shaders/arc-road.glsl', 'uRoad.x, 0.0, 1.0), 0.72)']] as const) assert.ok(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').includes(bend + text), f); assert.match(fs.readFileSync(path.join(ROOT, 'src/arc-blizzard-rules.ts'), 'utf8'), /Math\.pow\(clamp\(u, 0, 1\), 0\.72\)/);
  const edge = (f: string): string => /ROAD_EDGE\s*=?\s*([\d.]+)/.exec(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'))![1]!; assert.equal(edge('arc-blizzard.ts'), edge('shaders/arc-road.glsl'));
});
test('끝: 마지막 한 프레임 앞에서 서리·얼음 길·남은 조각·몸짓·울림이 모두 사라져 있다. 뚝 끊기는 것이 없다', () => {
  for (const hold of [0.5, 1.2, 4, 8]) for (const seed of [1, 9, 1230]) {
    const g = glacier(aim(12, hold), { seed }), p = prison(aim(6.1, hold), { seed }), b = blizzard(aim(3.35, hold), { seed });
    const f = G.frost(g, G.tau(g.T.end - FRAME)); assert.ok(!f || f.k * f.r < 0.02, `균열의 서리가 ${f?.r} 남는다`); const m = G.tau(g.T.end); for (const c of g.crystals) if (c.kind === 2) assert.ok(c.melt <= m - 0.4 && c.melt > c.delay, '풀 위 결정이 녹을 틈'); for (const d of g.sparks) if (d.tw === 1) assert.ok(d.t0 + d.life < m && d.life > 0);
    for (const late of [0, 0.5, 1]) assert.equal(P.thaw(p, p.T.end - FRAME * 2, late), 1); assert.equal(P.thaw(p, p.T.melt - 0.01), 0); assert.ok(Z.linger(b, b.T.end - FRAME) < 1e-6 && Z.linger(b, b.T.roadOut0) === 1 && Z.gale(b, b.T.spent + 0.01) === 0 && Z.storm(b, b.T.day1) === 0);
    for (const [s, A] of [[g, GA], [p, PA], [b, BA]] as [any, any][]) { let was: number[] | null = null; for (let t = 0; t < s.T.end; t += 1 / 240) { const a = A.act(s, t), now = [a.hold, ...a.hand, ...a.staff, a.brace, a.charge, a.up]; assert.ok([...now, a.lean, a.gust, a.sway].every(Number.isFinite)); if (was) assert.ok(now.every((v, i) => Math.abs(v - was![i]!) < 0.13), `${t.toFixed(3)}초에 몸이 튄다`); was = now; const j = A.jolt(s, t); assert.ok(Math.max(Math.abs(j.pitch), Math.abs(j.yaw), Math.abs(j.roll)) < Math.PI / 100, '흔들림은 2도를 넘지 않는다'); }
      const a = A.act(s, s.T.end - FRAME), j = A.jolt(s, s.T.end - FRAME); assert.ok(a.hold < 0.01 && a.brace < 0.01 && Math.abs(a.lean) < 0.02 && Math.abs(a.gust) < 0.1 && Math.abs(a.sway) < 0.1, JSON.stringify(a)); assert.ok(Math.max(Math.abs(j.pitch), Math.abs(j.yaw), Math.abs(j.roll), Math.abs(j.back)) < 1e-4); }
  }
});
test('빙결의 코드는 화면도 플레이어도 묻지 않는다: 조준과 땅의 높이만 받는다. 시연 구도는 시험장에만 있다', () => {
  for (const k of ['glacier', 'prison', 'blizzard']) for (const f of [`arc-${k}.ts`, `arc-${k}-rules.ts`, `arc-${k}-act.ts`]) { const code = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); assert.ok(!/\b(player|camera|canvas|innerWidth|innerHeight|IS_TOUCH|FieldView|document|window|Math\.random|performance|Date)\b/.test(code), `${f}: ${/\b(player|camera|canvas|innerWidth|innerHeight|IS_TOUCH|FieldView|document|window|Math\.random|performance|Date)\b/.exec(code)?.[0]}`); }
});
test('땅의 서리: 본편 원문(src/field-land.ts)에 덧댈 자리가 셋 다 딱 하나씩 있고, 덧댄 글자의 괄호가 맞는다. 자리가 어긋나면 덧대지 않는다', () => {
  const parts = fs.readFileSync(path.join(ROOT, 'src/field-land.ts'), 'utf8').split('`'); assert.deepEqual(ArcFrost.PATCHES.map(p => p.name), ['grass', 'petal', 'ground']);
  for (const p of ArcFrost.PATCHES) { const at = parts.filter(s => p.find.every(f => s.includes(f))); assert.equal(at.length, 1, `${p.name}의 재질이 하나가 아니다`); const text = ArcFrost.apply(p, at[0]!); assert.ok(text, `${p.name}: 덧댈 자리를 찾지 못했다`); const count = (s: string, c: string): number => s.split(c).length; for (const [a, b] of ['{}', '()']) assert.equal(count(text!, a!) - count(at[0]!, a!), count(text!, b!) - count(at[0]!, b!), p.name); assert.ok(text!.includes('uniform vec4 uFrost, uFrostWay;')); assert.equal(ArcFrost.apply(p, at[0]!.replace(p.put.at(-1)![0], '')), null); assert.equal(ArcFrost.apply(p, at[0]! + at[0]!), null); }
});
test('적의 예고: 비켜 주는 자리의 수가 게임과 같고, 적과 겹쳐 놓이는 그림은 모두 비켜 준다', () => {
  const keep = (f: string): string => /\bKEEP = (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'))![1]!; assert.equal(keep('arc-warn.ts'), keep('vfx-parts.ts'));
  for (const f of ['arc-road', 'arc-ice', 'arc-swirl', 'prison-sheet', 'prison-pane', 'prison-crystal', 'glacier-crack', 'glacier-ice', 'glacier-shard', 'glacier-mist', 'glacier-glow']) assert.match(fs.readFileSync(path.join(ROOT, `src/shaders/${f}.glsl`), 'utf8'), /\b(onWarn|seeWarn)\(/, f);
  /* 예고를 묻는 셰이더는 앞에 fx-warn.glsl을 달아야 엮인다. 여러 도구 상자가 함께 쓰는 것을 고칠 때 하나를 빠뜨리지 않게 */
  let used = 0; for (const f of fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^arc-.*kit\.ts$/.test(f))) { const kit = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), all = kit.includes('ArcWarn.GLSL + source'); for (const [, name, file] of kit.matchAll(/^import (\w+) from '\.\/shaders\/([\w-]+\.glsl)';/gm)) { if (!/\b(onWarn|seeWarn)\(/.test(fs.readFileSync(path.join(ROOT, 'src/shaders', file!), 'utf8'))) continue; used++; const at = [...kit.matchAll(new RegExp(`(.{0,16})\\b${name}\\b(?= *[,)])`, 'g'))].map(m => m[1]!); assert.ok(all || (at.length > 0 && at.every(s => s.endsWith('ArcWarn.GLSL + '))), `${f}: ${file}`); } } assert.ok(used >= 17, String(used));
});
test('시험장 셋: 본편 파일은 바이트가 같고, 전용 스크립트만 더해진다. 본편에는 빙결의 코드가 없다', async () => {
  const game = fs.readFileSync(path.join(ROOT, 'index.html')); for (const [k, name] of [['glacier', 'GlacierLab'], ['prison', 'PrisonLab'], ['blizzard', 'BlizzardLab']]) {
    const { build } = await import(`../lab/ice-${k}/tools/build.mts`), dir = fs.mkdtempSync(path.join(os.tmpdir(), `ice-${k}-`)); try { const files = Object.keys(build(dir)); assert.ok(game.equals(fs.readFileSync(path.join(dir, 'index.html')))); assert.ok(!game.toString('utf8').includes(name!) && !game.toString('utf8').includes('uFrostWay')); const js = files.filter(f => /^vfx\/[^/]+\.js$/.test(f)); assert.equal(js.length, 1); assert.deepEqual(files.filter(f => /\.(png|jpe?g|webp|glb)$/.test(f)), []); const text = fs.readFileSync(path.join(dir, js[0]!), 'utf8'); new Function(text); assert.ok(text.includes(`globalThis.${name}`) && text.length < 400_000, `${k} ${text.length}`); assert.ok(fs.readFileSync(path.join(dir, 'vfx/index.html'), 'utf8').includes(js[0]!.slice(4))); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});
