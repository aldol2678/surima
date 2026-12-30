/* 빙결 시험장 셋이 함께 쓰는 조준판. 게임의 전투가 넘겨줄 조준(src/arc-aim.ts)을 여기서 흉내 낸다.
   시연 구도: 화면에 잘 담기는 자리를 시험장이 정한다. 십자선: 겨눈 땅을 그대로 쓴다 (빙결 코드에는 구도가 없다).
   반경과 지속시간의 값은 보기 좋은 견본일 뿐, 게임의 수치를 정한 것이 아니다.
   주소: ?aim=cross  ?r=8 (판정 반경 m)  ?hold=3 (판정이 사는 시간 초)  ?ring=1 (판정 테두리 보기)  ?foes=1 (적과 예고를 그대로 둔다) */
import ArcAim from '../../src/arc-aim.ts';
import type { Aim, Ground, V3 } from '../../src/arc-aim.ts';

export interface Pick { row: string; at: () => string; set: (id: string) => void; of: [string, string][] }
/* radius·hold: 고를 수 있는 견본 [작게, 기본, 크게]. frame: 시연 구도의 겨눈 자리와 방향 */
export interface Sample { radius: readonly [number, number, number]; hold: readonly [number, number, number]; frame(from: V3, yaw: number): { x: number; z: number; yaw: number } }
type Spot = readonly [number, number];
const NAMES = ['작게', '기본', '크게'] as const, SPANS = ['짧게', '기본', '길게'] as const, round = (v: number): string => String(+v.toFixed(2));

class Desk {
  mode: 'frame' | 'cross' = 'frame'; radius: number; hold: number; ring = false; foes = false; private line: any = null; private readonly o: Sample; private readonly ground: Ground;
  constructor(o: Sample, ground: Ground) {
    this.o = o; this.ground = ground; const q = new URLSearchParams(location.search), num = (k: string, d: number): number => { const v = parseFloat(q.get(k) ?? ''); return Number.isFinite(v) && v > 0 ? v : d; };
    this.radius = num('r', o.radius[1]); this.hold = num('hold', o.hold[1]); if (q.get('aim') === 'cross') this.mode = 'cross'; this.ring = q.get('ring') === '1'; this.foes = q.get('foes') === '1';
  }
  /* 지금의 조준. 십자선이 땅에 닿지 않으면 null */
  read(): Aim | null {
    const P = player.pos, from: V3 = { x: P.x, y: this.ground(P.x, P.z), z: P.z }, k = { from, radius: this.radius, hold: this.hold };
    if (this.mode === 'frame') { const f = this.o.frame(from, player.yaw); return { ...k, at: { x: f.x, y: this.ground(f.x, f.z), z: f.z }, yaw: f.yaw }; }
    const a = FieldView.aimAt(); if (!a.hit) return null; const at = { x: a.x, y: this.ground(a.x, a.z), z: a.z }; return { ...k, at, yaw: Math.hypot(at.x - from.x, at.z - from.z) > 0.5 ? ArcAim.toward(from, at) : player.yaw };
  }
  picks(): Pick[] {
    const many = (row: string, unit: string, of: readonly number[], names: readonly string[], get: () => number, set: (v: number) => void): Pick => ({ row, at: () => round(get()), set: id => set(+id), of: of.map((v, i) => [round(v), `${names[i]} ${round(v)}${unit}`]) });
    return [{ row: '조준', at: () => this.mode, set: id => { this.mode = id as any; }, of: [['frame', '시연 구도'], ['cross', '십자선']] }, many('판정 반경 (견본)', 'm', this.o.radius, NAMES, () => this.radius, v => { this.radius = v; }), many('판정 시간 (견본)', '초', this.o.hold, SPANS, () => this.hold, v => { this.hold = v; })];
  }
  /* 판정 테두리를 땅 위에 그린다. 마법이 아니라 시험장의 것이다 */
  trace(spots: readonly Spot[]): void {
    this.wipe(); const p = new Float32Array(spots.length * 3); spots.forEach(([x, z], i) => { p[i * 3] = x; p[i * 3 + 1] = this.ground(x, z) + 0.12; p[i * 3 + 2] = z; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.line = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0xff4fa0, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })); this.line.name = 'lab-ring'; this.line.frustumCulled = false; this.line.renderOrder = 40; this.line.visible = this.ring; scene.add(this.line);
  }
  step(): void { if (this.line) this.line.visible = this.ring; }
  wipe(): void { if (!this.line) return; this.line.removeFromParent(); this.line.geometry.dispose(); this.line.material.dispose(); this.line = null; }
}
const circle = (at: { x: number; z: number }, r: number, n = 96): Spot[] => Array.from({ length: n }, (_, i): Spot => { const a = i / n * Math.PI * 2; return [at.x + Math.cos(a) * r, at.z + Math.sin(a) * r]; });

const AimDesk = { make: (o: Sample, ground: Ground): Desk => new Desk(o, ground), circle };
export type AimDeskSeat = Desk;
export default AimDesk;
