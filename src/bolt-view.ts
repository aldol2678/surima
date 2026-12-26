/* 번개의 화면: 들쭉날쭉한 번개 줄, 옮아가는 차례가 보이는 잔빛, 낙뢰가 떨어질 자리, 겨누는 동안의 미리 보기, 소리.
 * 여기의 줄은 심과 잔빛(무엇에도 가리지 않는다)이고, 몸과 가지, 맞은 자리, 불똥은 마법 그림의 공용 부품(K.fx, src/vfx.ts)이 그린다: 공방의 번개와 같은 그림이다.
 * 언제 누가 맞는지는 bolt-rules.ts가 정한다. 셰이더는 src/shaders/bolt.*.glsl, 들판의 재질은 field-land.ts가 나눠 쓴다 (land.U).
 */
import BoltRules, { type Aim, type Bolt, type BoltEvent, type Foe, type Hop, type Look, type P3, type Spell } from './bolt-rules.ts';
import boltV from './shaders/bolt.vert.glsl';
import boltF from './shaders/bolt.frag.glsl';

type Quad = (x: number, z: number, len: number, half: number, rot: number, kind: number, p: number, y: number, c: number[], a: number) => void;
/** 겨누는 중인 것. 번개 화살은 aim, 낙뢰는 look을 쓴다 */
export type Shown = { spell: Spell; ok: boolean; aim?: Aim; look?: Look };
type Line = { a: P3; b: P3; w: number; c: number[]; t: number; life: number; seed: number; glow: number };

const { T, mid } = BoltRules, SEG = 12, CAP = 72;
const WHITE = [0.78, 0.88, 1], BLUE = [0.36, 0.62, 1], GOLD = [1, 0.84, 0.42], DRY = [1, 0.80, 0.46], NO = [0.75, 0.42, 0.40], HOT = [0.62, 0.78, 1];

function makeView(K: any, land: any, o: { group: any; quad: Quad; phone: boolean }) {
  const { quad, phone, group } = o, R = Math.random, jit = (a: number) => (R() - 0.5) * 2 * a, seen = { lines: 0, links: 0, rings: 0 }, live: Line[] = [];
  /* ---------------- 번개 줄 ---------------- */
  const lines = (() => {
    const pos: number[] = [], idx: number[] = []; for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const g = new THREE.InstancedBufferGeometry(), at = (k: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const A = at('iA'), B = at('iB'), C = at('iC');
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: land.U, vertexShader: land.COMMON + boltV, fragmentShader: land.COMMON + boltF });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; group.add(m); let k = 0;
    return {
      start() { k = 0; },
      put(a: P3, b: P3, seed: number, w: number, c: number[], alpha: number) { if (k >= CAP) return; A.setXYZW(k, a.x, a.y, a.z, seed); B.setXYZW(k, b.x, b.y, b.z, w); C.setXYZW(k, c[0], c[1], c[2], alpha); k++; },
      end() { g.instanceCount = k; m.visible = k > 0; if (k) A.needsUpdate = B.needsUpdate = C.needsUpdate = true; return k; },
      off() { m.visible = false; },
    };
  })();
  const add = (a: P3, b: P3, w: number, c: number[], life: number, glow = 0) => { if (live.length >= CAP - 14) live.shift(); live.push({ a: { ...a }, b: { ...b }, w, c, t: 0, life, seed: 1 + R() * 50, glow }); };
  // 곁가지: 줄 가운데에서 옆으로 짧게 뻗는다
  function forks(a: P3, b: P3, n: number, w: number, c: number[], life: number) {
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); for (let i = 0; i < n; i++) { const t = 0.25 + R() * 0.6, s = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }, r = Math.min(2.4, l * 0.22) * (0.5 + R()); add(s, { x: s.x + jit(r), y: Math.max(0.1, s.y + jit(r * 0.7)), z: s.z + jit(r) }, w * 0.55, c, life * 0.7); }
  }
  const up = (p: P3): P3 => ({ x: p.x, y: p.y + 0.55, z: p.z }); // 옮아가는 줄은 몸통에 묻히지 않게 등 위로 잇는다
  const ring = (f: Foe, c: number[], a: number) => { quad(f.x, f.z, f.r + 0.55, f.r + 0.55, 0, 5, 0, 0.05, c, a); seen.rings++; };
  const link = (a: P3, b: P3, c: number[]) => { lines.put(a, b, -(1 + seen.links), 0.16, c, 0.95); seen.links++; };
  // 옮아갈 차례를 미리 보인다: 적마다 고리, 그 사이에 흐르는 점선
  function hops(list: Hop[]) { for (const h of list) { link(up(h.from), up(mid(h.foe)), BLUE); ring(h.foe, BLUE, 0.9); } }

  /* ---------------- 한 프레임 ---------------- */
  function frame(dt: number, bolt: Bolt, shown: Shown | null) {
    for (const s of bolt.strikes) { const p = s.t / s.full; K.fx.emit('charge', s.x.toFixed(1) + s.z.toFixed(1), s, T.thunder.r * (1 - 0.35 * p), dt, 0.4 + 1.2 * p); } // 자리가 차오를수록 불똥이 가운데로 모인다
    seen.links = seen.rings = 0; lines.start();
    for (let i = live.length - 1; i >= 0; i--) { const l = live[i]; if ((l.t += dt) >= l.life) { live.splice(i, 1); continue; } const k = 1 - l.t / l.life; lines.put(l.a, l.b, l.seed, l.w * (0.55 + 0.45 * k), l.c, l.glow ? l.glow * k : Math.pow(k, 0.7) * (0.85 + 0.15 * Math.sin(l.t * 90 + l.seed))); }
    // 떨어질 낙뢰: 차오르는 둥근 자리
    for (const s of bolt.strikes) { const p = s.t / s.full; quad(s.x, s.z, T.thunder.r, T.thunder.r, 0, 2, p, 0.035, HOT, 0.55 + 0.4 * p); quad(s.x, s.z, T.thunder.r, T.thunder.r, 0, 5, 0, 0.05, WHITE, 1); }
    const c = bolt.casting; if (c && c.spell === 'thunder') quad(c.spot.x, c.spot.z, T.thunder.r, T.thunder.r, 0, 5, 0, 0.05, WHITE, 0.35 + 0.6 * c.t / c.full);
    if (shown && shown.spell === 'bolt' && shown.aim) {
      const p = bolt.planBolt(shown.aim), col = !shown.ok ? NO : p.foe && p.wet ? WHITE : DRY;
      link(shown.aim.from, p.foe ? mid(p.foe) : shown.aim.end, col); if (p.foe) { ring(p.foe, col, 1); hops(p.hops); }
    } else if (shown && shown.spell === 'thunder' && shown.look) {
      const at = bolt.spot(shown.look), p = bolt.planThunder(at.x, at.z), col = shown.ok ? WHITE : NO; quad(at.x, at.z, T.thunder.r, T.thunder.r, 0, 5, 0, 0.05, col, 1);
      for (const f of p.hit) ring(f, col, 1); hops(p.hops);
    }
    seen.lines = lines.end() - seen.links;
  }
  function off() { live.length = 0; lines.off(); seen.lines = seen.links = seen.rings = 0; }

  /* ---------------- 소리와 불똥 ---------------- */
  const { hiss, tone, light, buzz } = K, prop = 'lightning', way = (a: P3, b: P3): P3 => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
  // 맞은 자리. 적 하나에게 닿는 번개라 크기는 적의 몸만 하다. 살짝 맞으면 작게, 세게(비) 맞으면 크게
  const touch = (p: P3, c: number, size: number, dir?: P3) => K.fx.impact({ prop, form: 'bolt', c, at: p, r: 1.25, size, share: 0.8, dir, grass: true });
  // 짧게 찢는 소리. n: 옮아간 차례만큼 높아진다
  const zap = (at: P3, n: number, big: number) => { const f = Math.pow(1.122, n * 2); hiss(7200, 1500, 0.09, 0.42 * big, { at, type: 'bandpass', q: 1.2 }); tone(1500 * f, 260 * f, 0.08, 0.2 * big, { at, type: 'sawtooth' }); tone(620 * f, 640 * f, 0.07, 0.1 * big, { at, type: 'square', w: 0.02 }); };
  const WORK: Record<string, (e: any) => void> = {
    cast(e) { if (e.spell === 'thunder') { tone(180, 720, 0.9, 0.12); hiss(900, 4200, 0.9, 0.1, { type: 'bandpass', q: 2 }); } else { tone(900, 1700, 0.38, 0.07, { type: 'triangle' }); hiss(3000, 6500, 0.38, 0.07, { type: 'bandpass', q: 3 }); } },
    bolt(e) { const c = e.wet ? WHITE : GOLD; add(e.from, e.to, 0.3, c, 0.3); add(e.from, e.to, 0.16, c, 0.7); forks(e.from, e.to, phone ? 2 : 3, 0.22, c, 0.28); const d = way(e.from, e.to); K.fx.launch({ prop, form: 'bolt', c: 0.8, tip: e.from, dir: d }); K.fx.arc(e.from, e.to, { w: 0.62, life: 0.36, forks: 2 }); if (e.wet) K.fx.arc(e.from, e.to, { w: 0.4, life: 0.26, row: 'volt', forks: 1 }); zap(e.to, 0, 1); touch(e.to, e.foe ? 0.9 : 0.6, e.foe ? 0.7 : 0.5, d); if (!e.foe) hiss(2400, 500, 0.1, 0.2, { at: e.to }); },
    hit(e) { if (e.strong) { const p = e.to as P3; K.fx.react(prop, p, 1.6, 1.4); light(p.x, p.y, p.z, 5, [1, 0.9, 0.6], 1.2, 0.16); } }, // 비 오는 자리의 번개는 한 번 더 튄다
    // 옮아간 번개: 줄기가 잠깐 남고, 그 뒤로 잔빛이 1초 남아 지나온 길이 보인다
    hop(e) {
      const a = e.n > 1 || (e.from as P3).y > 0.5 ? up(e.from) : e.from as P3, b = up(e.to); add(a, b, 0.28, WHITE, 0.4); add(a, b, 0.18, BLUE, 1.4, 0.85); forks(a, b, 1, 0.2, WHITE, 0.3); K.fx.arc(a, b, { w: 0.55, life: 0.42, row: e.n % 2 ? 'volt' : 'zap', forks: 2 });
      zap(b, e.n, 0.8); touch(b, 0.7, 0.5, way(a, b));
    },
    mark(e) { tone(240, 1900, e.lead, 0.14, { at: e, type: 'triangle', a: 0.05 }); hiss(1800, 7000, e.lead, 0.1, { at: e, type: 'bandpass', q: 3 }); },
    strike(e) {
      const g = { x: e.x, y: 0.05, z: e.z }, top = { x: e.x + jit(3), y: 34, z: e.z + jit(3) }; add(top, g, 0.5, WHITE, 0.34); add(top, g, 0.3, WHITE, 0.8); add(top, g, 0.7, BLUE, 1.0, 0.4); forks(top, g, phone ? 3 : 5, 0.4, WHITE, 0.4);
      const F = K.fx, at = { x: e.x, y: 0.05, z: e.z }; F.arc(top, g, { w: 2.1, life: 0.42, forks: 5, jag: 1.5 }); F.arc({ x: top.x + jit(2), y: 34, z: top.z + jit(2) }, g, { w: 1.1, life: 0.3, row: 'volt', forks: 3, jag: 1.9 });
      F.impact({ prop, form: 'erupt', c: 0.94, at, r: T.thunder.r, grass: true }); // 반지름은 낙뢰가 다치게 하는 자리 그대로
      hiss(8000, 900, 0.16, 0.7, { at: e }); tone(110, 30, 1.1, 0.7, { at: e }); hiss(500, 60, 1.7, 0.5, { at: e, a: 0.03, w: 0.06 }); hiss(240, 50, 2.4, 0.3, { a: 0.3, w: 0.35 }); // 찢는 소리, 내려앉는 소리, 뒤따라 구르는 천둥
      light(e.x, 1.2, e.z, 16, [0.75, 0.88, 1], 3, 0.3); if (e.wet) F.play('conduct', at, T.thunder.r * 1.25);
      if (e.wet) for (let i = 0; i < (phone ? 6 : 10); i++) { const a = i / 10 * 6.283 + R(), r = T.thunder.r * (0.6 + R() * 0.9); add({ x: e.x, y: 0.12, z: e.z }, { x: e.x + Math.sin(a) * r, y: 0.12, z: e.z + Math.cos(a) * r }, 0.2, BLUE, 0.5 + R() * 0.3); } // 젖은 땅을 타고 퍼진다
      K.quake = Math.max(K.quake, 0.42); buzz(40);
    },
  };
  const event = (e: BoltEvent) => { const f = WORK[e.type]; if (f) f(e); };
  return { frame, event, off, seen, live };
}
const BoltView = { makeView };
export default BoltView;
