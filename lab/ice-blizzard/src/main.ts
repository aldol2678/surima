/* 빙결 3 · 블리자드 소용돌이 시험장. 필드에 들어간 뒤에만 불려 온다. 마법사 앞으로 회오리를 내지르고, 멈추고, 옆에서 본다. */
import ArcBlizzard from '../../../src/arc-blizzard.ts';
import ArcBlizzardRules from '../../../src/arc-blizzard-rules.ts';
import ArcAim from '../../../src/arc-aim.ts';
import ArcFrost from '../../../src/arc-frost.ts';
import ArcHost from '../../../src/arc-host.ts';
import ArcKit from '../../../src/arc-kit.ts';
import type { Grade, Stage, V3 } from '../../../src/arc-blizzard-rules.ts';
import type { Show } from '../../../src/arc-host.ts';
import AimDesk from '../../ice-shared/aim-desk.ts';
import type { AimDeskSeat } from '../../ice-shared/aim-desk.ts';
import Bench from '../../ice-shared/bench.ts';
import Panel from './panel.ts';

declare const FieldLand: any;
const SEED = 1230;
/* 시연 구도: 길이 화면을 가로질러 보이게 오른쪽으로 22도 튼다. 십자선으로 쏘면 겨눈 쪽으로 곧게 간다 */
const SAMPLE = { radius: [2, 3.35, 5], hold: [0.8, 2.25, 5], frame: (from: { x: number; z: number }, yaw: number) => { const to = yaw - 22 * Math.PI / 180, a = ArcAim.ahead(to); return { x: from.x + a.x * 15, z: from.z + a.z * 15, yaw: to }; } } as const;
/* 길의 테두리: 나팔꼴 */
const outline = (s: Stage): [number, number][] => { const at = (u: number, k: number): [number, number] => { const d = u * s.L.road, w = k * ArcBlizzardRules.halfWidth(s, u); return [s.from.x + s.ahead.x * d + s.right.x * w, s.from.z + s.ahead.z * d + s.right.z * w]; }, us = Array.from({ length: 33 }, (_, i) => i / 32); return [...us.map(u => at(u, 1)), ...us.reverse().map(u => at(u, -1))]; };
/* 시험 자리: 서는 곳, 보는 쪽 */
const PLACES: Record<string, { name: string; x: number; z: number; yaw: number; pitch: number }> = {
  plain: { name: '들판', x: 7, z: 159, yaw: 0.79, pitch: -0.09 }, tower: { name: '탑 앞', x: -1, z: 287, yaw: 0, pitch: -0.09 },
  ruin: { name: '기둥 터', x: -5, z: 160, yaw: Math.PI, pitch: -0.05 }, wood: { name: '숲 어귀', x: -9, z: 151, yaw: 3.93, pitch: -0.09 },
};
type Eye = 'self' | 'side' | 'front' | 'high';
const EYES: Record<Eye, string> = { self: '내 시점', side: '측면', front: '정면', high: '위에서' };

class Lab {
  host: any; panel: any; grade: Grade = 'high'; pick: Grade | 'auto' = 'auto'; seed = SEED; vary = false; night = 0; nightTo = 0; eye: Eye = 'self'; place = 'plain'; clean = true; readonly aim: AimDeskSeat; last: Stage | null = null; shown = 0; note = ''; ready = false; wait: Promise<void> | null = null; slow: number[] = []; loop = false; rate = 1; private gap = 0;
  private tipV: V3 = { x: 0, y: 0, z: 0 }; private tv = new THREE.Vector3();
  constructor() {
    this.aim = AimDesk.make(SAMPLE, this.ground); this.clean = !this.aim.foes;
    this.host = ArcHost.attach({ digs: false, frost: true, calm: () => !!Settings.get('eyes.flash'), night: () => this.night, shake: () => !!Settings.get('eyes.shake'), eye: (dt: number) => this.look(dt), over: (how: 'done' | 'cut') => this.over(how) }, ArcBlizzard.HUE); this.panel = Panel.make(this);
    addEventListener('keydown', this.key);
  }
  auto(): Grade { if (fxLow()) return 'low'; const full: Grade = IS_TOUCH ? 'mid' : gfx.particles >= 0.99 ? 'high' : 'mid', down = this.slow.length; return down >= 2 || (down === 1 && full === 'mid') ? 'low' : down === 1 ? 'mid' : full; }
  want(): Grade { return this.pick === 'auto' ? this.auto() : this.pick; }
  /* 도구 상자를 만들고 셰이더를 엮는다. 받을 그림은 없다 */
  async load(grade = this.want()): Promise<void> {
    if (this.wait) await this.wait.catch(() => {}); if (this.ready && this.grade === grade && this.host.kit) return;
    this.wait = (async () => { this.ready = false; this.say('마법을 준비하는 중'); this.host.equip(ArcKit.make({ detail: ArcBlizzard.detail(grade) })); this.grade = grade; await this.host.warm(); this.ready = true; this.say(this.host.trouble); })();
    try { await this.wait; } catch (e) { this.ready = false; console.warn(e); this.say('마법을 준비하지 못했습니다. 필드는 그대로 움직일 수 있습니다', true); throw e; } finally { this.wait = null; this.panel.sync(); }
  }
  say(text: string, retry = false): void { this.note = text; this.panel.say(text, retry); }
  ground = (x: number, z: number): number => FieldView.low(x, z);
  /* 그 자리에 선 풀의 높이(m) */
  grass = (x: number, z: number): number => { if (FieldRules.grassIn(x, z) > 0) return 1.1; const m = FieldLand.U.uMap.value.image, B = FieldRules.BOUNDS, i = Math.floor(x - B.x0), j = Math.floor(z - B.z0); return i < 0 || j < 0 || i >= m.width || j >= m.height ? 0 : 0.62 * m.data[(j * m.width + i) * 4 + 3] / 255; };
  async cast(): Promise<boolean> {
    if (!FieldView.on) return false; const g = this.want(); if (!this.ready || this.grade !== g) { try { await this.load(g); } catch { return false; } if (!FieldView.on) return false; }
    const aim = this.aim.read(); if (!aim) { this.say('땅을 겨눈 다음 시전하세요'); this.shown = 1.8; return false; }
    if (this.vary) this.seed = (this.seed * 48271 + 11) % 2147483647; FieldView.tip(this.tv); const tip: V3 = { x: this.tv.x, y: this.tv.y, z: this.tv.z }, s = this.last = ArcBlizzardRules.stage({ seed: this.seed, grade: g, aim, tip }); this.host.cut(); this.aim.trace(outline(s));
    const show: Show & { most: number } = (() => { const b = ArcBlizzard.make(this.host.kit, s, { tip: () => { FieldView.tip(this.tv); this.tipV.x = this.tv.x; this.tipV.y = this.tv.y; this.tipV.z = this.tv.z; return this.tipV; }, ground: this.ground, grass: this.grass, sun: { x: FieldLand.SUN[0], y: FieldLand.SUN[1], z: FieldLand.SUN[2] } }); return { score: s.score, most: b.most, draw: (t, time, o) => b.draw(t, time, o) }; })();
    this.host.begin(show); this.host.player.rate = this.rate; this.say(this.host.trouble); this.panel.sync(); return true;
  }
  cut(): void { this.host.cut(); this.panel.sync(); }
  private over(how: 'done' | 'cut'): void { this.panel?.sync(); if (how === 'done' && this.loop) this.again = 0.7; }
  private again = 0; private wasAt = 0;
  /* 시점과 뒷정리. 필드가 한 프레임을 끝낸 뒤, 그리기 전에 불린다 */
  private look(dt: number): void {
    const now = performance.now(); this.gap = now - this.wasAt; this.wasAt = now;
    this.night += (this.nightTo - this.night) * Math.min(1, dt * 3); if (Math.abs(this.nightTo - this.night) < 0.004) this.night = this.nightTo;
    if (this.clean && run && run.foes.length) { for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; } if (this.again > 0 && (this.again -= dt) <= 0 && this.loop && playing) void this.cast();
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.say(''); this.aim.step(); this.panel.tick();
    const s = this.last; if (this.eye === 'self' || !s) return; const mid = { x: s.from.x + s.ahead.x * 8, z: s.from.z + s.ahead.z * 8 };
    if (this.eye === 'side') { camera.position.set(mid.x + s.right.x * 20, s.from.y + 5.2, mid.z + s.right.z * 20); camera.lookAt(mid.x + s.ahead.x * 2, s.from.y + 3.2, mid.z + s.ahead.z * 2); }
    else if (this.eye === 'front') { camera.position.set(s.from.x + s.ahead.x * 26 + s.right.x * 4, s.from.y + 2.8, s.from.z + s.ahead.z * 26 + s.right.z * 4); camera.lookAt(s.from.x + s.ahead.x * 8, s.from.y + 2.6, s.from.z + s.ahead.z * 8); }
    else { camera.position.set(s.from.x - s.ahead.x * 14, s.from.y + 24, s.from.z - s.ahead.z * 14); camera.lookAt(s.from.x + s.ahead.x * 8, s.from.y + 1.5, s.from.z + s.ahead.z * 8); }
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
  bench(): void { Bench.ask(this, true); }
  /* 지금 살아 있는 것: 시험과 표시가 함께 읽는다 */
  stats(): object { const k = this.host.kit, p = this.host.player, s = this.last; return { live: this.host.live, state: p ? p.state : 'none', t: p ? p.t : 0, waiting: p ? p.waiting : 0, held: !!p?.held, ...(k ? k.live() : { calls: 0, items: 0 }), ice: k ? k.ice.n : 0, frost: ArcFrost.get().state(), trouble: this.host.trouble, motes: k ? k.motes.n : 0, most: this.host.show?.most ?? 0, swirl: !!k?.swirl.visible, road: !!k?.road.visible, grade: this.grade, gap: this.gap, memory: { ...renderer.info.memory }, undo: this.host.undo.length }; }
  leave(): void { removeEventListener('keydown', this.key); this.host.detach(); this.aim.wipe(); this.panel.remove(); }
}
function fxLow(): boolean { return gfx.particles < 0.5; }
const BlizzardLab = { PLACES, EYES, open: (): Lab => new Lab() };
export type LabDesk = Lab;
export default BlizzardLab;
