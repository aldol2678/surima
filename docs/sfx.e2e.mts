/* 고른 효과음 12개가 맞는 마법에서 불리는지 실제 게임 페이지에서 확인한다: node docs/sfx.e2e.mts [이름 일부]
   무엇이 언제 불렸는지만 본다. 어떻게 들리는지는 사람이 들어야 안다. */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), { chromium } = require('playwright');
const only = process.argv[2] || '';
const tests: [string, (b: any, url: string) => Promise<void>][] = [], test = (name: string, f: (b: any, url: string) => Promise<void>) => { tests.push([name, f]); };
const PROPS: Record<string, string> = { fire: 'impact_fire', water: 'impact_water', wind: 'impact_wind', earth: 'impact_earth', steam: 'impact_steam', storm: 'impact_firestorm', lava: 'impact_lava' };
const FORMS: Record<string, string> = { bolt: 'cast_projectile', blade: 'cast_blade', whirl: 'cast_whirlwind', erupt: 'cast_burst' };

/* 시험 도구(invasion.bot.js)는 소리를 떼고 페이지를 연다. 떼기 전에 챙겨 둔 소리 장치를 도로 붙이고, 트는 것마다 적는다.
   picked: 고른 소리(틀었거나 묻어 간 것), code: 코드 소리가 튼 음원 수, starts: 고른 소리의 [시작 위치, 길이] */
const listen = async (b: any, url: string, o: any = {}) => {
  const keep = { newContext: async (c: any) => { const x = await b.newContext(c); await x.addInitScript(() => { (window as any).realAudio = window.AudioContext; }); return x; } };
  const p = await B.open(keep, url);
  await p.evaluate((o: any) => {
    const G: any = window; G.AudioContext = G.realAudio;
    const L: any = G.L = { picked: [], code: 0, starts: [], clear() { L.picked = []; L.code = 0; L.starts = []; } }; let mine = false;
    const S = G.SpellSfx, play = S.play; S.play = (...a: any[]) => { mine = true; const ok = play(...a); mine = false; if (ok) L.picked.push(a[0]); return ok; };
    for (const T of ['AudioBufferSourceNode', 'OscillatorNode']) { const P = G[T].prototype, was = P.start; P.start = function (...a: any[]) { if (mine) L.starts.push([a[1] || 0, this.buffer.duration]); else L.code++; return was.apply(this, a); }; }
    if (o.broken) for (const k of o.broken) G.SpellSounds[k] = 'AAAA';
    if (o.slow) S.load = () => {};
    if (!o.mute) G.audio();
  }, o);
  if (!o.mute && !o.slow) await p.evaluate(async () => { const G: any = window; await G.SpellSfx.load(null); for (let i = 0; i < 100 && G.eval('AC').state !== 'running'; i++) await new Promise(r => setTimeout(r, 20)); if (G.eval('AC').state !== 'running') throw Error('소리가 흐르지 않음'); });
  return p;
};
const uniq = (a: string[]) => [...new Set(a)].sort();
const spells = (p: any) => p.evaluate(`(() => { const out = {}; started = playing = locked = true; startOverlay.classList.add('hidden');
  SPELLS.slice(0, 7).forEach((s, i) => { player.pos.set(0, 1.7, 13); player.yaw = 0; player.pitch = 0; L.clear(); castSpell(i, 0.5); const cast = { picked: [...L.picked], code: L.code };
    for (let n = 0; n < 200 && projectiles.length; n++) __frame(); out[s.id] = { cast, picked: [...L.picked] }; });
  L.clear(); selectSpell(7); const W = innerWidth, H = innerHeight; cleaveBegin(W * .2, H * .5, 'm'); cleaveMove(W * .8, H * .45); __frame(); cleaveEnd(); const before = L.picked.length; L.code = 0; cleaveFire(); out.cleave = { cast: { picked: L.picked.slice(before), code: L.code }, picked: L.picked.slice(before) };
  return out; })()`);
const craftAll = (p: any, enter: string) => p.evaluate(`(async () => { ${enter}; const out = {};
  for (const prop of ${JSON.stringify(Object.keys(PROPS))}) for (const form of ${JSON.stringify(Object.keys(FORMS))}) {
    await new Promise(r => setTimeout(r, 70)); clearSpells(); const plan = CR.compile(CR.recipe(prop, form)), from = player.pos.clone(), d = new THREE.Vector3(0, -0.25, -1).normalize(), spot = new THREE.Vector3(player.pos.x, 0, player.pos.z - 5);
    L.clear(); castCraft(plan, 1, from, d, spot); const cast = [...L.picked], code = L.code; for (let i = 0; i < 90 && crafts.length; i++) __frame(); out[prop + ' ' + form] = { cast, code, all: [...L.picked] }; }
  return out; })()`);
const checkCraft = (r: any) => {
  assert.equal(Object.keys(r).length, 28);
  for (const [k, v] of Object.entries<any>(r)) { const [prop, form] = k.split(' '); assert.ok(v.cast.includes(FORMS[form]), k + ' 발사: ' + v.cast); assert.deepEqual(uniq(v.cast), uniq(form === 'whirl' ? [FORMS.whirl, PROPS[prop]] : [FORMS[form]]), k); assert.equal(v.code, 0, k + ': 쏠 때 코드 소리가 겹침 ' + v.code);
    assert.deepEqual(uniq(v.all.filter((n: string) => n.startsWith('cast_'))), [FORMS[form]], k); assert.ok(v.all.filter((n: string) => n.startsWith('impact_')).every((n: string) => n === PROPS[prop]), k + ' 착탄: ' + v.all); if (form !== 'blade') assert.ok(v.all.includes(PROPS[prop]), k + ' 착탄 없음'); }
};

test('본편 주문 일곱과 가르기: 저마다 제 소리', async (b, url) => {
  const p = await listen(b, url), r = await spells(p), P = 'cast_projectile';
  const want: Record<string, string[]> = { fire: [P, 'impact_fire'], water: ['impact_water'], wind: ['cast_blade', 'impact_wind'], earth: [P, 'impact_earth'], steam: [P, 'impact_steam'], firestorm: ['cast_whirlwind', 'impact_firestorm'], lava: ['impact_lava'], cleave: ['cleave'] };
  for (const k in want) { assert.deepEqual(uniq(r[k].picked), want[k].sort(), k); assert.equal(r[k].cast.code, 0, k + ': 코드 소리가 겹침'); }
});
test('공방 마법 28가지, 사격장: 형태는 발사음, 성질은 착탄음', async (b, url) => { checkCraft(await craftAll(await listen(b, url), 'enterRange(); started = playing = locked = true')); });
test('공방 마법 28가지, 들판: 던전과 들판의 다른 소리 길도 같다', async (b, url) => {
  const p = await listen(b, url);
  await p.evaluate(`canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); __T.frames(5)`);
  // 들판은 적과 발소리가 코드 소리를 내므로 겹침은 쏘는 순간만 본다. 지팡이 섬광음은 castCraft 밖에 있다
  checkCraft(await craftAll(p, 'clearFoes()'));
});
test('공방 마법 28가지, 던전 첫 방', async (b, url) => {
  const p = await listen(b, url);
  await p.evaluate(`canvas.requestPointerLock = () => {}; __seed(11); enterDungeon(); locked = playing = started = true; document.body.classList.add('playing'); __T.frames(20); DungeonView.skip(); __T.frames(3); player.pos.set(0, player.pos.y, 8)`);
  checkCraft(await craftAll(p, 'clearFoes()'));
});
test('날을 맞히면 착탄음이 난다 (사격장, 들판)', async (b, url) => {
  for (const enter of ['enterRange()', 'canvas.requestPointerLock = () => {}; enterField()']) {
    const p = await listen(b, url), r = await p.evaluate(`(() => { __seed(11); ${enter}; started = playing = locked = true; __frame(); const f = run.foes.find(alive), to = new THREE.Vector3(f.x, f.y + .6, f.z), from = to.clone(); from.z += 3; L.clear();
      castCraft(CR.compile(CR.recipe('storm', 'blade')), 1, from, to.clone().sub(from).normalize(), to); for (let i = 0; i < 30 && crafts.length; i++) __frame(); return [...L.picked]; })()`);
    assert.deepEqual(uniq(r), ['cast_blade', 'impact_firestorm'], enter);
  }
});
test('boom을 같이 쓰던 곳과 다른 코드 소리는 그대로다', async (b, url) => {
  const p = await listen(b, url), r = await p.evaluate(`(() => { const o = {}; for (const k in SFX) { L.clear(); SFX[k](true); o[k] = [L.picked.length, L.code]; } return o; })()`);
  assert.deepEqual(r, { cast: [0, 1], boom: [0, 2], splash: [0, 1], slash: [0, 1], thud: [0, 2], steam: [0, 1], lava: [0, 2], freeze: [0, 2], cleave: [0, 3], reset: [0, 2], select: [0, 1] });
});
test('대신 나는 소리: 아직 안 풀렸으면 전부, 하나만 깨졌으면 그것만 코드 소리', async (b, url) => {
  let p = await listen(b, url, { slow: true }), r = await spells(p);
  for (const k in r) { assert.deepEqual(r[k].picked, [], k); assert.ok(r[k].cast.code > 0, k + ': 아무 소리도 나지 않음'); }
  p = await listen(b, url, { broken: ['impact_water', 'cleave'] }); r = await spells(p);
  for (const k of ['water', 'cleave']) { assert.deepEqual(r[k].picked, [], k); assert.ok(r[k].cast.code > 0, k); }
  assert.deepEqual(uniq(r.lava.picked), ['impact_lava']); assert.equal(r.lava.cast.code, 0);
});
test('소리 장치가 없거나 멈춰 있으면: 고른 소리도 나지 않고, 멈춘 동안 쌓이지 않는다', async (b, url) => {
  let p = await listen(b, url, { mute: true }), r = await p.evaluate(`window.AudioContext = undefined`).then(() => spells(p));
  for (const k in r) assert.deepEqual([r[k].picked, r[k].cast.code], [[], 0], k);
  p = await listen(b, url); r = await p.evaluate(`(async () => { await AC.suspend(); AC.resume = async () => {}; L.clear(); for (let i = 0; i < 20; i++) spellSfx('impact_fire', () => SFX.boom(false)); return [L.picked.length, SpellSfx.playing().length]; })()`);
  assert.deepEqual(r, [0, 0]);
});
test('고른 소리는 코드 소리와 같은 길로 나간다: 그 길을 0으로 줄이면 함께 들리지 않는다', async (b, url) => {
  const p = await listen(b, url), r = await p.evaluate(`(async () => { const g = AC.createGain(), a = AC.createAnalyser(), d = new Float32Array(a.fftSize), was = Stage.bus; g.connect(a); a.connect(AC.destination); Stage.bus = () => g;
    const top = async (v, f) => { g.gain.value = v; await new Promise(r => setTimeout(r, 300)); f(); let m = 0; for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 15)); a.getFloatTimeDomainData(d); for (const x of d) m = Math.max(m, Math.abs(x)); } return m; };
    const s = () => spellSfx('impact_fire', SFX.boom), c = () => SFX.thud(), o = [await top(1, s), await top(0, s), await top(1, c), await top(0, c)]; Stage.bus = was; return o; })()`);
  assert.ok(r[0] > 0.01 && r[2] > 0.01, '켰을 때 ' + r); assert.ok(r[1] < 1e-4 && r[3] < 1e-4, '줄였을 때 ' + r);
});
test('겹침: 같은 순간은 하나, 같은 소리 셋, 모두 합쳐 열까지', async (b, url) => {
  const p = await listen(b, url), r = await p.evaluate(`(async () => { const wait = (ms) => new Promise(r => setTimeout(r, ms)), all = Object.keys(SpellSfx.MIX), o = {}; L.clear();
    for (let i = 0; i < 30; i++) spellSfx('impact_steam', SFX.steam); o.once = [L.starts.length, L.code]; let same = 0, total = 0;
    for (let i = 0; i < 8; i++) { await wait(90); spellSfx('impact_steam', SFX.steam); same = Math.max(same, SpellSfx.playing().length); } o.same = same;
    for (let i = 0; i < 3; i++) { await wait(90); for (const n of all) spellSfx(n, SFX.steam); total = Math.max(total, SpellSfx.playing().length); } o.total = total; o.code = L.code; await wait(2600); o.left = SpellSfx.playing().length; return o; })()`);
  assert.deepEqual(r, { once: [1, 0], same: 3, total: 10, code: 0, left: 0 });
});
test('늦게 커지는 두 소리는 앞을 건너뛰어 튼다', async (b, url) => {
  const p = await listen(b, url), r = await p.evaluate(`(async () => { L.clear(); for (const n of ['impact_firestorm', 'cast_whirlwind', 'impact_fire']) spellSfx(n, SFX.cast); return L.starts.map(s => s[0]); })()`);
  assert.deepEqual(r, [0.35, 0.3, 0]);
});
test('폰: 첫 터치 전에는 소리 장치를 만들지 않고, 시작을 누르면 열두 개가 풀린다', async () => {
  const s = await B.serve({ fieldOnly: true }); /* 본편의 진짜 시작 단추를 누른다 */
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(), errs: string[] = []; p.on('pageerror', (e: Error) => errs.push(e.message)); p.on('console', (m: any) => { if (/AudioContext/.test(m.text())) errs.push(m.text()); });
    await p.goto(s.url); await p.waitForFunction('typeof physReady !== "undefined" && physReady', null, { timeout: 60000 });
    assert.equal(await p.evaluate('AC === null && !SpellSfx.ready("cleave", { state: "running" })'), true);
    const box = await p.locator('#field-btn').boundingBox(); await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForFunction('AC && AC.state === "running" && Object.keys(SpellSfx.MIX).every(n => SpellSfx.ready(n, AC))', null, { timeout: 20000 });
    assert.deepEqual(errs, []);
  } finally { await b.close(); s.close(); }
});

const s = await B.serve(), list = tests.filter(t => t[0].includes(only)), fails: string[] = []; let ok = 0;
const lane = async () => { // 소리 시계는 진짜 시간으로 흐르므로 한 번에 둘까지만 돌린다
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  for (let t; (t = list.shift());) { const at = Date.now(); try { await t[1](b, s.url); ok++; console.log(`확인  ${t[0]}  (${Math.round((Date.now() - at) / 1000)}초)`); } catch (e: any) { fails.push(t[0]); console.log('실패  ' + t[0] + '\n' + (e.stack || e).toString().slice(0, 900)); } for (const c of b.contexts()) await c.close(); }
  await b.close();
};
await Promise.all([lane(), lane()]); s.close();
console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
