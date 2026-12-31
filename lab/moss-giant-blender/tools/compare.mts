/* 지금 거인과 블렌더 거인을 본편의 같은 자리에서 번갈아 그린다: node lab/moss-giant-blender/tools/compare.mts [이름 일부]
   왼쪽이 지금, 오른쪽이 새것이다. 빛, 셰이더, 카메라, 자세, 부위의 행렬은 같다 */
import path from 'node:path';
import { stage, sheet, LAB } from './stage.mts';
/* 본편 페이지 안에만 있는 이름들 */
declare const __T: any, __frame: any, GiantView: any;
const only = process.argv[2] || '', img = (n: string) => path.join(LAB, 'img', n + '.jpg'), SQ = { width: 1000, height: 1000 };
const pairs = (p: any, shots: any[]) => p.evaluate((shots: any[]) => { const w = window as any; return shots.map(o => [false, true].map(now => { w.wear(now); return { name: (now ? '블렌더 · ' : '지금 · ') + o.name, png: w.shoot(o).png }; })); }, shots);
const YAWS: [string, number][] = [['앞', 0.42], ['해를 등진 앞', -0.7], ['뒤', 2.6]];
const jobs: Record<string, () => Promise<void>> = {
  async stand() { const { p, close } = await stage(SQ); await p.evaluate(() => (window as any).place(GiantView.STAND)); await sheet(p, await pairs(p, YAWS.map(([name, yaw]) => ({ name: '선 자세, ' + name, yaw, far: 13.4, y: 2.4, at: 3.15 }))), img('stand'), 800); await close(); },
  async sit() { const { p, close } = await stage(SQ); await p.evaluate(() => (window as any).rest()); await sheet(p, await pairs(p, YAWS.map(([name, yaw]) => ({ name: '앉은 자세, ' + name, yaw, far: 11, y: 2.4, at: 2.3 }))), img('sit'), 800); await close(); },
  async close() { const { p, close } = await stage(SQ); await p.evaluate(() => (window as any).place(GiantView.STAND)); await sheet(p, await pairs(p, [{ name: '얼굴과 가슴', yaw: 0.35, far: 6.6, y: 4.3, at: 4.1 }, { name: '옆', yaw: 0.95, far: 6.6, y: 4.3, at: 4 }]), img('close'), 800); await close(); },
  /* 싸우는 자세는 게임의 자세 함수가 정한 그대로 */
  async poses() { const { p, close } = await stage(SQ), rows: any[] = [];
    await p.evaluate(() => (window as any).place(GiantView.HEAP)); rows.push(...await pairs(p, [{ name: '웅크림 (등장 전)', yaw: 0.45, far: 10, y: 2, at: 1.6 }]));
    for (const [name, act, move, t] of [['내려치기 준비', 'windup', 'slam', 0.75], ['바위 던지기 준비', 'windup', 'throw', 0.9], ['비틀거림', 'stun', 'charge', 1.5]] as const) {
      await p.evaluate(([act, move, t]: any) => { const w = window as any, f = w.G.f; w.wear(false); f.rage = false; FieldView.field.hp = 100; if (!w.woke) { for (let i = 0; i < 400 && !FieldView.field.scene; i++) { if (f.act === 'idle') FieldView.field.sense.hit(f, player.pos); __frame(); } FieldView.field.scene.t = 1; FieldView.field.skip(); __T.frames(3); w.woke = 1; } Object.assign(f, { act, move, t, stun: 4.4, hold: false, cue: { first: false } }); f.face = Math.PI; __frame(); }, [act, move, t]);
      rows.push(...await pairs(p, [{ name, yaw: 0.45, far: 13.4, y: 2.4, at: 3 }]));
    } await sheet(p, rows, img('poses'), 640); await close(); },
  /* 폰 세로 화면 그대로 (HUD까지). 게임의 카메라가 잡은 그림이다 */
  async phone() { const { p, close } = await stage({ width: 390, height: 844 }, { touch: true, scale: 2, gfx: { v: 1, preset: 'mid' } }), row: any[] = [];
    await p.evaluate(() => { const w = window as any, f = w.G.f; w.wear(false); for (let i = 0; i < 400 && !FieldView.field.scene; i++) { if (f.act === 'idle') FieldView.field.sense.hit(f, player.pos); __frame(); } FieldView.field.scene.t = 1; FieldView.field.skip(); __T.frames(3); FieldView.field.hp = 100; player.pos.x = f.x + 3.2; player.pos.z = f.z - 9.5; for (let i = 0; i < 260; i++) { Object.assign(f, { act: 'rest', move: 'slam', t: 1.2, hold: false }); f.face = Math.PI - 0.32; FieldView.field.hp = 100; __T.aim(f.x + 0.9, 2.6, f.z); __frame(); } });
    await p.waitForTimeout(1500); // 암전과 이름표는 실제 시간으로 걷힌다
    for (const now of [false, true]) { await p.evaluate((now: boolean) => { (window as any).wear(now); renderer.render(scene, camera); }, now); row.push({ name: '', png: 'data:image/png;base64,' + (await p.screenshot()).toString('base64') }); } await sheet(p, [row], img('phone'), 780); await close(); },
};
await Promise.all(Object.entries(jobs).filter(([k]) => k.includes(only)).map(async ([k, f]) => { await f(); console.log('img/' + k + '.jpg'); }));
