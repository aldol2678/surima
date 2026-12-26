/* 이끼거인의 연출: 웅크림·일어남·예고·무릎 꿇음·앉아 쉼의 자세, 등장과 승리 장면의 카메라와 소리, 바닥의 예고, 몸에 앉는 새와 꽃.
 * 언제 무엇이 일어나는지는 giant-rules.ts의 표와 field-rules.ts의 scene이 정한다. 여기서는 그 시각을 읽어 그리기만 한다.
 * 부위의 모양은 field-land.ts, 부르는 곳은 field-view.ts
 */
import G, { type Scene } from './giant-rules.ts';

type V3 = [number, number, number];
/** 부위 하나의 자리와 회전 [x, y, z, 기울기 x, y, z] */
type Part = [number, number, number, number, number, number];
type Pose = Part[];
export type Shown = { dy: number; rx: number; rz: number; face: number; parts: Pose };

const GiantView = (() => {
  const { max, min, sin, cos, atan2, hypot, PI, tan } = Math, KEY = 'wizard-sandbox:giant:v1'; // 등장 장면을 본 적이 있는가. 여정과 공방의 저장과는 따로 둔다
  const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); }, step = (a: number, b: number, t: number) => ease((t - a) / (b - a || 1e-6)), wrap = (a: number) => atan2(sin(a), cos(a));
  const blend = (a: Pose, b: Pose, k: number): Pose => k <= 0 ? a : k >= 1 ? b : a.map((p, i) => p.map((v, j) => mix(v, b[i][j], k)) as Part);
  /* ---------------- 자세. 차례: 몸, 머리, 왼팔, 오른팔(주먹), 두 다리 ---------------- */
  const STAND: Pose = [[0, 2.95, 0, 0, 0, 0], [0, 4.5, 0.55, 0, 0, 0], [-1.75, 3.85, 0, 0, 0, 0], [1.75, 3.85, 0, 0, 0, 0], [-0.68, 1.62, 0, 0, 0, 0], [0.68, 1.62, 0, 0, 0, 0]];
  const HEAP: Pose = [[0, 1.12, 0, 0.5, 0, 0], [0.1, 0.78, 1.28, 1.3, 0.2, 0], [-1.35, 1.5, 0.5, -0.4, 0, -0.3], [1.35, 1.5, 0.5, -0.45, 0, 0.3], [-0.95, 0.72, -0.1, -1.4, -0.4, 0], [0.95, 0.72, -0.1, -1.4, 0.4, 0]]; // 이끼 덮인 바위 더미. 머리를 가슴에 묻어 눈과 심장이 보이지 않는다
  const PLANT: Pose = [[0, 1.4, -0.1, 0.62, 0, 0], [0.15, 1.35, 1.45, 1.05, 0.5, 0], [-1.95, 1.55, 0.85, -0.6, 0, -0.35], [1.95, 1.55, 0.85, -0.6, 0, 0.35], [-0.95, 0.9, -0.2, -1.2, -0.4, 0], [0.95, 0.9, -0.2, -1.2, 0.4, 0]]; // 두 손으로 땅을 짚었다
  const HEAVE: Pose = [[0, 2.3, -0.2, 0.55, 0, 0], [0.1, 3.3, 1.15, 0.75, 0.7, 0], [-1.9, 2.35, 0.95, -0.6, 0, -0.3], [1.9, 2.35, 0.95, -0.6, 0, 0.3], [-0.75, 1.45, -0.2, -0.5, 0, 0], [0.75, 1.45, -0.2, 0.35, 0, 0]]; // 한 발로 버티며 몸을 든다
  const KNEEL: Pose = [[0, 2.05, 0, 0.3, 0, 0], [0, 3.35, 0.95, 0.55, 0, 0], [-1.62, 2.85, 0.35, -0.5, 0, -0.1], [1.62, 2.75, 0.4, -0.35, 0, 0.12], [-0.72, 1.0, 0.35, -1.35, -0.1, 0], [0.72, 0.95, -0.15, 1.25, 0.1, 0]];
  const PUSH: Pose = [[0, 1.85, 0.25, 0.6, 0, 0], [0, 2.75, 1.45, 0.2, 0, 0], [-1.55, 2.2, 1.0, -1.05, 0, 0.35], [1.55, 2.2, 1.0, -1.05, 0, -0.35], [-0.72, 1.0, 0.35, -1.35, -0.1, 0], [0.72, 0.95, -0.15, 1.25, 0.1, 0]]; // 두 손을 땅에 대고 민다
  const SWEEP: Pose = PUSH.map((p, i) => i === 2 ? [p[0], p[1], p[2], -1.0, 0, -1.0] : i === 3 ? [p[0], p[1], p[2], -1.0, 0, 1.0] : p) as Pose; // 두 팔을 양옆으로 벌린다
  const SIT: Pose = [[0, 1.62, 0, 0.12, 0, 0], [0, 3.05, 0.6, 0.3, 0, 0], [-1.6, 2.45, 0.2, -0.62, 0, 0.06], [1.6, 2.45, 0.2, -0.62, 0, -0.06], [-0.85, 0.72, 0.45, -1.36, -0.5, 0], [0.85, 0.72, 0.45, -1.36, 0.5, 0]]; // 앉아 쉰다
  /* 몸에 앉는 자리 [부위, x, y, z]와 꽃 자리 [부위, x, y, z, 크기]. 이끼의 겉이다 */
  const PERCH = [[0, -1.05, 1.84, 0.05], [0, 1.05, 1.84, 0], [1, 0.05, 0.92, -0.1], [0, -0.5, 1.88, -0.35], [0, 0.4, 1.88, 0.12], [0, 1.4, 1.66, 0.15], [0, -1.42, 1.66, -0.2], [1, 0.36, 0.8, -0.1]];
  const BLOOMS = [[0, -0.75, 1.66, 0.45, 1], [0, 0.7, 1.68, 0.4, 0.9], [0, -1.35, 1.58, 0.35, 1.1], [0, 1.4, 1.56, 0.38, 1], [0, 0.05, 1.76, 0.42, 1.15], [0, -0.3, 1.82, 0.1, 0.8], [0, 1.0, 1.78, 0.42, 0.85], [1, -0.28, 0.73, 0.28, 0.9], [1, 0.2, 0.79, 0.26, 1.05], [2, -0.2, 0.1, 0.36, 0.9], [2, 0.18, 0, 0.42, 1], [3, 0.05, 0.12, 0.42, 0.95], [4, 0, -0.62, 0.62, 0.9], [5, 0.1, -0.62, 0.62, 1]];
  const STONES = [[-1.9, 0.6, 0.72], [1.75, 1.0, 0.6], [0.95, -1.7, 0.66], [-1.3, -1.5, 0.52]]; // 웅크린 몸에 기댄 바위 [옆, 앞, 크기]
  const AMBER: V3 = [1, 0.62, 0.12], HOT: V3 = [1, 0.16, 0.04], CYAN: V3 = [0.35, 0.85, 1], SOIL: V3 = [0.32, 0.24, 0.16], MOSS: V3 = [0.42, 0.5, 0.16], PETAL: V3 = [1, 0.86, 0.9];
  const NAME: Record<string, string> = { slam: '내려치기', throw: '바위 던지기', charge: '돌진' };

  function make(o: any) {
    const K = o.K, { tone, hiss, bell, glow, shard, fr, dust, chips, mark, puff, light, buzz, some } = K, set = o.ids as { stones: number[]; perch: number[]; fly: number[]; bloom: number[] };
    const saved = () => { const s = K.store(KEY); return s && typeof s === 'object' ? s : {}; }, keep = (more: any) => K.store(KEY, { v: 1, ...saved(), ...more });
    const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
    let cur: Scene | null = null, was = -1, face0 = 0, faceMe = 0, clock = 0, named = false, told = false, from: any = null, quiet = 0, clear = 0, clearT = 0, flyT = -1, beat = -1, lost = false, sliding = -1; const parts: any[] = Array.from({ length: 6 }, () => new THREE.Matrix4()), pads: { x: number; z: number; t: number; hit: boolean }[] = [];
    const cross = (at: number) => !!cur && was < at && cur.t >= at; // 이번 프레임에 그 시각을 지났는가
    const heavy = (at: any, k: number) => { tone(64, 28, 0.35, k, { at }); hiss(420, 70, 0.3, k * 0.6, { at }); };
    const groan = (at: any, long: number, k: number, w = 0) => { tone(58, 40, long, k, { at, type: 'sawtooth', lp: 210, a: 0.25, w }); hiss(260, 120, long, k * 0.5, { at, a: 0.25, w }); };

    /* ============================================================ 장면의 시작과 끝 ============================================================ */
    function sync() {
      const field = o.field(), s: Scene | null = field ? field.scene : null; if (s === cur) return; const old = cur; cur = s; was = -1;
      if (old) ended(old); if (s) began(s);
    }
    function began(s: Scene) {
      const f = s.foe; face0 = f.face; faceMe = atan2(s.x - f.x, s.z - f.z); named = told = false; const c = camera; from = { x: c.position.x, y: c.position.y, z: c.position.z, yaw: c.rotation.y, pitch: c.rotation.x };
      if (s.kind === 'bow') f.rest = faceMe; o.hold(); document.body.classList.add('den-intro', 'field-scene');
    }
    // 끝까지 보았든 건너뛰었든 여기로 온다. 남는 것은 같다
    function ended(s: Scene) {
      document.body.classList.remove('den-intro', 'field-scene'); from = null; const f = s.foe, field = o.field(); o.free();
      if (s.kind === 'rise') { if (field && f.act === 'chase') { if (!named) name(1.6); keep({ seen: true }); if (flyT < 0) flyT = 0; } else o.untitle(); }
      else { clearT = 3; if (!told) speak(s); if (s.full) { sliding = -1; o.pass(1); } }
    }
    /** 들판을 나갈 때: 장면이 돌던 중이어도 남기지 않는다 */
    function off() { cur = null; was = -1; document.body.classList.remove('den-intro', 'field-scene'); from = null; quiet = clear = clearT = 0; flyT = -1; pads.length = 0; lost = false; if (sliding >= 0) { sliding = -1; o.pass(1); } hide(); }
    const name = (t: number) => { named = true; o.banner('선돌 터의 주인', o.name, t); };
    const speak = (s: Scene) => { told = true; o.tell(s.full ? '거인이 돌무더기를 치웠다. 골짜기로 가는 길이 열렸다' : '재료를 챙겨 마을 공방으로 돌아가자', s.full ? 6 : 4); };

    /* ============================================================ 매 프레임: 장면의 박자 ============================================================ */
    function frame(dt: number) {
      sync(); clock += dt; const field = o.field(), boss = field.boss && !field.boss.dead ? field.boss : null;
      if (cur) { const t0 = was; if (cur.kind === 'rise') rise(cur, dt); else bow(cur, dt); was = max(t0, cur.t); }
      /* 닿기 직전에는 비, 바람, 장식을 줄인다 */
      const soon = !!boss && (boss.act === 'windup' && G.fullOf(boss) - boss.t < 0.65 || boss.act === 'dash') || field.shots.some((s: any) => s.kind === 'rock' && s.life < 0.65), want = cur || soon ? 1 : 0; quiet += clamp(want - quiet, -dt / 0.8, dt / 0.2);
      clearT = max(0, clearT - dt); const open = cur && cur.kind === 'bow' ? cur.t > G.bowOf(cur.full).sky : clearT > 0; clear = clamp(clear + (open ? dt / 1.6 : -dt / 6));
      if (flyT >= 0) { flyT += dt; if (flyT > 3.4) flyT = -1; }
      if (sliding >= 0 && (!cur || cur.kind !== 'bow')) sliding = -1;
      for (let i = pads.length - 1; i >= 0; i--) if ((pads[i].t -= dt) <= 0) pads.splice(i, 1);
      for (const p of pads) { const k = min(1, p.t * 2) * (p.hit ? 1 : 0.7 + 0.2 * sin(clock * 6)), dx = player.pos.x - p.x, dz = player.pos.z - p.z, l = max(0.1, hypot(dx, dz)), x = p.x + dx / l * 1.5, z = p.z + dz / l * 1.5, g = o.low(p.x, p.z); o.ring(p.x, p.z, 2.2, CYAN, k); for (let i = 0; i < 3; i++) glow(x, g + 0.8 + i * 1.5, z, p.hit ? 3 : 2.4, CYAN, (p.hit ? 0.95 : 0.7) * k); } // 돌 속에 묻히지 않게 빛은 주인공 쪽으로 나와 있다
    }
    function rise(s: Scene, dt: number) {
      const f = s.foe, T = G.riseOf(s.full), low = o.low(f.x, f.z);
      if (cross(T.birds)) { if (flyT < 0) flyT = 0; for (let i = 0; i < 7; i++) hiss(2600, 1200, 0.09, 0.07, { at: f, w: i * 0.06, type: 'bandpass' }); tone(2300, 3100, 0.08, 0.05, { at: f }); tone(2100, 2900, 0.08, 0.04, { at: f, w: 0.16 }); groan(f, s.full ? 1.4 : 0.6, 0.28, 0.2); }
      if (cross(T.hands + 0.35)) for (const k of [-1, 1]) { const a = face(f) , x = f.x + sin(a) * 2 + cos(a) * 2.2 * k, z = f.z + cos(a) * 2 - sin(a) * 2.2 * k; dust(x, low, z, 16, 0.7, 3); chips(x, low + 0.2, z, 7, 3); heavy(f, 0.7); K.quake = max(K.quake, 0.2); buzz(40); }
      if (cross(T.up[0])) { groan(f, T.up[1] - T.up[0], 0.55); K.quake = max(K.quake, 0.16); }
      if (s.t > T.up[0] && s.t < T.up[1] + 0.3) { const h = mix(1.8, 4.6, step(T.up[0], T.up[1], s.t)); for (let n = some(130 * dt + K.RND()); n > 0; n--) { const q = K.RND() * 6.283, r = fr(0.3, 1.9); shard(f.x + sin(q) * r, h * fr(0.55, 1), f.z + cos(q) * r, sin(q) * fr(0, 1.1), fr(-0.8, 0.6), cos(q) * fr(0, 1.1), fr(0.7, 1.3), fr(0.06, 0.24), n % 3 ? SOIL : MOSS, SOIL, { g: -12 }); } if (K.RND() < dt * 9) { dust(f.x, low, f.z, 5, 2, 2); hiss(900, 200, 0.2, 0.12, { at: f }); } }
      if (cross(T.look)) { tone(92, 60, 0.7, 0.4, { at: f, type: 'sawtooth', lp: 380, a: 0.12 }); bell(392, 0.05, 0.1, f); }
      if (cross(T.name)) { name(s.full ? 2.1 : 1.6); tone(70, 34, 1.6, 0.8, { at: f, type: 'sawtooth', lp: 240, a: 0.2 }); hiss(420, 80, 1.4, 0.5, { at: f, a: 0.2 }); K.quake = max(K.quake, 0.24); buzz(80); }
    }
    function bow(s: Scene, dt: number) {
      const f = s.foe, T = G.bowOf(s.full), low = o.low(f.x, f.z);
      if (cross(T.kneel[0])) { o.banner('이끼거인이 무릎을 꿇었다', '승리', s.full ? 2.9 : 2.2); [392, 523.3, 659.3, 784, 1046.5].forEach((q, i) => bell(q, 0.1, 0.2 + i * 0.17)); groan(f, 1.2, 0.35); buzz(120); }
      const down = mix(T.kneel[0], T.kneel[1], 0.72); if (cross(down)) { heavy(f, 0.9); dust(f.x, low, f.z, 30, 1.8, 3.2); K.quake = max(K.quake, 0.26); }
      if (cross(T.sky)) for (let i = 0; i < 4; i++) tone([523, 659, 784, 1046][i], [523, 659, 784, 1046][i], 1.8, 0.03, { a: 0.4, type: 'triangle', w: i * 0.12 });
      if (cross(T.birds[0])) for (let i = 0; i < 5; i++) tone(fr(2100, 3200), fr(2600, 3700), 0.08, 0.04, { at: f, w: 0.2 + i * 0.22 });
      if (cross(T.push)) { groan(f, 1.6, 0.5); K.quake = max(K.quake, 0.16); }
      if (cross(T.clear[0])) { sliding = 0; speak(s); hiss(500, 90, 1.3, 0.6, { a: 0.1 }); tone(52, 34, 1.3, 0.6, { type: 'sawtooth', lp: 180, a: 0.1 }); K.quake = max(K.quake, 0.3); }
      if (s.full && s.t >= T.clear[0]) { const k = step(T.clear[0], T.clear[1], s.t); o.pass(k); if (k < 1 && K.RND() < dt * 26) { const g = K.RND() < 0.5 ? -1 : 1; dust(o.PASS.x + g * fr(1, 9), 0.3, o.PASS.z + fr(-2, 1), 6, 1.4, 3); } }
      if (cross(T.bloom)) { bell(1046, 0.05, 0); bell(1318, 0.05, 0.12); bell(1568, 0.05, 0.26); for (let i = some(26); i > 0; i--) { const q = K.RND() * 6.283, r = fr(0.4, 1.8); shard(f.x + sin(q) * r, fr(1.6, 3.6), f.z + cos(q) * r, sin(q) * 0.6, fr(0.3, 1.2), cos(q) * 0.6, fr(1.2, 2.4), fr(0.05, 0.11), PETAL, [1, 0.8, 0.4], { g: -0.6, d: 1 }); } }
    }

    /* ============================================================ 자세 ============================================================ */
    const face = (f: any) => {
      if (cur && cur.foe === f) { const t = cur.t; if (cur.kind === 'rise') { const T = G.riseOf(cur.full); return face0 + wrap(faceMe - face0) * step(T.up[0], T.up[1], t); }
        const T = G.bowOf(cur.full), a = face0 + wrap(faceMe - face0) * step(0.2, T.kneel[1], t); if (!cur.full) return a; const p = atan2(o.PASS.x - f.x, o.PASS.z - f.z); return a + wrap(p - a) * step(T.push - 1, T.push, t) * (1 - step(T.clear[1] - 0.1, T.bloom + 0.3, t)); }
      return f.rest !== undefined && o.field().rested === f ? f.rest : f.face;
    };
    /** run: 걸음의 위상, pace: 걷는 정도, rz: 비틀거림 */
    function pose(f: any, v: any, run: number, w: number, rz: number, stun: boolean): Shown {
      const T = clock, act = f.act, breath = sin(T * 2.2 + f.id) * 0.012, s1 = sin(run), field = o.field(), out: Shown = { dy: 0, rx: 0, rz, face: face(f), parts: STAND };
      if (cur && cur.foe === f) { const t = cur.t; out.rz = 0;
        if (cur.kind === 'rise') {
          const R = G.riseOf(cur.full), a = ease((t - R.hands) / 0.35), up = clamp((t - R.up[0]) / (R.up[1] - R.up[0])); let p = blend(blend(HEAP, PLANT, a), HEAVE, step(0, 0.55, up)); p = blend(p, STAND, step(0.5, 1, up)); const look = step(R.look, R.look + (cur.full ? 0.7 : 0.3), t), roar = max(0, sin(clamp((t - R.name) / 1.2) * PI));
          out.parts = p.map((q, i) => { const c = q.slice() as Part; if (i === 1) { c[4] += 0.9 * step(0.5, 1, up) * (1 - look); c[3] += 0.25 * step(0.5, 1, up) * (1 - look) - 0.4 * roar; } if (i === 2) c[5] -= 0.7 * roar; if (i === 3) c[5] += 0.7 * roar; if (i === 2 || i === 3) c[3] -= 0.3 * roar; return c; }); out.dy = up > 0 && up < 1 ? sin(T * 31) * 0.02 : breath * 2; return out;
        }
        const B = G.bowOf(cur.full), k = step(B.kneel[0], B.kneel[1], t); let p = blend(STAND, KNEEL, k); if (k <= 0) out.rz = sin(T * 5) * 0.03; if (cur.full) { p = blend(p, PUSH, step(B.push - 0.5, B.push + 0.1, t)); p = blend(p, SWEEP, step(B.clear[0], B.clear[1], t)); } out.parts = blend(p, SIT, step(B.bloom - 0.35, B.bloom + 0.7, t)); out.dy = breath * 2; return out;
      }
      if (field.rested === f) { out.rz = 0; out.parts = SIT.map((q, i) => i === 1 ? [q[0], q[1], q[2], q[3] + sin(T * 0.5) * 0.05, sin(T * 0.23) * 0.3, 0] : q) as Pose; out.dy = sin(T * 1.1) * 0.02; return out; }
      if (act === 'idle') { out.rz = 0; out.parts = HEAP; out.dy = sin(T * 0.9) * 0.015; return out; }
      /* 싸우는 동안. wind: 준비가 찬 만큼, set: 조준이 굳은 뒤에는 떨림이 멎고 자세가 멈춘다 */
      const mv = f.move, winding = act === 'windup', full = G.fullOf(f), wind = winding ? clamp(f.t / full) : 0, lock = G.lockOf(f), locked = winding && f.t >= lock, k = ease(lock > 0 ? f.t / lock : f.t / (full * 0.7));
      const slam = winding && mv === 'slam' ? k : 0, hit = act === 'rest' && mv === 'slam' ? max(0, 1 - f.t * 1.6) : 0, th = winding && mv === 'throw' ? k : 0, tossed = act === 'rest' && mv === 'throw' ? max(0, 1 - f.t * 2.2) : 0, ch = winding && mv === 'charge' ? k : act === 'dash' ? 1 : 0, still = locked || act === 'dash' ? 1 : 0;
      const roar = act === 'notice' ? max(0, sin(clamp((f.t - 1.1) / 1.2) * PI)) : 0, down = act === 'stun' ? min(1, f.t * 3, (f.stun - f.t) * 2) : 0, paw = ch && winding && !locked ? sin(f.t * 11) : 0, shake = winding && !locked ? sin(T * 34) * 0.03 * wind : 0;
      out.dy = Math.abs(s1) * 0.16 * w - 0.75 * down + breath * 3 - 0.35 * ch * (winding ? 1 : 0); out.rx = 0.42 * hit + (0.22 + 0.2 * still) * ch + 0.34 * down - 0.22 * slam - 0.18 * roar; out.rz += s1 * 0.05 * w + paw * 0.05; if (act === 'dash') out.dy += Math.abs(sin(run * 1.4)) * 0.2;
      const R: V3[] = [[shake, 0, 0], [0.3 * down - 0.4 * roar - out.rx * 0.6, 0, stun ? sin(T * 4) * 0.22 : 0], [-2.7 * slam - 1.35 * hit - s1 * 0.55 * w - (0.5 + 0.3 * still) * ch - 0.6 * down - 0.3 * roar + shake, 0, -0.12 - 0.7 * roar - 0.1 * slam - 0.35 * ch * still - 0.5 * th], [-2.7 * slam - 1.35 * hit - (2.6 + 0.45 * still) * th - 1.0 * tossed + s1 * 0.55 * w - (0.5 + 0.3 * still) * ch - 0.6 * down - 0.3 * roar + shake, 0, 0.12 + 0.7 * roar + 0.1 * slam + 0.35 * ch * still], [s1 * 0.6 * w - 0.7 * down - 0.28 * ch - max(0, paw) * 0.9, 0, 0], [-s1 * 0.6 * w - 0.7 * down - max(0, -paw) * 0.9, 0, 0]];
      out.parts = STAND.map((q, i) => [q[0], q[1], q[2], ...R[i]] as Part); return out;
    }
    /** 부위의 행렬이 정해진 뒤에: 몸에 앉은 새와 꽃, 웅크린 몸에 기댄 바위 */
    function dress(f: any, mats: any[], near: boolean) {
      mats.forEach((m, i) => parts[i].copy(m)); if (!near) { hide(); return; } const field = o.field(), idle = f.act === 'idle' && !(cur && cur.foe === f), rested = field.rested === f, inBow = !!cur && cur.kind === 'bow' && cur.foe === f, inRise = !!cur && cur.kind === 'rise' && cur.foe === f, B = inBow ? G.bowOf(cur!.full) : null, t = cur ? cur.t : 0;
      set.perch.forEach((id, i) => {
        const [k, x, y, z] = PERCH[i], late = i * 0.05; _p.set(x, y, z).applyMatrix4(parts[k]); let on = idle || rested && !inBow || inRise && flyT < 0 && t < 1, r = 0; const dir = i * 2.4 + 0.7;
        if (flyT >= 0 && !rested && !idle) { r = max(0, flyT - late); on = r < 3.2; } else if (B) { const at = mix(B.birds[0] + 0.5, B.birds[1], i / 7), a = clamp((t - at + 1.7) / 1.7); on = a > 0; r = (1 - a) * (1 - a) * 2.4; }
        const fly = r > 0.02, wing = set.fly[i], flap = sin(clock * 21 + i) * 0.75, peck = max(0, sin(clock * 0.9 + i * 2.1) - 0.85) * 4; o.vis(id, on && !fly); o.vis(wing, on && fly); if (!on) return; if (fly) _p.set(_p.x + sin(dir) * r * 7.5, _p.y + r * 3.4 + 0.25 * sin(r * 5), _p.z + cos(dir) * r * 7.5);
        _e.set(fly ? B ? 0 : -0.25 : peck, fly ? dir + (B ? PI : 0) : f.face + i * 1.7 + sin(clock * 0.31 + i) * 0.4, fly ? flap * 0.3 : 0, 'YXZ'); o.at(fly ? wing : id, _m.compose(_p, _q.setFromEuler(_e), fly ? _s.set(1.1 * cos(flap), 1, 1) : _s.setScalar(1.15)));
      });
      const had = o.beaten() && !(inBow && cur!.full) && !(rested && inBow); set.bloom.forEach((id, i) => {
        const [k, x, y, z, size] = BLOOMS[i], g = inBow && cur!.full ? ease((t - B!.bloom - i * 0.07) / 0.45) : had || rested ? 1 : 0; o.vis(id, g > 0.01); if (g <= 0.01) return; _p.set(x, y, z).applyMatrix4(parts[k]); _e.set(0.35 + 0.2 * sin(i * 3), f.face + i * 1.9, 0.25 * sin(i * 5), 'YXZ'); o.at(id, _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(1.7 * size * g * (1 + 0.04 * sin(clock * 1.7 + i)))));
      });
      const R = inRise ? G.riseOf(cur!.full) : null, roll = R ? step(R.up[0], mix(R.up[0], R.up[1], 0.7), t) : 0, a = f.rest0 ?? (f.rest0 = f.face); set.stones.forEach((id, i) => { const [side, on, size] = STONES[i], show = (idle || inRise) && roll < 1; o.vis(id, show); if (!show) return; const l = 1 + roll * 0.9, k = size * (1 - roll * roll); _p.set(f.x + (cos(a) * side + sin(a) * on) * l, o.low(f.x, f.z) + k * 0.45, f.z + (-sin(a) * side + cos(a) * on) * l); _e.set(roll * 3, i * 1.9, roll * 2); o.at(id, _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(max(0.01, k)))); });
    }
    function hide() { for (const id of [...set.perch, ...set.fly, ...set.bloom, ...set.stones]) o.vis(id, false); }

    /* ============================================================ 공격 예고 ============================================================ */
    /** 바닥: giant-rules.ts의 zones를 그대로 그린다. 겨누는 동안은 주황, 굳으면 붉고 또렷하다 */
    function warn(f: any, v: any) {
      if (f.act !== 'windup' && f.act !== 'dash') return; const full = G.fullOf(f), lock = G.lockOf(f), dash = f.act === 'dash', locked = dash || f.t >= lock, p = dash ? 1 : clamp(f.t / full), c = locked ? HOT : AMBER, a = locked ? 1 : 0.5 + 0.12 * sin(clock * 9);
      for (const q of G.zones(f)) { if (q.kind === 'disc') o.circle(q.x, q.z, q.r, f.move === 'throw' ? p * 0.3 : p, f.move === 'throw' ? a * 0.85 : a, c); else { o.lane(q.x, q.z, q.len, q.half, q.face, dash ? 1 : p, c, dash ? 0.45 : a, 1.25); if (q.ram) { const at = pads.find(b => hypot(b.x - q.ram!.x, b.z - q.ram!.z) < 0.6); if (at) { at.hit = true; at.t = max(at.t, 0.35); } else pads.push({ x: q.ram.x, z: q.ram.z, t: 0.35, hit: true }); } for (const b of pads) if (!q.ram || hypot(b.x - q.ram.x, b.z - q.ram.z) >= 0.6) b.hit = false; } }
      if (dash) return;
      if (f.move === 'throw' && v.hand) o.boulder(v.hand[0], v.hand[1], v.hand[2], 0.75 * ease(p * 1.6), locked ? 1 : clock);
      if (f.move === 'charge' && !locked) { const n = Math.floor(f.t * 11 / PI); if (n !== beat) { beat = n; dust(f.x, o.low(f.x, f.z), f.z, 8, 1.2, 2.4); tone(80 + n * 9, 38, 0.18, 0.42, { at: f }); hiss(500, 110, 0.14, 0.26, { at: f }); } }
    }
    /* 겨누기 시작하는 소리는 셋이 다르다. 내려치기: 낮게 솟는 소리, 던지기: 바위가 뜯기는 소리, 돌진: 발 구르는 소리(warn의 박자)와 짧은 콧김 */
    function onWindup(f: any) {
      beat = -1; const full = G.fullOf(f);
      if (f.move === 'slam') { tone(60, 150, full, 0.5, { at: f, a: full * 0.5, type: 'sawtooth', lp: 320 }); hiss(200, 800, full, 0.24, { at: f, a: full * 0.6 }); }
      else if (f.move === 'throw') { chips(f.x + cos(f.face) * 1.5, 0.3, f.z - sin(f.face) * 1.5, 12, 4); hiss(1500, 240, 0.3, 0.42, { at: f }); tone(120, 52, 0.3, 0.45, { at: f }); tone(70, 96, full * 0.8, 0.32, { at: f, a: 0.3, w: 0.2, type: 'sawtooth', lp: 260 }); }
      else { hiss(700, 240, 0.35, 0.34, { at: f, a: 0.05 }); near(f); if (!saved().ram) o.tell(lost ? '거인과 나 사이에 선돌을 두자. 들이받으면 크게 비틀거린다' : '돌진이 온다! 빛나는 선돌 뒤로 가자', 3); }
    }
    // 돌진을 준비하면 둘레의 서 있는 선돌이 빛난다. 처음 보는 돌진이거나 아직 부딪혀 본 적이 없을 때다. 길 끝에서 들이받을 선돌은 늘 빛난다 (warn)
    function near(f: any) { if (!f.cue || !f.cue.first && saved().ram) return; pads.length = 0; const all = o.pillars().filter((p: any) => p.state !== 'fall' && !(p.foot > 1) && p.h >= 1.6 && hypot(p.x - f.x, p.z - f.z) < 24).sort((a: any, b: any) => hypot(a.x - player.pos.x, a.z - player.pos.z) - hypot(b.x - player.pos.x, b.z - player.pos.z)).slice(0, 6); for (const p of all) pads.push({ x: p.x, z: p.z, t: G.fullOf(f) + 0.4, hit: false }); }
    // 조준이 굳었다: 딱 끊기는 소리와 짧은 고리. 여기서부터는 표시가 움직이지 않는다
    function onLock(f: any) { if (f.move === 'slam') return; tone(1500, 1500, 0.05, 0.16, { at: f, type: 'square' }); tone(740, 740, 0.12, 0.16, { at: f, type: 'square', w: 0.05 }); buzz(18); mark(3, f.x, f.z, 3.4, HOT, 0.28, (t: number) => ({ a: 1 - t, p: Math.sqrt(t) })); puff(f.x, 4.4, f.z, 1.6, HOT, 0.6, 0.25, 0.6); }
    /** 거인의 사건. 참이면 field-view.ts가 하던 것을 하지 않는다 */
    function on(e: any): boolean {
      const f = e.foe;
      if (e.type === 'notice') { sync(); if (!cur) return false; o.tell('땅이 울린다. 이끼 덮인 바위가 일어선다', 3); return true; }
      if (e.type === 'engage') { sync(); return true; }
      if (e.type === 'windup') { onWindup(f); return true; }
      if (e.type === 'lock') { onLock(f); return true; }
      if (e.type === 'stun') { lost = false; if (e.by === 'stone' && !saved().ram) keep({ ram: true }); return false; }
      if (e.type === 'dash') { lost = true; return false; }
      if (e.type === 'victory') { const first = !o.open(); sync(); if (first) o.unlock(!!cur); if (cur) return true; o.banner('이끼거인이 무릎을 꿇었다', '승리', 3.2); [392, 523.3, 659.3, 784, 1046.5].forEach((q, i) => bell(q, 0.1, 0.35 + i * 0.17)); speak({ full: first } as Scene); buzz(120); return true; }
      return e.type === 'rested';
    }

    /* ============================================================ 카메라 ============================================================ */
    type Shot = { x: number; y: number; z: number; tx: number; ty: number; tz: number };
    const between = (a: Shot, b: Shot, k: number): Shot => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), tx: mix(a.tx, b.tx, k), ty: mix(a.ty, b.ty, k), tz: mix(a.tz, b.tz, k) });
    /* 거인을 화면에 다 담는 거리와 높이. tall: 담을 키, wide: 담을 반너비, part: 화면 높이에서 거인이 차지할 몫, foot: 발밑에 남길 몫 */
    function shot(f: any, a: number, tall: number, half: number, part: number, foot: number, y: number): Shot {
      const v = tan(camera.fov * PI / 360), d = max(tall / part / 2 / v, half / (v * camera.aspect)), see = 2 * d * v, high = max(foot, camera.aspect < 1 ? (1 - tall / see) * 0.2 : foot), ty = see * (0.5 - high), g = o.low(f.x, f.z), ux = sin(a), uz = cos(a); // 세로 화면에서 남는 높이는 이름과 안내가 뜨는 위쪽에 더 준다
      const k = o.sight(f.x + ux * 2.2, 2.6, f.z + uz * 2.2, f.x + ux * d, y, f.z + uz * d, 0.35), l = 2.2 + (d - 2.2) * (k < 1 ? max(0.35, k * 0.96) : 1); return { x: f.x + ux * l, y: max(y, o.low(f.x + ux * l, f.z + uz * l) + 0.6), z: f.z + uz * l, tx: f.x, ty: g + ty, tz: f.z };
    }
    /** 본래의 카메라가 자리를 잡은 뒤에 불린다. 장면이 아니면 아무것도 하지 않는다. sx·sy·sz: 흔들림 */
    function look(sx: number, sy: number, sz: number, tilt: number) {
      sync(); const s = cur; if (!s || !from) return; const f = s.foe, t = s.t, c = camera, lie = c.aspect >= 1, back = s.kind === 'rise' ? G.riseOf(s.full).back : G.bowOf(s.full).back; let q: Shot;
      if (s.kind === 'rise') { const T = G.riseOf(s.full), k = step(T.up[0] - 0.4, T.up[1], t), a = faceMe + 0.42 - 0.12 * clamp(t / s.len); q = between(shot(f, a, 3.6, 3.7, lie ? 0.5 : 0.42, 0.12, 1.15), shot(f, a, 5.7, 3.5, lie ? 0.56 : 0.5, 0.07, 1.7), k); }
      else {
        const T = G.bowOf(s.full), a = f.rest + 0.4 - 0.1 * clamp(t / s.len); q = between(shot(f, a, 5.4, 3.4, lie ? 0.56 : 0.5, 0.08, 2), shot(f, a, 4.4, 3.2, lie ? 0.62 : 0.5, 0.1, 2.1), step(T.kneel[0], T.kneel[1], t));
        if (s.full) { const p = o.PASS, dx = p.x - f.x, dz = p.z - f.z, l = max(1, hypot(dx, dz)), ux = dx / l, uz = dz / l, side = lie ? 5.5 : 3.6, d = lie ? 9 : 11, w: Shot = { x: f.x - ux * d + uz * side, y: lie ? 4.6 : 6.4, z: f.z - uz * d - ux * side, tx: mix(f.x, p.x, 0.62), ty: 2.2, tz: mix(f.z, p.z, 0.62) }; if (t > T.push - 0.35 && t < T.clear[1] - 0.05) q = w; } // 뒤로 도는 길이 길어 휙 돌지 않고 장면을 자른다
      }
      const yaw = atan2(q.x - q.tx, q.z - q.tz), pitch = atan2(q.ty - q.y, hypot(q.tx - q.x, q.tz - q.z)), p = c.position, away = step(back, s.len, t), into = step(0, s.full ? 0.9 : 0.35, t) * (1 - away), base = t < back ? from : { x: p.x, y: p.y, z: p.z, yaw: player.yaw, pitch: player.pitch };
      const turn = base.yaw + wrap(yaw - base.yaw) * into; p.set(mix(base.x, q.x, into) + (t < back ? sx : 0), mix(base.y, q.y, into) + (t < back ? sy : 0), mix(base.z, q.z, into) + (t < back ? sz : 0)); c.rotation.set(mix(base.pitch, pitch, into), turn, tilt); o.veil(p.x, p.y, p.z);
    }
    /** 장면이 끝나면 주인공이 볼 쪽: 거인의 가슴 */
    function aim() { const s = cur; if (!s) return null; const f = s.foe, dx = f.x - player.pos.x, dz = f.z - player.pos.z; return { yaw: atan2(-dx, -dz), pitch: clamp(atan2(2.4 - 1.35, hypot(dx, dz)) * 0.5, 0, 0.2) }; }
    return { sync, frame, pose, dress, hide, warn, on, look, aim, off, seen: () => !!saved().seen, note: (f: any) => f.act === 'windup' ? NAME[f.move] : '', get scene() { return cur; }, get quiet() { return quiet; }, get clear() { return clear; }, get pads() { return pads; } };
  }
  return { make, KEY, STAND, HEAP, SIT, PERCH, BLOOMS, STONES };
})();
export default GiantView;
