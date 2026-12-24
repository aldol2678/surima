/* 벽 형태를 실제 화면에서 본다: node docs/workshop-wall.e2e.mts [묶음]
 * 규칙은 docs/workshop-wall.test.mts. 사격장(예전 화면)에서 쏘고, 적은 시험이 직접 걸린다 (벽이 스스로 밀어내는지를 본다) */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), W = require('../workshop-rules.js');
const clean = async (p) => { assert.deepEqual(p.logs, []); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); };
const range = (p) => p.evaluate(() => {
  window.__T = window.__T || { frames(n) { while (n--) __frame(); } }; window.CR = WorkshopRules; openShop(); shop.fire = 0; physEngine.stepPieces = () => {}; __T.frames(30);
  // 벽을 세우고 다 설 때까지 기다린다 (more: 앞의 벽을 지우지 않고 옆에 하나 더). 벽의 가운데, 나아가는 쪽(d), 벽이 뻗은 쪽(n)을 돌려준다
  window.raise = (r, more) => { if (more) { const o = shopSpot(), d = RANGE.dummies[0], from = new THREE.Vector3(o.x, 1.45, o.z + 0.5), at = new THREE.Vector3(o.x + d[0] + 0.35, 0, o.z + d[1] + more); castCraft(CR.compile(r), 1, from, at.clone().sub(from).normalize(), at); } else { shop.mix = r; previewShot(); } __T.frames(30); const m = crafts[crafts.length - 1].mesh, a = m.rotation.y, n = [Math.cos(a), -Math.sin(a)]; return { x: m.position.x, z: m.position.z, n, d: [-n[1], n[0]], h: m.scale.y }; };
  // 걷는 적 하나(허수아비와 같은 몸, 제 발로는 걷지 않는다): 시험이 매 프레임 (vx, vz)로 옮기고 벽이 되밀어내는지 본다
  window.walker = (x, z, kind = 'dummy') => { const f = { id: 9000 + run.foes.length, kind, path: 'range', hp: 1e6, x, y: 0, z, vx: 0, vz: 0, kx: 0, ky: 0, kz: 0, face: 0, act: 'walk', t: 0, think: 1e9, goal: null, dead: false, flash: 0 }; run.foes.push(f); return f; };
  window.walk = (f, vx, vz, n) => { for (let i = 0; i < n; i++) { f.x += vx / 60; f.z += vz / 60; __frame(); } };
  window.fresh = () => { clearSpells(); standDummies(); run.foes.length = 0; rangeGuests.length = 0; __T.frames(5); };
});
const GROUPS: Record<string, (url: string, browser: any) => Promise<string>> = {
  /* 막는 벽은 넘지 못하고, 막지 않는 벽은 지나간다. 물벽은 쓸어 가고 바람벽은 떠민다 */
  async block(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await range(p);
    const r = await p.evaluate(() => { const out: any = {};
      for (const prop of ['earth', 'lava', 'fire', 'steam', 'wind', 'storm', 'water']) {
        fresh(); const w = raise(CR.recipe(prop, 'wall')), side = (f) => (f.x - w.x) * w.d[0] + (f.z - w.z) * w.d[1];
        // 벽 너머(나아가는 쪽) 3 m에서 벽을 향해 초속 3 m로 2초 걷는다. 막히지 않으면 3 m 넘어온다
        const f = walker(w.x + w.d[0] * 3, w.z + w.d[1] * 3), hp = f.hp; walk(f, -w.d[0] * 3, -w.d[1] * 3, 120);
        out[prop] = { side: +side(f).toFixed(2), lost: +(hp - f.hp).toFixed(1), h: +w.h.toFixed(2) };
      }
      // 비스듬히 걸으면 돌담을 따라 미끄러져 끝을 돌아 나간다
      fresh(); const w = raise(CR.recipe('earth', 'wall')), f = walker(w.x + w.d[0] * 3, w.z + w.d[1] * 3); walk(f, -w.d[0] * 2 + w.n[0] * 3, -w.d[1] * 2 + w.n[1] * 3, 200);
      out.around = +((f.x - w.x) * w.d[0] + (f.z - w.z) * w.d[1]).toFixed(2);
      // 큰 적(거인)은 막지 못하고 벽이 부서진다
      fresh(); const w2 = raise(CR.recipe('earth', 'wall')), g = walker(w2.x + w2.d[0] * 4, w2.z + w2.d[1] * 4, 'giant'), n0 = crafts.length; walk(g, -w2.d[0] * 3, -w2.d[1] * 3, 120);
      out.giant = { side: +((g.x - w2.x) * w2.d[0] + (g.z - w2.z) * w2.d[1]).toFixed(2), walls: [n0, crafts.length], r: InvasionRules.KINDS.giant.radius };
      return out; });
    for (const k of ['earth', 'lava']) assert.ok(r[k].side > 0.8, `${k} 벽을 넘었다 ${JSON.stringify(r[k])}`);
    for (const k of ['fire', 'steam']) assert.ok(r[k].side < -2, `${k} 벽이 막았다 ${JSON.stringify(r[k])}`);
    for (const k of ['wind', 'storm']) assert.ok(r[k].side > r.fire.side + 0.5, `${k} 벽이 떠밀지 않았다 ${JSON.stringify(r[k])} / 불 ${r.fire.side}`);
    assert.ok(r.water.side > 3, '물벽이 쓸어 가지 않았다 ' + JSON.stringify(r.water));
    for (const k of ['earth', 'lava', 'fire', 'steam', 'wind', 'storm', 'water']) { assert.ok(r[k].lost > 0, k + ' 벽에 닿았는데 다치지 않았다'); assert.ok(r[k].h > 0.99, k + ' 벽이 다 서지 않았다'); }
    assert.ok(r.fire.lost > r.earth.lost, '불담이 돌담보다 덜 아프다'); assert.ok(r.around < -1, '돌담 끝을 돌아가지 못했다 ' + r.around);
    assert.ok(r.giant.side < 0 && r.giant.walls[0] === 1 && r.giant.walls[1] === 0, '거인이 막혔거나 벽이 남았다 ' + JSON.stringify(r.giant));
    await clean(p); await p.close(); return 'block: ' + JSON.stringify(r);
  },
  /* 한꺼번에 둘까지. 셋째를 세우면 가장 오래된 것이 스러진다. 세 토막 울타리는 하나로 센다. 벽이 스러지면 장면에 남는 것이 없다 */
  async max(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await range(p);
    const r = await p.evaluate(() => { fresh(); const base = scene.children.length, n: number[] = [];
      for (let i = 0; i < 4; i++) { raise(CR.recipe('earth', 'wall'), i + 1); __T.frames(20); n.push(crafts.length); }
      fresh(); raise(CR.recipe('earth', 'wall', 'wood'), 1); const fence = crafts.length; raise(CR.recipe('earth', 'wall'), 2); raise(CR.recipe('fire', 'wall'), 3); __T.frames(20); const after = crafts.length;
      __T.frames(700); const left = crafts.length; clearSpells(); __T.frames(120); return { n, fence, after, left, same: scene.children.length - base }; });
    assert.deepEqual(r.n, [1, 2, 2, 2], '벽이 둘을 넘게 섰다'); assert.equal(r.fence, 3); assert.equal(r.after, 2, '울타리 세 토막이 한 벽으로 스러지지 않았다'); assert.equal(r.left, 0); assert.equal(r.same, 0, '장면에 남은 것이 있다');
    await clean(p); await p.close(); return 'max: ' + JSON.stringify(r);
  },
  /* 벽 511가지(촉매의 불까지)를 한 번씩 세운다. 오류가 없고, 모두 허수아비를 다치게 하고, 끝나면 남는 것이 없다 */
  async cast(url, browser) {
    const all = W.allHeats().filter((r: any) => r.form === 'wall' && W.PROPS[r.prop].look === r.prop && !W.PROPS[r.prop].fx && (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end))); assert.equal(all.length, 511); /* 새 속성의 벽은 docs/workshop-elements.e2e.mts가 본다 */ const miss: string[] = [];
    await Promise.all([0, 1, 2, 3].map(async w => {
      const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }), mine = all.filter((_: any, i: number) => i % 4 === w); await range(p);
      const first = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; });
      for (let i = 0; i < mine.length; i += 16) miss.push(...await p.evaluate(list => list.flatMap((r: any) => { clearSpells(); standDummies(); shop.mix = r; previewShot(); const foes = run.foes.slice(), hp = foes.map(f => f.hp), low = hp.slice(); let t = 0;
        do { __frame(); t++; foes.forEach((f, k) => { low[k] = Math.min(low[k], Math.max(0, f.hp)); }); } while (crafts.length && t < 2400);
        const hurt = hp.reduce((a, v, k) => a + v - low[k], 0), bad: string[] = []; if (hurt <= 0) bad.push('못 맞힘'); if (crafts.length) bad.push('안 끝남');
        return bad.length ? [[r.prop, r.path, r.end, r.heat || 'mid', ...bad].join(' ')] : []; }), mine.slice(i, i + 16)));
      const left = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; }); await clean(p); assert.equal(left, first, '장면에 남은 것이 쌓인다'); await p.close();
    }));
    assert.deepEqual(miss, []); return 'cast: 511가지 오류 없음';
  },
};
const only = process.argv[2], s = await B.serve(), b = await B.launch();
try { for (const [k, f] of Object.entries(GROUPS)) if (!only || only === k) console.log('확인  ' + await f(s.url, b)); } finally { await b.close(); s.close(); }
