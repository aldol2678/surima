'use strict';
/* 공방 마법 측정. 한쪽으로 쏠리는지를 실제 게임 코드로 잰다 (통과·실패를 정하는 시험은 workshop.e2e.js)
 *   node docs/workshop.measure.js scenes        다섯 장면 × 700 조합: 실제 마법 엔진과 적 규칙으로 다 쓰러뜨리는 시간 (물리·그리기 없음, 약 1분)
 *   node docs/workshop.measure.js heats [시드 수]  같은 다섯 장면 × 2,044 조합(촉매의 불까지). 장면마다 빠른 10%에 불이 얼마나 드는지 센다 (docs/WORKSHOP_TWO.md의 쏠림 기준)
 *   node docs/workshop.measure.js runs [시드 수]  기본 28 조합(성질 7 × 형태 4)으로 3웨이브 침략을 끝까지. 봇이 그 마법 하나만 쓴다
 * OUT=파일 이름을 주면 결과를 JSON으로 남긴다. ONLY=fire-bolt,wind-erupt 처럼 주면 그 조합만 돌린다 */
const os = require('node:os'), fs = require('node:fs'), B = require('./invasion.bot.js'), C = require('../workshop-rules.js');
const [what = 'scenes', arg] = process.argv.slice(2), WORKERS = Math.min(4, os.cpus().length);
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const group = (rows, key, val) => { const g = {}; for (const r of rows) (g[key(r)] = g[key(r)] || []).push(val(r)); return g; };
const label = (r) => C.partsOf(r);

/* 장면 하나를 조합 하나로 끝낸다. 겨눔은 가장 많이 맞는 자리를 고르되 조금씩 빗나간다(반경 0.9 m 안). 적은 제 속도로 걸어온다 */
const inPage = () => {
  const noop = () => {}; spawnP = burst = spawnShockwave = flashLight = addShake = explode = playThump = noop; for (const k of ['splash', 'dress', 'bolt', 'trail', 'pool', 'trap', 'zap', 'shove', 'haze']) SpellView[k] = (u) => Object.assign(k === 'dress' ? u : {}, k === 'dress' ? { fx: { stop: noop, info: {} } } : { stop: noop }); for (const k of Object.keys(SFX)) SFX[k] = noop;
  openShop(); shop.fire = 0; pieces.length = 0; dvoxels.length = 0; rule = InvasionRules.MODES.range;
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;
  const X = RANGE.x, Z = RANGE.z;
  const SCENES = {
    '뭉친 떼 16': { foes: (n) => Array.from({ length: 16 }, () => ['swarm', X + (n() - 0.5) * 7, Z + 17 + n() * 7]), walk: true },
    '흩어진 떼 12': { foes: (n) => Array.from({ length: 12 }, (_, i) => ['swarm', X - 16.5 + i * 3 + n(), Z + 13 + n() * 9]), walk: true },
    '줄지은 떼 14': { foes: (n) => Array.from({ length: 14 }, (_, i) => ['swarm', X + (n() - 0.5) * 1.1, Z + 11 + i * 1.5]), walk: true },
    '단단한 적 둘': { foes: () => [['dummy', X - 2, Z + 14, 300], ['dummy', X + 2.5, Z + 16, 300]] },
    '벽 뒤의 떼 8': { foes: (n) => Array.from({ length: 8 }, (_, i) => ['dummy', X - 2.6 + (i % 4) * 1.7 + n() * 0.3, Z + 12.2 + (i >> 2) * 1.5, 40]), wall: true },
  };
  window.__scene = (name, recipe, seed) => {
    const S = SCENES[name]; let s = seed * 7919 + 1; const n = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x3c6ef372 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
    __seed(seed); clearCrafts(); dropWall();
    if (S.wall) for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) blockers.push({ x: X - 4 + c, y: 0.35 + r * 0.7, z: Z + 10.6, h: [0.5, 0.35, 0.3], hp: 100, back: 0, mesh: { visible: true, position: {} } });
    run = InvasionRules.createRun(seed, { range: true }); rangeGuests = [];
    for (const [k, x, z, hp] of S.foes(n)) run.place(k, x, z, hp);
    const plan = CR.compile(recipe), w = { goal: (x, z) => S.walk ? { x: X, y: 1, z: Z, d: Math.hypot(X - x, Z - z) } : null, strike: noop, integrity: () => 1, crush: (t) => t.map(() => 0) };
    const from = new THREE.Vector3(X, 1.6, Z), dt = 1 / 60; let t = 0, left = CR.interval(plan, 1), pool = CR.MANA.max, shots = 0;
    while (t < 60) {
      t += dt; left -= dt; pool = Math.min(CR.MANA.max, pool + CR.MANA.regen * dt);
      const live = run.foes.filter(alive); if (!live.length) break;
      if (left <= 0 && pool >= plan.mana) {
        const lead = plan.form === 'erupt' ? CR.RISE || 0.45 : plan.form === 'whirl' ? 0 : 0.35, r = CR.radiusAt(plan.radius, 1);
        const score = (f) => plan.form !== 'blade' ? live.filter(q => near(f, q, r)).length : live.filter(q => { const dx = f.x - X, dz = f.z - Z, l = Math.hypot(dx, dz); return Math.abs((q.x - X) * dz - (q.z - Z) * dx) / l < r + 0.3; }).length;
        const f = live.reduce((a, b) => { const d = score(b) - score(a); return d > 0 || (d === 0 && b.z < a.z) ? b : a; });
        const e = n() * 0.9, a = n() * 6.283, at = new THREE.Vector3(f.x + f.vx * lead + Math.cos(a) * e, 0.6, f.z + f.vz * lead + Math.sin(a) * e);
        const dir = at.clone().sub(from).normalize(); at.setY(0); castCraft(plan, 1, from, dir, plan.form === 'whirl' ? wallAim(from, at) : at); pool -= plan.mana; left = CR.interval(plan, 1); shots++;
      }
      stepCrafts(dt); run.step(dt, w); run.events.length = 0;
    }
    return [+t.toFixed(2), shots];
  };
  window.__names = Object.keys(SCENES);
};

async function scenes(url, browser) {
  const heats = what === 'heats', all = heats ? C.allHeats() : C.all(), TOP = Math.round(all.length / 10), names = [], rows = all.map(r => ({ r, t: {} })), bad = [];
  let next = 0; const SEEDS = +arg || 2;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const p = await B.open(browser, url, { vp: { width: 320, height: 180 } }); await p.evaluate(inPage);
    names.splice(0, 9, ...await p.evaluate(() => __names));
    while (next < all.length) {
      const i = next; next += 20;
      const got = await p.evaluate(([list, SEEDS]) => list.map(r => { try { return __names.map(n => Array.from({ length: SEEDS }, (_, k) => __scene(n, r, k + 1)[0])); } catch (e) { return String(e.stack); } }), [all.slice(i, i + 20), SEEDS]);
      got.forEach((g, k) => { if (typeof g === 'string') bad.push(label(all[i + k]) + ' ' + g); else names.forEach((n, j) => { rows[i + k].t[n] = mean(g[j]); }); });
    }
    if (p.logs.length) bad.push(...p.logs); await p.context().close();
  }));
  console.log(`${all.length} 조합 × 장면 5 × 시드 ${SEEDS}. 오류 ${bad.length}건`); bad.slice(0, 5).forEach(b => console.log('  ' + b));
  const best = {}, top = {};
  console.log('\n장면            가장 빠른 조합                                  초   10위    중간값   상위 ' + TOP + '개의 형태(탄/칼날/회오리/솟음)');
  for (const n of names) {
    const o = [...rows].sort((a, b) => a.t[n] - b.t[n]); best[n] = o[0].t[n]; top[n] = o.slice(0, TOP);
    const f = group(top[n], q => q.r.form, () => 1);
    console.log(`${n.padEnd(10)}  ${label(o[0].r).padEnd(34)} ${best[n].toFixed(1).padStart(6)} ${o[9].t[n].toFixed(1).padStart(6)} ${med(o.map(q => q.t[n])).toFixed(1).padStart(8)}   ${Object.keys(C.FORMS).map(k => (f[k] || []).length).join(' / ')}`);
  }
  const everywhere = rows.filter(q => names.every(n => q.t[n] <= best[n] * 1.5));
  console.log(`\n다섯 장면 모두에서 가장 빠른 것의 1.5배 안에 드는 조합: ${everywhere.length}개 ${everywhere.slice(0, 4).map(q => label(q.r)).join(', ')}`);
  const parts = [['성질', 'prop', C.PROPS], ['형태', 'form', C.FORMS], ['길', 'path', { null: { name: '없음' }, ...C.CATS }], ['끝', 'end', { null: { name: '없음' }, ...C.CATS }]];
  console.log('\n부품마다: 장면별 중간값(초), 상위 10%에 든 횟수(다섯 장면 합)');
  for (const [t, k, list] of parts) for (const v of Object.keys(list)) {
    const mine = rows.filter(q => String(q.r[k]) === v), hits = names.reduce((a, n) => a + top[n].filter(q => String(q.r[k]) === v).length, 0);
    console.log(`  ${t} ${list[v].name.padEnd(5)} ${names.map(n => med(mine.map(q => q.t[n])).toFixed(1).padStart(6)).join('')}   ${hits}`);
  }
  if (heats) { // 불: 장면마다 빠른 10%에 든 수와 다섯 장면의 합. 기준은 어느 불도 45%를 넘지 않고, 다섯 장면 모두의 빠른 10%에 드는 조합이 없는 것
    const H = ['low', 'mid', 'high'], of = (q) => q.r.heat || 'mid', sum = { low: 0, mid: 0, high: 0 }, cat = (q) => C.catOf(q.r) ? C.catKey(C.catOf(q.r)) : '없음', seen = new Set();
    console.log('\n불: 빠른 10%에 든 수 (약 / 보통 / 센)');
    for (const n of names) { const c = { low: 0, mid: 0, high: 0 }; for (const q of top[n]) { c[of(q)]++; sum[of(q)]++; seen.add(cat(q)); } console.log(`  ${n.padEnd(10)} ${H.map(h => c[h]).join(' / ')}`); }
    const total = TOP * names.length, every = rows.filter(q => names.every(n => top[n].includes(q))), four = rows.filter(q => names.filter(n => top[n].includes(q)).length >= 4);
    console.log(`  합 (모두 ${total})  ${H.map(h => sum[h]).join(' / ')}  →  ${H.map(h => Math.round(sum[h] / total * 100) + '%').join(' / ')}   (기준: 어느 불도 45% 이하)`);
    console.log(`  다섯 장면 모두의 빠른 10%에 드는 조합 ${every.length}개 ${every.slice(0, 6).map(q => label(q.r)).join(', ')}. 네 장면 이상 ${four.length}개 ${four.slice(0, 6).map(q => label(q.r)).join(', ')}`);
    console.log(`  빠른 10%에 한 번이라도 든 촉매 ${seen.size}가지 (없음까지 ${C.cats().length + 1}가지 가운데)`);
    { const n = names[3], sec = (q) => C.compile(q.r).secret, o = [...rows].sort((a, b) => a.t[n] - b.t[n]), cw = o.filter(q => sec(q) === 'chimney' && q.r.form === 'whirl'), plain = o.filter(q => !sec(q));
      console.log(`  ${n}: 굴뚝 회오리 7가지 ${cw.map(q => q.t[n].toFixed(1)).join(' / ')}초 (순위 ${cw.map(q => o.indexOf(q) + 1).join(', ')}), 비법이 아닌 가장 빠른 것 ${plain[0].t[n].toFixed(1)}초 ${label(plain[0].r)}`); }
    for (const id of Object.keys(C.SECRETS)) { const S = C.SECRETS[id]; console.log(`  비법 ${S.name}: 장면마다 빠른 10%에 든 수 ${names.map(n => top[n].filter(q => C.compile(q.r).secret === id).length).join(' / ')} (28가지 가운데)`); }
  }
  return { names, bad, rows: rows.map(q => [label(q.r), ...names.map(n => +q.t[n].toFixed(2))]) };
}

/* 봇: 마법 하나만 쓴다. 네 형태가 같은 자리(두 길이 다 보이는 집 북쪽 빈터)에 서서, 21 m 안에서 보이는 가장 가까운 적을 0.7 차지로 쏜다.
   가려서 쏠 적이 없으면 집을 끼고 돌아간다. 솟음만 벽 너머도 겨눈다. 사람처럼: 앞질러 겨눔은 필요한 만큼의 60%만, 쏠 때마다 1.2 m 안에서 빗나간다 */
const bot = () => {
  __T.craftBot = (r, hold = 0.7) => {
    const REACH = 21, HOME = [-2, -30], plan = CR.compile(r), s = CR.fresh(); s.spells.push({ id: 5, ...r, paid: null }); s.slots = [5, 2, 3, 4]; shopData = s; saveShop(); pickCraft(0); // 저장본에 끼운다: 재료를 얻을 때마다 칸을 저장본에서 다시 읽는다
    let off = [0, 0], n = 1, target = null, wait = 0; const v = new THREE.Vector3(), rnd = () => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d) + 0x3c6ef372 | 0; return ((n ^ n >>> 13) >>> 0) / 4294967296; };
    const dist = (f) => Math.hypot(f.x - player.pos.x, f.z - player.pos.z);
    const seen = (f) => { const e = player.pos, l = dist(f); for (let d = 1; d < l - 1; d += 0.6) { v.set(e.x + (f.x - e.x) * d / l, 1.5 - 0.9 * d / l, e.z + (f.z - e.z) * d / l); if (solidHit(v, 0.2)) return false; } return true; };
    return () => {
      __T.walk(0, 0);
      const live = run.foes.filter(alive).sort((a, b) => dist(a) - dist(b));
      if (--wait <= 0 || !target || !alive(target)) { wait = 12; const near = live.filter(f => dist(f) <= REACH); target = plan.form === 'erupt' || plan.form === 'wall' ? near[0] : near.find(seen); }
      const f = target;
      if (!f) {
        charging = false; charge = 0; __T.aim(player.pos.x, 1.7, player.pos.z - 5); const q = live[0];
        if (!q || dist(q) > REACH + 8) { const dx = HOME[0] - player.pos.x, dz = HOME[1] - player.pos.z; if (Math.hypot(dx, dz) > 0.6) __T.walk(...detour(dx, dz)); return; }
        const rx = player.pos.x + 10, rz = player.pos.z + 14, l = Math.hypot(rx, rz), side = Math.sign(rx * (q.z + 14) - rz * (q.x + 10)) || 1;
        __T.walk(-rz / l * side + rx / l * (13 - l) * 0.3, rx / l * side + rz / l * (13 - l) * 0.3); return;
      }
      const d = dist(f), heavy = plan.form === 'bolt' && (plan.prop === 'earth' || plan.path === 'stone'), t = plan.form === 'erupt' ? CR.RISE || 0.45 : plan.form === 'wall' ? 0.5 : plan.form === 'whirl' ? 0 : d / (heavy ? 33 : 44); /* 벽은 오는 길 앞에 세운다 */
      __T.aim(f.x + f.vx * t * 0.6 + off[0], plan.form === 'erupt' || plan.form === 'whirl' || plan.form === 'wall' ? 0 : 0.5 + (plan.form === 'bolt' ? (heavy ? 4 * t * t - 1.4 * t : 1.25 * t * t) : 0), f.z + f.vz * t * 0.6 + off[1]);
      if (!charging) { if (craftRest <= 0) { charging = true; charge = 0; } return; }
      if (charge < hold || mana < plan.mana) return;
      __T.look(); charging = false; castSlot(charge); charge = 0; __T.shots++; const a = rnd() * 6.283, e = rnd() * 1.2; off = [Math.cos(a) * e, Math.sin(a) * e];
    };
    // 시작 자리(집 남쪽)에서 북쪽 빈터로: 집과 탑 사이로 걷지 않고 집 서쪽을 돌아간다
    function detour(dx, dz) { const x = player.pos.x, z = player.pos.z; return z > -24 && x > -19 ? [-20 - x, z > -6 ? -2 - z : 0] : z > -29 && x < -18 ? [0, -1] : [dx, dz]; }
  };
};
async function runs(url, browser) {
  const list = C.all().filter(r => !r.path && !r.end), SEEDS = +arg || 2, jobs = [], out = [];
  for (let s = 1; s <= SEEDS; s++) for (const r of list) jobs.push([r, s]);
  const deep = process.env.ONLY; if (deep) jobs.splice(0, 1e9, ...jobs.filter(([r]) => deep.split(',').includes(r.prop + '-' + r.form)));
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    let p = null, used = 0;
    while (jobs.length) {
      const [r, s] = jobs.shift();
      if (!p || used++ > 5) { if (p) await p.context().close(); p = await B.open(browser, url, { vp: { width: 320, height: 180 } }); used = 0; await p.evaluate(bot); await p.evaluate(() => { prepareKits(); started = locked = playing = true; startOverlay.classList.add('hidden'); }); }
      await p.evaluate(([r, s]) => { startCraftInvasion(s); __seed(s); started = playing = true; __T.bot = __T.craftBot(r); __T.n = 0; __T.skipped = 0; __T.last = ''; __T.log = []; __T.shots = 0; }, [r, s]);
      let q = null; while (!q) q = await p.evaluate(() => __T.advance(300));
      const x = await p.evaluate(() => ({ shots: __T.shots, loot: Object.values(loot).reduce((a, b) => a + b, 0) }));
      out.push({ prop: r.prop, form: r.form, seed: s, win: q.phase === 'won', time: q.time, house: q.integrity, kills: q.stats.kills, crushed: q.stats.crushed, wave: q.wave, ...x, logs: p.logs.length });
    }
    if (p) await p.context().close();
  }));
  const line = (name, a) => console.log(`${name.padEnd(8)} 이김 ${a.filter(q => q.win).length}/${a.length}  집 ${(mean(a.map(q => q.house)) * 100).toFixed(0).padStart(3)}%  시간 ${mean(a.map(q => q.time)).toFixed(0).padStart(4)}초  발 ${mean(a.map(q => q.shots)).toFixed(0).padStart(3)}  쓰러뜨림 ${mean(a.map(q => q.kills)).toFixed(0).padStart(3)}  재료 ${mean(a.map(q => q.loot)).toFixed(0).padStart(3)}`);
  console.log('형태마다'); for (const k of Object.keys(C.FORMS)) { const a = out.filter(q => q.form === k); if (a.length) line(C.FORMS[k].name, a); }
  console.log('성질마다'); for (const k of Object.keys(C.PROPS)) { const a = out.filter(q => q.prop === k); if (a.length) line(C.PROPS[k].name, a); }
  console.log('\n집 온전도 평균% (이긴 판/전체, 시간초)'); console.log('        ' + Object.values(C.FORMS).map(f => f.name.padStart(13)).join(''));
  for (const k of Object.keys(C.PROPS)) console.log(C.PROPS[k].name.padEnd(6) + Object.keys(C.FORMS).map(f => { const a = out.filter(q => q.prop === k && q.form === f); return a.length ? `${(mean(a.map(q => q.house)) * 100).toFixed(0)} (${a.filter(q => q.win).length}/${a.length}, ${mean(a.map(q => q.time)).toFixed(0)})`.padStart(15) : ''.padStart(15); }).join(''));
  console.log('경고·오류 ' + out.reduce((a, q) => a + q.logs, 0)); return out;
}
(async () => {
  const s = await B.serve(), b = await B.launch(), t = Date.now();
  try { const out = await (what === 'runs' ? runs : scenes)(s.url, b); if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out)); console.log(`(${Math.round((Date.now() - t) / 1000)}초)`); } finally { await b.close(); s.close(); }
})();
