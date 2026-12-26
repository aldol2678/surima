/* 날씨의 규칙: 구역마다 정해지는 오늘의 날씨와 내일의 예보, 날씨가 바뀌는 차례(하늘 먼저, 땅 나중), 날씨마다 달라지는 배율, 바람, 가뭄의 들불.
 * 화면(DOM·three.js)도 물리 코어도 모른다. 구역의 이름만 받는다: 구역이 늘면 ZONES에 한 줄을 더하고, 자리를 구역으로 바꾸는 것은 부르는 쪽(field-view)이 한다.
 * 약속 둘: 날씨는 누구의 체력도 스스로 줄이지 않는다. 날씨는 맑음까지 다섯을 넘기지 않는다.
 * 길이는 m, 시간은 초, 각은 표에서만 도. 설명과 값의 출처는 docs/WEATHER.md
 */
export type Sky = 'clear' | 'rain' | 'drought' | 'gale' | 'cold';
export type Dir = { x: number; z: number };
type Row = { power: Record<string, number>; burn: number; wet: number; sight: number; chain: number };

/* ---------------- 값은 모두 이 표에 있다. 비의 불 0.7과 번개 1.5만 정해진 값이고, 나머지는 모두 제안값이다 (아직 정해지지 않았다) ---------------- */
const RAD = Math.PI / 180;
const T = {
  shift: { sky: 2, land: 2 },          // 하늘빛과 소리가 먼저 바뀌는 시간, 그다음 땅과 배율이 바뀌는 시간
  day: { out: 150 },                   // 마을 밖에서 이만큼 지내고 돌아오면 하루가 간다
  // power: 속성의 위력. 섞은 속성은 재료의 평균이고, 없는 속성은 그대로다. burn·wet: 불이 타고 물이 남는 시간. sight: 적이 알아채는 거리. chain: 번개가 옮아가는 수
  sky: {
    clear: { power: {}, burn: 1, wet: 1, sight: 1, chain: 3 },
    rain: { power: { fire: 0.7, lightning: 1.5 }, burn: 0.5, wet: 2, sight: 0.8, chain: 5 },
    drought: { power: { fire: 1.5, water: 0.7 }, burn: 2, wet: 0.5, sight: 1, chain: 0 },
    gale: { power: { wind: 1.5 }, burn: 1, wet: 0.8, sight: 1, chain: 3 },
    cold: { power: { ice: 1.5 }, burn: 0.8, wet: 1, sight: 0.9, chain: 3 },
  } as Record<Sky, Row>,
  rain: { wet: 0.6 },                  // 온종일 비가 오면 땅이 이만큼 젖는다. 소나기를 더해야 다 젖는다
  drought: { wood: 0.8 },              // 마른 나무가 버티는 힘
  // bend: 넘어지는 쪽이 바람 아래로 휘는 각(도)의 상한, smell: 바람 아래쪽에서 알아채는 거리, bolt·spore: 날아가는 것이 받는 가속(m/s²), walk: 등지고 걸을 때와 마주 걸을 때의 차이, push: 가벼운 적이 밀리는 빠르기(m/s)
  gale: { bend: 35, smell: 1.3, bolt: 9, spore: 2.4, walk: 0.08, push: { fox: 0.35, spore: 0.9 } as Record<string, number> },
  // hold: 언 것이 버티는 힘(금이 한 번에 두 단계), ice: 이만큼 젖은 땅이 언다, grip: 얼음 위에서 남는 발 붙임, foe: 얼음 위 적의 빠르기, freeze: 젖은 적이 어는 시간, thaw: 녹은 뒤 다시 얼지 않는 시간, chill: 녹고 나서 느린 시간과 빠르기, trip: 내달리다 얼음에서 넘어져 있는 시간
  // pool: 저절로 언 웅덩이의 크기(m)와 많기(0~1, 클수록 드물다)
  cold: { hold: 0.5, pool: { size: 8, rare: 0.7 }, ice: 0.35, grip: 0.16, foe: 0.8, freeze: 1.8, thaw: 5, chill: { t: 3, slow: 0.7 }, trip: 1.4 },
  // 가뭄의 들불: 둘레의 마른 풀로 번진다. most: 한꺼번에 타는 곳의 상한, step: 번지는 거리, every: 번지기까지, seeds: 한 곳이 옮기는 수, burn: 닿은 적이 타는 시간
  fire: { most: 24, r: 1.3, step: 2.3, every: 0.9, life: 3.6, seeds: 2, take: 0.62, burn: 1.2 },
};
const NAME: Record<Sky, string> = { clear: '맑음', rain: '비', drought: '가뭄', gale: '강풍', cold: '한파' };
const TELL: Record<Sky, string> = {
  clear: '모든 속성이 평소와 같다', rain: '번개가 세지고 불이 약해진다 · 땅이 물러져 기둥이 기운다', drought: '불이 세지고 풀에 옮겨붙는다 · 물이 약하다',
  gale: '바람 마법이 세진다 · 기둥이 바람 아래로 넘어진다', cold: '젖은 적이 얼고 돌이 쉽게 깨진다 · 언 땅은 미끄럽다',
};
const KINDS: Sky[] = ['clear', 'rain', 'drought', 'gale', 'cold'];
/* 구역마다 며칠 치 날씨를 담은 주머니. 다 꺼내면 다시 섞는다: 어느 날씨든 주머니가 도는 동안 꼭 온다. 비가 잦은 구역은 rain을 여러 번 적는다 */
const ZONES: Record<string, Sky[]> = {
  dusk: ['clear', 'rain', 'drought', 'gale', 'cold'],
  valley: ['clear', 'rain', 'rain', 'rain', 'rain', 'drought', 'gale', 'cold'], // 비 젖은 골짜기: 여드레에 나흘이 비다. 비를 늘리는 것은 정해졌고(알돌), 절반은 제안값이다
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function hash(text: string) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return h >>> 0; }
const cell = (i: number, j: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function bag(zone: string, turn: number): Sky[] {
  const l = (ZONES[zone] || ZONES.dusk).slice(); for (let i = l.length - 1; i > 0; i--) { const j = hash(`${zone}/${turn}/${i}`) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  if (turn === 0) { const i = l.indexOf('clear'); if (i > 0) [l[0], l[i]] = [l[i], l[0]]; } // 첫날은 맑다
  return l;
}
/** 이 구역의 day번째 날씨. 같은 구역, 같은 날이면 언제나 같다. 주머니가 바뀌는 날에 같은 날씨가 이어지지 않는다 */
function today(zone: string, day: number): Sky {
  day = Math.max(0, Math.floor(day)); const n = (ZONES[zone] || ZONES.dusk).length, turn = Math.floor(day / n), at = day % n, l = bag(zone, turn);
  if (turn > 0 && n > 2 && l[0] === bag(zone, turn - 1)[n - 1]) [l[0], l[1]] = [l[1], l[0]]; return l[at];
}
/** 그날 바람이 불어 가는 쪽 */
function windOf(zone: string, day: number): Dir { const a = hash(`wind/${zone}/${day}`) / 4294967296 * Math.PI * 2; return { x: Math.sin(a), z: Math.cos(a) }; }
/** 오늘부터 n일의 날씨 */
const forecast = (zone: string, day: number, n: number) => Array.from({ length: n }, (_, i) => today(zone, day + i));
/** 섞인 원소들의 위력 */
const powerOf = (sky: Sky, els: string[]) => els.length ? els.reduce((s, e) => s + (T.sky[sky].power[e] ?? 1), 0) / els.length : 1;
/** a쪽을 b쪽으로 most(라디안)까지만 돌린다 */
function turnTo(a: Dir, b: Dir, most: number): Dir { const from = Math.atan2(a.x, a.z), d = Math.atan2(Math.sin(Math.atan2(b.x, b.z) - from), Math.cos(Math.atan2(b.x, b.z) - from)), t = from + clamp(d, -most, most); return { x: Math.sin(t), z: Math.cos(t) }; }

export type Flame = { x: number; z: number; t: number; seeds: number; next: number };
export type Changed = { type: 'sky' | 'land'; sky: Sky };

/** zone: 주인공이 선 구역. dry: 불이 옮겨붙을 마른 풀밭인가, pools: 물이 고였다가 얼 수 있는 자리인가 */
function createWeather(o: { zone: string; day?: number; random?: () => number; dry?: (x: number, z: number) => boolean; pools?: (x: number, z: number) => boolean }) {
  const random = o.random || Math.random, dry = o.dry || (() => true), pools = o.pools || (() => true), events: Changed[] = [], flames: Flame[] = [];
  let zone = o.zone, day = Math.max(0, Math.floor(o.day || 0)), held: Sky | null = null, out = 0, sky: Sky = today(zone, day), was: Sky = sky, land: Sky = sky, t = 99, wind = windOf(zone, day), clock = 0;
  const turned = () => smooth((t - T.shift.sky) / T.shift.land);
  /** 하늘과 소리에 이 날씨가 든 정도 0~1 */
  const inSky = (k: Sky) => { const a = smooth(t / T.shift.sky); return (k === sky ? a : 0) + (k === was ? 1 - a : 0); };
  /** 땅과 배율에 이 날씨가 든 정도 0~1. 하늘이 다 바뀐 다음에 바뀐다 */
  const onLand = (k: Sky) => { const a = turned(); return (k === sky ? a : 0) + (k === was ? 1 - a : 0); };
  const blend = (f: (k: Sky) => number) => { const a = turned(); return a >= 1 ? f(sky) : a <= 0 ? f(was) : f(was) * (1 - a) + f(sky) * a; };
  function aim(now?: boolean) {
    const k = held || today(zone, day); wind = windOf(zone, day); if (k === sky && !now) return;
    if (now) { was = sky = land = k; t = 99; return; } was = turned() >= 0.5 ? sky : was; sky = k; t = 0; events.push({ type: 'sky', sky });
  }
  /** 구역이 바뀌면 그 구역의 하늘로 바뀐다 */
  function enter(z: string) { if (z === zone) return; zone = z; aim(); }
  /** 하루가 간다 */
  function pass() { day++; out = 0; aim(); return day; }
  /** 마을로 돌아왔다. 밖에서 넉넉히 지냈으면 하루가 간다 */
  function home() { if (out < T.day.out) return false; pass(); return true; }
  /** 시험과 그림에서만 쓴다: 날씨를 붙들어 둔다. null이면 달력으로 돌아간다 */
  function hold(k: Sky | null, now = true) { held = k; aim(now); }

  /* ---------------- 배율 ---------------- */
  const power = (els: string[]) => blend(k => powerOf(k, els)), rate = (key: 'burn' | 'wet' | 'sight') => blend(k => T.sky[k][key]);
  const now = (): Sky => turned() >= 0.5 ? sky : was;
  const chain = () => T.sky[now()].chain;
  const gale = () => onLand('gale');
  /** 적이 알아채는 거리의 배율. (x, z)는 적의 자리, hero는 주인공의 자리: 바람 아래에 있는 적은 냄새를 맡는다 */
  function sight(x: number, z: number, hero: Dir) { const g = gale(), s = rate('sight'); if (g <= 0) return s; const dx = x - hero.x, dz = z - hero.z, l = Math.hypot(dx, dz) || 1; return s * ((dx * wind.x + dz * wind.z) / l > 0.5 ? 1 + (T.gale.smell - 1) * g : 1); }
  /** 뜻을 두고 넘긴 것: 넘긴 쪽에서 바람 아래로 35도까지 휜다 */
  const bend = (d: Dir): Dir => { const g = gale(); return g > 0 ? turnTo(d, wind, T.gale.bend * RAD * g) : d; };
  /** 저절로 무너지는 것: 바람에 맡겨져, 바람 아래쪽에서 35도 안으로 넘어간다 */
  const drift = (d: Dir): Dir => { const g = gale(); if (g < 0.5) return d; const off = Math.acos(clamp(d.x * wind.x + d.z * wind.z, -1, 1)); return turnTo(wind, d, off / Math.PI * T.gale.bend * RAD); };
  /** 지금 부는 세기 0~1. 몇 초마다 거세졌다 잦아든다 */
  const gust = () => gale() * (0.65 + 0.35 * Math.sin(clock * 0.9) * Math.sin(clock * 0.37 + 1));
  /** 기둥이 버티는 힘 */
  const holds = (wood: boolean) => (wood ? 1 - (1 - T.drought.wood) * onLand('drought') : 1) * (1 - (1 - T.cold.hold) * onLand('cold'));
  /** 온종일 내린 비로 젖은 정도, 땅이 언 정도, 땅이 마르는 빠르기 */
  const damp = () => T.rain.wet * onLand('rain'), frost = () => onLand('cold'), dries = () => 1 / rate('wet');
  /** 한파에 저절로 언 웅덩이 0~1. 자리는 날마다 같다 */
  function pool(x: number, z: number) {
    const k = frost(); if (k <= 0 || !pools(x, z)) return 0; const C = T.cold.pool, u = x / C.size, v = z / C.size, i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j), g = (p: number, q: number) => cell(i + p, j + q);
    return k * smooth(((g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b - C.rare) / 0.1);
  }
  /** 땅에 든 날씨를 숫자 하나로: 맑은 땅은 0이다 */
  const mark = () => Math.round((onLand('rain') + 2 * onLand('drought') + 4 * onLand('gale') + 8 * onLand('cold')) * 1000);
  const pours = () => now() === 'rain';

  /* ---------------- 가뭄의 들불 ---------------- */
  const free = (x: number, z: number) => dry(x, z) && !flames.some(f => Math.hypot(f.x - x, f.z - z) < T.fire.r);
  /** 불이 (x, z)에 떨어졌다. 가뭄이고 마른 풀이면 옮겨붙는다 */
  function ignite(x: number, z: number, seeds = T.fire.seeds) { if (now() !== 'drought' || flames.length >= T.fire.most || !free(x, z)) return false; flames.push({ x, z, t: 0, seeds, next: T.fire.every * (0.7 + 0.6 * random()) }); return true; }
  function douse(x: number, z: number, r: number) { let n = 0; for (let i = flames.length - 1; i >= 0; i--) if (Math.hypot(flames[i].x - x, flames[i].z - z) < r + T.fire.r) { flames.splice(i, 1); n++; } return n; }
  const ablaze = (x: number, z: number, r = 0) => flames.some(f => Math.hypot(f.x - x, f.z - z) < T.fire.r + r);
  function spread(dt: number) {
    for (let i = flames.length - 1; i >= 0; i--) {
      const f = flames[i]; f.t += dt; if (f.t > T.fire.life) { flames.splice(i, 1); continue; }
      if (f.seeds > 0 && f.t > f.next) { f.seeds--; f.next += T.fire.every; if (random() < T.fire.take) { const a = random() * Math.PI * 2, d = T.fire.step * (0.85 + 0.4 * random()); ignite(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d); } }
    }
  }
  /** outside: 마을 밖에 있는가 */
  function step(dt: number, outside: boolean) { clock += dt; if (outside) out += dt; const a = t < T.shift.sky + T.shift.land / 2; t += dt; if (a && turned() >= 0.5 && land !== sky) { land = sky; events.push({ type: 'land', sky }); } spread(dt); }

  return { step, enter, pass, home, hold, power, rate, chain, sight, bend, drift, gust, gale, holds, damp, frost, dries, pool, mark, pours, inSky, onLand, ignite, douse, ablaze, forecast: (n: number) => held ? [held, ...forecast(zone, day + 1, n - 1)] : forecast(zone, day, n), events, flames, get wind() { return wind; }, get now() { return now(); }, get sky() { return sky; }, get day() { return day; }, get zone() { return zone; }, get out() { return out; } };
}

const WeatherRules = { T, KINDS, NAME, TELL, ZONES, today, windOf, forecast, powerOf, turnTo, createWeather };
export type Weather = ReturnType<typeof createWeather>;
export default WeatherRules;
