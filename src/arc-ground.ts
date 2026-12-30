/* 큰 마법이 땅을 파는 길. 높이를 셈하고(물리 코어) 그리고(dig-view.ts) 메우는(마을에 돌아가면) 일은 모두 게임의 것이고, 파이지 않는 곳(마을, 물가, 숨는 풀숲, 서 있는 물건의 밑)도 게임이 정한다.
   여기서는 악보의 때가 된 자국을 넘기고, 큰 구덩이의 그림이 늦지 않게 조금 서두를 뿐이다. 원소를 모른다: 자국은 마법의 규칙이 정한다. */
import type { Dig, Keep } from './dig-rules.ts';

/* t: 파이는 때(초) */
export interface Scar { readonly t: number; readonly digs: readonly Dig[] }
const ARCH = 0.4, EXTRA = 2; // 이보다 낮게 놓인 것은 서 있는 것이다 / 게임이 한 프레임에 그리는 묶음에 더해, 이만큼 더 부른다

/* 서 있는 물건의 밑: field-view.ts의 standingOn과 같은 물음 */
function standing(): Keep[] {
  const V = FieldView, out: Keep[] = [], lists: any[][] = [...Object.keys(V.cells).filter(id => id !== 'village' && id !== V.awake).map(id => V.cells[id].list), pieces];
  for (const l of lists) for (const p of l) if (!p.disturbed && !p.chunk && p.pos.y > -10 && p.pos.y - p.half.y < ARCH) out.push([p.pos.x, p.pos.z, Math.hypot(p.half.x, p.half.z) + 0.1]); return out;
}

/* 게임의 땅은 깊이 1.25 m까지를 내다보고 짜여 있다. 그보다 깊고 넓은 구덩이가 있는 동안만 두 가지를 거든다. 메워지면 저절로, 시험장을 떼면 off()로 모두 돌아온다
   물: 들판의 물은 온 땅 밑에 깔린 한 장이다(field-land.ts의 makeWater). 냇가가 아니면 보이지 않지만 깊이는 적으므로, 수면보다 깊은 곳의 빛과 조각이 모두 가려진다. 깊이를 적지 않게 한다
   풀: 풀이 읽는 파임의 지도는 주인공을 가운데 둔 72 m라(dig-view.ts의 nearMap), 먼 구덩이의 저편에는 풀이 떠 있다. 지도의 가운데를 구덩이 쪽으로 조금 옮긴다 */
declare const FieldLand: any;
const HALF = 34, LEAN = 16;
class Bed {
  /* 파인 땅의 셰이더는 게임이 처음 땅을 팔 때 엮는다. 첫 포격이 닿는 순간에 멈칫하지 않게, 같은 재료를 두른 빈 조각을 미리 그려 둔다 */
  private seed: any = null;
  primer(): any {
    if (this.seed) return this.seed; const g = new THREE.BufferGeometry(), at = (n: string, a: any, k: number, unit = false): void => { g.setAttribute(n, new THREE.BufferAttribute(a, k, unit)); };
    at('position', new Float32Array(9), 3); at('normal', new Float32Array(9), 3); at('aSoil', new Uint8Array(12), 4, true); at('aMark', new Uint8Array(6), 2, true); at('aLow', new Float32Array(3), 1); const m = this.seed = new THREE.Mesh(g, FieldLand.dugMaterial()); m.name = 'arc-earth'; m.frustumCulled = false; m.position.y = -60; return m;
  }
  private earth: any = null; private frame0: any = null; private water: any = null; private pits: { x: number; z: number; r: number }[] = [];
  note(hole: { x: number; z: number; r: number }): void { this.pits = this.pits.filter(p => Math.hypot(p.x - hole.x, p.z - hole.z) > 1); this.pits.push(hole); }
  step(): void {
    const E = FieldView.earth; if (!E) return; if (this.earth !== E) { this.loose(); this.earth = E; this.frame0 = E.frame; const f = E.frame; E.frame = (dt: number, me: { x: number; z: number }) => f(dt, this.lean(me)); this.water = null; FieldView.set.group.traverse((o: any) => { const p = o.isMesh && o.renderOrder === 1.8 ? o.geometry.attributes.position : null; if (p && p.count === 4 && p.getY(0) === Math.fround(FieldRules.WATER)) this.water = o.material; }); }
    if (!E.any) this.pits.length = 0; if (this.water) this.water.depthWrite = !this.pits.length;
  }
  private lean(me: { x: number; z: number }): { x: number; z: number } {
    let best: { x: number; z: number; r: number } | null = null, near = HALF + LEAN + 4; for (const p of this.pits) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < near) { near = d; best = p; } } const by = best ? Math.min(LEAN, near + 1.2 * best.r - HALF) : 0; if (!best || by <= 0) return me;
    return { x: me.x + (best.x - me.x) / near * by, z: me.z + (best.z - me.z) / near * by };
  }
  off(): void { this.seed?.removeFromParent(); this.seed?.geometry.dispose(); this.seed?.material.dispose(); this.seed = null; this.loose(); }
  private loose(): void { if (this.water) this.water.depthWrite = true; if (this.earth) this.earth.frame = this.frame0; this.earth = this.water = null; }
}

/* 한 번의 시전이 남길 자국들. 때가 되면 판다 */
class Trench {
  private next = 0; private list: readonly Scar[]; private keep: Keep[] | null = null; private bed: Bed; private hole: { x: number; z: number; r: number } | null = null; // hole: 게임의 한도보다 깊은 자국들을 두르는 원
  constructor(list: readonly Scar[], bed: Bed) {
    this.list = [...list].sort((a, b) => a.t - b.t); this.bed = bed; const deep = list.flatMap(s => s.digs).filter(d => d.deep > 1.3); if (!deep.length) return;
    const x = deep.reduce((n, d) => n + d.ax, 0) / deep.length, z = deep.reduce((n, d) => n + d.az, 0) / deep.length; this.hole = { x, z, r: Math.max(...deep.map(d => Math.hypot(d.ax - x, d.az - z) + d.r)) };
  }
  /* t보다 뒤의 자국을 이미 팠는가: 되감으면 메우고 처음부터 다시 판다 */
  ahead(t: number): boolean { return this.next > 0 && this.list[this.next - 1]!.t > t; }
  again(): void { this.next = 0; }
  /* t까지의 자국을 판다. 땅이 바뀌었으면 true */
  step(t: number): boolean {
    const E = FieldView.earth, from = this.next; while (this.next < this.list.length && this.list[this.next]!.t <= t + 1e-9) this.next++;
    if (this.next > from) { const digs = this.list.slice(from, this.next).flatMap(s => s.digs); if (this.hole && digs.some(d => d.deep > 1.3)) this.bed.note(this.hole); E.dig(digs, this.keep ??= standing()); land(); }
    for (let i = 0; i < EXTRA && this.next && E.seen.waiting; i++) E.frame(0, player.pos); return this.next > from;
  }
}
/* 모두 메운다. 마을에 돌아갔을 때와 같이, 구덩이에 굴러든 조각은 평평해진 땅 위로 올리고 적은 새 높이를 딛는다 (field-view.ts의 refill과 같은 일) */
function fill(): boolean {
  if (!FieldView.earth?.fill()) return false; const m = new THREE.Matrix4();
  for (const p of pieces) { const e = m.makeRotationFromQuaternion(p.mesh.quaternion).elements, y = FieldView.low(p.pos.x, p.pos.z) + Math.abs(e[1]) * p.half.x + Math.abs(e[5]) * p.half.y + Math.abs(e[9]) * p.half.z; if (p.pos.y > -10 && p.pos.y < y - 0.01) { p.pos.y = y; sendPiece(p); } }
  if (FieldView.cells[FieldView.awake]) FieldView.cells[FieldView.awake].stamp++; land(); return true;
}
const land = (): void => { for (const f of run?.foes ?? []) if (!f.dead) FieldView.field.move(f, 0, 0, 0); }; // 가만히 서 있던 적도 새 높이를 딛는다

const ArcGround = { bed: (): Bed => new Bed(), trench: (list: readonly Scar[], bed: Bed): Trench => new Trench(list, bed), fill };
export type ArcTrench = Trench;
export type ArcBed = Bed;
export default ArcGround;
