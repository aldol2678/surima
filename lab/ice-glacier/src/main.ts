/* 빙결 1 「절대영도 · 빙결 균열」 시험장. 필드에 들어간 뒤에만 불려 온다. 서고, 시전하고, 멈추고, 옆에서 본다. */
import ArcGlacier from '../../../src/arc-glacier.ts';
import ArcAim from '../../../src/arc-aim.ts';
import ArcFrost from '../../../src/arc-frost.ts';
import ArcHost from '../../../src/arc-host.ts';
import ArcGlacierKit from '../../../src/arc-glacier-kit.ts';
import ArcGlacierRules from '../../../src/arc-glacier-rules.ts';
import type { Grade, Stage } from '../../../src/arc-glacier-rules.ts';
import type { Show } from '../../../src/arc-host.ts';
import AimDesk from '../../ice-shared/aim-desk.ts';
import type { AimDeskSeat } from '../../ice-shared/aim-desk.ts';
import Bench from '../../ice-shared/bench.ts';
import Panel from './panel.ts';

declare const FieldLand: any;
const SEED = 1230;
/* 시험 자리: 서는 곳, 보는 쪽 */
const PLACES: Record<string, { name: string; x: number; z: number; yaw: number; pitch: number }> = {
  plain: { name: '들판', x: 7, z: 159, yaw: 0.79, pitch: -0.09 }, tower: { name: '탑 앞', x: -1, z: 287, yaw: 0, pitch: -0.09 },
  ruin: { name: '기둥 터', x: -5, z: 160, yaw: Math.PI, pitch: -0.05 }, wood: { name: '숲 어귀', x: -9, z: 151, yaw: 3.93, pitch: -0.09 },
};
type Eye = 'self' | 'side' | 'front' | 'high';
const EYES: Record<Eye, string> = { self: '내 시점', side: '측면', front: '정면', high: '위에서' };
const SUN: [number, number, number] = [0, 0, 0];
/* 시연 구도: 빙하가 화면 오른쪽 위에 다 담기는 자리 */
const SAMPLE = { radius: [7, 12, 20], hold: [0.5, 1, 4], frame: (from: { x: number; z: number }, yaw: number) => { const a = ArcAim.ahead(yaw), r = ArcAim.rightOf(a); return { x: from.x + a.x * 7 + r.x * 1.75, z: from.z + a.z * 7 + r.z * 1.75, yaw }; } } as const;

class Lab {
  host: any; panel: any; grade: Grade = 'high'; pick: Grade | 'auto' = 'auto'; seed = SEED; vary = false; night = 0; nightTo = 0; eye: Eye = 'self'; place = 'plain'; clean = true; readonly aim: AimDeskSeat; last: Stage | null = null; shown = 0; note = ''; ready = false; wait: Promise<void> | null = null; slow: number[] = []; loop = false; rate = 1; private gap = 0; private cost = { base: 0, cast: [] as number[] };
  constructor() {
    SUN[0] = FieldLand.SUN[0]; SUN[1] = FieldLand.SUN[1]; SUN[2] = FieldLand.SUN[2];
    this.aim = AimDesk.make(SAMPLE, this.ground); this.clean = !this.aim.foes;
    this.host = ArcHost.attach({ digs: false, frost: true, calm: () => !!Settings.get('eyes.flash'), night: () => this.night, shake: () => !!Settings.get('eyes.shake'), eye: (dt: number) => this.look(dt), over: (how: 'done' | 'cut') => this.over(how) }, ArcGlacier.HUE); this.panel = Panel.make(this);
    addEventListener('keydown', this.key);
  }
  auto(): Grade { if (fxLow()) return 'low'; const full: Grade = IS_TOUCH ? 'mid' : gfx.particles >= 0.99 ? 'high' : 'mid', down = this.slow.length; return down >= 2 || (down === 1 && full === 'mid') ? 'low' : down === 1 ? 'mid' : full; }
  want(): Grade { return this.pick === 'auto' ? this.auto() : this.pick; }
  /* 도구 상자를 만들고 셰이더를 엮는다. 받을 그림은 없다 */
  async load(grade = this.want()): Promise<void> {
    if (this.wait) await this.wait.catch(() => {}); if (this.ready && this.grade === grade && this.host.kit) return;
    this.wait = (async () => { this.ready = false; this.say('마법을 준비하는 중'); this.host.equip(ArcGlacierKit.make({ detail: ArcGlacierRules.detail(grade) })); this.grade = grade; await this.host.warm(); this.ready = true; this.say(this.host.trouble); })();
    try { await this.wait; } catch (e) { this.ready = false; console.warn(e); this.say('마법을 준비하지 못했습니다. 필드는 그대로 움직일 수 있습니다', true); throw e; } finally { this.wait = null; this.panel.sync(); }
  }
  say(text: string, retry = false): void { this.note = text; this.panel.say(text, retry); }
  ground = (x: number, z: number): number => FieldView.low(x, z);
  async cast(): Promise<boolean> {
    if (!FieldView.on) return false; const g = this.want(); if (!this.ready || this.grade !== g) { try { await this.load(g); } catch { return false; } if (!FieldView.on) return false; }
    const aim = this.aim.read(); if (!aim) { this.say('땅을 겨눈 다음 시전하세요'); this.shown = 1.8; return false; }
    if (this.vary) this.seed = (this.seed * 48271 + 11) % 2147483647; const tip = new THREE.Vector3(); this.host.cut();
    const s = this.last = ArcGlacierRules.stage({ seed: this.seed, grade: g, aim, ground: this.ground }); this.aim.trace(AimDesk.circle(s.eruption, s.radius));
    const show: Show & { most: number } = (() => { const gl = ArcGlacier.make(this.host.kit, s, { tip: () => { FieldView.tip(tip); return tip; }, sun: SUN }); return { score: s.score, most: gl.most, draw: (t, time, o) => gl.draw(t, time, o) }; })();
    this.host.begin(show); this.host.player.rate = this.rate; this.say(this.host.trouble); this.cost.cast.length = 0; this.panel.sync(); return true;
  }
  cut(): void { this.host.cut(); this.panel.sync(); }
  private over(how: 'done' | 'cut'): void {
    if (how === 'done' && this.pick === 'auto' && this.cost.cast.length > 60) { const q = this.cost.cast.slice().sort((a, b) => a - b), mid = q[q.length >> 1]!, tail = q[Math.floor(q.length * 0.95)]!; if (this.cost.base > 0 && mid > 24 && tail > this.cost.base * 1.6 && this.slow.length < 2) this.slow.push(mid); }
    this.panel?.sync(); if (how === 'done' && this.loop) this.again = 0.7;
  }
  private again = 0; private wasAt = 0;
  /* 시점과 뒷정리. 필드가 한 프레임을 끝낸 뒤, 그리기 전에 불린다 */
  private look(dt: number): void {
    const now = performance.now(), gap = now - this.wasAt; this.wasAt = now; if (gap > 0 && gap < 400) { if (this.host.live && !this.host.player?.held) this.cost.cast.push(gap); else this.cost.base = this.cost.base ? this.cost.base * 0.96 + gap * 0.04 : gap; } this.gap = gap;
    this.night += (this.nightTo - this.night) * Math.min(1, dt * 3); if (Math.abs(this.nightTo - this.night) < 0.004) this.night = this.nightTo;
    if (this.clean && run && run.foes.length) { for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; } if (this.again > 0 && (this.again -= dt) <= 0 && this.loop && playing) void this.cast();
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.say(''); this.aim.step(); this.panel.tick();
    const s = this.last; if (this.eye === 'self' || !s) return; const E = s.eruption, mid = { x: (s.from.x + E.x) / 2, z: (s.from.z + E.z) / 2 }, tall = camera.aspect < 1, wide = tall ? 1.75 : 1, sink = tall && this.panel.wide ? 11 : 0;
    if (this.eye === 'side') { const d = 17 * wide; camera.position.set(mid.x + s.right.x * d, E.y + 5.2, mid.z + s.right.z * d); camera.lookAt(E.x - s.right.x * 1.2, E.y + 4.0 - sink, E.z - s.right.z * 1.2); }
    else if (this.eye === 'front') { const d = 15 * wide; camera.position.set(E.x + s.ahead.x * d + s.right.x * 4, E.y + 2.4, E.z + s.ahead.z * d + s.right.z * 4); camera.lookAt(E.x, E.y + 4.0 - sink * 0.8, E.z); }
    else { camera.position.set(E.x - s.ahead.x * 14, E.y + 20, E.z - s.ahead.z * 14); camera.lookAt(E.x, E.y + 1.5, E.z); }
    const gy = this.ground(camera.position.x, camera.position.z) + 0.8; if (camera.position.y < gy) camera.position.y = gy; camera.updateMatrixWorld();
  }
  go(id: string): void { const p = PLACES[id]; if (!p || !FieldView.on) return; this.cut(); this.place = id; player.pos.set(p.x, this.ground(p.x, p.z) + 1.7, p.z); player.vel.set(0, 0, 0); player.yaw = p.yaw; player.pitch = p.pitch; this.eye = 'self'; this.panel.sync(); }
  hold(on = !this.host.player?.held): void { if (this.host.player) this.host.player.held = on; this.panel.sync(); }
  seek(t: number): void { const p = this.host.player; if (p) { this.host.seek(t); p.held = true; } this.panel.sync(); }
  pace(r: number): void { this.rate = r; if (this.host.player) this.host.player.rate = r; this.panel.sync(); }
  private key = (e: KeyboardEvent): void => {
    if (e.repeat || !FieldView.on || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.matches?.('input,select,textarea')) return;
    const act: Record<string, () => void> = { Digit7: () => void this.cast(), Digit8: () => this.cut(), Digit9: () => { const all = Object.keys(EYES) as Eye[]; this.eye = all[(all.indexOf(this.eye) + 1) % all.length]!; this.panel.sync(); }, Digit0: () => this.hold() }; const f = act[e.code]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
  };
  /* 주소에 ?bench=low|mid|high가 있으면 성능을 잰다 */
  bench(): void { Bench.ask(this, true); }
  /* 지금 살아 있는 것: 시험과 표시가 함께 읽는다 */
  stats(): object { const k = this.host.kit, p = this.host.player, s = this.last; return { live: this.host.live, state: p ? p.state : 'none', t: p ? p.t : 0, waiting: p ? p.waiting : 0, held: !!p?.held, ...(k ? k.live() : { calls: 0, items: 0 }), ice: k ? k.ice.n : 0, shard: k ? k.shard.n : 0, crack: k ? k.crack.n : 0, mist: k ? k.mist.n : 0, spark: k ? k.spark.n : 0, glow: k ? k.glow.n : 0, most: this.host.show?.most ?? 0, grade: this.grade, gap: this.gap, memory: { ...renderer.info.memory }, undo: this.host.undo.length, stage: s ? { dE: +s.dE.toFixed(2), radius: s.radius, end: s.T.end } : null, frost: ArcFrost.get().state(), trouble: this.host.trouble }; }
  leave(): void { removeEventListener('keydown', this.key); this.host.detach(); this.aim.wipe(); this.panel.remove(); }
}
function fxLow(): boolean { return gfx.particles < 0.5; }
const GlacierLab = { PLACES, EYES, open: (): Lab => new Lab() };
export type LabDesk = Lab;
export default GlacierLab;
