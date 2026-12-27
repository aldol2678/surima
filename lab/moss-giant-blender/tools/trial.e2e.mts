/* 시험판을 실제로 열어 확인한다: node lab/moss-giant-blender/tools/trial.e2e.mts [그림 폴더]
   1. 걸어가 등장을 보고, 주문만으로 쓰러뜨려, 승리 장면이 끝나고 앉을 때까지 한 판. 두 거인의 판이 똑같아야 한다
   2. 손가락으로 단추를 누른다: 장면 도중 전환, 다시, 바로 이기기. 단추가 다른 단추를 덮지 않아야 한다
   3. 본편의 저장은 그대로여야 한다 */
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import B from '../../../docs/invasion.bot.js';
import { buildTrial } from './trial.mts';
declare const FieldView: any, FieldRules: any, giantTrial: any, player: any, mana: number, enterField: any, leaveInvasion: any, physReady: any, __T: any, __frame: any, __seed: any, __draw: any, gfx: any;
let charging: any, charge: any, playing: any, selectSpell: any, castSpell: any, camera: any;
const dir = process.argv[2], html = buildTrial(), KEEP = { 'wizard-sandbox:journey:v1': '본편의 진행', 'wizard-sandbox:giant:v1': '본편의 거인', 'wizard-sandbox:gfx:touch:v1': '{"v":1,"preset":"low"}' };
const server = http.createServer((q, r) => { if (q.url!.startsWith('/music')) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(q.url === '/' ? '<body></body>' : html); }); await new Promise<void>((ok) => server.listen(0, ok));
const root = `http://127.0.0.1:${(server.address() as any).port}/`, browser = await B.launch();

async function fight(blender: boolean, mix: boolean) {
  const p: any = await B.open(browser, root + 'trial.html', { vp: { width: 390, height: 844 }, touch: true, gfx: { v: 1, preset: 'low' }, fieldOnly: true });
  await p.evaluate((blender: boolean) => { const w = window as any; __seed(11); enterField(); if (giantTrial.now !== blender) giantTrial.swap(); FieldView.air.hold('clear'); __T.frames(5); w.log = { acts: [], swaps: 0, casts: 0, hurt: 0, from: Math.hypot(FieldView.field.boss.x - player.pos.x, FieldView.field.boss.z - player.pos.z), frames: 0 }; w.rest = 0; }, blender);
  let out: any = null;
  for (let k = 0; k < 60 && !out; k++) out = await p.evaluate((mix: boolean) => { const w = window as any, V = FieldView, L = w.log, S = giantTrial;
    for (let i = 0; i < 300; i++, L.frames++) {
      const d = V.field, f = d.boss || d.rested; if (!f) throw Error('거인이 없다'); const act = d.scene ? '장면:' + d.scene.kind : f.act + (f.act === 'windup' ? ':' + f.move : ''); if (L.acts[L.acts.length - 1] !== act) L.acts.push(act);
      if (d.rested && !d.scene) return { ...L, act: f.act, foes: V.field.stats.boss, open: FieldRules.world.open, now: S.now };
      if (mix && L.frames % 240 === 239) { S.swap(); L.swaps++; }
      __T.walk(0, 0); if (d.phase !== 'play') throw Error('쓰러졌다'); if (d.hp < 100) { L.hurt += 100 - d.hp; d.hp = 100; } // 봇은 피하지 않는다. 다친 만큼 적고 채운다
      if (!d.scene) { const x = f.x - player.pos.x, z = f.z - player.pos.z, l = Math.hypot(x, z), t = l / 46; __T.aim(f.x, FieldRules.groundY(f.x, f.z) + 1.6 + 1.25 * t * t, f.z);
        if (l > 12) __T.walk(x, z); w.rest -= 1 / 60; if (f.act !== 'idle' && l < 22 && w.rest <= 0) { if (!charging) { selectSpell(0); charging = true; charge = 0; } else if (charge >= 0.5) { __T.look(); charging = false; castSpell(0, charge); charge = 0; w.rest = 0.35; L.casts++; } } } else { charging = false; charge = 0; }
      __frame();
    } return null; }, mix);
  assert.ok(out, '5분 안에 끝나지 않았다 ' + JSON.stringify(await p.evaluate(() => [(window as any).log, FieldView.field.boss && FieldView.field.boss.hp])));
  assert.deepEqual(p.logs, []); await p.context().close(); return out;
}
async function hands(name: string, width: number, height: number) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true }), p: any = await context.newPage(), bad: string[] = []; p.on('pageerror', (e: Error) => bad.push(e.message)); p.setDefaultTimeout(60000);
  const until = async (what: string, f: () => any) => { for (let i = 0; i < 300; i++) { if (await p.evaluate(f)) return; await p.waitForTimeout(100); } throw Error(name + ': ' + what); }, shot = async (n: string) => { if (dir) await p.screenshot({ path: path.join(dir, `trial-${name}-${n}.png`) }); };
  const clear = async () => assert.deepEqual(await p.evaluate(() => { const box = (e: Element) => e.getBoundingClientRect(), mine = [...document.querySelectorAll('#giant-trial button')].map(box), out: string[] = []; for (const e of document.querySelectorAll('#joystick, .tc-btn, #craftbar *, #btn-jump, #field-map, #den-stat, #touch-controls button')) { const b = box(e); if (b.width && getComputedStyle(e).visibility !== 'hidden' && mine.some((m) => m.width && m.left < b.right - 1 && m.right > b.left + 1 && m.top < b.bottom - 1 && m.bottom > b.top + 1)) out.push(e.id || e.className); } const m = mine.filter((m) => m.width); if (m.some((m) => m.left < 0 || m.right > innerWidth || m.top < 0 || m.bottom > innerHeight)) out.push('화면 밖'); return out; }), [], name + ': 단추가 겹친다');
  await p.goto(root); await p.evaluate((k: any) => { for (const n in k) localStorage.setItem(n, k[n]); }, KEEP); await p.goto(root + 'trial.html'); await until('준비', () => typeof physReady !== 'undefined' && physReady); await p.tap('#field-btn'); await until('들판', () => FieldView.on && playing); await p.waitForTimeout(800);
  const first = await p.evaluate(() => ({ preset: gfx.preset, now: giantTrial.now, idle: FieldView.field.boss.act })); assert.deepEqual(first, { preset: 'low', now: true, idle: 'idle' }); await p.tap('[data-do=more]'); await until('펼침', () => document.querySelector('#giant-trial.open')); await clear(); await shot('start');
  const worn = () => p.evaluate(() => { const V = FieldView, b = V.set.beasts, v: any = [...V.views.values()].find((v: any) => v.f.kind === 'giant'); return (v ? v.slot : V.set.free.giant[0]).map((i: number) => b.getGeometryIdAt(i)).join(); }), a = await worn(); await p.tap('[data-do=swap]'); await until('전환', () => !giantTrial.now); const c = await worn(); assert.notEqual(a, c); await p.tap('[data-do=swap]'); await until('되돌림', () => giantTrial.now); assert.equal(await worn(), a);
  await p.tap('[data-do=win]'); await until('승리 장면', () => FieldView.field.scene && FieldView.field.scene.kind === 'bow' && FieldView.field.scene.t > 1.2); await p.tap('[data-do=swap]'); await until('장면 중 전환', () => !giantTrial.now); assert.equal(await p.evaluate(() => !!FieldView.field.scene), true, '단추가 장면을 건너뛰었다'); await shot('win');
  await until('앉음', () => !FieldView.field.scene && FieldView.field.rested); await p.tap('[data-do=again]'); await until('다시', () => FieldView.on && playing && FieldView.field.boss && FieldView.field.boss.act === 'idle' && !FieldView.field.rested); assert.equal(await worn(), c, '다시 시작해도 고른 거인이 남는다');
  await p.goto(root); assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), KEEP, '본편의 저장'); assert.deepEqual(bad, []); await context.close(); console.log(`확인  ${name}: 단추, 장면 중 전환, 겹침 없음, 본편 저장 그대로`);
}
try {
  const [now, blender, mix] = await Promise.all([fight(false, false), fight(true, false), fight(true, true)]), rules = ({ swaps, now, ...o }: any) => o; assert.deepEqual(rules(blender), rules(now)); assert.deepEqual(rules(mix), rules(now)); assert.ok(mix.swaps > 5); assert.equal(now.act, 'rest'); assert.equal(now.foes, 1); assert.equal(now.open, true);
  console.log(`확인  ${now.from.toFixed(0)} m 밖에서 걸어가 승리까지 ${(now.frames / 60).toFixed(0)}초, 주문 ${now.casts}번. 지금 거인·블렌더 거인·도중에 ${mix.swaps}번 바꾼 판이 똑같다\n      ${now.acts.join(' → ')}\n      봇이 다친 만큼 채운 체력 ${Math.round(now.hurt)}`);
  for (const [n, w, h] of [['390x844', 390, 844], ['320x568', 320, 568], ['740x360', 740, 360]] as const) await hands(n, w, h);
} finally { await browser.close(); server.close(); }
