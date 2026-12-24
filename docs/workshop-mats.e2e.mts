/* 재료 넷(B3: 뿔, 홀씨주머니, 거인이끼, 숯)과 비법 셋(맷돌, 흩뿌리기, 세 갈래)을 실제 화면에서 본다: node docs/workshop-mats.e2e.mts [묶음]
 * 규칙은 docs/workshop-mats.test.mts. 사격장(예전 화면)과 들판에서 쏜다 */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), W = require('../workshop-rules.js');
const NEW = W.MATS.filter((k: string) => !W.FIRST.includes(k)), OLD7 = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'], SECRETS3 = ['mill', 'scatter', 'trident'];
const clean = async (p) => { assert.deepEqual(p.logs, []); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); };
const range = (p) => p.evaluate(() => {
  window.__T = window.__T || { frames(n) { while (n--) __frame(); } }; window.CR = WorkshopRules; openShop(); shop.fire = 0; physEngine.stepPieces = () => {}; __T.frames(30);
  window.fresh = () => { clearSpells(); standDummies(); run.foes.length = 0; rangeGuests.length = 0; run.zones.length = 0; ember.made = 0; __T.frames(5); };
  // 제 발로는 걷지 않는 적 하나 (허수아비와 같은 몸)
  window.walker = (x, z, kind = 'dummy') => { const f = { id: 9000 + run.foes.length, kind, path: 'range', hp: 1e6, x, y: 0, z, vx: 0, vz: 0, kx: 0, ky: 0, kz: 0, face: 0, act: 'walk', t: 0, think: 1e9, goal: null, dead: false, flash: 0 }; run.foes.push(f); return f; };
  // 겨눈 자리(허수아비가 서던 곳). ux, uz는 쏘는 쪽
  window.spot = () => { const o = shopSpot(), d = RANGE.dummies[0], from = new THREE.Vector3(o.x, 1.45, o.z + 0.5), x = o.x + d[0], z = o.z + d[1], l = Math.hypot(x - from.x, z - from.z); return { x, z, from, ux: (x - from.x) / l, uz: (z - from.z) / l }; };
  window.fire = (r) => { const s = spot(), at = new THREE.Vector3(s.x, 0.75, s.z); castCraft(CR.compile(r), 0, s.from, at.clone().sub(s.from).normalize(), at.setY(0)); };
  window.shoot = (r, n) => { fire(r); __T.frames(n); };
  window.lost = (f) => +(1e6 - f.hp).toFixed(1);
});
const GROUPS: Record<string, (url: string, browser: any) => Promise<string>> = {
  /* 재료마다 하는 일이 실제로 일어난다 */
  async does(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } }); await range(p);
    const r = await p.evaluate(() => { const out: any = {};
      // 뿔(길): 첫 적 뒤 4.2 m에 선 적. 탄의 반경 밖이라 보통은 안 다치고, 뿔은 뚫고 나가 한 번 더 터져 다친다
      for (const mat of [null, 'horn']) { fresh(); const s = spot(), a = walker(s.x, s.z), b = walker(s.x + s.ux * 4.2, s.z + s.uz * 4.2); shoot(CR.recipe('fire', 'bolt', mat), 90); out['pierce_' + mat] = [lost(a), lost(b)]; }
      // 뿔(끝): 맞은 자리 옆 1.2 m에 선 적(떼의 몸)이 받는 힘
      for (const mat of [null, 'horn']) { fresh(); const s = spot(); walker(s.x, s.z); const a = walker(s.x + 1.2, s.z, 'swarm'); let m = 0; fire(CR.recipe('fire', 'bolt', null, mat)); for (let i = 0; i < 60; i++) { __frame(); m = Math.max(m, Math.hypot(a.kx, a.kz)); } out['push_' + mat] = +m.toFixed(2); }
      // 홀씨주머니(길): 적이 없으면 겨눈 자리에 떠서 기다린다. 적이 오면 터진다. 한꺼번에 셋까지만 떠 있고, 8초 뒤에는 사라진다
      { fresh(); const s = spot(); shoot(CR.recipe('fire', 'bolt', 'spore'), 60); out.trapWait = [liveTraps.length, crafts.length]; const a = walker(s.x + 1, s.z); __T.frames(40); out.trapGo = [liveTraps.length, lost(a)];
        fresh(); for (let i = 0; i < 6; i++) shoot(CR.recipe('fire', 'erupt', 'spore'), 10); out.trapCap = [liveTraps.length, CR.compile(CR.recipe('fire', 'erupt', 'spore')).wait]; __T.frames(520); out.trapGone = [liveTraps.length, crafts.length]; }
      // 홀씨주머니(끝), 거인이끼(끝): 남는 자리 [늦춤, 남은 시간]
      for (const mat of ['spore', 'moss']) { fresh(); const s = spot(); walker(s.x, s.z); shoot(CR.recipe('fire', 'bolt', null, mat), 30); out['zone_' + mat] = run.zones.map(z => [z.slow, +z.life.toFixed(1)]); }
      // 거인이끼(길), 숯(끝): 0.25초마다 잰 피해. 이끼는 붙었다가 1초 뒤에 터지고, 숯은 0.9초 뒤에 한 번 더 터진다
      for (const [k, r] of [['plain', CR.recipe('fire', 'bolt')], ['moss', CR.recipe('fire', 'bolt', 'moss')], ['char', CR.recipe('fire', 'bolt', null, 'char')]] as const) { fresh(); const s = spot(), a = walker(s.x, s.z), seq: number[] = []; fire(r); for (let i = 0; i < 150; i++) { __frame(); if (i % 15 === 14) seq.push(lost(a)); } out['seq_' + k] = seq; }
      // 숯(길): 지나간 길에 자취가 남는다. 한 번 쏜 것에 다섯까지. 길 옆 1.2 m에 선 적이 자취에 다친다
      for (const form of ['bolt', 'blade', 'whirl', 'erupt', 'wall']) { fresh(); const s = spot(); walker(s.x, s.z); const side = walker(s.from.x + s.ux * 5.5 - s.uz * 1.2, s.from.z + s.uz * 5.5 + s.ux * 1.2); shoot(CR.recipe('fire', form, 'char'), 400); out['ember_' + form] = [ember.made, lost(side)]; }
      { fresh(); const s = spot(); walker(s.x, s.z); const side = walker(s.from.x + s.ux * 5.5 - s.uz * 1.2, s.from.z + s.uz * 5.5 + s.ux * 1.2); shoot(CR.recipe('fire', 'bolt'), 400); out.ember_none = [ember.made, lost(side)]; }
      // 비법 셋: 한 마리가 받는 피해를 같은 속성과 형태의 보통 것과 견준다
      for (const form of ['bolt', 'blade', 'whirl', 'erupt', 'wall']) { const one = (r) => { fresh(); const s = spot(), a = walker(s.x, s.z); shoot(r, 600); return [CR.compile(r).secret, lost(a), crafts.length]; };
        out['sec_' + form] = { plain: one(CR.recipe('fire', form)), mill: one(CR.recipe('fire', form, 'tooth', 'stone', null, '', 'low')), scatter: one(CR.recipe('fire', form, 'tile', 'wood', null, '', 'low')), trident: one(CR.recipe('fire', form, 'wood', 'tile', null, '', 'high')) }; }
      // 흩뿌리기는 둘레 넷에도 닿는다: 맞은 자리에서 대각선으로 반경의 1.5배 떨어진 적
      { const R = CR.radiusAt(CR.compile(CR.recipe('fire', 'erupt')).radius, 0) * 1.5, far = (r) => { fresh(); const s = spot(), a = Math.atan2(s.ux, s.uz) + Math.PI / 4; walker(s.x, s.z); const b = walker(s.x + Math.sin(a) * R, s.z + Math.cos(a) * R); shoot(r, 300); return lost(b); };
        out.scatterFar = [far(CR.recipe('fire', 'erupt')), far(CR.recipe('fire', 'erupt', 'tile', 'wood', null, '', 'low'))]; }
      return out; });
    assert.ok(r.pierce_null[0] > 0 && r.pierce_null[1] === 0 && r.pierce_horn[1] > 0, '뿔이 뚫지 않았다 ' + JSON.stringify([r.pierce_null, r.pierce_horn]));
    assert.ok(r.push_horn > r.push_null * 2.5, '뿔이 멀리 밀치지 않았다 ' + JSON.stringify([r.push_null, r.push_horn]));
    assert.deepEqual(r.trapWait, [1, 1], '덫이 기다리지 않는다'); assert.equal(r.trapGo[0], 0); assert.ok(r.trapGo[1] > 0, '덫이 터지지 않았다');
    assert.deepEqual(r.trapCap, [3, 8], '덫은 셋까지'); assert.deepEqual(r.trapGone, [0, 0], '덫이 8초 뒤에도 남았다');
    assert.deepEqual(r.zone_spore.map((z: number[]) => z[0]), [0.7]); assert.ok(r.zone_spore[0][1] > 3); assert.deepEqual(r.zone_moss.map((z: number[]) => z[0]), [0.05]); assert.ok(r.zone_moss[0][1] <= 1.2);
    const first = (q: number[]) => q.findIndex(x => x > 0), last = (q: number[]) => q[q.length - 1];
    assert.ok(first(r.seq_moss) - first(r.seq_plain) >= 3, '이끼가 늦게 터지지 않았다 ' + JSON.stringify(r.seq_moss)); assert.equal(last(r.seq_moss), last(r.seq_plain));
    assert.equal(r.seq_char[first(r.seq_char)], last(r.seq_plain)); { const x = last(r.seq_char) / last(r.seq_plain); assert.ok(x > 1.15 && x <= 1.31 && first(r.seq_char) < r.seq_char.findIndex((v: number) => v === last(r.seq_char)), '숯이 한 번 더 터지지 않았다 ' + JSON.stringify(r.seq_char)); } /* 맞은 자리에서 조금 비켜 서 있어 몫(0.3)을 다 받지는 않는다 */
    for (const form of ['bolt', 'blade', 'whirl', 'erupt', 'wall']) { const [n, hurt] = r['ember_' + form]; assert.ok(n >= 1 && n <= 5, form + ' 자취 ' + n + '개'); if (form !== 'whirl' && form !== 'wall') assert.ok(hurt > 0, form + ': 자취에 다치지 않았다'); }
    assert.deepEqual(r.ember_none, [0, 0]);
    for (const form of ['bolt', 'blade', 'whirl', 'erupt', 'wall']) { const q = r['sec_' + form]; for (const k of SECRETS3) { assert.equal(q[k][0], k); assert.equal(q[k][2], 0, k + ' ' + form + ': 안 끝남'); const x = q[k][1] / q.plain[1]; assert.ok(x > 0.5 && x < 3.2, `${k} ${form}: 촉매 없는 것의 ${x.toFixed(2)}배`); /* 비법은 재료 둘의 몫(갈래와 튕김)을 한데 쓴다. 세 갈래는 그 몫이 한 점에 몰려 한 마리에게 세다 */ }
      assert.ok(q.scatter[1] < q.trident[1], form + ': 흩뿌리기는 한 마리에게 약하다'); }
    assert.ok(r.scatterFar[0] === 0 && r.scatterFar[1] > 0, '흩뿌리기가 둘레에 닿지 않았다 ' + JSON.stringify(r.scatterFar));
    await clean(p); await p.close(); return 'does: ' + JSON.stringify(r);
  },
  /* 들판: 불에 타는 채로 쓰러진 적은 하나를 숯으로 떨어뜨린다. 타지 않으면 숯이 없다 */
  async drop(url, browser) {
    const p = await B.open(browser, url, { vp: { width: 640, height: 360 } });
    const r = await p.evaluate(() => { window.__T = window.__T || { frames(n) { while (n--) __frame(); } }; canvas.requestPointerLock = () => {}; const V = FieldView, CR = WorkshopRules, out: any = {};
      for (const hot of [false, true]) { __seed(11); enterField(); locked = playing = started = true; __T.frames(5); let k = 0; run.foes = run.foes.filter(f => f.kind === 'horn' && k++ < 1 || (V.dropFoe(f.id), false)); const f = run.foes[0]; if (!f) { out[hot ? 'hot' : 'cold'] = 'no horn'; continue; }
        player.pos.set(f.x + 14, 1.7, f.z); f.hp = 1; if (hot) f.burn = 9; const plan = CR.compile(CR.recipe('earth', 'bolt')); hitFoes({ plan, c: 1, body: CR.bodyAt(plan, 1), struct: CR.structAt(plan, 1), seen: new Map() }, new THREE.Vector3(f.x, 0.8, f.z), 3, 1, {}); __T.frames(20);
        out[hot ? 'hot' : 'cold'] = V.field.drops.map(d => d.cat).sort(); }
      return out; });
    assert.deepEqual(r.cold, ['horn', 'horn', 'tile'], JSON.stringify(r)); assert.deepEqual(r.hot, ['char', 'horn', 'tile'], JSON.stringify(r));
    await clean(p); await p.close(); return 'drop: ' + JSON.stringify(r);
  },
  /* 새 재료가 든 조합과 새 비법이 모두 오류 없이 나가고 끝나고, 장면에 남는 것이 없다 */
  async cast(url, browser) {
    const withNew = W.all().filter((r: any) => OLD7.includes(r.prop) && (NEW.includes(r.path) || NEW.includes(r.end)));
    const secrets = Object.keys(W.PROPS).flatMap(prop => Object.keys(W.FORMS).flatMap(form => SECRETS3.map(k => { const S = W.SECRETS[k]; return W.recipe(prop, form, S.path, S.end, null, '', S.heat); })));
    const all = [...withNew, ...secrets]; assert.equal(withNew.length, 7 * 5 * 56); assert.equal(secrets.length, 29 * 5 * 3);
    const N = 4, miss: string[] = [];
    await Promise.all(Array.from({ length: N }, async (_, w) => {
      const p = await B.open(browser, url, { vp: { width: 320, height: 200 } }); await range(p); const mine = all.filter((_: any, i: number) => i % N === w);
      const first = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(120); return scene.children.length; });
      for (let i = 0; i < mine.length; i += 20) miss.push(...await p.evaluate(list => list.flatMap((r: any) => { clearSpells(); standDummies(); shop.mix = r; previewShot(); const foes = run.foes.slice(); for (const f of foes) f.hp = 1e5; const hp = foes.map(f => f.hp), low = hp.slice(); let t = 0;
        do { __frame(); t++; foes.forEach((f, k) => { low[k] = Math.min(low[k], Math.max(0, f.hp)); }); } while (crafts.length && t < 2400);
        const hurt = hp.reduce((a, v, k) => a + v - low[k], 0), bad: string[] = []; if (hurt < (r.form === 'wall' ? 0.01 : 8)) bad.push('못 맞힘'); if (crafts.length) bad.push('안 끝남'); if (liveTraps.length > 3) bad.push('덫 ' + liveTraps.length);
        return bad.length ? [[r.prop, r.form, r.path, r.end, r.heat, ...bad].join(' ')] : []; }), mine.slice(i, i + 20)));
      const left = await p.evaluate(() => { clearSpells(); standDummies(); __T.frames(600); return scene.children.length; }); await clean(p); assert.equal(left, first, '장면에 남은 것이 쌓인다'); await p.close();
    }));
    assert.deepEqual(miss, []); return `cast: 새 재료가 든 ${withNew.length}가지와 새 비법 ${secrets.length}가지 오류 없음`;
  },
};
const only = process.argv[2], s = await B.serve(), b = await B.launch();
try { for (const [k, f] of Object.entries(GROUPS)) if (!only || only === k) console.log('확인  ' + await f(s.url, b)); } finally { await b.close(); s.close(); }
