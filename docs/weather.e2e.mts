/* 오늘의 날씨를 실제 게임 페이지에서 확인한다: node docs/weather.e2e.mts [이름 일부]   화면은 그리지 않고 진행만 돌린다. 속도는 재지 않는다 */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '', KEY = 'wizard-sandbox:weather:v1', PHONE = { v: 1, preset: 'custom', shadows: false, particles: 0.7, resolution: 1, fpsCap: 60 };
const tests: any[] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const enter = (p: any) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; __T.frames(5); JourneyRules.skip(Journey.save()); window.at = (x: number, z: number) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  window.only = (kind: string, n: number) => { let k = 0; run.foes = run.foes.filter((f: any) => f.kind === kind && k++ < n || (V.dropFoe(f.id), false)); return run.foes[0]; };
  window.shoot = (slot: number) => { charging = false; charge = 0; mana = 100; craftRest = 0; pickCraft(slot); release(1); };
});

test('첫날은 맑다. 넉넉히 지내고 돌아오면 다음 날이 되고, 껐다 켜도 이어진다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(([KEY]: string[]) => {
    only('none', 0); const day0 = V.air.day, sky0 = V.air.now, room0 = document.getElementById('room')?.textContent; at(3, 70); __T.frames(30); at(2, 30); __T.frames(30); const short = V.air.day;
    at(3, 70); __T.frames(10); V.air.step(200, true); at(2, 30); __T.frames(30); const day1 = V.air.day; at(3, 70); __T.frames(300); const now = V.air.now, want = WeatherRules.today('dusk', 1), kept = localStorage.getItem(KEY); leaveInvasion(); enterField(); return { day0, sky0, room0, short, day1, now, want, kept, again: V.air.day, first: V.air.now };
  }, [KEY]); console.log('      ' + JSON.stringify(r)); assert.equal(r.day0, 0); assert.equal(r.sky0, 'clear'); assert.equal(r.short, 0, '잠깐 나갔다 오면 하루가 가지 않는다'); assert.equal(r.day1, 1); assert.equal(r.now, r.want); assert.equal(JSON.parse(r.kept).day, 1); assert.equal(r.again, 1); assert.equal(r.first, r.want);
});
test('망가진 날씨 저장은 첫날로 읽고, 의뢰·공방 저장은 그대로다', {}, async (p) => {
  const r = await p.evaluate(([KEY]: string[]) => { const out: any[] = []; for (const bad of ['', '{', 'null', '{"v":2,"day":4}', '{"v":1,"day":-3}', '{"v":1,"day":1.5}', '{"v":1,"day":"x"}']) { localStorage.setItem(KEY, bad); out.push(WeatherView.load()); } localStorage.setItem(KEY, '{"v":1,"day":7}'); return [out, WeatherView.load()]; }, [KEY]); assert.deepEqual(r, [Array(7).fill(0), 7]);
});
test('나서기 전에 보인다: 의뢰 창에 사흘 예보가 있고, 문에 다가가면 한 번 말한다', { vp: { width: 412, height: 915 }, touch: true, gfx: PHONE }, async (p) => {
  await p.evaluate(([KEY]: string[]) => localStorage.setItem(KEY, '{"v":1,"day":1}'), [KEY]); await enter(p);
  const r = await p.evaluate(() => { only('none', 0); const want = V.air.forecast(3).map((k: string) => WeatherRules.NAME[k]); Journey.show('quest'); const days = [...document.querySelectorAll<HTMLElement>('.wt-day')], box = days.map(d => d.getBoundingClientRect()), text = days.map(d => d.innerText.replace(/\s+/g, ' ')); const small = Math.min(...[...document.querySelectorAll('.wt-board *')].filter(e => e.textContent).map(e => parseFloat(getComputedStyle(e).fontSize)));
    const over = days.some(d => d.scrollWidth > d.clientWidth + 1), out = box.some(b => b.left < 0 || b.right > innerWidth); Journey.close(); const said = new Set<string>(); at(2, 20); __T.frames(120); const look = () => { __T.frames(20); const t = (document.getElementById('field-tip') || document.body).innerText; if (/오늘은/.test(t)) said.add('오늘은'); }; look(); const far = said.size; at(3, 42); for (let i = 0; i < 12; i++) look(); return { want, text, small, over, out, far, near: said.size }; });
  console.log('      ' + JSON.stringify(r)); assert.equal(r.text.length, 3); r.want.forEach((w: string, i: number) => assert.ok(r.text[i].includes(w), w)); assert.ok(r.text[1].includes('얼음 강해짐'), r.text[1]); assert.ok(r.small >= 12, '글자 ' + r.small); assert.ok(!r.over && !r.out); assert.equal(r.far, 0); assert.equal(r.near, 1);
});
test('날씨만으로 주인공의 체력은 줄지 않는다: 다섯 날씨의 들과 개울과 웅덩이에서', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { only('none', 0); return WeatherRules.KINDS.map((k: string) => { V.air.hold(k); V.field.hp = 60; let low = 60; for (const [x, z] of [[6, 100], [5, 118], [-20, 150], [8, 230]]) { at(x, z); for (let i = 0; i < 240; i++) { __T.walk(Math.sin(i / 40), Math.cos(i / 40)); __frame(); low = Math.min(low, V.field.hp); } } return [k, low]; }); });
  console.log('      ' + JSON.stringify(r)); for (const [k, low] of r) assert.ok(low >= 60, k);
});
test('맑은 날 걸음은 그대로고, 강풍은 등지면 빠르고 마주하면 느리고, 한파의 개울은 미끄럽다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { only('none', 0); const go = (sky: string, sx: number, sz: number, w = 0) => { V.air.hold(sky); at(3, 78); __T.walk(0, 0); __T.frames(30); const d = w ? [V.air.wind.x * w, V.air.wind.z * w] : [sx, sz]; __T.walk(d[0], d[1]); __T.frames(30); const a = player.pos.clone(); __T.frames(30); const l = Math.hypot(player.pos.x - a.x, player.pos.z - a.z); __T.walk(0, 0); return l; };
    const slide = (sky: string) => { V.air.hold(sky); const S = F.STREAM, a = S[2], b = S[3], l = Math.hypot(b[0] - a[0], b[1] - a[1]); at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); __T.frames(20); __T.walk((b[0] - a[0]) / l, (b[1] - a[1]) / l); __T.frames(24); __T.walk(0, 0); const p0 = player.pos.clone(); __T.frames(40); return Math.hypot(player.pos.x - p0.x, player.pos.z - p0.z); };
    const c = go('clear', 0, 1); return { clear: c, back: go('gale', 0, 0, 1) / go('clear', V.air.wind.x, V.air.wind.z), face: go('gale', 0, 0, -1) / go('clear', -V.air.wind.x, -V.air.wind.z), wet: slide('clear'), ice: slide('cold') }; });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.back > 1.04 && r.back < 1.12, '등질 때 ' + r.back); assert.ok(r.face < 0.96 && r.face > 0.88, '마주할 때 ' + r.face); assert.ok(r.ice > r.wet * 2, '미끄러짐');
});
test('같은 마법의 피해가 날씨를 따라 달라진다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const f = only('horn', 1), hit = (sky: string, slot: number) => { V.air.hold(sky); V.field.hp = 100; at(6, 70); f.x = f.hx = 6; f.z = f.hz = 78; f.y = 0; f.hp = f.max = 9999; f.act = 'stun'; f.t = -20; f.wet = f.burn = f.frozen = 0; f.thaw = 9; __T.frames(8); f.wet = 0; f.x = 6; f.z = 78; __T.aim(f.x, 1, f.z); __T.look(); const h = f.hp; shoot(slot); let most = 0; for (let i = 0; i < 60; i++) { const b = f.hp; __frame(); most = Math.max(most, b - f.hp); } return h - f.hp > 0 ? most : 0; };
    const out: any = {}; for (const [n, s] of [['fire', 0], ['water', 1]] as [string, number][]) { const base = hit('clear', s); out[n] = Object.fromEntries(['rain', 'drought', 'gale', 'cold'].map(k => [k, +(hit(k, s) / base).toFixed(2)])); } return out; });
  console.log('      ' + JSON.stringify(r)); const near = (a: number, b: number, w: string) => assert.ok(Math.abs(a - b) < 0.12, `${w} ${a}, 바란 값 ${b}`); near(r.fire.rain, 0.7, '비 속의 불'); near(r.fire.drought, 1.5, '가뭄의 불'); near(r.fire.gale, 1, '강풍의 불'); near(r.water.drought, 0.7, '가뭄의 물');
});
test('가뭄에 불을 쏘면 풀에 붙고, 물을 쏘면 꺼진다. 맑은 날에는 붙지 않는다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { only('none', 0); const fire = (sky: string) => { V.air.hold(sky); at(-2, 97); player.yaw = Math.PI + 0.35; player.pitch = -0.28; __T.frames(10); __T.look(); shoot(0); let most = 0; for (let i = 0; i < 90; i++) { __frame(); most = Math.max(most, V.air.flames.length); } return most; };
    const clear = fire('clear'), dry = fire('drought'), f = V.air.flames[0]; let out = -1; if (f) { V.air.douse(f.x, f.z, 1); out = V.air.flames.includes(f) ? 1 : 0; } return { clear, dry, out }; }); console.log('      ' + JSON.stringify(r)); assert.equal(r.clear, 0); assert.ok(r.dry > 0); assert.equal(r.out, 0);
});
test('한파: 언 개울을 내달리던 뿔멧이 넘어지고, 물을 맞은 여우는 언다. 불을 맞으면 녹는다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    V.air.hold('cold'); at(6, 70); const S = F.STREAM[2], h = only('horn', 1); h.x = S[0]; h.z = S[1]; h.act = 'dash'; h.t = 0; h.swing = {}; h.bit = true; __T.frames(20); __draw(); const horn = h.act;
    leaveInvasion(); enterField(); V.air.hold('cold'); at(6, 70); const f = only('fox', 1); f.x = f.hx = 6; f.z = f.hz = 77; f.y = 0; f.hp = f.max = 999; const hit = (slot: number) => { f.x = 6; f.z = 77; __T.aim(6, 0.5, 77); __T.look(); shoot(slot); let most = 0; for (let i = 0; i < 90 && !(most > 0 && slot === 1); i++) { __frame(); most = Math.max(most, f.frozen || 0); if (slot === 0 && f.burn > 0) break; } __draw(); return most; }; const ice = hit(1), left = f.frozen; __T.frames(6); hit(0); return { horn, ice, left, after: f.frozen };
  }); console.log('      ' + JSON.stringify(r)); assert.equal(r.horn, 'stun'); assert.ok(r.ice > 1.5 && r.left > 0); assert.equal(r.after, 0);
});
test('얼음 마법: 한파에 1.5배로 아프고, 두 번 맞은 적은 얼고, 맞은 자리에 서리가 남는다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const s = shopSave(); for (const m of CR.MATS) s.mats[m] = 40; CR.make(s, CR.recipe('ice', 'bolt'), '', true); CR.equip(s, 0, s.spells[s.spells.length - 1].id); syncLoadout();
    const f = only('horn', 1), shot = () => { f.x = 6; f.z = 78; f.kx = f.kz = 0; __T.aim(6, 1, 78); __T.look(); const h = f.hp; shoot(0); let most = 0; for (let i = 0; i < 60; i++) { const b = f.hp; __frame(); most = Math.max(most, b - f.hp); if (f.hp < h && i > 40) break; } __draw(); return most; };
    const set = (sky: string) => { V.air.hold(sky); V.field.hp = 100; at(6, 70); f.hx = 6; f.hz = 78; f.y = 0; f.hp = f.max = 9999; f.act = 'stun'; f.t = -20; f.wet = f.burn = f.frozen = f.chill = f.thaw = f.nip = 0; run.zones.length = 0; __T.frames(8); f.wet = 0; };
    set('clear'); f.act = 'rest'; const a = shot(), chill = f.chill, first = f.frozen, zones = run.zones.map((z: any) => z.slow); __T.frames(20); shot(); const second = f.frozen; set('cold'); f.wet = 0; const b = shot(); return { ratio: +(b / a).toFixed(2), chill, first, second, zones };
  }); console.log('      ' + JSON.stringify(r)); assert.ok(Math.abs(r.ratio - 1.5) < 0.12, '한파의 얼음 ' + r.ratio); assert.ok(r.chill > 1 && !r.first); assert.ok(r.second > 0.5, '두 번째에 언다'); assert.deepEqual(r.zones, [0.6]);
});
test('들판을 나가면 날씨의 그림이 남지 않고, 자유 모드와 던전에는 날씨가 없다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { V.air.hold('cold'); at(6, 100); __T.frames(30); __draw(); const on = V.air.now; leaveInvasion(); const off = V.air; __T.frames(10); __draw(); return { on, off: off === null }; }); assert.deepEqual(r, { on: 'cold', off: true });
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), br = await B.launch(); let bad = 0;
  try { for (const [name, opt, f] of tests.filter(t => t[0].includes(pick))) { const p = await B.open(br, s.url, { ...opt, fieldOnly: true }); try { await f(p); const err = await p.evaluate(() => document.getElementById('error-box')!.textContent); assert.equal(err, ''); assert.deepEqual(p.logs, []); console.log('확인  ' + name); } catch (e: any) { bad++; console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } await p.context().close(); } } finally { await br.close(); s.close(); }
  if (bad) { console.log(`${bad}가지 실패`); process.exit(1); } console.log('모두 확인');
})();
