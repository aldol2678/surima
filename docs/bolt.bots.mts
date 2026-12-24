/* 번개의 세기를 불탄·바위·지형 싸움과 견준다: node docs/bolt.bots.mts [판 수] [무리]   판이 적으면 크게 흔들린다. 무리: 기본(여섯 마리) · 단단(뿔멧 다섯과 여우) · 거인(이끼거인 하나) · 숫자(그만큼 섞어서)
 * rain.bots.mts와 같은 터, 같은 씨앗, 같은 무리에서 봇이 한 가지 방법만 써서 싸운다. 재는 것은 마력 1에 준 피해다.
 *   지형·불탄·바위: rain.bots.mts의 봇 그대로
 *   번개 화살: 마른 날. 0.75초마다 한 발, 가장 가까운 적에게
 *   비 속의 번개 화살: 싸움 내내 비가 오는 곳에서 (비에 든 마력은 세지 않는다. 가장 센 경우를 본다). 옮아갈 적이 가장 많은 적을 고른다
 *   낙뢰: 마른 날. 쉴 때마다 한 번, 적이 가장 모인 자리에
 *   폭풍: 소나기를 직접 쓰고(마력을 센다) 그 안에서 낙뢰와 번개 화살을 쓴다
 * 봇은 0.25초마다 한 번 생각하고, 조준이 0.35 m 안에서 흔들리고, 가까이 붙은 적에게서 같은 코드로 물러난다. 쓰러지지 않게 체력은 채운다.
 * 봇의 값은 사람의 값이 아니다. 재미도 재지 않는다.
 * SKY=all을 앞에 붙이면 다섯 날씨에서 일곱 구성(지형·불탄·물·바람·바위·얼음·번개 화살)이 같은 무리를 쓰러뜨리는 시간을 잰다. 로드맵 F5의 조건: 네 날씨에서 가장 빠른 구성이 적어도 셋으로 갈린다
 * TRY는 BoltRules.T의 값을 바꿔 본다. 예: TRY='{"rain":{"power":1.3}}' */
import B from './invasion.bot.js';
const N = +(process.argv[2] || 12), PACK = process.argv[3] || '기본', MIX = ['horn', 'fox', 'fox', 'horn', 'spore', 'fox', 'horn', 'spore', 'fox', 'horn', 'fox', 'spore'], GROUPS: Record<string, string[]> = { 기본: MIX.slice(0, 6), 단단: ['horn', 'horn', 'horn', 'horn', 'horn', 'fox'], 거인: ['giant'] }, FOES = GROUPS[PACK] || MIX.slice(0, +PACK), TRY = JSON.parse(process.env.TRY || '{}'); // TRY: 값을 바꿔 보는 손잡이. 예: TRY='{"spells":{"stone":{"mana":8}}}'

const play = (p, kind: string, seed: number, sky = '') => p.evaluate(([kind, seed, FOES, TRY, sky]) => {
  window.F = FieldRules; window.V = FieldView; canvas.requestPointerLock = () => {}; __seed(seed * 7919 + 13); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  const merge = (a: any, b: any) => { for (const k in b) if (b[k] && typeof b[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; }; merge(BoltRules.T, TRY); const BT = BoltRules.T; const K = InvasionRules.KINDS, T = RainRules.T, rnd = Math.random, C = F.MARKS.trial, jig = () => (rnd() + rnd() - 1) * 0.35; __T.frames(5); player.pos.set(C.x, 1.7, C.z - 9); player.vel.set(0, 0, 0);
  if (sky) V.air.hold(sky);
  if (kind === 'ice') { const s = shopSave(); for (const m of CR.MATS) s.mats[m] = 40; CR.make(s, CR.recipe('ice', 'bolt'), '', true); CR.equip(s, 0, s.spells[s.spells.length - 1].id); syncLoadout(); }
  // 여섯째 무리를 여섯 마리로 늘리고 모두 싸우게 한다: 다른 무리의 적을 옮겨 온다
  const pick: any[] = []; for (const k of FOES) { const f = run.foes.find(f => f.kind === k && !pick.includes(f)); if (f) pick.push(f); } for (const f of run.foes) if (!pick.includes(f)) V.dropFoe(f.id); run.foes = pick;
  pick.forEach((f, i) => { const a = i / pick.length * 6.283 + rnd(); f.x = C.x + Math.sin(a) * 5; f.z = C.z + 3 + Math.cos(a) * 5; f.hx = f.tx = C.x; f.hz = f.tz = C.z; }); __T.frames(30);
  const total = pick.reduce((n, f) => n + f.hp, 0), n = { mana: 0, rain: 0, stone: 0, push: 0, shot: 0, fell: 0, t: 0, crush: 0, under: 0, first: 0, bolt: 0, thunder: 0, hops: 0, most: 0 }; const world = V.world.crush; V.world.crush = (list) => { const hit = world(list); list.forEach(([id], i) => { if (hit[i] > 0) { const f = run.foes.find(f => f.id === id); n.crush += Math.min(hit[i], Math.max(0, f.hp)); n.under++; } }); return hit; }; const wound = run.wound; run.wound = (f, d, cause, ...more) => { const hp = Math.max(0, f.hp), r = wound.call(run, f, d, cause, ...more); if (cause === 'crush') n.crush += hp - Math.max(0, f.hp); return r; }; let think = 0, was = mana, run2: number[] | null = null;
  const live = () => run.foes.filter(f => !f.dead), left = () => live().reduce((s, f) => s + Math.max(0, f.hp), 0), ahead = (f, t) => { const d = Math.hypot(player.pos.x - f.x, player.pos.z - f.z) || 1, go = Math.min(Math.max(0, d - 1.6), K[f.kind].speed * 0.7 * Math.max(0, t - 0.4)); return { x: f.x + (player.pos.x - f.x) / d * go, z: f.z + (player.pos.z - f.z) / d * go }; };
  const look = (x, z) => { const P = player.pos, a = x + jig(), b = z + jig(), l = Math.hypot(a - P.x, b - P.z) || 1; player.yaw = Math.atan2(P.x - a, P.z - b); return { x: P.x, z: P.z, ux: (a - P.x) / l, uz: (b - P.z) / l, px: a, pz: b }; };
  const cast = (spell, k) => { const R = V.rain; if (R.why(spell, mana, k)) return false; mana -= R.cast(spell, k); n.mana += T.spells[spell].mana; n[spell]++; return true; };
  // 기둥이 그쪽으로 넘어가면 덮칠 적의 체력
  const worth = (q, x, z, t) => { let s = 0; for (const f of live()) { const p = ahead(f, t), a = (p.x - q.x) * x + (p.z - q.z) * z, b = Math.abs((p.x - q.x) * z - (p.z - q.z) * x); if (a > 1.2 && a < q.h + q.w && b < q.w + K[f.kind].radius * 0.7) s += Math.min(f.hp, 90 * T.wreck.crush); } return s; };
  const terrain = () => {
    const R = V.rain, P = player.pos, fs = live(); if (R.casting || !fs.length) return;
    if (!(R.rest.push > 0) && mana >= 9) { let best: any = null, top = Math.min(50, left() * 0.5); for (const q of R.pillars) { if (q.state !== 'stand' || q.due || !(q.soft > 0.4 || q.a > 0.05) || Math.hypot(q.x - P.x, q.z - P.z) > 14) continue; for (const f of fs) { const g = ahead(f, 2.4), d = Math.hypot(g.x - q.x, g.z - q.z); if (d < 1.4 || d > q.h) continue; const w = worth(q, (g.x - q.x) / d, (g.z - q.z) / d, 2.4); if (w > top) { top = w; best = [q, g]; } } } if (best) { const k = look(best[1].x, best[1].z), g = R.aimPush(k); if (g.pillar === best[0] && cast('push', k)) return; } }
    const mid = fs.reduce((m, f) => [m[0] + f.x / fs.length, m[1] + f.z / fs.length], [0, 0]);
    if (!(R.rest.rain > 0) && mana >= 25) { if (cast('rain', look((mid[0] + P.x) / 2, (mid[1] + P.z) / 2))) return; }
    if (!(R.rest.stone > 0) && mana >= 21) { let best: any = null, top = Math.min(50, left() * 0.5); for (const f of fs) { const g = ahead(f, 2.8), dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz) || 1; for (const back of [2, 3]) { const x = g.x - dx / d * back, z = g.z - dz / d * back; if (d < back + 1.5 || R.softAt(x, z) < 0.6 || Math.hypot(x - P.x, z - P.z) > 15 || !R.room(x, z)) continue; const w = worth({ x, z, h: 4, w: 0.66 }, dx / d, dz / d, 2.8); if (w > top) { top = w; best = [x, z]; } } } if (best) cast('stone', look(best[0], best[1])); }
  };
  let hold = 0; const shoot = (slot) => { // 1초마다 한 발, 꽉 채워 쏜다
    const P = player.pos, f = live().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (!f) return; const t = Math.hypot(f.x - P.x, f.z - P.z) / 46; __T.aim(f.x + (f.vx || 0) * t + jig(), f.y + K[f.kind].height * 0.5, f.z + (f.vz || 0) * t + jig()); __T.look(); charging = false; charge = 0; const m = mana; pickCraft(slot); release(1); if (mana < m) { n.mana += m - mana; n.shot++; } };
  // 번개: 겨눈 채로 외우고(0.4초), 다 외운 순간에 겨눈 적이 맞는다
  let mark: any = null; const point = (x, y, z) => { for (let i = 0; i < 2; i++) { const A = V.boltAim(), a = x - A.o.x, b = y - A.o.y, c = z - A.o.z; player.yaw = Math.atan2(-a, -c); player.pitch = Math.atan2(b, Math.hypot(a, c)); } };
  const chainOf = (f) => V.bolt.planBolt({ from: { x: player.pos.x, y: 1.5, z: player.pos.z }, o: { x: player.pos.x, y: 1.5, z: player.pos.z }, d: (() => { const m = BoltRules.mid(f), a = m.x - player.pos.x, b = m.y - 1.5, c = m.z - player.pos.z, l = Math.hypot(a, b, c) || 1; return { x: a / l, y: b / l, z: c / l }; })(), end: BoltRules.mid(f) });
  const arrow = (smart) => {
    const P = player.pos, fs = live(); if (V.bolt.casting || V.rain.casting || mana < BT.spells.bolt.mana || !fs.length) return false; V.bolt.target(V.boltAim());
    const far = (f) => Math.hypot(f.x - P.x, f.z - P.z), f = fs.slice().sort((a, b) => smart ? (chainOf(b).hops.length - chainOf(a).hops.length) || far(a) - far(b) : far(a) - far(b))[0];
    mark = { f, jx: jig(), jy: jig() * 0.5, jz: jig() }; mana -= V.bolt.cast('bolt'); n.mana += BT.spells.bolt.mana; n.bolt++; return true;
  };
  const strike = () => {
    const P = player.pos, fs = live(), S = BT.spells.thunder; if (V.bolt.casting || V.rain.casting || V.bolt.rest.thunder > 0 || mana < S.mana || !fs.length) return false; const lead = S.cast + BT.thunder.lead;
    let best: any = null, top = -1; for (const f of fs) { const g = ahead(f, lead), s = fs.reduce((m, q) => { const h = ahead(q, lead); return m + (Math.hypot(h.x - g.x, h.z - g.z) < BT.thunder.r ? Math.min(q.hp, BT.thunder.damage) : 0); }, 0); if (s > top && Math.hypot(g.x - P.x, g.z - P.z) < S.reach) { top = s; best = g; } }
    if (!best) return false; mana -= V.bolt.cast('thunder', look(best.x, best.z)); n.mana += S.mana; n.thunder++; return true;
  };
  const storm = () => { const P = player.pos, fs = live(), R = V.rain; if (R.casting || V.bolt.casting || !fs.length) return; const mid = fs.reduce((m, f) => [m[0] + f.x / fs.length, m[1] + f.z / fs.length], [0, 0]); if (!(R.rest.rain > 0) && !R.rains.length && mana >= 20 && cast('rain', look((mid[0] + P.x) / 2, (mid[1] + P.z) / 2))) return; if (!strike()) arrow(true); };
  const h0 = left(); V.rain.log.length = 0;
  for (let i = 0; i < 60 * 150 && live().length; i++) {
    if (kind === 'wet' || kind === 'wetbolt') { const r = V.rain.rains[0]; if (!r) V.rain.rains.push({ x: C.x, z: C.z, t: T.rain.lead }); else if (r.t > T.rain.lead + 5) r.t = T.rain.lead; }
    V.field.hp = 100; const P = player.pos, fs = live(), near = fs.reduce((m, f) => Math.min(m, Math.hypot(f.x - P.x, f.z - P.z)), 99);
    if (run2 && (near > 9 || Math.hypot(run2[0] - P.x, run2[1] - P.z) < 1)) run2 = null;
    if (!run2 && near < 4) { let low = 1e9; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = C.x + Math.sin(a) * 9, z = C.z + Math.cos(a) * 9, c = fs.reduce((s, f) => s + 8 / (Math.hypot(f.x - x, f.z - z) + 1), 0) + (Math.hypot(x - P.x, z - P.z) < 5 ? 9 : 0); if (c < low) { low = c; run2 = [x, z]; } } }
    if (run2) __T.walk(run2[0] - P.x, run2[1] - P.z); else __T.walk(0, 0);
    if ((think -= 1 / 60) <= 0) { think = 0.25; if (kind === 'terrain') terrain(); else if (kind === 'thunder') strike(); else if (kind === 'storm') { if ((hold += 0.25) >= 0.75 && !V.bolt.casting) { hold = 0; storm(); } } else if (kind === 'bolt' || kind === 'wetbolt') { if ((hold += 0.25) >= 0.75) { hold = 0; arrow(kind === 'wetbolt' || !!sky); } } else if ((hold += 0.25) >= 1) { hold = 0; shoot(kind === 'rock' ? 3 : kind === 'wind' ? 2 : kind === 'water' ? 1 : 0); } }
    if (V.bolt.casting && V.bolt.casting.spell === 'bolt' && mark && !mark.f.dead) { const m = BoltRules.mid(mark.f); point(m.x + mark.jx, m.y + mark.jy, m.z + mark.jz); } __frame(); n.t = (i + 1) / 60; if (n.mana <= 80) n.first = h0 - left();
  }
  const dealt = h0 - left(); return { ...n, dealt, total: h0, won: !live().length, per: dealt / Math.max(1, n.mana), hops: V.bolt.stats.hops, hits: V.bolt.stats.hits, fell: V.rain.log.length, off: Math.max(0, ...V.rain.log.map(l => l.off)), shown: Math.min(9, ...V.rain.log.map(l => l.shown)) };
}, [kind, seed, FOES, TRY, sky] as any);

const KINDS = ['terrain', 'shoot', 'rock', 'bolt', 'wetbolt', 'thunder', 'storm'], NAMES = ['지형만', '불탄만', '바위만', '번개 화살 (마른 날)', '비 속의 번개 화살', '낙뢰만 (마른 날)', '폭풍 (비+낙뢰+화살)'];
async function skies() {
  const SKIES = { clear: '맑음', rain: '비', drought: '가뭄', gale: '강풍', cold: '한파' }, WAYS = { terrain: '지형', shoot: '불탄', water: '물', wind: '바람', rock: '바위', ice: '얼음', bolt: '번개 화살' }, KS = Object.keys(WAYS), s = await B.serve(), out: Record<string, any[]> = {}, list: [string, string, number][] = [];
  for (let i = 0; i < N; i++) for (const sky in SKIES) for (const k of KS) { out[sky + k] = []; list.push([sky, k, i + 1]); }
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const p = await B.open(b, s.url, {}); out[t[0] + t[1]][t[2] - 1] = await play(p, t[1], t[2], t[0]); await p.context().close(); } await b.close(); }; await Promise.all([lane(), lane(), lane(), lane()]); s.close();
  const mean = (l: any[], f: string) => l.reduce((n, r) => n + +r[f], 0) / l.length, table = (title: string, v: (l: any[]) => number, d: number, low: boolean) => { console.log(`\n${title}\n\n| 날씨 | ${Object.values(WAYS).join(' | ')} | 가장 나은 구성 |\n| --- | ${KS.map(() => '---:').join(' | ')} | --- |`); for (const sky in SKIES) { const l = KS.map(k => v(out[sky + k])), top = low ? Math.min(...l) : Math.max(...l); console.log(`| ${SKIES[sky]} | ${l.map(x => x === top ? `**${x.toFixed(d)}**` : x.toFixed(d)).join(' | ')} | ${WAYS[KS[l.indexOf(top)]]} |`); } };
  console.log(`무리 ${PACK}: 적 ${FOES.length}마리, 같은 씨앗 ${N}판씩`); table('걸린 시간(초)', l => mean(l, 't'), 1, true); table('마력 1에 준 피해', l => mean(l, 'dealt') / mean(l, 'mana'), 2, false); table('다 쓰러뜨린 판', l => l.filter(r => r.won).length, 0, false);
  // 판을 다시 뽑아도(2000번) 같은 구성이 가장 빠른가
  let q = 1; const draw = () => (q = q * 48271 % 2147483647) / 2147483647; console.log('\n판을 다시 뽑았을 때 가장 빠른 구성'); for (const sky in SKIES) { const won: Record<string, number> = {}; for (let r = 0; r < 2000; r++) { const at = Array.from({ length: N }, () => Math.floor(draw() * N)), l = KS.map(k => at.reduce((n, i) => n + out[sky + k][i].t, 0)), w = WAYS[KS[l.indexOf(Math.min(...l))]]; won[w] = (won[w] || 0) + 1; } console.log(`- ${SKIES[sky]}: ${Object.entries(won).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / 20).toFixed(0)}%`).join(', ')}`); }
}
if (process.env.SKY) skies(); else (async () => {
  const s = await B.serve(), out: Record<string, any[]> = {}, list: [string, number][] = []; for (const k of KINDS) out[k] = []; for (let i = 0; i < N; i++) for (const k of KINDS) list.push([k, i + 1]);
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const p = await B.open(b, s.url, {}); out[t[0]][t[1] - 1] = await play(p, t[0], t[1]); if (process.env.LOUD) console.log(t.join(), JSON.stringify(out[t[0]][t[1] - 1])); await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close();
  const mean = (k: string, f: string) => out[k].reduce((n, r) => n + +r[f], 0) / N, row = (t: string, f: string, d = 1) => console.log(`| ${t} | ${KINDS.map(k => mean(k, f).toFixed(d)).join(' | ')} |`), all = (k: string) => mean(k, 'dealt') / mean(k, 'mana');
  console.log(`무리 ${PACK}: 적 ${FOES.length}마리, 체력 합 ${mean('terrain', 'total').toFixed(0)}, 같은 씨앗 ${N}판씩${Object.keys(TRY).length ? ', 바꾼 값 ' + JSON.stringify(TRY) : ''}\n\n| | ${NAMES.join(' | ')} |\n| --- | ${KINDS.map(() => '---:').join(' | ')} |\n| **마력 1에 준 피해** | ${KINDS.map(k => `**${all(k).toFixed(2)}**`).join(' | ')} |`);
  console.log(`| 불탄의 몇 배 | ${KINDS.map(k => (all(k) / all('shoot')).toFixed(2)).join(' | ')} |`);
  row('처음 마력 80으로 준 피해', 'first'); row('쓴 마력', 'mana'); row('준 피해', 'dealt'); row('걸린 시간(초)', 't'); console.log(`| 다 쓰러뜨린 판 | ${KINDS.map(k => out[k].filter(r => r.won).length + '/' + N).join(' | ')} |`); row('번개 화살', 'bolt'); row('낙뢰', 'thunder'); row('번개가 맞은 수', 'hits'); row('그 가운데 옮아간 수', 'hops'); row('비', 'rain'); row('쏜 수', 'shot'); row('넘어간 기둥', 'fell');
  let q = 1; const draw = () => (q = q * 48271 % 2147483647) / 2147483647, sum = (k: string, f: string, at: number[]) => at.reduce((n, i) => n + out[k][i][f], 0), span = (k: string) => { const l = Array.from({ length: 2000 }, () => { const at = Array.from({ length: N }, () => Math.floor(draw() * N)), per = (j: string) => sum(j, 'dealt', at) / sum(j, 'mana', at); return per(k) / per('shoot'); }).sort((a, b) => a - b); return `${l[100].toFixed(2)}~${l[1899].toFixed(2)}`; };
  console.log(`\n불탄의 몇 배인지가 흔들리는 폭(90%): ${KINDS.filter(k => k !== 'shoot').map((k) => NAMES[KINDS.indexOf(k)] + ' ' + span(k)).join(', ')}`);
})();
