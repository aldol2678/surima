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
    if (mode === 'field') { w.__T.prepareCircle(5); enterField(); } else if (mode === 'dungeon') enterDungeon(); else if (mode === 'shop') openShop();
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
  /* 날씨 다섯: 스물아홉 속성을 돌아가며. 엔진이 그 날씨의 젖음·추위·가뭄·바람을 읽는다 */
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
  /* 파인 구덩이와 쌓은 흙 위에서 스물아홉 속성. 자국은 땅의 지도에서 높이를 얻고, 그림은 파인 만큼 낮은 곳에서 난다 */
  async dug(url, browser) {
    const p = await open(browser, url, 'field'), r = await p.evaluate((props: string[]) => {
      const w = window as any, V = w.V, F = w.fx(), bad: string[] = [], cast = (prop: string, form: string, x: number, z: number): void => { const plan = w.R.compile(w.R.recipe(prop, form)); V.splash({ plan, c: 1, seen: new Map() }, new THREE.Vector3(x, 0.5, z), w.R.radiusAt(plan.radius, 1), 1, new THREE.Vector3(0, 0, 1)); }, run = (n: number): void => { for (let i = 0; i < n; i++) { V.field.hp = 100; w.__frame(); } };
      w.empty(); V.air.hold('clear'); w.at(8, 192, Math.PI, -0.25); run(20); for (let i = 0; i < 3; i++) { cast('dense-fire', 'bolt', 8, 201); run(40); } const pit = V.earth.at(8, 201); for (let i = 0; i < 4; i++) { cast('earth', 'erupt', 20, 201); run(40); } const heap = V.earth.at(20, 201);
      for (const prop of props) for (const x of [8, 20]) { const was = F.stats.impacts; cast(prop, 'bolt', x, 201); run(4); const n = w.many(); run(30); if (F.stats.impacts <= was || !n || !w.sane()) bad.push(prop + ' ' + x); } w.__draw(); return { pit, heap, bad, dug: F.dug };
    }, PROPS); assert.ok(r.pit < -0.2 && r.heap > 0.3, JSON.stringify(r)); assert.equal(r.dug, true, '자국이 파인 땅의 지도를 읽지 않는다'); assert.deepEqual(r.bad, []); await clean(p); await p.context().close(); return `깊이 ${r.pit.toFixed(2)} m와 높이 ${r.heap.toFixed(2)} m에서 스물아홉 속성`;
  },
  /* 적의 예고: 8 m 앞의 둥근 예고(반지름 2.2 m) 한가운데에 솟음을 터뜨려도 둘레가 읽힌다. 예고가 있을 때와 없을 때의 화면을 견준다 */
  async warn(url, browser) {
    const p = await open(browser, url, 'field', { width: 390, height: 844 }, true), r: [string, number][] = await p.evaluate((props: string[]) => {
      const w = window as any, V = w.V, K = DungeonView.kit, X = -5, Z = 168, R = 2.2; w.empty(); V.air.hold('clear'); w.at(X, 160, Math.PI, -0.16); w.__T.frames(40); const gl = renderer.getContext() as WebGLRenderingContext, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, v = new THREE.Vector3(), hide = [...K.meshes(), w.fx().group], quads = V.set.alarm.m, out: [string, number][] = [];
      const px = (): Uint8Array => { renderer.render(scene, camera); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, far = (a: Uint8Array, b: Uint8Array, i: number): number => Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
      const seen = (): number => { const on = hide.map((m: any) => m.visible), A = px(); quads.visible = false; const B = px(); hide.forEach((m: any) => { m.visible = false; }); const D = px(); quads.visible = true; const C = px(); hide.forEach((m: any, i: number) => { m.visible = on[i]; }); let ok = 0, all = 0; for (let i = 0; i < 120; i++) { const t = i / 60 * Math.PI; let was = 0, now = 0; for (let d = -0.3; d <= 0.18; d += 0.04) { const x = X + Math.sin(t) * (R + d), z = Z + Math.cos(t) * (R + d); v.set(x, w.F.groundY(x, z) + 0.05, z).project(camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; const k = (Math.round((v.y + 1) / 2 * (H - 1)) * W + Math.round((v.x + 1) / 2 * (W - 1))) * 4; was = Math.max(was, far(C, D, k)); now = Math.max(now, far(A, B, k)); } if (was < 45) continue; all++; if (now > was * 0.45) ok++; } return Math.round(100 * ok / Math.max(1, all)); };
      let rock: any = null; const step = (n: number): void => { while (n--) { V.field.hp = 100; if (!V.field.shots.includes(rock)) { V.field.shots.length = 0; V.field.shots.push(rock = { kind: 'rock', x: X, y: -30, z: Z, vx: 0, vy: 0, vz: 0, g: 0, r: 0.1, damage: 0, life: 0.7, full: 1, tx: X, tz: Z, boom: R, who: null }); } rock.life = 0.7; rock.y = -30; w.__frame(); } }; step(4); out.push(['없음', seen()]);
      for (const prop of props) { loadout[0] = w.R.compile(w.R.recipe(prop, 'erupt')); pickCraft(0); mana = 100; craftRest = 0; scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); const from = new THREE.Vector3(X, 1.6, 160.6), at = new THREE.Vector3(X, w.F.groundY(X, Z), Z); castCraft(loadout[0], 1, from, at.clone().sub(from).normalize(), at); let least = 100; step(36); for (let i = 0; i < 3; i++) { step(8); least = Math.min(least, seen()); } out.push([prop, least]); step(200); } return out;
    }, PROPS), l = r.slice(1).map(v => v[1]).sort((a, b) => a - b); assert.equal(r[0]![1], 100); assert.ok(l[0]! >= 60 && l[14]! >= 90, r.map(v => v.join(':')).join(' ')); await clean(p); await p.context().close(); return `솟음 스물아홉이 가장 많이 가릴 때 둘레의 최소 ${l[0]}%, 가운데 ${l[14]}%가 읽힌다`;
  },
  /* 엔진만 따로 그려 본다. 가는 쪽을 보고 서는 고리는 곧게 위를 보아도(들러붙은 탄) 보인다: 꼭짓점 셰이더의 자리가 NaN이면 사라진다. 오래 켜 두면 쉴 때 시계가 되돌아간다. 자리를 옮기면 앞 자리의 빛이 남지 않는다 */
  async alone(url, browser) {
    const p = await open(browser, url, 'field'), r = await p.evaluate(() => {
      const N = 160, r3 = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }); r3.setPixelRatio(1); r3.setSize(N, N); const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100), fx: any = Vfx.make({ tier: 3, cell: 128 }), gl = r3.getContext(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), seen: Record<string, number> = {}; S.background = new THREE.Color(0.35, 0.4, 0.3); S.add(fx.group); cam.position.set(0, 4, 6); cam.lookAt(0, 0.8, 0); cam.updateMatrixWorld();
      const px = (): Uint8Array => { const b = new Uint8Array(N * N * 4); r3.render(S, cam); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      for (const [name, vy, vz] of [['위로', 0.01, 0], ['멈춤', 0, 0], ['앞으로', 0, 1]] as [string, number, number][]) { fx.reset(); fx.update(1 / 60); const B = px(); fx.sprite(fx.layers.sprites.spawn(fx.time + 1), 0, 0.8, 0, 0, 0, vy, vz, 1, 1, 1, 0, 0.4, Vfx.R.ART.ring, Vfx.R.ROW.sound ?? 0, 0, 0, 0.8, 0.8, 0, 1, 3, 0, 0, 0); for (let i = 0; i < 12; i++) fx.update(1 / 60); const A = px(); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i]! - B[i]!) + Math.abs(A[i + 1]! - B[i + 1]!) + Math.abs(A[i + 2]! - B[i + 2]!) > 12) n++; seen[name] = n; }
      fx.reset(); fx.time = 2000; fx.update(1 / 60); const idle = fx.time; fx.time = 2000; fx.craft({ prop: 'fire', form: 'bolt', c: 1, pos: V(0, 1, 0), vel: V(1, 0, 0), side: V(0, 0, 1), size: 0.4 }); fx.update(1 / 60); const flying = fx.time; fx.u.uLc.value[0].set(1, 1, 1); fx.world({ ground: () => 0, light: { amb: V(0.5, 0.5, 0.5), dir: V(0, 1, 0), sun: V(0.5, 0.5, 0.5) } }); const lamp = fx.u.uLc.value[0].x; r3.dispose(); return { seen, idle, flying, lamp };
    }); for (const [k, n] of Object.entries(r.seen as Record<string, number>)) assert.ok(n > 300, `고리가 안 보인다 (${k}): ${n}`); assert.ok(r.idle < 1 && r.flying > 1999, JSON.stringify(r)); assert.equal(r.lamp, 0); await clean(p); await p.context().close(); return `고리 한 장 ${Object.entries(r.seen).map(v => v.join(' ')).join(', ')}점, 쉴 때만 시계를 되돌린다`;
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
