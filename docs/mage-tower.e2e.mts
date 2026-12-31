/* 마탑의 겉과 고리의 홀을 실제 본편에서 확인한다. node docs/mage-tower.e2e.mts [이름 일부]
 * 화면은 소프트웨어로 그리므로 속도 대신 그리기 횟수와 삼각형, 그림 자원 수를 잰다. */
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

test('층계 문 · 기둥은 막히고 그 사이로 걸으면 홀에 들어간다. 정문으로 걸어 나오면 같은 마을이다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const g = R.GATE, field = V.field, start = run;
    const stand = (x: number, dz: number) => {
      player.pos.set(x, F.BODY.eye, g.z + dz);
      player.vel.set(0, 0, 0);
      __T.aim(x, 6, g.z); __T.look();
    };
    stand(g.x, 14);
    __T.frames(220); // 첫 지역 이름이 사라진 뒤 문 안내를 본다
    const line = document.getElementById('den-say')!;
    __T.walk(0, -1);
    for (let i = 0; i < 120 && player.pos.z > g.z + 5; i++) __frame();
    const said = line.classList.contains('on') ? line.textContent : '';
    stand(g.x - g.half, 6);
    __T.frames(120);
    const gap = Math.hypot(player.pos.x - (g.x - g.half), player.pos.z - g.z);
    const blocked = !V.inTower() && player.pos.z > g.z && gap >= g.post && gap < g.post + 1;
    stand(g.x, 6);
    for (let i = 0; i < 120 && !V.inTower(); i++) { __T.walk(0, -1); __frame(); }
    __T.walk(0, 0); __T.frames(40); __draw();
    const inside = V.inTower() && playing && !Growth.busy && player.pos.z > 9 && player.pos.z < 13;
    const time = field.time;
    // 정문이 아닌 곳은 벽 바깥으로 못 나간다.
    __T.walk(1, 0); __T.frames(180); __T.walk(0, 0);
    const wall = V.inTower() && player.pos.x > 8 && Math.hypot(player.pos.x, player.pos.z) <= 16;
    const frozen = field.time === time;
    player.pos.set(0, F.BODY.eye, 11); player.vel.set(0, 0, 0);
    for (let i = 0; i < 120 && V.inTower(); i++) { __T.walk(0, 1); __frame(); }
    __T.walk(0, 0); __T.frames(50); __draw();
    return { said, blocked, inside, wall, frozen, glyph: !!MinimapRules.GLYPH.tower,
      same: V.field === field && run === start && field.inVillage && !V.inTower(),
      distance: Math.hypot(player.pos.x - g.x, player.pos.z - (g.z + 4)) };
  });
  say(r);
  assert.equal(r.said, '마탑 층계 문 · 걸어서 고리의 홀로');
  assert.ok(r.glyph && r.blocked && r.inside && r.wall && r.frozen && r.same && r.distance < 1);
});

test('층계 문 · PC에서 E로 열 번 오가도 그림 자원이 늘지 않고 U로 성장 창을 연다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const g = R.GATE, field = V.field, start = run, foes = run.foes.slice();
    player.pos.set(g.x, F.BODY.eye, g.z + 4); player.vel.set(0, 0, 0); __T.frames(15);
    const use = () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
      __T.frames(40); __draw();
    };
    const count = () => {
      const m = renderer.info.memory;
      return [m.geometries, m.textures, scene.children.length, pieces.length];
    };
    const trip = () => {
      use();
      if (!V.inTower() || Growth.busy || !playing || Math.hypot(player.pos.x, player.pos.z - 11) > .1) throw Error('홀 입장 실패');
      player.pos.z = 14; __T.frames(3); use();
      if (V.inTower() || Math.hypot(player.pos.x - g.x, player.pos.z - g.z - 4) > .1) throw Error('마을 복귀 실패');
    };
    trip(); trip();
    const before = count();
    for (let i = 0; i < 10; i++) trip();
    return { before, after: count(), same: field === V.field && run === start && foes.every(f => run.foes.includes(f)) };
  });
  say(r); assert.ok(r.same); assert.deepEqual(r.after, r.before);
  await p.keyboard.press('KeyU');
  assert.ok(await p.evaluate(() => !V.inTower() && Growth.busy && Growth.editable() && !!document.querySelector('#growth-win[open]')));
});

const towerControls = async (p: any) => {
  await enter(p);
  await p.evaluate(() => {
    // 성장 창을 닫을 때 포인터를 다시 잡은 상태로 돌아간다.
    canvas.requestPointerLock = () => { locked = playing = true; document.body.classList.add('playing'); };
    const at = (x: number, z: number) => { player.pos.set(x, F.BODY.eye, z); player.vel.set(0, 0, 0); __T.frames(5); };
    const press = (code: string) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      __T.frames(5);
    };
    const panel = (code: string, branch?: string) => {
      press(code);
      if (!V.inTower() || !Growth.busy || !Growth.editable()) throw Error('홀에서 성장 창을 열지 못했다');
      const chosen = (kind: string) => document.querySelector<HTMLElement>(
        '#growth-win[open] [data-do="' + kind + '"][aria-pressed=true]')?.dataset.val;
      const selected = chosen('tab') === 'job' ? chosen('pick-job') : chosen('tab');
      if (branch && chosen('pick-branch') !== branch) throw Error(branch + ' 갈래가 선택되지 않았다');
      Growth.close();
      return selected;
    };
    const preview=(n:number)=>{
      Growth.open();
      const err=Growth.act(n?'preview':'restore',n);
      if (err) throw Error(err);
      Growth.close(); __T.frames(5);
    };
    const room = (id:string)=>{
      press('KeyR');
      const i = R.rooms(V.towerLevel()).findIndex(r=>r.id===id);
      if (i<0 || !document.querySelector('#tower-lift[open] [data-room="'+id+'"]')) throw Error(id+' 이동 단추가 없다');
      press(i===10 ? 'Minus' : 'Digit'+((i+1)%10));
      if (V.towerRoom()!==id || !playing || V.liftOpen()) throw Error(id+' 이동 실패');
    };
    const lesson = (level:number,job:string)=>{
      const expected = Growth.data.spells.filter(s=>s.circle===level && (job ? s.class===job : !s.class || level>=8));
      const items = Array.from(document.querySelectorAll<HTMLElement>('#growth-win[open] [data-do=spell]'));
      if (!expected.length || expected.length!==items.length || items.some((el,i)=>el.dataset.val!==expected[i].id))
        throw Error(level+'층 '+job+' 수업 목록이 맞지 않는다');
      Growth.close();
    };
    window.towerTest = { at, press, panel, preview, room, lesson };
    at(R.GATE.x, R.GATE.z + 4);
  });
};

test('층계 문 · 현재 서클로 층을 제한하고 체험 종료 시 원래 캐릭터가 갈 수 있는 층으로 돌아간다', {}, async p=>{
  await towerControls(p);
  const result=await p.evaluate(()=>{
    const {at,press,preview,room,panel}=window.towerTest;
    const original=JSON.stringify(Growth.state());
    press('KeyE'); press('PageUp');
    if (V.towerLevel()!==1 || !V.liftOpen() || document.querySelectorAll('#tower-lift [data-floor][aria-disabled=true]').length!==8)
      throw Error('1서클에서 2층 이상으로 갈 수 있다');
    press('Digit9');
    if (!V.liftOpen() || V.towerLevel()!==1 || !document.querySelector('#lift-note.blocked')?.textContent?.includes('9서클'))
      throw Error('9층 잠금 안내가 없다');
    press('KeyR'); press('Digit4');
    if (!V.liftOpen() || document.querySelectorAll('#tower-lift [data-room]').length!==3) throw Error('첫 전직 전에 직업 방이 열렸다');
    press('Escape');
    at(R.mentor.x,R.mentor.z+1);
    Growth.open('mentor');
    if (Growth.busy) throw Error('홀에서 직업 스승과 대화했다');
    const {x,z}=R.portals(1).find(r=>r.id==='trial');
    at(x*1.04,z*1.04);
    if (V.towerRoom()!=='trial') throw Error('걸어서 1층 시험의 방에 들어갈 수 없다');
    at(0,0);
    if (panel('KeyE')!=='growth') throw Error('승급 시험을 열 수 없다');
    at(0,15.05);
    if (V.towerLevel()!==1 || V.towerRoom()!=='hall') throw Error('걸어서 같은 층의 홀로 돌아오지 못했다');
    preview(3); press('KeyM'); press('Digit3'); room('time-mage');
    press('PageUp'); press('Digit4'); press('Escape');
    if (V.towerLevel()!==3 || V.towerRoom()!=='time-mage') throw Error('3서클인데 4층으로 올라갔다');
    preview(9); press('KeyM'); press('Digit9'); room('origin');
    preview(2);
    if (V.towerLevel()!==2 || V.towerRoom()!=='hall') throw Error('2서클 체험 전환 실패');
    preview(0);
    return [V.towerLevel(),V.towerRoom(),Growth.sandbox(),JSON.stringify(Growth.state())===original];
  });
  assert.deepEqual(result,[1,'hall',false,true]);
});

test('층계 문 · 층 이동 · 직업 벽감 일곱 곳과 스승, U와 Backspace를 쓰는 동안 들판의 적이 멈춘다', { vp: { width: 1280, height: 720 } }, async (p) => {
  await towerControls(p);
  const result = await p.evaluate(() => {
    const { at, press, panel, preview, lesson } = window.towerTest;
    const field = V.field, time = field.time;
    const foes = run.foes.map(f => ({ f, x: f.x, z: f.z, hp: f.hp, t: f.t }));
    press('KeyE'); __T.frames(40); __draw();
    const shortcut = panel('KeyU');
    preview(6); press('KeyM'); press('Digit6');
    const jobs = R.portals(6).filter(a=>R.forks(a.theme,6)).map(a => {
      at(a.x, a.z);
      const name = Growth.data.classes.find(c => c.id === a.job).name;
      if (!document.querySelector('#field-act.on')?.textContent?.includes(name)) throw Error(name + ' 안내가 없다');
      press('KeyE');
      const level = V.towerLevel();
      if (level !== 6 || V.towerRoom() !== a.job) throw Error(name + '의 방 진입 실패');
      at(0,0);
      const job = a.job; press('KeyE'); lesson(level,job);
      const forks = Growth.data.branches.filter(b => b.class === job);
      if (forks.length !== 2) throw Error(name + '의 갈래가 두 개가 아니다');
      for (const [i, path] of forks.entries()) {
        at((i ? 1 : -1)*R.shrine.x, R.shrine.z + 1.5);
        if (!document.querySelector('#field-act.on')?.textContent?.includes(path.name) || panel('KeyE',path.id)!==job)
          throw Error(path.name + ' 갈래 안내가 맞지 않는다');
      }
      at(0, R.radius(a.theme)-2);
      press('KeyE');
      if (V.towerLevel() !== level || V.towerRoom() !== 'hall') throw Error('남쪽 문으로 같은 층에 돌아가지 못했다');
      return job;
    });
    at(0,14); press('KeyE');
    if (V.towerLevel()!==1) throw Error('위층 홀에서 1층으로 돌아오지 못했다');
    at(R.HALL.master.x, R.HALL.master.z + 1.4);
    const teacher = document.querySelector('#field-act.on')?.textContent?.includes('스승') && panel('KeyE');
    const frozen = field.time === time && foes.length > 0 && foes.length === run.foes.length &&
      foes.every(({ f, x, z, hp, t }) => run.foes.includes(f) && f.x === x && f.z === z && f.hp === hp && f.t === t);
    press('Backspace');
    return { shortcut, jobs, teacher, frozen, enemies: foes.length,
      outside: !V.inTower() && playing && V.field === field && field.time > time && player.pos.z === R.GATE.z + 4 };
  });
  say(result);
  assert.deepEqual(result.jobs, ['gravity-mage', 'time-mage', 'space-mage', 'shadow-mage', 'word-mage', 'frost-mage', 'flame-mage']);
  assert.deepEqual([result.shortcut, result.teacher, result.frozen, result.outside], ['growth', 'growth', true, true]);
});

test('층계 문 · 같은 층의 직업 스승 여덟 명과 대화하고 전직 전 전수는 막는다', TALL, async p => {
  await towerControls(p);
  const visits = await p.evaluate(() => {
    const {at, press, room, preview, lesson} = window.towerTest;
    press('KeyE'); preview(6); press('KeyM'); press('Digit6');
    const before = JSON.stringify(Growth.state()), names = [];
    const dialog = '#mentor-talk[open]';
    const choose = (action: string) => {
      const button = document.querySelector<HTMLButtonElement>(dialog+' [data-talk="'+action+'"]:enabled');
      if (!button) throw Error(V.towerLevel()+'층 대화 선택지가 없다 · '+action);
      button.click();
    };
    for (const entry of R.rooms(6).filter(r=>r.job)) {
      room(entry.id);
      at(R.mentor.x,R.mentor.z+1.5);
      const {name} = R.mentors[entry.theme];
      if (R.hallSpot(player.pos.x,player.pos.z,entry)!=='mentor' || !document.querySelector('#field-act.on'))
        throw Error(name+' 앞에 대화 안내가 없다');
      press('KeyE');
      if (playing || !document.querySelector(dialog)?.textContent?.includes(name))
        throw Error(name+' 대화 시작 실패');
      if (!document.querySelector(dialog+' header')?.textContent?.includes('6층 · '+entry.name))
        throw Error(name+'의 대화 장소가 다르다');
      choose('path');
      if (Growth.state().job!==entry.job && !document.querySelector(dialog+' [data-talk="job"][data-id="'+entry.job+'"]:enabled'))
        throw Error(name+'의 전직 시험이 없다');
      choose('back'); choose('magic');
      if (!!document.querySelector(dialog+' [data-talk="learn"]:enabled') !== (Growth.state().job===entry.job))
        throw Error(name+'의 전수 조건이 맞지 않는다');
      choose('back'); choose('book'); lesson(6,entry.job);
      __T.frames(3);
      if (!playing || Growth.busy || document.querySelector(dialog) || V.towerLevel()!==6)
        throw Error(name+' 대화 종료 후 조작 복귀 실패');
      names.push(name);
    }
    if (before!==JSON.stringify(Growth.state())) throw Error('대화만으로 성장 기록이 바뀌었다');
    return names;
  });
  assert.equal(new Set(visits).size,8);
});

test('층계 문 · 시간술사 스승에게 전직 시험을 보고 전수받은 주문을 장착해 다시 불러온다', {vp:{width:1280,height:720}}, async p => {
  await towerControls(p);
  const before = await p.evaluate(() => {
    const {at, press} = window.towerTest;
    const rules = GrowthRules.create(Growth.data,Growth.eq.data,F.forestEnabled);
    const g = Growth.state(), lesson = Growth.data.spells.find(s=>s.id==='s160');
    // 체험판을 켜지 않고 필요 경험치와 승급만 준비한다. 전직과 전수는 실제 대화에서 진행한다.
    const circle = Math.max(3,lesson.circle);
    const level = Growth.data.circles[circle-1].minLevel;
    rules.apply(g,'event',{type:'kill',id:'fox',n:10*Growth.data.levels[level-1]});
    for (let i=1;i<circle;i++) {
      const error = rules.apply(g,'promote');
      if (error) throw Error(error);
    }
    if (!rules.clean(g) || Growth.sandbox() || g.learned.includes(lesson.id)) throw Error('전직 준비 실패');
    saveShop();
    press('KeyE'); press('KeyM'); press('Digit3'); window.towerTest.room('time-mage');
    at(R.mentor.x,R.mentor.z+1.5); press('KeyE');
    return g;
  });
  const click = (selector: string) => p.evaluate((s:string) => {
    const b = document.querySelector<HTMLButtonElement>(s);
    if (!b || b.disabled) throw Error('누를 수 없는 단추 · '+s);
    b.click();
  },selector);
  const talk = (action:string, id='') => click('#mentor-talk[open] [data-talk="'+action+'"]'+(id ? '[data-id="'+id+'"]' : ''));
  await talk('path'); await talk('job','time-mage');
  await click('#growth-trial[open] [data-gt=leave]');
  assert.deepEqual(await p.evaluate(()=>Growth.state()),before,'취소한 시험이 성장 기록을 바꿨다');
  await talk('job','time-mage');
  // 대여 마법 두 번을 금빛 구간에 맞혀 시전한다. 쓰러지는 연출은 실제 시간으로 500 ms다.
  for (const ms of [760,1166]) {
    await p.evaluate((elapsed: number)=>__frame(elapsed),ms);
    await click('#growth-trial.gt-in-range #gt-actions button');
    await p.waitForFunction(()=>!!document.querySelector('#gt-actions button'),null,{polling:30,timeout:3000});
  }
  assert.equal(await p.textContent('#gt-goal'),'시험 통과');
  await click('#gt-actions button');
  assert.deepEqual(await p.evaluate(()=>[Growth.state().job,Growth.state().learned.includes('s160')]),['time-mage',false]);
  assert.ok(await p.locator('#mentor-talk[open] [data-talk=learn]:enabled').count(), '전직 후 전수 화면이 열리지 않았다');
  // 같은 자리에서 일반 성장 창만 열었을 때는 전수할 수 없다.
  await talk('back'); await talk('close');
  const blocked = await p.evaluate(()=>{
    const {press,at} = window.towerTest;
    const reject = () => !!Growth.act('learn','s160') && !Growth.state().learned.includes('s160');
    const outside = reject();
    press('KeyU');
    const ordinary = !!document.querySelector('#growth-win[open]') && reject();
    Growth.close();
    at(0,0);
    Growth.open('mentor');
    const far = !Growth.busy && !document.querySelector('#mentor-talk[open]');
    at(R.mentor.x,R.mentor.z+1.5); press('KeyE');
    return outside && ordinary && far;
  });
  assert.ok(blocked,'대화하지 않고 스승의 주문을 배웠다');
  await talk('magic');
  // 공방 저장 중 오류가 나면 습득하지 않은 상태로 돌아가 같은 대화에서 다시 시도할 수 있다.
  const rolledBack=await p.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if (k==='wizard-sandbox:workshop:v1') throw new DOMException('QA','QuotaExceededError');
      write.call(this,k,v);
    };
    try {
      const other=Growth.act('learn','s159');
      document.querySelector<HTMLButtonElement>('#mentor-talk [data-talk=learn]')!.click();
      return !!other && !Growth.state().learned.includes('s160') &&
        !!document.querySelector('#mt-note.mt-error') && !document.querySelector('#mentor-talk [data-talk=slot]');
    } finally { Storage.prototype.setItem=write; }
  });
  assert.equal(rolledBack,true);
  await talk('learn');
  assert.equal(await p.locator('#mentor-talk[open] [data-talk=slot]').count(),4);
  await talk('slot','0');
  const saved = await p.evaluate(()=>{
    const state = Growth.state();
    const transfer = CR.fromCode(CR.toCode(shopSave())).growth;
    return { state, transfer, compiled:loadout[0]?.skill?.id, ok:shopStoreOk && Growth.valid(transfer) };
  });
  assert.ok(saved.ok);
  assert.deepEqual(saved.transfer,saved.state);
  assert.equal(saved.state.learned.filter(id=>id==='s160').length,1);
  assert.equal(saved.state.usedClass,false,'배우기만 했는데 직업 마법을 시전한 것으로 기록됐다');
  assert.deepEqual([saved.state.bookSlots[0],saved.compiled],['s160','s160']);
  await p.reload();
  await B.wait(p,()=>typeof physReady!=='undefined' && physReady);
  assert.deepEqual(await p.evaluate(()=>Growth.state()),saved.state,'재접속 후 전직이나 전수 기록이 다르다');
});

test('층계 문 · 검수 · 출발 화면에 목적지 이름이 먼저 보이지 않고 도착 후에만 상단 정보가 돌아온다', {}, async p=>{
  await towerControls(p);
  await p.evaluate(()=>{
    const {press,preview}=window.towerTest;
    const read=(selector:string)=>Number(getComputedStyle(document.querySelector(selector)!).opacity);
    const check=(id:string,frames:number)=>{
      __draw(); // 6프레임, 하강의 0.095 지점
      const passage=V.towerScene.getObjectByName('tower-passage');
      const u=passage.material.uniforms;
      if (V.towerLevel()!==3 || V.towerRoom()!==id ||
          Math.abs(u.uT.value-6/frames)>.001 || read('#hall-ui button')!==0 || read('#tower-passage')!==0)
        throw Error(id+' 출발 장면에 도착 정보 노출');
      __T.frames(Math.floor(frames/2)-7); __draw();
      if (u.uCover.value!==1 || read('#tower-passage')<.99 || read('#hall-ui button')!==0)
        throw Error(id+' 중간 문장과 배경 겹침');
      __T.frames(frames); __draw();
      if (read('#hall-ui button')!==1 || !document.querySelector('#hall-ui b')?.textContent?.includes(R.roomAt(3,id).name))
        throw Error('도착 후 장소 표시 오류');
    };
    press('KeyE'); preview(6); press('KeyM'); press('Digit6'); __T.frames(75);
    press('KeyM'); press('Digit3'); check('hall',63);
    press('KeyR'); press('Digit7'); check('shadow-mage',48);
  });
});

test('층계 문 · 검수 · 방 직행은 홀을 거치지 않고 최근 방문은 연출을 생략한다. 체험 중 출입 제한과 수업도 유지한다', {}, async p=>{
  await towerControls(p);
  await p.evaluate(()=>{
    const {press,preview,room,at,lesson}=window.towerTest;
    const choice=(id:string)=>document.querySelector<HTMLButtonElement>('#lift-choices [data-room="'+id+'"]');
    const visible=()=>V.towerScene.getObjectByName('tower-passage');
    press('KeyE'); room('study'); preview(6);
    press('KeyR'); press('KeyT');
    if (choice('study')) throw Error('본 캐릭터의 방문 목록이 체험에 노출됐다');
    press('KeyR');
    for (let i=0;i<6;i++) press('PageUp');
    if (V.towerLevel()!==1 || V.towerRoom()!=='study' || choice('origin')?.dataset.level!=='6' ||
        document.querySelectorAll('#lift-level option').length!==6) throw Error('층 탐색 중 실제 이동 또는 잠금 우회');
    // 층 선택기에 포커스가 남아도 숫자 키는 방을 고른다.
    const picker=document.querySelector<HTMLSelectElement>('#lift-level')!;
    picker.focus();
    const digit=new KeyboardEvent('keydown',{code:'Digit5',bubbles:true,cancelable:true});
    picker.dispatchEvent(digit);
    __T.frames(5);
    if (!digit.defaultPrevented || V.towerLevel()!==6 || V.towerRoom()!=='time-mage' || !visible()) throw Error('6층 시간의 종루 직행 실패');
    __T.frames(70);
    press('KeyR'); press('PageDown'); press('Digit5');
    if (V.towerLevel()!==5 || V.towerRoom()!=='time-mage') throw Error('같은 직업의 다른 층으로 직행 실패');
    at(0,0); press('KeyE'); lesson(5,'time-mage');
    press('KeyM'); press('KeyT');
    if (choice('time-mage')?.dataset.level!=='6') throw Error('같은 이름의 방을 층별로 구분하지 못했다');
    press('Digit1');
    if (V.towerLevel()!==6 || V.towerRoom()!=='time-mage' || visible() || !document.querySelector('#tower-passage.quiet:not([hidden])'))
      throw Error('최근 방문한 방 즉시 이동 실패');
    at(0,0); press('KeyE'); lesson(6,'time-mage');
    preview(2); press('KeyM'); press('KeyT');
    if (choice('time-mage')) throw Error('잠긴 층의 방문 기록으로 이동할 수 있다');
    press('Escape'); preview(0); press('KeyM'); press('KeyT');
    if (choice('study')?.dataset.level!=='1' || choice('time-mage')) throw Error('원본 방문 목록이 바뀌었다');
  });
});

test('층계 문 · 검수 · 휴대폰에서 다른 층으로 직행해 하위 주문의 마력 소모를 확인하고 공통 스탯을 배분한다',
  {...TALL,vp:{width:320,height:568}}, async p=>{
    await towerControls(p);
    await p.evaluate(()=>{
      const {press,preview}=window.towerTest;
      press('KeyE'); preview(6); press('KeyM'); press('Digit6'); __T.frames(80);
    });
    const tap=async (selector:string)=>{
      // 본편의 프레임을 수동으로 진행하므로 실제 터치할 중심점의 노출과 크기를 직접 확인한다.
      const [x,y]=await p.evaluate((s:string)=>{
        const button=document.querySelector<HTMLButtonElement>(s)!;
        const b=button.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;
        if (button.disabled || b.height<44 || b.left<0 || b.right>innerWidth || b.top<0 || b.bottom>innerHeight ||
            !button.contains(document.elementFromPoint(x,y))) throw Error('누를 수 없는 단추 '+s+' '+JSON.stringify(b));
        return [x,y];
      },selector);
      await p.touchscreen.tap(x,y);
      await p.evaluate(()=>__T.frames(5));
    };
    await tap('#hall-lift');
    assert.equal(await p.locator('[data-floor="1"] .training').textContent(),'강화 10');
    assert.equal(await p.locator('[data-floor="6"] .training, [aria-disabled] .training').count(),0);
    await tap('#lift-room');
    await p.locator('#lift-level').selectOption('3');
    assert.equal(await p.locator('[data-room="gravity-mage"] .training').textContent(),'강화 3');
    assert.equal(await p.locator('[data-room="time-mage"] .training').count(),0);
    await p.locator('#lift-level').selectOption('1');
    assert.equal(await p.evaluate(()=>V.towerLevel()),6);
    await tap('#lift-choices [data-room="study"]');
    await p.evaluate(()=>{__T.frames(74); window.towerTest.at(0,0);});
    assert.deepEqual(await p.evaluate(()=>[V.towerLevel(),V.towerRoom()]),[1,'study']);
    await tap('#field-act.on');
    await tap('#growth-win [data-do="spell"][data-val="s001"]');
    assert.match(await p.locator('.gr-training').innerText(),/마력 10 → 9\.7/);
    const left=await p.evaluate(()=>Growth.level().left);
    await tap('#growth-win [data-training]');
    const result=await p.evaluate(()=>{
      const spell=Growth.data.spells.find(s=>s.id==='s001');
      const error=Growth.act('slot',{id:spell.id,slot:0});
      return [error,Growth.level().left,Growth.stats().cost,Growth.spellInfo(spell).mana,Growth.compile(0,null).mana];
    });
    assert.deepEqual(result,['',left-1,3,9.7,9.7]);
    await p.evaluate(()=>{Growth.close();window.towerTest.preview(0);});
    assert.equal(await p.evaluate(()=>Growth.stats().cost),0);
  });

test('층계 문 · 이동 연출 · 오르내리기와 방 출입 중에도 걸을 수 있고 연속 이동, 퇴장, 일시정지 때 잔상이 남지 않는다', {}, async p => {
  await towerControls(p);
  await p.evaluate(() => {
    const { at, press, room, preview } = window.towerTest;
    const mesh = (scene:any) => scene?.getObjectByName('tower-passage');
    const scenes = new Set<any>();
    const clear = (when:string) => {
      if (document.body.classList.contains('tower-travel') || document.querySelector('#tower-passage:not([hidden])') ||
          mesh(V.towerScene) || [...scenes].some(mesh))
        throw Error(when+' · 이동 연출이 남았다');
    };
    const active = (kind:string, level:number, id='hall') => {
      const badge = document.querySelector<HTMLElement>('#tower-passage:not([hidden])');
      const name = R.roomAt(level,id).name, text = badge?.textContent || '';
      if (!playing || V.towerLevel()!==level || V.towerRoom()!==id || badge?.dataset.kind!==kind ||
          !text.includes(level+'층') || !text.includes(name)) throw Error(kind+' · '+level+'층 '+name+' 이동 표시 오류 · '+text);
      const scene = V.towerScene;
      if (!mesh(scene)?.isMesh || [...scenes].some(s=>s!==scene && mesh(s))) throw Error(name+' 이동 효과가 잘못된 장면에 있다');
      const u=mesh(scene).material.uniforms;
      if (u.uDir.value!==(kind==='up'?1:kind==='down'?-1:0) || u.uSpin.value!==(id==='hall'?-1:1))
        throw Error(name+' 이동 연출 방향 오류');
      scenes.add(scene);
    };
    press('KeyE'); clear('마을에서 입장');
    press('KeyM'); press('Digit9'); clear('잠긴 층'); press('Escape');
    preview(6);
    press('KeyM'); press('Digit1'); clear('같은 층');
    room('hall'); clear('같은 방');
    press('KeyM'); press('Digit5'); active('up',5);
    const z = player.pos.z;
    __T.walk(0,-1); __T.frames(15); __T.walk(0,0); __draw();
    if (player.pos.z>=z) throw Error('층 이동 중 걷기 입력을 받지 못했다');
    active('up',5);
    const dots=()=>document.querySelectorAll('#tower-passage b.passed').length;
    if (dots()<=1 || dots()>=5) throw Error('중간 층이 표시되지 않는다');
    __T.frames(23);
    if (dots()!==5) throw Error('목적지 층이 표시되지 않는다');
    __T.frames(80); clear('층 이동 완료');
    Settings.set('eyes.flash',true);
    press('KeyM'); press('Digit3'); active('down',3);
    if (mesh(V.towerScene).material.uniforms.uGlow.value>=1) throw Error('번쩍임 줄이기 미적용');
    press('PageUp'); active('up',4);
    press('PageDown'); active('down',3);
    room('study'); active('room',3,'study');
    __T.frames(14); __draw(); active('room',3,'study');
    at(0,R.radius(R.roomAt(3,'study').theme)-2); press('KeyE'); active('return',3);
    __T.frames(80); clear('홀 복귀 완료');
    const gate = R.portals(3).find(p=>p.id==='trial');
    at(gate.x*1.04,gate.z*1.04); active('room',3,'trial');
    at(0,14.5); __T.walk(0,1);
    for (let i=0; i<20 && V.towerRoom()==='trial'; i++) __frame();
    __T.walk(0,0); active('return',3);
    press('Backspace'); clear('마을로 퇴장');
    if (V.inTower() || !playing) throw Error('이동 중 퇴장 실패');
    press('KeyE'); press('PageUp'); active('up',2);
    document.dispatchEvent(new Event('pointerlockchange')); __frame();
    if (playing || pauseOverlay.classList.contains('hidden')) throw Error('일시정지 실패');
    clear('일시정지');
  });
});

test('층계 문 · 이동 연출 · 동작 줄이기에서는 층과 방 이름만 잠시 표시한다', TALL, async p => {
  await p.emulateMedia({reducedMotion:'reduce'});
  await towerControls(p);
  await p.evaluate(() => {
    const { press, room, preview } = window.towerTest;
    const check = (id:string) => {
      __draw();
      const badge = document.querySelector<HTMLElement>('#tower-passage');
      if (!badge || badge.hidden || V.towerLevel()!==3 || V.towerRoom()!==id ||
          !badge.textContent.includes(R.roomAt(3,id).name) || V.towerScene.getObjectByName('tower-passage'))
        throw Error('동작 줄이기 · 3층 '+id+' 안내 오류');
      __T.frames(80);
      if (!badge.hidden) throw Error('동작 줄이기 안내가 남았다');
    };
    press('KeyE'); preview(3);
    press('KeyM'); press('Digit3'); check('hall');
    room('time-mage'); check('time-mage');
  });
});

test('층계 문 · 층 이동 · 아홉 층의 모든 방을 두 바퀴 돌아도 장면과 자원을 재사용한다', {vp:{width:640,height:450}}, async p => {
  await towerControls(p);
  const result = await p.evaluate(() => {
    const { at, press, panel, room, preview, lesson } = window.towerTest, rooms = new Set(), places = new Set();
    press('KeyE'); preview(9);
    const progress = JSON.stringify(Growth.state());
    const check = (level: number) => {
      const title = level + '층 ' + R.floors[level-1].name;
      if (V.towerLevel() !== level || !playing || V.liftOpen() || document.querySelector('#hall-ui b')?.textContent !== title)
        throw Error(title + ' 이동 실패');
    };
    check(1);
    press('PageUp'); check(2);
    press('PageDown'); check(1);
    const visit = (first: boolean) => {
      for (const level of [2,3,4,5,6,7,8,9,1]) {
        const from = V.towerLevel();
        press('KeyM');
        if (!V.liftOpen() || document.querySelectorAll('#tower-lift[open] [data-floor]').length !== 9 ||
          document.querySelector<HTMLElement>('#tower-lift [aria-current]')?.dataset.floor !== String(from))
          throw Error(from + '층 이동 창이 맞지 않다');
        press('Digit'+level); check(level);
        __T.frames(30); __draw();
        for (const f of R.rooms(level)) {
          if (f.id!=='hall') room(f.id);
          if (V.towerLevel()!==level || V.towerRoom()!==f.id) throw Error(level+'층 '+f.name+' 위치 오류');
          rooms.add(V.towerScene);
          places.add(level+'-'+f.id);
          if (f.id==='hall') continue;
          __T.frames(3); __draw();
          if (!V.towerScene.children.some(m=>m.material?.uniforms?.uCircle?.value===level))
            throw Error(f.name+'의 서클 표시가 맞지 않다');
          if (!first) continue;
          at(0,0);
          if (f.id==='trial') {
            if (panel('KeyE')!=='growth') throw Error(f.name+' 시험 열기 실패');
          } else { press('KeyE'); lesson(level,f.job); }
          at(R.relic.x,R.relic.z + 3.5);
          if (!document.querySelector('#field-act.on')?.textContent?.includes(f.spell)) throw Error(f.name + ' 마법 안내가 없다');
          press('KeyE'); __draw();
          if (!V.towerScene.children.some(m => m.material?.uniforms?.uPulse?.value > 0))
            throw Error(f.name + ' 전시물의 마법이 발동하지 않았다');
        }
      }
      const m=renderer.info.memory;
      return [places.size,rooms.size,m.geometries,m.textures];
    };
    const before = visit(true), after = visit(false);
    press('KeyM'); press('Digit9'); check(9); press('Backspace');
    return { before, after, outside: V.towerLevel()===0 && playing, same: progress===JSON.stringify(Growth.state()) };
  });
  say(result);
  assert.equal(result.before[0],80);
  assert.ok(result.before[1]<66);
  assert.deepEqual(result.after,result.before);
  assert.ok(result.outside && result.same);
});

test('층계 문 · 층 이동 · 작은 폰에서도 하늘마당과 성장 창을 누르고 마을로 돌아온다',
  { ...TALL, vp:{ width:320,height:568 }, query:'?tower=gate' }, async p => {
  await enter(p);
  const tap = async (selector: string) => {
    const b = await p.locator(selector).boundingBox({timeout:3000});
    assert.ok(b && b.height>=44 && b.x>=0 && b.x+b.width<=320 && b.y>=0 && b.y+b.height<=568, selector);
    await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
    await p.evaluate(() => { __T.frames(35); __draw(); });
  };
  await tap('#field-act.on');
  await tap('#hall-lift');
  await tap('#tower-lift[open] [data-floor="6"]');
  assert.ok(await p.evaluate(()=>V.towerLevel()===1 && !!document.querySelector('#lift-note.blocked')));
  await tap('#lift-close');
  await p.evaluate(()=>{ Growth.open(); Growth.act('preview',9); Growth.close(); __T.frames(5); });
  await tap('#hall-lift');
  await tap('#tower-lift[open] [data-floor="6"]');
  assert.ok(await p.evaluate(() => {
    const [name,lift,,leave]=Array.from(document.querySelectorAll('#hall-ui button'), b=>b.getBoundingClientRect());
    return V.towerLevel()===6 && name.right+4<=lift.left && lift.right+4<=leave.left;
  }), '작은 화면에서 층 이름과 이동 단추가 겹친다');
  await tap('#hall-lift');
  await tap('#tower-lift[open] [data-floor="9"]');
  assert.deepEqual(await p.evaluate(() => [V.towerLevel(),playing,V.liftOpen()]),[9,true,false]);
  await tap('#hall-lift');
  await tap('#lift-room');
  await tap('#tower-lift[open] [data-room="trial"]');
  assert.equal(await p.evaluate(()=>V.towerRoom()),'trial');
  await tap('#hall-ui button:first-of-type');
  assert.ok(await p.evaluate(() => Growth.busy && Growth.editable()));
  await p.evaluate(() => { Growth.close(); __T.frames(3); });
  await tap('#hall-ui button:last-of-type');
  assert.deepEqual(await p.evaluate(() => [V.towerLevel(),playing,charging]),[0,true,false]);
});

test('층계 문 · 폰에서 입장, 중앙 마법진의 성장 창과 정문 퇴장을 손으로 누른다', TALL, async (p) => {
  await enter(p);
  const tapAction = async () => {
    const b = await p.locator('#field-act.on').boundingBox();
    assert.ok(b && b.height >= 44, '상호작용 단추가 없거나 작다');
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await p.evaluate(() => { __T.frames(45); __draw(); });
  };
  await p.evaluate(() => { player.pos.set(R.GATE.x, F.BODY.eye, R.GATE.z + 4); __T.frames(15); });
  await tapAction();
  assert.deepEqual(await p.evaluate(() => [V.inTower(), Growth.busy, player.pos.x, player.pos.z, charging]), [true, false, 0, 11, false]);
  await p.evaluate(() => {
    __T.walk(0, -1);
    for (let i = 0; i < 160 && player.pos.z > 1; i++) __frame();
    __T.walk(0, 0); __T.frames(20);
  });
  await tapAction();
  assert.ok(await p.evaluate(() => V.inTower() && Growth.busy && Growth.editable() && !!document.querySelector('#growth-win[open]')));
  await p.evaluate(() => { Growth.close(); player.pos.z = 14; __T.frames(15); });
  await tapAction();
  assert.deepEqual(await p.evaluate(() => [V.inTower(), playing, player.pos.x, player.pos.z, charging]), [false, true, 2, -43, false]);
});

test('층계 문 · 9서클 체험과 종료에 따라 홀의 고리와 기록의 벽이 바뀐다', { ...TALL, query:'?tower=gate' }, async p => {
  await enter(p);
  const result = await p.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code:'KeyE' }));
    __T.frames(40); __draw();
    const status = () => {
      const hoops = V.towerScene.getObjectByName('tower-rings');
      return [hoops.material.uniforms.uLit.value, document.querySelector('#hall-ui small')?.textContent];
    };
    const before = status();
    Growth.open();
    const trial = Growth.act('preview',9);
    Growth.close();
    player.pos.set(10,F.BODY.eye,10); __T.frames(10); __draw();
    const during = status(), wall = document.querySelector('#hall-ui aside:not([hidden])')?.textContent || '';
    const completed = Growth.data.circles.slice(5).every(c=>wall.includes(c.test));
    Growth.open();
    const restore = Growth.act('restore');
    Growth.close(); __T.frames(10); __draw();
    return {trial,restore,before,during,after:status(),completed,empty:document.querySelector('#hall-ui aside')?.textContent?.includes('아직')};
  });
  assert.deepEqual([result.trial,result.restore,result.completed,result.empty], ['','',true,true]);
  assert.deepEqual(result.before,[1,'마탑 · 1서클']);
  assert.deepEqual(result.during,[9,'체험 · 9서클']);
  assert.deepEqual(result.after,result.before);
});

test('층계 문 · ?tower=gate로 문 앞에서 시작해 블링크로 들어간다', { ...TALL, query: '?tower=gate' }, async p => {
  await enter(p);
  const r = await p.evaluate(() => {
    const g = R.GATE;
    const near = !V.inTower() && player.pos.x === g.x && player.pos.z > g.z &&
      player.pos.z < g.z + g.near && document.querySelector('#field-act.on')?.textContent?.includes('마탑 들어가기');
    __T.walk(0,-1);
    const blink = V.roll()?.kind;
    __T.walk(0,0); __T.frames(40); __draw();
    return [near, blink, V.inTower(), playing, V.roll() === null];
  });
  assert.deepEqual(r, [true,'blink',true,true,true]);
});

test('?tower=0: 탑 없이 연다. 층계 문의 기둥도 없고 나무도 예전대로 그린다', { ...TALL, query: '?tower=0' }, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const w = window as any, R = w.R, F = w.F;
    player.pos.set(R.GATE.x, F.BODY.eye, R.GATE.z + 4); __T.frames(10);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    __T.walk(0, -1); __T.frames(80); __T.walk(0, 0);
    const crossed = player.pos.z < R.GATE.z && !V.inTower() && !Growth.busy;
    w.stand(0, 0, 2, 120, -92); const on = R.state.on, posts = R.posts().length, q = w.px(2, 120, -92 + 14); FieldLand.U.uTime.value = 100; __draw(); const a = w.read(q[0], q[1]); MageTower.live.show(true); FieldLand.U.uTime.value = 100; __draw(); const b = w.read(q[0], q[1]); return { on, posts, solid: F.solids().list.filter((c: number[]) => Math.abs(c[1] - R.GATE.z) < 5 && Math.abs(c[0] - R.GATE.x) < 8).length, drawn: a.join() !== b.join() ? '켜면 그려진다' : '켜도 같다', crossed }; });
  say(r); assert.deepEqual([r.on, r.posts, r.crossed], [false, 0, true]); assert.equal(r.solid, 3, '문 자리의 나무 셋이 그대로 부딪힌다');
});

test('층계 문 · 시간의 종루 도움말이 작은 폰의 가로·세로 화면과 조작 단추 사이에 들어간다',
  { ...TALL, vp:{ width:320,height:568 } }, async p => {
  await towerControls(p);
  await p.evaluate(() => {
    const { press, preview, room } = window.towerTest;
    press('KeyE'); preview(6); press('KeyM'); press('Digit6'); room('time-mage');
    __T.frames(80);
  });
  for (const [width,height] of [[320,568],[390,844],[568,320]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(async () => {
      await document.fonts.ready;
      HUD.place(); __T.frames(5); __draw();
      const tip=document.querySelector<HTMLElement>('#hall-ui .hall-tip')!;
      const box=tip.getBoundingClientRect();
      if (!tip.innerText.includes('전수') || !tip.innerText.includes('6서클 수업') || !box.height ||
          box.left<8 || box.right>innerWidth-8 || box.bottom>innerHeight || tip.scrollWidth>tip.clientWidth)
        throw Error(innerWidth+'px 도움말 넘침 또는 누락 '+JSON.stringify(box));
      for (const button of document.querySelectorAll('#joystick,#btn-jump')) {
        const b=button.getBoundingClientRect();
        if (box.left<b.right && box.right>b.left && box.bottom>b.top && box.top<b.bottom)
          throw Error(innerWidth+'px 도움말과 '+button.id+' 겹침');
      }
    });
  }
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url + (o.query || ''), { ...o, fieldOnly: true }); await f(p); const e = await p.evaluate(() => document.getElementById('error-box')!.textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n      ')); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
