/* 번개의 화면: 들쭉날쭉한 번개 줄, 옮아가는 차례가 보이는 잔빛, 낙뢰가 떨어질 자리, 겨누는 동안의 미리 보기, 소리와 불똥.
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
  const { hiss, tone, shard, light, dust, puff, buzz } = K;
  function sparks(p: P3, n: number, v: number, c: number[]) { for (let i = 0; i < (phone ? Math.ceil(n * 0.6) : n); i++) { const a = R() * 6.283, s = v * (0.4 + R()); shard(p.x, p.y, p.z, Math.sin(a) * s, 1 + R() * v, Math.cos(a) * s, 0.25 + R() * 0.3, 0.05 + R() * 0.07, [1, 1, 1], c, { g: -9 }); } }
  // 짧게 찢는 소리. n: 옮아간 차례만큼 높아진다
  const zap = (at: P3, n: number, big: number) => { const f = Math.pow(1.122, n * 2); hiss(7200, 1500, 0.09, 0.42 * big, { at, type: 'bandpass', q: 1.2 }); tone(1500 * f, 260 * f, 0.08, 0.2 * big, { at, type: 'sawtooth' }); tone(620 * f, 640 * f, 0.07, 0.1 * big, { at, type: 'square', w: 0.02 }); };
  const WORK: Record<string, (e: any) => void> = {
    cast(e) { if (e.spell === 'thunder') { tone(180, 720, 0.9, 0.12); hiss(900, 4200, 0.9, 0.1, { type: 'bandpass', q: 2 }); } else { tone(900, 1700, 0.38, 0.07, { type: 'triangle' }); hiss(3000, 6500, 0.38, 0.07, { type: 'bandpass', q: 3 }); } },
    bolt(e) { const c = e.wet ? WHITE : GOLD; add(e.from, e.to, 0.42, c, 0.42); add(e.from, e.to, 0.24, c, 0.7); forks(e.from, e.to, phone ? 2 : 3, 0.3, c, 0.32); zap(e.to, 0, 1); light(e.to.x, e.to.y, e.to.z, 6, [0.7, 0.85, 1], 1.4, 0.14); if (!e.foe) { sparks(e.to, 5, 2, BLUE); hiss(2400, 500, 0.1, 0.2, { at: e.to }); } },
    hit(e) { const p = e.to as P3; sparks(p, e.strong ? 16 : 10, e.strong ? 5 : 3.5, e.strong ? GOLD : BLUE); if (e.strong) light(p.x, p.y, p.z, 5, [1, 0.9, 0.6], 1.2, 0.16); },
    // 옮아간 번개: 줄기가 잠깐 남고, 그 뒤로 잔빛이 1초 남아 지나온 길이 보인다
    hop(e) {
      const a = e.n > 1 || (e.from as P3).y > 0.5 ? up(e.from) : e.from as P3, b = up(e.to); add(a, b, 0.4, WHITE, 0.55); add(a, b, 0.2, BLUE, 1.4, 0.85); forks(a, b, 1, 0.26, WHITE, 0.36);
      zap(b, e.n, 0.8); sparks(b, e.strong ? 12 : 8, e.strong ? 4.5 : 3, e.strong ? GOLD : BLUE); light(b.x, b.y, b.z, 4.5, [0.6, 0.8, 1], 1.1, 0.16);
    },
    mark(e) { tone(240, 1900, e.lead, 0.14, { at: e, type: 'triangle', a: 0.05 }); hiss(1800, 7000, e.lead, 0.1, { at: e, type: 'bandpass', q: 3 }); },
    strike(e) {
      const g = { x: e.x, y: 0.05, z: e.z }, top = { x: e.x + jit(3), y: 34, z: e.z + jit(3) }; add(top, g, 1.0, WHITE, 0.45); add(top, g, 0.55, WHITE, 0.8); add(top, g, 1.2, BLUE, 1.0, 0.5); forks(top, g, phone ? 3 : 5, 0.5, WHITE, 0.45);
      hiss(8000, 900, 0.16, 0.7, { at: e }); tone(110, 30, 1.1, 0.7, { at: e }); hiss(500, 60, 1.7, 0.5, { at: e, a: 0.03, w: 0.06 }); hiss(240, 50, 2.4, 0.3, { a: 0.3, w: 0.35 }); // 찢는 소리, 내려앉는 소리, 뒤따라 구르는 천둥
      light(e.x, 1.2, e.z, 16, [0.75, 0.88, 1], 3, 0.3); sparks({ x: e.x, y: 0.3, z: e.z }, 26, 7, e.wet ? BLUE : GOLD); dust(e.x, 0.1, e.z, 10, 1.4, 2.2); puff(e.x, 0.5, e.z, 2.2, [0.8, 0.86, 1], 0.6, 0.25, 0.4);
      if (e.wet) for (let i = 0; i < (phone ? 6 : 10); i++) { const a = i / 10 * 6.283 + R(), r = T.thunder.r * (0.6 + R() * 0.9); add({ x: e.x, y: 0.12, z: e.z }, { x: e.x + Math.sin(a) * r, y: 0.12, z: e.z + Math.cos(a) * r }, 0.2, BLUE, 0.5 + R() * 0.3); } // 젖은 땅을 타고 퍼진다
      K.quake = Math.max(K.quake, 0.42); buzz(40);
    },
  };
  const event = (e: BoltEvent) => { const f = WORK[e.type]; if (f) f(e); };
  return { frame, event, off, seen, live };
}
const BoltView = { makeView };
export default BoltView;
