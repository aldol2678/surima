/* A temporary layer over read-only terrain. The clock is the caller's 60 Hz game
   clock. Previews use a private capacity count and never write to the live maps. */
type Point = { x: number; z: number };
type Aim = Point & { dx?: number; dz?: number; aimX?: number; aimZ?: number };
type Kind = 'wet' | 'fire' | 'ice' | 'earth';
type Cell = Point & { kind: Kind; until: number };
type Base = { blocked?: boolean; wet?: boolean; ice?: boolean; creek?: boolean;
  brush?: boolean; rain?: boolean; wild?: boolean; mud?: boolean };
type Foe = Point & { id: number | string; hp?: number; dead?: boolean; hold?: boolean; burn?: number;
  root?: number; boss?: boolean; immune?: boolean; slowTicks?: number };
type Info = { immune?: boolean; boss?: boolean; slowTicks?: number };
type Result = Point & { land: string; reason: string; cells: (Point & Partial<Cell>)[];
  targets: Foe[]; blocked?: Point };

const limit = 48;
const snap = (n: number) => Math.floor((n + 1) / 2) * 2;
const key = (x: number, z: number) => snap(x) + ',' + snap(z);
const neighbors = [[2, 0], [0, 2], [-2, 0], [0, -2]];
function axis(p: Aim) {
  let { dx = 0, dz = 0 } = p;
  if (!dx && !dz) { dx = p.aimX || 0; dz = p.aimZ || 0; }
  return Math.abs(dx) >= Math.abs(dz) ? [2 * Math.sign(dx), 0] : [0, 2 * Math.sign(dz)];
}

function create(read: (x: number, z: number, active?: Kind) => Base, status: (f: Foe) => Info = f => f) {
  let now = 0;
  const cells = new Map<string, Cell>();
  const entered = new Map<string, Set<Foe['id']>>();
  const conducted = new Map<Foe, number>();
  const at = (x: number, z: number) => cells.get(key(x, z));
  const slow = (f: Foe) => (conducted.get(f) ?? 0) > now ? .5 : 1;
  const alive = (f: Foe) => !f.dead && !f.hold && (f.hp === undefined || f.hp > 0);
  // A creek powers terrain reactions. It does not by itself satisfy the old wet rune.
  function wet(x: number, z: number) {
    const overlay = at(x, z);
    if (overlay) return overlay.kind === 'wet';
    const base = read(x, z);
    return !base.ice && !!base.wet;
  }
  function step(tick: number, foes: Foe[] = []) {
    now = tick;
    for (const [id, c] of cells) {
      const b = now < c.until ? read(c.x, c.z, c.kind) : null;
      if (!b || b.blocked || b.ice || b.wild || c.kind === 'fire' && b.rain) {
        cells.delete(id);
        entered.delete(id);
      }
    }
    for (const [foe, end] of conducted) if (now >= end || !alive(foe)) conducted.delete(foe);
    if (!entered.size) return;
    for (const f of foes) {
      if (!alive(f)) continue;
      const hits = entered.get(key(f.x, f.z));
      if (!hits || hits.has(f.id) || status(f).boss) continue;
      hits.add(f.id);
      f.burn = Math.max(1, f.burn || 0);
    }
  }
  function clear() {
    cells.clear();
    conducted.clear();
    entered.clear();
    now = 0;
  }

  function resolve(e: number, p: Aim, foes: Foe[], preview: boolean): Result {
    const x = snap(p.x), z = snap(p.z);
    const result: Result = { x, z, land: '', reason: '', cells: [], targets: [] };
    const fail = (reason: string) => { result.reason = reason; return result; };
    if (!Number.isFinite(x) || !Number.isFinite(z)) return fail('지면 밖이에요');
    // Every spell visits each destination at most once. Ice and wind travel
    // in distinct steps, and conduction freezes its route before consuming it.
    // A prediction therefore needs only the projected occupancy, not a map copy.
    let size = cells.size;
    const base = read(x, z), id = key(x, z), old = cells.get(id)?.kind;
    const [dx, dz] = axis(p);
    function obstacle(b: Base) {
      if (b.blocked) return '보호 구역이에요';
      if (b.ice) return '한파로 얼었어요';
      if (b.wild) return '이미 들불이 났어요';
      return '';
    }
    function remove(id: string) {
      if (preview) return;
      cells.delete(id);
      entered.delete(id);
    }
    function put(x: number, z: number, kind: Kind, ticks: number, land: string) {
      const id = key(x, z), current = cells.get(id);
      if (!current && size >= limit) { fail('지면이 48칸으로 가득 찼어요'); return false; }
      const refresh = current?.kind === kind;
      const cell = { x, z, kind, until: Math.max(now + ticks, refresh ? current.until : 0) };
      if (!current) size++;
      if (!preview) cells.set(id, cell);
      result.cells.push(cell);
      if (!refresh) {
        if (!preview) {
          if (kind === 'fire') entered.set(id, new Set());
          else entered.delete(id);
        }
        if (!result.land && land === '확산') { result.x = x; result.z = z; }
        result.land = land;
        result.reason = '';
      } else if (!result.land) result.reason = '같은 지면의 시간만 늘었어요';
      return true;
    }
    function dry(b: Base, kind?: Kind) {
      return obstacle(b) || (b.rain ? '비가 내려요' : kind === 'earth' ? '다진 흙이에요' :
        kind === 'ice' ? '이미 언 땅이에요' : kind === 'wet' || b.wet || b.creek || b.mud ?
        '젖은 땅이에요' : !b.brush ? '마른 수풀이 필요해요' : '');
    }
    const invalid = obstacle(base) || (x !== p.x || z !== p.z ? obstacle(read(p.x, p.z)) : '');
    if (invalid) return fail(invalid);
    switch (e) {
      case 0: { // Fire melts first and cannot ignite in the same application.
        if (old === 'ice') {
          if (base.creek) { remove(id); result.cells.push({x, z}); result.land = '해빙'; }
          else put(x, z, 'wet', 180, '해빙');
        } else if (old === 'wet') {
          remove(id);
          result.cells.push({x, z});
          return fail('물기만 말랐어요');
        } else {
          const why = dry(base, old);
          if (why) return fail(why);
          put(x, z, 'fire', 180, '점화');
        }
        break;
      }
      case 1:
        if (old === 'ice') return fail('이미 언 땅이에요');
        if (base.creek || base.wet && !old) return fail('이미 젖은 땅이에요');
        put(x, z, 'wet', 360, '젖음');
        break;
      case 2: {
        if (old !== 'fire' || base.rain) return fail('옮길 불길이 없어요');
        if (!dx && !dz) return fail('바람의 방향이 없어요');
        for (let n = 1; n <= 2; n++) {
          const u = x + dx * n, v = z + dz * n, kind = cells.get(key(u, v))?.kind;
          const reason = kind === 'fire' ? '이미 불이 붙었어요' : dry(read(u, v), kind);
          if (reason || !put(u, v, 'fire', 120, '확산')) {
            result.blocked = { x: u, z: v };
            if (reason) result.reason = reason;
            break;
          }
        }
        break;
      }
      case 3:
        if (base.creek || old === 'ice') return fail('개울과 얼음은 다질 수 없어요');
        put(x, z, 'earth', 360, '다짐');
        break;
      case 4: {
        // Freeze the connected component before consuming any water.
        const visited = new Set<string>();
        const queue = [{x, z}];
        for (let i = 0; i < queue.length && result.cells.length < 4; i++) {
          const {x: u, z: v} = queue[i], k = key(u, v);
          if (visited.has(k)) continue;
          visited.add(k);
          const here = read(u, v), kind = cells.get(k)?.kind;
          if (obstacle(here) || kind === 'ice' || kind === 'earth' ||
              !(kind === 'wet' || here.creek || here.wet)) continue;
          result.cells.push({x:u, z:v});
          for (const [a, b] of neighbors) queue.push({x:u+a, z:v+b});
          if (result.targets.length === 3) continue;
          const distance = (f: Foe) => (f.x-u)**2 + (f.z-v)**2;
          const candidates = foes.filter(f => {
            if (!alive(f) || key(f.x, f.z) !== k) return false;
            const info = status(f);
            return !info.immune && !info.boss && (info.slowTicks ?? 0) < 36 &&
              (f.root ?? 0) < .6 && (conducted.get(f) ?? 0) < now + 36;
          }).sort((a, b) => distance(a) - distance(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
          result.targets.push(...candidates.slice(0, 3 - result.targets.length));
        }
        if (!result.cells.length) return fail('이어진 물기가 없어요');
        if (!result.targets.length) {
          result.cells.length = 0;
          return fail('새로 늦출 적이 없어요');
        }
        for (const c of result.cells) {
          const k = key(c.x, c.z);
          if (cells.get(k)?.kind === 'wet') remove(k);
        }
        if (!preview) for (const f of result.targets) conducted.set(f, now + 36);
        result.land = '전도';
        break;
      }
      case 5: {
        if (old === 'earth' || !(base.creek || base.wet || old === 'wet' || old === 'ice'))
          return fail('얼릴 물기가 없어요');
        if (!put(x, z, 'ice', 300, '결빙') || !base.creek || (!dx && !dz)) break;
        const stopped = new Set<number>();
        for (const n of [1, -1, 2, -2]) {
          if (stopped.has(Math.sign(n))) continue;
          const u = x + dx*n, v = z + dz*n, b = read(u,v);
          if (!b.creek || obstacle(b) || !put(u, v, 'ice', 300, '결빙')) stopped.add(Math.sign(n));
        }
        break;
      }
      default: return fail('지면 효과가 없는 원소예요');
    }
    return result;
  }
  return { cells, at, wet, slow, step, clear, get tick() { return now; },
    get conductCount() { return conducted.size; }, get fireCount() { return entered.size; },
    apply: (e: number, p: Aim, foes: Foe[] = []) => resolve(e, p, foes, false),
    preview: (e: number, p: Aim, foes: Foe[] = []) => resolve(e, p, foes, true) };
}

export default { create, key, snap, axis, limit };
