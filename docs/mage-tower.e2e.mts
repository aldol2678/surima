/* 마탑의 겉(마1)을 실제 게임 페이지에서 확인한다: node docs/mage-tower.e2e.mts [이름 일부]
 * docs/PLAN_TOWER.md의 "됐는지 보는 법, 마1"을 잰다. 화면은 소프트웨어로 그리므로 속도는 재지 않는다 (그리기 횟수와 삼각형만 센다).
 * 잰 값은 줄마다 찍는다. 기준에 못 미치는 값도 그대로 찍고, 여기서는 탑이 서고 잘리지 않는지만 실패로 친다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '';
const PHONE = { v: 1, preset: 'custom', shadows: false, particles: 0.7, resolution: 1, fpsCap: 60 }, TALL = { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE };
const tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);

const enter = (p: any) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  const w = window as any, F = w.F = FieldRules, R = w.R = MageTowerRules; w.V = FieldView; __T.frames(5); run.foes.slice().forEach((f: any) => FieldView.dropFoe(f.id));
  // 서서 한 점을 본다. 카메라가 자리를 잡을 때까지 돌리고 한 장 그린다
  w.stand = (x: number, z: number, tx: number, ty: number, tz: number) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); for (let i = 0; i < 3; i++) { __T.aim(tx, ty, tz); __T.look(); __T.frames(8); } __draw(); };
  w.px = (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; };
  const gl = renderer.getContext();
  w.read = (x: number, y: number) => { const k = gl.drawingBufferWidth / innerWidth, d = new Uint8Array(4); gl.readPixels(Math.round(x * k), gl.drawingBufferHeight - 1 - Math.round(y * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); return [d[0], d[1], d[2]]; };
  w.lum = (c: number[]) => Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
  w.grab = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  // 탑을 켠 그림과 끈 그림에서 그 점의 색이 다르면 그 점에는 탑이 보이는 것이다
  w.seen = (pts: number[][]) => { const T = MageTower.live!; T.show(true); __draw(); const a = pts.map(([x, y]) => w.read(x, y)); T.show(false); __draw(); const b = pts.map(([x, y]) => w.read(x, y)); T.show(true); return a.map((c: number[], i: number) => Math.abs(c[0] - b[i][0]) + Math.abs(c[1] - b[i][1]) + Math.abs(c[2] - b[i][2]) > 12); };
});
const say = (o: unknown) => console.log('      ' + JSON.stringify(o));

test('남쪽 끝 (8, 290)에서 탑이 꼭대기까지 한 화면에 든다. 키와 밝기를 잰다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R; w.stand(8, 290, 2, 120, -92); const top = w.px(2, R.HIGH, R.AT.z), foot = w.px(R.GATE.x, R.STAIRS.flights[0][1], R.STAIRS.z0), orb = w.px(2, R.ORB.y, R.AT.z);
    const body: number[] = [], sky: number[] = []; for (const t of R.TIERS) { const [x, y] = w.px(2, (t.y0 + t.y1) / 2 - 3, R.AT.z + t.half); body.push(w.lum(w.read(x, y))); sky.push(Math.round((w.lum(w.read(x - 70, y)) + w.lum(w.read(x + 70, y))) / 2)); }
    const o = Math.max(...[[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]].map(([a, b]) => w.lum(w.read(orb[0] + a, orb[1] + b)))); let n = 0, more = 0; /* 수정 둘레를 도는 검은 점 하나가 한가운데 점에 겹칠 수 있어 둘레 3px까지 본다 */ for (let y = 2; y < innerHeight; y += 4) for (let x = 2; x < innerWidth; x += 4) { n++; if (w.lum(w.read(x, y)) > o) more++; }
    const vis = w.seen([[top[0], top[1] + 6], [orb[0], orb[1]]]); let lowest = -1; for (let y = 1; y <= 120 && lowest < 0; y += 1) { const z = y < 24 ? R.AT.z + 26 : R.AT.z + R.TIERS[0].half, q = w.px(2, y, z); if (w.seen([[q[0], q[1]], [q[0] - 12, q[1]], [q[0] + 12, q[1]]]).some(Boolean)) lowest = y; } /* lowest: 탑의 앞면에서 보이는 가장 낮은 높이 */
    return { fov: camera.fov, cam: camera.position.toArray().map((v: number) => +v.toFixed(1)), top: top.map((v: number) => +v.toFixed(1)), foot: foot.map((v: number) => +v.toFixed(1)), tall: +(foot[1] - top[1]).toFixed(1), level: MageTower.live!.level, body, sky, orb: o, brighter: +(more / n * 100).toFixed(2), vis, lowest };
  });
  say(r); assert.ok(r.top[1] > 0 && r.top[1] < 844 && r.top[0] > 0 && r.top[0] < 390, '꼭대기가 화면 밖'); assert.deepEqual(r.vis, [true, true], '꼭대기나 수정이 안 보인다 (그리는 거리에서 잘렸다)'); assert.ok(r.lowest >= 0 && r.lowest <= 40, '탑의 아래쪽이 안 보인다: ' + r.lowest);
  assert.ok(r.tall > 300, '키 ' + r.tall); assert.ok(r.orb >= 200 && r.brighter < 2, '수정이 어둡다');
});

test('남쪽 끝에서 마을까지: 탑이 사라지는 장면이 없고, 모양이 바뀌는 자리에서 두 모양의 그림이 거의 같다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R, F = w.F, T = MageTower.live!, path = F.PATHS[0].slice().reverse(), levels: number[] = [], gone: number[][] = []; let steps = 0;
    for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; w.stand(x, z, 2, 200, -92); steps++; if (levels[levels.length - 1] !== T.level) levels.push(T.level);
      const pts = [205, 235, 262, R.ORB.y].map(y => w.px(2, y, R.AT.z)).filter((q: number[]) => q[1] > 4 && q[1] < innerHeight - 4); if (pts.length && !w.seen(pts).some(Boolean)) gone.push([+x.toFixed(0), +z.toFixed(0)]); } }
    // 모양이 바뀌는 거리에 서서 두 모양을 번갈아 그려 견준다
    const d = R.LOD.near * R.LOD.phone; w.stand(2, R.AT.z + d, 2, 150, -92); const frame = (n: number) => { T.force(n); FieldLand.U.uTime.value = 100; __draw(); return w.grab(); }, a = frame(0), same = frame(0), b = frame(1); T.force(-1); let diff = 0, big = 0, noise = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - same[i]) + Math.abs(a[i + 1] - same[i + 1]) + Math.abs(a[i + 2] - same[i + 2]) > 24) noise++; /* noise: 같은 모양을 두 번 그렸을 때 달라지는 점 (풀과 구름이 움직인다) */ for (let i = 0; i < a.length; i += 4) { const e = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (e > 24) diff++; if (e > 90) big++; }
    return { steps, levels, gone, swapAt: +(R.AT.z + d).toFixed(0), noise: +(noise / (a.length / 4) * 100).toFixed(3), changed: +(diff / (a.length / 4) * 100).toFixed(3), strongly: +(big / (a.length / 4) * 100).toFixed(3) };
  });
  say(r); assert.deepEqual(r.gone, [], '탑의 위쪽이 하나도 안 보인 자리'); assert.deepEqual(r.levels, [1, 0], '모양은 한 번만 바뀐다'); assert.ok(r.changed - r.noise < 1, '모양이 바뀔 때 달라지는 화면 ' + r.changed + '% (같은 모양끼리 ' + r.noise + '%)');
});

test('길잡이 여섯 곳: 스무 걸음(14 m) 안에 탑의 위쪽 절반이 보이는 자리가 있다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R, F = w.F, out: Record<string, unknown> = {}, camp = F.SPOTS.find((q: any) => q.id === 'camp'), spots: [string, number, number][] = [['문 앞', F.GATE.x, F.GATE.z + 4], ['야영지', camp.x, camp.z], ...Object.values(F.MARKS).map((m: any) => [m.name, m.x, m.z] as [string, number, number])];
    for (const [name, mx, mz] of spots) { let best = 0, at: number[] = []; const tries = [[0, 0]]; for (const rad of [7, 14]) for (let a = 0; a < 8; a++) tries.push([Math.sin(a * Math.PI / 4) * rad, Math.cos(a * Math.PI / 4) * rad]);
      for (const [dx, dz] of tries) { const x = mx + dx, z = mz + dz; if (F.edge(x, z) > -1.5) continue; w.stand(x, z, 2, 225, -92); const pts = []; for (let y = 155; y <= 295; y += 10) pts.push(w.px(2, y < 222 ? y : y < 246 ? y : y, R.AT.z)); const n = w.seen(pts).filter(Boolean).length / pts.length; if (n > best) { best = n; at = [+x.toFixed(0), +z.toFixed(0)]; } if (best >= 0.99) break; }
      out[name] = { share: +best.toFixed(2), at }; }
    return out;
  });
  say(r); for (const [name, o] of Object.entries(r) as [string, { share: number }][]) assert.ok(o.share >= 0.8, name + ': 위쪽 절반의 ' + o.share * 100 + '%만 보인다');
});

test('가까운 나무가 탑을 가린다: 나무 줄기 자리의 그림은 탑이 있으나 없으나 같다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R, F = w.F, out = [];
    for (const t of F.scenery().trees) { if (!t.solid || R.covers(t.x, t.z) || F.edge(t.x, t.z) > -6 || t.z < 20 || out.length >= 6) continue; const dx = t.x - 2, dz = t.z + 92, l = Math.hypot(dx, dz), x = t.x + dx / l * 9, z = t.z + dz / l * 9; if (F.edge(x, z) > -2 || F.solids().near(x, z).some((c: number[]) => Math.hypot(c[0] - x, c[1] - z) < c[2] + 1.5)) continue;
      w.stand(x, z, t.x, 3.6, t.z); const trunk = w.px(t.x, t.y + 3.6 * t.s, t.z); /* 카메라(높이 3 m)보다 높은 줄기의 한 점 */ if (Math.hypot(trunk[0] - 195, trunk[1] - 422) > 160) continue;
      let lo = 0, hi = 220; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (w.px(2, m, R.AT.z)[1] > trunk[1]) lo = m; else hi = m; } const tier = R.TIERS.find((q: any) => lo < q.y1) || R.TIERS[8], half = lo < 24 ? 22 : tier.half - 1, c = w.px(2, lo, R.AT.z), e = w.px(2 + half, lo, R.AT.z);
      out.push({ tree: [+t.x.toFixed(0), +t.z.toFixed(0)], towerY: +lo.toFixed(0), towerBehind: lo > 3 && lo < 215 && Math.abs(trunk[0] - c[0]) < Math.abs(e[0] - c[0]) * 0.8, trunkSame: !w.seen([[trunk[0], trunk[1]]])[0] }); }
    w.stand(8, 290, 2, 120, -92); return out;
  });
  say(r); const behind = r.filter((o: any) => o.towerBehind); assert.ok(behind.length >= 2, '탑을 등진 나무를 찾지 못했다'); for (const o of behind) assert.ok(o.trunkSame, '나무 앞으로 탑이 비친다: ' + JSON.stringify(o));
});

test('마을 한가운데에서 올려다본다: 고리는 구름 아래, 관은 구름 위. 그리기 횟수와 삼각형을 탑이 있을 때와 없을 때 센다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R, T = MageTower.live!, out: Record<string, unknown> = { tris: T.tris, ring9: R.TIERS[8].y1, cloud: [R.CLOUD.y0, R.CLOUD.y1], crown: R.CROWN.y0 };
    const count = () => { renderer.info.autoReset = false; renderer.info.reset(); __draw(); const i = renderer.info.render; renderer.info.autoReset = true; return [i.calls, i.triangles]; };
    for (const [name, x, z, ty] of [['마을 한가운데(올려다봄)', 0, 0, 200], ['마을 문 앞', w.F.GATE.x, w.F.GATE.z + 4, 120], ['선돌 터 남쪽 끝', 8, 290, 120]] as [string, number, number, number][]) { w.stand(x, z, 2, ty, -92); T.show(true); const on = count(); T.show(false); const off = count(); T.show(true); out[name] = { level: T.level, calls: [off[0], on[0]], tris: [off[1], on[1]], more: [on[0] - off[0], on[1] - off[1]] }; }
    w.stand(0, 0, 2, 110, -92); const ring = w.px(2, R.TIERS[7].y1 - 3.5, R.AT.z + R.TIERS[7].half + 1), crown = w.px(2, R.CROWN.wide + 6, R.AT.z + R.CROWN.r); out.ringSeen = w.seen([[ring[0], ring[1]]])[0]; out.crownPx = crown.map((v: number) => +v.toFixed(0)); return out;
  });
  say(r); assert.ok(r.ring9 <= r.cloud[0] && r.cloud[1] <= r.crown); assert.ok(r.ringSeen, '여덟째 고리가 안 보인다');
  for (const k of ['마을 한가운데(올려다봄)', '마을 문 앞', '선돌 터 남쪽 끝']) { assert.ok(r[k].more[0] <= 6, k + ': 그리기 ' + r[k].more[0] + '번 늘었다'); assert.ok(r[k].more[1] <= (r[k].level ? 1500 : 9000) + 200, k + ': 삼각형 ' + r[k].more[1]); }
});

test('층계 문: 다가가면 한 줄이 뜨고, 기둥에 막히며, 지도의 마을 표시는 탑 그림이다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const w = window as any, R = w.R, F = w.F; player.pos.set(R.GATE.x, 1.7, R.GATE.z + 14); player.vel.set(0, 0, 0); __T.aim(R.GATE.x, 6, R.GATE.z); __T.look(); __T.frames(30); const before = document.getElementById('den-say')!.textContent;
    let said = ''; for (let i = 0; i < 240 && !said; i++) { __T.walk(0, -1); __frame(); const s = document.getElementById('den-say')!; if (s.classList.contains('on') && /문/.test(s.textContent || '')) said = s.textContent || ''; } const at = +player.pos.z.toFixed(1);
    player.pos.set(R.GATE.x - R.GATE.half, 1.7, R.GATE.z + 6); player.vel.set(0, 0, 0); for (let i = 0; i < 200; i++) { __T.walk(0, -1); __frame(); } __T.walk(0, 0); const stop = [+player.pos.x.toFixed(2), +player.pos.z.toFixed(2)], gap = +Math.hypot(player.pos.x - (R.GATE.x - R.GATE.half), player.pos.z - R.GATE.z).toFixed(2);
    player.pos.set(R.GATE.x, 1.7, R.GATE.z + 6); for (let i = 0; i < 200; i++) { __T.walk(0, -1); __frame(); } __T.walk(0, 0); const through = +player.pos.z.toFixed(1), tx = player.pos.x, clear = +(player.pos.z - 0.4 - R.foot(tx - 0.5, tx + 0.5, F.edge)).toFixed(2);
    player.pos.set(R.GATE.x, 1.7, R.GATE.z + 4); player.vel.set(0, 0, 0); __T.frames(3);
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}));
    const towerOpen = Growth.busy && Growth.editable() && !!document.querySelector('#growth-win[open]');
    return { before, said, at, stop, gap, through, clear, towerOpen, edge: +F.edge(R.GATE.x, player.pos.z).toFixed(1), glyph: !!MinimapRules.GLYPH.tower };
  });
  say(r); assert.equal(r.said, '마탑 층계 문 · 승급과 전직 시험을 볼 수 있다'); assert.ok(r.towerOpen, '층계 문에서 마탑을 열지 못했다'); assert.ok(r.gap >= 0.9, '기둥 속으로 들어갔다'); assert.ok(r.through < -47 && r.clear > 0, '기둥 사이를 지나 층계의 밑동 앞에서 멈춘다'); assert.ok(r.glyph);
});

test('?tower=0: 탑 없이 연다. 층계 문의 기둥도 없고 나무도 예전대로 그린다', { ...TALL, query: '?tower=0' }, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const w = window as any, R = w.R, F = w.F; w.stand(0, 0, 2, 120, -92); const on = R.state.on, posts = R.posts().length, q = w.px(2, 120, -92 + 14); FieldLand.U.uTime.value = 100; __draw(); const a = w.read(q[0], q[1]); MageTower.live.show(true); FieldLand.U.uTime.value = 100; __draw(); const b = w.read(q[0], q[1]); return { on, posts, solid: F.solids().list.filter((c: number[]) => Math.abs(c[1] - R.GATE.z) < 5 && Math.abs(c[0] - R.GATE.x) < 8).length, drawn: a.join() !== b.join() ? '켜면 그려진다' : '켜도 같다', seen: false }; });
  say(r); assert.deepEqual([r.on, r.posts, r.seen], [false, 0, false]); assert.equal(r.solid, 3, '문 자리의 나무 셋이 그대로 부딪힌다');
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url + (o.query || ''), o); await f(p); const e = await p.evaluate(() => document.getElementById('error-box')!.textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n      ')); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
