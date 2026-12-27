/* 두 번째 구역(골짜기)과 월드맵의 규칙을 화면 없이 확인한다: node docs/world.test.mts
   땅과 길은 src/field-rules.ts, 가 본 곳은 src/world-rules.ts, 지도의 배치는 src/minimap-rules.ts */
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import F from '../src/field-rules.ts';
import M from '../src/minimap-rules.ts';
import R from '../src/route-rules.ts';
import W from '../src/world-rules.ts';
let n = 0; const test = (name: string, f: () => void) => { F.unlock(false); f(); n++; console.log('확인  ' + name); };
const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16), END = { x: 13, z: 574 };
const G = () => ({ ...F, AREA: M.WORLD }) as any;

test('첫 들판은 그대로다: 걷는 땅의 모양과 높이가 골짜기를 더하기 전과 끝자리까지 같다', () => {
  let e = '', inside = 0, gy = ''; for (let z = -118; z < 270; z += 2) for (let x = -118; x < 120; x += 2) { const d = F.edge(x, z); e += d.toFixed(4) + ','; if (d < 0) inside++; }
  for (let z = -118; z < 270; z += 4) for (let x = -118; x < 120; x += 4) gy += F.groundY(x, z).toFixed(3) + ',';
  assert.deepEqual([sha(e), inside, sha(gy)], ['def9e50646982eaa', 6955, '59b4dd0d0e71dd3e']); /* 09146ec에서 잰 값 */
});
test('첫 들판의 나무와 바위는 선돌 터 앞까지(z < 292) 자리도 생김새도 전과 같다', () => {
  const S = F.scenery(), T = S.trees.filter(t => t.z < 292), K = S.rocks.filter(t => t.z < 292);
  assert.deepEqual([T.length, sha(JSON.stringify(T)), K.length, sha(JSON.stringify(K))], [787, '6b21bdc8e965d57d', 59, 'd58f19d56bce09d1']); /* 09146ec에서 잰 값 */
});
test('골짜기는 첫 들판만 한 크기다 (걷는 땅이 0.6~1.1배)', () => {
  let m = 0, v = 0; for (let z = -118; z < 640; z += 2) for (let x = -118; x < 120; x += 2) if (F.edge(x, z) < 0) { if (z < F.ZONES[1].from) m++; else v++; }
  assert.ok(v / m > 0.6 && v / m < 1.1, (v / m).toFixed(2)); assert.equal(F.zoneOf(100).id, 'meadow'); assert.equal(F.zoneOf(400).id, 'valley'); assert.equal(F.BOUNDS.z1 % F.CELL, 0);
});
test('길과 무리 자리, 골짜기의 길은 걷는 땅 위다. 내를 건너는 곳만 물이다', () => {
  const path = F.PATHS.at(-1)!; let wet = 0; for (const [x, z] of path) { assert.ok(F.edge(x, z) < -1, x + ',' + z + ' ' + F.edge(x, z)); if (F.streamD(x, z) < F.STREAM_HALF) wet++; else assert.equal(F.groundY(x, z), 0); } assert.ok(wet <= 1, '길이 내에 잠긴 점 ' + wet);
  let bed = 0; for (const [x, z] of F.RIVER) if (F.edge(x, z) < -3) { bed++; assert.ok(F.groundY(x, z) < 0, '내 바닥 ' + x + ',' + z); } assert.ok(bed >= 8); assert.ok(F.lakeAt(2, 620) > 0.9 && F.lakeAt(2, 560) === 0 && F.lakeAt(-60, 150) > 0.9);
});
test('거인을 이기기 전에는 목이 막혀 있다: 걸어서도 길찾기로도 넘지 못한다', () => {
  assert.equal(F.world.open, false); const f = R.toward(R.survey(G()), END.x, END.z), p = f && R.path(f, F.START.x, F.START.z); assert.ok(!p, '닫힌 길로 길이 났다');
  for (let x = -6; x <= 22; x += 0.5) { let z = 296; for (let i = 0; i < 400; i++) { const s = F.slide(x + (i % 7 - 3) * 0.05, z + 0.05, 0.45); z = s.z; if (z > 306) break; } assert.ok(z <= 306, 'x ' + x + '에서 목을 넘었다 ' + z.toFixed(1)); }
});
test('길이 열리면 마을에서 골짜기 끝까지 한 줄로 이어지고, 닫으면 다시 막힌다', () => {
  F.unlock(true); const f = R.toward(R.survey(G()), END.x, END.z)!, p = R.path(f, F.START.x, F.START.z)!; assert.ok(p && p.length > 480 && p.length < 700, String(p && p.length)); assert.ok(p.points.every(q => F.edge(q.x, q.z) < 0));
  let z = 296; for (let i = 0; i < 400 && z < 312; i++) z = F.slide(8, z + 0.05, 0.45).z; assert.ok(z >= 312, '열린 목을 지나지 못했다 ' + z); const back = R.path(R.toward(R.survey(G()), F.STALL.x, F.STALL.z)!, END.x, END.z)!; assert.ok(back && Math.abs(back.length - p.length) < 40);
  F.unlock(false); assert.ok(F.solids().near(8, 303).some(c => Math.hypot(c[0] - 8, c[1] - 303) < 3));
});
test('적의 눈을 가리는 것(solids().list)은 길이 열리든 닫히든 같다', () => { const a = F.solids().list.length; F.unlock(true); assert.equal(F.solids().list.length, a); assert.ok(!F.solids().list.some(c => F.PASS.rocks.includes(c as any))); });
test('가 본 곳: 40 m 칸으로 적고, 두 번 적지 않고, 구역마다 몫을 센다', () => {
  const s = W.fresh(); assert.equal(W.visit(s, 3, 3), true); assert.equal(W.visit(s, 30, 39), false); assert.equal(W.visit(s, -1, 3), true); assert.deepEqual(s.seen, ['0,0', '-1,0']);
  const inside = (x: number, z: number) => F.edge(x, z) < 0, meadow = { ...M.WORLD, z1: F.ZONES[1].from }, valley = { ...M.WORLD, z0: F.ZONES[1].from }; assert.ok(W.share(s, meadow, inside) > 0 && W.share(s, meadow, inside) < 0.2); assert.equal(W.share(s, valley, inside), 0);
  for (let z = -118; z < 640; z += 20) for (let x = -118; x < 120; x += 20) W.visit(s, x, z); assert.equal(W.share(s, meadow, inside), 1); assert.equal(W.share(s, valley, inside), 1);
});
test('가 본 곳의 저장: 따로 둔 키에 적고, 깨진 것과 모르는 것은 버리고 새로 시작한다', () => {
  const box: Record<string, string> = {}, store = { getItem: (k: string) => box[k] ?? null, setItem: (k: string, v: string) => { box[k] = v; } }, s = W.open(store); W.visit(s, 8, 264); assert.ok(W.keep(s, store)); assert.deepEqual(Object.keys(box), ['wizard-sandbox:world:v1']); assert.deepEqual(W.open(store).seen, ['0,6']);
  assert.deepEqual(W.parse('{"v":1,"seen":["0,6","0,6","x","9999,1",3,"-2,11"]}')!.seen, ['0,6', '-2,11']); assert.equal(W.parse('{"v":2,"seen":[]}'), null); box[W.KEY] = '{{'; assert.deepEqual(W.open(store).seen, []); assert.deepEqual(W.open(null).seen, []); assert.equal(W.keep(s, null), false);
  const many = W.fresh(); for (let i = 0; i < 2000; i++) W.visit(many, i * 40, 0); assert.equal(many.seen.length, W.MOST);
});
test('지도의 배치: 구역 지도와 월드맵 모두 단추가 화면 안이고 44px 이상이며, 누른 자리가 제 땅으로 돌아온다', () => {
  for (const [w, h] of [[390, 844], [320, 568], [844, 390], [568, 320], [1280, 720]]) for (const id of ['meadow', 'valley', 'world']) {
    const A = M.AREAS[id], s = M.sheet(w, h, undefined, A); for (const b of [s.world, s.close, s.map]) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w + 0.01 && b.y + b.h <= h + 0.01, `${w}x${h} ${id} ${JSON.stringify(b)}`); assert.ok(s.world.w >= 44 && s.world.h >= 44);
    const hit = (a: typeof s.world, b: typeof s.world) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; assert.ok(!hit(s.world, s.close) && !hit(s.world, s.legend) && !hit(s.world, s.title), `${w}x${h} ${id} 단추가 겹친다`);
    const X = (A.x0 + A.x1) / 2, Z = (A.z0 + A.z1) / 2, at = (x: number, z: number) => { const p = M.place({ x: X, z: Z }, s.face, x, z, 1); return [s.map.x + s.map.w / 2 + p.right * s.scale, s.map.y + s.map.h / 2 - p.up * s.scale]; };
    for (const [x, z] of [[A.x0 + 5, A.z0 + 5], [0, Z], [A.x1 - 5, A.z1 - 5]]) { const [px, py] = at(x, z), q = M.unplace(s, px, py); assert.ok(Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01, `${id} ${x},${z} → ${q.x},${q.z}`); assert.ok(px >= s.map.x - 0.01 && px <= s.map.x + s.map.w + 0.01 && py >= s.map.y - 0.01 && py <= s.map.y + s.map.h + 0.01); }
  }
  assert.deepEqual(M.sheet(390, 844).area, M.AREA); /* 구역을 주지 않으면 전과 같이 첫 들판이다 */
});
test('빠르기: 두 구역의 땅을 살피는 데 0.6초를 넘지 않는다', () => { F.unlock(true); const a = performance.now(), g = R.survey(G()), b = performance.now(); R.toward(g, END.x, END.z); const c = performance.now(); console.log('      땅 ' + (b - a).toFixed(0) + 'ms, 목적지 ' + (c - b).toFixed(1) + 'ms'); assert.ok(b - a < 600 && c - b < 150); });
test('골짜기에만 있는 것 셋: 축대·나무다리·방앗간이 골짜기 안, 걷는 땅 위에 있고 넘길 기둥이 있다', () => {
  const mine = F.SPOTS.filter(s => F.zoneOf(s.z).id === 'valley'); assert.deepEqual(mine.map(s => s.id), ['terrace', 'bridge', 'mill']);
  for (const s of mine) { const list = F.pieces(s.id), posts = new Set(list.filter(q => q.tag).map(q => q.tag)); assert.ok(posts.size >= 4, s.id + ' 기둥 ' + posts.size); assert.ok(F.edge(s.x, s.z) < -4, s.id + ' 가장자리 ' + F.edge(s.x, s.z)); }
  const b = F.SPOTS.find(s => s.id === 'bridge'), logs = F.pieces('bridge').filter(q => q.kind === 'log'); assert.ok(F.streamD(b.x, b.z) < 1.5, '다리가 내 위에 없다');
  assert.ok(Math.min(...logs.map(q => q.x - q.half[2])) < b.x - F.RIVER_HALF && Math.max(...logs.map(q => q.x + q.half[2])) > b.x + F.RIVER_HALF, '다리가 내를 다 건너지 못한다');
});
test('골짜기의 무리: 다섯 무리가 골짜기 안에 있고, 물가와 물건에서 5 m 넘게 떨어져 있으며 첫 들판의 무리는 그대로다', () => {
  const far = F.PACKS.filter(q => F.zoneOf(q.z).id === 'valley'); assert.equal(far.length, 5); assert.equal(F.PACKS.length - far.length, 8);
  for (const q of far) { assert.ok(F.edge(q.x, q.z) < -5, '무리 ' + [q.x, q.z]); assert.ok(F.streamD(q.x, q.z) > 5, '물가 ' + [q.x, q.z]); for (const s of F.SPOTS) assert.ok(Math.hypot(q.x - s.x, q.z - s.z) > 5, '물건 위 ' + [q.x, q.z]); }
  assert.deepEqual(F.PACKS.slice(0, 3).map(q => [q.x, q.z]), [[19, 106], [-24, 104], [38, 122]]);
});
test('잦은 비: 무너뜨릴 것이 가까우면 그 위로, 멀면 주인공 둘레로 내린다. 같은 씨앗이면 같은 자리다', () => {
  const t = F.SPOTS.find(s => s.id === 'terrace'), R = F.rng(4646), a = F.showerAt(R, t.x + 20, t.z); assert.equal(a.spot, 'terrace'); assert.ok(Math.hypot(a.x - t.x, a.z - t.z) <= 3);
  const b = F.showerAt(R, 28, 560); assert.equal(b.spot, ''); const l = Math.hypot(b.x - 28, b.z - 560); assert.ok(l >= 4 && l <= 4 + F.SHOWER.near, '거리 ' + l);
  assert.deepEqual(F.showerAt(F.rng(4646), t.x + 20, t.z), a); assert.equal(F.showerAt(F.rng(1), 8, 150).spot, ''); /* 첫 들판의 물건 위로는 가지 않는다 */
});
console.log(n + '가지 확인');

test('forest visit is not inferred from a meadow visit in overlapping old fog cells', () => {
  const s=W.fresh();
  W.visit(s,-70,245); // nearby meadow should not record a forest visit
  const area={x0:-120,z0:222,x1:-72,z1:291}, inside=(x:number,z:number)=>x<-72&&z>=222&&z<291;
  assert.equal(W.forestShare(s.forestSeen||[],area,inside),0);
  assert.equal(W.visit(s,-75,245,'forest'),true);
  assert.equal(W.visit(s,-75,245,'forest'),false);
  assert.ok(W.forestShare(s.forestSeen||[],area,inside)>0);
  assert.deepEqual(W.parse(JSON.stringify(s)),s);
});
