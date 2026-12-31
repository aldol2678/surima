/* 유성(s148)과 바닥 없는 밤(s155)의 화면 시험과 재기(meteor.*, night.*, arc-*)가 함께 쓰는 것: 그 주문을 첫 칸에 넣고 들판에 들어가기, 우두머리 앞에 서기, 겨눠 쏘기.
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
