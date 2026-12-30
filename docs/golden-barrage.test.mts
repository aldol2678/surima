/* 황금 마법진 집중 포격의 규칙과 시험장 빌드: node docs/golden-barrage.test.mts */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import R from '../src/arc-barrage-rules.ts';
import type { Grade, Stage, V3, View } from '../src/arc-barrage-rules.ts';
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
test('장면의 시각: 큰 문양 1.20초, 부채 1.85초, 응축 4.20초, 최종 4.55초, 끝 5.80초', () => {
  const s = make('high').score; assert.equal(s.length, 5.8); assert.deepEqual([s.spans.seal![1], s.spans.fan![1], s.spans.volley![1], s.spans.gather![1], s.spans.final![1]], [1.2, 1.85, 4.2, 4.55, 5.05]); assert.equal(s.cues.filter(c => c.name === 'final').length, 1); assert.equal(s.cues.filter(c => c.name === 'quake').length, 1);
});
test('품질 상한: 보조 문양 6/16/32, 한꺼번에 보이는 광선 4/12/24. 세 차례의 포격은 어느 품질에서나 남는다', () => {
  const cap = { low: [6, 4], mid: [16, 12], high: [32, 24] };
  for (const grade of GRADES) for (const view of [PC, PHONE]) for (const dist of [9, 24, 42]) for (let seed = 1; seed <= 12; seed++) {
    const s = make(grade, { seed, dist, view }); assert.equal(s.gates.length, R.GRADES[grade].gates); assert.ok(s.gates.length <= cap[grade][0]!); let most = 0; for (let t = 0; t < 5.8; t += 1 / 120) most = Math.max(most, R.flying(s, t)); assert.ok(most <= cap[grade][1]!, `${grade} ${most}`); assert.deepEqual([...new Set(s.shots.map(q => q.volley))], [0, 1, 2]);
    assert.ok(s.shots.filter(q => q.volley === 0).every(q => s.gates[q.gate]!.side < 0)); assert.ok(s.shots.filter(q => q.volley === 1).every(q => s.gates[q.gate]!.side > 0)); assert.ok(s.shots.every(q => R.leaves(q) + R.T.beam < R.T.fire), '최종 일격 전에 모두 그친다'); assert.ok(s.gates.every(g => g.open >= R.T.seal && g.open + 0.36 <= R.T.fan + 0.2));
  }
});
test('창의 비: 세 차례의 결을 따르고, 한꺼번에 나는 수에 상한이 있으며, 최종 일격 전에 모두 꽂힌다', () => {
  /* 한꺼번에 나는 수는 가장 큰 차례(전체의 45%)를 넘을 수 없다 */
  for (const grade of GRADES) for (const view of [PC, PHONE]) for (const dist of [9, 24, 42]) for (let seed = 1; seed <= 6; seed++) {
    const s = make(grade, { seed, dist, view }); assert.equal(s.lances.length, R.GRADES[grade].lances); const cap = Math.ceil(R.GRADES[grade].lances * 0.45); let most = 0, quiet = 0; for (let t = 0; t < 5.8; t += 1 / 60) { const n = R.raining(s, t); most = Math.max(most, n); if (t > 2 && t < 3.9 && !n) quiet++; if (t < R.T.fan || t > 4.35) assert.equal(n, 0); } assert.ok(most <= cap, `${grade} ${most}`); assert.ok(most >= cap * 0.4, `${grade} 비가 성기다 ${most}`); if (grade !== 'low') assert.ok(quiet < 20, `${grade} 끊긴다 ${quiet}`);
    for (const q of s.lances) { assert.ok(q.t + q.fly < 4.35); assert.ok(q.stay > 0 && q.t + q.fly + q.stay < R.T.fire + 0.3, '박힌 창도 마지막 일격과 함께 사라진다'); assert.ok(q.from.y > q.hit.y); assert.ok(Math.hypot(q.hit.x - s.target.x, q.hit.z - s.target.z) < 7 * s.k); }
    const lean = (v: number): number => { const l = s.lances.filter(q => q.volley === v && q.gate === -2); return l.reduce((a, q) => a + (q.from.x - s.target.x) * s.right.x + (q.from.z - s.target.z) * s.right.z, 0) / l.length; }; assert.ok(lean(0) < 0 && lean(1) > 0, '왼쪽 하늘에서, 이어서 오른쪽 하늘에서');
  }
});
test('창의 비: 막힌 것이 하나도 없으면 다섯에 하나만 살피고, 있으면 모두 살핀다', () => {
  let n = 0; const s = make('high', { wall: () => { n++; return -1; } }); assert.equal(n - s.shots.length, Math.ceil(s.lances.length / 5)); n = 0; const b = make('high', { wall: () => { n++; return 0.5; } }); assert.equal(n - b.shots.length, b.lances.length); assert.ok(b.lances.every(q => q.wall && q.hit.y > 0));
});
test('같은 시드는 언제나 같은 자리와 시각이다. 시드가 다르면 다르다', () => { for (const g of GRADES) { assert.deepEqual(make(g, { seed: 7 }), make(g, { seed: 7 })); assert.notDeepEqual(make(g, { seed: 7 }).shots, make(g, { seed: 8 }).shots); } });
test('구도: 큰 문양과 포문이 시전하는 순간의 화면 안에 있고, 표적의 앞을 가리지 않는다', () => {
  for (const [name, view] of [['PC', PC], ['폰', PHONE]] as const) for (const grade of GRADES) for (const dist of [14, 24, 36]) {
    const s = make(grade, { dist, view }), tan = Math.tan(view.fov * Math.PI / 360), side = tan * view.aspect, seen = (p: V3): [number, number] => { const D = p.z + 4.6, y = Math.tan(Math.atan2(p.y - 2.6, D) + 0.09); return [Math.abs(p.x) / D / side, y / tan]; };
    for (const g of s.gates) { const [x, y] = seen(g.at); assert.ok(x < 1.02 && y < 1.05, `${name} ${grade} ${dist} 포문이 화면을 벗어남 ${x.toFixed(2)}, ${y.toFixed(2)}`); assert.ok(x > 0.2, `${name} 가운데를 비운다 ${x.toFixed(2)}`); }
    const top = seen({ x: 0, y: s.seal.at.y + s.seal.r * Math.cos(s.seal.tilt), z: s.seal.at.z })[1]; assert.ok(top < 1.12, `${name} 큰 문양의 위 ${top.toFixed(2)}`); assert.ok(s.seal.at.y - s.seal.r * Math.cos(s.seal.tilt) > 0, '땅에 묻히지 않는다');
  }
});
test('경사와 엄폐: 포문은 땅 위에 뜨고, 착탄은 땅 높이를 따른다. 막히면 벽에서 멈춘다', () => {
  const slope = (x: number, z: number): number => 0.35 * z + 0.2 * x, s = make('high', { ground: slope }); for (const g of s.gates) assert.ok(g.at.y - g.r * 0.85 > slope(g.at.x, g.at.z)); for (const q of [...s.shots, ...s.lances]) assert.ok(Math.abs(q.hit.y - slope(q.hit.x, q.hit.z)) < 1e-9 && !q.wall);
  const blocked = make('high', { wall: () => 0.5 }); for (const q of blocked.shots) { const a = R.muzzle(blocked.gates[q.gate]!); assert.ok(q.wall); assert.ok(Math.hypot(q.hit.x - a.x, q.hit.z - a.z) < 14); assert.ok(q.hit.y > 0); }
});
test('시험장 빌드: 본편은 바이트까지 같고, 시험장의 코드와 자산은 vfx 폴더에만 있다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arc-')); try {
    const files = build(dir), game = fs.readFileSync(path.join(ROOT, 'index.html')), html = fs.readFileSync(path.join(dir, 'vfx/index.html'), 'utf8'); assert.ok(game.equals(fs.readFileSync(path.join(dir, 'index.html')))); assert.ok(Object.keys(files).every(f => f === 'index.html' || f.startsWith('music/') || f.startsWith('vfx/')));
    const songs = fs.readdirSync(path.join(ROOT, 'music')); for (const to of ['music', 'vfx/music']) { assert.deepEqual(fs.readdirSync(path.join(dir, to)), songs); for (const f of songs) assert.ok(fs.readFileSync(path.join(ROOT, 'music', f)).equals(fs.readFileSync(path.join(dir, to, f))), `${to}/${f}`); }
    for (const word of ['GoldenLab', 'arc-door', 'seal-2048', 'surima:golden-barrage']) assert.ok(!game.includes(word), `본편에 ${word}`); assert.ok(html.includes("'surima:golden-barrage:'")); assert.ok(html.includes('noindex')); assert.equal(html.length - game.toString('utf8').length < 9000, true); const js = Object.keys(files).find(f => /^vfx\/arc-[0-9a-f]{10}\.js$/.test(f))!; assert.ok(js && html.includes(path.basename(js))); assert.equal(html.includes('globalThis.GoldenLab'), false, '전용 스크립트는 들어간 뒤에 받는다');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('묶음은 언제나 같고, 바깥 주소를 부르지 않는다', () => { const a = bundle(); assert.equal(a, bundle()); assert.doesNotMatch(a, /https?:\/\/(?!www\.w3\.org)/); });
