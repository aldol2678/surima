/* 들판에 붙인 적의 눈과 귀, 숨을 곳, 미니맵의 셈을 확인한다. 페이지 없이 Node로 돈다: node docs/sense-map.test.mts
     node docs/sense-map.test.mts bot [판 수]   꾀어내기 표만 (기본 20판) */
import assert from 'node:assert';
import F from '../src/field-rules.ts';
import M from '../src/minimap-rules.ts';
import I from '../invasion-rules.js';
import B from '../lab/enemy-sense/src/bot.js';
const DT = 1 / 60, TAU = Math.PI * 2; let ok = 0; const test = (name: string, f: () => void) => { f(); ok++; console.log('확인  ' + name); };
type Stage = ReturnType<typeof stage>;

// 본편과 같은 순서로 도는 판. 한 무리만 남긴다. kinds를 주면 그 무리를 바꿔 채운다
function stage(pack: number, o: { seed?: number; kinds?: string[] } = {}) {
  const old = Math.random, P = F.PACKS[pack], was = P.kinds; Math.random = F.rng(o.seed || 1); if (o.kinds) P.kinds = o.kinds;
  const run = I.createRun(1, { range: true }), field = F.createField(), me: any = { x: 0, y: 0, z: 0, gait: 'still' }, log: any[] = [], world = { goal: () => null, strike() {}, integrity: () => 1, crush: () => [], mind: field.mind, move: field.move, knocked: field.knocked };
  field.fill(run); P.kinds = was; for (const p of field.packs) if (p.i !== pack) { for (const f of p.foes) f.dead = true; p.foes = []; } run.foes = run.foes.filter(f => !f.dead);
  const foes: any[] = field.packs[pack].foes, g = { run, field, foes, me, log, P, time: 0, sense: field.sense, end() { Math.random = old; },
    tick() { field.step(DT, run, me); run.step(DT, world); run.events.length = 0; g.time += DT; for (const e of field.events.splice(0)) log.push({ at: g.time, ...e }); },
    go(sec: number, each?: () => void) { for (let i = Math.round(sec / DT); i > 0; i--) { if (each) each(); g.tick(); } }, seen: (type: string) => log.filter(e => e.type === type).length };
  return g;
}
const mind = (g: Stage, f: any): any => g.sense.of(f), hold = (f: any, face?: number) => { f.wander = 99; f.tx = f.x; f.tz = f.z; if (face !== undefined) f.face = face; };

function lure(pack: number, seed: number, kinds?: string[]) {
  const g = stage(pack, { seed, kinds }), a = Math.atan2(4 - g.P.x, 60 - g.P.z); g.me.x = g.P.x + Math.sin(a) * 26; g.me.z = g.P.z + Math.cos(a) * 26;
  const w = { foes: g.foes, hero: g.me, sense: g.sense, map: { rounds: F.solids().list }, get time() { return g.time; }, step(_: number, m: any) { if (m) { const v = m.run ? 10.5 : 6.2, s = F.slide(g.me.x + m.x * v * DT, g.me.z + m.z * v * DT, F.BODY.r, 0); g.me.x = s.x; g.me.z = s.z; } g.me.gait = m ? m.run ? 'run' : 'walk' : 'still'; g.tick(); } };
  const r = B.lure(w, 60); g.end(); return r;
}
const SEVEN = ['fox', 'horn', 'fox', 'spore', 'fox', 'horn', 'fox'];
if (process.argv[2] === 'bot') {
  const N = +process.argv[3] || 20; console.log(`들판에서 한 마리만 꾀어내기, 시드 1~${N}\n무리 | 적 | 성공 | 둘 넘게 깸 | 60초 넘김 | 못 떼어 냄 | 숨을 바위 없음 | 평균(초)`);
  for (const seven of [false, true]) for (let i = 0; i < 7; i++) { const c: any = { lured: 0, many: 0, late: 0, close: 0, norock: 0 }; let t = 0; for (let s = 1; s <= N; s++) { const r = lure(i, s, seven ? SEVEN : undefined); c[r.result]++; if (r.result === 'lured') t += r.time; } console.log(`${i} | ${seven ? '일곱' : F.PACKS[i].kinds.join()} | ${c.lured} | ${c.many} | ${c.late} | ${c.close} | ${c.norock} | ${(t / (c.lured || 1)).toFixed(1)}`); }
  process.exit(0);
}

/* ---------------- 숨을 곳 ---------------- */
test('숨을 곳: 보통 무리마다 바위 둘과 풀숲 하나 이상이 있고, 바위는 주인공보다 높다', () => {
  for (const p of F.PACKS) if (!p.boss) {
    const r = F.HIDES.filter(h => { const d = Math.hypot(h[0] - p.x, h[1] - p.z); return d > 10 && d < 17; }); assert.ok(r.length >= 2, `${p.x},${p.z} 바위 ${r.length}`);
    assert.ok(F.GRASS.some(h => Math.hypot(h[0] - p.x, h[1] - p.z) < 14.5), `${p.x},${p.z} 풀숲`);
  }
  for (const h of F.HIDES) assert.ok(h[2] * 0.9 >= 1.8, h + '');
});
test('숨기: 바위 뒤에 서면 온 무리가 이쪽을 보고 있어도 5초 동안 아무도 모른다', () => {
  let n = 0; for (let i = 0; i < 7; i++) for (const h of F.HIDES) {
    const p = F.PACKS[i], d = Math.hypot(h[0] - p.x, h[1] - p.z); if (d < 10 || d > 17) continue; const g = stage(i), ux = (h[0] - p.x) / d, uz = (h[1] - p.z) / d, r = h[2] * 0.82 + 0.8; g.me.x = h[0] + ux * r; g.me.z = h[1] + uz * r; n++;
    g.go(5, () => { for (const f of g.foes) hold(f, Math.atan2(g.me.x - f.x, g.me.z - f.z)); }); assert.ok(g.foes.every(f => mind(g, f).state === 'calm'), `무리 ${i} 바위 ${h} ` + g.foes.map(f => mind(g, f).state)); g.end();
  } assert.ok(n >= 14, n + '');
});
test('숨기: 풀숲 가운데에 20초 앉아 있어도 열에 여덟은 들키지 않는다 (풀숲마다 시드 30)', () => {
  const rows: string[] = []; for (const [i, q] of F.GRASS.entries()) { const pack = F.PACKS.map((p, k) => ({ k, d: p.boss ? 999 : Math.hypot(p.x - q[0], p.z - q[1]) })).sort((a, b) => a.d - b.d)[0].k; let found = 0; for (let s = 1; s <= 30; s++) { const g = stage(pack, { seed: s }); g.me.x = q[0]; g.me.z = q[1]; for (let t = 0; t < 20; t += DT) { g.tick(); if (g.foes.some(f => mind(g, f).state === 'alert')) { found++; break; } } g.end(); } rows.push(`${i}:${found}`); assert.ok(found <= 6, `풀숲 ${i} (무리 ${pack}): 30번에 ${found}번 들킴`); } console.log('      들킨 수/30 ' + rows.join(' '));
});
test('숨기: 풀숲에서는 절반 거리에서만 보인다. 뛰어오르면 드러난다', () => {
  for (let i = 0; i < 7; i++) { const g = stage(i), f = g.foes[0], sight = F.KINDS[f.kind].sight, q = F.GRASS.map(q => ({ q, d: Math.hypot(q[0] - f.x, q[1] - f.z) })).sort((a, b) => a.d - b.d)[0]; for (const o of g.foes) if (o !== f) o.dead = true;
    const put = (d: number) => { f.x = q.q[0] + d; f.z = q.q[1]; f.hx = f.tx = f.x; f.hz = f.tz = f.z; hold(f, -Math.PI / 2); }; let near = 0, far = 0; g.me.x = q.q[0]; g.me.z = q.q[1]; g.tick(); assert.ok(g.field.hidden, '숨음 표시 ' + i);
    for (let d = 2; d < sight; d += 0.5) { put(d); if (F.trace(f.x, 1.2, f.z, g.me.x, 1.1, g.me.z, 0.02) >= 0) continue; const s = g.sense.canSee(f, g.me.x, 0, g.me.z, 1.1, 0.5); if (s) near = Math.max(near, d); else far = far || d; }
    assert.ok(near <= sight / 2 + 0.01, `${f.kind} 풀숲에서 ${near} m까지 보임`); g.me.y = 1.5; g.tick(); assert.equal(g.field.hidden, false, '공중'); g.end(); }
});
test('다가가기: 등 뒤에서 걸어가면 4 m까지 들키지 않고, 뛰어가면 8 m 안에서 돌아본다', () => {
  for (const [i, kind] of [[0, 'fox'], [1, 'horn'], [2, 'spore'], [7, 'giant']] as const) for (const gait of ['walk', 'run'] as const) {
    const g = stage(i), f = g.foes.find(f => f.kind === kind); for (const o of g.foes) if (o !== f) o.dead = true; hold(f); const v = gait === 'run' ? 10.5 : 6.2, a = f.face + Math.PI; let d = 20; g.me.gait = gait;
    while (d > 4.05) { d -= v * DT; hold(f); g.me.x = f.x + Math.sin(a) * d; g.me.z = f.z + Math.cos(a) * d; g.tick(); if (mind(g, f).state !== 'calm') break; }
    if (gait === 'walk') assert.ok(d <= 4.05, `${kind} 걸어서 ${d.toFixed(1)} m에서 들킴`); else assert.ok(d < 8.2 && d > 4.05, `${kind} 뛰어서 ${d.toFixed(1)} m`); g.end();
  }
});
test('소리: 기둥이 무너지면 25 m, 마법이 터지면 10 m 안의 적이 돌아보고, 한 무리에서 한 마리만 보러 온다', () => {
  for (const [kind, r] of [['crash', 25], [10, 10]] as const) for (const d of [r - 1.5, r + 4]) { const g = stage(3); g.me.x = g.P.x + 60; g.me.z = g.P.z; g.go(0.3); for (const f of g.foes) hold(f, 0); const far = Math.max(...g.foes.map(f => f.x)); void far;
    const f0 = g.foes[0]; for (const [k, f] of g.foes.entries()) { f.x = f0.x + (k - 1) * 0.6; f.z = f0.z; } g.field.noiseAt(f0.x, f0.z + d, kind); g.go(1.6); const n = g.foes.filter(f => mind(g, f).state !== 'calm').length, go = g.seen('scout'); if (d < r) { assert.ok(n === 3 && go === 1, `${kind} ${d}: ${n}, ${go}`); } else assert.equal(n, 0, `${kind} ${d}`); g.end(); }
});
test('꾀어내기: 봇이 어느 무리에서든 한 마리만 떼어 낸다. 일곱으로 늘려도 된다 (시드 1~10)', () => {
  let a = 0, b = 0; for (let i = 0; i < 7; i++) for (let s = 1; s <= 10; s++) { if (lure(i, s).result === 'lured') a++; if (lure(i, s, SEVEN).result === 'lured') b++; } console.log(`      있는 무리 ${a}/70, 일곱 ${b}/70`); assert.ok(a >= 63 && b >= 63, `${a}, ${b}`);
});

/* ---------------- 화면 밖 ---------------- */
/* 닿기 0.5초 전에 화면 밖에 있던 공격만 센다. 물리는 순간의 적은 주인공 곁이라 늘 화면 안이다.
   late: 화면 안에서 시작했다가 카메라가 돌아가 화면 밖이 된 공격. 이때는 알 수 있는 순간 바로 뜬다 */
test('화면 밖 공격: 닿기 0.5초 전에 화면 밖에 있던 공격은 모두 그 전에 화살표가 떴다', () => {
  const c: any = { hits: 0, off: 0, told: 0, late: 0, twice: 0, least: 9 }, bad: string[] = [], short: any = {};
  for (let i = 0; i < 8; i++) for (const half of [0.36, 0.85]) for (let s = 1; s <= 4; s++) {
    const g = stage(i, { seed: s }), R = F.rng(s * 31 + i), warn = new Map<any, any>(), P = g.P, was: Map<any, boolean>[] = []; let yaw = R() * TAU, turn = 0, went = 0; g.me.x = P.x; g.me.z = P.z + 7; g.me.gait = 'run'; g.go(0.1); for (const f of g.foes) g.sense.hit(f, g.me);
    for (let t = 0; t < 40; t += DT) {
      g.field.hp = 100; if (R() < 0.01) turn = (R() - 0.5) * 3; if (R() < 0.01) went = R() * TAU; yaw += turn * DT; const q = F.slide(g.me.x + Math.sin(went) * 4 * DT, g.me.z + Math.cos(went) * 4 * DT, F.BODY.r, 0); if (Math.hypot(q.x - P.x, q.z - P.z) < 11) { g.me.x = q.x; g.me.z = q.z; }
      g.me.eye = { x: g.me.x - Math.sin(yaw) * 5, z: g.me.z - Math.cos(yaw) * 5, face: yaw, half }; const n = g.log.length; g.tick();
      const now = new Map<any, boolean>(); for (const f of g.foes) now.set(f, !g.sense.onScreen(f.x, f.y + 1, f.z)); for (const q of g.field.shots) now.set(q, !g.sense.onScreen(q.x, q.y, q.z)); was.push(now); if (was.length > 31) was.shift();
      for (const e of g.log.slice(n)) { if (e.type === 'warn') { if (warn.has(e.key)) c.twice++; else warn.set(e.key, e); } else if (e.type === 'hurt') { c.hits++; if (!was[0].get(e.from)) continue; c.off++; const w = warn.get(e.from.kind === 'ring' ? e.from : e.from.swing), lead = w ? e.at - w.at : -1; if (!w || lead > 3) { bad.push(`${e.who} 무리 ${i} 시드 ${s} ${t.toFixed(1)}초 ${e.from.kind}`); continue; } if (w.late) { c.late++; c.lateLeast = Math.min(c.lateLeast ?? 9, lead); } else { c.told++; c.least = Math.min(c.least, lead); if (lead < 0.49) short[e.who] = (short[e.who] || 0) + 1; } } }
    } g.end();
  } console.log('      ' + JSON.stringify({ ...c, short, bad: bad.length }), bad.slice(0, 5)); assert.ok(c.off > 20, '화면 밖에서 맞은 수 ' + c.off); assert.deepEqual(bad, []); assert.equal(c.twice, 0, '두 번 알림'); assert.ok(c.least >= 0.49, '가장 짧은 알림 ' + c.least);
});
test('셈: 모든 적의 눈과 귀가 한 프레임에 0.3 ms를 넘지 않는다', () => {
  const run = I.createRun(1, { range: true }), field = F.createField(), me: any = { x: 0, y: 0, z: 0, gait: 'run' }; field.fill(run); const R = F.rng(5), all: number[] = []; for (let i = 0; i < 6000; i++) { if (i % 60 === 0) { const p = F.PACKS[Math.floor(R() * 8)]; me.x = p.x + R() * 16 - 8; me.z = p.z + R() * 16 - 8; } const at = performance.now(); field.sense.update(DT, { ...me, grass: false, away: false }, { x: me.x, z: me.z, face: 0, half: 0.5 }); all.push(performance.now() - at); field.sense.events.length = 0; }
  const s = all.slice(600).sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length; console.log(`      적 ${run.foes.length}마리: 평균 ${mean.toFixed(4)} ms, 99% ${s[Math.floor(s.length * 0.99)].toFixed(4)} ms (이 컴퓨터에서 잰 값)`); assert.ok(mean < 0.3 && s[Math.floor(s.length * 0.99)] < 0.3);
});

/* ---------------- 미니맵의 셈 ---------------- */
test('미니맵: 보는 쪽이 위다. 앞은 위, 오른쪽은 오른쪽에 찍힌다', () => {
  for (const yaw of [0, 0.7, 2, -2.4]) { const face = yaw + Math.PI, me = { x: 3, z: 50 }, ahead = M.place(me, face, me.x - Math.sin(yaw) * 20, me.z - Math.cos(yaw) * 20, 40), right = M.place(me, face, me.x + Math.cos(yaw) * 20, me.z - Math.sin(yaw) * 20, 40); // 본체: 앞은 (-sin yaw, -cos yaw), 오른쪽은 (cos yaw, -sin yaw)
    assert.ok(Math.abs(ahead.up - 0.5) < 1e-9 && Math.abs(ahead.right) < 1e-9, JSON.stringify(ahead)); assert.ok(Math.abs(right.right - 0.5) < 1e-9 && Math.abs(right.up) < 1e-9, JSON.stringify(right)); assert.equal(M.place(me, face, me.x + 60, me.z, 40).out, true); }
  const p = M.pull({ right: 3, up: 4, out: true }, 0.87); assert.ok(Math.max(Math.abs(p.right), Math.abs(p.up)) <= 0.8701);
});
test('미니맵: 구역 전체가 지도 안에 들고, 길은 풀밭 위에 있다', () => {
  const g = M.ground(F as any); assert.equal(g.px.length, g.w * g.h * 4); for (const p of [F.START, F.STALL, ...F.PACKS, ...Object.values<any>(F.MARKS)]) { const A = M.AREAS[F.zoneOf(p.z).id]; /* 저마다 제 구역의 지도 안에 */ assert.ok(p.x > A.x0 + 4 && p.x < A.x1 - 4 && p.z > A.z0 + 4 && p.z < A.z1 - 4); }
  for (const l of F.PATHS) for (const [x, z] of l) assert.ok(F.edge(x, z) < 0);
});
test('화살표: 뒤에서 오면 아래, 오른쪽에서 오면 오른쪽에 뜨고 화면을 벗어나지 않는다', () => {
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) { for (let t = -3.14; t < 3.14; t += 0.1) { const a = M.arrow(t, w, h); assert.ok(a.x > 20 && a.x < w - 20 && a.y > 20 && a.y < h - 20); } assert.ok(M.arrow(Math.PI, w, h).y > h / 2 && M.arrow(1.57, w, h).x > w / 2 && M.arrow(-1.57, w, h).x < w / 2); }
});
test('구역 지도: 다섯 크기와 PC에서 지도, 제목, 설명, 닫기가 겹치지 않고 화면 안이다', () => {
  for (const [w, h] of [[320, 568], [390, 844], [412, 915], [844, 390], [915, 412], [1280, 720]]) for (const safe of [undefined, w < h ? { t: 47, r: 0, b: 34, l: 0 } : { t: 0, r: 47, b: 21, l: 47 }]) {
    const s = M.sheet(w, h, safe), list = Object.entries({ map: s.map, title: s.title, legend: s.legend, close: s.close }), e = safe || { t: 0, r: 0, b: 0, l: 0 }; assert.ok(s.close.w >= 44 && s.close.h >= 44); assert.ok(s.map.w > 90 && s.map.h > 90, `${w}×${h} 지도 ${s.map.w.toFixed(0)}×${s.map.h.toFixed(0)}`);
    for (const [k, b] of list) { assert.ok(b.x >= e.l - 0.5 && b.y >= e.t - 0.5 && b.x + b.w <= w - e.r + 0.5 && b.y + b.h <= h - e.b + 0.5, `${w}×${h} ${k} ${JSON.stringify(b)}`); for (const [q, d] of list) if (k < q) assert.ok(b.x + b.w <= d.x + 0.5 || d.x + d.w <= b.x + 0.5 || b.y + b.h <= d.y + 0.5 || d.y + d.h <= b.y + 0.5, `${w}×${h} ${k}·${q} 겹침`); }
  }
});
console.log(`모두 확인 ${ok}가지`);
