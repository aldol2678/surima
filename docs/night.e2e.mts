/* 9서클 "바닥 없는 밤"(s155)의 판정과 땅을 실제 게임 페이지에서 확인한다: node docs/night.e2e.mts [이름 일부]
 * 끌림의 셈은 night.test.mts, 그릇의 모양은 terrain.rs도 본다. 우두머리가 걸어 다닐 때의 피해와 잡몹이 끌려오는 시간은 night.measure.mts가 잰다. 재미와 폰의 속도는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
import { enter as into, VP } from './meteor.bots.mts';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]!;
const PC = { vp: VP }, enter = async (p: any, who = '', seed = 11) => { await into(p, who, seed, 's155'); await p.evaluate(() => {
  // 쏘고 나서 방출까지 흘린다. each는 프레임마다 앞에서 부른다. ms: 한 프레임의 길이
  (window as any).pass = (ms = 1000 / 60, each?: () => void) => { const w = window as any; log.length = 0; w.clock = 0; for (let i = 0; i < 500 && log.length < 6; i++) { w.clock += Math.min(0.05, ms / 1000); each?.(); V.field.hp = 100; __frame(ms); } return log.slice(); };
}); };

test('쏠 때 겨눈 자리에서 1.5초부터 0.5초마다 다섯 번, 4.5초에 한 번 때린다. 돌아서도, 걸어도, 강풍이 불어도 그대로다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out: any[] = []; for (const sky of ['clear', 'gale']) {
      only('none'); at(8, 180); __T.frames(5); V.air.hold(sky); __T.frames(60); const spot = fire(8, 196), hits = pass(1000 / 60, () => { player.yaw += 0.03; player.pitch = -0.4; __T.walk(1, 0.3); }); __T.walk(0, 0); const before = E.at(spot[0]!, spot[1]!); step(180); out.push({ sky, spot, hits, n: log.length, before, bottom: E.at(spot[0]!, spot[1]!) }); at(0, 20); __T.frames(60);
    } return out;
  });
  for (const { sky, spot, hits, n, bottom } of r) {
    console.log(`      ${sky}: ${hits.map((h: any) => h.t.toFixed(2) + '초 ' + h.d.toFixed(0)).join(' · ')}, 바닥 ${bottom} m`); assert.equal(n, 6); [1.5, 2, 2.5, 3, 3.5, 4.5].forEach((t, i) => assert.ok(Math.abs(hits[i].t - t) < 0.04, sky + ' ' + hits[i].t));
    for (const h of hits) assert.ok(Math.hypot(h.x - spot[0], h.z - spot[1]) < 1e-6 && Math.abs(h.r - 14) < 1e-9); assert.deepEqual(hits.map((h: any) => Math.round(h.d * 100) / 100), [48, 48, 48, 48, 48, 240]); assert.ok(bottom >= -11 && bottom < -10.95, '바닥 ' + bottom);
  }
});

test('몸의 겉면까지 0 · 7 · 14 m에서 합계 480 · 336 · 192(지속과 방출이 반씩), 그 밖은 0. 덜 충전하면 좁고 약하다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('fox'), R = InvasionRules.KINDS.fox.radius, out: any[] = []; for (const [d, c] of [[0, 1], [3.5, 1], [7, 1], [10.5, 1], [13.99, 1], [14.05, 1], [0, 0], [2.4, 0], [2.6, 0], [0, 0.5], [8.2, 0.5], [8.3, 0.5]] as const) {
      at(8, 180); __T.frames(3); const s = fire(8, 194, c), x = s[0] + (d > 0 ? d + R : 0); f.hp = f.max = 5000; let hold = 0, was = 5000; const hits = pass(1000 / 60, () => { if (log.length >= 5 && !hold) hold = 5000 - f.hp + 1e-9; pin(f, x, s[1]); f.tick = 0; f.wet = 0; was = f.hp; }); out.push([d, c, hold, was - f.hp, hits[0].r, hits[0].d * 5 + hits[5].d]); at(0, 20); __T.frames(20);
    } return out;
  });
  for (const [d, c, hold, burst, R, D] of r) { const want = d > R ? 0 : D * (1 - 0.6 * d / R); console.log(`      충전 ${c}, ${d} m: 지속 ${hold.toFixed(1)} + 방출 ${burst.toFixed(1)} = ${(hold + burst).toFixed(1)} (셈 ${want.toFixed(1)}, 반지름 ${R})`); assert.ok(Math.abs(hold + burst - want) < 1.5 && Math.abs(hold - burst) < 1.5, `${d} m ${hold} ${burst} ${want}`); }
  const full = (d: number) => { const q = r.find((q: number[]) => q[0] === d && q[1] === 1)!; return q[2] + q[3]; }; assert.ok(Math.abs(full(0) - 480) < 0.5 && Math.abs(full(7) - 336) < 0.5 && Math.abs(full(13.99) - 192) < 0.5 && full(14.05) < 0.01);
});

test('60 · 30 · 15프레임에서 피해의 합과 맞는 횟수가 같고, 끌려온 자리도 같다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('fox'), R = InvasionRules.KINDS.fox.radius, out: any[] = []; for (const ms of [1000 / 60, 1000 / 30, 1000 / 15, 77]) {
      const row: any = { fps: Math.round(1000 / ms), fix: [], n: 0 }; for (const d of [0, 7, 13.99]) { at(8, 180); __T.frames(3); const s = fire(8, 194); f.hp = f.max = 5000; const hits = pass(ms, () => { pin(f, s[0]! + (d ? d + R : 0), s[1]!); f.tick = f.wet = 0; }); row.fix.push(5000 - f.hp); row.n = hits.length; at(0, 20); __T.frames(20); }
      // 놓아두면: 가장자리에서 끌려오며 맞는다
      at(8, 180); __T.frames(3); const s = fire(8, 194); f.hp = f.max = 5000; let last = [0, 0]; pin(f, s[0]! + 13, s[1]!); const kept = pass(ms, () => { if (clock < 1) pin(f, s[0]! + 13, s[1]!); f.tick = f.wet = 0; last = [f.x - s[0]!, f.z - s[1]!]; }); row.free = 5000 - f.hp; row.end = last; row.free_n = kept.length; out.push(row); at(0, 20); __T.frames(20);
    } return out;
  });
  for (const o of r) { console.log(`      ${o.fps}프레임: 0 · 7 · 14 m에 붙들어 ${o.fix.map((x: number) => x.toFixed(1)).join(' · ')}, 13 m에서 끌려오며 ${o.free.toFixed(1)}, 방출 때 가운데에서 ${Math.hypot(...(o.end as [number, number])).toFixed(2)} m`); assert.equal(o.n, 6); assert.equal(o.free_n, 6); o.fix.forEach((x: number, i: number) => assert.ok(Math.abs(x - r[0].fix[i]) < 0.01, o.fps + ' ' + x)); assert.ok(Math.abs(o.free - r[0].free) < 5, `${o.free} ${r[0].free}`); }
});

test('잡몹은 가운데로 끌려와 압축 동안 붙들리고, 방출 때 바깥으로 밀린다. 14 m 밖의 적은 끌리지 않는다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = V.field.packs.flatMap((q: any) => q.foes).filter((f: any) => !f.dead && ['fox', 'horn', 'spore'].includes(f.kind)).slice(0, 7); run.foes = run.foes.filter((f: any) => fs.includes(f) || (V.dropFoe(f.id), false)); at(8, 184); __T.frames(3); const s = fire(8, 194), spots = [[3, 0], [0, 8], [-10, 0], [6, 9], [-8, -8], [13, 0], [0, 15.5]];
    fs.forEach((f: any, i: number) => { pin(f, s[0]! + spots[i]![0]!, s[1]! + spots[i]![1]!); f.hp = f.max = 5000; f.face = 0; }); const d = (f: any) => Math.hypot(f.x - s[0]!, f.z - s[1]!), start = fs.map(d), path: number[][] = [], acts = new Set<string>(), R = InvasionRules.KINDS[fs[6].kind].radius, out6 = { frames: 0, pull: 0 }; let was6 = start[6];
    let t = 0; pass(1000 / 60, () => { t = clock; path.push([t, ...fs.map(d)]); { const g = fs[6], at = d(g); if (Math.min(at, was6) - R > 14.05 && t < 4.45) { out6.frames++; out6.pull = Math.max(out6.pull, Math.hypot(g.kx, g.kz)); } was6 = at; } if (t > 3.6 && t < 4.4) for (const f of fs.slice(0, 6)) acts.add(f.act); }); const out: any = { out6, kinds: fs.map((f: any) => f.kind), start, acts: [...acts], at1: path.find(q => q[0]! > 0.98)!.slice(1), shut: path.find(q => q[0]! > 3.5)!.slice(1), end: path.at(-1)!.slice(1), kick: fs.map((f: any) => (f.kx * (f.x - s[0]!) + f.kz * (f.z - s[1]!)) / (d(f) || 1)) };
    out.near = fs.map((_: any, i: number) => path.find(q => q[i + 1]! < 2)?.[0] ?? null); return out;
  });
  r.kinds.forEach((k: string, i: number) => console.log(`      ${k} ${r.start[i].toFixed(1)} m → 3.5초에 ${r.shut[i].toFixed(1)} m → 방출 때 ${r.end[i].toFixed(1)} m (2 m 안에 든 때 ${r.near[i]?.toFixed(2) ?? '-'}초, 방출의 밀림 ${r.kick[i].toFixed(1)} m/s)`));
  for (let i = 0; i < 6; i++) { assert.ok(r.shut[i] < 2.6 && r.end[i] < 2.2, r.kinds[i] + ' ' + r.shut[i]); assert.ok(r.kick[i] > 0.5, '밖으로 밀리지 않았다 ' + r.kick[i]); } assert.ok(r.out6.frames > 30 && r.out6.pull === 0, `14 m 밖의 적이 끌렸다 ${r.out6.pull} (${r.out6.frames}장면)`); // 끝자리로 보지 않는다. 쉬던 적은 어슬렁거리다 스스로 들어오기도 한다 assert.ok(!r.acts.includes('windup') && !r.acts.includes('leap'), '붙들린 적이 공격을 준비한다 ' + r.acts);
});

test('주인공도 약하게 끌린다: 가만히 서면 7 m 앞까지만, 프레임 수와 무관하게. 걸어도 벗어나고, 블링크가 나가고, 다치지 않는다. 14 m 밖은 그대로다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none'); const far = (s: number[]) => Math.hypot(player.pos.x - s[0]!, player.pos.z - s[1]!), go = (d: number, ms = 1000 / 60, each?: (s: number[], t: number) => void, c = 1) => {
      at(8, 180); __T.frames(3); const s = fire(8, 194, c) as number[]; at(s[0]!, s[1]! - d); let was = 100, hurt = 0, at1 = d; pass(ms, () => { if (clock < 1) at1 = far(s); hurt = Math.max(hurt, was - V.field.hp); each?.(s, clock); was = 100; });
      const q = { d, at1, end: far(s), aside: Math.abs(player.pos.x - s[0]!), hurt }; __T.walk(0, 0); at(0, 20); __T.frames(30); return q; };
    const still = [14.5, 13.9, 12, 10, 8, 7, 4].map(d => go(d)), fps = [1000 / 30, 1000 / 15, 77].map(ms => go(12, ms)), half = go(6.5, 1000 / 60, undefined, 0.4);
    const out = [12, 8, 5.5].map(d => { let t0 = -1; keys.KeyC = true; const q = go(d, 1000 / 60, (s, t) => { if (t > 1.4) { __T.walk(0, -1); if (t0 < 0 && far(s) > 14) t0 = t - 1.4; } }); keys.KeyC = false; return [d, t0, q.end]; });
    const hops = [1.2, 2.5, 4].map(when => { let from = -1, to = -1; go(9, 1000 / 60, (s, t) => { player.yaw = 0; if (from < 0 && t > when) { from = far(s); keys.KeyW = true; V.roll(); keys.KeyW = false; to = far(s); } }); return [when, from, to]; });
    return { still, fps, half, out, hops };
  });
  for (const q of r.still) console.log(`      ${q.d} m에 가만히: 방출 때 ${q.end.toFixed(2)} m`); console.log(`      12 m에서 30·15·13프레임: ${r.fps.map((q: any) => q.end.toFixed(2)).join(' · ')} m, 40% 충전의 6.5 m에서 ${r.half.end.toFixed(2)} m`);
  for (const [d, t, end] of r.out) console.log(`      ${d} m에서 흡입 중에 걸어 14 m 밖까지 ${t < 0 ? '못 나감' : t.toFixed(2) + '초'} (방출 때 ${end.toFixed(1)} m)`); for (const [t, a, b] of r.hops) console.log(`      ${t}초의 블링크: ${a.toFixed(1)} → ${b.toFixed(1)} m`);
  assert.ok(Math.abs(r.still[0].end - 14.5) < 0.02, '밖에서 끌렸다 ' + r.still[0].end); for (const q of r.still.slice(1)) { assert.ok(Math.abs(q.at1 - q.d) < 0.05, '점화에 끌렸다 ' + q.at1); assert.ok(q.end > Math.min(q.d, 7) - 0.1, `${q.d} m → ${q.end}`); assert.ok(q.aside < 0.1 && q.hurt === 0, JSON.stringify([q.aside, q.hurt])); }
  assert.ok(r.still[1].end < 12.5 && r.still[3].end < 7.6, '거의 끌리지 않는다'); assert.ok(Math.abs(r.still.at(-1).end - 4) < 0.05); for (const q of r.fps) assert.ok(Math.abs(q.end - r.still[2].end) < 0.1, `${q.end} ${r.still[2].end}`);
  for (const [d, t] of r.out) assert.ok(t > 0 && t < 3, `${d} m에서 걸어 나오지 못한다 ${t}`); for (const [t, a, b] of r.hops) assert.ok(b - a > 4, `${t}초의 블링크 ${a} → ${b}`);
});

test('그릇은 반지름 14 m, 깊이 11 m로 매끈하고, 그 반지름에 2 m 둑의 마루가 선다. 가운데에 있던 주인공은 다치지 않고 여덟 방향으로 걸어 나온다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none'); at(8, 180); __T.frames(5); const s = fire(8, 194) as [number, number]; pass(1000 / 60, () => at(s[0] + 3, s[1])); let low = 0, hurt = 0; V.field.hp = 100; for (let i = 0; i < 240; i++) { __frame(); low = Math.min(low, player.pos.y - 1.7); hurt = Math.max(hurt, 100 - V.field.hp); }
    let deep = 0, high = 0, odd = 0, all = 0; const crest: number[][] = []; /* 나무와 물건의 밑은 어느 주문에도 파이지 않는다. 그 둘레만 그릇과 다르다 */ for (let k = 0; k < 16; k++) for (let d = 0; d < 20; d += 0.25) { const h = E.at(s[0] + d * Math.sin(k * Math.PI / 8), s[1] + d * Math.cos(k * Math.PI / 8)); deep = Math.min(deep, h); high = Math.max(high, h); if (d < 19) { all++; const q = (18.667 ** 2 - d * d) / (18.667 ** 2 - 196); if (Math.abs(h - (d < 14 ? 2 - 13 * (1 - (d / 14) ** 2) : q > 0 ? 2 * q * q : 0)) > 0.15) odd++; } }
    for (let k = 0; k < 16; k++) { let best = 0, top = -9; for (let d = 12; d < 17; d += 0.125) { const h = E.at(s[0] + d * Math.sin(k * Math.PI / 8), s[1] + d * Math.cos(k * Math.PI / 8)); if (h > top) { top = h; best = d; } } crest.push([best, top]); }
    const out: number[][] = []; for (let k = 0; k < 8; k++) { at(s[0], s[1]); __T.frames(2); const y0 = player.pos.y - 1.7; player.yaw = k * Math.PI / 4; let i = 0, off = 0; for (; i < 60 * 15; i++) { __T.walk(-Math.sin(player.yaw), -Math.cos(player.yaw)); __frame(); off = Math.max(off, Math.abs(player.pos.y - 1.7 - E.at(player.pos.x, player.pos.z))); if (Math.hypot(player.pos.x - s[0], player.pos.z - s[1]) > 19) break; } __T.walk(0, 0); __T.frames(2); out.push([y0, Math.hypot(player.pos.x - s[0], player.pos.z - s[1]), i, off]); }
    return { low, hurt, deep, high, crest, odd: odd / all, steep: physEngine.digSteepest(), waiting: E.seen.waiting, out };
  });
  console.log(`      깊이 ${-r.deep} m, 둑의 마루 ${mid(r.crest.map((c: number[]) => c[0]!))} m에 ${mid(r.crest.map((c: number[]) => c[1]!)).toFixed(2)} m, 자로 잰 그릇과 0.15 m 안에서 같은 곳 ${(100 - 100 * r.odd).toFixed(1)}%, 가파름 ${r.steep}, 나오기까지 ${r.out.map((o: number[]) => (o[2]! / 60).toFixed(1)).join('·')}초`); assert.ok(r.deep >= -11 && r.deep < -10.95, '바닥 ' + r.deep); assert.ok(r.high <= 2 && r.odd < 0.15, r.high + ' ' + r.odd); assert.ok(Math.abs(mid(r.crest.map((c: number[]) => c[0]!)) - 14) <= 0.25 && mid(r.crest.map((c: number[]) => c[1]!)) > 1.75, JSON.stringify(r.crest)); assert.ok(r.steep <= 32 && r.low < -9 && r.hurt === 0 && r.waiting === 0, JSON.stringify([r.steep, r.low, r.hurt, r.waiting])); for (const [y0, d, , off] of r.out) { assert.ok(y0 < -10.4, y0 + ''); assert.ok(d > 19, '갇힘 ' + d); assert.ok(off < 0.05, '땅에서 뜨거나 묻힘 ' + off); }
});

test('끌려온 적은 그릇에 갇히지 않는다: 땅에 묻히거나 뜨지 않고, 밖에 선 주인공에게 걸어 나온다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = V.field.packs.flatMap((q: any) => q.foes).filter((f: any) => !f.dead && ['fox', 'horn'].includes(f.kind)).slice(0, 4); run.foes = run.foes.filter((f: any) => fs.includes(f) || (V.dropFoe(f.id), false)); at(8, 178); __T.frames(3); const s = fire(8, 194) as [number, number]; fs.forEach((f: any, i: number) => { pin(f, s[0] + [4, -6, 0, 5][i]!, s[1] + [3, 2, 8, -7][i]!); f.hp = f.max = 1e5; }); pass(); let off = 0, low = 0; const out = fs.map(() => -1), t0 = clock;
    for (let i = 0; i < 60 * 14 && out.some((x: number) => x < 0); i++) { at(s[0], s[1] - 19); for (const f of fs) if (V.field.sense) V.field.sense.hit(f, player.pos); step(1); fs.forEach((f: any, k: number) => { const g = V.low(f.x, f.z); low = Math.min(low, f.y); if (i > 120 && Math.hypot(f.kx, f.kz) < 1 && f.act !== 'leap' && f.act !== 'bite') off = Math.max(off, g - f.y); if (out[k]! < 0 && Math.hypot(f.x - s[0], f.z - s[1]) > 12.5) out[k] = clock - t0; // 뿔멧은 가장자리에 올라서면 멈춰 돌진을 준비한다
      }); }
    return { kinds: fs.map((f: any) => f.kind), out, off, low };
  });
  console.log(`      가장 낮게 ${r.low.toFixed(1)} m, 그릇 밖으로 나온 때 ${r.kinds.map((k: string, i: number) => k + ' ' + r.out[i].toFixed(1) + '초').join(' · ')}`); assert.ok(r.low < -8); assert.ok(r.off < 0.3, '묻힘 ' + r.off); for (const t of r.out) assert.ok(t > 0, '갇힘');
});

for (const [who, name] of [['giant', '이끼거인'], ['lord', '제방의 늪왕'], ['ancient', '나이테 기어가는 고목']] as const) test(`${name}은 끌리지 않는다. 몸 안에 열리면 배율을 뺀 피해의 합이 480이다`, PC, async (p) => {
  await enter(p, who);
  const r = await p.evaluate(() => {
    const f = boss(), hp0 = f.hp, out: any = { hp0 }; f.hp = f.max = 9000; const d = 16, l = Math.hypot(player.pos.x - f.x, player.pos.z - f.z) || 1; at(f.x + (player.pos.x - f.x) / l * d, f.z + (player.pos.z - f.z) / l * d); const s = fire(f.x, f.z, 1, 0) as [number, number], was: number[] = []; let last = f.hp, weak = 1, dragged = 0; const parts: number[] = [];
    pass(1000 / 60, () => { if (last - f.hp > 5) parts.push((last - f.hp) / weak); f.x = s[0]; f.z = s[1]; f.burn = 0; last = f.hp; weak = V.weak(f, 'magnet'); was.push(f.hp); dragged = Math.max(dragged, Math.hypot(f.kx, f.kz)); }); parts.push((last - f.hp) / weak); out.parts = parts; out.dragged = dragged; step(120, () => { f.x = s[0]; f.z = s[1]; }); out.stand = f.y - V.low(f.x, f.z); out.n = log.length; return out;
  });
  const sum = r.parts.reduce((a: number, b: number) => a + b, 0); console.log(`      본래 체력 ${r.hp0}, 배율을 뺀 피해 ${r.parts.map((x: number) => x.toFixed(0)).join('+')} = ${sum.toFixed(1)}, 끌림 ${r.dragged} m/s, 몸이 땅에서 ${r.stand.toFixed(2)} m`); assert.ok(Math.abs(sum - 480) < 2, sum + ''); assert.equal(r.parts.length, 6); assert.equal(r.n, 6); assert.equal(r.dragged, 0); assert.ok(Math.abs(r.stand) < 0.05);
});

test('맞혔으면 빗나감을 알리지 않고, 아무도 없으면 끝난 뒤에만 알린다. 도중에 마을로 돌아가면 그친다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('fox'), out: any = {}; let miss = V.field.stats.miss || 0; at(8, 180); __T.frames(3); let s = fire(8, 194) as [number, number]; f.hp = f.max = 5000; pass(1000 / 60, () => pin(f, s[0] + 5, s[1])); step(90); out.hit = (V.field.stats.miss || 0) - miss; at(0, 20); __T.frames(60);
    miss = V.field.stats.miss || 0; at(8, 180); __T.frames(3); s = fire(8, 194) as [number, number]; const early: number[] = [], stand = () => { V.field.sense.hit(f, player.pos); f.x = s[0] + 18; f.z = s[1] - 14; }; pass(1000 / 60, () => { stand(); early.push((V.field.stats.miss || 0) - miss); }); step(90, stand); out.early = Math.max(...early); out.miss = (V.field.stats.miss || 0) - miss; at(0, 20); __T.frames(60);
    at(8, 180); __T.frames(3); fire(8, 194); step(150); log.length = 0; V.goHome(); step(240); out.after = log.length; out.left = crafts.length; out.dug = E.any; return out;
  }); assert.deepEqual([r.hit, r.early, r.miss, r.after, r.left, r.dug], [0, 0, 1, 0, 0, false], JSON.stringify(r));
});

test('바닥 없는 밤만 바뀌었다. 유성과 다른 9서클 주문은 반지름도 때도 피해도 전과 같다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const g = Growth.state(), slots = g.bookSlots.slice(), have = Growth.available, out: any = {}; Growth.available = () => Growth.data.spells; try { for (const s of Growth.data.spells) if (s.circle === 9) { g.bookSlots[0] = s.id; const q = GrowthMagic.hooks.compile(0, null); out[s.id] = [q.radius, q.damage, q.fall || 0, !!q.crater, !!q.night]; } } finally { Growth.available = have; g.bookSlots.splice(0, 4, ...slots); } return out; });
  assert.deepEqual(r.s155, [[2.5, 11.5], 480, 0, false, true]); assert.deepEqual(r.s148, [[2.5, 11.5], 480, 4, true, false]); for (const id of ['s150', 's152', 's153', 's158']) assert.deepEqual(r[id].slice(0, 3), [[2.5, 10], id === 's150' ? 0 : 480, 0], id); assert.equal(Object.values(r).filter((q: any) => q[4]).length, 1); assert.equal(Object.keys(r).length, 11);
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t; let p: any; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
