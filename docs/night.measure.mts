/* 바닥 없는 밤이 도는 4.5초 동안 규칙대로 움직이는 적에게 피해가 얼마나 들어가고, 잡몹이 얼마나 빨리 끌려오는가. node docs/night.measure.mts [who]
 * 시험이 아니라 재기다. 우두머리는 유성(meteor.measure.mts)과 같은 방법으로 열 번씩: 싸움이 한창일 때 몸 한가운데를 겨눠 끝까지 모아 쏘고, 끝날 때까지 아무것도 붙들지 않는다.
 * 주인공은 두 가지로 움직인다. stand: 쏜 자리에 서 있는다. round: 우두머리를 보며 옆으로 돈다. 피해는 배율(늪왕 정면, 고목의 뿌리)을 뺀 값이다.
 * 잡몹은 가운데에서 3·6·9·12·13.5 m에 놓고, 끌림이 시작되는 1초부터 2.5 m 안에 들 때까지의 시간을 잰다. 그 1초 동안 스스로 걸어 다니므로 끌리기 시작한 자리(from)를 함께 적는다.
 * 이 주문이 준 피해만 센다. 무너지던 돌에 깔린 피해는 뺀다. */
import B from './invasion.bot.js';
import { enter, VP } from './meteor.bots.mts';
/** 이 주문이 적 하나에게 준 피해(배율을 뺀 값)만 차례대로 적는 귀 */
const listen = (p: any) => p.evaluate(() => { const w = window as any, hurt = run.hurt, weak = V.weak; let m = 1; w.took = []; w.mark = null; V.weak = (f: any, ...a: any[]) => { const v = weak(f, ...a); if (f === w.mark) m = v; return v; }; run.hurt = (...a: any[]) => { const was = w.mark?.hp; const n = hurt(...a); if (w.mark && w.mark.hp < was) w.took.push((was - w.mark.hp) / m); return n; }; });
const WHO = [['giant', '이끼거인'], ['lord', '제방의 늪왕'], ['ancient', '나이테 기어가는 고목']] as const, only1 = process.argv[2] || '';

async function five(b: any, url: string, who: string, way: string, half: number) {
  const p = await B.open(b, url, { vp: VP, fieldOnly: true }); await enter(p, who, 101 + half * 37, 's155'); await listen(p);
  const r = await p.evaluate(({ way, half }: { way: string; half: number }) => {
    const f = boss(), R = InvasionRules.KINDS[f.kind].radius, all: any[] = []; f.max = f.hp = 1e5;
    const near = (i: number, n: number) => { const d = 9 + (i * 3 % 10), a = Math.atan2(player.pos.x - f.x, player.pos.z - f.z) + (n ? 0.7 : (i % 3 - 1) * 0.5); at(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d); };
    for (let i = half * 5; i < half * 5 + 5; i++) {
      E.fill(); V.field.shots.length = 0; for (let n = 0; n < 900 && (f.act === 'back' || f.act === 'idle' || f.act === 'notice'); n++) { if (n % 60 === 0) near(i, n / 60); V.field.sense.hit(f, player.pos); step(1); }
      near(i, 0); step(60 + i * 41 % 360); f.hp = 1e5; let miss = 9; for (let n = 0; n < 9 && miss > R + 0.6; n++) { if (n) near(i, n); __T.aim(f.x, F.landBase(f.x, f.z) + 1.2, f.z); __frame(); const q = V.spot(loadout[0]); miss = Math.hypot(q.x - f.x, q.z - f.z); }
      const s = fire(f.x, f.z, 1, 1.2) as [number, number], w = window as any; let hold = 0, burst = 0, pulled = 0; const offs: number[] = []; log.length = w.clock = w.took.length = 0; w.mark = f;
      for (let n = 0; n < 330 && log.length < 6; n++) { if (way === 'round') { player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); keys.KeyD = true; } const k = log.length, at0 = Math.hypot(f.x - s[0], f.z - s[1]); step(1); pulled = Math.max(pulled, Math.hypot(f.kx, f.kz)); if (log.length > k) { offs.push(at0); const got = w.took.splice(0).reduce((a: number, b: number) => a + b, 0); if (log.length < 6) hold += got; else burst = got; } }
      keys.KeyD = false; all.push({ i, hold, burst, offs, pulled, n: log.length, act: f.act }); step(40);
    } return all;
  }, { way, half });
  await p.context().close(); return r;
}
async function mobs(b: any, url: string) {
  const p = await B.open(b, url, { vp: VP, fieldOnly: true }); await enter(p, '', 11, 's155'); await listen(p);
  const r = await p.evaluate(() => {
    const out: any[] = [], all = V.field.packs.flatMap((q: any) => q.foes).filter((f: any) => !f.dead && InvasionRules.KINDS[f.kind].firm !== 0), kinds = [...new Set(all.map((f: any) => f.kind))] as string[]; for (const kind of kinds) {
      const f = all.find((f: any) => f.kind === kind); run.foes.length = 0; run.foes.push(f); for (const d of [3, 6, 9, 12, 13.5]) {
        E.fill(); at(-22, 180); __T.frames(3); const s = fire(-22, 196) as [number, number], a = d * 2; pin(f, s[0] + Math.sin(a) * d, s[1] + Math.cos(a) * d); f.hp = f.max = 5000; const w = window as any; log.length = w.clock = w.took.length = 0; w.mark = f; let when = -1, from = 0, end = 0; for (let n = 0; n < 330 && log.length < 6; n++) { end = Math.hypot(f.x - s[0], f.z - s[1]); if (!from && w.clock > 0.99) from = end; if (when < 0 && end < 2.5 && w.clock > 1) when = Math.max(0, w.clock - 1); step(1); } out.push([kind, InvasionRules.KINDS[kind].firm ?? (InvasionRules.KINDS[kind].hp > 100 ? 0.35 : 1), d, from, when, end, w.took.reduce((a: number, b: number) => a + b, 0)]); at(0, 20); __T.frames(30);
      } } return out;
  }); await p.context().close(); return r;
}

(async () => {
  const s = await B.serve({ fieldOnly: true }), jobs: any[] = [], out: Record<string, any[]> = {}; let small: any[] = [];
  if (!only1 || only1 === 'mobs') jobs.push(['mobs']); for (const [who] of WHO) if (!only1 || only1 === who) for (const way of ['stand', 'round']) for (const half of [0, 1]) jobs.push([who, way, half]);
  const lane = async () => { const b = await B.launch(); for (let j; (j = jobs.shift());) { const [who, way, i] = j; try { if (who === 'mobs') small = await mobs(b, s.url); else for (const x of await five(b, s.url, who, way, i)) (out[who + ' ' + way] ||= [])[x.i] = x; } catch (e: any) { console.log('실패 ' + j + ' ' + String(e.message).slice(0, 300)); } } await b.close(); };
  await Promise.all([lane(), lane()]); s.close();
  for (const kind of new Set(small.map(q => q[0]))) { const l = small.filter(q => q[0] === kind); console.log(`${kind} (밀림 ${l[0][1]}): ` + l.map(q => `${q[3].toFixed(1)} m → ${q[4] >= 0 ? q[4].toFixed(2) + '초' : '끌리지 않음'}, 피해 ${q[6].toFixed(0)}`).join(' · ')); }
  const line = (l: number[]) => { const g = [...l].sort((a, b) => a - b); return `평균 ${(g.reduce((a, b) => a + b, 0) / g.length).toFixed(0)} (${g[0]!.toFixed(0)}~${g.at(-1)!.toFixed(0)})`; };
  for (const [who, name] of WHO) for (const way of ['stand', 'round']) { const l = (out[who + ' ' + way] || []).filter(Boolean); if (l.length) console.log(`${name} · ${way === 'round' ? '돌며' : '서서'} (${l.length}번): 합계 ${line(l.map(x => x.hold + x.burst))}, 지속 ${line(l.map(x => x.hold))}, 방출 ${line(l.map(x => x.burst))}, 방출 때 가운데에서 ${Math.max(...l.map(x => x.offs.at(-1))).toFixed(1)} m 이하, 끌림 ${Math.max(...l.map(x => x.pulled)).toFixed(1)} m/s\n   ` + l.map(x => (x.hold + x.burst).toFixed(0)).join('  ')); }
})();
