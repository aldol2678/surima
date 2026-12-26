/* 쏘고 날아가고 맞는 것. 빠르기·중력·크기·시간은 index.html의 FORM과 같다. 피해는 없다.
 * 같은 탄 하나를 지금 게임의 그림(DungeonView)과 옛 그림(DungeonOld)이 함께 따라간다: 전후 비교가 같은 순간을 보인다. */
type V = { x: number; y: number; z: number };
export type Side = { view: any; list: any[] }; // 그리는 쪽: DungeonView의 두 판, 그 판의 마법 물체
export type Block = { x: number; z: number; hx: number; hz: number; y1: number };
type Shot = { prop: string; form: string; c: number; r: number; pos: any; vel: any; dir: any; size: number; t: number; left: number; turn: number; up: boolean; gone: boolean; units: [Side, any][]; cast: any };
export const planOf = (prop: string, form: string): any => WorkshopRules.compile(WorkshopRules.recipe(prop, form)), SPIN = 4.6;

export class Shots {
  list: Shot[] = []; yard: any = null; sides: Side[] = []; seed = 9021; blocks: Block[]; onHit: ((s: Shot, at: V) => void) | null = null;
  constructor(blocks: Block[]) { this.blocks = blocks; }
  random(): number { this.seed = this.seed * 48271 % 2147483647; return this.seed / 2147483647; }
  clear(): void { for (const s of this.list) this.end(s); this.list = []; for (const s of this.sides) s.list.length = 0; }
  /* 정한 곳(to)을 지나는 방향: 탄은 떨어지는 만큼 위로 겨눈다 (hero-rules.js의 loft) */
  aim(prop: string, form: string, from: any, to: any): any { const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z; if (form === 'bolt') { const H = HeroRules, d = H.loft(x, y, z, heavy(prop) ? H.FLY.heavy : H.FLY.light); return new THREE.Vector3(d.x, d.y, d.z); } return new THREE.Vector3(x, y, z).normalize(); }
  fire(prop: string, form: string, c: number, from: any, to: any): void {
    const plan = planOf(prop, form), dir = this.aim(prop, form, from, to), r = WorkshopRules.radiusAt(plan.radius, c), ground = form === 'whirl' || form === 'erupt' || form === 'wall', d = new THREE.Vector3(dir.x, 0, dir.z).normalize(), W = plan.wall;
    const s: Shot = { prop, form, c, r, pos: from.clone(), vel: dir.clone().multiplyScalar(form === 'bolt' && heavy(prop) ? 33 : 44), dir: ground ? d : dir, size: form === 'bolt' ? 0.17 + 0.17 * c : r, t: 0, left: form === 'whirl' ? SPIN : form === 'blade' ? 28 : form === 'wall' ? W.life : 4, turn: this.random() * 6, up: false, gone: false, units: [], cast: { plan, c, seen: new Map() } };
    if (form === 'bolt' && heavy(prop)) s.vel.y += 1.4; if (ground) { s.pos.set(to.x, form === 'erupt' ? 0.5 : 0, to.z); s.vel.set(0, 0, 0); if (form === 'wall') s.vel.copy(d); }
    const o: any = { pos: s.pos, vel: s.vel, size: s.size }; if (form === 'whirl') o.grow = () => Math.max(0, Math.min(1, s.t * 4, s.left * 3)); if (form === 'erupt') o.wait = () => (s.up ? 1 : Math.min(0.999, s.t / WorkshopRules.RISE)); if (form === 'wall') Object.assign(o, { side: new THREE.Vector3(-d.z, 0, d.x), half: r, high: W.height, thick: W.thick, grow: () => Math.max(0.01, Math.min(1, s.t / W.rise, s.left * 4)) });
    for (const q of this.sides) { const u: any = { mesh: null }; use(q); q.view.castFlash(c); if (form === 'wall' && q.view === DungeonOld) { u.mesh = oldWall(plan, r, d); this.yard.add(u.mesh); } else q.view.dress(u, form, s.cast, o); q.list.push(u); s.units.push([q, u]); } this.list.push(s);
  }
  private solid(s: Shot, dt: number, fat: number): any { // 지나온 길이 표적이나 땅에 닿은 자리
    const p = s.pos, n = Math.max(1, Math.ceil(s.vel.length() * dt / 0.18)), q = new THREE.Vector3(); for (let i = n - 1; i >= 0; i--) { q.copy(p).addScaledVector(s.vel, -dt * i / n); if (s.form === 'bolt' && q.y < Math.min(0.35, fat)) { q.y = 0.1; return q; } for (const b of this.blocks) if (Math.abs(q.x - b.x) < b.hx + fat && Math.abs(q.z - b.z) < b.hz + fat && q.y < b.y1 + fat) return q; } return null;
  }
  private hit(s: Shot, at: V, r: number, size: number, dir?: any): void { for (const [q] of s.units) { use(q); q.view.splash(s.cast, new THREE.Vector3(at.x, at.y, at.z), r, size, dir && dir.clone()); } if (size >= 1 && this.onHit) this.onHit(s, at); }
  private end(s: Shot): void { s.gone = true; for (const [q, u] of s.units) { if (u.fx) u.fx.stop(); if (u.mesh) u.mesh.removeFromParent(); const i = q.list.indexOf(u); if (i >= 0) q.list.splice(i, 1); } }
  step(dt: number): void {
    if (dt <= 0) return;
    for (const s of this.list) {
      s.t += dt; const W = s.cast.plan.wall;
      if (s.form === 'bolt') { s.vel.y -= (heavy(s.prop) ? 8 : 2.5) * dt; s.pos.addScaledVector(s.vel, dt); const at = this.solid(s, dt, Math.min(0.35, s.size)); if (at) { s.pos.copy(at); this.hit(s, at, s.r, 1, s.vel); this.end(s); } else if ((s.left -= dt) <= 0) this.end(s); }
      else if (s.form === 'blade') { s.pos.addScaledVector(s.vel, dt); s.left -= 44 * dt; if (s.pos.y < 0.6) { s.pos.y = 0.6; const v = s.vel.length(); s.vel.y = 0; s.vel.normalize().multiplyScalar(v); } const at = s.up ? null : this.solid(s, dt, 0.35); if (at) { s.up = true; this.hit(s, { x: at.x, y: Math.min(at.y, 1), z: at.z }, s.r, 1, s.vel); } if (s.left <= 0) this.end(s); }
      else if (s.form === 'whirl') { s.left -= dt; s.turn += dt * 1.8; s.vel.set(Math.cos(s.turn) * 2.6, 0, Math.sin(s.turn) * 2.6); s.pos.addScaledVector(s.vel, dt); if (s.left <= 0) { this.hit(s, { x: s.pos.x, y: 0.5, z: s.pos.z }, s.r, 1); this.end(s); } }
      else if (s.form === 'wall') { s.left -= dt; if (!s.up && s.t >= W.rise) { s.up = true; this.hit(s, { x: s.pos.x, y: 0.5, z: s.pos.z }, s.r, 0.5, s.dir); } if (s.up && W.move) s.pos.addScaledVector(s.dir, W.move * dt); for (const [, u] of s.units) if (u.mesh) { u.mesh.position.set(s.pos.x, FieldRules.groundY(s.pos.x, s.pos.z), s.pos.z); u.mesh.scale.y = Math.max(0.01, Math.min(1, s.t / W.rise, s.left * 4)); } if (s.left <= 0) this.end(s); }
      else if (s.t >= WorkshopRules.RISE) { s.up = true; this.hit(s, { x: s.pos.x, y: 0.5, z: s.pos.z }, s.r, 1); this.end(s); }
    }
    this.list = this.list.filter(s => !s.gone);
  }
}
/* 옛 벽: 던전 그림이 아니라 본편(ce4d4ea의 index.html, FORM.wall)이 단색 상자 여섯으로 세우던 것 */
const cube = new THREE.BoxGeometry(1, 1, 1), paints: Record<string, any> = {};
function oldWall(plan: any, half: number, d: any): any {
  const W = plan.wall, L = plan.look, col = WorkshopRules.PROPS[plan.prop].color, g = new THREE.Group(), w = half / 3, m = paints[plan.prop] ||= L === 'earth' ? new THREE.MeshStandardMaterial({ color: L === plan.prop ? 0x9aa1a6 : col, roughness: 1, flatShading: true }) : new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: L === 'lava' ? 0.95 : L === 'water' ? 0.72 : L === 'steam' ? 0.38 : 0.55, depthWrite: L === 'lava' });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(cube, m), h = W.height * (0.84 + 0.16 * (i * 7 % 3) / 2); b.scale.set(w * 0.97, h, W.thick * 2); b.position.set((i + 0.5) * w - half, h / 2, 0); g.add(b); } g.rotation.y = Math.atan2(-d.x, -d.z); g.scale.y = 0.01; return g;
}
const heavy = (prop: string): boolean => WorkshopRules.PROPS[prop].look === 'earth'; // 돌처럼 무거운 탄
/* 두 판의 DungeonView는 같은 전역(crafts, charging)을 읽는다: 부르기 전에 그 판의 것으로 갈아 끼운다 */
export function use(q: Side, charging = false): void { const G = globalThis as any; G.crafts = q.list; G.charging = charging; }
