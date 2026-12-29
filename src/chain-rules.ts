/* 연계 한 벌. 저장하는 배치와 한 번 쏠 때 생겼다가 사라지는 실행을 분리한다.
   필드와 대여 실험이 같은 게임 틱에 같은 순서로 due → 룬·지면 → finish를 호출한다. */
import Workshop from '../workshop-rules.js';

type Point = { x: number; z: number };
type Condition = 'HIT' | 'OPEN' | 'PAIR' | 'LAND' | 'EMPTY';
type Edge = { slot: number; when: Condition; land: string; delay: 12 | 60 | 180; aim: 'point' | 'ahead' };
type Config = { chain: boolean; terrain: boolean; a: number; b: Edge | null; c: Edge | null; d: Edge | null };
type Spell = { id: number; key: string; e: number; runes: number[] };
type Slot = Spell & { mana: number; reason?: string };
type Slots = (Slot | null)[];
type Links = { v: 1; config: Config; slots: (Spell | null)[] };
const key = 'surima:rune-links:v1';
const lands = [['점화', '해빙'], ['젖음'], ['확산'], ['다짐'], ['전도'], ['결빙']];
const elements = ['fire', 'water', 'wind', 'earth', 'lightning', 'ice'];
const props: Record<string, { els: string[] }> = Workshop.PROPS;
const defaults = (): Config => ({ chain: false, terrain: false, a: 0, b: null, c: null, d: null });
const point = (p: Point) => ({ x: p.x, z: p.z });
const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.z);
const index = (i: number, n = 4) => Number.isInteger(i) && i >= 0 && i < n;
const validRunes = (r: number[]) => Array.isArray(r) && r.length === 3 && index(r[0], 8) && index(r[1], 8) && index(r[2], 6);
const fields = (o: object, keys: string[]) => !!o && typeof o === 'object' && !Array.isArray(o) &&
  Object.keys(o).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(o, k));
const fee = (mana: number) => Math.ceil(Math.round(mana * 100) * 60 / 10000);
function budget(cfg: Config, slots: Slots) {
  const min = slots[cfg.a]?.mana || 0;
  const cost = (edge: Edge | null) => edge ? fee(slots[edge.slot]?.mana || 0) : 0;
  return { min, max: min + (cfg.chain ? Math.max(cost(cfg.b) + cost(cfg.c), cost(cfg.d)) : 0) };
}

function slotReason(s: Slot | null) {
  if (!s) return '빈칸이에요. 공방 주문을 장착하세요.';
  if (s.reason) return s.reason;
  if (!Number.isSafeInteger(s.id) || s.id <= 0 || !index(s.e, 6) || typeof s.key !== 'string' || !s.key ||
      !Number.isFinite(s.mana) || s.mana <= 0) return '사용할 수 있는 공방 주문이 필요해요.';
  return validRunes(s.runes) ? '' : '세 자리 룬을 장착하세요.';
}

function validate(cfg: Config, slots: Slots): string {
  if (!fields(cfg, ['chain', 'terrain', 'a', 'b', 'c', 'd']) || typeof cfg.chain !== 'boolean' ||
      typeof cfg.terrain !== 'boolean' || !index(cfg.a)) return '연계 설정과 시작 칸을 확인하세요.';
  if (!cfg.chain) return '';
  if (!cfg.b) return 'A 다음에 발사할 B를 먼저 고르세요.';
  if (!Array.isArray(slots) || slots.length !== 4) return '장착 칸 네 개를 확인하세요.';
  const ids = new Set<number>();
  function check(i: number) {
    const s = slots[i], why = slotReason(s);
    if (why || !s) return (i + 1) + '번 칸 · ' + why;
    if (ids.has(s.id)) return '같은 주문은 두 번 연결할 수 없어요.';
    ids.add(s.id);
    return '';
  }
  const first = check(cfg.a);
  if (first) return first;
  for (const k of ['b', 'c', 'd'] as const) {
    const edge = cfg[k];
    if (edge === null) continue;
    if (!fields(edge, ['slot', 'when', 'land', 'delay', 'aim']) || !index(edge.slot) ||
        !['HIT', 'OPEN', 'PAIR', 'LAND', 'EMPTY'].includes(edge.when) ||
        ![12, 60, 180].includes(edge.delay) || !['ahead', 'point'].includes(edge.aim))
      return k.toUpperCase() + '의 칸·조건·지연·조준을 확인하세요.';
    if (k === 'd' && (cfg.b.when !== 'HIT' || edge.when !== 'EMPTY')) return '대안 D는 A의 적중 조건 뒤에만 쓸 수 있어요.';
    const why = check(edge.slot);
    if (why) return why;
    if (edge.when === 'LAND') {
      if (!cfg.terrain) return '땅이 변하는 조건을 쓰려면 지면을 켜세요.';
      const source = k === 'c' ? cfg.b.slot : cfg.a;
      if (!lands[slots[source]!.e].includes(edge.land)) return (source + 1) + '번 칸의 첫 원소로 만들 수 없는 지면이에요.';
    } else if (edge.land !== '') return '땅이 변하는 조건에서만 지면 결과를 고르세요.';
  }
  return '';
}

function copy(c: Config): Config {
  return { ...c, b: c.b && { ...c.b }, c: c.c && { ...c.c }, d: c.d && { ...c.d } };
}

function snapshot(c: Config, slots: Slots): Links {
  const saved: Links = { v: 1, config: copy(c), slots: [null, null, null, null] };
  if (!c.b) return saved;
  for (const i of [c.a, c.b.slot, c.c?.slot, c.d?.slot]) {
    if (i === undefined) continue;
    const { id, key, runes, e } = slots[i]!;
    saved.slots[i] = { id, key, runes: [...runes], e };
  }
  return saved;
}

function matches(record: Links, slots: Slots) {
  return record.slots.every((s, i) => {
    if (!s) return true;
    const live = slots[i];
    return !!live && !slotReason(live) && live.id === s.id && live.key === s.key && live.e === s.e &&
      s.runes.every((value, j) => live.runes[j] === value);
  });
}

// 먼저 저장본 자체를 검증한다. 유효했던 주문이 나중에 바뀐 경우만 지면을 유지한다.
function decode(raw: string): Links | null {
  try {
    const record: Links = JSON.parse(raw);
    if (!fields(record, ['v', 'config', 'slots']) || record.v !== 1 || !Array.isArray(record.slots) ||
        record.slots.length !== 4 || !record.config) return null;
    const { config: c, slots } = record;
    const used = new Set(c.b ? [c.a, c.b.slot, c.c?.slot, c.d?.slot] : []);
    for (const [i, s] of slots.entries()) {
      if (!used.has(i)) { if (s !== null) return null; continue; }
      if (!s || !fields(s, ['id', 'key', 'runes', 'e']) || typeof s.key !== 'string') return null;
      const parts = JSON.parse(s.key);
      if (!Array.isArray(parts) || parts.length !== 6 || JSON.stringify(parts) !== s.key) return null;
      const [id, prop, form, path, end, heat] = parts;
      if (id !== s.id || !Workshop.valid({ prop, form, path, end, heat, forge: null }) ||
          props[prop].els[0] !== elements[s.e]) return null;
    }
    // 비활성일 때도 저장돼 있는 연결은 같은 검사를 받는다.
    if (typeof c.chain !== 'boolean') return null;
    if (!c.b && (c.b !== null || c.c !== null || c.d !== null || c.chain)) return null;
    if (validate({ ...c, chain: !!c.b }, slots.map(s => s && { ...s, mana: 1 }))) return null;
    return record;
  } catch { return null; }
}

const changed = '장착한 주문이나 룬이 바뀌어 연계를 껐어요. 마을에서 다시 연결하세요.';
function store(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  let raw: string | null | undefined, saved: Links | null = null, stale = false;
  function read() {
    if (raw === undefined) {
      try { raw = storage.getItem(key); }
      catch { return '연계를 읽지 못했어요. 브라우저 저장 권한을 확인하고 다시 시도하세요.'; }
      if (raw !== null) saved = decode(raw);
    }
    if (raw !== null && !saved) return '연계 저장 형식을 읽을 수 없어 원본을 보존했어요. 백업 후 연계 키만 복구하고 새로고침하세요.';
    return '';
  }
  function load(slots: Slots) {
    const reason = read();
    if (!saved) return { config: defaults(), reason };
    const config = copy(saved.config);
    if (!matches(saved, slots)) stale = true;
    if (stale) { config.chain = false; return { config, reason: changed }; }
    return { config, reason: '' };
  }
  function apply(config: Config, slots: Slots, inTown: boolean) {
    if (!inTown) return '대여 실험을 끝내고 마을에서 적용하세요.';
    const why = validate(config, slots) || read();
    if (why) return why;
    // 독립적인 지면 설정은 빈칸이나 낡은 연결 때문에 막지 않는다.
    const cfg = !config.chain && validate({ ...config, chain: true }, slots)
      ? { ...defaults(), terrain: config.terrain, a: config.a } : config;
    const next = JSON.stringify(snapshot(cfg, slots)), parsed = decode(next);
    if (!parsed) return '공방 주문의 정보를 확인하세요.';
    let wrote = false;
    try {
      if (storage.getItem(key) !== raw) return '저장본이 바뀌었어요. 새로고침 후 다시 시도하세요.';
      storage.setItem(key, next);
      wrote = true;
      if (storage.getItem(key) !== next) throw Error();
    } catch {
      if (wrote) {
        try { if (raw == null) storage.removeItem(key); else storage.setItem(key, raw); }
        catch { return '저장을 확인할 수 없어요. 이전 설정으로 계속합니다. 저장 공간을 확인하고 다시 시도하세요.'; }
      }
      return '저장하지 못했어요. 저장 공간을 확인하고 다시 시도하세요.';
    }
    raw = next; saved = parsed; stale = false;
    return '';
  }
  function reset() {
    const problem = read();
    if (problem) return problem; // 다른 버전의 원문은 남긴다.
    saved = null; stale = false;
    try {
      storage.removeItem(key);
      if (storage.getItem(key) !== null) throw Error();
      raw = null;
      return '';
    } catch { return '새 모험의 연계 초기화에 실패했어요. 저장 권한을 확인하세요.'; }
  }
  return { load, apply, reset };
}

type Token = { run: number; node: 'A' | 'B' | 'C' | 'D' };
type HitInfo = { branch?: number; id?: number; distance?: number; before?: number; after?: number; land?: string };
type Candidate = { branch: number; id: number; distance: number; point: Point };
type Reservation = { due: number; aim: Point; edge: Edge; token: Token };
type Execution = {
  token: Token; setup: Links; charge: number; direction: Point | null;
  aim: Point; edge: Edge; expires: number; open?: Point; hit?: boolean;
  winner?: Candidate; reserved?: Reservation;
};
type Auto = { token: Token; slot: number; origin: Point; aim: Point; charge: number; cost: number; power: number };
type Context = {
  slots: Slots; origin: Point; mana: number; shots: number;
  allowed: (p: Point) => boolean; fire: (input: Auto) => boolean;
};
type Entry = {
  type: 'start' | 'reserve' | 'auto' | 'stop'; tick: number; token: Token;
  slot?: number; when?: Condition; land?: string; aim?: Point; cost?: number; reason?: string; due?: number;
};

function earlier(a: Candidate, b: Candidate) {
  return a.branch < b.branch || (a.branch === b.branch &&
    (a.distance < b.distance || (a.distance === b.distance && a.id < b.id)));
}

function create(log: (entry: Entry) => void = () => {}) {
  let seq = 0, tick = 0, active: Execution | null = null;
  function cancel(reason = '') {
    const prev = active;
    active = null;
    if (prev && reason) log({ type: 'stop', tick, token: prev.reserved?.token ?? prev.token, reason });
  }
  function manual(config: Config, slots: Slots, slot: number, origin: Point, aim: Point, charge: number) {
    // 마력 부족·빈칸 등의 실패 입력은 호출자가 거른다.
    cancel('다른 주문을 쏴서 멈췄어요.');
    if (!config.chain || slot !== config.a || validate(config, slots) ||
        !finite(origin) || !finite(aim) || !Number.isFinite(charge)) return null;
    const setup = snapshot(config, slots);
    const token: Token = { run: ++seq, node: 'A' };
    const x = aim.x - origin.x, z = aim.z - origin.z, len = Math.hypot(x, z);
    active = { token, setup, charge, direction: len ? { x: x / len, z: z / len } : null,
      aim: point(aim), edge: setup.config.b!, expires: tick + 240 };
    log({ type: 'start', tick, token, slot, aim: point(aim), cost: slots[slot]!.mana });
    return token;
  }

  // 이 틱의 가장 이른 유효 후보 하나만 유지한다. 적·투사체 배열은 건드리지 않는다.
  function event(token: Token | null, kind: Exclude<Condition, 'EMPTY'>, p: Point, info: HitInfo = {}) {
    const a = active;
    if (!a || a.reserved || !token || token.run !== a.token.run || token.node !== a.token.node ||
        tick > a.expires || !finite(p)) return;
    if (kind === 'OPEN' && !a.open) a.open = point(p); // trigger는 갈래 생성순으로 온다.
    if (kind === 'HIT') {
      const { before, after } = info;
      if (before === undefined || after === undefined || !Number.isFinite(before) ||
          !Number.isFinite(after) || before <= 0 || after >= before) return;
      a.hit = true;
    }
    if (kind !== a.edge.when || (kind === 'LAND' && info.land !== a.edge.land)) return;
    const candidate = { point: point(p), branch: info.branch ?? 0, distance: info.distance ?? 0, id: info.id ?? 0 };
    if (!a.winner || earlier(candidate, a.winner)) a.winner = candidate;
  }
  function reserve(a: Execution, edge: Edge, p: Point) {
    const aim = point(p);
    if (edge.aim === 'ahead') {
      if (!a.direction) return cancel('처음 조준한 방향이 없어 앞으로 보낼 수 없어요.');
      aim.x += 4 * a.direction.x; aim.z += 4 * a.direction.z;
    }
    const token: Token = { run: a.token.run,
      node: edge === a.setup.config.d ? 'D' : a.token.node === 'A' ? 'B' : 'C' };
    const due = tick + edge.delay;
    a.reserved = { edge, token, aim, due };
    log({ type: 'reserve', tick, token, due, aim: point(aim), slot: edge.slot, when: edge.when, land: edge.land });
  }
  function finish() {
    const a = active;
    if (a && !a.reserved) {
      if (a.winner) reserve(a, a.edge, a.winner.point);
      else if (tick >= a.expires) {
        const fallback = a.edge.when === 'EMPTY' ? a.edge : a.token.node === 'A' ? a.setup.config.d : null;
        if (fallback && !a.hit) reserve(a, fallback, a.open || a.aim);
        else cancel(a.edge.when === 'HIT' ? '4초 안에 맞힌 적이 없어요.' :
          a.edge.when === 'EMPTY' ? '적중해서 무적중 조건을 놓쳤어요.' : '4초 안에 연계 조건을 충족하지 못했어요.');
      }
    }
    tick++;
  }
  function due(ctx: Context) {
    const a = active, r = a?.reserved;
    if (!a || !r || tick < r.due) return;
    if (tick !== r.due) return cancel('발사할 시간을 놓쳤어요.');
    if (!matches(a.setup, ctx.slots)) return cancel(changed);
    const { origin, mana, shots } = ctx;
    const { edge, token, aim } = r, slot = edge.slot, spell = ctx.slots[slot]!;
    const d = Math.hypot(aim.x - origin.x, aim.z - origin.z);
    if (!Number.isFinite(d) || d > 16) return cancel('멀어져서 연계가 끊겼어요.');
    if (d < .1) return cancel('너무 가까워서 연계가 끊겼어요.');
    if (!ctx.allowed(aim)) return cancel('이 지점은 겨눌 수 없어요.');
    const cost = fee(spell.mana);
    if (!Number.isFinite(mana)) return cancel('마력을 확인할 수 없어요.');
    if (mana < cost) return cancel('마력이 ' + Math.ceil((cost - mana) * 100) / 100 + ' 부족해요.');
    if (!Number.isInteger(shots) || shots < 0 || shots + (spell.runes[0] === 4 ? 3 : 1) > 18)
      return cancel('룬 투사체가 가득 찼어요.');
    // 등록한 경우에만 어댑터가 한 번 차감한다. 자동 후속을 수동 시전 경로로 보내지 않는다.
    if (!ctx.fire({ token, slot, origin: point(origin), aim: point(aim), charge: a.charge, cost, power: .65 }))
      return cancel('후속 룬을 발사할 수 없어요.');
    const next = a.setup.config.c;
    active = token.node === 'B' && next
      ? { token, setup: a.setup, charge: a.charge, direction: a.direction, aim, edge: next, expires: tick + 240 }
      : null;
    log({ type: 'auto', tick, token, slot, aim: point(aim), cost, when: edge.when, land: edge.land });
  }
  return {
    manual, event, due, finish, cancel,
    reset() { cancel(); tick = 0; }, // seq는 재사용하지 않는다.
    get tick() { return tick; },
    // Cheap scheduler reads for the fixed step. Only the HUD needs a snapshot.
    get waiting() { return active !== null; },
    get ready() { return !!active?.reserved && tick >= active.reserved.due; },
    get pending() {
      if (!active) return null;
      const r = active.reserved, { slot, when, land } = r?.edge || active.edge;
      return { token: r?.token || active.token, slot, when, land, aim: r ? point(r.aim) : null, due: r?.due ?? active.expires };
    },
  };
}

export default { defaults, validate, budget, fee, lands, create, store, key };
