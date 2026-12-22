// B: 알돌엔진 차세대 렌더러(계약은 그대로, 실험용 드라이버)   B0: 엔진 드라이버를 한 글자도 안 바꾸고 그린 것
import { createRenderFrame } from '../engine/renderer/src/frame.mjs';
import { RendererBackend } from '../engine/renderer/src/backend.mjs';
import { RenderHost, RECOVERY_CONFIRMATION } from '../engine/renderer/src/host.mjs';
import { createWebGL2Driver as createStock } from '../engine/m0.2a-s/src/webgl2-driver.mjs';
import { createWebGL2Driver as createLab } from './lab-driver.mjs';
import { viewFor, BACKGROUND, FOG_COLOR, FOG, GROUND, GROUND_COLOR, PATH_COLOR, partsOf, groundMesh } from './scene.mjs';

const must = (r, what) => { if (!r.ok) throw Error(`엔진 ${what}: ${r.error.code} ${r.error.reason} ${r.error.message}`); return r.value; };
const ID0 = 100000; // 땅·길·카메라 번호는 조각 번호 뒤에 둔다 (엔티티는 번호 오름차순이어야 한다)
const glOf = (canvas, o) => canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: o.antialias, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
const E = (id, kind, x, y, z, yaw, scale) => ({ id, kind, x, y, z, yaw, scale });

class EngineBase {
  start(canvas, o, made) {
    this.canvas = canvas; this.o = o; this.made = made;
    this.host = new RenderHost({ webgl2: () => (this.backend = new RendererBackend(made.driver)) });
    must(this.host.select('webgl2', { width: o.w, height: o.h, dpr: o.pr, budget: { maxResources: 2048 } }), '시작'); // 기본 256개로는 잘린 조각의 메시가 다 들어가지 않는다 (공개 설정값)
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.host.status(); });
    canvas.addEventListener('webglcontextrestored', () => {
      must(this.host.requestRecovery({ confirm: RECOVERY_CONFIRMATION, lostGeneration: this.host.status().lostGeneration }), '복구');
      this.lost = false; this.recoveries = (this.recoveries || 0) + 1;
    });
  }
  resize(w, h, pr) { Object.assign(this.o, { w, h, pr }); if (!this.lost) must(this.host.resize(w, h, pr), '크기 변경'); }
  present(sim) {
    const t0 = performance.now(), input = this.build(sim), t1 = performance.now();
    const frame = must(createRenderFrame(input), '프레임'), t2 = performance.now();
    if (this.lost) return;
    const r = must(this.host.present(frame), '그리기');
    this.ms = { build: t1 - t0, validate: t2 - t1, present: performance.now() - t2 };
    this.calls = r.stats.drawCalls; this.frame = frame;
  }
  memory() { const r = must(this.backend.inspect(), '조회').resources; return { objects: r.liveCount, bytes: r.liveBytes, device: this.made.debug.counters().deviceObjects }; }
  dispose() { const r = this.host.shutdown(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); return must(r, '종료'); }
}

export class EngineLab extends EngineBase {
  constructor(canvas, trace, o) {
    super(); this.trace = trace; this.gl = glOf(canvas, o);
    this.start(canvas, o, createLab({ canvas, gl: this.gl, scene: { background: BACKGROUND, fogColor: FOG_COLOR, fog: FOG, near: 0.1, far: 400 }, kinds: {} }));
    const A = this.made.assets;
    A.defineMesh('ground', groundMesh()); A.defineKind('ground', [{ shape: 'ground', size: [1, 1, 1], color: GROUND_COLOR }]);
    trace.road.forEach((r, i) => A.defineKind('road' + i, [{ shape: 'box', size: r.box, color: PATH_COLOR }]));
    this.kinds = new Map(); this.frags = new Set(); this.kindOf = [];
  }
  #kind(v) {
    const key = `p${v.mesh}.${v.mats.join('.')}`;
    if (!this.kinds.has(key)) {
      const A = this.made.assets, m = this.trace.meshes[v.mesh], col = v.mats.map(i => this.trace.mats[i].color);
      if (m.box) A.defineKind(key, [{ shape: 'box', size: m.box, color: col[0] }]);
      else {
        const names = [`f${v.mesh}s`, `f${v.mesh}c`];
        if (!this.frags.has(v.mesh)) { this.frags.add(v.mesh); partsOf(m).forEach((d, k) => A.defineMesh(names[k], d)); }
        A.defineKind(key, names.map((shape, k) => ({ shape, size: [1, 1, 1], color: col[k] ?? col[0] })));
      }
      this.kinds.set(key, true);
    }
    return key;
  }
  // 되풀이할 때마다 잘린 조각의 메시를 버리고 다시 만든다 (게임의 되돌리기와 같은 수명)
  reset(sim) {
    const A = this.made.assets;
    for (const k of this.kinds.keys()) A.dropKind(k);
    for (const f of this.frags) { A.retireMesh(`f${f}s`); A.retireMesh(`f${f}c`); }
    this.kinds.clear(); this.frags.clear(); this.kindOf = [];
    sim.views.forEach((v, i) => { this.kindOf[i] = this.#kind(v); });
  }
  draw(sim) {
    for (const i of sim.viewChanged) this.kindOf[i] = this.#kind(sim.views[i]);
    this.present(sim);
  }
  build(sim) {
    const out = [], P = sim.pose, c = viewFor(this.o.w / this.o.h);
    sim.views.forEach((v, i) => {
      const o = i * 7;
      out.push(E(2 * i + 1, this.kindOf[i], P[o], P[o + 1], P[o + 2], 0, 1), E(2 * i + 2, 'pose.q', P[o + 3], P[o + 4], P[o + 5], P[o + 6], 1));
    });
    let id = ID0;
    out.push(E(id++, 'ground', 0, 0, 0, 0, 1));
    this.trace.road.forEach((r, i) => out.push(E(id++, 'road' + i, ...r.pos, 0, 1), E(id++, 'pose.q', ...r.quat, 1)));
    out.push(E(id++, 'camera', ...c.target, 0, 1), E(id++, 'camera.eye', ...c.eye, c.fov, 1));
    return { version: 1, tick: sim.tick, worldId: 'wizard-sandbox-lab', entities: out, events: [] };
  }
  // 엔진이 검증하고 얼려 둔 프레임에서 되읽은 자세가 물리의 자세와 비트까지 같은가
  sameInput(sim) {
    const L = this.frame.entities, P = sim.pose; let k = 0, bad = 0;
    sim.views.forEach((v, i) => {
      const a = L[k++], q = L[k++], o = i * 7;
      if (a.id !== 2 * i + 1 || [a.x, a.y, a.z, q.x, q.y, q.z, q.yaw].some((x, j) => !Object.is(x + 0, P[o + j] + 0))) bad++;
    });
    return bad;
  }
}

/* 엔진 그대로: 드라이버를 고치지 않는다. 카메라가 (0, +9, +9)·화각 50°로 박혀 있어 장면을 줄여서 맞추고,
   엔티티에 yaw밖에 없어 구르는 자세를 버리며, 시작한 뒤에는 메시를 더할 수 없어 잘린 조각을 그리지 못한다. */
export class EngineStock extends EngineBase {
  constructor(canvas, trace, o) {
    super(); this.trace = trace; this.gl = glOf(canvas, o);
    const kinds = { ground: [{ shape: 'disc', size: [GROUND.r, 1, GROUND.r], color: GROUND_COLOR }] };
    trace.road.forEach((r, i) => { kinds['road' + i] = [{ shape: 'box', size: r.box, color: PATH_COLOR }]; });
    for (const list of [trace.start.v, ...trace.ticks.map(t => t.v)]) for (const [, mesh, mats] of list) {
      const m = trace.meshes[mesh];
      if (m.box) kinds[`p${mesh}.${mats[0]}`] = [{ shape: 'box', size: m.box, color: trace.mats[mats[0]].color }];
    }
    this.start(canvas, o, createStock({ canvas, gl: this.gl, kinds, scene: { background: BACKGROUND, fog: FOG } }));
    this.missing = 0;
  }
  reset() {}
  draw(sim) { this.present(sim); }
  build(sim) {
    const s = this.o.w > this.o.h ? 0.55 : 0.3, out = [], P = sim.pose, at = (x, y, z) => [(x - 1) * s, y * s, (z + 16) * s];
    this.missing = 0;
    const yaw = (x, y, z, w) => Math.atan2(2 * (w * y + x * z), 1 - 2 * (y * y + x * x));
    sim.views.forEach((v, i) => {
      if (!this.trace.meshes[v.mesh].box) { this.missing++; return; }
      const o = i * 7; out.push(E(i + 1, `p${v.mesh}.${v.mats[0]}`, ...at(P[o], P[o + 1], P[o + 2]), yaw(P[o + 3], P[o + 4], P[o + 5], P[o + 6]), s));
    });
    let id = ID0;
    out.push(E(id++, 'ground', ...at(0, 0, 0), 0, s));
    this.trace.road.forEach((r, i) => out.push(E(id++, 'road' + i, ...at(...r.pos), yaw(...r.quat), s)));
    out.push(E(id++, 'camera', 0, 1, 0, 0, 1));
    return { version: 1, tick: sim.tick, worldId: 'wizard-sandbox-stock', entities: out, events: [] };
  }
}
