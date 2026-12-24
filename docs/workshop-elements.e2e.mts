/* 새 속성(F4)을 실제 화면에서 본다: node docs/workshop-elements.e2e.mts [묶음]
 * 규칙은 docs/workshop-elements.test.mts. 사격장(예전 화면)에서 쏜다 */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), W = require('../workshop-rules.js');
const NEW = Object.keys(W.PROPS).filter(k => W.PROPS[k].look !== k || W.PROPS[k].fx);
const clean = async (p) => { assert.deepEqual(p.logs, []); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); };
const range = (p) => p.evaluate(() => {
  window.__T = window.__T || { frames(n) { while (n--) __frame(); } }; window.CR = WorkshopRules; openShop(); shop.fire = 0; physEngine.stepPieces = () => {}; __T.frames(30);
  window.fresh = () => { clearSpells(); standDummies(); run.foes.length = 0; rangeGuests.length = 0; __T.frames(5); };
  // 제 발로는 걷지 않는 적 하나 (허수아비와 같은 몸)
  window.walker = (x, z, kind = 'dummy') => { const f = { id: 9000 + run.foes.length, kind, path: 'range', hp: 1e6, x, y: 0, z, vx: 0, vz: 0, kx: 0, ky: 0, kz: 0, face: 0, act: 'walk', t: 0, think: 1e9, goal: null, dead: false, flash: 0 }; run.foes.push(f); return f; };
  // 겨눈 자리(허수아비가 서던 곳)에 한 발 쏜다
  window.spot = () => { const o = shopSpot(), d = RANGE.dummies[0]; return { x: o.x + d[0], z: o.z + d[1], from: new THREE.Vector3(o.x, 1.45, o.z + 0.5) }; };
  window.shoot = (r, n) => { const s = spot(), at = new THREE.Vector3(s.x, 0.75, s.z); castCraft(CR.compile(r), 0, s.from, at.clone().sub(s.from).normalize(), at.setY(0)); __T.frames(n); }; /* 모으지 않은 한 발: 탄의 반경은 2.7 m × 속성의 넓이 */
});
const GROUPS: Record<string, (url: string, browser: any) => Promise<string>> = {
  /* 속성마다 하는 일이 실제로 일어난다 */
  async does(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await range(p);
    const r = await p.evaluate(() => { const out: any = {}, lost = (f) => +(1e6 - f.hp).toFixed(1);
      // 옮아감: 맞은 자리에서 4.5 m 떨어진 적. 탄의 반경 밖이라 불에는 안 다치고 번개에는 다친다. 7.5 m 밖은 번개에도 안 다친다
      for (const prop of ['fire', 'lightning', 'dense-lightning']) { fresh(); const s = spot(), a = walker(s.x, s.z), b = walker(s.x + 4.5, s.z), c = walker(s.x - 4.5, s.z), d = walker(s.x, s.z + 4.6), far = walker(s.x + 3, s.z - 9.5); shoot(CR.recipe(prop, 'bolt'), 90); out['chain_' + prop] = { main: lost(a), near: [b, c, d].map(lost), far: lost(far) }; }
      // 남는 자리: 식물은 덩굴, 구름은 안개. 불은 남기지 않는다. 적을 맞힌 자리에만, 한 번 쏜 것에 둘까지
      for (const [k, r] of [['fire', CR.recipe('fire', 'bolt')], ['plant', CR.recipe('plant', 'bolt')], ['cloud', CR.recipe('cloud', 'bolt')], ['plant3', CR.recipe('plant', 'bolt', 'wood')]] as const) { fresh(); run.zones.length = 0; const s = spot(); walker(s.x, s.z); shoot(r, 60); out['zone_' + k] = run.zones.map(z => [z.slow, z.life > 0])
      ; }
      // 밀고 당기고 띄우기: 맞은 자리 옆 1.6 m에 선 적이 맞는 순간 받는 힘 (바깥쪽 빠르기, 위쪽 빠르기). 허수아비는 힘을 받지 않으므로 떼(swarm)의 몸으로 세우고 힘만 읽는다
      for (const prop of ['fire', 'magnet', 'water', 'bubble', 'plant']) { fresh(); const s = spot(); walker(s.x, s.z); const a = walker(s.x + 1.6, s.z, 'swarm'); let out0 = 0, up = 0; const s0 = spot(), at = new THREE.Vector3(s0.x, 0.75, s0.z); castCraft(CR.compile(CR.recipe(prop, 'bolt')), 0, s0.from, at.clone().sub(s0.from).normalize(), at.setY(0));
        for (let i = 0; i < 46; i++) { __frame(); if (Math.abs(a.kx) > Math.abs(out0)) out0 = a.kx; up = Math.max(up, a.ky); } out['move_' + prop] = { away: +out0.toFixed(2), top: +up.toFixed(2) }; }
      // 꿰뚫음: 사격장 벽 너머에 선 적. 불은 벽에 가려 덜 다치고(0.3배) 빛은 그대로 다친다
      const w = blockers[0], cast = (prop) => { const plan = CR.compile(CR.recipe(prop, 'bolt')); return { plan, c: 1, body: CR.bodyAt(plan, 1), struct: CR.structAt(plan, 1), seen: new Map() }; };
      for (const prop of ['fire', 'light']) { fresh(); const f = walker(w.x, w.z + w.h[2] + 0.9), g = walker(w.x + w.h[0] + 2.5, w.z - w.h[2] - 1); hitFoes(cast(prop), new THREE.Vector3(w.x, 0.8, w.z - w.h[2] - 1), 6, 1, {}); out['pierce_' + prop] = { behind: lost(f) / CR.PROPS[prop].damage, open: lost(g) / CR.PROPS[prop].damage }; }
      // 얼음: 서리 자리를 남기고, 맞은 벽 조각이 다음 마법에 더 깎인다. 얼음은 6초 뒤에 풀린다
      fresh(); run.zones.length = 0; { const s = spot(); walker(s.x, s.z); shoot(CR.recipe('ice', 'bolt'), 60); out.zone_ice = run.zones.map(z => [z.slow, z.life > 0]); }
      { const wall = pieces.filter(p => !p.disturbed), near = (c) => wall.filter(p => p.pos.distanceTo(c) < 2.5), c = wall.length ? wall[wall.length >> 1].pos.clone() : null; out.walls = wall.length;
        if (c) { const drop = (prop) => { const l = near(c), was = l.map(p => physEngine.toughLeft(p.idx)), plan = CR.compile(CR.recipe(prop, 'bolt')); hitWalls({ plan, struct: 6 }, c, 1.6, 1); return l.reduce((a, p, i) => a + was[i] - physEngine.toughLeft(p.idx), 0); }; drop('ice'); out.shell = frail.size; { const l = [...frail.keys()].filter(p => !p.disturbed); const was = l.map(p => physEngine.toughLeft(p.idx)); const keep = new Map(frail); frail.clear(); hitWalls({ plan: CR.compile(CR.recipe('fire', 'bolt')), struct: 3 }, c, 1.6, 1); const mid = l.map(p => physEngine.toughLeft(p.idx)); keep.forEach((m, p) => frail.set(p, m)); hitWalls({ plan: CR.compile(CR.recipe('fire', 'bolt')), struct: 3 }, c, 1.6, 1); const end = l.map(p => physEngine.toughLeft(p.idx)); out.ice_n = l.length; out.wall_fire = was.reduce((a, v, i) => a + v - mid[i], 0); out.wall_after = mid.reduce((a, v, i) => a + v - end[i], 0); } __T.frames(400); out.frail_left = frail.size; } }
      return out; });
    assert.ok(r.chain_fire.main > 0 && r.chain_fire.near.every((x: number) => x === 0), '불이 옮아갔다 ' + JSON.stringify(r.chain_fire));
    assert.equal(r.chain_lightning.near.filter((x: number) => x > 0).length, 2, '번개는 가까운 둘에게 옮아간다 ' + JSON.stringify(r)); assert.equal(r.chain_lightning.far, 0);
    assert.ok(Math.abs(Math.max(...r.chain_lightning.near) / r.chain_lightning.main - 0.5) < 0.12, '옮아간 피해는 절반 ' + JSON.stringify(r.chain_lightning)); assert.ok(r['chain_dense-lightning'].main > r.chain_lightning.main);
    assert.deepEqual(r.zone_fire, []); assert.deepEqual(r.zone_plant, [[0.25, true]]); assert.deepEqual(r.zone_cloud, [[0.7, true]]); assert.ok(r.zone_plant3.length >= 1 && r.zone_plant3.length <= 2, '세 갈래 탄: 적을 맞힌 자리에만, 둘까지 ' + r.zone_plant3.length);
    assert.ok(r.move_fire.away > 0.3 && r.move_magnet.away < -0.3, '자력이 끌지 않았다 ' + JSON.stringify([r.move_fire, r.move_magnet])); assert.ok(r.move_bubble.top > r.move_water.top * 2 && r.move_bubble.top > 1, '거품이 높이 띄우지 않았다 ' + JSON.stringify([r.move_water, r.move_bubble])); assert.ok(Math.abs(r.move_plant.away) < 0.15, '식물이 밀었다');
    assert.ok(r.pierce_fire.behind < r.pierce_fire.open * 0.5 && r.pierce_light.behind > r.pierce_light.open * 0.8, '빛이 벽 뒤를 꿰뚫지 않았다 ' + JSON.stringify([r.pierce_fire, r.pierce_light]));
    assert.deepEqual(r.zone_ice, [[0.6, true]]); console.log('      얼음 벽: ' + JSON.stringify([r.walls, r.wall_fire, r.shell, r.wall_after, r.frail_left])); assert.ok(r.walls > 0 && r.shell > 0 && r.frail_left === 0); assert.ok(r.wall_after > r.wall_fire * 1.6, '언 벽이 무르지 않다');
    await clean(p); await p.close(); return 'does: ' + JSON.stringify(r);
  },
  /* 새 속성 22가지 × 형태 넷 × 촉매 25가지(보통 불) 2,200발과 벽 550가지를 한 번씩 쏜다. 오류가 없고, 모두 맞히고, 끝나면 남는 것이 없다 */
  async cast(url, browser) {
    const all = W.all().filter((r: any) => NEW.includes(r.prop) && (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end))); assert.equal(NEW.length, 22); assert.equal(all.length, 2750); const miss: string[] = [];
    await Promise.all([0, 1, 2, 3].map(async w => {
      const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }), mine = all.filter((_: any, i: number) => i % 4 === w); await range(p);
      const first = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; });
      for (let i = 0; i < mine.length; i += 20) miss.push(...await p.evaluate(list => list.flatMap((r: any) => { clearSpells(); standDummies(); shop.mix = r; previewShot(); const foes = run.foes.slice(); for (const f of foes) f.hp = 1e5; const hp = foes.map(f => f.hp), low = hp.slice(); let t = 0;
        do { __frame(); t++; foes.forEach((f, k) => { low[k] = Math.min(low[k], Math.max(0, f.hp)); }); } while (crafts.length && t < 2400);
        const hurt = hp.reduce((a, v, k) => a + v - low[k], 0), bad: string[] = []; if (hurt < (r.form === 'wall' ? 0.01 : 8)) bad.push('못 맞힘'); if (crafts.length) bad.push('안 끝남');
        return bad.length ? [[r.prop, r.form, r.path, r.end, ...bad].join(' ')] : []; }), mine.slice(i, i + 20)));
      const left = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; }); await clean(p); assert.equal(left, first, '장면에 남은 것이 쌓인다'); await p.close();
    }));
    assert.deepEqual(miss, []); return 'cast: 새 속성 2,750가지(벽 550 포함) 오류 없음';
  },
};
const only = process.argv[2], s = await B.serve(), b = await B.launch();
try { for (const [k, f] of Object.entries(GROUPS)) if (!only || only === k) console.log('확인  ' + await f(s.url, b)); } finally { await b.close(); s.close(); }
