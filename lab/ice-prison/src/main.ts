/* 빙옥 · 봉인 사슬 시험장. 필드에 들어간 뒤에만 불려 온다. 겨누고, 시전하고, 멈추고, 옆에서 본다. */
import ArcPrison from '../../../src/arc-prison.ts';
import ArcPrisonRules from '../../../src/arc-prison-rules.ts';
import ArcPrisonKit from '../../../src/arc-prison-kit.ts';
import ArcAim from '../../../src/arc-aim.ts';
import ArcHost from '../../../src/arc-host.ts';
import type { Aim } from '../../../src/arc-aim.ts';
import type { Grade, Stage } from '../../../src/arc-prison-rules.ts';
import type { Show } from '../../../src/arc-host.ts';
import AimDesk from '../../ice-shared/aim-desk.ts';
import type { AimDeskSeat } from '../../ice-shared/aim-desk.ts';
import Bench from '../../ice-shared/bench.ts';
import Panel from './panel.ts';

declare const FieldLand: any;
const SEED = 1230;
/* 시연 구도: 감옥이 시전자의 머리 위로 다 보이는 거리 */
const SAMPLE = { radius: [3.5, 6.1, 9], hold: [0.8, 1.22, 4], frame: (from: { x: number; z: number }, yaw: number) => { const a = ArcAim.ahead(yaw); return { x: from.x + a.x * 24, z: from.z + a.z * 24, yaw }; } } as const;
/* 시험 자리: 서는 곳, 보는 쪽 */
const PLACES: Record<string, { name: string; x: number; z: number; yaw: number; pitch: number }> = {
  plain: { name: '들판', x: 7, z: 159, yaw: 0.79, pitch: -0.17 }, tower: { name: '탑 앞', x: -1, z: 287, yaw: 0, pitch: -0.14 },
  ruin: { name: '기둥 터', x: -5, z: 160, yaw: Math.PI, pitch: -0.12 }, wood: { name: '숲 어귀', x: -9, z: 151, yaw: 3.93, pitch: -0.16 },
};
type Eye = 'self' | 'side' | 'front' | 'high';
const EYES: Record<Eye, string> = { self: '내 시점', side: '측면', front: '정면', high: '위에서' };

class Lab {
  host: any; panel: any; grade: Grade = 'high'; pick: Grade | 'auto' = 'auto'; seed = SEED; vary = false; night = 0; nightTo = 0; eye: Eye = 'self'; place = 'plain'; clean = true; readonly aim: AimDeskSeat; last: Stage | null = null; shown = 0; note = ''; ready = false; wait: Promise<void> | null = null; slow: number[] = []; loop = false; rate = 1; private gap = 0;
  constructor() {
    this.aim = AimDesk.make(SAMPLE, this.ground); this.clean = !this.aim.foes;
    this.host = ArcHost.attach({ digs: false, calm: () => !!Settings.get('eyes.flash'), night: () => this.night, shake: () => !!Settings.get('eyes.shake'), eye: (dt: number) => this.look(dt), over: (how: 'done' | 'cut') => this.over(how) }, ArcPrisonKit.ICE); this.panel = Panel.make(this);
    addEventListener('keydown', this.key);
  }
  auto(): Grade { if (fxLow()) return 'low'; const full: Grade = IS_TOUCH ? 'mid' : gfx.particles >= 0.99 ? 'high' : 'mid', down = this.slow.length; return down >= 2 || (down === 1 && full === 'mid') ? 'low' : down === 1 ? 'mid' : full; }
  want(): Grade { return this.pick === 'auto' ? this.auto() : this.pick; }
  /* 도구 상자를 만들고 셰이더를 엮는다. 받을 그림은 없다: 무늬까지 그 자리에서 굽는다 */
  async load(grade = this.want()): Promise<void> {
    if (this.wait) await this.wait.catch(() => {}); if (this.ready && this.grade === grade && this.host.kit) return;
    this.wait = (async () => { this.ready = false; this.say('마법을 준비하는 중'); this.host.equip(ArcPrisonKit.make({ detail: ArcPrisonRules.detail(grade) })); this.grade = grade; await this.host.warm(); this.ready = true; this.say(''); })();
    try { await this.wait; } catch (e) { this.ready = false; console.warn(e); this.say('마법을 준비하지 못했습니다. 필드는 그대로 움직일 수 있습니다', true); throw e; } finally { this.wait = null; this.panel.sync(); }
  }
  say(text: string, retry = false): void { this.note = text; this.panel.say(text, retry); }
  ground = (x: number, z: number): number => FieldView.low(x, z);
  /* 그 자리에 선 풀의 높이(m). 숨는 풀숲은 허리까지, 풀밭은 땅 지도(field-land.ts)의 짙기만큼이다 */
  grass = (x: number, z: number): number => { if (FieldRules.grassIn(x, z) > 0) return 1.1; const m = FieldLand.U.uMap.value.image, B = FieldRules.BOUNDS, i = Math.floor(x - B.x0), j = Math.floor(z - B.z0); return i < 0 || j < 0 || i >= m.width || j >= m.height ? 0 : 0.62 * m.data[(j * m.width + i) * 4 + 3] / 255; };
  async cast(again?: Aim | null): Promise<boolean> {
    if (!FieldView.on) return false; const g = this.want(); if (!this.ready || this.grade !== g) { try { await this.load(g); } catch { return false; } if (!FieldView.on) return false; }
    const aim = again ? { ...again, radius: this.aim.radius, hold: this.aim.hold } : this.aim.read(); if (!aim) { this.say('땅을 겨눈 다음 시전하세요'); this.shown = 1.8; return false; }
    if (this.vary) this.seed = (this.seed * 48271 + 11) % 2147483647; const P = player.pos; this.was = aim;
    const s = this.last = ArcPrisonRules.stage({ seed: this.seed, grade: g, aim, ground: this.ground }), target = s.target, tip = new THREE.Vector3(); this.aim.trace(AimDesk.circle(target, s.R)); this.say(''); this.host.cut();
    const show: Show & { most: number } = (() => { const f = ArcPrison.make(this.host.kit, s, { tip: () => { FieldView.tip(tip); return tip; }, ground: this.ground, grass: this.grass, sun: { x: FieldLand.SUN[0], y: FieldLand.SUN[1], z: FieldLand.SUN[2] } }); return { score: s.score, most: f.most, draw: (t, time, o) => f.draw(t, time, o) }; })();
    this.host.begin(show); this.host.player.rate = this.rate; HeroView.fire({ ...hero(), yaw: Math.atan2(target.x - P.x, target.z - P.z), pitch: 0.42 }); this.panel.sync(); return true;
  }
  /* 앞의 조준. 옆에서 보며 다시 시전할 때는 같은 자리를 겨눈다 */
  was: Aim | null = null;
  cut(): void { this.host.cut(); this.panel.sync(); }
  private over(how: 'done' | 'cut'): void { this.panel?.sync(); if (how === 'done' && this.loop) this.again = 0.7; }
  private again = 0; private wasAt = 0;
  /* 시점과 뒷정리. 필드가 한 프레임을 끝낸 뒤, 그리기 전에 불린다 */
  private look(dt: number): void {
    const now = performance.now(); this.gap = now - this.wasAt; this.wasAt = now;
    this.night += (this.nightTo - this.night) * Math.min(1, dt * 3); if (Math.abs(this.nightTo - this.night) < 0.004) this.night = this.nightTo;
    if (this.clean && run && run.foes.length) { for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; } if (this.again > 0 && (this.again -= dt) <= 0 && this.loop && playing) void this.cast(this.was);
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.say(''); this.aim.step(); this.panel.tick();
    const s = this.last; if (this.eye === 'self' || !s) return; const mid = { x: (s.from.x + s.target.x) / 2, z: (s.from.z + s.target.z) / 2 }, R = s.R, H = s.wallH, tall = camera.aspect < 1, wide = tall ? 1.75 : 1, sink = tall && this.panel.wide ? H * 1.4 : 0;
    if (this.eye === 'side') { const d = (1.9 * R + s.dist * 0.30) * wide; camera.position.set(mid.x + s.right.x * d, s.target.y + H * 0.90, mid.z + s.right.z * d); const m = tall ? 3.5 : 1.6; camera.lookAt(mid.x + s.ahead.x * m, s.target.y + H * 0.60 - sink, mid.z + s.ahead.z * m); }
    else if (this.eye === 'front') { const d = 1.75 * R * wide + 2; camera.position.set(s.target.x + s.ahead.x * d + s.right.x * 0.3 * R, s.target.y + H * 0.22, s.target.z + s.ahead.z * d + s.right.z * 0.3 * R); camera.lookAt(s.target.x, s.target.y + H * 0.55 - sink * 0.8, s.target.z); }
    else { camera.position.set(s.target.x - s.ahead.x * 1.35 * R, s.target.y + H * 2.1, s.target.z - s.ahead.z * 1.35 * R); camera.lookAt(s.target.x, s.target.y + H * 0.35, s.target.z); }
    const g = this.ground(camera.position.x, camera.position.z) + 0.8; if (camera.position.y < g) camera.position.y = g; camera.updateMatrixWorld();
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
  bench(): void { Bench.ask(this, false); }
  /* 지금 살아 있는 것: 시험과 표시가 함께 읽는다 */
  stats(): object { const k = this.host.kit, p = this.host.player, s = this.last; return { live: this.host.live, state: p ? p.state : 'none', t: p ? p.t : 0, waiting: p ? p.waiting : 0, held: !!p?.held, ...(k ? k.live() : { calls: 0, items: 0 }), spears: k ? k.spears.n : 0, links: k ? k.links.n : 0, panes: k ? k.panes.n + k.roof.n : 0, shards: k ? k.shards.n : 0, motes: k ? k.motes.n : 0, flares: k ? k.flares.n : 0, most: this.host.show?.most ?? 0, grade: this.grade, gap: this.gap, R: s ? s.R : 0, k: s ? s.k : 0, dist: s ? s.dist : 0, memory: { ...renderer.info.memory }, undo: this.host.undo.length }; }
  leave(): void { removeEventListener('keydown', this.key); this.host.detach(); this.aim.wipe(); this.panel.remove(); }
}
function fxLow(): boolean { return gfx.particles < 0.5; }
function hero(): object { return { x: player.pos.x, y: player.pos.y - 1.7, z: player.pos.z, vx: 0, vz: 0, vy: 0, ground: true, high: 0, charging: false, charge: 0 }; }
const IcePrisonLab = { PLACES, EYES, open: (): Lab => new Lab() };
export type LabDesk = Lab;
export default IcePrisonLab;
