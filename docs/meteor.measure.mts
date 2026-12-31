/* 유성이 떨어지는 4초 동안 우두머리가 규칙대로 움직이면 피해가 얼마나 들어가는가. node docs/meteor.measure.mts
 * 시험이 아니라 재기다. 우두머리마다 열 번: 싸움이 한창일 때 몸 한가운데를 겨눠 끝까지 모아 쏘고, 떨어질 때까지 아무것도 붙들지 않는다.
 * 주인공은 두 가지로 움직인다. stand: 쏜 자리에 서 있는다. round: 우두머리를 보며 옆으로 돈다(걸음 그대로, 공격을 피하며 싸울 때).
 * 곧장 물러나면 우두머리가 싸움을 그만두고 돌아가 버려 잴 것이 없다.
 * 피해는 체력이 준 만큼이 아니라 판정이 준 값(감쇠와 거리)을 적고, 배율(늪왕 정면 0.76 따위)은 따로 적는다. */
import B from './invasion.bot.js';
import { enter, VP } from './meteor.bots.mts';
const WHO = [['giant', '이끼거인'], ['lord', '제방의 늪왕'], ['ancient', '나이테 기어가는 고목']] as const;

/** 한 페이지에서 다섯 번을 이어 쏜다. 한 번마다 구덩이를 메우고 체력을 채우고, 싸움은 끊지 않는다. half: 앞의 다섯 번(0)인가 뒤의 다섯 번(1)인가 */
async function five(b: any, url: string, who: string, way: string, half: number) {
  const p = await B.open(b, url, { vp: VP, fieldOnly: true }); await enter(p, who, 101 + half * 37);
  const r = await p.evaluate(({ way, half }: { way: string; half: number }) => {
    const f = boss(), R = InvasionRules.KINDS[f.kind].radius, all: any[] = []; f.max = f.hp = 1e5;
    // 우두머리에게서 9~18 m. n이 바뀌면 다른 쪽으로 간다: 나무나 담이 겨눔을 막으면 옆으로 비켜 선다
    const near = (i: number, n: number) => { const d = 9 + (i * 3 % 10), a = Math.atan2(player.pos.x - f.x, player.pos.z - f.z) + (n ? 0.7 : (i % 3 - 1) * 0.5); at(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d); };
    for (let i = half * 5; i < half * 5 + 5; i++) {
      // 싸움이 끊겼으면 다시 붙고, 쏘는 때는 번마다 다르게(1~7초 싸운 뒤)
E.fill(); V.field.shots.length = 0; for (let n = 0; n < 900 && (f.act === 'back' || f.act === 'idle' || f.act === 'notice'); n++) { if (n % 60 === 0) near(i, n / 60); V.field.sense.hit(f, player.pos); step(1); }
      near(i, 0); step(60 + i * 41 % 360); f.hp = 1e5; let miss = 9; for (let n = 0; n < 9 && miss > R + 0.6; n++) { if (n) near(i, n); __T.aim(f.x, F.landBase(f.x, f.z) + 1.2, f.z); __frame(); const q = V.spot(loadout[0]); miss = Math.hypot(q.x - f.x, q.z - f.z); }
      const s = fire(f.x, f.z, 1, 1.2), from = [f.x, f.z], me = [player.pos.x, player.pos.z], start = f.act; let far = 0, was = f.hp, weak = 1, spot = [f.x, f.z], act = f.act;
      const each = () => { if (way === 'round') { player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); keys.KeyD = true; } was = f.hp; weak = V.weak(f, 'lava'); act = f.act; far = Math.max(far, Math.hypot(f.x - from[0], f.z - from[1])); spot = [f.x, f.z]; };
      const hit = fall(each); keys.KeyD = false; all.push({ i, off: Math.hypot(spot[0] - hit.x, spot[1] - hit.z), got: (was - f.hp) / weak, weak, far, start, act, R, aim: Math.hypot(s[0] - from[0], s[1] - from[1]), walked: Math.hypot(player.pos.x - me[0], player.pos.z - me[1]) }); step(20);
    } return all;
  }, { way, half });
  await p.context().close(); return r;
}

(async () => {
  const s = await B.serve({ fieldOnly: true }), jobs: any[] = [], out: Record<string, any[]> = {};
  for (const [who] of WHO) for (const way of ['stand', 'round']) for (const half of [0, 1]) jobs.push([who, way, half]);
  const lane = async () => { const b = await B.launch(); for (let j; (j = jobs.shift());) { const [who, way, i] = j; try { for (const x of await five(b, s.url, who, way, i)) (out[who + ' ' + way] ||= [])[x.i] = x; } catch (e: any) { console.log('실패 ' + j + ' ' + String(e.message).slice(0, 200)); } } await b.close(); };
  await Promise.all([lane(), lane()]); s.close();
  for (const [who, name] of WHO) for (const way of ['stand', 'round']) {
    const l = (out[who + ' ' + way] || []).filter(Boolean), g = l.map(x => x.got).sort((a, b) => a - b), mean = g.reduce((a, b) => a + b, 0) / g.length;
    console.log(`${name} · ${way === 'round' ? '돌며' : '서서'} (${l.length}번): 평균 ${mean.toFixed(0)}, 가장 적게 ${g[0].toFixed(0)}, 가장 많이 ${g.at(-1)!.toFixed(0)}, 빗나감 ${g.filter(x => x < 1).length}번`);
    console.log('   ' + l.map(x => `${x.got.toFixed(0)}(${x.off.toFixed(1)} m, ${x.start}→${x.act}${x.weak !== 1 ? ' ×' + x.weak : ''})`).join('  ')); console.log(`   겨눈 자리와 몸의 거리 ${Math.max(...l.map(x => x.aim)).toFixed(2)} m 이하, 주인공이 4초 동안 움직인 거리 ${(l.reduce((a, x) => a + x.walked, 0) / l.length).toFixed(1)} m`);
  }
})();
