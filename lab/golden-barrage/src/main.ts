/* 황금 마법진 집중 포격 시험장. 필드에 들어간 뒤에만 불려 온다. 겨누고, 시전하고, 멈추고, 옆에서 본다. */
import ArcBarrage from '../../../src/arc-barrage.ts';
import ArcBarrageRules from '../../../src/arc-barrage-rules.ts';
import ArcGround from '../../../src/arc-ground.ts';
import ArcHost from '../../../src/arc-host.ts';
import ArcKit from '../../../src/arc-kit.ts';
import type { Grade, Stage, V3 } from '../../../src/arc-barrage-rules.ts';
import type { Show } from '../../../src/arc-host.ts';
import Bench from './bench.ts';
import Panel from './panel.ts';

declare const FieldLand: any;
const NEAR = 9, REACH = 42, SEED = 1230;
/* 시험 자리: 서는 곳, 보는 쪽 */
const PLACES: Record<string, { name: string; x: number; z: number; yaw: number; pitch: number }> = {
  plain: { name: '들판', x: 7, z: 159, yaw: 0.79, pitch: -0.09 }, tower: { name: '탑 앞', x: -1, z: 287, yaw: 0, pitch: -0.09 },
  ruin: { name: '기둥 터', x: -5, z: 160, yaw: Math.PI, pitch: -0.05 }, wood: { name: '숲 어귀', x: -9, z: 151, yaw: 3.93, pitch: -0.09 },
};
type Eye = 'self' | 'side' | 'front' | 'high';
const EYES: Record<Eye, string> = { self: '내 시점', side: '측면', front: '정면', high: '위에서' };

class Lab {
  /* took: 마지막으로 무늬를 굽고 셰이더를 엮는 데 걸린 시간(ms) */
  host: any; panel: any; grade: Grade = 'high'; pick: Grade | 'auto' = 'auto'; seed = SEED; vary = false; night = 0; nightTo = 0; eye: Eye = 'self'; place = 'plain'; clean = new URLSearchParams(location.search).get('foes') !== '1'; last: Stage | null = null; shown = 0; note = ''; took = 0; ready = false; wait: Promise<void> | null = null; slow: number[] = []; loop = false; rate = 1; private eyeK = 0; private orbit = 0; private gap = 0; private cost = { base: 0, cast: [] as number[] };
  constructor() {
    this.host = ArcHost.attach({ calm: () => !!Settings.get('eyes.flash'), night: () => this.night, shake: () => !!Settings.get('eyes.shake'), eye: dt => this.look(dt), over: how => this.over(how) }, ArcBarrage.HUE); this.panel = Panel.make(this);
    addEventListener('keydown', this.key);
  }
  auto(): Grade { if (fxLow()) return 'low'; const full: Grade = IS_TOUCH ? 'mid' : gfx.particles >= 0.99 ? 'high' : 'mid', down = this.slow.length; return down >= 2 || (down === 1 && full === 'mid') ? 'low' : down === 1 ? 'mid' : full; }
  want(): Grade { return this.pick === 'auto' ? this.auto() : this.pick; }
  /* 도구 상자를 만들고 셰이더를 엮는다. 받을 그림은 없다: 무늬까지 그 자리에서 굽는다. 실패해도 필드는 그대로 놀 수 있고, 다시 할 수 있다 */
  async load(grade = this.want()): Promise<void> {
    if (this.wait) await this.wait.catch(() => {}); if (this.ready && this.grade === grade && this.host.kit) return;
    this.wait = (async () => { this.ready = false; const t0 = performance.now(); this.say('마법을 준비하는 중'); this.host.equip(ArcKit.make({ detail: ArcBarrage.detail(grade) })); this.grade = grade; await this.host.warm(); this.took = performance.now() - t0; this.ready = true; this.say(''); })();
    try { await this.wait; } catch (e) { this.ready = false; console.warn(e); this.say('마법을 준비하지 못했습니다. 필드는 그대로 움직일 수 있습니다', true); throw e; } finally { this.wait = null; this.panel.sync(); }
  }
  say(text: string, retry = false): void { this.note = text; this.panel.say(text, retry); }
  /* 겨눈 땅. 하늘이나 너무 먼 곳이면 없다 */
  spot(): V3 | null {
    const a = FieldView.aimAt(); if (!a.hit) return null; const P = player.pos, dx = a.x - P.x, dz = a.z - P.z, l = Math.hypot(dx, dz) || 1, d = Math.min(REACH, Math.max(NEAR, l)), x = P.x + dx / l * d, z = P.z + dz / l * d; return { x, y: this.ground(x, z), z };
  }
  ground = (x: number, z: number): number => FieldView.low(x, z);
  /* 그 자리에 선 풀의 높이(m). 숨는 풀숲은 허리까지, 풀밭은 땅 지도(field-land.ts)의 짙기만큼이다 */
  grass = (x: number, z: number): number => { if (FieldRules.grassIn(x, z) > 0) return 1.1; const m = FieldLand.U.uMap.value.image, B = FieldRules.BOUNDS, i = Math.floor(x - B.x0), j = Math.floor(z - B.z0); return i < 0 || j < 0 || i >= m.width || j >= m.height ? 0 : 0.62 * m.data[(j * m.width + i) * 4 + 3] / 255; };
  async cast(at?: V3): Promise<boolean> {
    if (!FieldView.on) return false; const g = this.want(); if (!this.ready || this.grade !== g) { try { await this.load(g); } catch { return false; } if (!FieldView.on) return false; }
    const target = at ?? this.spot(); if (!target) { this.say('땅을 겨눈 다음 시전하세요'); this.shown = 1.8; return false; }
    if (this.vary) this.seed = (this.seed * 48271 + 11) % 2147483647; const P = player.pos, from = { x: P.x, y: this.ground(P.x, P.z) + 1.35, z: P.z }, v = this.eyeOf(), wall = (a: V3, b: V3): number => { const t = pieces.length ? physEngine.ray(a.x, a.y, a.z, b.x, b.y, b.z, 0.08)[0] : -1, q = FieldRules.trace(a.x, a.y, a.z, b.x, b.y, b.z, 0.08); return q >= 0 && (t < 0 || q < t) ? q : t; };
    const s = this.last = ArcBarrageRules.stage({ seed: this.seed, grade: g, from, target, view: v, ground: this.ground, wall }), tip = new THREE.Vector3(); this.say(''); this.host.cut();
    const show: Show & { most: number } = (() => { const b = ArcBarrage.make(this.host.kit, s, { tip: () => { FieldView.tip(tip); return tip; }, ground: this.ground, grass: this.grass, sun: { x: FieldLand.SUN[0], y: FieldLand.SUN[1], z: FieldLand.SUN[2] } }); return { score: s.score, scars: s.scars, settle: () => b.settle(), most: b.most, draw: (t, time, o) => b.draw(t, time, o) }; })();
    this.host.begin(show); this.host.player.rate = this.rate; this.cost.cast.length = 0; HeroView.fire({ ...hero(), yaw: Math.atan2(target.x - P.x, target.z - P.z), pitch: 0.42 }); this.panel.sync(); return true;
  }
  /* 시전하는 순간의 시야: 측면에서 보고 있어도 자리는 주인공의 눈에 맞춘다 */
  private self = { x: 0, y: 0, z: 0, pitch: 0 };
  eyeOf(): { fov: number; aspect: number; pitch: number; eye: V3 } { const c = this.self; return { fov: camera.fov, aspect: camera.aspect, pitch: c.pitch, eye: { x: c.x, y: c.y, z: c.z } }; }
  cut(): void { this.host.cut(); this.panel.sync(); }
  private over(how: 'done' | 'cut'): void {
    if (how === 'done' && this.pick === 'auto' && this.cost.cast.length > 60) { const q = this.cost.cast.slice().sort((a, b) => a - b), mid = q[q.length >> 1]!, tail = q[Math.floor(q.length * 0.95)]!; if (this.cost.base > 0 && mid > 24 && tail > this.cost.base * 1.6 && this.slow.length < 2) this.slow.push(mid); } // 느리면 다음 시전부터 한 단계 내린다
    this.panel?.sync(); if (how === 'done' && this.loop) this.again = 0.7;
  }
  private again = 0; private wasAt = 0;
  /* 시점과 뒷정리. 필드가 한 프레임을 끝낸 뒤, 그리기 전에 불린다 */
  private look(dt: number): void {
    const now = performance.now(), gap = now - this.wasAt; this.wasAt = now; if (gap > 0 && gap < 400) { if (this.host.live && !this.host.player?.held) this.cost.cast.push(gap); else this.cost.base = this.cost.base ? this.cost.base * 0.96 + gap * 0.04 : gap; } this.gap = gap;
    this.self = { x: camera.position.x, y: camera.position.y, z: camera.position.z, pitch: camera.rotation.x }; this.night += (this.nightTo - this.night) * Math.min(1, dt * 3); if (Math.abs(this.nightTo - this.night) < 0.004) this.night = this.nightTo;
    if (this.clean && run && run.foes.length) { for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; } if (this.again > 0 && (this.again -= dt) <= 0 && this.loop && playing) void this.cast(this.last?.target);
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.say(''); this.panel.tick();
    this.eyeK += ((this.eye === 'self' ? 0 : 1) - this.eyeK) * Math.min(1, dt * 7); const s = this.last; if (this.eye === 'self' || !s) return; const mid = { x: (s.from.x + s.target.x) / 2, z: (s.from.z + s.target.z) / 2 }, k = s.k, tall = camera.aspect < 1, wide = tall ? 1.75 : 1, sink = tall && this.panel.wide ? 11 * k : 0; // 세로 화면에서 조절판이 아래를 덮으면 그만큼 위로 올려 보여 준다
    if (this.eye === 'side') { const d = (24 * k + s.dist * 0.35) * wide; camera.position.set(mid.x + s.right.x * d, s.target.y + 6.2 * k, mid.z + s.right.z * d); const m = tall ? 4 : 2.5; camera.lookAt(mid.x + s.ahead.x * m, s.target.y + 6.4 * k - sink, mid.z + s.ahead.z * m); }
    else if (this.eye === 'front') { const d = 21 * k * wide; camera.position.set(s.target.x + s.ahead.x * d + s.right.x * 5, s.target.y + 2.6, s.target.z + s.ahead.z * d + s.right.z * 5); camera.lookAt(s.target.x, s.target.y + 6.2 * k - sink * 0.8, s.target.z); }
    else { camera.position.set(s.target.x - s.ahead.x * 17 * k, s.target.y + 25 * k, s.target.z - s.ahead.z * 17 * k); camera.lookAt(s.target.x, s.target.y + 2, s.target.z); }
    const g = this.ground(camera.position.x, camera.position.z) + 0.8; if (camera.position.y < g) camera.position.y = g; camera.updateMatrixWorld();
  }
  go(id: string): void { const p = PLACES[id]; if (!p || !FieldView.on) return; this.cut(); this.place = id; player.pos.set(p.x, this.ground(p.x, p.z) + 1.7, p.z); player.vel.set(0, 0, 0); player.yaw = p.yaw; player.pitch = p.pitch; this.eye = 'self'; this.panel.sync(); }
  /* 구덩이는 게임의 규칙대로 마을에 돌아갈 때까지 남는다. 시험장에서는 그 자리에서 메울 수 있다 */
  fill(): void { this.say(ArcGround.fill() ? '땅을 메웠습니다' : '메울 구덩이가 없습니다'); this.shown = 1.6; }
  hold(on = !this.host.player?.held): void { if (this.host.player) this.host.player.held = on; this.panel.sync(); }
  seek(t: number): void { const p = this.host.player; if (p) { this.host.seek(t); p.held = true; } this.panel.sync(); }
  pace(r: number): void { this.rate = r; if (this.host.player) this.host.player.rate = r; this.panel.sync(); }
  private key = (e: KeyboardEvent): void => {
    if (e.repeat || !FieldView.on || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.matches?.('input,select,textarea')) return;
    const act: Record<string, () => void> = { Digit7: () => void this.cast(), Digit8: () => this.cut(), Digit9: () => { const all = Object.keys(EYES) as Eye[]; this.eye = all[(all.indexOf(this.eye) + 1) % all.length]!; this.panel.sync(); }, Digit0: () => this.hold() }; const f = act[e.code]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
  };
  /* 기기에서 재는 성능 비교. 끝나면 표를 띄우고 기록을 돌려준다 */
  benching: Promise<any> | null = null;
  bench(grade: Grade = this.want(), pairs = 10, cap = 0): Promise<any> {
    return this.benching ??= (async () => { try { const r = await Bench.run(this, grade, pairs, t => this.panel.report(t, null), cap); this.panel.report(Bench.show(r), r); return r; } catch (e) { this.panel.report(`재지 못했습니다: ${(e as Error).message}`, {}); throw e; } finally { this.benching = null; } })();
  }
  /* 지금 살아 있는 것: 시험과 표시가 함께 읽는다 */
  stats(): object { const k = this.host.kit, p = this.host.player, s = this.last; return { live: this.host.live, state: p ? p.state : 'none', t: p ? p.t : 0, waiting: p ? p.waiting : 0, held: !!p?.held, ...(k ? k.live() : { calls: 0, items: 0 }), beams: p && s ? ArcBarrageRules.flying(s, p.t) : 0, motes: this.host.show?.most ?? 0, grade: this.grade, gap: this.gap, memory: { ...renderer.info.memory }, undo: this.host.undo.length }; }
  leave(): void { removeEventListener('keydown', this.key); this.host.detach(); this.panel.remove(); }
}
function fxLow(): boolean { return gfx.particles < 0.5; }
function hero(): object { return { x: player.pos.x, y: player.pos.y - 1.7, z: player.pos.z, vx: 0, vz: 0, vy: 0, ground: true, high: 0, charging: false, charge: 0 }; }
const GoldenLab = { PLACES, EYES, open: (): Lab => new Lab() };
export type LabDesk = Lab;
export default GoldenLab;
