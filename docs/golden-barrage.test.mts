/* 황금 마법진 집중 포격의 규칙과 시험장 빌드: node docs/golden-barrage.test.mts */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Act from '../src/arc-barrage-act.ts';
import R from '../src/arc-barrage-rules.ts';
import type { Grade, Stage, V3, View } from '../src/arc-barrage-rules.ts';
import Inlay from '../src/arc-inlay.ts';
import S from '../src/arc-score.ts';
import { build, bundle } from '../lab/golden-barrage/tools/build.mts';

const ROOT = path.resolve(import.meta.dirname, '..'), GRADES: Grade[] = ['low', 'mid', 'high'], PC = { fov: 50, aspect: 16 / 9 }, PHONE = { fov: 78, aspect: 390 / 844 };
const make = (grade: Grade, o: { seed?: number; dist?: number; view?: { fov: number; aspect: number }; ground?: (x: number, z: number) => number; wall?: (a: V3, b: V3) => number } = {}): Stage => {
  const dist = o.dist ?? 24, ground = o.ground ?? (() => 0), at = { x: 0, z: 0 }, v: View = { ...(o.view ?? PC), pitch: -0.09, eye: { x: 0, y: ground(0, -4.6) + 2.6, z: -4.6 } };
  return R.stage({ seed: o.seed ?? 1230, grade, from: { x: at.x, y: ground(0, 0) + 1.35, z: at.z }, target: { x: 0, y: ground(0, dist), z: dist }, view: v, ground, ...(o.wall ? { wall: o.wall } : {}) });
};

test('악보: 신호는 시각 순서로 한 번씩만 나온다. 프레임이 들쭉날쭉해도 같다', () => {
  const score = make('high').score, run = (step: () => number): string[] => { const p = S.play(score), got: string[] = []; for (let i = 0; i < 5000 && p.live; i++) got.push(...p.step(step()).map(c => `${c.name}${c.i}`)); assert.equal(p.state, 'done'); assert.equal(p.waiting, 0); return got; };
  const want = score.cues.map(c => `${c.name}${c.i}`), dice = S.rng(5); assert.ok(score.cues.every((c, i, a) => !i || c.t >= a[i - 1]!.t)); assert.deepEqual(run(() => 1 / 60), want); assert.deepEqual(run(() => 1 / 24), want); assert.deepEqual(run(() => dice() * 0.09), want);
});
test('악보: 탭을 오래 떠났다 와도 한 프레임에 0.1초만 나아간다. 밀린 포격을 한꺼번에 쏘지 않는다', () => {
  const p = S.play(make('high').score); while (p.t < 1.9) p.step(1 / 60); const t = p.t, got = p.step(30); assert.ok(p.t - t <= S.STRIDE + 1e-9); assert.ok(got.filter(c => c.name === 'fire').length <= 2);
});
test('악보: 멈춤은 시간을 쌓지 않고, 중단하면 남은 신호가 다시는 나오지 않는다', () => {
  const p = S.play(make('mid').score); while (p.t < 2) p.step(1 / 60); p.held = true; const t = p.t; for (let i = 0; i < 100; i++) assert.equal(p.step(1 / 60).length, 0); assert.equal(p.t, t); p.held = false; p.step(0); assert.equal(p.t, t); assert.ok(p.waiting > 0);
  p.cut(); assert.equal(p.waiting, 0); assert.equal(p.live, false); for (let i = 0; i < 400; i++) assert.equal(p.step(1 / 60).length, 0); p.seek(3); assert.equal(p.state, 'cut');
});
test('장면의 시각: 큰 문양 1.20초, 부채 1.85초, 응축 4.20초, 최종 4.55초, 하늘이 밝아지는 때 6.30초, 여운의 끝 6.90초, 늦은 불티의 끝 8.40초', () => {
  const s = make('high').score; assert.equal(s.length, 8.4); assert.equal(R.T.day, 6.3); assert.deepEqual([s.spans.fade, s.spans.embers], [[5.05, 6.9], [6.9, 8.4]]); assert.ok(R.T.end - R.T.rest >= 1 && R.T.end - R.T.rest <= 2, '불티만 1~2초 더'); assert.deepEqual([s.spans.seal![1], s.spans.fan![1], s.spans.volley![1], s.spans.gather![1], s.spans.final![1]], [1.2, 1.85, 4.2, 4.55, 5.05]); assert.equal(s.cues.filter(c => c.name === 'final').length, 1); assert.equal(s.cues.filter(c => c.name === 'quake').length, 1);
});
test('품질 상한: 보조 문양 6/16/32, 한꺼번에 보이는 광선 4/12/24, 입자 100/400/1200. 세 차례의 포격은 어느 품질에서나 남는다', () => {
  const cap = { low: [6, 4], mid: [16, 12], high: [32, 24] };
  for (const grade of GRADES) for (const view of [PC, PHONE]) for (const dist of [9, 24, 42]) for (let seed = 1; seed <= 12; seed++) {
    const s = make(grade, { seed, dist, view }); assert.equal(s.gates.length, R.GRADES[grade].gates); assert.ok(R.GRADES[grade].motes <= { low: 100, mid: 400, high: 1200 }[grade]); assert.ok(s.gates.length <= cap[grade][0]!); let most = 0; for (let t = 0; t < 5.8; t += 1 / 120) most = Math.max(most, R.flying(s, t)); assert.ok(most <= cap[grade][1]!, `${grade} ${most}`); assert.deepEqual([...new Set(s.shots.map(q => q.volley))], [0, 1, 2]);
    assert.ok(s.shots.filter(q => q.volley === 0).every(q => s.gates[q.gate]!.side < 0)); assert.ok(s.shots.filter(q => q.volley === 1).every(q => s.gates[q.gate]!.side > 0)); assert.ok(s.shots.every(q => R.leaves(q) + R.T.beam < R.T.fire), '최종 일격 전에 모두 그친다'); assert.ok(s.gates.every(g => g.open >= R.T.seal && g.open + 0.36 <= R.T.fan + 0.2));
  }
});
test('한 달: 작은 달은 왼쪽 끝의 초승에서 차올라 오른쪽 끝에서 기울고, 쏘기 전에 다 쌓인다', () => {
  for (const grade of GRADES) for (const view of [PC, PHONE]) {
    const s = make(grade, { view }), across = (g: Stage['gates'][number]): number => (g.at.x - s.target.x) * s.right.x + (g.at.z - s.target.z) * s.right.z, L = s.gates.filter(g => g.side < 0), Q = s.gates.filter(g => g.side > 0).reverse(), row = [...L, ...Q].map(g => g.turn); assert.ok(L.every(g => across(g) < 0) && Q.every(g => across(g) > 0)); assert.ok(row.every((v, i) => v > 0 && v < 1 && (!i || v > row[i - 1]!)), row.join()); L.forEach((g, i) => assert.ok(Math.abs(g.turn + Q[Q.length - 1 - i]!.turn - 1) < 1e-9, '좌우가 짝이다'));
    for (const q of s.shots) assert.ok(R.leaves(q) >= s.gates[q.gate]!.open + 0.4, `${grade} 덜 쌓인 달이 쏜다`);
  }
});
test('성벽: 첫 차례는 왼쪽, 둘째는 오른쪽 반원을 세우고 마지막이 안쪽을 조인다. 앞은 낮고 뒤는 높아 표적을 가리지 않는다', () => {
  for (const grade of GRADES) for (const dist of [9, 24, 42]) for (let seed = 1; seed <= 12; seed++) {
    const s = make(grade, { seed, dist }), at = (q: Stage['shots'][number]): [number, number, number] => { const x = q.hit.x - s.target.x, z = q.hit.z - s.target.z; return [x * s.right.x + z * s.right.z, x * s.ahead.x + z * s.ahead.z, Math.hypot(x, z) / s.k]; }, mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
    for (const q of s.shots) { const [x, , d] = at(q); if (q.volley === 0) assert.ok(x < 0); if (q.volley === 1) assert.ok(x > 0); assert.ok(d > 2.5 && d < 6, `표적의 자리는 비운다 ${d}`); if (at(q)[1] < -1.5 * s.k) assert.ok(q.high < (Math.abs(x) < 1.2 * s.k ? 1.1 : 2.1) * s.k, `앞은 낮다 ${q.high}`); }
    const out = s.shots.filter(q => q.volley < 2), back = out.filter(q => at(q)[1] > 1.5 * s.k), front = out.filter(q => at(q)[1] < -1.5 * s.k); assert.ok(back.length && front.length && mean(back.map(q => q.high)) > 1.5 * mean(front.map(q => q.high))); assert.ok(mean(s.shots.filter(q => q.volley === 2).map(q => at(q)[2])) < mean(out.map(q => at(q)[2])));
  }
});
test('파동: 가른 뒤에 한 번만 밖으로 번지고, 물마루가 닿는 때는 그 자리의 역이다', () => {
  for (const k of [0.55, 1, 1.25]) { assert.equal(R.crest(R.T.fire, k), 0); let was = 0; for (let t = R.T.fire; t <= R.T.end; t += 1 / 60) { const r = R.crest(t, k); assert.ok(r >= was); was = r; } for (const d of [1.5, 5, 9, 14]) { const t = R.reached(d * k, k); assert.ok(t > R.T.fire && t < R.T.end - 0.3, `${d}m ${t}`); assert.ok(Math.abs(R.crest(t, k) - d * k) < 1e-6); } }
});
test('몸짓: 갈라지기 직전에 웅크리고 갈라지는 순간 치켜든다. 폭풍은 한 박자 늦게 닿고, 갑자기 튀거나 끝에 남는 것이 없다', () => {
  const s = make('high'), F = R.T.fire, at = (t: number): ReturnType<typeof Act.act> => Act.act(s, t), low = at(F - 0.08), high = at(F + 0.25); assert.ok(high.hand[1] > low.hand[1] + 0.5 && high.staff[1] > 0.95); assert.ok(low.lean > 0.05 && at(F + Act.REACH + 0.12).lean < -0.08, '앞으로 웅크렸다가 뒤로 밀린다'); assert.ok(at(F).gust <= 0 && at(F + Act.REACH + 0.06).gust > 8);
  const flat = (t: number): number[] => { const a = at(t); return [a.hold, ...a.hand, ...a.staff, a.brace, a.charge, a.up, a.lean]; }; let was = flat(0); for (let t = 0; t < R.T.end; t += 1 / 240) { const now = flat(t); assert.ok(now.every(Number.isFinite)); now.forEach((v, i) => assert.ok(Math.abs(v - was[i]!) < 0.13, `${t.toFixed(2)}초에 ${i}번째 값이 ${(v - was[i]!).toFixed(2)} 튄다`)); was = now; }
  for (const t of [0, R.T.rest - 0.3, R.T.rest, R.T.end]) { const a = at(t); assert.deepEqual([a.hold, a.brace], [0, 0]); assert.ok(Math.abs(a.gust) < 0.05 && Math.abs(a.sway) < 0.05 && Math.abs(a.lean) < 0.01, `${t}초에 바람이 남는다`); }
});
test('울림: 포격은 거의 느껴지지 않을 만큼, 가르는 순간은 1도 안쪽으로 한 번 흔들리고 1초 남짓에 멎는다. 가르기 직전에는 숨을 죽인다', () => {
  for (const grade of GRADES) for (const dist of [9, 24, 42]) { const s = make(grade, { dist }), size = (t: number): number => { const j = Act.jolt(s, t); return Math.max(Math.abs(j.pitch), Math.abs(j.yaw), Math.abs(j.roll)); }; let shots = 0, last = 0; for (let t = 0; t < R.T.fire; t += 1 / 240) shots = Math.max(shots, size(t)); for (let t = R.T.fire; t < R.T.end; t += 1 / 240) last = Math.max(last, size(t));
    assert.ok(shots > 0 && shots < 0.004, `${grade} ${dist} 포격 ${shots}`); assert.ok(last > 0.004 && last < Math.PI / 180, `${grade} ${dist} 최종 ${last}`); assert.ok(size(R.T.fire - 0.1) < 0.0004); for (const t of [0, 1.5, R.T.fire + 1.3, R.T.end]) assert.deepEqual(Act.jolt(s, t), { pitch: 0, yaw: 0, roll: 0, back: 0 }); }
});
test('땅: 빛살마다 작은 구덩이, 가르는 순간 깊이 5 m가 넘는 큰 구덩이가 남는다. 한 프레임에 하나씩 파고, 파동보다 늦지 않으며, 시전자의 발밑은 파지 않는다', () => {
  for (const grade of GRADES) for (const dist of [9, 16, 24, 42]) { const s = make(grade, { dist }), k = s.k, { r } = R.pit(k), c = s.target, big = s.scars.filter(q => q.t > R.T.fire), small = s.scars.filter(q => q.t < R.T.fire);
    assert.equal(small.length, s.shots.filter(q => !q.wall).length); assert.deepEqual(small.map(q => q.t).sort(), s.shots.map(R.lands).sort()); for (const q of small) for (const d of q.digs) assert.ok(d.most <= 1.25, '빛살의 자국은 보통 주문의 한도 안이다');
    let low = 99; for (let x = -1; x <= 1; x += 0.5) for (let z = -1; z <= 1; z += 0.5) low = Math.min(low, R.sunk(s.scars, c.x + x, c.z + z)); assert.ok(low >= 5.7, `${grade} ${dist}m 깊이 ${low}`); /* 물리 코어가 거칠게 하는 몫(10%)을 빼고도 5 m */ assert.ok(big.every(q => q.digs.every(d => d.deep <= 4 && d.most <= 8)), '코어가 받는 값 안');
    const ts = big.map(q => q.t).sort((x, y) => x - y); assert.ok(ts.every((t, i) => !i || t - ts[i - 1]! >= 1 / 60), '한 프레임에 몰리지 않는다'); assert.ok(ts[0]! - R.T.fire < 0.1 && ts.at(-1)! < R.T.spent + 0.1); for (const q of big) if (q.digs[0]!.deep > 1.3) assert.ok(q.t <= R.reached(r * 0.95, k), '파동이 지나기 전에 꺼진다');
    assert.equal(R.sunk(s.scars, s.from.x, s.from.z), 0); assert.ok(R.sunk(s.scars, c.x + 1.6 * r, c.z) === 0); }
  assert.equal(make('high', { wall: () => 0.5 }).scars.filter(q => q.t < R.T.fire).length, 0, '벽에 막힌 빛살은 땅을 파지 않는다');
});
test('무늬: 룬 스물두 자가 저마다 다르고, 언제 구워도 같다. 달의 모습은 그믐에서 보름까지 차오른다', () => {
  const a = Inlay.bake(), b = Inlay.bake(); assert.deepEqual(a.px, b.px); const N = Inlay.N, tile = (n: number): string => { let s = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s += a.px[(((n / Inlay.COLS | 0) * N + y) * a.w + n % Inlay.COLS * N + x) * 4]! > 127 ? '#' : '.'; return s; }, runes = Inlay.NAMES.map((_, i) => tile(Inlay.TILE.rune + i)); assert.equal(runes.length, 22); assert.equal(new Set(runes).size, 22); assert.ok(runes.every(r => r.split('#').length > 12), '빈 글자가 없다');
  const lit = (turn: number): number => { let n = 0; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (Inlay.phase(9, turn, x, y)) n++; return n; }, rise = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map(lit); assert.ok(rise.every((v, i) => !i || v > rise[i - 1]!), rise.join()); assert.ok(Math.abs(lit(0.25) - lit(0.75)) < 20);
});
test('같은 시드는 언제나 같은 자리와 시각이다. 시드가 다르면 다르다', () => { for (const g of GRADES) { assert.deepEqual(make(g, { seed: 7 }), make(g, { seed: 7 })); assert.notDeepEqual(make(g, { seed: 7 }).shots, make(g, { seed: 8 }).shots); } });
test('구도: 큰 문양과 포문이 시전하는 순간의 화면 안에 있고, 표적의 앞을 가리지 않는다', () => {
  for (const [name, view] of [['PC', PC], ['폰', PHONE]] as const) for (const grade of GRADES) for (const dist of [14, 24, 36]) {
    const s = make(grade, { dist, view }), tan = Math.tan(view.fov * Math.PI / 360), side = tan * view.aspect, seen = (p: V3): [number, number] => { const D = p.z + 4.6, y = Math.tan(Math.atan2(p.y - 2.6, D) + 0.09); return [Math.abs(p.x) / D / side, y / tan]; };
    for (const g of s.gates) { const [x, y] = seen(g.at); assert.ok(x < 1.02 && y < 1.05, `${name} ${grade} ${dist} 포문이 화면을 벗어남 ${x.toFixed(2)}, ${y.toFixed(2)}`); assert.ok(x > 0.2, `${name} 가운데를 비운다 ${x.toFixed(2)}`); }
    const R0 = 1.15 * s.seal.r /* 네모 틀의 모서리까지 */, top = seen({ x: 0, y: s.seal.at.y + R0, z: s.seal.at.z })[1], wide = seen({ x: R0, y: s.seal.at.y, z: s.seal.at.z })[0]; assert.ok(top < 1.06, `${name} ${grade} ${dist} 큰 문양의 위 ${top.toFixed(2)}`); assert.ok(wide < 0.9, `${name} 큰 문양의 옆 ${wide.toFixed(2)}`); assert.ok(s.seal.at.y - R0 > 0, '땅에 묻히지 않는다');
  }
});
test('경사와 엄폐: 포문은 땅 위에 뜨고, 착탄은 땅 높이를 따른다. 막히면 벽에서 멈춘다', () => {
  const slope = (x: number, z: number): number => 0.35 * z + 0.2 * x, s = make('high', { ground: slope }); for (const g of s.gates) assert.ok(g.at.y - g.r * 0.85 > slope(g.at.x, g.at.z)); for (const q of s.shots) assert.ok(Math.abs(q.hit.y - slope(q.hit.x, q.hit.z)) < 1e-9 && !q.wall);
  const blocked = make('high', { wall: () => 0.5 }); for (const q of blocked.shots) { const a = blocked.gates[q.gate]!.at; assert.ok(q.wall); assert.ok(Math.hypot(q.hit.x - a.x, q.hit.z - a.z) < 14); assert.ok(q.hit.y > 0); }
});
test('적의 예고: 비켜 주는 자리의 수가 게임과 같고, 화면에 얹는 그림은 모두 비켜 준다', () => {
  const read = (f: string): string => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), keep = (f: string): string => /\bKEEP = (\d+)/.exec(read(f))![1]!; assert.equal(keep('arc-warn.ts'), keep('vfx-parts.ts'));
  for (const f of ['sheet', 'halo', 'brick', 'beam', 'flare', 'mote']) assert.match(read(`shaders/arc-${f}.glsl`), /\b(onWarn|seeWarn)\(/, f); assert.match(read('arc-host.ts'), /onWarn\(/, '어둠');
});
test('시험장 빌드: 본편은 바이트까지 같고, 시험장의 코드와 자산은 vfx 폴더에만 있다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-')); try {
    const files = build(dir), game = fs.readFileSync(path.join(ROOT, 'index.html')), html = fs.readFileSync(path.join(dir, 'vfx/index.html'), 'utf8'); assert.ok(game.equals(fs.readFileSync(path.join(dir, 'index.html')))); assert.ok(Object.keys(files).every(f => f === 'index.html' || f.startsWith('music/') || f.startsWith('vfx/'))); assert.deepEqual(Object.keys(files).filter(f => /^vfx\/[^/]+$/.test(f)).map(f => f.replace(/-[0-9a-f]{10}/, '')).sort(), ['vfx/arc.js', 'vfx/index.html'], '받을 것은 스크립트 하나뿐이다');
    const songs = fs.readdirSync(path.join(ROOT, 'music')); for (const to of ['music', 'vfx/music']) { assert.deepEqual(fs.readdirSync(path.join(dir, to)), songs); for (const f of songs) assert.ok(fs.readFileSync(path.join(ROOT, 'music', f)).equals(fs.readFileSync(path.join(dir, to, f))), `${to}/${f}`); }
    for (const word of ['GoldenLab', 'arc-door', 'uInlay', 'surima:golden-barrage']) assert.ok(!game.includes(word), `본편에 ${word}`); assert.ok(html.includes("'surima:golden-barrage:'")); assert.ok(html.includes('noindex')); assert.equal(html.length - game.toString('utf8').length < 9000, true); const js = Object.keys(files).find(f => /^vfx\/arc-[0-9a-f]{10}\.js$/.test(f))!; assert.ok(js && html.includes(path.basename(js))); assert.equal(html.includes('globalThis.GoldenLab'), false, '전용 스크립트는 들어간 뒤에 받는다');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('묶음은 언제나 같고, 바깥 주소를 부르지 않는다', () => { const a = bundle(); assert.equal(a, bundle()); assert.doesNotMatch(a, /https?:\/\/(?!www\.w3\.org)/); });
