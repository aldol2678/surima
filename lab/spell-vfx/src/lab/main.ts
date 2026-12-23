/* 시험장: 성질과 형태를 골라 쏘고, 느리게 보고, 지금 게임의 효과와 견준다. */
import { SpellFx, Governor, ELEMENTS, FORM_KEYS, PROP_KEYS, TIERS } from '../engine/index.ts';
import type { CleaveInfo, CueEvent, Form, Prop, Surface } from '../engine/index.ts';
import { HOME, TARGET, buildStage, surfaceAt } from './stage.ts';
import { Shots, radiusOf } from './shots.ts';

const W = globalThis as any, cam = W.camera, gl = W.renderer, scene = W.scene, touch: boolean = W.IS_TOUCH, query = new URLSearchParams(location.search), film = query.has('film');
type Pick = Form | 'cleave'; type View = 'after' | 'before' | 'both';
const FORM_NAME: Record<Pick, string> = { bolt: '탄', blade: '칼날', whirl: '회오리', erupt: '솟음', cleave: '가르기' }, CHARGE = 1.15, SPEEDS = [1, 0.25, 0.1];
const S = { prop: 'fire' as Prop, form: 'bolt' as Pick, view: 'after' as View, speed: 0, paused: false, night: false, surface: 'grass' as Surface, warn: false, storm: false, quality: -1, cues: false, open: false };
const start = touch ? 2 : 3, fx = new SpellFx({ tier: start, cell: 128, seed: 40417 }), stage = buildStage(touch), K = DungeonView.kit, HV = HeroView, shots = new Shots(fx, stage.blocks); stage.group.add(fx.group);
const governor = new Governor(touch ? 33.3 : 17.5), sharp = { now: 1, max: Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2) }; if (query.has('film')) sharp.max = window.devicePixelRatio || 1;
const player = W.player, feet = new THREE.Vector3(HOME.x, 0, HOME.z), move = new THREE.Vector3(), keys: Record<string, boolean> = {}, V = (x = 0, y = 0, z = 0): any => new THREE.Vector3(x, y, z);
let hold = false, charge = 0, charging = false, clock = 0, rest = 0, gem = 0, oneStep = false, stormT = 0, stormN = 0, cleaving: { info: CleaveInfo; plane: any } | null = null; const cueLog: CueEvent[] = [];

/* ---------------- 낮과 밤. 낮은 게임의 해 질 녘 빛 그대로다 ---------------- */
function light(): void { const n = S.night; stage.own.uNight.value = n ? 1 : 0; stage.pillar.mat.uniforms.uNight.value = n ? 1 : 0; const s = FieldLand.SUN, d = V(s[0], s[1], s[2]); if (n) fx.setLight(V(0.24, 0.29, 0.46), d, V(0.1, 0.13, 0.22)); else fx.setLight(V(0.6, 0.58, 0.62), d, V(0.62, 0.48, 0.3)); }
/* ---------------- 겨누기 ---------------- */
let lock: any = null; // 촬영할 때만: 겨눈 곳을 붙박는다
const ray = new THREE.Ray(), hitBox = new THREE.Box3();
function aimPoint(): any { // 화면 가운데가 가리키는 곳. 표적, 땅, 아니면 22 m 앞
  if (lock) return lock.clone(); cam.updateMatrixWorld(); ray.origin.setFromMatrixPosition(cam.matrixWorld); ray.direction.copy(cam.getWorldDirection(V())); let best = 60; const out = V(), p = V(); if (ray.direction.y < -0.01) best = Math.min(best, -ray.origin.y / ray.direction.y);
  for (const b of stage.blocks) { hitBox.min.set(b.x - b.hx, b.y0, b.z - b.hz); hitBox.max.set(b.x + b.hx, b.y1, b.z + b.hz); if (ray.intersectBox(hitBox, p)) best = Math.min(best, p.distanceTo(ray.origin)); } return out.copy(ray.origin).addScaledVector(ray.direction, best);
}
function groundAt(p: any): any { const x = p.x - feet.x, z = p.z - feet.z, l = Math.hypot(x, z) || 1, k = Math.min(1, 22 / l); return V(feet.x + x * k, 0, feet.z + z * k); }
function face(s: Surface, snap = false): void { const t = TARGET[s], x = t.x - feet.x, z = t.z - feet.z; look.yaw = Math.atan2(-x, -z); look.pitch = cam.aspect < 1 ? -0.17 : -0.1; if (snap) { player.yaw = look.yaw; player.pitch = look.pitch; } }
const look = { yaw: 0, pitch: -0.08 };
function lookAt(point: any): void { // 화면 한가운데에 표적이 오도록 몇 번 되풀이해 맞춘다
  for (let i = 0; i < 6; i++) { HV.look(0, lookInput(0)); placeCamera(0); const x = point.x - cam.position.x, y = point.y - cam.position.y, z = point.z - cam.position.z; player.yaw = Math.atan2(-x, -z); player.pitch = Math.atan2(y, Math.hypot(x, z)); } look.yaw = player.yaw; look.pitch = player.pitch;
}
const free = (): number => 1;
function lookInput(more: number): any { const place = charging && charge > 0.05 && (S.form === 'erupt' || S.form === 'whirl'); return { x: feet.x, y: 0, z: feet.z, yaw: player.yaw, pitch: player.pitch, fight: true, place, down: 0, more, sight: free, floor: () => 0 }; }
function placeCamera(t: number): void { const c = HV.cam, k = S.view === 'before' ? [0, 0] : fx.shakeAt(t), tan = Math.tan(cam.fov * Math.PI / 360) * 2; cam.position.set(c.x, c.y, c.z); cam.rotation.set(player.pitch + (k[1] as number) * tan, player.yaw + (k[0] as number) * tan, 0); cam.updateMatrixWorld(); }
const heroAt = (): any => ({ x: feet.x, y: 0, z: feet.z, vx: move.x, vz: move.z, vy: 0, ground: true, yaw: player.yaw + Math.PI, pitch: player.pitch, charging, charge, aim: charging });

/* ---------------- 쏘기 ---------------- */
function fireNow(c: number, to?: any): void {
  if (S.form === 'cleave') { cutNow(c); return; } const p = to || aimPoint(), ground = S.form === 'erupt' || S.form === 'whirl', at = ground ? groundAt(p) : p, x = at.x - feet.x, z = at.z - feet.z, t = HV.fire({ ...heroAt(), yaw: Math.atan2(x, z), pitch: Math.atan2(at.y - 1.35, Math.hypot(x, z)) }), from = V(t[0], Math.max(0.35, t[1]), t[2]); W.tipNow.copy(from);
  if (shots.olds) DungeonView.castFlash(c); shots.fire(S.prop, S.form, c, from, at); W.wandFlash = 1;
}
function cutPlan(): { info: CleaveInfo; plane: any } { // 기둥 가운데를 비스듬히 지나는 면
  const t = TARGET.stone, dx = t.x - feet.x, dz = t.z - feet.z, l = Math.hypot(dx, dz), fx0 = dx / l, fz0 = dz / l, n = V(-fz0 * 0.62 - fx0 * 0.36, 0.7, fx0 * 0.62 - fz0 * 0.36).normalize(); // 화면에서 비스듬한 선. 단면이 이쪽을 보게 조금 기울인다
  return { info: { at: { x: t.x, y: 1.55, z: t.z }, n: { x: n.x, y: n.y, z: n.z }, from: { x: feet.x, y: 1.5, z: feet.z }, half: 1.45, c: 1, surface: 'stone' }, plane: { x: n.x, y: n.y, z: n.z, d: n.y * 1.55 } };
}
function cutNow(c: number): void { const p = cutPlan(); p.info.c = Math.max(0.3, c); const t = HV.fire({ ...heroAt(), yaw: Math.atan2(p.info.at.x - feet.x, p.info.at.z - feet.z), pitch: 0 }); W.tipNow.set(t[0], t[1], t[2]); fx.cleaveCut(p.info); const N = V(p.plane.x, p.plane.y, p.plane.z), way = N.clone().cross(V(p.info.at.x - feet.x, 0, p.info.at.z - feet.z)).normalize(); if (way.y > 0) way.negate(); stage.pillar.slice(p.plane, way); W.wandFlash = 1; cleaving = null; mend = 5.5; }
let mend = 0;
function press(): void { if (hold) return; hold = true; } function release(): void { hold = false; }
function stepCharge(dt: number): void {
  rest = Math.max(0, rest - dt); if (S.form === 'cleave' && stage.pillar.cut >= 0) { mend -= dt; if (mend <= 0 || hold && mend < 4) stage.pillar.whole(); }
  if (hold && !charging && rest <= 0 && !(S.form === 'cleave' && stage.pillar.cut >= 0)) { charging = true; charge = 0; }
  if (charging) { charge = Math.min(1, charge + dt / CHARGE); if (!hold) { charging = false; const c = charge; charge = 0; tell(null); fireNow(c); rest = 0.35; } }
}
function tell(g: any): void { if (S.form === 'cleave' && charging) { fx.gather(null); cleaving = cutPlan(); cleaving.info.c = Math.max(0.05, charge); fx.cleaveAim(cleaving.info); return; } if (cleaving || fx.aiming) { cleaving = null; fx.cleaveAim(null); } fx.gather(g); }

/* 겹쳐 쏘기: 스물여덟 가지를 돌아가며 두 표적 둘레에 쏟는다 */
/* 겹쳐 쏘기: 7과 4는 서로소라 i % 7과 i % 4만으로 28차례에 28가지를 한 번씩 고른다. 28차례마다 표적을 바꿔 풀과 돌을 다 거친다.
   회오리는 오래 남으므로 화면에 다섯이 있으면 그 차례를 건너뛴다 */
function stepStorm(dt: number): void { if (!S.storm) return; stormT -= dt; while (stormT <= 0) { stormT += 0.11; const i = stormN++, prop = PROP_KEYS[i % 7] as Prop, form = FORM_KEYS[i % 4] as Form, t = TARGET[(i + Math.floor(i / 28)) % 2 ? 'stone' : 'grass'], a = i * 2.399, q = (i % 5) * 0.8, tip = HV.tip(), ground = form === 'whirl' || form === 'erupt'; if (form === 'whirl' && shots.list.filter(s => s.form === 'whirl').length > 4) continue; shots.fire(prop, form, 0.5 + 0.5 * ((i * 0.37) % 1), V(tip[0], tip[1], tip[2]), V(t.x + Math.sin(a) * q, ground ? 0 : 0.8, t.z + Math.cos(a) * q)); } }

/* ---------------- 매 프레임 ---------------- */
const gemOf = (p: Prop): number[] => (S.form === 'cleave' ? [0.78, 0.68, 1] : (ELEMENTS[p].light as number[]));
let oldMs = 0, moreFov = 0;
function step(real: number): void { // real: 진짜 시간. 안에서 느리게 보기와 멈춤을 곱한다
  const slow = SPEEDS[S.speed] as number; let dt = S.paused && !oneStep ? 0 : (oneStep ? 1 / 60 : real) * slow; oneStep = false; const wdt = fx.feel.hold > 0 && S.view !== 'before' ? 0 : dt; clock += dt; W.spellNow = { prop: S.prop, form: S.form === 'cleave' ? 'blade' : S.form, radius: WorkshopRules.FORMS[S.form === 'cleave' ? 'blade' : S.form].radius, count: 1, path: 'none' };
  /* 몸과 카메라 */
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), sn = Math.sin(player.yaw), cs = Math.cos(player.yaw), sp = (f || s) ? 5.4 / Math.hypot(f, s) : 0, k = 1 - Math.exp(-dt * 12); move.x += ((-sn * f + cs * s) * sp - move.x) * k; move.z += ((-cs * f - sn * s) * sp - move.z) * k; feet.x = Math.max(HOME.x - 8, Math.min(HOME.x + 8, feet.x + move.x * wdt)); feet.z = Math.max(HOME.z - 7, Math.min(HOME.z + 8, feet.z + move.z * wdt));
  const turn = 1 - Math.exp(-real * 18); player.yaw += (look.yaw - player.yaw) * turn; player.pitch += (look.pitch - player.pitch) * turn; player.pos.set(feet.x, 1.6, feet.z);
  stepCharge(dt); stepStorm(wdt); W.charging = charging && S.form !== 'cleave' && shots.olds; W.charge = charge; HV.step(wdt, heroAt()); const tip = HV.tip(); W.tipNow.set(tip[0], tip[1], tip[2]);
  moreFov = fx.feel.fov * (S.view === 'before' ? 0 : 1) - 1.5 * charge; HV.look(real > 0 ? Math.max(dt, S.paused ? 0.001 : dt) : 0, lookInput(moreFov)); placeCamera(clock);
  /* 마법 */
  if (charging && S.form !== 'cleave' && shots.news) { const at = groundAt(aimPoint()); tell({ prop: S.prop, form: S.form as Form, c: charge, tip: W.tipNow, feet, dir: cam.getWorldDirection(V()), aim: at, r: radiusOf(S.prop, S.form as Form, Math.max(0.12, charge)) }); } else tell(null);
  shots.step(wdt); fx.hero(feet.x, 1.05, feet.z, 0.62); fx.update(wdt, dt); stage.pillar.step(wdt); stage.foes(wdt, S.surface, fx); stage.quads.flush();
  /* 지금 게임의 효과 */
  const t0 = performance.now(); if (shots.olds) { K.U.uTime.value += dt; for (const o of W.crafts) if (o.den) o.den.lamp.v ||= 0; K.effects(dt, wdt); keepOld(); } oldMs = performance.now() - t0; W.wandFlash = Math.max(0, W.wandFlash - dt * 3.2);
  gem += ((charging ? 0.55 + 0.9 * charge : 0.55) - gem) * (1 - Math.exp(-dt * 12)); const c = gemOf(S.prop); HV.gem(c, gem + 0.5 * W.wandFlash);
  const size = stage.world; size.grass(touch ? 1 : 2); size.step(dt, cam.position, player.yaw, cam.fov, cam.aspect, { x: feet.x, z: feet.z, high: 0 });
}
/* 마법의 빛: 들판의 셰이더가 읽는 네 칸에 그릴 쪽의 빛을 옮겨 적는다. 0번은 지팡이 */
const oldL = Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)), oldC = Array.from({ length: 4 }, () => V());
function keepOld(): void { for (let i = 1; i < 4; i++) { oldL[i].copy(K.U.uL.value[i]); oldC[i].copy(K.U.uLc.value[i]); } }
function lights(side: 'after' | 'before'): void { const c = gemOf(S.prop), k = 0.42 + 0.9 * charge + 0.8 * W.wandFlash, L = K.U.uL.value, C = K.U.uLc.value; L[0].set(W.tipNow.x, W.tipNow.y, W.tipNow.z, 7.5); C[0].set(((c[0] as number) * 0.5 + 0.4) * k, ((c[1] as number) * 0.5 + 0.28) * k, ((c[2] as number) * 0.5 + 0.12) * k); for (let i = 1; i < 4; i++) { L[i].copy(side === 'after' ? fx.u.uL!.value[i] : oldL[i]); C[i].copy(side === 'after' ? fx.u.uLc!.value[i] : oldC[i]); } fx.u.uL!.value[0].copy(L[0]); fx.u.uLc!.value[0].copy(C[0]).multiplyScalar(0.5); }

const drain = document.getElementById('drain') as HTMLElement; let calls = 0, fxCalls = 0;
function draw(): void {
  const w = window.innerWidth, h = window.innerHeight, both = S.view === 'both', tall = h > w; gl.info.reset(); stage.hero.draw(gl); stage.bend(fx); gl.setScissorTest(both);
  for (const side of (both ? ['before', 'after'] : [S.view]) as ('after' | 'before')[]) {
    const now = side === 'after'; fx.group.visible = now; stage.before.visible = !now; stage.own.uBentOn.value = now ? 1 : 0; lights(side);
    if (both) { const i = now ? 1 : 0; if (tall) { cam.setViewOffset(w, h, 0, h * 0.27, w, h / 2); gl.setViewport(0, h / 2 * (1 - i), w, h / 2); gl.setScissor(0, h / 2 * (1 - i), w, h / 2); } else { cam.setViewOffset(w, h, w * 0.2, 0, w / 2, h); gl.setViewport(w / 2 * i, 0, w / 2, h); gl.setScissor(w / 2 * i, 0, w / 2, h); } } else gl.setViewport(0, 0, w, h);
    gl.render(scene, cam);
  }
  if (both) cam.clearViewOffset(); calls = gl.info.render.calls; fxCalls = S.view === 'before' ? stage.before.children.filter((m: any) => m.visible).length : fx.layers.drawn; const d = S.view === 'before' ? 0 : fx.feel.drain; drain.style.opacity = String(d * 0.7);
}

/* ---------------- 화면 맞추기 ---------------- */
function fit(): void { const w = window.innerWidth, h = window.innerHeight; gl.setPixelRatio(sharp.max * sharp.now); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); K.updateCap(); document.body.classList.toggle('tall', h > w); }
window.addEventListener('resize', fit);

/* ---------------- 단추. click이 아니라 pointerdown에 답한다: 두 손가락을 함께 써도 듣는다 ---------------- */
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement, on = (e: HTMLElement, f: () => void): void => { e.addEventListener('pointerdown', (v) => { v.preventDefault(); v.stopPropagation(); f(); paint(); }); e.addEventListener('keydown', (v) => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); f(); paint(); } }); };
const button = (at: string, label: string, f: () => void, color?: string): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span>${label}</span>`; if (color) b.style.setProperty('--c', color); $(at).appendChild(b); on(b, f); return b; };
const props = PROP_KEYS.map(p => button('props', ELEMENTS[p].name, () => { S.prop = p; if (S.form === 'cleave') pickForm('bolt'); }, ELEMENTS[p].color)), forms = ([...FORM_KEYS, 'cleave'] as Pick[]).map(f => button('forms', FORM_NAME[f], () => pickForm(f)));
function pickForm(f: Pick): void { S.form = f; charging = false; charge = 0; tell(null); if (f === 'cleave') { if (S.view !== 'after') setView('after'); S.surface = 'stone'; face('stone'); } else stage.pillar.whole(); }
function setView(v: View): void { S.view = v; shots.news = v !== 'before'; shots.olds = v !== 'after'; shots.clear(); fx.reset(); K.stand({ floorAt: () => 0, wet: 0.1, day: 1, canAim: () => false }); }
const quick = {
  speed: button('quick', '', () => { S.speed = (S.speed + 1) % 3; }), view: button('quick', '', () => { if (S.form === 'cleave') pickForm('bolt'); setView(S.view === 'after' ? 'before' : S.view === 'before' ? 'both' : 'after'); }), night: button('quick', '', () => { S.night = !S.night; light(); }), surface: button('quick', '', () => { S.surface = S.surface === 'grass' ? 'stone' : 'grass'; if (S.form === 'cleave') pickForm('bolt'); face(S.surface); }), more: button('quick', '', () => { S.open = !S.open; }),
};
const more = {
  pause: button('more', '', () => { S.paused = !S.paused; }), one: button('more', '한 걸음', () => { S.paused = true; oneStep = true; }), storm: button('more', '', () => { S.storm = !S.storm; stormT = 0; }), warn: button('more', '', () => { S.warn = !S.warn; stage.warn = S.warn; }), quality: button('more', '', () => { S.quality = S.quality >= 3 ? -1 : S.quality + 1; if (S.quality >= 0) fx.setTier(S.quality); else fx.setTier(start); }), flash: button('more', '', () => { fx.opts.flash = !fx.opts.flash; DungeonView.feel.flash = fx.opts.flash; }), shake: button('more', '', () => { fx.opts.shake = !fx.opts.shake; }), freeze: button('more', '', () => { fx.opts.freeze = !fx.opts.freeze; }), cues: button('more', '', () => { S.cues = !S.cues; }),
};
if (W.REDUCED) { fx.opts.flash = fx.opts.shake = fx.opts.freeze = false; DungeonView.feel.flash = false; }
const text = (b: HTMLElement, s: string, lit = false): void => { (b.firstChild as HTMLElement).innerHTML = s; b.setAttribute('aria-pressed', String(lit)); }, yes = (v: boolean): string => (v ? '켬' : '끔');
function paint(): void {
  props.forEach((b, i) => b.setAttribute('aria-pressed', String(PROP_KEYS[i] === S.prop && S.form !== 'cleave'))); forms.forEach((b, i) => b.setAttribute('aria-pressed', String([...FORM_KEYS, 'cleave'][i] === S.form)));
  text(quick.speed, ['빠르기 1배', '느리게 ¼', '느리게 ⅒'][S.speed] as string, S.speed > 0); text(quick.view, { after: '새 효과', before: '지금 게임', both: '나란히' }[S.view], S.view !== 'after'); text(quick.night, S.night ? '밤' : '낮', S.night); text(quick.surface, S.surface === 'grass' ? '표적 풀' : '표적 돌'); text(quick.more, S.open ? '닫기' : '더 보기', S.open);
  text(more.pause, S.paused ? '이어서' : '멈춤', S.paused); text(more.storm, `겹쳐 쏘기 ${yes(S.storm)}`, S.storm); text(more.warn, `적의 예고 ${yes(S.warn)}`, S.warn); text(more.quality, `효과 ${S.quality < 0 ? '자동' : (TIERS[S.quality] as { name: string }).name}`, S.quality >= 0); text(more.flash, `번쩍임 ${yes(fx.opts.flash)}`, fx.opts.flash); text(more.shake, `흔들림 ${yes(fx.opts.shake)}`, fx.opts.shake); text(more.freeze, `맞을 때 멈칫 ${yes(fx.opts.freeze)}`, fx.opts.freeze); text(more.cues, `소리 자리 ${yes(S.cues)}`, S.cues);
  document.body.classList.toggle('open', S.open); document.body.classList.toggle('both', S.view === 'both'); $('cues').hidden = !S.cues; $('fire').style.setProperty('--c', S.form === 'cleave' ? '#c9b4f6' : ELEMENTS[S.prop].color);
}
const fire = $('fire'); let firePointer = -1;
fire.addEventListener('pointerdown', (e) => { e.preventDefault(); firePointer = e.pointerId; fire.setPointerCapture(e.pointerId); press(); }); for (const n of ['pointerup', 'pointercancel']) fire.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === firePointer) { firePointer = -1; release(); } });
/* 끌어서 둘러보기 */
const canvas = gl.domElement as HTMLCanvasElement; let drag = -1, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => { if (drag >= 0) return; drag = e.pointerId; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== drag) return; const k = 2.6 / Math.min(window.innerWidth, window.innerHeight); look.yaw -= (e.clientX - lastX) * k; look.pitch = Math.max(-0.9, Math.min(0.5, look.pitch - (e.clientY - lastY) * k * 0.8)); lastX = e.clientX; lastY = e.clientY; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === drag) drag = -1; });
window.addEventListener('keydown', (e) => {
  if (e.repeat) return; keys[e.code] = true; const n = Number(e.key); if (n >= 1 && n <= 7) { S.prop = PROP_KEYS[n - 1] as Prop; if (S.form === 'cleave') pickForm('bolt'); } const f = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'].indexOf(e.code); if (f >= 0) pickForm([...FORM_KEYS, 'cleave'][f] as Pick); if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); press(); }
  const act: Record<string, HTMLElement> = { KeyF: quick.speed, KeyT: quick.view, KeyN: quick.night, KeyG: quick.surface, KeyP: more.pause, Period: more.one, KeyM: more.storm }; const b = act[e.code]; if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: false })); paint();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') release(); });
const letGo = (): void => { for (const k in keys) keys[k] = false; hold = false; charging = false; charge = 0; tell(null); drag = firePointer = -1; }; window.addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) letGo(); });
fx.onCue = (e) => { cueLog.push(e); if (cueLog.length > 200) cueLog.shift(); if (S.cues) { const li = document.createElement('li'); li.innerHTML = `<b>${e.t.toFixed(2)}</b> ${e.name}`; const l = $('cues'); l.prepend(li); while (l.children.length > 7) l.lastChild!.remove(); } };

/* ---------------- 프레임 표시와 스스로 줄이기: 효과 조각 → 해상도(0.75배까지)의 차례 ---------------- */
const times: number[] = []; let told = 0, last = 0, fxMs = 0;
function meter(ms: number): void {
  times.push(ms); if (times.length > 120) times.shift(); fxMs += ((S.view === 'before' ? oldMs : fx.ms) - fxMs) * 0.1; if (S.quality < 0 && !S.paused) { const t = governor.step(ms, fx.tierAt); if (t < fx.tierAt) fx.setTier(t); else if (t > fx.tierAt && sharp.now >= 1) fx.setTier(t); else if (governor.avg > governor.budget * 1.12 && fx.tierAt === 0 && sharp.now > 0.75) { sharp.now = Math.max(0.75, sharp.now - 0.125); fit(); } }
  if (performance.now() - told < 400) return; told = performance.now(); const sorted = [...times].sort((a, b) => a - b), mid = sorted[sorted.length >> 1] || 16, worst = sorted[Math.floor(sorted.length * 0.95)] || 16, n = fx.counts(); $('fps').innerHTML = `<b>${Math.round(1000 / mid)}</b> 프레임 <i>느릴 때 ${Math.round(1000 / worst)}</i><br>효과 셈 ${fxMs.toFixed(2)} ms · 그리기 ${fxCalls}/${calls}번<br>입자 ${n.sprites + n.cubes} · ${(TIERS[fx.tierAt] as { name: string }).name}${sharp.now < 1 ? ` · 해상도 ${Math.round(sharp.now * 100)}%` : ''}`;
}
function loop(now: number): void { requestAnimationFrame(loop); if (document.hidden) return; const ms = last ? now - last : 16.7; last = now; step(Math.min(ms / 1000, 0.05)); draw(); meter(ms); $('charge').style.transform = `scaleY(${charge})`; }

/* ---------------- 시작 ---------------- */
fit(); light(); HV.reset(feet.x, 0, feet.z, Math.PI); setView('after'); face('grass', true); HV.step(0.016, heroAt()); lookAt(V(TARGET.grass.x, 1.1, TARGET.grass.z)); paint(); step(0); draw(); document.body.classList.add('ready');
W.LAB = { S, fx, shots, stage, step, draw, fit, look, lookAt, setView, pickForm, light, paint, fireNow, cutNow, cueLog, governor, sharp, surfaceAt, TARGET, press, release, get calls() { return calls; }, get fxCalls() { return fxCalls; }, get oldMs() { return oldMs; }, get charge() { return charge; }, aimAt(p: any) { lock = p ? V(p.x, p.y, p.z) : null; } };
if (!film) requestAnimationFrame(loop);
