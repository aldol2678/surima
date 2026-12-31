/* 이끼거인의 예고와 장면: 공격마다의 시간과 범위(표 하나), 바닥에 그릴 모양과 맞는 범위(같은 함수 하나), 등장·승리 장면의 시간표.
 * 화면도 들판도 모른다. 언제 무엇을 하는지는 field-rules.ts가 이 표로 정하고, giant-view.ts가 같은 표로 그린다. 길이는 m, 시간은 초.
 * 체력·피해·비틀거리는 시간은 여기에 없다 (field-rules.ts의 KINDS.giant). 설명은 docs/FIELD_HUNT.md
 */
export type Move = 'slam' | 'throw' | 'charge';
export type Disc = { kind: 'disc'; x: number; z: number; r: number };
export type Lane = { kind: 'lane'; x: number; z: number; face: number; len: number; half: number; ram: { x: number; z: number } | null };
export type Zone = Disc | Lane;
/** 준비 동작 하나. 시작할 때 정한 full과 rocks는 도중에 성이 나도 바뀌지 않는다 */
export type Cue = { move: Move; full: number; first: boolean; rocks: number; locked: boolean; lane: Lane | null };
export type Giant = { x: number; z: number; face: number; id: number; t: number; act: string; move?: Move; ax?: number; az?: number; rage: boolean; cue?: Cue; [k: string]: any };
export type Scene = { kind: 'rise' | 'bow'; full: boolean; t: number; len: number; foe: any; x: number; z: number; hp: number };

const GiantRules = (() => {
  const FOOT = 0.35, BODY = 1.7; // 주인공 발의 반지름(BODY.r), 거인 몸의 반지름. 판정과 그림은 모두 "주인공의 발 가운데가 이 안이면 맞는다"로 센다
  /* ---------------- 공격 예고의 표. wind: 준비 시간 [평소, 체력이 반 아래], lock: 준비의 이만큼에서 조준이 굳는다 (0이면 처음부터) ---------------- */
  const MOVES = {
    slam: { wind: [1.2, 0.94], lock: 0, r: 6.4, ahead: 2.6, near: 7.5 }, // 거인 앞 ahead m가 가운데. near보다 가까우면 내려친다
    throw: { wind: [1.32, 1.04], lock: 0.8, r: 3.4, far: 26, air: 0.95, gap: 0.22, spread: 4.2, rocks: [1, 3], breath: 1.2, sore: 1.8 }, // air: 날아가는 시간, gap: 다음 바위까지, spread: 둘째 바위부터 비켜 떨어지는 거리. breath: 마지막 바위가 떨어지고 이만큼은 돌진을 준비하지 않는다 (맞았으면 sore)
    charge: { wind: [1.2, 0.94], lock: 0.7, side: 0.7, speed: 12.5, run: 1.9, from: 0.35, up: 1.6, every: 3, least: 5 }, // side: 몸 옆으로 더 닿는 폭. 처음 from배에서 초당 up씩 빨라진다. every번에 한 번 돌진하고, least보다 가까우면 돌진하지 않는다
    ring: { grow: 11, end: 17, thick: 0.3 }, // 성난 뒤 내려친 자리에서 퍼지는 물결
  };
  const FIRST = 1.4; // 한 싸움에서 그 공격을 처음 쓸 때의 준비 시간
  const START = 1; // 싸움의 첫 차례. 돌진이 두 번째 공격으로 온다: 선돌로 끌어들이는 법을 일찍 알 수 있게
  const full = (move: Move, rage: boolean, first = false) => MOVES[move].wind[rage ? 1 : 0] * (first ? FIRST : 1);
  const cue = (move: Move, rage: boolean, first: boolean): Cue => ({ move, full: full(move, rage, first), first, rocks: MOVES.throw.rocks[rage ? 1 : 0], locked: false, lane: null });
  /** 이번 준비가 다 차는 시간 */
  const fullOf = (f: Giant) => f.cue && f.cue.move === f.move ? f.cue.full : full(f.move || 'charge', f.rage);
  const lockOf = (f: Giant) => fullOf(f) * MOVES[f.move || 'charge'].lock;

  /* ---------------- 범위 ---------------- */
  const reach = MOVES.charge.side + BODY + FOOT; // 돌진하는 거인의 가운데에서 앞과 옆으로 닿는 거리
  /** 달리기 시작하고 t초까지 나아간 거리 */
  function travel(t: number) { const C = MOVES.charge, k = Math.min(Math.max(0, t), C.run), a = Math.min(k, (1 - C.from) / C.up); return C.speed * (C.from * a + C.up * a * a / 2 + (k - a)); }
  /** 막는 것이 없으면 나아가는 거리 */
  const far = travel(MOVES.charge.run);
  const lane = (x: number, z: number, face: number, go = far, ram: Lane['ram'] = null): Lane => ({ kind: 'lane', x, z, face, len: go + reach, half: reach, ram });
  const disc = (x: number, z: number, r: number): Disc => ({ kind: 'disc', x, z, r: r + FOOT });
  /** 던진 바위가 떨어질 자리들 */
  const rocks = (f: Giant): Disc[] => Array.from({ length: f.cue ? f.cue.rocks : MOVES.throw.rocks[f.rage ? 1 : 0] }, (_, i) => { const a = i * 2.1 + f.id, l = i ? MOVES.throw.spread : 0; return disc(f.ax! + Math.sin(a) * l, f.az! + Math.cos(a) * l, MOVES.throw.r); });
  const aim = (f: Giant): [number, number] => [f.x + Math.sin(f.face) * MOVES.slam.ahead, f.z + Math.cos(f.face) * MOVES.slam.ahead];
  /** 지금 준비하거나 하고 있는 공격이 닿을 곳. 바닥 표시와 판정이 함께 쓴다 */
  function zones(f: Giant): Zone[] {
    if (f.act !== 'windup' && f.act !== 'dash') return [];
    if (f.act === 'dash' || f.move === 'charge') return [f.cue && f.cue.lane || lane(f.x, f.z, f.face)];
    return f.move === 'slam' ? [disc(f.ax!, f.az!, MOVES.slam.r)] : f.move === 'throw' ? rocks(f) : [];
  }
  const local = (l: { x: number; z: number }, face: number, x: number, z: number): [number, number] => { const s = Math.sin(face), c = Math.cos(face), dx = x - l.x, dz = z - l.z; return [dx * s + dz * c, dx * c - dz * s]; };
  function within(q: Zone, x: number, z: number) { if (q.kind === 'disc') return Math.hypot(x - q.x, z - q.z) < q.r; const [on, off] = local(q, q.face, x, z); return on >= 0 && on < q.len && Math.abs(off) < q.half; }
  /** 달리는 거인이 지금 이 자리를 치는가. 그어 둔 길의 밖은 치지 않는다 */
  function rams(l: Lane, at: { x: number; z: number }, x: number, z: number) { if (!within(l, x, z)) return false; const [on, off] = local(at, l.face, x, z); return on >= 0 && on < reach && Math.abs(off) < l.half; }

  /* ---------------- 장면의 시간표. 처음 보는 판(full)과 짧은 판(short) ---------------- */
  /* 등장 9초: 박자 다섯이 저마다 1초 남짓은 있어야 읽힌다. 제안(약 18초)의 반이고, 폰에서 10초 넘게 조작이 묶이지 않는다 */
  const RISE = {
    full: { birds: 0.2, hands: 1.4, up: [2.6, 5.4], look: 5.6, name: 6.7, back: 8.2, end: 9 },
    short: { birds: 0, hands: 0.1, up: [0.3, 1.5], look: 1.4, name: 1.6, back: 2.3, end: 2.9 },
  };
  /* 승리: 처음에는 길을 여는 대목까지 8.2초. 길이 이미 열렸으면 그 대목이 없어 4.2초 */
  const BOW = {
    full: { kneel: [0.9, 2.6], sky: 2.4, birds: [2.6, 4.2], push: 4.1, clear: [4.4, 5.6], bloom: 5.8, back: 7.4, end: 8.2 },
    short: { kneel: [0.5, 1.8], sky: 1.5, birds: [1.5, 2.6], push: 9, clear: [9, 9], bloom: 2.5, back: 3.4, end: 4.2 },
  };
  const SKIP = 0.4; // 장면이 시작되고 이만큼은 건너뛰지 못한다. 싸우던 손이 그대로 건너뛰지 않게
  const AWAY = 6; // 장면을 보다가 한 번에 이보다 멀리 옮겨졌으면 (마을로 돌아가기 등) 그만둔다. 걸어서는 움직이지 못한다
  const riseOf = (whole: boolean) => whole ? RISE.full : RISE.short, bowOf = (whole: boolean) => whole ? BOW.full : BOW.short;
  const scene = (kind: Scene['kind'], whole: boolean, foe: any, me: { x: number; z: number }): Scene => ({ kind, full: whole, t: 0, len: (kind === 'rise' ? riseOf(whole) : bowOf(whole)).end, foe, x: me.x, z: me.z, hp: foe.hp });

  return { FOOT, BODY, MOVES, FIRST, START, full, cue, fullOf, lockOf, reach, travel, far, lane, disc, rocks, aim, zones, within, rams, local, RISE, BOW, SKIP, AWAY, riseOf, bowOf, scene };
})();
export default GiantRules;
