/* 큰 마법을 필드에 얹는 자리. 필드의 한 프레임(FieldView.frame)을 감싸 같은 시계로 연주하고, 빛·어둠·눕는 풀을 게임의 유니폼에 덧쓴다.
   덧쓴 값은 다음 프레임이 시작되기 전에 게임의 값으로 되돌린다. 그래서 언제 끊어도 게임에 남는 것이 없다.
   마법 하나만 산다: 다시 시전하면 앞의 것을 먼저 거둔다. detach()는 감싼 것을 풀고 도구 상자까지 버린다. */
import ArcCaster from './arc-caster.ts';
import ArcGround from './arc-ground.ts';
import ArcScore from './arc-score.ts';
import ArcWarn from './arc-warn.ts';
import type { Air, Lamp } from './arc-barrage.ts';
import type { Jolt } from './arc-barrage-act.ts';
import type { ArcPlayer, Cue, Score } from './arc-score.ts';
import type { ArcTrench, Scar } from './arc-ground.ts';
import type { ArcKitBox, Palette, Rgb } from './arc-kit.ts';

declare const FieldLand: any;
/* scars: 땅에 남길 자국. 때가 되면 게임의 땅을 파고, 바뀐 땅을 다시 재라고 settle을 부른다
   clock: 게임이 때를 정하는 마법은 제 시각(초)을 여기로 알린다. 그림은 그 시각을 따라간다. 숫자가 아니면(null) 필드의 시계로 흐르고, NaN이면 게임이 그 마법을 거둔 것이라 함께 거둔다 */
export interface Show { readonly score: Score; readonly scars?: readonly Scar[]; clock?(): number | null; settle?(): void; draw(t: number, time: number, o: { calm?: boolean; night?: number }): Air }
/* night: 0~1. 시험장이 밤을 흉내 낼 때만 쓴다. eye: 화면을 그리기 직전에 시점을 바꾼다 (측면 감상). shake: 화면을 흔들어도 되는지 */
export interface HostOptions { calm: () => boolean; night?: () => number; eye?: (dt: number) => void; shake?: () => boolean; cue?: (c: Cue, show: Show) => void; over?: (how: 'done' | 'cut') => void }

/* 둘레를 누르는 어둠. 적의 예고가 놓인 땅은 덜 누른다. 화면 한 장이라 땅의 자리는 시선을 바닥 높이까지 이어 구한다 */
const VEIL_VERT = 'varying vec3 vRay; void main() { vec4 p = inverse(projectionMatrix * viewMatrix) * vec4(position.xy, 1.0, 1.0); vRay = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const VEIL_FRAG = ArcWarn.GLSL + 'uniform float uK, uDim; varying vec3 vRay; void main() { float dim = uDim; if (uKeepOn.x > 0.5 && vRay.y < -0.0001) { float k = onWarn(cameraPosition.xz + vRay.xz * (uKeepOn.y - cameraPosition.y) / vRay.y); dim *= 1.0 - 0.5 * k * k * k; } gl_FragColor = vec4(mix(vec3(1.0), vec3(0.33, 0.34, 0.52), uK) * mix(vec3(1.0), vec3(0.30, 0.34, 0.54), dim), 1.0); }';

class Host {
  kit: ArcKitBox | null = null; show: Show | null = null; player: ArcPlayer | null = null; time = 0; off = false; private undo: (() => void)[] = []; private o: HostOptions; private frame0: any; private exit0: any; private hue: Palette; private light: Rgb; private night: any = null; private caster = ArcCaster.attach(); private trench: ArcTrench | null = null; private bed = ArcGround.bed(); private warned = { value: new THREE.Vector2() };
  constructor(o: HostOptions, hue: Palette) {
    this.o = o; this.hue = hue; this.light = hue.light; this.frame0 = FieldView.frame; this.exit0 = FieldView.exit;
    FieldView.frame = (dt: number, wdt: number) => { this.restore(); this.frame0(dt, wdt); if (FieldView.on) this.step(dt, wdt); };
    FieldView.exit = () => { this.leave(); this.exit0(); }; // 필드를 떠날 때 장면이 통째로 바뀐다. 그 전에 내 것을 뗀다
  }
  /* 도구 상자를 바꿔 단다. 앞의 것은 버린다 */
  equip(kit: ArcKitBox): void { this.cut(); this.kit?.dispose(); this.kit = kit; kit.paint(this.hue); if (FieldView.on) scene.add(kit.group); }
  /* 미리 엮어 둔다: 첫 시전에서 셰이더를 기다리지 않게 */
  async warm(): Promise<void> { const k = this.kit; if (!k) return; for (const m of k.maps) renderer.initTexture(m); const earth = this.bed.primer(); await Promise.all([k.group, this.pane(), earth].map(o => renderer.compileAsync(o, camera, scene))); if (this.kit === k && !this.show) { k.prime(); scene.add(earth); this.primed = renderer.info.render.frame + 3; } }
  private primed = 0; // 이 프레임까지 빈 조각을 그려 둔다. 0이면 끝났다
  begin(show: Show): void { if (this.primed) { this.primed = 0; this.bed.primer().removeFromParent(); } this.cut(); this.at.x = player.pos.x; this.at.z = player.pos.z; this.show = show; this.player = ArcScore.play(show.score); this.trench = show.scars ? ArcGround.trench(show.scars, this.bed) : null; }
  /* 되감기와 건너뛰기. 앞으로 되감으면 그 뒤에 판 땅도 메운다 */
  seek(t: number): void { const p = this.player; if (!p) return; p.seek(t); if (this.trench?.ahead(t)) { ArcGround.fill(); this.trench.again(); this.show?.settle?.(); } }
  get live(): boolean { return !!this.show; }
  cut(): void { if (this.show) this.finish('cut'); }
  private finish(how: 'done' | 'cut'): void { this.player?.cut(); this.show = null; this.player = null; this.trench = null; this.caster.act = null; this.kit?.clear(); this.shade(this.o.night?.() ?? 0); this.restore(); this.o.over?.(how); }
  private leave(): void { this.cut(); if (this.primed) { this.primed = 0; this.kit?.clear(); } this.bed.off(); this.kit?.group.removeFromParent(); if (this.night) { this.night.removeFromParent(); this.night.geometry.dispose(); this.night.material.dispose(); this.night = null; } }
  private at = { x: 0, z: 0 };
  private step(dt: number, wdt: number): void {
    /* 쓰러지거나, 마을로 돌아가거나, 탑에 들어가 자리가 훌쩍 바뀌면 거둔다 */
    const P = player.pos, far = Math.hypot(P.x - this.at.x, P.z - this.at.z) > 25; this.at.x = P.x; this.at.z = P.z; if (this.show && (far || FieldView.field?.phase !== 'play')) this.cut(); const told = this.show?.clock?.() ?? null; if (told !== null && Number.isNaN(told)) this.cut();
    const p = this.player, kit = this.kit; if (kit && kit.group.parent !== scene) scene.add(kit.group); if (this.primed && renderer.info.render.frame > this.primed) { this.primed = 0; kit?.clear(); this.bed.primer().removeFromParent(); } const night = this.o.night?.() ?? 0; let air: Air | null = null;
    if (p && this.show && !this.off) {
      const go = Math.max(0, told === null ? wdt : told - p.t); if (!p.held) this.time += Math.min(go, ArcScore.STRIDE) * p.rate; const cues = p.step(go); if (this.o.cue) for (const c of cues) this.o.cue(c, this.show);
      if (this.trench?.step(p.t)) this.show.settle?.(); air = this.show.draw(p.t, this.time, { calm: this.o.calm(), night }); if (p.state === 'done') { this.finish('done'); air = null; }
    }
    this.bed.step(); this.light = air?.light ?? this.hue.light; this.caster.act = air?.act ?? null; this.shade(night, air ? air.veil : 0); this.mix(air, night); if (kit) { const E = DungeonView.kit.fx.u, q = E.uKeep.value[0], n = E.uKeepOn.value.x; this.warned.value.set(n, n > 0 ? ArcWarn.perch(q.x, q.y, q.z, q.w, E.uKeepR.value[0], FieldView.low) : 0); ArcWarn.heed(kit.u, E, this.warned); if (this.night) ArcWarn.heed(this.night.material.uniforms, E, this.warned); } /* 적의 예고가 놓인 자리 */ this.o.eye?.(dt); if (air?.jolt && this.o.shake?.() !== false) this.rock(air.jolt);
  }
  /* 화면을 흔든다. 카메라만 옮기고 겨누는 쪽(player)은 두므로, 흔들리는 동안에도 조준은 그대로다. 게임이 매 프레임 카메라를 새로 놓으므로 되돌릴 것은 없다 */
  private rock(j: Jolt): void { if (!j.pitch && !j.yaw && !j.roll && !j.back) return; camera.rotateY(j.yaw); camera.rotateX(j.pitch); camera.rotateZ(j.roll); camera.translateZ(j.back > 0 && HeroView.cam.pit > 0 ? this.room(j.back) : j.back); camera.updateMatrixWorld(); }
  /* 바닥 없는 밤의 그릇 안에서 뒤로 밀릴 수 있는 거리: 둑마루 너머나 벽 속으로 밀려 주인공이 땅에 가리면 그 앞에서 멈춘다 */
  private room(back: number): number { const p = camera.position, q = camera.quaternion, x = 2 * (q.x * q.z + q.w * q.y), y = 2 * (q.y * q.z - q.w * q.x), z = 1 - 2 * (q.x * q.x + q.y * q.y), ok = (d: number): boolean => HeroView.seen(p.x + x * d, p.y + y * d, p.z + z * d); if (ok(back)) return back; let a = 0, b = back; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; } return a; }
  private restore(): void { for (let i = this.undo.length - 1; i >= 0; i--) this.undo[i]!(); this.undo.length = 0; }
  private keep(o: any, k = 'value'): void { const v = o[k]; this.undo.push(() => { o[k] = v; }); }
  private keepAll(list: any[]): void { const was = list.map(v => v.clone()); this.undo.push(() => list.forEach((v, i) => v.copy(was[i]))); }
  /* 게임의 유니폼에 덧쓴다. 빛은 셋뿐이라 게임의 것과 내 것을 한데 놓고 센 것부터 고른다 */
  private mix(air: Air | null, night: number): void {
    if (!air && night <= 0) return; const U = FieldLand.U, K = DungeonView.kit, D = K.U, E = K.fx.u, dim = air ? air.dim : 0;
    this.keep(U.uGloom); this.keepAll([U.uSun.value]); U.uGloom.value = Math.max(U.uGloom.value, 0.86 * dim, 0.5 * night); U.uSun.value.multiplyScalar((1 - 0.62 * dim) * (1 - 0.88 * night));
    if (!air) return; const L = D.uL.value, C = D.uLc.value, gain = 1 + 0.15 * night, c = this.light, all: { v: any; c: any; k: number }[] = []; this.keepAll(L); this.keepAll(C); this.keepAll(E.uL.value); this.keepAll(E.uLc.value);
    for (let i = 1; i < 4; i++) { const k = Math.max(C[i].x, C[i].y, C[i].z); if (k > 0.01) all.push({ v: L[i].clone(), c: C[i].clone(), k }); } for (const l of air.lamps as Lamp[]) if (l.k > 0.01) { const k = l.k * gain; all.push({ v: new THREE.Vector4(l.x, l.y, l.z, l.range), c: new THREE.Vector3(c[0] * k, c[1] * c[1] * k * 1.2, c[2] * c[2] * k * 1.6), k }); }
    all.sort((a, b) => b.k - a.k); for (let i = 1; i < 4; i++) { const q = all[i - 1]; if (q) { L[i].copy(q.v); C[i].copy(q.c); } else C[i].set(0, 0, 0); } for (let i = 0; i < 4; i++) { E.uL.value[i].copy(L[i]); E.uLc.value[i].copy(C[i]); }
    if (air.press.length && E.uBentOn) { const A = E.uBentA.value, B = E.uBentB.value, on = E.uBentOn.value > 0; this.keepAll(A); this.keepAll(B); this.keep(E.uBentOn); if (!on) for (const b of B) b.set(0, 0, 0, 0); E.uBentOn.value = 1; let i = B.length - 1; for (const [x, z, r, flat, char] of air.press) { if (flat <= 0) continue; while (i >= 0 && on && B[i].y > 0) i--; if (i < 0) break; A[i].set(x, z, x, z); B[i].set(r, flat, char, 0); i--; } }
  }
  /* 둘레를 어둡게: 게임이 다 그린 화면에 어둠을 곱한다. 내 빛은 그 위에 그려진다. 밤 흉내도 같은 판이 맡는다 */
  private shade(k: number, dim = 0): void {
    if (k <= 0 && dim <= 0 && !this.primed) { if (this.night) this.night.visible = false; return; } this.pane();
    this.night.material.uniforms.uK.value = k; this.night.material.uniforms.uDim.value = dim * (1 - 0.7 * k); this.night.visible = true; if (this.night.parent !== scene) scene.add(this.night);
  }
  private pane(): any { if (this.night) return this.night; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.night = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uK: { value: 0 }, uDim: { value: 0 }, ...ArcWarn.own() }, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG })); this.night.name = 'arc-veil'; this.night.frustumCulled = false; this.night.renderOrder = 19; return this.night; }
  /* 처음부터 없던 것처럼 */
  detach(): void { this.leave(); this.caster.detach(); this.kit?.dispose(); this.kit = null; FieldView.frame = this.frame0; FieldView.exit = this.exit0; }
}
const ArcHost = { attach: (o: HostOptions, hue: Palette): Host => new Host(o, hue) };
export type ArcHostSeat = Host;
export default ArcHost;
