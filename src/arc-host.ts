/* 큰 마법을 필드에 얹는 자리. 필드의 한 프레임(FieldView.frame)을 감싸 같은 시계로 연주하고, 빛·어둠·눕는 풀·얼어붙은 땅을 게임의 유니폼에 덧쓴다.
   덧쓴 값은 다음 프레임이 시작되기 전에 게임의 값으로 되돌린다. 그래서 언제 끊어도 게임에 남는 것이 없다.
   마법마다 자리(Host)를 하나씩 붙이지만, 게임을 감싸고 덧쓰는 일은 모두 필드에 하나뿐인 Field가 맡는다. 그래서 여럿을 붙여도 어둠과 빛이 겹치지 않고, 어떤 순서로 떼어도 게임의 함수가 그대로 돌아온다.
   한 번에 마법 하나만 산다: 어느 자리에서든 새로 시전하면 앞의 것을 먼저 거둔다. detach()는 그 자리를 떼고 도구 상자까지 버린다. */
import ArcCaster from './arc-caster.ts';
import ArcFrost from './arc-frost.ts';
import ArcGround from './arc-ground.ts';
import ArcHook from './arc-hook.ts';
import ArcScore from './arc-score.ts';
import ArcWarn from './arc-warn.ts';
import type { Air, Jolt } from './arc-air.ts';
import type { ArcCasterSeat } from './arc-caster.ts';
import type { ArcPlayer, Cue, Score } from './arc-score.ts';
import type { ArcBed, ArcTrench, Scar } from './arc-ground.ts';

declare const FieldLand: any;
type Rgb = readonly [number, number, number];
/* 자리가 읽는 빛깔은 둘뿐이다. light: 마법이 주변을 비추는 빛, veil: 화면을 누르는 어둠의 빛깔 */
export interface Hue { readonly light: Rgb; readonly veil?: Rgb }
/* 마법의 도구 상자가 지킬 약속. P는 그 상자가 읽는 빛깔이다 */
export interface Box<P> { readonly group: any; readonly maps: any[]; readonly u: any; paint(p: P): void; prime(): void; clear(): void; live(): { calls: number; items: number }; dispose(): void }
/* scars: 땅에 남길 자국. 때가 되면 게임의 땅을 파고, 바뀐 땅을 다시 재라고 settle을 부른다. most: 살아 있는 입자의 가장 많은 수 (표시에 쓴다) */
export interface Show { readonly score: Score; readonly scars?: readonly Scar[]; readonly most?: number; settle?(): void; draw(t: number, time: number, o: { calm?: boolean; night?: number }): Air }
/* digs: 땅을 파는 마법인지(기본 참). 거짓이면 흙의 채비를 하지 않는다. frost: 땅과 풀을 얼리는 마법인지(기본 거짓). 참이면 땅의 서리 유니폼을 켠다
   night: 0~1. 시험장이 밤을 흉내 낼 때만 쓴다. eye: 화면을 그리기 직전에 시점을 바꾼다 (측면 감상). shake: 화면을 흔들어도 되는지 */
export interface HostOptions { calm: () => boolean; digs?: boolean; frost?: boolean; night?: () => number; eye?: (dt: number) => void; shake?: () => boolean; cue?: (c: Cue, show: Show) => void; over?: (how: 'done' | 'cut') => void }

const VEIL: Rgb = [0.30, 0.34, 0.54];

/* 어둠 한 장. 예고가 놓인 땅을 지나는 눈길에서는 어둠을 덜 먹인다: 마법의 어둠 속에서도 예고는 제 빛깔로 읽힌다 */
const VEIL_VERT = 'varying vec3 vRay; void main() { vec4 p = inverse(projectionMatrix * viewMatrix) * vec4(position.xy, 1.0, 1.0); vRay = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const VEIL_FRAG = ArcWarn.GLSL + 'uniform float uK, uDim; uniform vec3 uVeil; varying vec3 vRay; void main() { float dim = uDim; if (uKeepOn.x > 0.5 && vRay.y < -0.0001) { float k = seeWarn(cameraPosition + vRay); dim *= 1.0 - k; } gl_FragColor = vec4(mix(vec3(1.0), vec3(0.33, 0.34, 0.52), uK) * mix(vec3(1.0), uVeil, dim), 1.0); }';

/* ---------------- 필드에 하나뿐인 것: 감쌈, 어둠 한 장, 덧쓴 유니폼, 시전자의 몸, 흙 ---------------- */
class Field {
  rendering = true;
  readonly seats: Host<any>[] = []; readonly undo: (() => void)[] = []; caster: ArcCasterSeat | null = null; private unhook: (() => void)[] = []; private night: any = null; private ground: ArcBed | null = null;
  get bed(): ArcBed { return this.ground ??= ArcGround.bed(); }
  join(h: Host<any>): void {
    this.seats.push(h); if (this.seats.length > 1) return; this.caster = ArcCaster.attach();
    this.unhook = [ArcHook.wrap(FieldView, 'frame', was => (dt: number, wdt: number) => { this.restore(); was(dt, wdt); if (FieldView.on && this.seats.length) this.step(dt, wdt); }),
      ArcHook.wrap(FieldView, 'exit', was => () => { for (const s of this.seats.slice()) s.detach(); was(); })]; // 필드를 떠날 때 장면이 통째로 바뀐다. 그 전에 내 것을 뗀다
  }
  drop(h: Host<any>): void { const i = this.seats.indexOf(h); if (i < 0) return; this.seats.splice(i, 1); if (this.seats.length) return; this.empty(); this.caster?.detach(); for (const f of this.unhook.splice(0)) f(); }
  private empty(): void { this.quiet(0); this.ground?.off(); if (this.night) { this.night.removeFromParent(); this.night.geometry.dispose(); this.night.material.dispose(); this.night = null; } }
  dusk(): number { return this.seats.reduce((n, s) => Math.max(n, s.night), 0); }
  /* 마법이 끝났거나 끊겼다. 그 자리에서 바로 게임의 값으로 돌아간다 */
  quiet(night = this.dusk()): void { if (this.caster) this.caster.act = null; this.shade(night); this.restore(); ArcFrost.get().off(); }
  private step(dt: number, wdt: number): void {
    const night = this.dusk(); let air: Air | null = null, lead: Host<any> | null = null; for (const s of this.seats) { const a = s.play(wdt, night); if (a) { air = a; lead = s; } }
    if (!this.rendering) return;
    if (lead) { const E = DungeonView.kit.fx.u; ArcWarn.heed(lead.kit!.u, E); if (this.night) ArcWarn.heed(this.night.material.uniforms, E); } // 적의 예고가 놓인 자리
    this.ground?.step(); this.caster!.act = air?.act ?? null; this.shade(night, air ? air.veil : 0, lead?.hue.veil); this.mix(air, night, lead?.hue.light); if (air?.frost && lead?.frost) ArcFrost.get().set(air.frost); else ArcFrost.get().off();
    for (const s of this.seats) s.look(dt); if (air?.jolt && lead!.shaky) this.rock(air.jolt);
  }
  /* 화면을 흔든다. 카메라만 옮기고 겨누는 쪽(player)은 두므로, 흔들리는 동안에도 조준은 그대로다. 게임이 매 프레임 카메라를 새로 놓으므로 되돌릴 것은 없다 */
  private rock(j: Jolt): void { if (!j.pitch && !j.yaw && !j.roll && !j.back) return; camera.rotateY(j.yaw); camera.rotateX(j.pitch); camera.rotateZ(j.roll); camera.translateZ(j.back); camera.updateMatrixWorld(); }
  // 유니폼 배열은 프레임마다 같은 객체를 쓴다. 보관용 벡터도 재사용한다.
  private saved = new WeakMap<object, any>();
  private snapshot(v: any): void {
    let saved = this.saved.get(v);
    if (!saved) { saved = v.clone(); this.saved.set(v, saved); }
    else saved.copy(v);
  }
  private restore(): void { for (let i = this.undo.length - 1; i >= 0; i--) this.undo[i]!(); this.undo.length = 0; }
  private keep(o: any, k = 'value'): void { const v = o[k]; this.undo.push(() => { o[k] = v; }); }
  private keepAll(list: any[]): void {
    for (const v of list) this.snapshot(v);
    this.undo.push(() => { for (const v of list) v.copy(this.saved.get(v)); });
  }
  /* 게임의 유니폼에 덧쓴다. 빛은 셋뿐이라 게임의 것과 내 것을 한데 놓고 센 것부터 고른다 */
  private mix(air: Air | null, night: number, c: Rgb = [1, 1, 1]): void {
    if (!air && night <= 0) return; const U = FieldLand.U, K = DungeonView.kit, D = K.U, E = K.fx.u, dim = air ? air.dim : 0, cool = air?.cool ?? 0;
    this.keep(U.uGloom); this.keepAll([U.uSun.value]); U.uGloom.value = Math.max(U.uGloom.value, 0.86 * dim, 0.5 * night); U.uSun.value.multiplyScalar((1 - 0.62 * dim) * (1 - 0.88 * night)); if (cool > 0) U.uSun.value.multiply(new THREE.Vector3(1 - 0.10 * cool, 1 - 0.03 * cool, 1 + 0.03 * cool));
    if (!air) return; const L = D.uL.value, C = D.uLc.value, gain = 1 + 0.15 * night, all: { v: any; c: any; k: number }[] = []; this.keepAll(L); this.keepAll(C); this.keepAll(E.uL.value); this.keepAll(E.uLc.value);
    for (let i = 1; i < 4; i++) { const k = Math.max(C[i].x, C[i].y, C[i].z); if (k > 0.01) all.push({ v: L[i].clone(), c: C[i].clone(), k }); } for (const l of air.lamps) if (l.k > 0.01) { const k = l.k * gain; all.push({ v: new THREE.Vector4(l.x, l.y, l.z, l.range), c: new THREE.Vector3(c[0] * k, c[1] * c[1] * k * 1.2, c[2] * c[2] * k * 1.6), k }); }
    all.sort((a, b) => b.k - a.k); for (let i = 1; i < 4; i++) { const q = all[i - 1]; if (q) { L[i].copy(q.v); C[i].copy(q.c); } else C[i].set(0, 0, 0); } for (let i = 0; i < 4; i++) { E.uL.value[i].copy(L[i]); E.uLc.value[i].copy(C[i]); }
    if (air.press.length && E.uBentOn) { const A = E.uBentA.value, B = E.uBentB.value, on = E.uBentOn.value > 0; this.keepAll(A); this.keepAll(B); this.keep(E.uBentOn); if (!on) for (const b of B) b.set(0, 0, 0, 0); E.uBentOn.value = 1; let i = B.length - 1; for (const [x, z, r, flat, char, x1 = x, z1 = z] of air.press) { if (flat <= 0) continue; while (i >= 0 && on && B[i].y > 0) i--; if (i < 0) break; A[i].set(x, z, x1, z1); B[i].set(r, flat, char, 0); i--; } }
  }
  /* 둘레를 어둡게: 게임이 다 그린 화면에 어둠을 곱한다. 내 빛은 그 위에 그려진다. 밤 흉내도 같은 판이 맡는다 */
  private shade(k: number, dim = 0, veil: Rgb = VEIL): void {
    if (k <= 0 && dim <= 0 && !this.seats.some(s => s.priming)) { if (this.night) this.night.visible = false; return; }
    const u = this.pane().material.uniforms; u.uK.value = k; u.uDim.value = dim * (1 - 0.7 * k); u.uVeil.value.set(...veil); this.night.visible = true; if (this.night.parent !== scene) scene.add(this.night);
  }
  pane(): any { if (this.night) return this.night; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.night = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uK: { value: 0 }, uDim: { value: 0 }, uVeil: { value: new THREE.Vector3(...VEIL) }, ...ArcWarn.own() }, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG })); this.night.name = 'arc-veil'; this.night.frustumCulled = false; this.night.renderOrder = 19; return this.night; }
}
const FIELD = new Field();

/* ---------------- 마법 하나의 자리: 도구 상자, 빛깔, 지금 연주하는 것 ---------------- */
class Host<P extends Hue> {
  kit: Box<P> | null = null; show: Show | null = null; player: ArcPlayer | null = null; time = 0; off = false; readonly hue: P; private o: HostOptions; private trench: ArcTrench | null = null; private primed = -1; /* 준비용 빈 조각은 그리는 한 프레임만 남긴다. */ private at = { x: 0, z: 0 };
  get frost(): boolean { return !!this.o.frost; }
  private shaders: any[] = [];
  private pending: any[] | null = null;
  private warmed = false;
  constructor(o: HostOptions, hue: P) { this.o = o; this.hue = hue; FIELD.join(this); }
  private get digs(): boolean { return this.o.digs !== false; }
  get caster(): ArcCasterSeat { return FIELD.caster!; }
  get undo(): readonly (() => void)[] { return FIELD.undo; }
  get live(): boolean { return !!this.show; }
  get night(): number { return this.o.night?.() ?? 0; }
  get shaky(): boolean { return this.o.shake?.() !== false; }
  get priming(): boolean { return this.primed >= 0; }
  look(dt: number): void { this.o.eye?.(dt); }
  /* 도구 상자를 바꿔 단다. 앞의 것은 버린다 */
  equip(kit: Box<P>): void {
    this.cut(); this.kit?.dispose();
    this.shaders.length = 0; this.pending = null; this.warmed = false;
    this.kit = kit; kit.paint(this.hue);
  }
  /* 장착한 주문만 유휴 시간에 재질 하나씩 준비한다. 도중에 누르면 아직 남은 것만 처리한다.
     별도 타이머나 Promise가 없으므로 필드 이탈 뒤에 자원이 다시 만들어지지 않는다. */
  warm(one = false): boolean {
    if (this.warmed) return true;
    const k = this.kit;
    if (!k) throw Error('빙결 재질 없음');
    if (!this.pending) {
      this.pending = [...k.group.children, FIELD.pane()];
      if (this.digs) this.pending.push(FIELD.bed.primer());
      for (const m of k.maps) renderer.initTexture(m);
    }
    while (this.pending.length) {
      const object = this.pending.shift();
      for (const material of renderer.compile(object, camera, scene)) this.shaders.push(material);
      if (one) return false;
    }
    if (one) {
      // 병렬 컴파일이 끝나기 전에 LINK_STATUS를 읽거나 그리면 렌더 스레드가 멎는다.
      const gl = renderer.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile');
      if (ext) for (const material of this.shaders) {
        const program = renderer.properties.get(material).currentProgram?.program;
        if (program && !gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR)) return false;
      }
      this.check();
    }
    k.prime();
    if (this.digs) scene.add(FIELD.bed.primer());
    this.primed = renderer.info.render.frame;
    this.warmed = true;
    return true;
  }
  /* 셰이더 오류는 첫 그리기까지 미뤄질 수 있다. 확정 전에 연결 성공을 한 번 확인한다. */
  check(): void {
    const gl = renderer.getContext();
    if (gl.isContextLost()) throw Error('WebGL 연결이 끊겼다');
    for (const m of this.shaders) {
      const program = renderer.properties.get(m).currentProgram?.program;
      if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('빙결 셰이더 오류 ' + m.name);
    }
    this.shaders.length = 0;
    // 첫 시전까지 그린 프레임이 없어도 준비용 빈 조각은 가져가지 않는다.
    if (this.priming) { this.unprime(); this.kit?.clear(); }
  }
  private unprime(): void { if (!this.priming) return; this.primed = -1; this.kit?.group.removeFromParent(); if (this.digs) FIELD.bed.primer().removeFromParent(); }
  /* 연주를 시작한다. 다른 자리의 것은 여기서 거둔다. 도구 상자는 자리마다 하나뿐이라, 새 show는 제 자리를 cut()한 뒤에 만든다 (먼저 만들면 심어 둔 입자가 함께 치워진다) */
  begin(show: Show): void { this.unprime(); for (const s of FIELD.seats) s.cut(); this.at.x = player.pos.x; this.at.z = player.pos.z; this.show = show; this.time = 0; /* 흐르는 결도 처음부터: 같은 시드면 몇 번째로 쏘든 같은 그림이다 */ this.player = ArcScore.play(show.score); this.trench = show.scars ? ArcGround.trench(show.scars, FIELD.bed) : null; }
  /* 본편은 60 Hz 전투 시계가 흐른 틱만큼만 악보도 움직인다.
     seek로 절대 시각에 맞추므로 한 프레임이 STRIDE보다 길어도 그림이 뒤처지지 않는다. */
  clock(t: number): void {
    const p = this.player;
    if (!p) return;
    p.held = true; p.seek(t); this.time = p.t;
    if (p.state === 'done') this.finish('done');
  }
  /* 되감기와 건너뛰기. 앞으로 되감으면 그 뒤에 판 땅도 메운다 */
  seek(t: number): void { const p = this.player; if (!p) return; p.seek(t); if (this.trench?.ahead(t)) { ArcGround.fill(); this.trench.again(); this.show?.settle?.(); } }
  cut(): void { if (this.show) this.finish('cut'); }
  private finish(how: 'done' | 'cut'): void { this.player?.cut(); this.show = null; this.player = null; this.trench = null; this.kit?.clear(); this.kit?.group.removeFromParent(); FIELD.quiet(); this.o.over?.(how); }
  leave(): void { this.cut(); if (this.priming) { this.unprime(); this.kit?.clear(); } this.kit?.group.removeFromParent(); }
  /* 필드가 한 프레임을 끝낸 뒤에 불린다. 살아 있으면 세계에 줄 것을 돌려준다 */
  play(wdt: number, night: number): Air | null {
    /* 쓰러지거나, 마을로 돌아가거나, 탑에 들어가 자리가 훌쩍 바뀌면 거둔다 */
    const P = player.pos, far = Math.hypot(P.x - this.at.x, P.z - this.at.z) > 25; this.at.x = P.x; this.at.z = P.z; if (this.show && (far || FieldView.field?.phase !== 'play')) this.cut();
    const p = this.player, kit = this.kit;
    if (!FIELD.rendering) return null;
    if (this.priming && renderer.info.render.frame > this.primed) { this.unprime(); kit?.clear(); }
    if (kit && (p || this.priming) && kit.group.parent !== scene) scene.add(kit.group);
    if (!p || !this.show || this.off) return null;
    if (!p.held) this.time += Math.min(Math.max(0, wdt), ArcScore.STRIDE) * p.rate; const cues = p.step(Math.max(0, wdt)); if (this.o.cue) for (const c of cues) this.o.cue(c, this.show);
    if (this.trench?.step(p.t)) this.show.settle?.(); const air = this.show.draw(p.t, this.time, { calm: this.o.calm(), night }); if (p.state !== 'done') return air; this.finish('done'); return null;
  }
  /* 처음부터 없던 것처럼. 두 번 불러도 된다 */
  detach(): void { this.leave(); this.kit?.dispose(); this.kit = null; this.shaders.length = 0; this.pending = null; FIELD.drop(this); }
}
const ArcHost = { rendering: (on: boolean) => { FIELD.rendering = on; }, attach: <P extends Hue>(o: HostOptions, hue: P): Host<P> => new Host<P>(o, hue) };
export type ArcHostSeat<P extends Hue = Hue> = Host<P>;
export default ArcHost;
