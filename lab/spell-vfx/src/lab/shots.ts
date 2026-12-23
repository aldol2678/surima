/* 쏘고 날아가고 맞는 것. 빠르기·중력·크기·시간은 index.html의 FORM과 같다. 피해는 없다.
 * 같은 탄 하나를 새 효과(SpellFx)와 지금 게임의 효과(DungeonView)가 함께 따라간다: 전후 비교가 같은 순간을 보인다. */
import { Rng } from '../engine/index.ts';
import type { Craft, Form, Prop, SpellFx, V3 } from '../engine/index.ts';
import { surfaceAt } from './stage.ts';
import type { Block } from './stage.ts';

interface Shot { prop: Prop; form: Form; c: number; r: number; pos: any; vel: any; dir: any; size: number; t: number; left: number; turn: number; up: boolean; gone: boolean; craft: Craft | null; old: any; cast: any }
export const radiusOf = (prop: Prop, form: Form, c: number): number => { const W = WorkshopRules; return W.radiusAt(W.FORMS[form].radius.map((x: number) => x * W.PROPS[prop].range), c); };
export const RISE = 0.6, SPIN = 4.6; // 솟기까지, 회오리가 도는 시간 (초)

export class Shots {
  list: Shot[] = []; rng = new Rng(9021); fx: SpellFx; blocks: Block[]; news = true; olds = true; onHit: ((s: Shot, at: any) => void) | null = null;
  constructor(fx: SpellFx, blocks: Block[]) { this.fx = fx; this.blocks = blocks; }
  clear(): void { this.list.length = 0; (globalThis as any).crafts.length = 0; }
  /* 정한 곳(to)을 지나는 방향: 탄은 떨어지는 만큼 위로 겨눈다 (hero-rules.js의 loft) */
  aim(prop: Prop, form: Form, from: any, to: any): any { const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z; if (form === 'bolt') { const H = HeroRules, d = H.loft(x, y, z, prop === 'earth' ? H.FLY.heavy : H.FLY.light); return new THREE.Vector3(d.x, d.y, d.z); } return new THREE.Vector3(x, y, z).normalize(); }
  fire(prop: Prop, form: Form, c: number, from: any, to: any): void {
    const dir = this.aim(prop, form, from, to), r = radiusOf(prop, form, c), heavy = prop === 'earth', W = WorkshopRules, s: Shot = { prop, form, c, r, pos: from.clone(), vel: dir.clone().multiplyScalar(form === 'bolt' && heavy ? 33 : 44), dir, size: r, t: 0, left: form === 'whirl' ? SPIN : form === 'blade' ? 28 : 4, turn: this.rng.next() * 6, up: false, gone: false, craft: null, old: null, cast: { plan: { prop, form, count: 1, path: 'none', color: W.PROPS[prop].color, radius: W.FORMS[form].radius }, c, seen: new Map() } };
    if (form === 'bolt') { s.size = 0.17 + 0.17 * c; if (heavy) s.vel.y += 1.4; } if (form === 'whirl' || form === 'erupt') { s.pos.set(to.x, 0, to.z); s.vel.set(0, 0, 0); }
    const grow = (): number => Math.max(0, Math.min(1, s.t * 4, s.left * 3)), wait = (): number => (s.up ? 1 : Math.min(0.999, s.t / RISE));
    if (this.news) { this.fx.launch({ prop, form, c, tip: from, dir }); s.craft = this.fx.craft({ prop, form, c, pos: s.pos, vel: s.vel, size: s.size, grow, wait }); }
    if (this.olds) { const u = { mesh: null }; DungeonView.dress(u, form, s.cast, { pos: s.pos, vel: s.vel, size: s.size, grow, wait }); s.old = u; (globalThis as any).crafts.push(u); }
    this.list.push(s);
  }
  private solid(s: Shot, dt: number, fat: number): any { // 지나온 길이 표적이나 땅에 닿은 자리
    const p = s.pos, n = Math.max(1, Math.ceil(s.vel.length() * dt / 0.18)), q = new THREE.Vector3(); for (let i = n - 1; i >= 0; i--) { q.copy(p).addScaledVector(s.vel, -dt * i / n); if (s.form === 'bolt' && q.y < Math.min(0.35, fat)) { q.y = 0.1; return q; } for (const b of this.blocks) if (Math.abs(q.x - b.x) < b.hx + fat && Math.abs(q.z - b.z) < b.hz + fat && q.y > b.y0 - fat && q.y < b.y1 + fat) return q; } return null;
  }
  private hit(s: Shot, at: V3, r: number, size: number, dir: V3): void { if (this.news) this.fx.impact({ prop: s.prop, form: s.form, c: s.c, at, r, dir, surface: surfaceAt(at.x, at.z), size }); if (this.olds) DungeonView.splash(s.cast, new THREE.Vector3(at.x, at.y, at.z), r, size, new THREE.Vector3(dir.x, dir.y, dir.z)); if (size >= 1 && this.onHit) this.onHit(s, at); }
  private end(s: Shot): void { s.gone = true; if (s.craft) s.craft.stop(); const all = (globalThis as any).crafts as any[], i = all.indexOf(s.old); if (i >= 0) all.splice(i, 1); }
  step(dt: number): void {
    if (dt <= 0) return;
    for (const s of this.list) {
      s.t += dt;
      if (s.form === 'bolt') { s.vel.y -= (s.prop === 'earth' ? 8 : 2.5) * dt; s.pos.addScaledVector(s.vel, dt); const at = this.solid(s, dt, Math.min(0.35, s.size)); if (at) { s.pos.copy(at); this.hit(s, at, s.r, 1, s.vel); this.end(s); } else if ((s.left -= dt) <= 0) this.end(s); }
      else if (s.form === 'blade') { s.pos.addScaledVector(s.vel, dt); s.left -= 44 * dt; if (s.pos.y < 0.6) { s.pos.y = 0.6; const v = s.vel.length(); s.vel.y = 0; s.vel.normalize().multiplyScalar(v); } const at = s.up ? null : this.solid(s, dt, 0.35); if (at) { s.up = true; this.hit(s, { x: at.x, y: Math.min(at.y, 1), z: at.z }, s.r, 1, s.vel); if (surfaceAt(at.x, at.z) === 'stone') { s.pos.copy(at); this.end(s); } } if (!s.gone && s.left <= 0) this.end(s); } // 허수아비는 꿰뚫고, 돌기둥에서는 멈춘다
      else if (s.form === 'whirl') { s.left -= dt; s.turn += dt * 1.8; s.vel.set(Math.cos(s.turn) * 2.6, 0, Math.sin(s.turn) * 2.6); s.pos.addScaledVector(s.vel, dt); if (s.left <= 0) { this.hit(s, { x: s.pos.x, y: 0.5, z: s.pos.z }, s.r, 1, s.dir); this.end(s); } }
      else { if (s.t >= RISE) { s.up = true; this.hit(s, { x: s.pos.x, y: 0.5, z: s.pos.z }, s.r, 1, s.dir); this.end(s); } }
    }
    this.list = this.list.filter(s => !s.gone);
  }
}
