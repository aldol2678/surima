/* 마법 그림의 공용 엔진을 실제 화면에서 본다: node docs/vfx.e2e.mts [묶음]
 * 속성 × 형태 전부를 게임이 쏘는 길 그대로 쏘아 오류와 남는 것이 없는지, 날씨·파인 땅·설정·적의 예고와 어울리는지 확인한다.
 * 화면 없이 되는 셈은 docs/vfx.test.mts, 눈으로 보는 것은 시험장(lab/spell-vfx) */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), W = require('../workshop-rules.js');
const PROPS = Object.keys(W.PROPS), FORMS = Object.keys(W.FORMS), ALL = PROPS.flatMap(p => FORMS.map(f => [p, f] as [string, string]));
const clean = async (p: any) => { assert.deepEqual([...new Set(p.logs)], []); assert.equal(await p.evaluate(() => (document.getElementById('error-box') as HTMLElement).textContent), ''); };
const open = async (browser: any, url: string, mode: 'field' | 'dungeon' | 'free' | 'shop', vp = { width: 320, height: 180 }, touch = false, particles = 0.65): Promise<any> => {
  const p = await B.open(browser, url, { vp, touch, gfx: { v: 1, preset: 'custom', shadows: false, particles, resolution: 1, fpsCap: 60 } });
  await p.evaluate((mode: string) => {
    const w = window as any; w.V = FieldView; w.F = FieldRules; w.R = WorkshopRules; canvas.requestPointerLock = () => {}; w.__seed(11);
    if (mode === 'field') enterField(); else if (mode === 'dungeon') enterDungeon(); else if (mode === 'shop') openShop();
    locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); w.__T.frames(20); if (mode === 'dungeon') { DungeonView.skip(); w.__T.frames(4); }
    w.empty = () => { for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; }; // 들판에서만: 적을 치워 겨눈 자리가 흔들리지 않게
    w.at = (x: number, z: number, yaw: number, pitch: number) => { player.pos.set(x, w.F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = pitch; };
    w.fx = () => DungeonView.kit.fx || SpellView.fx; w.many = () => { const q = w.fx().counts(); return q.sprites + q.cubes + q.bodies; };
    /* 진짜 단추와 같은 길: 모으고(charging) 놓는다(release). 살짝이면 모으지 않고 놓는다 */
    w.shoot = (prop: string, form: string, full: boolean) => {
      loadout[0] = w.R.compile(w.R.recipe(prop, form)); pickCraft(0); mana = 100; craftRest = 0; let g = 0, fly = 0, hit = 0, t = 0, air = 0; const was = w.fx().stats.impacts; scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      if (full) { charging = true; charge = 0.3; for (let i = 0; i < 10; i++) { w.__frame(); g = Math.max(g, w.many()); } charge = 1; } charging = false; release(full ? 1 : 0.05); charge = 0;
      while (t++ < 520 && (t < 3 || crafts.length)) { w.__frame(); if (w.fx().stats.impacts > was) hit = Math.max(hit, w.many()); else { fly = Math.max(fly, w.many()); air++; } } for (let i = 0; i < 6; i++) { w.__frame(); hit = Math.max(hit, w.many()); }
      return { g, fly, hit, air, left: crafts.length, hits: w.fx().stats.impacts - was };
    };
    w.sane = () => { for (const l of w.fx().layers.all) for (let i = 0; i < l.data.length; i++) if (!Number.isFinite(l.data[i])) return false; return true; };
  }, mode); return p;
};
const some = <T,>(list: T[], n: number) => Array.from({ length: n }, (_, w) => list.filter((_, i) => i % n === w));

const GROUPS: Record<string, (url: string, browser: any) => Promise<string>> = {
  /* 속성 29 × 형태 5를 들판과 던전에서, 가득 모아 한 번·살짝 한 번씩 */
  async all(url, browser) {
    assert.equal(ALL.length, 145); const bad: string[] = [], n = { hit: 0, most: 0 };
    await Promise.all((['field', 'dungeon'] as const).flatMap(mode => some(ALL, 2).map(async list => {
      const p = await open(browser, url, mode); await p.evaluate((mode: string) => { const w = window as any; if (mode === 'field') { w.empty(); w.V.air.hold('clear'); w.at(-5, 160, Math.PI, -0.2); } else { DungeonView.room.hurtRest = 9999; player.pos.set(0, 1.7, 9); player.yaw = 0; player.pitch = -0.12; } w.__T.frames(30); }, mode);
      for (const [prop, form] of list) for (const full of [true, false]) {
        const r = await p.evaluate(([prop, form, full]: any) => { const w = window as any; if (w.V.field && w.V.field.hp !== undefined) { w.V.field.hp = 100; w.empty(); } const r = w.shoot(prop, form, full); w.__draw(); r.ok = w.sane(); return r; }, [prop, form, full]);
        const name = `${mode} ${prop} ${form} ${full ? '가득' : '살짝'}`; if (full && !r.g) bad.push(name + ': 모으기가 비었다'); if (!r.fly && r.air > 3) bad.push(name + ': 비행이 비었다'); if (!r.hit) bad.push(name + ': 착탄이 비었다'); if (r.left) bad.push(name + ': 끝나지 않는다'); if (!r.ok) bad.push(name + ': 이상한 수'); n.hit += r.hits; n.most = Math.max(n.most, r.hit, r.fly);
      }
      const left = await p.evaluate(() => { const w = window as any; for (let i = 0; i < 900; i++) { if (w.V.field) w.V.field.hp = 100; w.__frame(); } const q = w.fx(); return [q.crafts.length, q.trails.length, q.acts.length, q.arcs.length, q.later.length]; }); assert.deepEqual(left, [0, 0, 0, 0, 0], mode + '에 남은 것이 있다'); await clean(p); await p.context().close();
    }))); assert.equal(bad.length, 0, `${bad.length}가지: ${bad.slice(0, 12).join(' · ')}`); return `들판과 던전에서 ${ALL.length}가지를 가득·살짝 (${ALL.length * 4}발, 착탄 ${n.hit}번), 한 화면에 가장 많을 때 조각 ${n.most}`;
  },
  /* 사격장과 자유 모드, 침략: 같은 엔진이 붙어 있고, 방을 옮겨 다녀도 쌓이지 않는다 */
  async modes(url, browser) {
    const p = await open(browser, url, 'shop'), first = await p.evaluate(() => { const w = window as any; w.__T.frames(30); previewShot(); w.__T.frames(120); return scene.children.length; }), bad: string[] = [];
    for (const [i, prop] of PROPS.entries()) { const r = await p.evaluate(([prop, form]: any) => { const w = window as any; clearSpells(); standDummies(); shop.mix = w.R.recipe(prop, form); const was = w.fx().stats.impacts; previewShot(); let t = 0, most = 0; do { w.__frame(); most = Math.max(most, w.many()); } while (t++ < 800 && (t < 40 || crafts.length)); w.__draw(); return [w.fx().stats.impacts - was, most, crafts.length]; }, [prop, FORMS[i % 5]]); if (!r[0] || !r[1] || r[2]) bad.push(prop + ' ' + FORMS[i % 5] + ' ' + r); }
    assert.deepEqual(bad, []); const last = await p.evaluate(() => { const w = window as any; clearSpells(); standDummies(); w.__T.frames(200); return scene.children.length; }); assert.ok(last <= first, `사격장에 쌓였다 ${first} → ${last}`); await clean(p); await p.context().close();
    const q = await open(browser, url, 'free'), free = await q.evaluate(() => { const w = window as any, out: number[] = []; player.pos.set(6, 1.7, 2); w.__T.aim(12, 3, -18); for (let i = 0; i < 7; i++) { mana = 100; selectSpell(i); const was = w.fx().stats.impacts; let most = 0; charge = 1; release(1); charge = 0; for (let k = 0; k < 150; k++) { w.__frame(); most = Math.max(most, w.many()); } w.__draw(); out.push(most, w.fx().stats.impacts - was); } return out; });
    for (let i = 0; i < 7; i++) assert.ok(free[i * 2] > 0, '자유 모드의 주문 ' + i + '이 비었다 ' + free); await clean(q); await q.context().close(); return `사격장 ${PROPS.length}가지, 자유 모드의 주문 일곱 ${JSON.stringify(free)}`;
  },
  /* 날씨 다섯과 파인 땅: 스물아홉 속성을 돌아가며. 자국은 땅의 높이를 따르고, 뜨거운 것은 비에서 김을 낸다 */
  async air(url, browser) {
    const skies = await (async () => { const p = await open(browser, url, 'field'), k = await p.evaluate(() => Object.keys((globalThis as any).WeatherRules.NAME)); await p.context().close(); return k as string[]; })(), out: string[] = [];
    await Promise.all(some(skies, 2).map(async list => { const p = await open(browser, url, 'field');
      for (const sky of list) { const r = await p.evaluate(([sky, props, forms]: any) => { const w = window as any; w.empty(); w.V.air.hold(sky); w.at(-5, 160, Math.PI, -0.2); w.__T.frames(90); const bad: string[] = []; props.forEach((prop: string, i: number) => { w.V.field.hp = 100; const r = w.shoot(prop, forms[i % 5], true); if (!r.hit || !w.sane()) bad.push(prop); }); w.__draw(); const a = w.fx().air; return { bad, air: [a.wet, a.cold, a.dry, Math.hypot(a.wind[0], a.wind[1])].map(v => +v.toFixed(2)) }; }, [sky, PROPS, FORMS]);
        assert.deepEqual(r.bad, [], sky); out.push(sky + ' ' + JSON.stringify(r.air)); }
      await clean(p); await p.context().close(); }));
    assert.ok(out.length >= 5, out.join()); const get = (k: string) => JSON.parse(out.find(s => s.startsWith(k + ' '))!.slice(k.length + 1)); assert.ok(get('rain')[0] > 0.5 && get('cold')[1] > 0.3 && get('drought')[2] > 0.3 && get('gale')[3] > get('clear')[3], out.join(' · ')); return out.join(' · ') + ' (젖음, 추위, 가뭄, 바람 m/s)';
  },
  /* 전용 마법 다섯: 외울 때 모으기가, 쓸 때 착탄과 이어지는 그림이 난다. 끝나면 모으기가 지워진다 */
  async wild(url, browser) {
    const p = await open(browser, url, 'field'), r = await p.evaluate(() => { const w = window as any, V = w.V, out: any = {}; w.empty(); V.air.hold('clear'); w.at(-13, 174, Math.PI, -0.12); w.__T.frames(40);
      for (const [s, x, z] of [['stone', -13, 181], ['push', -13, 184], ['bolt', -13, 184], ['thunder', -13, 184], ['rain', -13, 184]] as [string, number, number][]) { const m = s === 'bolt' || s === 'thunder' ? V.bolt : V.rain, F = w.fx(); m.rest[s] = 0; w.__T.look();
        const look = { x: player.pos.x, z: player.pos.z, ux: -Math.sin(player.yaw), uz: -Math.cos(player.yaw), px: x, pz: z }, at = F.stats.impacts; m.cast(s, look); let gather = 0, most = 0, kinds = new Set<string>(); for (let i = 0; i < 200; i++) { V.field.hp = 100; w.__frame(); if (F.gathering) { gather++; kinds.add(F.gathering.prop + ' ' + F.gathering.form); } most = Math.max(most, w.many()); } out[s] = { gather, kinds: [...kinds], most, impacts: F.stats.impacts - at, after: !!F.gathering }; }
      w.__draw(); return out; });
    const want: Record<string, string> = { rain: 'water erupt', stone: 'earth erupt', push: 'wind blade', bolt: 'lightning bolt', thunder: 'lightning erupt' }; for (const k in want) { assert.ok(r[k].gather > 8 && r[k].most > 20, k + ' ' + JSON.stringify(r[k])); assert.deepEqual(r[k].kinds, [want[k]], k); assert.equal(r[k].after, false, k); }
    for (const k of ['stone', 'bolt', 'thunder']) assert.ok(r[k].impacts > 0, k + ' 착탄이 없다'); await clean(p); await p.context().close(); return Object.entries<any>(r).map(([k, v]) => `${k} 모으기 ${v.gather}프레임, 조각 ${v.most}`).join(' · ');
  },
  /* 번쩍임은 어느 1초에도 세 번까지, 끄면 하나도 없다. 흔들림을 끄면 흔들지 않는다 */
  async calm(url, browser) {
    const p = await open(browser, url, 'field'), storm = (dim: boolean, shake: boolean) => p.evaluate(([dim, shake, all]: any) => { const w = window as any, F = w.fx(); Settings.set('eyes.flash', dim); Settings.set('eyes.shake', shake); w.empty(); w.V.air.hold('clear'); w.at(-5, 160, Math.PI, -0.2); w.__T.frames(120); const times: number[] = []; let shook = 0, was = F.stats.flashes;
      for (let i = 0; i < 480; i++) { w.V.field.hp = 100; if (i % 8 === 0) { const [a, b] = all[(i / 8 * 7) % all.length]; loadout[0] = w.R.compile(w.R.recipe(a, b)); pickCraft(0); mana = 100; craftRest = 0; charge = 1; release(1); charge = 0; } w.__frame(); if (F.stats.flashes > was) { was = F.stats.flashes; times.push(i / 60); } shook = Math.max(shook, F.feel.shake, Math.abs(F.shakeAt(i / 60)[0])); }
      return { times, shook }; }, [dim, shake, ALL.filter(([p]) => W.PROPS[p])]);
    const a = await storm(false, true); let most = 0; for (const t of a.times) most = Math.max(most, a.times.filter((q: number) => q >= t && q < t + 1).length); assert.ok(a.times.length > 3 && most <= 3, `1초에 ${most}번`); assert.ok(a.shook > 0, '흔들림이 없다'); const b = await storm(true, false); assert.equal(b.times.length, 0, '번쩍임 줄이기가 듣지 않는다'); assert.equal(b.shook, 0, '흔들림 끄기가 듣지 않는다');
    await clean(p); await p.context().close(); return `60발을 쏟아도 번쩍임은 1초에 ${most}번 (8초에 ${a.times.length}번), 줄이기를 켜면 0번, 흔들림을 끄면 0`;
  },
};

const only = process.argv[2], server = await B.serve(), browser = await B.launch(); let bad = 0; const t0 = Date.now();
for (const [name, f] of Object.entries(GROUPS)) { if (only && only !== name) continue; const t = Date.now(); try { const more = await f(server.url, browser); console.log(`확인  ${name}  ${((Date.now() - t) / 1000).toFixed(0)}초\n      ${more}`); } catch (e: any) { bad++; console.log(`실패  ${name}\n${String(e.stack || e).replace(/base64,[A-Za-z0-9+/=]{80,}/g, 'base64…').slice(0, 1600)}`); } }
await browser.close(); server.close(); console.log(`${bad ? '실패 ' + bad : '모두 통과'}, ${((Date.now() - t0) / 1000).toFixed(0)}초`); process.exit(bad ? 1 : 0);
