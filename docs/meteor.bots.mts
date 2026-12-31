/* 유성(s148)과 바닥 없는 밤(s155)의 화면 시험과 재기(meteor.*, night.*, arc-*)가 함께 쓰는 것: 그 주문을 첫 칸에 넣고 들판에 들어가기, 우두머리 앞에 서기, 겨눠 쏘기, 연출의 화면을 재기.
 * page.evaluate로 페이지 안에 심으므로 바깥의 이름을 쓰지 않는다. */

export const VP = { width: 640, height: 360 };

/** who: 없으면 첫 들판. 'giant' 이끼거인, 'lord' 제방의 늪왕, 'ancient' 나이테 기어가는 고목. 우두머리는 진짜 순서로 불러내고 다른 적은 치운다. id: 첫 칸에 넣을 주문 */
export const enter = (p: any, who = '', seed = 11, id = 's148') => p.evaluate(({ who, seed, id }: { who: string; seed: number; id: string }) => {
  const w = window as any; canvas.requestPointerLock = () => {}; __seed(seed);
  if (who === 'ancient') {
    const E = EvidenceRules, log = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
    Evidence.book.save = log; localStorage.setItem(E.KEY, JSON.stringify(log)); Journey.save().quests[JourneyRules.FOREST_QUEST] = { state: 'on', got: [1, 2, 1, 0], made: [] }; Journey.save().research = { ...Journey.save().research, 'isle-049': true };
  }
  if (who === 'lord') { const save = Journey.pack(), E = EvidenceRules; save[4] = [['giant', 1]]; save[5] = [1, E.IDS.map((id: string) => { const t = E.TABLE[id]; return [id, t.zone, t.kind, t.how, 1, id === E.W ? ['high', 'low'] : id === E.E ? ['fox'] : []]; }), 1]; Journey.load(save); }
  __T.prepareCircle(9);
  { const spell = Growth.data.spells.find((q: any) => q.id === id), g = shopSave().growth, rules = GrowthRules.create(Growth.data, Growth.eq.data); if (spell.branch !== g.branch) for (const [act, to] of [['job', spell.class], ['job', spell.branch], ['master']]) { const no = rules.apply(g, act, to); if (no) throw Error(act + ' ' + no); } g.bookSlots[0] = id; } // 그 주문의 갈래로 전직해 주인이 된다
  enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  w.F = FieldRules; w.V = FieldView; w.E = V.earth; __T.frames(5); V.air.hold('clear'); if (loadout[0]?.id !== id) throw Error('첫 칸에 주문이 없다 ' + id);
  w.at = (x: number, z: number) => { player.pos.set(x, F.landBase(x, z) + E.at(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  w.only = (kind: string) => { let k = 0; run.foes = run.foes.filter((f: any) => f.kind === kind && k++ < 1 || (V.dropFoe(f.id), false)); return run.foes[0]; };
  // 다른 것은 규칙대로 두고, 적 하나를 이 자리에 붙들어 둔다
  w.pin = (f: any, x: number, z: number) => { f.x = f.hx = x; f.z = f.hz = z; f.y = f.floor = F.landBase(x, z) + E.at(x, z); f.act = 'idle'; f.t = 0; f.vx = f.vz = f.kx = f.ky = f.kz = f.burn = 0; };
  // (tx, tz)를 겨누고 진짜 단추가 부르는 길로 쏜다. 그 순간 겨눈 자리를 돌려준다. up: 땅에서 이만큼 위(몸통)를 겨눈다
  w.fire = (tx: number, tz: number, c = 1, up = 0) => { V.field.hp = 100; mana = 100; craftRest = 0; GrowthMagic.reset(); pickCraft(0); for (let i = 0; i < 3; i++) { __T.aim(tx, F.landBase(tx, tz) + E.at(tx, tz) + up, tz); __frame(); } const s = V.spot(loadout[0]); release(c); return [s.x, s.z]; };
  // 이 주문이 적을 때린 일을 모두 적는다: 때, 자리, 반지름, 한가운데 피해 (바닥 없는 밤은 지속 피해까지 적는다)
  w.log = []; w.clock = 0; const hurt = run.hurt; run.hurt = (x: number, y: number, z: number, r: number, d: number, ...a: any[]) => { if (d > (id === 's148' ? 100 : 5)) w.log.push({ t: w.clock, x, y, z, r, d }); return hurt(x, y, z, r, d, ...a); };
  w.step = (n: number, each?: (i: number) => void) => { for (let i = 0; i < n; i++) { w.clock += 1 / 60; each?.(i); V.field.hp = 100; __frame(); } };
  // 떨어질 때까지 흘린다. 떨어진 프레임에서 멈춘다
  w.fall = (each?: (i: number) => void) => { const n = w.log.length; for (let i = 0; i < 300 && w.log.length === n; i++) w.step(1, each); return w.log[n]; };

  // 우두머리를 불러내 싸움이 시작된 데까지 간다
  w.boss = () => {
    if (who === 'giant') {
      for (const q of V.field.packs) if (q.i !== 7) { q.foes = []; q.gone = 0; } only('giant'); const f = V.field.boss; at(f.hx, f.hz - 11); __T.aim(f.x, 2, f.z); __frame();
      for (let i = 0; i < 400 && !V.field.scene; i++) { if (f.act === 'idle') V.field.sense.hit(f, player.pos); V.field.hp = 100; __frame(); } __T.frames(40); V.field.skip(); __T.frames(3); return f;
    }
    if (who === 'lord') { __T.frames(6); for (const q of V.field.packs) for (const f of [...q.foes]) if (!f.dead) run.wound(f, 5000, 'craft', 0, 0, 0); __T.frames(180); at(-37, 398); __T.frames(200); if (!V.field.encounter('isle-101', false)) throw Error('늪왕을 부르지 못했다 ' + [V.field.expanded, F.world.open, V.field.calm]); __T.frames(15); return only('isle-101'); }
    for (const q of V.field.packs) { for (const f of q.foes) { f.dead = true; V.field.sense.remove(f); } q.foes = []; } run.foes = []; __T.frames(3); const A = F.FOREST_BOSS; at(A.x + 8, A.z); __T.frames(180);
    const b = document.querySelector<HTMLElement>('#field-act')!; if (!b.textContent?.includes('고목')) throw Error('고목을 깨울 수 없다 ' + b.textContent); b.click(); __T.frames(2); return V.field.ancient;
  };
}, { who, seed, id });

/* 들판에 들어가 연출의 채비를 기다리고, 도우미를 심는다. until(t): 그림의 시각이 t가 될 때까지 흘린다. shot(): 화면의 화소 */
export const ready = async (p: any, id = 's148'): Promise<void> => {
  await enter(p, '', 11, id); for (let i = 0; i < 300 && !await p.evaluate(() => { __frame(); return ArcCast.ready; }); i++) await new Promise(f => setTimeout(f, 40)); await p.evaluate(() => {
    const w = window as any; w.H = ArcCast.host; w.now = () => w.H.player ? w.H.player.t : -1; only('none'); at(8, 178); __T.frames(30);
    w.until = (t: number, ms = 0) => { let n = 0; while (w.H.live && w.now() < t - 0.009 && n++ < 900) { w.clock += (ms || 1000 / 60) / 1000; V.field.hp = 100; __frame(ms); } };
    w.shot = () => { __draw(); const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return { b, W, H }; };
    const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); w.light = ({ b, W, H }: any, X = 1, Y = 1, hop = 2) => { const c = new Array(X * Y).fill(0), m = new Array(X * Y).fill(0); let white = 0; for (let y = 0; y < H; y += hop) for (let x = 0; x < W; x += hop) { const i = (y * W + x) * 4, l = 0.2126 * lin[b[i]]! + 0.7152 * lin[b[i + 1]]! + 0.0722 * lin[b[i + 2]]!, k = Math.floor(y * Y / H) * X + Math.floor(x * X / W); c[k] += l; m[k]++; if (l > 0.9) white++; } return { c: c.map((v, i) => v / m[i]), white: white / (W * H / hop / hop) }; };
    // 번쩍임. rows: 매 프레임(1/60초) 32×18칸의 상대 휘도. WCAG 2.3.1을 따라, 칸의 평균이 0.1 이상 뒤집히고 어두운 쪽이 0.8 아래면 전환 한 번이고 두 번이 번쩍임 하나다. top: 1초에 가장 많이 뒤집힌 수, bad: 16×9칸 가운데 1초에 일곱 번째 전환이 온(세 번을 넘은) 칸, area: 화면의 3분의 1 네모 안에서 같은 때에 넘은 자리의 몫 (규격은 25%까지)
    w.flicker = (rows: number[][]) => { /* rows: 매 프레임, 32×18칸의 상대 휘도 */
      const turns = (v: number[]): number[] => { let low = v[0]!, high = low, dir = 0; const t: number[] = []; v.forEach((x, n) => { if (dir <= 0 && x - low >= 0.1 && low < 0.8) { t.push(n); dir = 1; high = x; } else if (dir >= 0 && high - x >= 0.1 && x < 0.8) { t.push(n); dir = -1; low = x; } if (dir >= 0) high = Math.max(high, x); if (dir <= 0) low = Math.min(low, x); }); return t; }, over = (t: number[]): [number, number][] => t.flatMap((n, i) => t[i + 6]! - n < 60 ? [[n, t[i + 6]!] as [number, number]] : []);
      let top = 0, bad = 0, area = 0; for (let k = 0; k < 144; k++) { const a = Math.floor(k / 16) * 64 + k % 16 * 2, t = turns(rows.map(r => (r[a]! + r[a + 1]! + r[a + 32]! + r[a + 33]!) / 4)); for (const [i, n] of t.entries()) top = Math.max(top, t.slice(i).filter(m => m - n < 60).length); if (over(t).length) bad++; }
      const cells = Array.from({ length: 576 }, (_, k) => over(turns(rows.map(r => r[k]!)))); for (let n = 0; n < rows.length; n += 3) { const on = cells.map(c => c.some(([a, b]) => a <= n && b >= n) ? 1 : 0); for (let y = 0; y <= 12; y++) for (let x = 0; x <= 21; x++) { let c = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 11; i++) c += on[(y + j) * 32 + x + i]!; area = Math.max(area, c / 66); } } return { top, bad, area };
    };
    w.look = () => { const U = FieldLand.U, D = DungeonView.kit.U, E = DungeonView.kit.fx.u; return JSON.stringify([U.uGloom.value, U.uSun.value.toArray(), D.uLc.value.map((v: any) => v.toArray().map((x: number) => +x.toFixed(4))), E.uBentOn.value]); };
    // 화면을 칸으로 나눈 밝기의 기록에서, 0.1 넘게 오르내린 일이 1초에 여섯 번(번쩍임 셋)을 넘는 칸의 몫과, 한 칸이 1초에 가장 많이 오르내린 수. shot()도 게임을 한 프레임 흘리므로 frame과 shot을 번갈아 부른 한 장면은 1/30초다
    w.flash = (rows: number[][]) => { const N = rows[0]!.length; let bad = 0, top = 0; for (let k = 0; k < N; k++) { let low = rows[0]![k]!, high = low, dir = 0; const turns: number[] = []; rows.forEach((row, n) => { const v = row[k]!; if (dir <= 0 && v - low >= 0.1) { turns.push(n); dir = 1; high = v; } else if (dir >= 0 && high - v >= 0.1) { turns.push(n); dir = -1; low = v; } if (dir >= 0) high = Math.max(high, v); if (dir <= 0) low = Math.min(low, v); }); if (turns.some((n, i) => turns[i + 6] !== undefined && turns[i + 6]! - n <= 30)) bad++; for (const [i, n] of turns.entries()) top = Math.max(top, turns.slice(i).filter(m => m - n < 30).length); } return { bad: bad / N, top }; };
    // 뿔멧 하나를 7 m 앞에 붙들어 돌진 예고를 깔고 (tx, tz)에 쏜다. times마다 멈춘 한 프레임을 네 번 그려(예고 있음/없음 × 마법의 그림 있음/없음), 마법이 없을 때 예고가 바꾸던 칸 가운데 몇이 그대로 구별되는지 센다
    w.warns = (times: number[], tx = 8, tz = 201) => { const f = V.field.packs.flatMap((q: any) => q.foes).find((f: any) => f.kind === 'horn' && !f.dead); if (!f) return null; run.foes.length = 0; run.foes.push(f); let mark: any = null; scene.traverse((m: any) => { if (m.isMesh && m.renderOrder === 6 && /vec2 iD/.test(m.material.vertexShader)) mark = m; });
    const hold = (): void => { f.x = 1.5; f.z = 185; f.y = f.floor = V.low(f.x, f.z); f.face = Math.PI / 2; f.ax = 8; f.az = 185; f.len = 13; f.act = 'windup'; f.t = 0.5; f.kx = f.kz = 0; f.hp = f.max = 1e5; V.field.hp = 100; }, flow = (n: number): void => { for (let i = 0; i < n; i++) { hold(); __frame(); } };
    const pic = (warn: boolean, arc: boolean): Uint8Array => { const v = scene.children.find((m: any) => m.name === 'arc-veil'), g = H.kit.group, was = mark.visible; g.visible = arc; if (v) v.material.colorWrite = arc; if (!warn) mark.visible = false; renderer.render(scene, camera); const gl = renderer.getContext(), W = gl.drawingBufferWidth, T = gl.drawingBufferHeight, b = new Uint8Array(W * T * 4); gl.readPixels(0, 0, W, T, gl.RGBA, gl.UNSIGNED_BYTE, b); g.visible = true; mark.visible = was; if (v) v.material.colorWrite = true; return b; };
    const far = (a: Uint8Array, b: Uint8Array, i: number): number => Math.hypot(a[i]! - b[i]!, a[i + 1]! - b[i + 1]!, a[i + 2]! - b[i + 2]!), rows: any[] = []; flow(40); fire(tx, tz);
    for (const t of times) { let n = 0; while (now() < t - 0.009 && n++ < 900) flow(1); hold(); __draw(); const a = pic(true, false), b = pic(false, false), c = pic(true, true), d = pic(false, true); let px = 0, seen = 0; for (let i = 0; i < a.length; i += 4) if (far(a, b, i) > 24) { px++; if (far(c, d, i) > 24) seen++; } rows.push([t, px, seen / px]); }
    const again = [pic(true, true), pic(true, true)]; let same = 0; for (let i = 0; i < again[0]!.length; i++) same = Math.max(same, Math.abs(again[0]![i]! - again[1]![i]!)); const on = H.kit.u.uKeepOn.value; return { rows, same, lift: [on.y, mark.geometry.attributes.iB.array[3] - 0.03] }; };
  });
};
