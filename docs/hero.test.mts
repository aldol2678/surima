/* 주인공의 규칙(hero-rules.js)과 가져온 움직임(hero-motion.js)을 화면 없이 확인한다: node docs/hero.test.mts */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import H from '../hero-rules.js';
import F from '../src/field-rules.ts';
const require = createRequire(import.meta.url);
const M = (() => { const box: any = {}; new Function('globalThis', 'window', fs.readFileSync(path.join(import.meta.dirname, '../hero-motion.js'), 'utf8')).call(box, box, box); return box.HeroMotion || require('../hero-motion.js').HeroMotion || globalThis.HeroMotion; })();
let n = 0; const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
const PORT = [[320, 568], [390, 844], [412, 915]];

test('주인공 10 m 앞에서 보이는 폭: 폰 세로와 가로의 차이가 2.1배 이하다 (평소와 싸울 때)', () => {
  for (const [w, h] of PORT) for (const fight of [false, true]) { const a = H.widthAhead(w / h, 10, fight), b = H.widthAhead(h / w, 10, fight), k = Math.max(a, b) / Math.min(a, b); console.log(`      ${w}×${h}${fight ? ' 싸움' : ''}: ${a.toFixed(1)} m / ${b.toFixed(1)} m, ${k.toFixed(2)}배`); assert.ok(k <= 2.1, `${w}×${h} ${k}`); }
});

test('화면 비율이 조금씩 달라져도 카메라 자리가 튀지 않는다', () => {
  let was = H.viewOf(0.4); for (let a = 0.4; a < 3; a += 0.005) { const v = H.viewOf(a); for (const k of ['dist', 'fight', 'fov', 'side', 'up']) { assert.ok(Number.isFinite(v[k])); assert.ok(Math.abs(v[k] - was[k]) < 0.6, k + ' ' + a); } assert.ok(v.fight > v.dist && v.fight - v.dist <= 1.6, '싸울 때는 조금만 물러난다'); was = v; }
});

// 본편의 탄과 같은 순서로 움직여 본다 (index.html의 FORM.bolt: 먼저 빨라지고 나서 움직인다)
function fly(d, fly, dt, far) { let x = 0, y = 0, px = 0, py = 0, vx = d.x * fly.speed, vy = d.y * fly.speed + fly.up; for (let i = 0; i < 900; i++) { px = x; py = y; vy -= fly.grav * dt; x += vx * dt; y += vy * dt; if (x >= far) { const t = (far - px) / (x - px); return py + (y - py) * t; } } return NaN; }
test('떨어지는 탄이 겨눈 곳을 지난다: 5~40 m, 위아래 6 m, 60·30fps에서 0.1 m 이하', () => {
  let worst = 0; for (const kind of ['light', 'heavy']) for (const dt of [1 / 60, 1 / 30]) for (const far of [5, 10, 20, 30, 40]) for (const h of [-1.5, 0, 3, 6]) { const F = H.FLY[kind], d = H.loft(far, h, 0, F, dt), e = Math.abs(fly(d, F, dt, far) - h); worst = Math.max(worst, e); assert.ok(Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-6); assert.ok(e < 0.1, [kind, dt, far, h, e].join()); }
  console.log('      가장 큰 차이 ' + worst.toFixed(4) + ' m');
});
test('탄의 빠르기와 떨어지는 정도가 본편과 같다', () => {
  const s = fs.readFileSync(path.join(import.meta.dirname, '../index.html'), 'utf8'), m = s.match(/multiplyScalar\(heavy \? (\d+) : (\d+)\), grav = hop \? 14 : heavy \? (\d+) : ([\d.]+);\s*if \(heavy && !hop\) vel\.y \+= ([\d.]+);/); assert.ok(m, 'FORM.bolt를 찾지 못함');
  assert.deepEqual(m.slice(1).map(Number), [H.FLY.heavy.speed, H.FLY.light.speed, H.FLY.heavy.grav, H.FLY.light.grav, H.FLY.heavy.up]);
});
test('닿을 수 없는 곳을 겨눠도 값이 깨지지 않는다', () => { for (const [x, y, z] of [[0, 0, 0], [500, 0, 0], [0, 80, 0], [3, 300, 1], [1e-7, -5, 0]]) for (const k in H.FLY) { const d = H.loft(x, y, z, H.FLY[k]); assert.ok([d.x, d.y, d.z].every(Number.isFinite) && Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-6, [x, y, z, k].join()); } });

test('걸음의 몫: 앞은 앞걸음, 뒤는 뒷걸음, 옆은 옆걸음이고 합은 1이다', () => {
  for (let a = -7; a < 7; a += 0.05) { const g = H.gait(a), s = g.run + g.back + g.left + g.right; assert.ok(Math.abs(s - 1) < 1e-6, a + ' ' + s); assert.ok(Math.abs(g.twist) < 1.2); }
  assert.ok(H.gait(0).run === 1 && H.gait(Math.PI).back === 1 && H.gait(Math.PI / 2).left > 0.95 && H.gait(-Math.PI / 2).right > 0.95);
});
test('옷 색 여섯. 모르는 이름은 남색으로 돌아간다', () => { assert.equal(Object.keys(H.DYES).length, 6); for (const k of ['', null, undefined, 'x', '__proto__', 'constructor']) assert.equal(H.cleanDye(k), 'night'); for (const k in H.DYES) assert.equal(H.cleanDye(k), k); });

test('가져온 움직임과 소리: 빠진 것이 없고 값이 성하다', () => {
  const need = ['idle', 'walk', 'run', 'left', 'right', 'back', 'jump', 'air', 'land', 'gather', 'shoot', 'hit', 'down', 'dodgeF', 'dodgeB', 'dodgeL', 'dodgeR'], b = Buffer.from(M.motion, 'base64'), v = new Int16Array(b.buffer, b.byteOffset, b.length / 2), row = 3 + 4 * Object.keys(M.rig).length;
  for (const k of need) assert.ok(M.clips[k], k); let bad = 0, all = 0; for (const k in M.clips) { const c = M.clips[k]; assert.ok(c.s > 0 && c.n > 1, k); for (let f = 0; f < c.n; f++) for (let i = 0; i < row - 3; i += 4) { const o = (c.at + f) * row + 3 + i, l = Math.hypot(v[o], v[o + 1], v[o + 2], v[o + 3]) / 32767; all++; if (Math.abs(l - 1) > 0.002) bad++; } } assert.equal(bad, 0, bad + ' / ' + all);
  for (const k of ['step0', 'step1', 'step2', 'step3', 'step4', 'jump', 'dash', 'roll', 'land']) assert.ok(M.sounds[k][1] > 400, k); const size = fs.statSync(path.join(import.meta.dirname, '../hero-motion.js')).size; console.log('      hero-motion.js ' + size.toLocaleString('en') + ' B'); assert.ok(size < 100000);
});
test('가릴 것을 고르는 셈: 막힌 벽은 카메라를 당기고, 가는 나무는 당기지 않는다', () => {
  const T = F.TOWER; assert.equal(F.sight(T.x + 20, 2, T.z, T.x + 12, 2, T.z, 0.26), 1); const k = F.sight(T.x + 8, 2, T.z, T.x, 2, T.z, 0.26); assert.ok(k > 0.5 && k < 0.65, '망루 앞 ' + k);
});
console.log('모두 확인 ' + n + '가지');
