/* 들판 단추의 자리와 테두리 모양. 화면 없이 셈만 본다: node docs/hud.test.mts */
import assert from 'node:assert';
import U from '../src/hud-rules.ts';
let n = 0; const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
const VIEWS = [[320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932], [568, 320], [667, 375], [740, 360], [844, 390], [915, 412], [932, 430], [768, 1024], [1024, 768]];
// 안전영역: 없음, 아이폰(세로 47~59·34, 가로 양옆 59·아래 21), 안드로이드 제스처 막대, 한쪽만 파인 가로
const SAFES = (w, h): { t?: number; r?: number; b?: number; l?: number }[] => w > h ? [{}, { l: 59, r: 59, b: 21 }, { l: 47, r: 47, b: 21 }, { l: 32, b: 0 }, { r: 32, b: 24 }] : [{}, { t: 59, b: 34 }, { t: 47, b: 34 }, { t: 24, b: 24 }, { t: 32, b: 48 }];
const box = (d) => ({ x: d.x - d.d / 2, y: d.y - d.d / 2, w: d.d, h: d.d }), over = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m, away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - (a.d + b.d) / 2;
const each = (f) => { let k = 0; for (const [w, h] of VIEWS) for (const s of SAFES(w, h)) for (const left of [false, true]) { if (w === 568 && (s.l || 0) + (s.r || 0) > 60) continue; const safe = { t: 0, r: 0, b: 0, l: 0, ...s }; f(U.layout(w, h, safe, { left }), w, h, safe, `${w}×${h} ${JSON.stringify(s)}${left ? ' 왼손' : ''}`); k++; } return k; };
const discs = (L) => [['블링크', L.blink], ['점프', L.jump], ['조이스틱', L.joy], ...L.slots.map((d, i) => [i < 4 ? '마법' + (i + 1) : '가르기', d]), ['지형 묶음', L.land], ['번개 화살', L.wild[3]], ['낙뢰', L.wild[4]]];
const fan = (L) => L.wild.slice(0, 3).map((d, i) => [['비', '돌기둥', '떠밀기'][i], d]); // 지형 묶음을 눌렀을 때만 보인다

test('알돌이 고른 시안(1080×2139)의 단추 중심과 지름 그대로 놓인다', () => {
  const L = U.layout(1080 / 2.625, 2139 / 2.625, {}, {}), want = { 불: [L.slots[0], 622, 2020, 150], 물: [L.slots[1], 658, 1850, 150], 바위: [L.slots[3], 776, 1718, 150], 바람: [L.slots[2], 950, 1672, 150], 블링크: [L.blink, 958, 2006, 166], 뛰기: [L.jump, 803, 1955, 128], '지형 묶음': [L.land, 515, 1752, 122], 가르기: [L.slots[4], 628, 1610, 130] } as Record<string, [any, number, number, number]>;
  for (const k in want) { const [d, x, y, r] = want[k]; assert.ok(Math.abs(d.x * 2.625 - x) < 2 && Math.abs(d.y * 2.625 - y) < 2 && Math.abs(d.d * 2.625 - r) < 2, `${k}: ${[d.x, d.y, d.d].map(v => (v * 2.625).toFixed(0))} / ${[x, y, r]}`); }
});

test('단추는 44px 이상이고, 마법 단추가 지형·가르기·번개보다 크다', () => { each((L, w, h, s, at) => { for (const [k, d] of [...discs(L), ...fan(L)]) assert.ok(d.d >= 44, at + ' ' + k); const least = Math.min(...L.slots.slice(0, 4).map(d => d.d)); assert.ok(least >= 51 && least > Math.max(L.slots[4].d, L.land.d, L.wild[3].d, L.wild[4].d), at); assert.deepEqual([L.top.menu.w, L.top.menu.h], [44, 44]); assert.ok(L.joy.d >= 96); assert.equal(L.wild.length, 5); }); });
// 손가락이 닿는 곳은 원이다(단추의 모서리가 둥글다). 시안의 블링크와 뛰기는 6px 떨어져 있어 그 둘만 따로 본다
test('단추끼리 8px 가까이 떨어진다 (시안에서 6px인 블링크·뛰기만 5px). 펼친 지형 셋도 다른 단추와 조이스틱을 덮지 않는다', () => { let min = 99, open = 99; each((L, w, h, s, at) => { const D = [...discs(L), ...fan(L)]; D.forEach(([k, a], i) => { for (const [q, b] of D.slice(i + 1)) { const g = away(a, b), pair = k === '블링크' && q === '점프', f = i >= D.length - 3 || D.indexOf(D.find(e => e[0] === q)) >= D.length - 3; if (f) open = Math.min(open, g); else if (!pair) min = Math.min(min, g); assert.ok(g >= (pair ? 5 : 7), `${at}: ${k}·${q} 사이 ${g.toFixed(1)}px`); } }); }); console.log(`      가장 좁은 사이 ${min.toFixed(1)}px, 펼친 것 ${open.toFixed(1)}px`); });
test('단추와 표시가 모두 안전영역 안에 있고, 윗줄·미니맵 자리·우두머리 체력과 겹치지 않는다', () => {
  each((L, w, h, s, at) => { const T = L.top, P = [['체력', T.stat], ['장소', T.name], ['주운 것', T.goods], ['메뉴', T.menu], ['미니맵 자리', L.map], ['우두머리', L.boss]];
    for (const [k, d] of [...discs(L), ...fan(L)]) { const b = box(d); assert.ok(b.x >= s.l && b.y >= s.t && b.x + b.w <= w - s.r && b.y + b.h <= h - s.b, `${at}: ${k}가 밖으로 나감 ${JSON.stringify(b)}`); for (const [q, r] of P) assert.ok(!over(b, r, 4), `${at}: ${k}·${q} 겹침`); }
    P.forEach(([k, a], i) => { assert.ok(a.x >= s.l && a.x + a.w <= w - s.r && a.y >= s.t, `${at}: ${k}가 밖으로 나감`); for (const [q, b] of P.slice(i + 1)) assert.ok(!over(a, b, 4), `${at}: ${k}·${q} 겹침`); }); assert.ok(T.name.w >= 52, at + ' 장소 이름 자리 ' + T.name.w); assert.ok(L.boss.w >= 150, at + ' 우두머리 ' + L.boss.w); assert.equal(T.stat.h, 44); });
});
// 펼친 지형 셋은 고르는 동안에만 뜨므로 18px, 폭 320에 아래 막대가 48px인 화면(실제 기기는 모른다)은 38px까지 본다
test('가운데 조준점 둘레 44px 안에는 아무것도 없고, 왼쪽 위 미니맵 자리(세로 88, 가로 104, 아주 낮은 가로 88)가 비어 있다', () => { each((L, w, h, s, at) => { for (const [k, d] of [...discs(L), ...fan(L)]) assert.ok(Math.hypot(d.x - w / 2, d.y - h / 2) - d.d / 2 > (fan(L).some(f => f[1] === d) ? 18 : w === 320 && s.b === 48 ? 38 : 44), `${at}: ${k}가 조준점을 가림`); assert.equal(L.map.w, w > h && h > 340 ? 104 : 88); if (!L.left || w < h) assert.ok(L.map.x < w / 4); }); });
test('엄지로 짚는 자리는 시전 쪽 단추를 덮지 않고, 화면의 절반을 넘지 않는다', () => { each((L, w, h, s, at) => { for (const [k, d] of discs(L)) if (k !== '조이스틱') assert.ok(!over(box(d), L.zone, 4), `${at}: ${k}`); const b = box(L.joy); assert.ok(b.x >= L.zone.x && b.x + b.w <= L.zone.x + L.zone.w && b.y >= L.zone.y, at + ' 조이스틱이 자리 밖'); assert.ok(L.zone.w * L.zone.h < w * h * 0.42, at); }); });
test('옮긴 조이스틱은 세로·가로와 양손 배치에서 원 전체가 터치 영역 안에 있다', () => {
  for (const [w, h, dx, dy] of [[390, 844, 0, -300], [844, 390, 330, 0]]) for (const left of [false, true]) {
    const start = U.layout(w, h, {}, { left }).joy;
    const { joy, zone } = U.layout(w, h, {}, { left, seats: { joy: [dx, dy] } });
    const label = `${w}×${h} ${left ? '왼손' : '오른손'}`;
    assert.equal(joy.x, start.x + (left ? -dx : dx), label);
    assert.equal(joy.y, start.y + dy, label);
    const r = joy.d / 2;
    assert.ok(zone.x <= joy.x - r && joy.x + r <= zone.x + zone.w, label + ' 가로 범위');
    assert.ok(zone.y <= joy.y - r && joy.y + r <= zone.y + zone.h, label + ' 세로 범위');
  }
});

test('왼손잡이는 단추가 거울처럼 뒤집히고 윗줄은 그대로다', () => { for (const [w, h] of VIEWS) { const a = U.layout(w, h, {}, {}), b = U.layout(w, h, {}, { left: true }); discs(a).forEach(([k, d], i) => { const e = discs(b)[i][1]; assert.equal(e.x, w - d.x, k); assert.equal(e.y, d.y); }); assert.deepEqual(a.top, b.top); } });
test('공방 열기와 마법 이름은 조준점과 단추를 가리지 않는다', () => { each((L, w, h, s, at) => { const place = (q, W, H, up?) => ({ x: q.at === 'mid' ? q.x - W / 2 : q.at === 'end' ? q.x - W : q.x, y: q.y - (up || 0), w: W, h: H }), act = place(L.act, 132, 44), tag = place(L.tag, 150, 34, w > h ? L.tag.up : 0); for (const [k, d] of discs(L)) { assert.ok(!over(act, box(d), 0), `${at}: 공방·${k}`); assert.ok(!over(tag, box(d), 0), `${at}: 이름·${k}`); } for (const [k, r] of [['공방', act], ['이름', tag]] as [string, any][]) { const dx = Math.max(r.x - w / 2, 0, w / 2 - r.x - r.w), dy = Math.max(r.y - h / 2, 0, h / 2 - r.y - r.h); assert.ok(Math.hypot(dx, dy) > 28, `${at}: ${k}이 조준점을 가림`); assert.ok(r.x >= 0 && r.x + r.w <= w, at + k); } assert.ok(!over(act, tag, 0), at + ' 둘이 겹침'); }); });

const N = 96, mask = (f) => { const m = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m.push(U.SHAPE[f]((i + 0.5) / N * 2.2 - 1.1, (j + 0.5) / N * 2.2 - 1.1) ? 1 : 0); return m; };
test('테두리는 눈에 띄게 서로 다르다', () => { const F = Object.keys(U.SHAPE), M = F.map(mask); let min = 1, who = ''; F.forEach((a, i) => { for (let j = i + 1; j < F.length; j++) { let x = 0, o = 0; for (let k = 0; k < N * N; k++) { x += M[i][k] ^ M[j][k]; o += M[i][k] | M[j][k]; } if (x / o < min) { min = x / o; who = a + '·' + F[j]; } } }); console.log(`      가장 비슷한 둘: ${who}, 다른 넓이 ${(min * 100).toFixed(0)}%`); assert.ok(min > 0.06); });
test('형태마다 시안의 특징이 있다', () => {
  const S = U.SHAPE; assert.ok(!S.blade(-0.8, -0.8) && !S.blade(0.8, 0.8) && S.blade(0.8, -0.8) && S.blade(-0.8, 0.8), '칼날'); assert.ok(S.erupt(0, -1.05) && !S.erupt(0.5, -0.8) && S.erupt(0.6, 0.8) && !S.erupt(0, 0.9), '솟음'); assert.ok(!S.cleave(0.3, 0.3) && S.cleave(0.5, -0.3) && S.cleave(-0.3, 0.5), '가르기');
  let teeth = 0, was = S.whirl(0.95, 0); for (let a = 0; a <= 720; a++) { const t = a / 360 * Math.PI, v = S.whirl(Math.cos(t) * 0.95, Math.sin(t) * 0.95); if (v && !was) teeth++; was = v; } assert.equal(teeth, 6, '회오리 톱니'); const area = (f) => mask(f).reduce((a, b) => a + b); assert.ok(area('empty') < area('bolt') * 0.9, '빈 칸');
});
test('단추 안쪽은 비고, 테는 끊기지 않고, 고른 칸은 테가 속성 색으로 밝아진다', () => { for (const form in U.SHAPE) for (const px of [48, 76]) { const n = U.dots(px), a = U.plate(form, n, { base: '#ff7a26', deep: '#4a1f0d' }), b = U.plate(form, n, { base: '#4cb2ff', deep: '#12304e', on: true }), face = a.face.reduce((x, y) => x + y), rim = a.rim.reduce((x, y) => x + y); assert.equal(a.W, n + U.PAD * 2); assert.ok(face > n * n * (form === 'cleave' ? 0.1 : 0.22), form + ' 안쪽이 좁다 ' + face); assert.ok(rim > n * 3, form); let r = 0, bl = 0, k = 0; for (let i = 0; i < b.rim.length; i++) if (b.rim[i]) { r += b.rgba[i * 4]; bl += b.rgba[i * 4 + 2]; k++; } assert.ok(bl > r * 1.15, form + ' 물빛 테가 아니다'); } });
test('조이스틱을 옮기면 엄지가 닿는 자리도 따라간다 (닿는 자리가 조이스틱을 품는다)', () => { for (const [w, h] of VIEWS) for (const seat of [[0, -120], [60, -200], [-10, -40]] as [number, number][]) { const L = U.layout(w, h, {}, { seats: { joy: seat }, raw: true }), z = L.zone, j = L.joy; assert.ok(j.x >= z.x && j.x <= z.x + z.w && j.y >= z.y && j.y <= z.y + z.h, w + '×' + h + ' ' + seat + ': 조이스틱 ' + [j.x, j.y] + '이 닿는 자리 ' + JSON.stringify(z) + ' 밖'); } });
test('지형 묶음은 마법 하나를 따라 찬다: 셋을 다 못 쓰면 쓸 수 있게 보이지 않는다', () => {
  const pick = (g: number[][]) => { const w = U.soonest(g.map(([need, rest]) => ({ need, rest }))); return [w.need, w.rest]; }, usable = ([need, rest]: number[]) => need >= 1 && rest === 0;
  assert.ok(!usable(pick([[1, 0.5], [0.4, 0], [0.2, 0]])), '마력이 되는 것은 쉬는 중이고 안 쉬는 것은 마력이 모자라다'); assert.deepEqual(pick([[1, 0.5], [0.4, 0], [1, 0.2]]), [1, 0.2], '마력이 되는 것 가운데 덜 쉬는 것');
  assert.deepEqual(pick([[0.3, 0], [0.7, 0.9], [0.5, 0]]), [0.7, 0.9], '마력이 다 모자라면 가장 가까운 것'); assert.ok(usable(pick([[0.3, 0], [1, 0], [1, 0.4]])), '하나라도 쓸 수 있으면 쓸 수 있다');
});
console.log('모두 확인 ' + n + '가지');
