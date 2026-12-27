/* 마탑과 대장간의 규칙. 시각, 저장소와 전투 장면은 호출자가 맡는다.
 * 시험이 끝난 뒤에만 promote / job / master를 호출한다. 다음 목표와 전투 수치는 저장하지 않는다. */
export type Growth = {
  v: number; xp10: number; circle: number; legacyParts: boolean; stats: Record<string, number>;
  job: string | null; branch: string | null; passed: string[]; lastBranch: Record<string, string>;
  masters: string[]; usedClass: boolean; originOpen: boolean; learned: string[];
  bookSlots: (string | null)[]; weatherSlot: string | null; returnSlots: Record<string, number>;
  techniques: string[]; active: string | null; progress: Record<string, number>;
  gear: Record<string, number>; equipped: Record<string, string>; awake: string | null; spent: string[];
};
type Counts = Record<string, number>;
type Price = { need: Counts; pay: Counts | null; swap: number; lack?: string };
type Data = typeof import('./growth.json');
type Spell = Data['spells'][number];
type Item = Data['items'][number];
const points = ['hp', 'mana', 'cast', 'mastery'];
const charms = ['brace-charm', 'spare-charm'];
const basic = ['s001', 's003', 's005', 's007'];
const resist = ['fire', 'water', 'wind', 'earth', 'lightning', 'ice'].map(e => 'resist.' + e);
const caps: Counts = { cast: 30, mastery: 100, armor: 25, tenacity: 40, cost: 30, regen: 2.5,
  move: 15, reach: 25, crit: 0.3, reaction: 40, stagger: 40, onHitMana: 2, weather: 100,
  debris: 40, chain: 30, sense: 12, ...Object.fromEntries(resist.map(key => [key, 30])) };
const integer = (value: number, min: number, max: number) => Number.isSafeInteger(value) && value >= min && value <= max;
const record = (v: any) => v !== null && typeof v === 'object' && !Array.isArray(v);
const unique = (list: string[], ok: (id: string) => boolean) =>
  Array.isArray(list) && list.length === new Set(list).size && list.every(id => typeof id === 'string' && ok(id));
const add = (list: string[], id: string) => { if (!list.includes(id)) list.push(id); };
const spentPoints = (g: Growth) => points.reduce((sum, key) => sum + g.stats[key], 0);
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map(row => [row.id, row]));

// 본편에 아직 없는 숲·폐가·절벽 등은 승급 보상으로도 얻는다.
const rewards: Record<number, string[]> = {
  2: ['ledger'], 4: ['needle-staff', 'spring-boots'], 5: ['shower-staff', 'folding-book', 'whetstone-gloves'],
  6: ['top-charm', 'hand-mirror', 'fall-charm'],
};
const sources: Record<string, string> = {
  'scribe-gloves': '마법 공방에서 마법 세 번 제작', 'stone-robe': '선돌 터 뒤 바위 손 샛길 조사',
  'dust-robe': '풀숲에서 추격 떨치기', 'plumb': '무너진 망루에서 기둥 둘 넘기기',
};
function source(item: Item) {
  const reward = Object.keys(rewards).find(k => rewards[+k].includes(item.id));
  if (reward) return reward + '서클 승급 보상';
  return (sources[item.id] || item.source) + (item.form ? ' 또는 해당 형태 10회 시전' : '');
}

function create(data: Data, workshopQuote?: (mats: Counts, need: Counts) => Price) {
  const items = byId(data.items), classes = byId(data.classes), branches = byId(data.branches);
  const spells = byId(data.spells), gear = byId(data.gear), techniques = byId(data.techniques);
  const cap = data.circles.length, maxXp10 = data.circles[cap - 1].xp * 10;
  const next = (g: Growth) => data.circles[g.circle]?.xp ?? 0;
  const budget = (circle: number) => data.circles.slice(0, circle).reduce((n, row) => n + row.statPoints, 0);
  const path = (g: Growth) => g.branch || g.job!;
  const pass = (id: string) => branches.get(id) ?? classes.get(id);
  const staff = new Map(data.items.filter(i => i.form).map(i => [i.form, i.id]));
  const itemFor = new Map(data.gear.map(row => [row.element, row.id]));

  function fresh(legacyParts = false): Growth {
    return { v: 1, xp10: 0, circle: 1, legacyParts, stats: { hp: 0, mana: 0, cast: 0, mastery: 0 },
      job: null, branch: null, passed: [], lastBranch: {}, masters: [], usedClass: false, originOpen: false,
      learned: [...basic], bookSlots: [null, null, null, null], weatherSlot: null, returnSlots: {},
      techniques: [], active: null, progress: {}, gear: {}, equipped: {}, awake: null, spent: [] };
  }

  function allowed(g: Growth, spell: Spell) {
    if (spell.circle > g.circle || (spell.class && spell.class !== g.job) || (spell.branch && spell.branch !== g.branch)) return false;
    if (spell.access === 'item' && itemFor.get(spell.elements[0]) !== g.awake) return false;
    return spell.circle !== 9 || g.masters.includes(path(g));
  }
  function available(g: Growth) {
    const known = new Set(g.learned);
    return data.spells.filter(s => known.has(s.id) && allowed(g, s));
  }
  // 마법을 잊지 않는다. 잠겼던 주문이 돌아올 때 플레이어가 새로 채운 칸은 건드리지 않는다.
  function refresh(g: Growth) {
    const open = new Set<string>(), known = new Set(g.learned);
    for (const s of data.spells) {
      if (!allowed(g, s) || (g.circle === 1 && !basic.includes(s.id))) continue;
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
  function stats(g: Growth) {
    const values: Counts = { hp: 100 + 8 * g.stats.hp, mana: 100 + 6 * g.stats.mana,
      cast: 2 * g.stats.cast, mastery: 4 * g.stats.mastery, haste: 0 };
    const passives: string[] = [];
    let form: string | null = null;
    for (const id of Object.values(g.equipped)) {
      const item = items.get(id)!;
      if (item.form) form = item.form;
      if (item.passive) passives.push(id);
      for (const [key, pair] of Object.entries(item.stats)) {
        if (key === 'cost' && item.form) continue; // 해당 형태일 때만 15%를 따로 더한다
        values[key] = (values[key] || 0) + pair[0] + pair[1] * g.gear[id];
      }
    }
    for (const [key, limit] of Object.entries(caps)) values[key] = Math.min(values[key] || 0, limit);
    return Object.assign(values, { form, passives });
  }

  function quote(g: Growth, id: string, mats: Counts): Price | null {
    const need = data.upgrades[g.gear[id]] as Counts | undefined;
    if (!items.has(id) || !need) return null;
    if (workshopQuote) return workshopQuote(mats, need);
    const enough = Object.entries(need).every(([key, n]) => mats[key] >= n);
    return { need, pay: enough ? need : null, swap: 0 };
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
  function grantItem(g: Growth, id: string) {
    if (!items.has(id)) return;
    g.gear[id] ??= 0;
    // 승급 보상으로 먼저 얻은 지팡이도 시전·적중 카운터를 지운다.
    delete g.progress[id];
    delete g.progress['cast-' + id];
  }
  function promote(g: Growth, target?: string) {
    if (g.circle >= cap) return '마지막 서클에 도달했어요';
    if (g.xp10 < next(g) * 10) return '다음 시험까지 경험치가 더 필요해요';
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
    for (const id of rewards[g.circle] || []) grantItem(g, id);
    refresh(g);
    return '';
  }

  // 동시 적중은 한 사건의 n, 여러 차례 필요한 목표만 progress에 남긴다.
  const targets: Counts = { 'bolt-staff': 3, 'wall-staff': 3, 'quarry-gloves': 3, plumb: 2,
    'scribe-gloves': 3, 'frost-boots': 2, rime: 3, spark: 3, slipstream: 2 };
  for (const id of staff.values()) targets['cast-' + id] = 10;
  const finds = new Map(Object.entries({ valley: 'bank-boots', clearFire: 'ash-boots', counter: 'reed-boots',
    hidden: 'dust-robe', stream: 'wet-robe', mill: 'lamp-robe', hand: 'stone-robe' }));
  const loot = new Map(Object.entries({ giant: ['rock-boots', 'brace-charm'], 'isle-101': ['spare-charm'], 'isle-106': ['clear-charm'] }));
  function event(g: Growth, e: any) {
    if (!record(e) || typeof e.type !== 'string') return '알 수 없는 행동이에요';
    if (e.trial || e.practice || e.summon || e.observation) return '';
    const { type, id, n = 1 } = e;
    if (!integer(n, 0, maxXp10)) return '행동 수치가 올바르지 않아요';
    const grant = (key: string) => grantItem(g, key);
    const advance = (key: string, by = 1, counter = key) => {
      const tech = techniques.get(key);
      if (tech && (tech.circle > g.circle || g.techniques.includes(key) ||
        (tech.parent && !g.techniques.includes(tech.parent)))) return;
      if (!tech && (!items.has(key) || Object.hasOwn(g.gear, key))) return;
      const total = (g.progress[counter] || 0) + by;
      if (total < (targets[counter] || 1)) { if (total > 0) g.progress[counter] = total; return; }
      delete g.progress[counter];
      if (tech) add(g.techniques, key);
      else grant(key);
    };
    switch (type) {
      case 'kill':
        // 한 출현마다 필드 사망 또는 물레 승리에서 한 번만 보낸다. n은 보정 전 최대 체력.
        if (['mill-post', 'root', 'isle-049', 'summon'].includes(id) || !n) break;
        if (!integer(e.n, 1, maxXp10)) return '기본 체력이 필요해요';
        g.xp10 = Math.min(maxXp10, g.xp10 + (loot.has(id) ? 1500 : n));
        for (const key of loot.get(id) || []) grant(key);
        break;
      case 'gear': grant(id); break;
      case 'fell':
        advance('read-stone');
        if (id === 'ruin') advance('plumb', n);
        break;
      case 'chain': advance('aftershock'); break;
      case 'crush': advance('quarry-gloves', n); break;
      case 'crushMulti': advance('fall-line'); break;
      case 'wet': if (n >= 2) advance('rain-sign'); break;
      case 'freeze': if (id !== 'dry') advance('rime', n); advance('frost-boots', n); break;
      case 'hop': advance('spark'); grant('copper-boots'); break;
      case 'perfectHorn': advance('slipstream'); advance('sidestep'); break;
      case 'perfect': advance('sidestep'); break;
      case 'step': advance('last-breath'); break;
      case 'ruin': advance('plumb', n); break;
      case 'boltKill': advance('bolt-staff', n); break;
      case 'craft': advance('scribe-gloves', n); break;
      case 'block': advance('wall-staff', n); break;
      case 'hit':
        if ((id === 'blade' && n >= 2) || (['whirl', 'erupt', 'shower'].includes(id) && n >= 3)) grant(staff.get(id)!);
        break;
      case 'cast':
        if (staff.has(id)) advance(staff.get(id)!, 1, 'cast-' + staff.get(id));
        break;
      case 'castClass': if (g.job && g.job !== 'origin') g.usedClass = true; break;
      case 'spent': if (charms.includes(id) && g.equipped.charm === id) add(g.spent, id); break;
      case 'home': g.spent = []; break;
      default: if (finds.has(type)) grant(finds.get(type)!);
    }
    return '';
  }

  function apply(g: Growth, action: string, arg?: any, mats: Counts = {}): string {
    switch (action) {
      case 'event': return event(g, arg);
      case 'stat': {
        const { key, delta } = arg || {};
        if (!points.includes(key) || ![-1, 1].includes(delta)) return '스탯을 골라 주세요';
        if (delta > 0 && spentPoints(g) >= budget(g.circle)) return '남은 점수가 없어요';
        if (!integer(g.stats[key] + delta, 0, 8)) return '한 항목에 0~8점까지 나눌 수 있어요';
        g.stats[key] += delta;
        return '';
      }
      case 'reset': for (const key of points) g.stats[key] = 0; return '';
      case 'equip': {
        const item = items.get(arg);
        if (!item || !Object.hasOwn(g.gear, arg)) return '먼저 장비를 획득하세요';
        if (g.circle < item.circle) return item.circle + '서클부터 착용할 수 있어요';
        const old = g.equipped[item.slot];
        if (g.awake === old) g.awake = null;
        if (old === arg) delete g.equipped[item.slot];
        else g.equipped[item.slot] = arg;
        break;
      }
      case 'upgrade': {
        const price = quote(g, arg, mats);
        if (!price) return '소유한 장비만 3단계까지 강화할 수 있어요';
        if (!price.pay) return '강화 재료가 모자라요';
        for (const [key, n] of Object.entries(price.pay)) mats[key] -= n;
        g.gear[arg]++;
        return '';
      }
      case 'awake':
        if (!gear.has(arg) || !Object.values(g.equipped).includes(arg)) return '깃든 장비를 먼저 착용하세요';
        g.awake = g.awake === arg ? null : arg;
        break;
      case 'tech':
        if (!g.techniques.includes(arg)) return '아직 배우지 않은 특기예요';
        g.active = g.active === arg ? null : arg;
        return '';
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
        g.xp10 = (data.circles[arg]?.xp ?? data.circles[cap - 1].xp) * 10;
        while (g.circle < arg) {
          promote(g);
          if (g.circle === 3) choose(g, 'gravity-mage');
        }
        for (const item of data.items) g.gear[item.id] = 0;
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
    if (!record(raw) || raw.v !== 1 || !integer(raw.circle, 1, cap)) return null;
    const template = fresh();
    if (Object.keys(raw).some(key => !Object.hasOwn(template, key))) return null;
    const g: Growth = { ...raw, spent: raw.spent === undefined ? [] : raw.spent };
    if (![g.legacyParts, g.originOpen, g.usedClass].every(x => typeof x === 'boolean')) return null;
    if (!integer(g.xp10, data.circles[g.circle - 1].xp * 10, maxXp10)) return null;
    if (![g.stats, g.lastBranch, g.progress, g.gear, g.equipped, g.returnSlots].every(record)) return null;
    if (Object.keys(g.stats).length !== 4 || !points.every(k => integer(g.stats[k], 0, 8)) ||
        spentPoints(g) > budget(g.circle)) return null;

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

    for (const [id, rank] of Object.entries(g.gear)) {
      if (!items.has(id) || !integer(rank, 0, data.upgrades.length)) return null;
    }
    for (const [slot, id] of Object.entries(g.equipped)) {
      const item = items.get(id);
      if (!item || item.slot !== slot || !Object.hasOwn(g.gear, id) || item.circle > g.circle) return null;
    }
    if (g.awake !== null && (!gear.has(g.awake) || !Object.values(g.equipped).includes(g.awake))) return null;
    if (!unique(g.spent, id => charms.includes(id) && Object.hasOwn(g.gear, id))) return null;
    const ready = (id: string) => {
      const t = techniques.get(id);
      return !!t && t.circle <= g.circle && (!t.parent || g.techniques.includes(t.parent));
    };
    if (!unique(g.techniques, ready) || (g.active !== null && !g.techniques.includes(g.active))) return null;
    for (const [key, n] of Object.entries(g.progress)) {
      if (!Object.hasOwn(targets, key) || !integer(n, 1, targets[key] - 1)) return null;
      if (techniques.has(key) && (!ready(key) || g.techniques.includes(key))) return null;
      if (Object.hasOwn(g.gear, key.replace(/^cast-/, ''))) return null;
    }

    // 전직·장비 변경으로 잠긴 주문도 습득 이력에는 남아 있다.
    if (!unique(g.learned, id => {
      const s = spells.get(id);
      if (!s || s.circle > g.circle || (g.circle === 1 && !basic.includes(id))) return false;
      if (s.class && !g.passed.includes(s.class)) return false;
      if (s.branch && !g.passed.includes(s.branch)) return false;
      if (s.circle === 9 && !g.masters.includes(s.branch || s.class!)) return false;
      return s.access !== 'item' || Object.hasOwn(g.gear, itemFor.get(s.elements[0])!);
    }) || !basic.every(id => g.learned.includes(id))) return null;
    const open = new Set(available(g).map(s => s.id));
    if (!Array.isArray(g.bookSlots) || g.bookSlots.length !== 4 ||
        !unique(g.bookSlots.filter((s): s is string => s !== null), id => open.has(id))) return null;
    if (g.weatherSlot !== null && (!open.has(g.weatherSlot) || spells.get(g.weatherSlot)?.access !== 'weather')) return null;
    for (const [id, slot] of Object.entries(g.returnSlots)) {
      if (!g.learned.includes(id) || open.has(id) || !integer(slot, 0, 3)) return null;
    }
    return JSON.parse(JSON.stringify(g));
  }

  return { fresh, clean, apply, stats, available, next, source, quote };
}
const GrowthRules = { create };
export default GrowthRules;
