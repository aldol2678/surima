/* 회오리와 내 주변 주문은 끝까지 맞았을 때의 합이 마법책의 '완전 충전 피해'와 맞는가 (docs/audit-20270101.md의 3-01)
   NODE_PATH="$(npm root -g)" node docs/whirl-damage.e2e.mts     GAME=<다른 index.html>을 주면 그 판을 잰다 (고치기 전 판은 실패해야 한다)
   이끼거인을 제자리에 묶고 9 m 앞에서 완전 충전으로 한 번 쏜다. 직접 피해와 불이 붙어 주는 피해를 따로 센다.
   불폭풍은 둘을 더한 값을, 나머지는 직접 피해를 마법책과 견준다 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import B from './invasion.bot.js';
declare const castSlot: any; // 본체의 이름. 이 시험만 쓴다
const html = readFileSync(process.env.GAME || new URL('../index.html', import.meta.url), 'utf8');
const server = createServer((_, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); });
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const browser = await B.launch(), p: any = await B.open(browser, 'http://127.0.0.1:' + (server.address() as any).port + '/', { fieldOnly: true });
const rows = await p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __T.prepareCircle(9); __seed(13); enterField(); locked = playing = started = true;
  document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); for (let i = 0; i < 5; i++) __frame();
  JourneyRules.skip(Journey.save());
  const V = FieldView, field = V.field, rules = GrowthRules.create(Growth.data, Growth.eq.data), must = (e: any) => { if (e) throw Error(e); }, out: any[] = [];
  V.air.hold('clear');
  const boss = run.foes.find((f: any) => f.kind === 'giant'), x = boss.x, z = boss.z; for (const q of field.packs) for (const f of q.foes) if (f !== boss) f.dead = true; run.foes.length = 0; run.foes.push(boss);
  for (const s of Growth.data.spells.filter((s: any) => s.damage && s.access !== 'mentor' && s.access !== 'item' && (s.form === 'whirl' || s.form === 'self') || ['s001', 's151'].includes(s.id))) {
    const g = rules.fresh(); g.xp10 = 160000;
    for (let c = 2; c <= 9; c++) { must(rules.apply(g, 'promote')); if (c === 3 && s.class !== 'origin') { must(rules.apply(g, 'job', s.class || 'gravity-mage')); rules.apply(g, 'event', { type: 'castClass' }); } }
    if (s.branch && g.branch !== s.branch) must(rules.apply(g, 'job', s.branch));
    if (s.circle === 9) must(rules.apply(g, 'master'));
    must(rules.apply(g, 'slot', { slot: 0, id: s.id }));
    shopSave().growth = g; field.inVillage = true; Growth.tick(1000); syncLoadout(); field.inVillage = false; __T.frames(90); run.zones.length = 0; field.shots.length = 0;
    const pin = () => {
      Object.assign(boss, { x, z, vx: 0, vz: 0, kx: 0, ky: 0, kz: 0, dead: false, act: 'rest', t: 0, stun: 0, wet: 0, chill: 0, frozen: 0, exposed: 0 });
      player.pos.set(x, V.low(x, z - 9) + 1.7, z - 9); player.vel.set(0, 0, 0); field.hp = field.maxHp(); field.calm = 0;
    };
    pickCraft(0); mana = 100; craftRest = 0; pin(); __T.aim(x, boss.y + 2, z); __T.look(); boss.hp = boss.max = 1e6;
    boss.burn = boss.tick = 0; let fire = 0; const wound = run.wound; run.wound = function (f: any, n: number, cause: string, ...more: any[]) { const was = f.hp, r = wound.call(this, f, n, cause, ...more); if (cause === 'burn') fire += was - f.hp; return r; };
    const plan = loadout[0]; castSlot(1); let last = 0, hp = 1e6;
    for (let t = 0; t < 9; t += 1 / 30) { pin(); __frame(1000 / 30); if (boss.hp < hp) { hp = boss.hp; last = t; } }
    run.wound = wound; const hit = 1e6 - hp - fire, sum = s.id === 's014' ? hit + fire : hit;
    out.push({ id: s.id, 이름: s.name, 서클: s.circle, 마력: s.mana, 형태: plan.form, 표시: s.damage, 직접: Math.round(hit), 불: Math.round(fire), 배: +(sum / s.damage).toFixed(2), 끝: +last.toFixed(1) });
  }
  return out;
});
for (const r of rows) console.log('  ' + JSON.stringify(r));
const bad: string[] = [];
const check = (ok: boolean, say: string) => { if (!ok) bad.push(say); };
check(rows.length === 14, '주문 수 ' + rows.length);
for (const r of rows) check(r.배 > 0.85 && r.배 < 1.15, r.이름 + ' ' + r.배 + '배');
const storm = rows.find((r: any) => r.id === 's014'); check(Math.abs(storm.직접 + storm.불 - 46) <= 4, '불폭풍의 합 ' + (storm.직접 + storm.불)); // 46쯤 (알돌, 2027-01-02)
check(!p.logs.length, p.logs.join('\n')); await browser.close(); server.close();
if (bad.length) { console.log('실패\n  ' + bad.join('\n  ')); process.exitCode = 1; } else console.log('통과 회오리와 내 주변 주문의 합이 마법책의 피해와 맞는다');
