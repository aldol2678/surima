/* 지형 싸움과 직접 사격을 견준다: node docs/rain.bots.mts [판 수] [무리]   판이 적으면 크게 흔들린다. 견줄 때는 48판 넘게 돌린다. 무리: 기본(여섯 마리) · 단단(뿔멧 다섯과 여우) · 거인(이끼거인 하나) · 숫자(그만큼 섞어서)
 * 실제 게임 페이지의 기둥 터에서 봇 둘이 같은 무리를 상대한다. 재는 것은 마력 1에 준 피해다 (로드맵 F3의 조건: 1.5~2.5배).
 *   사격: 첫 자리의 불탄을 꽉 채워 가장 가까운 적에게 쏜다. 적의 빠르기만큼 앞을 겨눈다
 *   비 속 사격: 같은 불탄을, 싸움 내내 비가 오는 곳에서 쏜다 (비에 든 마력은 세지 않는다)
 *   지형: 비 → 돌기둥 → 등 떠밀기만 쓴다. 비에 든 마력도 센다
 * 둘 다 0.25초마다 한 번 생각하고, 조준이 0.35 m 안에서 흔들리고, 가까이 붙은 적에게서 같은 코드로 물러난다. 쓰러지지 않게 체력은 채운다.
 * 봇의 값은 사람의 값이 아니다. 재미도 재지 않는다. */
import B from './invasion.bot.js';
const N = +(process.argv[2] || 12), PACK = process.argv[3] || '기본', MIX = ['horn', 'fox', 'fox', 'horn', 'spore', 'fox', 'horn', 'spore', 'fox', 'horn', 'fox', 'spore'], GROUPS: Record<string, string[]> = { 기본: MIX.slice(0, 6), 단단: ['horn', 'horn', 'horn', 'horn', 'horn', 'fox'], 거인: ['giant'] }, FOES = GROUPS[PACK] || MIX.slice(0, +PACK), TRY = JSON.parse(process.env.TRY || '{}'); // TRY: 값을 바꿔 보는 손잡이. 예: TRY='{"spells":{"stone":{"mana":8}}}'

const play = (p, kind: string, seed: number) => p.evaluate(([kind, seed, FOES, TRY]) => {
  window.F = FieldRules; window.V = FieldView; canvas.requestPointerLock = () => {}; __seed(seed * 7919 + 13); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  const merge = (a: any, b: any) => { for (const k in b) if (b[k] && typeof b[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; }; merge(RainRules.T, TRY); const K = InvasionRules.KINDS, T = RainRules.T, rnd = Math.random, C = F.MARKS.trial, jig = () => (rnd() + rnd() - 1) * 0.35; __T.frames(5); player.pos.set(C.x, 1.7, C.z - 9); player.vel.set(0, 0, 0);
  // 여섯째 무리를 여섯 마리로 늘리고 모두 싸우게 한다: 다른 무리의 적을 옮겨 온다
  const pick: any[] = []; for (const k of FOES) { const f = run.foes.find(f => f.kind === k && !pick.includes(f)); if (f) pick.push(f); } for (const f of run.foes) if (!pick.includes(f)) V.dropFoe(f.id); run.foes = pick;
  pick.forEach((f, i) => { const a = i / pick.length * 6.283 + rnd(); f.x = C.x + Math.sin(a) * 5; f.z = C.z + 3 + Math.cos(a) * 5; f.hx = f.tx = C.x; f.hz = f.tz = C.z; }); __T.frames(30);
  const total = pick.reduce((n, f) => n + f.hp, 0), n = { mana: 0, rain: 0, stone: 0, push: 0, shot: 0, fell: 0, t: 0, crush: 0, under: 0, first: 0 }; const world = V.world.crush; V.world.crush = (list) => { const hit = world(list); list.forEach(([id], i) => { if (hit[i] > 0) { const f = run.foes.find(f => f.id === id); n.crush += Math.min(hit[i], Math.max(0, f.hp)); n.under++; } }); return hit; }; const wound = run.wound; run.wound = (f, d, cause, ...more) => { const hp = Math.max(0, f.hp), r = wound.call(run, f, d, cause, ...more); if (cause === 'crush') n.crush += hp - Math.max(0, f.hp); return r; }; let think = 0, was = mana, run2: number[] | null = null;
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
  const h0 = left(); V.rain.log.length = 0;
  for (let i = 0; i < 60 * 150 && live().length; i++) {
    if (kind === 'wet') { const r = V.rain.rains[0]; if (!r) V.rain.rains.push({ x: C.x, z: C.z, t: T.rain.lead }); else if (r.t > T.rain.lead + 5) r.t = T.rain.lead; }
    V.field.hp = 100; const P = player.pos, fs = live(), near = fs.reduce((m, f) => Math.min(m, Math.hypot(f.x - P.x, f.z - P.z)), 99);
    if (run2 && (near > 9 || Math.hypot(run2[0] - P.x, run2[1] - P.z) < 1)) run2 = null;
    if (!run2 && near < 4) { let low = 1e9; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = C.x + Math.sin(a) * 9, z = C.z + Math.cos(a) * 9, c = fs.reduce((s, f) => s + 8 / (Math.hypot(f.x - x, f.z - z) + 1), 0) + (Math.hypot(x - P.x, z - P.z) < 5 ? 9 : 0); if (c < low) { low = c; run2 = [x, z]; } } }
    if (run2) __T.walk(run2[0] - P.x, run2[1] - P.z); else __T.walk(0, 0);
    if ((think -= 1 / 60) <= 0) { think = 0.25; if (kind === 'terrain') terrain(); else if ((hold += 0.25) >= 1) { hold = 0; shoot(kind === 'rock' ? 3 : 0); } } __frame(); n.t = (i + 1) / 60; if (n.mana <= 80) n.first = h0 - left();
  }
  const dealt = h0 - left(); return { ...n, dealt, total: h0, won: !live().length, per: dealt / Math.max(1, n.mana), fell: V.rain.log.length, off: Math.max(0, ...V.rain.log.map(l => l.off)), shown: Math.min(9, ...V.rain.log.map(l => l.shown)) };
}, [kind, seed, FOES, TRY] as any);

(async () => {
  const s = await B.serve(), out: Record<string, any[]> = { terrain: [], shoot: [], wet: [], rock: [] }, list: [string, number][] = []; for (let i = 0; i < N; i++) for (const k of ['terrain', 'shoot', 'wet', 'rock']) list.push([k, i + 1]);
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const p = await B.open(b, s.url, {}); out[t[0]][t[1] - 1] = await play(p, t[0], t[1]); if (process.env.LOUD) console.log(t.join(), JSON.stringify(out[t[0]][t[1] - 1])); await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close();
  const KINDS = ['terrain', 'shoot', 'wet', 'rock'], mean = (k: string, f: string) => out[k].reduce((n, r) => n + +r[f], 0) / N, row = (t: string, f: string, d = 1) => console.log(`| ${t} | ${KINDS.map(k => mean(k, f).toFixed(d)).join(' | ')} |`), all = (k: string) => mean(k, 'dealt') / mean(k, 'mana');
  console.log(`무리 ${PACK}: 적 ${FOES.length}마리, 체력 합 ${mean('terrain', 'total').toFixed(0)}, 같은 씨앗 ${N}판씩\n\n| | 지형만 | 불탄만 | 비 속의 불탄 | 바위만 |\n| --- | ---: | ---: | ---: | ---: |\n| **마력 1에 준 피해** | ${KINDS.map(k => `**${all(k).toFixed(2)}**`).join(' | ')} |`);
  row('처음 마력 80으로 준 피해', 'first'); row('쓴 마력', 'mana'); row('준 피해', 'dealt'); row('그 가운데 깔린 피해', 'crush'); row('깔린 횟수', 'under'); row('걸린 시간(초)', 't'); console.log(`| 다 쓰러뜨린 판 | ${KINDS.map(k => out[k].filter(r => r.won).length + '/' + N).join(' | ')} |`); row('비', 'rain'); row('돌기둥', 'stone'); row('떠밀기', 'push'); row('쏜 수', 'shot'); row('넘어간 기둥', 'fell');
  // 판마다 다시 뽑아(2000번) 배율이 얼마나 흔들리는지 본다. 90%가 드는 폭. 지형과 견줄 쪽의 같은 씨앗을 함께 뽑는다
  let q = 1; const draw = () => (q = q * 48271 % 2147483647) / 2147483647, sum = (k: string, f: string, at: number[]) => at.reduce((n, i) => n + out[k][i][f], 0), span = (k: string) => { const l = Array.from({ length: 2000 }, () => { const at = Array.from({ length: N }, () => Math.floor(draw() * N)), per = (j: string) => sum(j, 'dealt', at) / sum(j, 'mana', at); return per('terrain') / per(k); }).sort((a, b) => a - b); return `${l[100].toFixed(2)}~${l[1899].toFixed(2)}`; };
  console.log(`\n배율이 흔들리는 폭(90%): 불탄 ${span('shoot')}, 비 속의 불탄 ${span('wet')}, 바위 ${span('rock')}`);
  console.log(`\n지형 / 불탄 = ${(all('terrain') / all('shoot')).toFixed(2)}배, 지형 / 비 속의 불탄 = ${(all('terrain') / all('wet')).toFixed(2)}배, 지형 / 바위 = ${(all('terrain') / all('rock')).toFixed(2)}배. 미리 보인 시간의 최소 ${Math.min(...out.terrain.map(r => r.shown)).toFixed(2)}초, 어긋난 각의 최대 ${Math.max(...out.terrain.map(r => r.off)).toFixed(1)}도`);
})();
