/* 시험장: 속성 스물아홉과 형태 다섯, 가르기를 골라 쏘고, 느리게 보고, 옛 그림(PR #46까지)과 견준다. 엔진은 게임의 것(DungeonView.kit.fx) 그대로다. */
import { HOME, SKIES, TARGET, buildStage } from './stage.ts';
import type { Spot } from './stage.ts';
import { Shots, planOf, use } from './shots.ts';
import type { Side } from './shots.ts';

const W = globalThis as any, cam = W.camera, gl = W.renderer, touch: boolean = W.IS_TOUCH, query = new URLSearchParams(location.search), film = query.has('film'), PROPS: Record<string, any> = WorkshopRules.PROPS, KEYS = Object.keys(PROPS), FORMS = Object.keys(WorkshopRules.FORMS);
type View = 'after' | 'before' | 'both';
const FORM_NAME: Record<string, string> = { ...Object.fromEntries(FORMS.map(f => [f, WorkshopRules.FORMS[f].name])), cleave: '가르기' }, CHARGE = WorkshopRules.CHARGE || 1.15, SPEEDS = [1, 0.25, 0.1], LEVELS: [string, number][] = [['낮음', 0.35], ['보통', 0.65], ['높음', 1]];
const S = { prop: 'fire', form: 'bolt', view: 'after' as View, speed: 0, paused: false, sky: 0, spot: 'dummy' as Spot, warn: false, storm: false, level: touch ? 1 : 2, gray: false, open: false, sheet: false };
const stage = buildStage(touch), K = DungeonView.kit, O = DungeonOld.kit, fx = K.fx, HV = HeroView, NEW: Side = { view: DungeonView, list: [] }, OLD: Side = { view: DungeonOld, list: [] }, shots = new Shots(stage.blocks); shots.yard = stage.before;
const sharp = Math.min(window.devicePixelRatio || 1, film ? 9 : touch ? 1.5 : 2), player = W.player, feet = new THREE.Vector3(HOME.x, 0, HOME.z), move = new THREE.Vector3(), keys: Record<string, boolean> = {}, V = (x = 0, y = 0, z = 0): any => new THREE.Vector3(x, y, z), groundY = (x: number, z: number): number => FieldRules.groundY(x, z);
const olds = (): boolean => S.view !== 'after' && S.form !== 'cleave', news = (): boolean => S.view !== 'before' || S.form === 'cleave';
let hold = false, charge = 0, charging = false, clock = 0, rest = 0, oneStep = false, stormT = 0, stormN = 0, mend = 0, lock: any = null; // lock: 촬영할 때만 겨눈 곳을 붙박는다

/* ---------------- 겨누기 ---------------- */
const ray = new THREE.Ray(), hitBox = new THREE.Box3(), look = { yaw: 0, pitch: -0.08 };
function aimPoint(): any { // 화면 가운데가 가리키는 곳. 표적, 땅, 아니면 60 m 앞
  if (lock) return lock.clone(); cam.updateMatrixWorld(); ray.origin.setFromMatrixPosition(cam.matrixWorld); ray.direction.copy(cam.getWorldDirection(V())); let best = 60; const out = V(), p = V(); if (ray.direction.y < -0.01) best = Math.min(best, (groundY(feet.x, feet.z) - ray.origin.y) / ray.direction.y);
  for (const b of stage.blocks) { hitBox.min.set(b.x - b.hx, 0, b.z - b.hz); hitBox.max.set(b.x + b.hx, b.y1, b.z + b.hz); if (ray.intersectBox(hitBox, p)) best = Math.min(best, p.distanceTo(ray.origin)); } return out.copy(ray.origin).addScaledVector(ray.direction, best);
}
const onGround = (f: string): boolean => f === 'erupt' || f === 'whirl' || f === 'wall';
function groundAt(p: any): any { const x = p.x - feet.x, z = p.z - feet.z, l = Math.hypot(x, z) || 1, k = Math.min(1, WorkshopRules.REACH / l), gx = feet.x + x * k, gz = feet.z + z * k; return V(gx, groundY(gx, gz), gz); }
function face(s: Spot, snap = false): void { const t = TARGET[s]; look.yaw = Math.atan2(feet.x - t.x, feet.z - t.z); look.pitch = cam.aspect < 1 ? -0.17 : -0.1; if (snap) { player.yaw = look.yaw; player.pitch = look.pitch; } }
function lookAt(point: any): void { // 화면 한가운데에 표적이 오도록 몇 번 되풀이해 맞춘다
  for (let i = 0; i < 6; i++) { HV.look(0, lookInput(0)); placeCamera(0); const x = point.x - cam.position.x, y = point.y - cam.position.y, z = point.z - cam.position.z; player.yaw = Math.atan2(-x, -z); player.pitch = Math.atan2(y, Math.hypot(x, z)); } look.yaw = player.yaw; look.pitch = player.pitch;
}
function lookInput(more: number): any { return { x: feet.x, y: feet.y, z: feet.z, yaw: player.yaw, pitch: player.pitch, fight: true, place: charging && charge > 0.05 && onGround(S.form), down: 0, more, sight: () => 1, floor: groundY }; }
let eye: any = null; // 촬영할 때만: 카메라를 붙박는다 { at, to }
function placeCamera(t: number): void { if (eye) { cam.position.copy(eye.at); cam.lookAt(eye.to); cam.updateMatrixWorld(); return; } const c = HV.cam, k = news() ? fx.shakeAt(t) : [0, 0], tan = Math.tan(cam.fov * Math.PI / 360) * 2; cam.position.set(c.x, c.y, c.z); cam.rotation.set(player.pitch + k[1] * tan, player.yaw + k[0] * tan, 0); cam.updateMatrixWorld(); }
const heroAt = (): any => ({ x: feet.x, y: feet.y, z: feet.z, vx: move.x, vz: move.z, vy: 0, ground: true, yaw: player.yaw + Math.PI, pitch: player.pitch, high: 0, charging, charge });

/* ---------------- 쏘기 ---------------- */
function fireNow(c: number, to?: any): void {
  if (S.form === 'cleave') { cutNow(c); return; } const p = to || aimPoint(), at = onGround(S.form) ? groundAt(p) : p, x = at.x - feet.x, z = at.z - feet.z, t = HV.fire({ ...heroAt(), yaw: Math.atan2(x, z), pitch: Math.atan2(at.y - 1.35, Math.hypot(x, z)) }), from = V(t[0], Math.max(0.35, t[1]), t[2]); W.tipNow.copy(from); shots.fire(S.prop, S.form, c, from, at); W.wandFlash = 1;
}
function cutPlan(c: number): { info: any; plane: any } { // 기둥 가운데를 비스듬히 지나는 면. 단면이 이쪽을 보게 조금 기울인다
  const t = TARGET.pillar, y = groundY(t.x, t.z), dx = t.x - feet.x, dz = t.z - feet.z, l = Math.hypot(dx, dz), u = dx / l, w = dz / l, n = V(-w * 0.62 - u * 0.36, 0.7, u * 0.62 - w * 0.36).normalize();
  return { info: { at: { x: t.x, y: y + 1.55, z: t.z }, n: { x: n.x, y: n.y, z: n.z }, from: { x: cam.position.x, y: cam.position.y, z: cam.position.z }, half: 1.45, c }, plane: { x: n.x, y: n.y, z: n.z, d: n.y * 1.55 } };
}
function cutNow(c: number): void { const p = cutPlan(Math.max(0.3, c)), N = p.plane, t = HV.fire({ ...heroAt(), yaw: Math.atan2(p.info.at.x - feet.x, p.info.at.z - feet.z), pitch: 0 }); W.tipNow.set(t[0], t[1], t[2]); fx.cleaveAim(null); fx.cleaveCut(p.info); const way = V(N.x, N.y, N.z).cross(V(p.info.at.x - feet.x, 0, p.info.at.z - feet.z)).normalize(); if (way.y > 0) way.negate(); stage.pillar.slice(N, way); W.wandFlash = 1; mend = 5.5; }
const press = (): void => { hold = true; }, release = (): void => { hold = false; };
function stepCharge(dt: number): void {
  rest = Math.max(0, rest - dt); const cut = S.form === 'cleave' && stage.pillar.cut >= 0; if (cut) { mend -= dt; if (mend <= 0 || hold && mend < 4) stage.pillar.whole(); }
  if (hold && !charging && rest <= 0 && !cut) { charging = true; charge = 0; } if (!charging) return;
  charge = Math.min(1, charge + dt / CHARGE); if (!hold) { charging = false; const c = charge; charge = 0; if (S.form === 'cleave') fx.cleaveAim(null); fireNow(c); rest = 0.35; }
}
/* 겹쳐 쏘기: 속성 × 형태 145가지를 돌아가며 두 표적 둘레에 쏟는다. 29와 5는 서로소라 i % 29와 i % 5만으로 145차례에 한 번씩 고른다. 오래 남는 회오리와 벽은 화면에 여섯이 있으면 건너뛴다 */
function stepStorm(dt: number): void { if (!S.storm) return; stormT -= dt; while (stormT <= 0) { stormT += 0.11; const i = stormN++, prop = KEYS[i * 7 % KEYS.length]!, form = FORMS[i % FORMS.length]!, t = TARGET[i % 2 ? 'pillar' : 'dummy'], a = i * 2.399, q = (i % 5) * 0.8, tip = HV.tip(), x = t.x + Math.sin(a) * q, z = t.z + Math.cos(a) * q; if ((form === 'whirl' || form === 'wall') && shots.list.filter(s => s.form === 'whirl' || s.form === 'wall').length > 5) continue; shots.fire(prop, form, 0.5 + 0.5 * ((i * 0.37) % 1), V(tip[0], tip[1], tip[2]), V(x, groundY(x, z) + (onGround(form) ? 0 : 0.8), z)); } }

/* ---------------- 매 프레임 ---------------- */
const gemOf = (): number[] => (S.form === 'cleave' ? [0.78, 0.68, 1] : new THREE.Color(PROPS[S.prop].color).toArray()); let gem = 0, spent = 0;
function step(real: number): void { // real: 진짜 시간. 안에서 느리게 보기와 멈춤을 곱한다
  const dt = (S.paused && !oneStep ? 0 : oneStep ? 1 / 60 : real) * SPEEDS[S.speed]!, slow = news() && fx.feel.hold > 0 ? 0 : dt; oneStep = false; clock += dt; W.spellNow = S.form === 'cleave' ? null : planOf(S.prop, S.form);
  /* 몸과 카메라 */
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), sn = Math.sin(player.yaw), cs = Math.cos(player.yaw), sp = f || s ? 5.4 / Math.hypot(f, s) : 0, k = 1 - Math.exp(-dt * 12), turn = 1 - Math.exp(-real * 18); move.x += ((-sn * f + cs * s) * sp - move.x) * k; move.z += ((-cs * f - sn * s) * sp - move.z) * k;
  feet.x = Math.max(HOME.x - 8, Math.min(HOME.x + 8, feet.x + move.x * slow)); feet.z = Math.max(HOME.z - 7, Math.min(HOME.z + 8, feet.z + move.z * slow)); feet.y = groundY(feet.x, feet.z); if (!lock) { player.yaw += (look.yaw - player.yaw) * turn; player.pitch += (look.pitch - player.pitch) * turn; } player.pos.set(feet.x, feet.y + 1.7, feet.z);
  stepCharge(dt); stepStorm(slow); const loading = charging && S.form !== 'cleave'; W.charge = charge; HV.step(slow, heroAt()); const tip = HV.tip(); W.tipNow.set(tip[0], tip[1], tip[2]); if (loading && onGround(S.form)) Object.assign(W.aimSpot, groundAt(aimPoint())); else Object.assign(W.aimSpot, { x: 0, y: -99, z: 0 }); if (charging && S.form === 'cleave') fx.cleaveAim(cutPlan(Math.max(0.05, charge)).info);
  HV.look(real > 0 ? Math.max(dt, S.paused ? 0.001 : dt) : 0, lookInput((news() ? fx.feel.fov : 0) - 1.5 * charge)); placeCamera(clock);
  /* 마법: 게임에서와 같은 차례(빛 → 효과)로 두 판을 저마다 돌린다 */
  shots.step(slow); stage.weather(dt, cam.position); stage.foes(slow, S.spot); fx.hero(feet.x, feet.y + 1, feet.z); const t0 = performance.now();
  for (const q of [OLD, NEW]) { if (q === OLD ? !olds() : false) continue; use(q, loading); const kit = q.view.kit; kit.U.uTime.value += dt; kit.staffLight(1, stage.hero.gemMesh || GEM); kit.effects(dt, slow); } spent = performance.now() - t0; use(NEW, loading); W.wandFlash = Math.max(0, W.wandFlash - dt * 3.2);
  gem += ((charging ? 0.55 + 0.9 * charge : 0.55) - gem) * (1 - Math.exp(-dt * 12)); HV.gem(gemOf(), gem + 0.5 * W.wandFlash); stage.alarm.flush(); stage.pillar.step(slow);
  stage.world.grass(S.level); stage.world.step(dt, cam.position, player.yaw, cam.fov, cam.aspect, { x: feet.x, z: feet.z, high: 0 });
}
const GEM = { material: { uniforms: { uC: { value: new THREE.Vector3() } } } }; // 던전에서 손에 든 지팡이의 보석. 여기서는 주인공이 제 지팡이를 든다
/* 들판의 셰이더는 지금 판의 빛 넷과 눕는 풀을 읽는다. 옛 그림을 그릴 때는 옛 판의 빛으로 바꾸고 풀은 세워 둔다 */
const keepL = Array.from({ length: 4 }, () => new THREE.Vector4()), keepC = Array.from({ length: 4 }, () => V());
function lights(old: boolean): void { const L = K.U.uL.value, C = K.U.uLc.value; for (let i = 0; i < 4; i++) { if (old) { keepL[i].copy(L[i]); keepC[i].copy(C[i]); L[i].copy(O.U.uL.value[i]); C[i].copy(O.U.uLc.value[i]); } else { L[i].copy(keepL[i]); C[i].copy(keepC[i]); } } }

const drain = document.getElementById('drain') as HTMLElement; let calls = 0;
function draw(): void {
  const w = window.innerWidth, h = window.innerHeight, both = S.view === 'both' && S.form !== 'cleave', tall = h > w, bent = fx.u.uBentOn.value, sides = both ? [true, false] : [olds()]; gl.info.reset(); stage.hero.draw(gl); gl.setScissorTest(both);
  for (const old of sides) {
    stage.now.visible = !old; stage.before.visible = old; if (old) { lights(true); fx.u.uBentOn.value = 0; } const i = old ? 0 : 1;
    if (!both) gl.setViewport(0, 0, w, h); else if (tall) { cam.setViewOffset(w, h, 0, h * 0.27, w, h / 2); gl.setViewport(0, h / 2 * (1 - i), w, h / 2); gl.setScissor(0, h / 2 * (1 - i), w, h / 2); } else { cam.setViewOffset(w, h, w * 0.2, 0, w / 2, h); gl.setViewport(w / 2 * i, 0, w / 2, h); gl.setScissor(w / 2 * i, 0, w / 2, h); }
    gl.render(W.scene, cam); if (old) { lights(false); fx.u.uBentOn.value = bent; }
  }
  if (both) cam.clearViewOffset(); calls = gl.info.render.calls; drain.style.opacity = String((news() ? fx.feel.drain : 0) * 0.7);
}
function fit(): void { const w = window.innerWidth, h = window.innerHeight; gl.setPixelRatio(sharp); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); K.updateCap(); O.updateCap(); document.body.classList.toggle('tall', h > w); }
window.addEventListener('resize', fit);

/* ---------------- 단추. click이 아니라 pointerdown에 답한다: 두 손가락을 함께 써도 듣는다 ---------------- */
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement, css = (p: string): string => '#' + PROPS[p].color.toString(16).padStart(6, '0'), turnBy = (d: number): void => { pick(KEYS[(KEYS.indexOf(S.prop) + d + KEYS.length) % KEYS.length]!); };
const button = (at: string, label: string, f: () => void, color?: string, id?: string): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span>${label}</span>`; if (id) b.id = id; if (color) b.style.setProperty('--c', color); $(at).appendChild(b); b.addEventListener('pointerdown', v => { if (at === 'list') return; v.preventDefault(); v.stopPropagation(); f(); paint(); }); if (at === 'list') b.addEventListener('click', () => { f(); paint(); }); else b.addEventListener('keydown', v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); f(); paint(); } }); return b; };
/* 고르기 판의 묶음: 하나, 짙은, 겹친, 얼음 */
const kind = (p: string): string => { const e: string[] = PROPS[p].els; return e.includes('ice') ? '얼음과 겹친 것' : e.length < 2 ? '한 속성' : e[0] === e[1] ? '짙은 속성' : '겹친 속성'; }, tiles: Record<string, HTMLButtonElement> = {};
for (const g of ['한 속성', '짙은 속성', '겹친 속성', '얼음과 겹친 것']) { const h = document.createElement('h2'); h.textContent = g; $('list').appendChild(h); for (const p of KEYS) if (kind(p) === g) tiles[p] = button('list', PROPS[p].name, () => { pick(p); S.sheet = false; }, css(p)); }
button('now', '‹', () => turnBy(-1)); const name = button('now', '', () => { S.sheet = !S.sheet; }, undefined, 'name'); button('now', '›', () => turnBy(1)); const forms = [...FORMS, 'cleave'].map(f => button('forms', FORM_NAME[f]!, () => pickForm(f)));
function pick(p: string): void { S.prop = p; if (S.form === 'cleave') pickForm('bolt'); }
function pickForm(f: string): void { if ((S.form === 'cleave') !== (f === 'cleave')) { shots.clear(); fx.cleaveAim(null); stage.pillar.whole(); } S.form = f; charging = false; charge = 0; if (f === 'cleave') { S.spot = 'pillar'; face('pillar'); } setView(S.view); }
function setView(v: View): void { S.view = v; shots.clear(); stage.stand(); shots.sides = [...(olds() ? [OLD] : []), ...(news() ? [NEW] : [])]; }
function setSky(i: number): void { S.sky = (i + SKIES.length) % SKIES.length; stage.setSky(SKIES[S.sky]![0]); }
function setLevel(i: number): void { S.level = i; W.gfx.particles = LEVELS[i]![1]; K.updateCap(); O.updateCap(); }
const flip = (k: string) => (): void => { Settings.set(k, !Settings.get(k)); }, quick = {
  speed: button('quick', '', () => { S.speed = (S.speed + 1) % 3; }), view: button('quick', '', () => { if (S.form === 'cleave') pickForm('bolt'); setView(S.view === 'after' ? 'before' : S.view === 'before' ? 'both' : 'after'); }), sky: button('quick', '', () => setSky(S.sky + 1)), gray: button('quick', '', () => { S.gray = !S.gray; }), more: button('quick', '', () => { S.open = !S.open; }),
}, more = {
  pause: button('more', '', () => { S.paused = !S.paused; }), one: button('more', '한 걸음', () => { S.paused = true; oneStep = true; }), light: button('more', '살짝 쏘기', () => fireNow(0.05)), full: button('more', '가득 쏘기', () => fireNow(1)), spot: button('more', '', () => { S.spot = S.spot === 'dummy' ? 'pillar' : 'dummy'; if (S.form === 'cleave') pickForm('bolt'); face(S.spot); }), storm: button('more', '', () => { S.storm = !S.storm; stormT = 0; }), warn: button('more', '', () => { stage.warn = S.warn = !S.warn; }),
  level: button('more', '', () => setLevel((S.level + 1) % 3)), flash: button('more', '', flip('eyes.flash')), shake: button('more', '', flip('eyes.shake')),
};
const text = (b: HTMLElement, s: string, lit = false): void => { (b.firstChild as HTMLElement).textContent = s; b.setAttribute('aria-pressed', String(lit)); }, yes = (v: boolean): string => (v ? '켬' : '끔');
function paint(): void {
  const cut = S.form === 'cleave'; for (const p of KEYS) tiles[p]!.setAttribute('aria-pressed', String(p === S.prop)); forms.forEach((b, i) => b.setAttribute('aria-pressed', String([...FORMS, 'cleave'][i] === S.form))); text(name, cut ? '가르기' : PROPS[S.prop].name + ' ▾', S.sheet); name.style.setProperty('--c', cut ? '#c9b4f6' : css(S.prop)); $('sheet').hidden = !S.sheet;
  text(quick.speed, ['1배', '느리게 ¼', '느리게 ⅒'][S.speed]!, S.speed > 0); text(quick.view, { after: '지금 게임', before: '옛 그림', both: '나란히' }[S.view], S.view !== 'after'); text(quick.sky, SKIES[S.sky]![1], S.sky > 0); text(quick.gray, S.gray ? '색 없음' : '색 빼기', S.gray); text(quick.more, S.open ? '닫기' : '더 보기', S.open);
  text(more.pause, S.paused ? '이어서' : '멈춤', S.paused); text(more.spot, S.spot === 'dummy' ? '표적 허수아비' : '표적 돌기둥'); text(more.storm, `겹쳐 쏘기 ${yes(S.storm)}`, S.storm); text(more.warn, `적의 예고 ${yes(S.warn)}`, S.warn); text(more.level, `효과 ${LEVELS[S.level]![0]}`); text(more.flash, `번쩍임 줄이기 ${yes(Settings.get('eyes.flash'))}`, Settings.get('eyes.flash')); text(more.shake, `흔들림 ${yes(Settings.get('eyes.shake'))}`, Settings.get('eyes.shake'));
  const c = document.body.classList; c.toggle('open', S.open); c.toggle('both', S.view === 'both' && !cut); c.toggle('gray', S.gray); $('fire').style.setProperty('--c', cut ? '#c9b4f6' : css(S.prop));
}
const fire = $('fire'); let finger = -1; fire.addEventListener('pointerdown', e => { e.preventDefault(); finger = e.pointerId; fire.setPointerCapture(e.pointerId); press(); });
/* 끌어서 둘러보기 */
const canvas = gl.domElement as HTMLCanvasElement; let drag = -1, lastX = 0, lastY = 0, last = 0;
canvas.addEventListener('pointerdown', e => { if (S.sheet) { S.sheet = false; paint(); } if (drag >= 0) return; drag = e.pointerId; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== drag) return; const k = 2.6 / Math.min(window.innerWidth, window.innerHeight); look.yaw -= (e.clientX - lastX) * k; look.pitch = Math.max(-0.9, Math.min(0.5, look.pitch - (e.clientY - lastY) * k * 0.8)); lastX = e.clientX; lastY = e.clientY; });
for (const n of ['pointerup', 'pointercancel']) { fire.addEventListener(n, e => { if ((e as PointerEvent).pointerId === finger) { finger = -1; release(); } }); canvas.addEventListener(n, e => { if ((e as PointerEvent).pointerId === drag) drag = -1; }); }
window.addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true; const f = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyR'].indexOf(e.code); if (f >= 0) pickForm([...FORMS, 'cleave'][f]!); if (e.code === 'KeyQ') turnBy(-1); if (e.code === 'KeyE') turnBy(1); if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); press(); }
  const b = ({ KeyF: quick.speed, KeyT: quick.view, KeyN: quick.sky, KeyH: quick.gray, KeyG: more.spot, KeyP: more.pause, Period: more.one, KeyM: more.storm } as Record<string, HTMLElement>)[e.code]; if (b) b.dispatchEvent(new PointerEvent('pointerdown')); paint();
});
window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') release(); });
const letGo = (): void => { for (const k in keys) keys[k] = false; hold = charging = false; charge = 0; drag = finger = -1; }; window.addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) letGo(); });

/* ---------------- 프레임 표시 ---------------- */
const times: number[] = []; let told = 0, ms1 = 0;
function meter(ms: number): void {
  times.push(ms); if (times.length > 600) times.shift(); ms1 += (spent - ms1) * 0.1; if (performance.now() - told < 400) return; told = performance.now(); const l = [...times].sort((a, b) => a - b), mid = l[l.length >> 1] || 16, late = l.filter(v => v > 33.3).length / l.length, n = fx.counts();
  $('fps').innerHTML = `<b>${Math.round(1000 / mid)}</b> 프레임 <i>33.3 ms 넘음 ${(late * 100).toFixed(1)}%</i><br>효과 셈 ${ms1.toFixed(2)} ms · 그리기 ${n.calls}/${calls}번<br>입자 ${n.sprites + n.cubes} · 단계 ${fx.tierAt}`;
}
function loop(t: number): void { requestAnimationFrame(loop); if (document.hidden) return; const ms = last ? t - last : 16.7; last = t; fx.pace(ms); step(Math.min(ms / 1000, 0.05)); draw(); meter(ms); $('charge').style.transform = `scaleY(${charge})`; }

/* ---------------- 시작 ---------------- */
setLevel(S.level); fit(); setSky(0); HV.reset(feet.x, groundY(feet.x, feet.z), feet.z, Math.PI); setView('after'); face('dummy', true); HV.step(0.016, heroAt()); lookAt(V(TARGET.dummy.x, groundY(TARGET.dummy.x, TARGET.dummy.z) + 1.1, TARGET.dummy.z)); paint(); step(0); draw(); document.body.classList.add('ready');
W.LAB = { S, fx, shots, stage, step, draw, fit, look, face, lookAt, setView, pickForm, pick, setSky, setLevel, paint, fireNow, press, release, TARGET, KEYS, FORMS, SKIES, get calls() { return calls; }, get charge() { return charge; }, set charge(v: number) { charge = v; }, eye(p: any) { eye = p && { at: V(p.at.x, p.at.y, p.at.z), to: V(p.to.x, p.to.y, p.to.z) }; }, aimAt(p: any) { lock = p ? V(p.x, p.y, p.z) : null; } };
if (!film) requestAnimationFrame(loop);
