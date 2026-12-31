/* 한 시전자, 한 교전의 60 Hz 시계. 교전이 끝나면 인스턴스째 버린다.
   표식은 개체(세대)별 하나이고 Map의 값 자체가 만료 토큰이다. 별도의 지연 콜백은 없다. */
export interface Point { x: number; z: number }
export interface Foe extends Point { id: number; dead?: boolean; wet: number; r?: number; h?: number }
export interface Cast { id: number; from: Point; at: Point; dir: Point; target: Foe | null; damage: number; side: number }
export type Motif = 'ember' | 'fuse' | 'stock' | 'line' | 'spark' | 'ash' | 'brazier' | 'fan' | 'collect' |
  'jump' | 'reeds' | 'reedPath' | 'cross' | 'leafPath' | 'season' | 'bind' | 'push' | 'twins' |
  'pull' | 'collapse' | 'heart' | 'pop' | 'ignite' | 'clash' | 'compress' | 'early' | 'open';
export type Paint = (kind: Motif, at: Point, to?: Point, ratio?: number) => void;
export interface Env {
  foes(): Foe[];
  clear(a: Point, b: Point): boolean;
  water(a: Point, b: Point): boolean;
  boss(f: Foe): boolean;
  hit(f: Foe, damage: number, id: number, a: Cast): void;
  push(f: Foe, dx: number, dz: number): void;
  burn(f: Foe): void;
  step(dx: number, dz: number): void;
  fx: Paint;
}
type Token = { until: number; fuse?: Cast };
type Line = { at: Point; dir: Point; until: number };
const pos = ({ x, z }: Point): Point => ({ x, z });
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);
const along = (a: Point, v: Point, p: Point) => (p.x - a.x) * v.x + (p.z - a.z) * v.z;
const side = (a: Point, v: Point, p: Point) => (p.z - a.z) * v.x - (p.x - a.x) * v.z;
const toward = (a: Point, v: Point, d: number) => ({ x: a.x + d * v.x, z: a.z + d * v.z });
const closeFirst = (p: Point) => (a: Foe, b: Foe) => dist(p, a) - dist(p, b) || a.id - b.id;
const EPS = 1e-7;

// 선분을 방화선 좌표계에서 잘라 본다. 선 위를 따라가거나 꼭짓점에 닿아도 막힌다.
function touches(line: Line, a: Point, b: Point, depth: number): boolean {
  const { at, dir } = line;
  let lo = 0, hi = 1;
  function clip(x: number, y: number, left: number, right: number) {
    const delta = y - x;
    if (Math.abs(delta) < EPS) return x >= left - EPS && x <= right + EPS;
    const p = (left - x) / delta, q = (right - x) / delta;
    lo = Math.max(lo, Math.min(p, q));
    hi = Math.min(hi, Math.max(p, q));
    return lo <= hi + EPS;
  }
  return clip(side(at, dir, a), side(at, dir, b), -5, 5) &&
    clip(along(at, dir, a), along(at, dir, b), -depth, 0);
}

function create(env: Env) {
  const marks = new Map<Foe, Token>();
  let now = 0, stock = false, line: Line | null = null;
  let core: { a: Cast; at: Point; start: number } | null = null;
  const running: { start: number; advance(age: number): boolean }[] = [];
  const run = (advance: (age: number) => boolean) => running.push({ start: now, advance });
  const fx = env.fx;
  const live = (f: Foe) => !f.dead && env.foes().includes(f);
  function mark(f: Foe) {
    const t = marks.get(f);
    return t && !f.wet && live(f) ? (t.fuse ? 'fuse' : 'ember') : null;
  }
  function seed(f: Foe) {
    if (!f.wet && live(f) && !marks.get(f)?.fuse) marks.set(f, { until: now + 480 });
  }
  function dry(f: Foe, useStock: boolean) {
    if (f.wet > 0) {
      marks.delete(f);
      f.wet = 0;
      if (!useStock || !stock) return;
      stock = false;
    }
    seed(f);
  }
  function blocked(a: Point, b: Point, season = false) {
    return !env.clear(a, b) || env.water(a, b) || !!line && touches(line, a, b, season ? 4 : 0);
  }
  function near(p: Point, r: number, choose: (f: Foe) => boolean) {
    return env.foes().filter(f => !f.dead && dist(p, f) <= r + EPS && choose(f) && env.clear(p, f)).sort(closeFirst(p));
  }
  function next(p: Point, visited: Set<Foe>, season?: Point) {
    return near(p, season ? 6 : 5, f => !visited.has(f) && !f.wet && !mark(f) &&
      (!season || dist(season, f) <= 8 + EPS) && !blocked(p, f, !!season))[0];
  }
  // 모든 필수 표식을 한꺼번에 찾는다. 조준 중과 확정 직전에 같은 읽기 전용 검사를 한다.
  function select(a: Cast): { error: string; list: Foe[] } {
    const { id, at, from, dir, target: f } = a;
    const fail = (error: string) => ({ error, list: [] });
    const ok = (...list: Foe[]) => ({ error: '', list });
    if ([182, 184, 186, 187, 192, 194].includes(id)) {
      if (!f || !live(f) || dist(from, f) > 16 + EPS || !env.clear(from, f)) return fail('보이는 적을 16m 안에서 겨누세요');
      const m = mark(f);
      if (id === 194) {
        const other = m === 'fuse' && near(f, 6, g => g !== f && mark(g) === 'fuse')[0];
        return other ? ok(f, other) : fail('6m 안에 서로 가까운 심지 둘이 필요합니다');
      }
      if (m !== 'ember' && !(m === 'fuse' && id === 182)) return fail(id === 182 ? '불씨나 심지가 필요합니다' : '먼저 불씨를 붙이세요');
      if (id === 186 && stock) return fail('손에 이미 불씨가 있습니다');
      if (id === 187) {
        const to = next(f, new Set([f]));
        return to ? ok(f, to) : fail('5m 안에 불길이 닿는 마른 적이 없습니다');
      }
      return ok(f);
    }
    if ([188, 189, 190, 191, 195, 196].includes(id)) {
      const range = id === 188 ? 14 : id === 189 || id === 190 ? 16 : 18;
      if (!(dist(from, at) <= range + EPS) || !env.clear(from, at)) return fail('사거리와 시야를 확인하세요');
    }
    const ember = (g: Foe) => mark(g) === 'ember';
    if (id === 189 || id === 191) {
      const start = near(at, id === 191 ? 8 : 4, g => ember(g) && !blocked(g, g, id === 191))[0];
      return start ? ok(start) : fail('범위 안에 전파할 불씨가 없습니다');
    }
    if (id === 190) {
      const found = near(at, 6, ember);
      const left = found.find(g => side(at, dir, g) < -EPS), right = found.find(g => side(at, dir, g) > EPS);
      return left && right ? ok(left, right) : fail('중심의 왼쪽과 오른쪽에 불씨가 하나씩 필요합니다');
    }
    if (id === 195) {
      const list = near(at, 6, ember).slice(0, 3);
      return list.length ? ok(...list) : fail('압축할 불씨가 없습니다');
    }
    if (id === 196) {
      if (core) return fail('붉은 별이 이미 열리고 있습니다');
      const list = env.foes().filter(g => mark(g) === 'fuse');
      return list.length ? ok(...list) : fail('심지를 하나 이상 묶으세요');
    }
    return ok();
  }

  function hit(a: Cast, f: Foe, damage = a.damage) {
    if (damage > 0 && live(f)) env.hit(f, damage, a.id, a);
  }
  function blast(a: Cast, p: Point, radius: number, limit: number, motif: Motif, damage = a.damage) {
    fx(motif, p);
    for (const f of near(p, radius, () => true).slice(0, limit)) hit(a, f, damage);
  }
  function fireHeart(early: boolean) {
    if (!core || now - core.start < 18) return;
    const { a, at, start } = core;
    core = null;
    const quick = early && now - start < 120;
    blast(a, at, 5, 8, quick ? 'early' : 'open', quick ? a.damage * 220 / 360 : a.damage);
  }

  // 첫 충돌만 처리하는 불씨와 넓어지는 부채는 지나간 구간을 검사한다.
  function front(a: Cast) {
    const { from, dir } = a, fan = a.id === 185, speed = fan ? 14 / 42 : 0.5;
    const seen = new Set<Foe>(), last = new Map<Foe, number>();
    if (fan) fx('fan', from, dir);
    run(age => {
      const r = age * speed;
      const crossed = env.foes().filter(f => {
        if (f.dead || seen.has(f)) return false;
        const d = dist(from, f), z = along(from, dir, f);
        if (!fan) {
          const radius = f.r || 0.55;
          return z >= 0 && z <= 18 && Math.hypot(side(from, dir, f), z - Math.max(r - speed, Math.min(r, z))) <= radius && env.clear(from, f);
        }
        const before = last.get(f) ?? d;
        last.set(f, d);
        return d <= 14 + EPS && z >= Math.cos(35 * Math.PI / 180) * d - EPS &&
          before >= r - speed - EPS && d <= r + EPS && env.clear(from, f);
      }).sort(closeFirst(from));
      if (!fan) {
        const f = crossed[0], p = toward(from, dir, r);
        if (f) { fx('spark', f, dir); dry(f, true); return false; }
        if (!env.clear(from, p)) return false;
        fx('spark', p, dir);
        return age < 36;
      }
      for (const f of crossed) {
        seen.add(f);
        hit(a, f);
        if (live(f)) dry(f, false);
        if (seen.size === 6) return false;
      }
      return age < 42;
    });
  }

  // 갈대밭은 다음 한 걸음만 고른다. 붉은 계절은 보인 순서를 지키고 끊어진 길을 갈아타지 않는다.
  function spread(a: Cast, start: Foe) {
    const season = a.id === 191, gap = season ? 15 : 18, limit = season ? 8 : 5;
    const path = [start], visited = new Set(path), center = pos(a.at);
    function extend(index: number) {
      if (path.length >= limit) return false;
      const f = next(path[index], visited, season ? center : undefined);
      if (!f) return false;
      path.push(f);
      visited.add(f);
      return true;
    }
    function finish(count: number) {
      if (!season) {
        const survivor = path.slice(0, count).reverse().find(f => live(f) && !f.wet && !mark(f));
        if (survivor) seed(survivor);
      }
      return false;
    }
    let i = 0, due = season ? 36 : 0;
    if (season) while (extend(path.length - 1)) { /* 예고 경로 완성 */ }
    let from = pos(start);
    const advance = (age: number) => {
      const f = path[i];
      if (!live(f) || f.wet || mark(f) || (season && dist(center, f) > 8 + EPS) ||
          (i && dist(from, f) > (season ? 6 : 5) + EPS) || blocked(i ? from : f, f, season)) return finish(i);
      if (age >= due) {
        from = pos(f);
        fx(season ? 'season' : 'reeds', from);
        hit(a, f);
        if (!season) extend(i);
        if (++i === path.length) return finish(i);
        due += gap;
      }
      if (season) {
        if (!i) fx('leafPath', path[0], path[0], 0);
        for (let j = Math.max(i, 1); j < path.length; j++) {
          fx('leafPath', j === i ? from : path[j - 1], path[j], j === i ? 1 - (due - age) / gap : 0);
        }
      } else fx('reedPath', from, path[i], 1 - (due - age) / gap);
      return true;
    };
    if (advance(0)) run(advance);
  }

  function cast(a: Cast) {
    const { error, list } = select(a);
    if (error) return false;
    const { id, from, dir } = a, [f, g] = list, at = pos(a.at);
    const fuse = marks.get(f)?.fuse;
    for (const who of list) if (id !== 187 || who === f) marks.delete(who);
    switch (id) {
      case 181:
      case 185: front(a); break;
      case 182: blast(fuse || a, f, 2.5, 4, fuse ? 'ignite' : 'pop'); break;
      case 183: {
        const v = { x: -dir.z * a.side, z: dir.x * a.side };
        env.step(v.x * 3, v.z * 3);
        fx('ash', from, v);
        break;
      }
      case 184:
        fx('brazier', f);
        hit(a, f);
        if (live(f)) env.burn(f);
        break;
      case 186: stock = true; fx('collect', f, from); break;
      case 187: fx('jump', f, g); hit(a, g); seed(g); break;
      case 188: line = { at, dir: pos(dir), until: now + 600 }; break;
      case 189:
      case 191: spread(a, f); break;
      case 190: {
        const sources = list.map(pos);
        run(age => {
          if (sources.some(p => blocked(p, at))) return false;
          if (age >= 36) { blast(a, at, 3, 6, 'clash'); return false; }
          for (const p of sources) fx('cross', p, at, age / 36);
          return true;
        });
        break;
      }
      case 192: marks.set(f, { until: now + 360, fuse: a }); fx('bind', f); break;
      case 193:
        fx('push', from, dir);
        for (const q of near(from, 13, h => {
          const z = along(from, dir, h);
          return z >= 0 && z <= 12 && Math.abs(side(from, dir, h)) <= 1.5 && !!mark(h) && !env.boss(h);
        }).slice(0, 3)) {
          hit(a, q);
          if (live(q)) env.push(q, 3 * dir.x, 3 * dir.z);
        }
        break;
      case 194: {
        const centers = list.map(pos);
        const distance = (q: Foe) => Math.min(...centers.map(p => dist(p, q)));
        const foes = env.foes().filter(q => centers.some(p => dist(p, q) <= 3 && env.clear(p, q)));
        fx('twins', centers[0], centers[1]);
        for (const q of foes.sort((p, q) => distance(p) - distance(q) || p.id - q.id).slice(0, 6)) hit(a, q);
        break;
      }
      case 195:
        for (const q of list) fx('pull', q, at);
        run(age => {
          if (age < 48) return true;
          blast(a, at, 3, 6, 'compress', a.damage * (30 + 35 * list.length) / 135);
          return false;
        });
        break;
      case 196:
        core = { a, at, start: now };
        for (const q of list) fx('collapse', q, at);
        break;
      default: return false;
    }
    return true;
  }

  function tick() {
    now++;
    if (line && now >= line.until) line = null;
    // 물·죽음·이탈은 같은 순간의 만료보다 먼저다. 수동 확정으로 지운 토큰은 순회되지 않는다.
    for (const [f, token] of marks) {
      if (f.wet || !live(f)) marks.delete(f);
      else if (now >= token.until) {
        marks.delete(f);
        if (token.fuse) blast(token.fuse, f, 2.5, 4, 'ignite');
      }
    }
    for (let i = 0; i < running.length; i++) {
      const job = running[i];
      if (!job.advance(now - job.start)) running.splice(i--, 1);
    }
    if (core) {
      if (now - core.start >= 120) fireHeart(false);
      else fx('heart', core.at, undefined, (now - core.start) / 120);
    }
    if (line) fx('line', line.at, line.dir, (line.until - now) / 600);
    if (stock) fx('stock', { x: 0, z: 0 });
    for (const [f, t] of marks) {
      if (t.fuse) fx('fuse', f, undefined, (t.until - now) / 360);
      else fx('ember', f, undefined, (t.until - now) / 480);
    }
  }

  return {
    check: (a: Cast) => select(a).error, cast, tick, mark, seed,
    heart: () => !!core, trigger: () => fireHeart(true),
    wet: (f: Foe) => { marks.delete(f); },
  };
}
export default { create };
