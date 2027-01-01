/* 레벨·스탯과 마탑의 규칙. 시각, 저장소와 전투 장면은 호출자가 맡는다.
 * 시험이 끝난 뒤에만 promote / job / master를 호출한다. 다음 목표와 전투 수치는 저장하지 않는다. */
import Equipment, { type Inventory } from './equipment-rules.ts';
export type Growth = Inventory & {
  v: number; gold: number; xp10: number; circle: number; legacyParts: boolean; stats: Record<string, number>;
  job: string | null; branch: string | null; passed: string[]; lastBranch: Record<string, string>;
  masters: string[]; usedClass: boolean; originOpen: boolean; learned: string[];
  bookSlots: (string | null)[]; weatherSlot: string | null; returnSlots: Record<string, number>;
  techniques: string[]; active: string | null; progress: Record<string, number>;
  gear: Record<string, number>; equipped: Record<string, string>; awake: string | null; spent: string[];
};
type Counts = Record<string, number>;
type Data = typeof import('./growth.json');
type Spell = Data['spells'][number];
const legacyPoints = ['hp','mana','cast','mastery'];
const charms = ['brace-charm', 'spare-charm'];
const basic = ['s001', 's003', 's005', 's007'];
const integer = (value: number, min: number, max: number) => Number.isSafeInteger(value) && value >= min && value <= max;
const record = (v: any) => v !== null && typeof v === 'object' && !Array.isArray(v);
const unique = (list: string[], ok: (id: string) => boolean) =>
  Array.isArray(list) && list.length === new Set(list).size && list.every(id => typeof id === 'string' && ok(id));
const add = (list: string[], id: string) => { if (!list.includes(id)) list.push(id); };
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map(row => [row.id, row]));
const manaCost = (mana:number, saving:number) => +(mana * (1 - Math.min(30,saving)/100)).toFixed(2);

function create(data: Data, table: typeof import('./equipment.json'), forestEnabled=false) {
  const eq = Equipment.create(table, data.attributes, forestEnabled);
  const points = new Map(data.attributes.map(a => [a.key,a]));
  const blankStats = () => Object.fromEntries(data.attributes.map(a => [a.key,0]));
  const items = byId(data.items), classes = byId(data.classes), branches = byId(data.branches);
  const spells = byId(data.spells), gear = byId(data.gear), techniques = byId(data.techniques);
  const cap = data.circles.length, maxXp10 = data.levels[data.levels.length-1] * 10;
  // 레벨과 배분 가능 점수는 누적 경험치에서 구한다. 시험은 서클만 바꾼다.
  function level(g: Growth) {
    const xp = g.xp10 / 10;
    const index = data.levels.findIndex(min => min > xp);
    const level = index === -1 ? data.levels.length : index;
    const spent = Object.values(g.stats).reduce((a,b) => a+b,0);
    return { level, xp, start:data.levels[level-1], next:data.levels[level] ?? null, max:data.levels.length,
      required:data.circles[g.circle]?.minLevel ?? null, spent, left:level - 1 - spent };
  }
  const path = (g: Growth) => g.branch || g.job!;
  const pass = (id: string) => branches.get(id) ?? classes.get(id);
  const itemFor = new Map(data.gear.map(row => [row.element, row.id]));

  function fresh(legacyParts = false): Growth {
    return { ...eq.empty(), v: 5, gold: table.economy.initialGold, xp10: 0, circle: 1, legacyParts, stats: blankStats(),
      job: null, branch: null, passed: [], lastBranch: {}, masters: [], usedClass: false, originOpen: false,
      learned: [...basic], bookSlots: [null, null, null, null], weatherSlot: null, returnSlots: {},
      techniques: [], active: null, progress: {}, gear: {}, equipped: {}, awake: null, spent: [] };
  }

  function allowed(g: Growth, spell: Spell, legacy = false) {
    const circle = legacy ? spell.legacyCircle ?? spell.circle : spell.circle;
    if (circle > g.circle || (spell.class && spell.class !== g.job) || (spell.branch && spell.branch !== g.branch)) return false;
    if (spell.access === 'item' && itemFor.get(spell.elements[0]) !== g.awake) return false;
    return spell.circle !== 9 || g.masters.includes(path(g));
  }
  function available(g: Growth) {
    const known = new Set(g.learned);
    return data.spells.filter(s => known.has(s.id) && allowed(g, s));
  }
  // 수업의 강화 표시는 이미 쓸 수 있는 하위 서클 주문 중 실제 소모량이 줄어드는 것만 센다.
  function training(g:Growth, saving=stats(g).cost) {
    const next = new Map<string,number>();
    const {step,cap}=points.get('cost')!;
    if (level(g).left<=0 || g.stats.cost>=cap || saving>=step*cap) return next;
    for (const s of available(g)) {
      if (s.circle>=g.circle) continue;
      const after=manaCost(s.mana, saving+step);
      if (after<manaCost(s.mana,saving)) next.set(s.id,after);
    }
    return next;
  }
  // 마법을 잊지 않는다. 잠겼던 주문이 돌아올 때 플레이어가 새로 채운 칸은 건드리지 않는다.
  function refresh(g: Growth) {
    const open = new Set<string>(), known = new Set(g.learned);
    for (const s of data.spells) {
      if (!allowed(g, s) || (g.circle === 1 && !basic.includes(s.id))) continue;
      // 각성 주문은 장비 과제, 스승의 주문은 직접 전수할 때만 이력에 추가한다.
      if ((s.access==='item' || s.access==='mentor') && !known.has(s.id)) continue;
      open.add(s.id);
      if (!known.has(s.id)) g.learned.push(s.id);
    }
    g.bookSlots.forEach((id, slot) => {
      if (id && !open.has(id)) { g.returnSlots[id] = slot; g.bookSlots[slot] = null; }
    });
    for (const [id, slot] of Object.entries(g.returnSlots)) {
      if (!open.has(id)) continue;
      if (!g.bookSlots[slot]) g.bookSlots[slot] = id;
      delete g.returnSlots[id];
    }
  }
  function stats(g: Growth, loadout = g, active: Counts = {}) {
    const values: Counts = { crit:0 };
    const extra = eq.bonus(loadout,level(loadout).level,active);
    for (const {key,step,cap} of data.attributes)
      values[key] = Math.min(cap * step, g.stats[key] * step + (extra[key] || 0));
    values.hp += 100;
    values.mana += 100;
    return values;
  }

  // 전용 단추도 마법서와 같은 기준을 읽는다. 공방 주문은 실제 조합 원소를 사용한다.
  const gate = new Map(Object.entries({ bolt:'s009', lightning:'s009', thunder:'s020', rain:'s030',
    cloud:'s029', cleave:'s036', 'wind-ice':'s024', 'ice-wind':'s024', 'dense-lightning':'s020' }));
  function required(key: string) {
    const id = gate.get(key);
    return id ? spells.get(id)!.circle : 1;
  }
  function castCircle(plan: { skill?: {id: string}; prop?: string } | null, elements: string[] = []) {
    if (plan?.skill) return spells.get(plan.skill.id)?.circle ?? cap+1;
    return Math.max(required(plan?.prop || ''), elements.includes('lightning') ? required('lightning') : 1);
  }

  function choose(g: Growth, id: string) {
    const branch = branches.get(id);
    const job = branch?.class ?? id;
    if (!classes.has(job) || g.circle < classes.get(job)!.circle) return '아직 선택할 수 없는 직업이에요';
    if (job === 'origin' && !g.originOpen) return '6서클까지 직업 마법을 쓰지 않아야 해요';
    if (branch && (g.circle < branch.circle || job !== g.job)) return '현재 직업의 갈래만 선택할 수 있어요';
    g.job = job;
    g.branch = g.circle < 6 || job === 'origin' ? null :
      branch?.id ?? g.lastBranch[job] ?? data.branches.find(b => b.class === job)!.id;
    add(g.passed, job);
    if (g.branch) { g.lastBranch[job] = g.branch; add(g.passed, g.branch); }
    return '';
  }
  function promote(g: Growth, target?: string) {
    if (g.circle >= cap) return '마지막 서클에 도달했어요';
    const min = data.circles[g.circle].minLevel;
    if (level(g).level < min) return '레벨 ' + min + '부터 승급 시험을 볼 수 있어요';
    if (g.circle === 5) {
      // 두 해법을 끝낸 한 번의 승급에서 자격과 갈래를 함께 확정한다.
      const id = target || g.job || 'origin';
      if (id !== 'origin' && id !== g.job && branches.get(id)?.class !== g.job) return '먼저 해당 직업을 선택하세요';
      const candidate = { ...g, circle: 6, originOpen: !g.usedClass };
      const error = choose(candidate, id);
      if (error) return error;
      Object.assign(g, candidate);
    } else g.circle++;
    if (g.circle === 9) add(g.masters, path(g));
    refresh(g);
    return '';
  }

  const bosses = new Set(eq.data.boss.monsters.map(b=>b.id));
  const targets: Counts = { rime:3, spark:3, slipstream:2 };
  // 1판의 제작·사냥 카운터는 옛 저장을 검사할 때만 쓴다.
  const legacyTargets: Counts = { ...targets, 'bolt-staff':3, 'wall-staff':3, 'quarry-gloves':3, plumb:2,
    'scribe-gloves':3, 'frost-boots':2 };
  for (const i of data.items) if (i.form) legacyTargets['cast-'+i.id] = 10;
  function event(g: Growth, e: any) {
    if (!record(e) || typeof e.type !== 'string') return '알 수 없는 행동이에요';
    if (e.trial || e.practice || e.summon || e.observation) return '';
    const { type, id, n = 1 } = e;
    if (!integer(n, 0, maxXp10)) return '행동 수치가 올바르지 않아요';
    const advance = (key: string, by = 1) => {
      const tech = techniques.get(key)!;
      if (tech.circle > g.circle || g.techniques.includes(key) || (tech.parent && !g.techniques.includes(tech.parent))) return;
      const total = (g.progress[key] || 0) + by;
      if (total < (targets[key] || 1)) { if (total > 0) g.progress[key] = total; return; }
      delete g.progress[key];
      add(g.techniques,key);
    };
    switch (type) {
      case 'kill':
        // 한 출현마다 필드 사망 또는 물레 승리에서 한 번만 보낸다. n은 보정 전 최대 체력.
        if (['mill-post', 'root', 'isle-049', 'summon'].includes(id) || !n) break;
        if (!integer(e.n, 1, maxXp10)) return '기본 체력이 필요해요';
        g.xp10 = Math.min(maxXp10, g.xp10 + (bosses.has(id) ? 1500 : n));
        break;
      case 'fell': advance('read-stone'); break;
      case 'chain': advance('aftershock'); break;
      case 'crushMulti': advance('fall-line'); break;
      case 'wet': if (n >= 2) advance('rain-sign'); break;
      case 'freeze': if (id !== 'dry') advance('rime', n); break;
      case 'hop': advance('spark'); break;
      case 'perfectHorn': advance('slipstream'); advance('sidestep'); break;
      case 'perfect': advance('sidestep'); break;
      case 'step': advance('last-breath'); break;
      case 'castClass': if (g.job && g.job !== 'origin') g.usedClass = true; break;
    }
    return '';
  }

  function apply(g: Growth, action: string, arg?: any): string {
    switch (action) {
      case 'event': return event(g, arg);
      case 'stat': {
        const { key, delta } = arg || {};
        const a = points.get(key);
        if (!a || ![-1, 1].includes(delta)) return '스탯을 골라 주세요';
        if (delta > 0 && !level(g).left) return '남은 점수가 없어요';
        if (!integer(g.stats[key] + delta, 0, a.cap)) return '이 항목은 0~' + a.cap + '점까지 나눌 수 있어요';
        g.stats[key] += delta;
        return '';
      }
      case 'reset': g.stats = blankStats(); return '';
      case 'tech':
        if (!g.techniques.includes(arg)) return '아직 배우지 않은 특기예요';
        g.active = g.active === arg ? null : arg;
        return '';
      case 'learn': {
        const s = spells.get(arg);
        if (!s || s.access !== 'mentor' || !s.class) return '스승의 전용 주문을 선택해 주세요';
        if (!allowed(g,s)) return '해당 직업과 서클을 먼저 갖춰 주세요';
        if (g.learned.includes(s.id)) return '이미 배운 마법이에요';
        g.learned.push(s.id);
        return '';
      }
      case 'slot': {
        const { slot, id } = arg || {};
        if (!integer(slot, 0, 3)) return '마법 칸을 골라 주세요';
        if (id !== null && !available(g).some(s => s.id === id)) return '지금은 쓸 수 없는 마법이에요';
        if (id !== null) {
          const previous = g.bookSlots.indexOf(id);
          if (previous !== -1) g.bookSlots[previous] = null;
        }
        g.bookSlots[slot] = id;
        return '';
      }
      case 'job': {
        const error = choose(g, arg);
        if (error) return error;
        break;
      }
      case 'promote': return promote(g, arg);
      case 'master':
        if (g.circle !== 9 || !path(g)) return '9서클에서 스승과 겨룰 수 있어요';
        add(g.masters, path(g));
        break;
      case 'preview': {
        if (!integer(arg, 1, cap)) return '1~9서클 중에서 골라 주세요';
        Object.assign(g, fresh());
        g.xp10 = arg < cap ? data.levels[data.circles[arg].minLevel-1] * 10 : maxXp10;
        while (g.circle < arg) {
          promote(g);
          if (g.circle === 3) choose(g, 'gravity-mage');
        }
        g.techniques = data.techniques.filter(t => t.circle <= arg).map(t => t.id);
        break;
      }
      default: return '알 수 없는 성장 선택이에요';
    }
    refresh(g);
    return '';
  }

  // 숫자를 잘라 맞추지 않고 원본을 거절한다. 저장과 WS1 불러오기가 같은 검사를 거친다.
  function clean(raw: any): Growth | null {
    if (!record(raw) || ![1,2,3,4,5].includes(raw.v) || !integer(raw.circle, 1, cap)) return null;
    if (raw.v<5 && Object.keys(eq.fields()).some(k=>Object.hasOwn(raw,k))) return null;
    const template = fresh();
    if (Object.keys(raw).some(key => !Object.hasOwn(template, key))) return null;
    const g: Growth = { ...raw, spent: raw.spent === undefined ? [] : raw.spent };
    if (![g.legacyParts, g.originOpen, g.usedClass].every(x => typeof x === 'boolean')) return null;
    if (g.v >= 4 && !integer(g.gold,0,Number.MAX_SAFE_INTEGER)) return null;
    const legacy = g.v === 1;
    const max = legacy ? data.levels[data.circles[cap-1].minLevel-1]*10 : maxXp10;
    if (!integer(g.xp10, data.levels[data.circles[g.circle-1].minLevel-1]*10, max)) return null;
    if (![g.stats, g.lastBranch, g.progress, g.gear, g.equipped, g.returnSlots].every(record)) return null;
    if (legacy) {
      if (Object.keys(g.stats).length !== 4 || !legacyPoints.every(k => integer(g.stats[k],0,8)) ||
          level(g).spent > (g.circle-1)*2) return null;
    } else if (Object.keys(g.stats).length !== points.size ||
        !data.attributes.every(a => integer(g.stats[a.key],0,a.cap)) || level(g).left < 0) return null;

    if (!unique(g.passed, id => (pass(id)?.circle ?? Infinity) <= g.circle)) return null;
    if (g.job !== null && (!classes.has(g.job) || !g.passed.includes(g.job))) return null;
    if (!g.job && (g.usedClass || g.passed.length || g.circle >= 6)) return null;
    if (g.circle < 6 && (g.originOpen || g.branch !== null)) return null;
    if (g.circle >= 6 && !g.usedClass && !g.originOpen) return null;
    if (g.passed.includes('origin') && !g.originOpen) return null;
    if (g.job === 'origin' && g.branch !== null) return null;
    if (g.circle >= 6 && g.job && g.job !== 'origin' && (!g.branch || g.branch !== g.lastBranch[g.job])) return null;
    for (const [job, id] of Object.entries(g.lastBranch)) {
      if (!g.passed.includes(job) || !g.passed.includes(id) || branches.get(id)?.class !== job) return null;
    }
    for (const id of g.passed) {
      const branch = branches.get(id);
      if (branch && !g.lastBranch[branch.class]) return null;
    }
    if (!unique(g.masters, id => g.circle === 9 && g.passed.includes(id) && (branches.has(id) || id === 'origin'))) return null;
    if (g.circle === 9 && !g.masters.length) return null;

    if (g.v >= 3) {
      if (!eq.valid(g,level(g).level)) return null;
    } else {
      for (const [id, rank] of Object.entries(g.gear)) {
        if (!items.has(id) || !integer(rank, 0, data.upgrades.length)) return null;
      }
      if (!legacy && (g.awake !== null || Object.keys(g.equipped).length)) return null;
      for (const [slot, id] of Object.entries(g.equipped)) {
        const item = items.get(id);
        if (!item || item.slot !== slot || !Object.hasOwn(g.gear, id) || item.circle > g.circle) return null;
      }
      if (g.awake !== null && (!gear.has(g.awake) || !Object.values(g.equipped).includes(g.awake))) return null;
    }
    if (!unique(g.spent, id => charms.includes(id) && Object.hasOwn(g.gear, id))) return null;
    const ready = (id: string) => {
      const t = techniques.get(id);
      return !!t && t.circle <= g.circle && (!t.parent || g.techniques.includes(t.parent));
    };
    if (!unique(g.techniques, ready) || (g.active !== null && !g.techniques.includes(g.active))) return null;
    const counters = legacy ? legacyTargets : targets;
    for (const [key, n] of Object.entries(g.progress)) {
      if (!Object.hasOwn(counters, key) || !integer(n, 1, counters[key] - 1)) return null;
      if (techniques.has(key) && (!ready(key) || g.techniques.includes(key))) return null;
      if (Object.hasOwn(g.gear, key.replace(/^cast-/, ''))) return null;
    }

    // 전직·장비 변경으로 잠긴 주문도 습득 이력에는 남아 있다.
    if (!unique(g.learned, id => {
      const s = spells.get(id);
      if (!s || (s.legacyCircle ?? s.circle) > g.circle || (g.circle === 1 && !basic.includes(id))) return false;
      if (s.class && !g.passed.includes(s.class)) return false;
      if (s.branch && !g.passed.includes(s.branch)) return false;
      if (s.circle === 9 && !g.masters.includes(s.branch || s.class!)) return false;
      return s.access !== 'item' || Object.hasOwn(g.gear, itemFor.get(s.elements[0])!);
    }) || !basic.every(id => g.learned.includes(id))) return null;
    const open = new Set(g.learned.filter(id => allowed(g,spells.get(id)!,legacy)));
    if (!Array.isArray(g.bookSlots) || g.bookSlots.length !== 4 ||
        !unique(g.bookSlots.filter((s): s is string => s !== null), id => open.has(id))) return null;
    if (g.weatherSlot !== null && (!open.has(g.weatherSlot) || spells.get(g.weatherSlot)?.access !== 'weather')) return null;
    for (const [id, slot] of Object.entries(g.returnSlots)) {
      if (!g.learned.includes(id) || open.has(id) || !integer(slot, 0, 3)) return null;
    }
    const copy: Growth = structuredClone(g);
    if (legacy) {
      // 과거의 장비 소유·강화 기록과 주문 이력은 보존한다. 잠긴 칸은 공방 마법으로 돌아간다.
      copy.stats = { ...blankStats(), ...copy.stats };
      copy.equipped = {}; copy.awake = null; copy.spent = [];
      for (const key of Object.keys(copy.progress)) if (!Object.hasOwn(targets,key)) delete copy.progress[key];
      refresh(copy);
    }
    if (g.v < 3) {
      copy.spent = [];
      eq.migrate(copy);
    } else {
      if (copy.spent.length || (copy.awake && !copy.learned.includes(eq.goals[copy.awake].first))) return null;
      for (const [id, n] of Object.entries(copy.awakeProgress)) {
        const goal = eq.goals[id];
        if (!copy.learned.includes(goal.first) || (n === goal.target) !== copy.learned.includes(goal.second)) return null;
      }
    }
    if (g.v<5) {
      eq.upgrade(copy);
      return clean(copy);
    }
    return copy;
  }

  return { eq, fresh, clean, apply, stats, refresh, available, training, level, required, castCircle };
}
const GrowthRules = { create, manaCost };
export default GrowthRules;
