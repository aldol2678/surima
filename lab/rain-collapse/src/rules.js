'use strict';
/* 비와 무너뜨리기 시험장의 규칙. 화면(DOM·three.js)을 모른다. Node의 봇·시험과 페이지가 같은 코드를 쓴다.
   길이는 m, 시간은 초, 각도는 라디안, 북쪽(적이 오는 쪽)이 -z다. 한 걸음은 1/60초로 고정이고, 난수는 씨앗으로만 만든다.

   기둥은 세 단계로 움직인다.
     서 있음  기울기 벡터 (tx, tz)를 갖는다. 땅이 무르면 기운 쪽으로 점점 빨리 더 기운다. 등 떠밀기는 이 벡터를 겨눈 쪽으로 옮긴다
     넘어감  평형을 잃으면 밑변 모서리를 축으로 도는 막대로 셈한다 (처음은 느리고 끝이 빠르다)
     잔해    땅에 닿으면 토막 여섯을 그 순간의 속도 그대로 Rust 코어(house.wasm)에 넘긴다. 코어는 고치지 않았다
   지켜야 하는 약속: 바닥에 0.6초 넘게 같은 쪽으로 보인 기둥만 넘어간다. 그래서 미리 보기(pre)를 화면이 아니라 여기서 정한다. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RainRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DT = 1 / 60, G = 16.5, DEG = Math.PI / 180, TAU = Math.PI * 2; // G는 코어의 중력과 같다
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const turn = (ax, az, bx, bz) => Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); // 두 방향 사이의 각

  const FIELD = { half: 20, cell: 2, n: 20, edge: 18.6 };
  const START = { x: 0, z: 11.5, yaw: 0 };
  const HERO = { hp: 100, r: 0.35, speed: 5.2, castSpeed: 0.55, mana: 100, regen: 4, hurtRest: 0.35 };

  const SPELLS = {
    rain: { name: '소나기', mana: 20, cast: 1.2, rest: 25, range: 24, r: 9, last: 12, lead: 1 }, // lead: 하늘이 먼저 어두워지고 이만큼 뒤에 땅이 젖는다
    pillar: { name: '돌기둥 세우기', mana: 8, cast: 0.6, rest: 4, range: 17, damage: 24, h: 4.6, w: 0.6, last: 20, max: 3 },
    push: { name: '등 떠밀기', mana: 5, cast: 0.25, rest: 3, range: 24 },
    rock: { name: '바위 던지기', mana: 14, cast: 1.15, rest: 0, range: 40, damage: 76, speed: 26, drop: 9, r: 0.35 },
  };
  const WET = { full: 1000, up: 100, down: 18, every: 0.25, mudFoe: 0.6, mudHero: 0.85 }; // 칸의 젖음은 0~1000의 정수. 0.25초마다 고친다. 마르면 정확히 0이 된다. mud: 진창에서 걷는 빠르기
  const TOPPLE = {
    show: 0.6,          // 넘어가기 전에 방향이 보여야 하는 시간
    steady: 8 * DEG,    // 보이는 방향이 이보다 돌면 처음부터 다시 센다
    limit: 0.8,         // 평형을 잃는 각 = 실제 균형각 atan(폭/높이)의 이 비율
    creep: 1 * DEG, grow: 0.22, // 무른 땅에서 기우는 빠르기 (초당): creep + grow × 지금 기울기
    kick: 2.6 * DEG, least: 5 * DEG, // 마른 땅에서 등 떠밀기가 더하는 기울기와 적어도 이만큼. 무른 땅이면 한 번에 넘어갈 각까지 민다
    hit: 16, floor: 70, // 덮친 피해 = hit × 닿는 곳의 속도, 적어도 floor (떼 한 마리는 깔리면 죽는다)
    shock: 40, wide: 1.1, // 땅에 닿는 순간 옆으로 튀는 돌과 흙: 피해와 폭
    lie: 7, sink: 1.2,  // 잔해가 남는 시간과 땅에 묻히는 시간
    drum: 1.4,          // 토막 하나의 무게 (코어의 깔림 피해에 쓰인다)
  };
  const KINDS = {
    imp: { name: '떼', hp: 70, speed: 2.7, r: 0.4, h: 1.0, bite: 8, size: 1.15 },
    brute: { name: '큰 놈', hp: 300, speed: 1.75, r: 0.8, h: 2.0, bite: 18, size: 2.1 },
  };
  const BITE = { reach: 0.85, windup: 0.55, rest: 1.0 };
  const WAVES = [
    { at: 3, foes: [['imp', -1.5], ['imp', 0], ['imp', 1.5], ['imp', -0.8, -1.4], ['imp', 0.9, -1.4]] },
    { at: 27, foes: [['imp', -9], ['imp', -7.6], ['imp', -8.3, -1.4], ['brute', 1], ['imp', 7.6], ['imp', 9], ['imp', 8.3, -1.4]] },
    { at: 53, foes: [['brute', -4], ['brute', 4], ['imp', -1.5], ['imp', 0], ['imp', 1.5], ['imp', -8], ['imp', 8], ['imp', -6.8, -1.2], ['imp', 6.8, -1.2]] },
  ];
  const ROUND = 120; // 이 시간이 지나면 끝난다
  // 선돌 [x, z, 높이, 반폭, 처음 기운 쪽(도, 0 = 북쪽, 시계 방향), 기우는 빠르기(깊이 묻힌 것은 느리다)]
  const STONES = [
    [-4.6, 5, 5.8, 0.7, 60, 0.45], [4.6, 5, 5.6, 0.7, 300, 0.6], [-4.6, 0, 6, 0.72, 20, 0.85], [4.6, 0, 6, 0.72, 350, 0.5], [-4.6, -5, 5.8, 0.7, 95, 0.55], [4.6, -5, 5.8, 0.7, 250, 0.9], [-4.6, -10, 6.2, 0.74, 170, 0.7], [4.6, -10, 5.6, 0.7, 200, 0.5],
    [-11, -3, 6.8, 0.8, 45, 0.6], [11, -3, 6.8, 0.8, 315, 0.75],
  ];
  const WALLS = [[0, -7.5, 3, 0], [-9.6, 4.5, 4, 0], [9.6, 4.5, 4, 0]]; // [가운데 x, z, 벽돌 수, 0 = x축으로 놓임]
  const DRUMS = 6, MAXP = STONES.length + SPELLS.pillar.max, BRICK = [0.5, 0.28, 0.32];
  const NAV = { cell: 0.5, every: 0.45, far: 1e8, n: Math.ceil(FIELD.edge * 4) }; // 적의 거리 지도
  const WALL0 = MAXP * DRUMS, PIECES = WALL0 + WALLS.reduce((n, w) => n + w[2] * 2, 0);

  const lcg = (seed) => { let s = (seed ^ 0x9e3779b9) >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  /** 기울기 벡터(방향 × 각)를 자세(쿼터니언 xyzw)로 */
  const tiltQuat = (tx, tz) => { const a = Math.hypot(tx, tz); if (a < 1e-9) return [0, 0, 0, 1]; const s = Math.sin(a / 2) / a; return [tz * s, 0, -tx * s, Math.cos(a / 2)]; };

  class Sim {
    /** core: HouseWasmCore.makeFacade(...). opt.foes === false면 적이 오지 않는다 (측정·시험 장면) */
    constructor(core, seed = 1, opt = {}) {
      this.core = core; this.seed = seed; this.opt = opt; this.rnd = lcg(seed); this.t = 0; this.tick = 0; this.events = []; this.phase = 'play'; this.endT = 0;
      this.hero = { x: START.x, z: START.z, px: START.x, pz: START.z, hp: HERO.hp, mana: HERO.mana, hurt: 9, cast: null, rest: { rain: 0, pillar: 0, push: 0, rock: 0 }, vx: 0, vz: 0 };
      this.input = { mx: 0, mz: 0 }; this.aim = { x: 0, y: 0, z: 0, dx: 0, dz: -1 };
      this.wet = new Int16Array(FIELD.n * FIELD.n); this.wetT = 0; this.rains = []; this.rocks = []; this.foes = []; this.nav = new Map(); this.navQ = Array.from({ length: 16 }, () => []); this.navT = -1; this.nextFoe = 1; this.wave = 0;
      this.stat = { mana: { rain: 0, pillar: 0, push: 0, rock: 0 }, casts: { rain: 0, pillar: 0, push: 0, rock: 0 }, dealt: { topple: 0, shock: 0, rubble: 0, rise: 0, rock: 0 }, raw: { topple: 0, shock: 0, rubble: 0, rise: 0, rock: 0 }, kills: { terrain: 0, direct: 0 }, falls: 0, chains: 0, best: 0, taken: 0 };
      this.log = []; // 넘어간 기둥마다: 0.6초 전에 보인 쪽과 실제로 넘어간 쪽 (시험이 읽는다)
      this.pose = new Float64Array(PIECES * 7); this.live = new Uint8Array(PIECES); // live: 0 없음, 1 서 있음(기둥이 자리를 정함), 2 잔해(코어가 자리를 정함), 3 묻히는 중
      core.init(); core.clearPieces(); core.setDurability(false); core.setWalls([]);
      for (let i = 0; i < PIECES; i++) this.stash(i);
      this.pillars = STONES.map(([x, z, h, w, deg, ease], i) => this.newPillar(i, 'stone', x, z, h, w, Math.sin(deg * DEG) * 1.2 * DEG, -Math.cos(deg * DEG) * 1.2 * DEG, ease));
      for (let i = STONES.length; i < MAXP; i++) this.pillars.push({ id: i, state: 'none' });
      this.walls = []; let k = WALL0;
      for (const [x, z, n] of WALLS) for (let c = 0; c < n; c++) for (let r = 0; r < 2; r++) { const b = { i: k++, x: x + (c - (n - 1) / 2) * 1.02 + (r ? 0.12 : 0), y: BRICK[1] + r * BRICK[1] * 2, z, up: true, r }; this.walls.push(b); this.put(b.i, b.x, b.y, b.z, 0, 0, 0, 1, BRICK, 1); this.live[b.i] = 1; }
      this.home = this.groundHash();
    }

    /* ---------------- 코어의 조각 ---------------- */
    put(i, x, y, z, qx, qy, qz, qw, half, mass) {
      const o = i * 7, P = this.pose; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = qx; P[o + 4] = qy; P[o + 5] = qz; P[o + 6] = qw;
      this.core.setPiece(i, [x, y, z, qx, qy, qz, qw, half[0], half[1], half[2], mass, 1, 1, 1, x, y, z, qx, qy, qz, qw, 0, 0, 0, 0, 0, 0]);
    }
    stash(i) { this.live[i] = 0; this.put(i, 400 + (i % 16) * 4, 1, 400 + (i >> 4) * 4, 0, 0, 0, 1, [0.5, 0.5, 0.5], 1); }

    newPillar(id, kind, x, z, h, w, tx, tz, ease = 1.3) {
      const p = { id, kind, ease, state: 'stand', x, z, h, w, tx, tz, bx: tx, bz: tz, ptx: tx, ptz: tz, vx: 0, vz: 0, push: null, ang: 0, om: 0, hx: 0, hz: 0, rx: 0, rz: 0, up: 1, sink: 0, crack: 0, soft: 0, born: this.t, limit: TOPPLE.limit * Math.atan(2 * w / h), next: null, hits: null, t: 0,
        pre: { on: false, x: 0, z: -1, age: 0, sx: 0, sz: 0, own: true, from: -1, sure: 0 }, hist: [] };
      this.pose6(p); for (let k = 0; k < DRUMS; k++) this.live[id * DRUMS + k] = 1;
      return p;
    }
    /** 토막 여섯을 지금 기울기에 맞춰 놓는다. 밑변 모서리를 축으로 돈다: 똑바로 서면 제자리, 누우면 옆면이 땅에 닿는다 */
    pose6(p) {
      const a = Math.hypot(p.tx, p.tz), dx = a > 1e-9 ? p.tx / a : 0, dz = a > 1e-9 ? p.tz / a : 0, s = Math.sin(a), c = Math.cos(a), [qx, qy, qz, qw] = tiltQuat(p.tx, p.tz);
      const hd = p.h / DRUMS / 2, bx = p.x + p.w * (1 - c) * dx, bz = p.z + p.w * (1 - c) * dz, by = p.w * s - p.sink - (1 - p.up) * (p.h + 0.2), half = [p.w, hd, p.w];
      for (let k = 0; k < DRUMS; k++) { const l = hd * (2 * k + 1); this.put(p.id * DRUMS + k, bx + dx * s * l, by + c * l, bz + dz * s * l, qx, qy, qz, qw, half, TOPPLE.drum); }
    }

    /* ---------------- 땅 ---------------- */
    wetAt(x, z) { // 칸 가운데 사이를 잇는다. 0~1
      const n = FIELD.n, u = clamp((x + FIELD.half) / FIELD.cell - 0.5, 0, n - 1.001), v = clamp((z + FIELD.half) / FIELD.cell - 0.5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, W = this.wet, k = j * n + i;
      return ((W[k] * (1 - a) + W[k + 1] * a) * (1 - b) + (W[k + n] * (1 - a) + W[k + n + 1] * a) * b) / WET.full;
    }
    softAt(x, z) { return smooth(0.35, 0.8, this.wetAt(x, z)); }
    stepGround() {
      for (const r of this.rains) r.t += DT;
      this.rains = this.rains.filter(r => r.t < r.lead + r.last || (this.say('rainEnd', { x: r.x, z: r.z }), false));
      this.wetT += DT; if (this.wetT < WET.every - 1e-9) return; this.wetT = 0;
      const n = FIELD.n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * FIELD.cell - FIELD.half, z = (j + 0.5) * FIELD.cell - FIELD.half, k = j * n + i;
        const on = this.rains.some(r => r.t >= r.lead && (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r);
        this.wet[k] = on ? Math.min(WET.full, this.wet[k] + WET.up) : Math.max(0, this.wet[k] - WET.down);
      }
    }
    /** 땅 상태 전체의 해시: 칸마다의 젖음, 거기서 나온 무르기, 남은 비구름 */
    groundHash() {
      let h = 0x811c9dc5, g = 0x9e3779b9; const add = (v) => { h = Math.imul(h ^ v, 0x01000193); g = Math.imul(g ^ v ^ (h >>> 15), 0x85ebca6b); g ^= g >>> 13; };
      for (const w of this.wet) add(w);
      for (let z = -19; z <= 19; z += 2) for (let x = -19; x <= 19; x += 2) add(Math.round(this.softAt(x, z) * 1e6));
      add(this.rains.length); return (h >>> 0).toString(16).padStart(8, '0') + (g >>> 0).toString(16).padStart(8, '0');
    }

    /* ---------------- 기둥 ---------------- */
    say(type, o) { this.events.push({ type, ...o }); }
    /** a가 (hx, hz)로 넘어가면 처음 부딪힐 기둥 */
    meets(a, hx, hz) {
      let best = null, at = 1e9;
      for (const b of this.pillars) {
        if (b === a || (b.state !== 'stand' && b.state !== 'fall') || b.up < 1) continue;
        const dx = b.x - a.x, dz = b.z - a.z, s = dx * hx + dz * hz, l = Math.abs(dx * hz - dz * hx);
        if (s > 0.2 && l < (a.w + b.w) * 0.92 && s - a.w - b.w < a.h * 0.97 && s < at) { at = s; best = b; }
      }
      return best;
    }
    /** 바닥에 보여 줄 방향을 정한다. 화면은 이 값을 그대로 그린다 */
    previews() {
      const want = new Map(), live = this.pillars.filter(p => p.state === 'stand' && p.up >= 1);
      for (const p of live) {
        const a = Math.hypot(p.tx, p.tz), on = p.push || (a > 1e-4 && (p.soft > 0.12 || a >= p.limit * 0.62)); if (!on) continue; // 곧게 선 기둥은 아직 넘어갈 쪽이 없다
        const x = p.push ? p.push.x : p.tx / (a || 1), z = p.push ? p.push.z : p.tz / (a || 1);
        want.set(p, { x, z, own: true, from: -1, sure: clamp(a / p.limit, 0, 1) });
      }
      // 연쇄: 넘어가는 기둥이 먼저, 그다음 많이 기운 기둥부터
      const lead = this.pillars.filter(p => p.state === 'fall' || want.has(p)).sort((a, b) => (b.state === 'fall') - (a.state === 'fall') || (want.get(b)?.sure || 0) - (want.get(a)?.sure || 0) || a.id - b.id);
      for (const first of lead) {
        let a = first, w = a.state === 'fall' ? { x: a.hx, z: a.hz, sure: 2 } : want.get(a); if (!w.own && a.state !== 'fall') continue;
        for (let k = 0; k < 6; k++) {
          const b = this.meets(a, w.x, w.z); if (!b || b.state !== 'stand') break;
          const old = want.get(b); if (old && (old.sure >= w.sure || old.from === a.id)) break;
          want.set(b, w = { x: w.x, z: w.z, own: false, from: a.id, sure: w.sure * 0.999 }); a = b;
        }
      }
      for (const p of live) {
        const q = p.pre, w = want.get(p); if (!w) { q.on = false; q.age = 0; continue; }
        if (!q.on || turn(q.sx, q.sz, w.x, w.z) > TOPPLE.steady) { q.age = 0; q.sx = w.x; q.sz = w.z; } else q.age += DT;
        q.on = true; q.x = w.x; q.z = w.z; q.own = w.own; q.from = w.from; q.sure = Math.min(1, w.sure);
      }
      for (const p of live) { p.hist.push(p.pre.on ? [this.t, p.pre.x, p.pre.z] : [this.t, 0, 0]); if (p.hist.length > 90) p.hist.shift(); }
    }
    stand(p) {
      p.ptx = p.tx; p.ptz = p.tz;
      if (p.up < 1) { p.up = Math.min(1, p.up + DT / 0.35); if (p.up === 1) this.say('risen', { x: p.x, z: p.z }); return this.pose6(p); }
      p.soft = Math.max(this.softAt(p.x, p.z), 0); const a = Math.hypot(p.tx, p.tz), was = p.tx + p.tz * 7 + p.sink * 3;
      if (p.push) { // 바람에 떠밀리는 중: 목표 기울기까지 무겁게 돌아간다
        const q = p.push, k = 30, d = 2 * Math.sqrt(k) * 0.9; q.t += DT;
        p.vx += ((q.x * q.a - p.tx) * k - p.vx * d) * DT; p.vz += ((q.z * q.a - p.tz) * k - p.vz * d) * DT; p.tx += p.vx * DT; p.tz += p.vz * DT;
        if (q.t > 0.6 && Math.hypot(q.x * q.a - p.tx, q.z * q.a - p.tz) < 0.35 * DEG) { p.push = null; p.vx = p.vz = 0; }
      } else if (p.soft > 0 && a < p.limit) {
        const v = p.soft * (TOPPLE.creep + TOPPLE.grow * a) * p.ease * DT, k = a > 1e-6 ? v / a : 0; p.tx += p.tx * k; p.tz += p.tz * k;
      }
      const b = Math.hypot(p.tx, p.tz); p.sink += (0.16 * p.soft * smooth(0.02, p.limit, b) - p.sink) * Math.min(1, DT * 2) * (p.soft > 0.05 ? 1 : 0);
      p.crack = Math.max(p.crack, smooth(0.25, 1, b / p.limit)); p.next = p.pre.on && p.pre.own ? this.meets(p, p.pre.x, p.pre.z) : null;
      // 평형을 잃는다. 같은 쪽으로 0.6초 넘게 보이지 않았으면 끝에 걸려 버틴다
      if (b >= p.limit * 0.999 && p.pre.on && p.pre.own && p.pre.age >= TOPPLE.show && turn(p.tx, p.tz, p.pre.x, p.pre.z) < 4 * DEG) return this.fall(p, p.tx / b, p.tz / b, 0.12, null);
      if (p.kind === 'raised' && this.t - p.born > SPELLS.pillar.last && !p.pre.on) return this.breakUp(p, 0, 'old');
      if (Math.abs(p.tx + p.tz * 7 + p.sink * 3 - was) > 1e-9) this.pose6(p);
    }
    fall(p, hx, hz, om, by) {
      const a = p.tx * hx + p.tz * hz; p.state = 'fall'; p.hx = hx; p.hz = hz; p.ang = Math.max(0, a); p.rx = p.tx - hx * p.ang; p.rz = p.tz - hz * p.ang; p.om = om; p.hits = new Set(); p.t = 0; p.next = this.meets(p, hx, hz); p.crack = 1; p.dealt = 0; p.by = by ? by.id : -1;
      const old = p.hist.find(h => h[0] >= this.t - TOPPLE.show - DT * 0.5), seen = old && (old[1] || old[2]) ? [old[1], old[2]] : null;
      p.entry = { t: this.t, id: p.id, kind: p.kind, chain: !!by, shown: seen, x: p.x, z: p.z, hx, hz }; this.log.push(p.entry); this.stat.falls++; if (by) this.stat.chains++;
      this.say('fall', { id: p.id, x: p.x, z: p.z, hx, hz, h: p.h, chain: !!by });
    }
    /** 앞 기둥 b에 기대어 있을 때 a가 더 넘어갈 수 있는 각 */
    lean(a, b) {
      const d = (b.x - a.x) * a.hx + (b.z - a.z) * a.hz - a.w - b.w * 0.8, bt = b.state === 'stand' ? Math.max(0, b.tx * a.hx + b.tz * a.hz) : b.ang;
      const tip = bt + Math.asin(clamp(d * Math.cos(bt) / a.h, -1, 1)), top = Math.atan2(d + b.h * Math.sin(bt), b.h * Math.cos(bt));
      return a.h * Math.cos(tip) <= b.h * Math.cos(bt) ? tip : Math.max(tip, top);
    }
    topple(p) {
      p.ptx = p.tx; p.ptz = p.tz; p.t += DT;
      const eff = Math.max(0.03, p.ang - p.limit * 0.55); p.om += 1.5 * G / p.h * Math.sin(Math.min(eff, Math.PI / 2)) * DT; p.ang += p.om * DT;
      const b = p.next; let end = 88.5 * DEG;
      if (b) {
        if (b.state === 'stand' || b.state === 'fall') {
          const most = this.lean(p, b);
          if (b.state === 'stand' && p.ang >= most) {
            this.say('clash', { x: b.x, z: b.z, y: Math.min(b.h, p.h * Math.cos(p.ang)), speed: p.om * p.h });
            if (b.pre.on && b.pre.age >= TOPPLE.show && turn(b.pre.x, b.pre.z, p.hx, p.hz) < 10 * DEG) { const m = p.h / (p.h + b.h); this.fall(b, p.hx, p.hz, Math.max(0.35, p.om * m * 0.75), p); p.om *= 0.62; }
            else { p.ang = most; return this.breakUp(p, p.om, 'clash'); } // 미리 보이지 않은 기둥은 넘어가지 않는다. 부딪힌 쪽이 부서진다
          }
          if (b.state === 'fall' && p.ang > most) { p.ang = most; p.om = Math.min(p.om, Math.max(b.om, 0.2)); }
        }
        if (b.state !== 'stand') { const d = (b.x - p.x) * p.hx + (b.z - p.z) * p.hz; if (d < p.h) end = Math.min(end, Math.atan2(d, b.w * 1.7)); } // 먼저 누운 기둥의 밑동에 걸친다
      }
      const k = Math.exp(-DT * 9); p.rx *= k; p.rz *= k; p.sink = Math.min(p.sink, 0.16 * (1 - smooth(0.2, 1, p.ang)));
      if (p.ang > end) p.ang = end;
      p.tx = p.hx * p.ang + p.rx; p.tz = p.hz * p.ang + p.rz;
      this.sweep(p); this.pose6(p);
      if (p.ang >= end) this.breakUp(p, p.om, 'land');
    }
    /** 넘어가는 옆면이 닿은 적과 주인공. 멀리 닿을수록 빠르고 아프다 */
    sweep(p) {
      const s = Math.sin(p.ang), c = Math.cos(p.ang), touch = (o, r, h) => {
        const dx = o.x - p.x, dz = o.z - p.z, along = dx * p.hx + dz * p.hz - p.w, side = Math.abs(dx * p.hz - dz * p.hx);
        if (side > p.w + r * 0.8 || along < -p.w || along - r * 0.7 > p.h * s) return -1;
        const l = clamp(along / Math.max(0.05, s), 0, p.h); return l * c <= h ? l : -1;
      };
      for (const f of this.foes) {
        if (f.dead || p.hits.has(f.id)) continue; const K = KINDS[f.kind], l = touch(f, K.r, K.h); if (l < 0 || p.ang < 35 * DEG) continue;
        p.hits.add(f.id); f.shield = 0.6; const got = this.hurt(f, Math.max(TOPPLE.floor, TOPPLE.hit * p.om * l), 'topple', p.hx * 2, p.hz * 2); p.dealt += got;
      }
      if (!p.hits.has(0)) { const l = touch(this.hero, HERO.r, 1.7); if (l >= 0 && p.ang > 35 * DEG) { p.hits.add(0); this.harm(12); } }
    }
    breakUp(p, om, why) {
      const ids = Array.from({ length: DRUMS }, (_, k) => p.id * DRUMS + k), hx = p.hx, hz = p.hz, fell = p.state === 'fall';
      this.pose6(p);
      const W = [hz * om, 0, -hx * om], P = this.pose, mid = [0, 1, 2].map(j => ids.reduce((n, i) => n + P[i * 7 + j], 0) / DRUMS), r = [mid[0] - p.x - hx * p.w, mid[1], mid[2] - p.z - hz * p.w];
      const V = [W[1] * r[2] - W[2] * r[1], W[2] * r[0] - W[0] * r[2], W[0] * r[1] - W[1] * r[0]];
      const hd = p.h / DRUMS / 2, box = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * p.w, y * hd, z * p.w]))); for (const i of ids) this.core.setHull(i, box); // 구르다 땅에 파묻혀 보이지 않게
      const id = this.core.newChunk(ids, [[mid[0], 0, mid[2]]], null, V, W); this.core.releaseChunk(id, DRUMS, why === 'old' ? 1.6 : 1.1, this.rnd);
      for (const i of ids) this.live[i] = 2;
      p.state = 'rubble'; p.t = 0; p.pre.on = false; p.push = null;
      if (fell) {
        // 실제로 넘어간 쪽: 규칙의 값이 아니라 놓인 토막들의 자리에서 잰다
        const E = p.entry; E.why = why; E.ang = p.ang; E.fell = [mid[0] - p.x, mid[2] - p.z]; E.dealt = p.dealt; E.hits = p.hits.size - (p.hits.has(0) ? 1 : 0); this.stat.best = Math.max(this.stat.best, E.hits);
        const speed = om * p.h; for (const b of this.walls) { if (!b.up) continue; const dx = b.x - p.x, dz = b.z - p.z, s = dx * hx + dz * hz, l = Math.abs(dx * hz - dz * hx); if (s > 0 && s < p.h + p.w && l < p.w + 0.45) this.knock(b, hx * 2 + (dx - hx * s) * 3, hz * 2 + (dz - hz * s) * 3); }
        if (why === 'land') for (const f of this.foes) { // 바로 옆에 있던 적은 튀어 오른 돌에 맞고 밀려난다
          if (f.dead || p.hits.has(f.id)) continue; const K = KINDS[f.kind], dx = f.x - p.x, dz = f.z - p.z, s = dx * hx + dz * hz, l = dx * hz - dz * hx, k = Math.sign(l) || 1; if (s < 0.5 || s > p.h + p.w + 1 || Math.abs(l) > p.w + K.r + TOPPLE.wide) continue;
          f.shield = 0.6; this.hurt(f, TOPPLE.shock, 'shock', hz * k * 5, -hx * k * 5); if (f.kind === 'imp') f.vy = 3.5;
        }
        this.say(why === 'clash' ? 'smash' : 'land', { id: p.id, x: p.x, z: p.z, hx, hz, h: p.h, w: p.w, speed, hits: E.hits, dealt: p.dealt });
      } else this.say('crumble', { id: p.id, x: p.x, z: p.z, h: p.h });
    }
    knock(b, vx, vz) { b.up = false; this.live[b.i] = 2; b.t = 0; this.core.disturb(b.i); this.core.impulse(b.i, vx + (this.rnd() - 0.5) * 2, 1.5 + this.rnd() * 2, vz + (this.rnd() - 0.5) * 2); this.say('brick', { x: b.x, y: b.y, z: b.z });
      if (!b.r) { const o = this.walls.find(o => o.r && o.up && o.i === b.i + 1); if (o) this.knock(o, vx * 0.6, vz * 0.6); } // 받치던 벽돌이 빠지면 위 벽돌도 떨어진다
    }
    /** 다 굴러간 잔해를 묻는다 */
    fade(o, ids) {
      o.t += DT; const T = TOPPLE;
      if (o.t >= T.lie && o.t - DT < T.lie) for (const i of ids) { const k = i * 7, P = this.pose; this.live[i] = 3; this.put(i, P[k], P[k + 1], P[k + 2], P[k + 3], P[k + 4], P[k + 5], P[k + 6], [0.02, 0.02, 0.02], 1); }
      if (o.t < T.lie + T.sink) return false; for (const i of ids) this.stash(i); return true;
    }

    /* ---------------- 피해 ---------------- */
    hurt(f, damage, from, kx, kz) {
      if (f.dead) return 0; const got = Math.min(f.hp, damage), S = this.stat; f.hp -= damage; S.dealt[from] += got; S.raw[from] += damage; f.kx = kx || 0; f.kz = kz || 0; f.hit = 0;
      const heavy = damage >= 24; if (heavy) { f.act = 'stun'; f.t = 0; f.stun = from === 'rock' ? 0.7 : 1.3; }
      f.dead = f.hp <= 0; if (f.dead) S.kills[from === 'rock' ? 'direct' : 'terrain']++;
      this.say('hurt', { id: f.id, kind: f.kind, x: f.x, z: f.z, y: KINDS[f.kind].h, damage: Math.round(damage), dead: f.dead, from, kx: f.kx, kz: f.kz }); return got;
    }
    harm(n) { const h = this.hero; if (h.hurt < HERO.hurtRest || this.phase !== 'play') return; h.hurt = 0; h.hp = Math.max(0, h.hp - n); this.stat.taken += n; this.say('harm', { n }); if (h.hp <= 0) this.finish('lost'); }
    finish(how) { this.phase = how; this.endT = 0; this.say('end', { how }); }

    /* ---------------- 마법 ---------------- */
    /** 등 떠밀기가 고를 기둥과 방향. aim.pillar가 있으면 그 기둥을 바라보는 쪽으로, 없으면 겨눈 땅 쪽으로 넘길 기둥을 찾는다 */
    pushTarget(aim) {
      const can = (p) => p.state === 'stand' && p.up >= 1 && (p.soft > 0.12 || Math.hypot(p.tx, p.tz) > 2.4 * DEG) && (p.x - this.hero.x) ** 2 + (p.z - this.hero.z) ** 2 < SPELLS.push.range ** 2;
      const q = aim.pillar >= 0 ? this.pillars[aim.pillar] : null; if (q && can(q)) return { p: q, x: aim.dx, z: aim.dz };
      let best = null, low = 1e9;
      for (const p of this.pillars) { if (!can(p)) continue; const dx = aim.x - p.x, dz = aim.z - p.z, d = Math.hypot(dx, dz); if (d > p.h + 1 || d < 0.4) continue; const cost = Math.abs(d - p.h * 0.65) - 1.5 * Math.hypot(p.tx, p.tz) / p.limit; if (cost < low) { low = cost; best = { p, x: dx / d, z: dz / d }; } }
      return best;
    }
    /** 겨눈 곳을 이 마법이 닿는 자리로 줄인다 */
    reach(spell, aim) { const S = SPELLS[spell], h = this.hero, dx = aim.x - h.x, dz = aim.z - h.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, S.range / d), e = FIELD.edge; return { ...aim, x: clamp(h.x + dx * k, -e, e), z: clamp(h.z + dz * k, -e, e) }; }
    blocked(x, z) { return this.pillars.some(p => (p.state === 'stand' || p.state === 'fall') && (p.x - x) ** 2 + (p.z - z) ** 2 < 1.96) || this.walls.some(b => b.up && Math.abs(b.x - x) < 1 && Math.abs(b.z - z) < 0.9) || (this.hero.x - x) ** 2 + (this.hero.z - z) ** 2 < 1.7; }
    /** 시전을 시작한다. 안 되면 까닭을 돌려준다 */
    cast(spell) {
      const h = this.hero, S = SPELLS[spell]; if (this.phase !== 'play') return 'end'; if (h.cast) return 'busy'; if (h.rest[spell] > 0) return 'rest'; if (h.mana < S.mana) return 'mana';
      const aim = this.reach(spell, this.aim); if (spell === 'pillar' && this.blocked(aim.x, aim.z)) return 'blocked';
      const at = spell === 'push' ? this.pushTarget(aim) : null; if (spell === 'push' && !at && !this.foes.some(f => !f.dead && (f.x - aim.x) ** 2 + (f.z - aim.z) ** 2 < 4)) return 'nothing';
      h.cast = { spell, t: 0, aim, at }; this.say('cast', { spell, x: aim.x, z: aim.z }); return '';
    }
    fire({ spell, aim, at }) {
      const h = this.hero, S = SPELLS[spell]; h.mana -= S.mana; h.rest[spell] = S.rest; this.stat.mana[spell] += S.mana; this.stat.casts[spell]++;
      if (spell === 'rain') { this.rains.push({ x: aim.x, z: aim.z, r: S.r, t: 0, lead: S.lead, last: S.last }); this.say('rain', { x: aim.x, z: aim.z }); }
      if (spell === 'pillar') {
        const mine = this.pillars.slice(STONES.length); let slot = mine.find(p => p.state === 'none');
        if (!slot) { slot = mine.filter(p => p.state !== 'fall').sort((a, b) => a.born - b.born)[0] || mine[0]; if (slot.state === 'rubble') for (let k = 0; k < DRUMS; k++) this.stash(slot.id * DRUMS + k); }
        const soft = this.softAt(aim.x, aim.z), a = 5 * DEG * soft, p = this.pillars[slot.id] = this.newPillar(slot.id, 'raised', aim.x, aim.z, S.h, S.w, aim.dx * a, aim.dz * a);
        p.up = 0; this.pose6(p); this.say('rise', { x: p.x, z: p.z });
        for (const f of this.foes) if (!f.dead && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < 1.21) { const d = Math.hypot(f.x - p.x, f.z - p.z) || 1; this.hurt(f, S.damage, 'rise', (f.x - p.x) / d * 5, (f.z - p.z) / d * 5); f.vy = 5; }
      }
      if (spell === 'push') {
        const dx = at ? at.x : aim.dx, dz = at ? at.z : aim.dz;
        if (at && at.p.state === 'stand') { const p = at.p, a = Math.hypot(p.tx, p.tz); p.push = { x: dx, z: dz, a: p.soft > 0.5 ? p.limit * 1.01 : Math.min(p.limit * 1.01, Math.max(TOPPLE.least, a + TOPPLE.kick)), t: 0 }; }
        for (const f of this.foes) if (!f.dead && (f.x - aim.x) ** 2 + (f.z - aim.z) ** 2 < 4) { const k = f.kind === 'brute' ? 3 : 7; f.kx = dx * k; f.kz = dz * k; }
        this.say('push', { x: at ? at.p.x : aim.x, z: at ? at.p.z : aim.z, dx, dz, id: at ? at.p.id : -1 });
      }
      if (spell === 'rock') {
        const a = this.aim, sx = h.x + a.dx * 0.5, sz = h.z + a.dz * 0.5, sy = 1.7, dx = a.x - sx, dz = a.z - sz, d = Math.hypot(dx, dz) || 1, T = d / S.speed;
        this.rocks.push({ x: sx, y: sy, z: sz, vx: dx / T, vz: dz / T, vy: clamp((a.y - sy) / T + S.drop * T / 2, -14, 14), t: 0 }); this.say('throw', { x: sx, y: sy, z: sz });
      }
    }
    stepRocks() {
      const S = SPELLS.rock; this.rocks = this.rocks.filter(o => {
        o.t += DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT; o.vy -= S.drop * DT; const v = Math.hypot(o.vx, o.vz) || 1; let hit = false;
        for (const f of this.foes) { const K = KINDS[f.kind]; if (f.dead || o.y > K.h + S.r || (f.x - o.x) ** 2 + (f.z - o.z) ** 2 > (K.r + S.r) ** 2) continue; this.hurt(f, S.damage, 'rock', o.vx / v * 3, o.vz / v * 3); hit = true; break; }
        if (!hit) for (const p of this.pillars) { // 서 있는 기둥에 맞으면 금이 간다. 무른 땅이면 그쪽으로 기운다
          if (p.state !== 'stand' || o.y > p.h || (p.x - o.x) ** 2 + (p.z - o.z) ** 2 > (p.w + S.r) ** 2) continue; hit = true; p.crack = Math.min(1, p.crack + 0.35);
          if (p.soft > 0.12) p.push = { x: o.vx / v, z: o.vz / v, a: Math.min(p.limit * 1.01, Math.max(TOPPLE.least, Math.hypot(p.tx, p.tz) + TOPPLE.kick * 0.5)), t: 0 }; break;
        }
        if (!hit) for (const b of this.walls) if (b.up && Math.abs(b.x - o.x) < 0.8 && Math.abs(b.z - o.z) < 0.6 && Math.abs(b.y - o.y) < 0.5) { this.knock(b, o.vx * 0.25, o.vz * 0.25); hit = true; break; }
        hit = hit || o.y < 0.15 || o.t > 4; if (hit) this.say('rock', { x: o.x, y: Math.max(0.1, o.y), z: o.z }); return !hit;
      });
    }

    /* ---------------- 적과 주인공 ---------------- */
    spawn(kind, x, z) { const K = KINDS[kind], f = { id: this.nextFoe++, kind, x, z, px: x, pz: z, y: 0, vy: 0, hp: K.hp, act: 'walk', t: 0, stun: 0, face: 0, kx: 0, kz: 0, vx: 0, vz: 0, dead: false, gone: 0, hit: 9, shield: 0, lane: this.rnd() - 0.5 }; this.foes.push(f); return f; }
    /** 원을 기둥과 담 밖으로 밀어낸다 */
    solid(o, r) {
      for (const p of this.pillars) { if ((p.state !== 'stand' && !(p.state === 'fall' && p.ang < 0.5)) || p.up < 0.5) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1e-3, m = p.w * 1.1 + r; if (d < m) { o.x = p.x + dx / d * m; o.z = p.z + dz / d * m; } }
      for (const b of this.walls) { if (!b.up) continue; const cx = clamp(o.x, b.x - BRICK[0], b.x + BRICK[0]), cz = clamp(o.z, b.z - BRICK[2], b.z + BRICK[2]), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-6) { o.x = cx + dx / d * r; o.z = cz + dz / d * r; } else o.z = b.z + (o.z > b.z ? 1 : -1) * (BRICK[2] + r); }
      o.x = clamp(o.x, -FIELD.edge, FIELD.edge); o.z = clamp(o.z, -FIELD.edge, FIELD.edge);
    }
    /** (ax, az)에서 (bx, bz)까지 반지름 r인 몸이 곧장 갈 때 담에 걸리는가. posts면 서 있는 기둥도 본다 */
    barred(ax, az, bx, bz, r, posts) {
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9;
      for (const b of this.walls) { if (!b.up || b.r) continue; let lo = 0, hi = 1; const ex = BRICK[0] + r, ez = BRICK[2] + r; if (Math.abs(dx) < 1e-9) { if (Math.abs(ax - b.x) >= ex) continue; } else { const s = (b.x - ex - ax) / dx, t = (b.x + ex - ax) / dx; lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t)); } if (Math.abs(dz) < 1e-9) { if (Math.abs(az - b.z) >= ez) continue; } else { const s = (b.z - ez - az) / dz, t = (b.z + ez - az) / dz; lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t)); } if (lo < hi) return true; }
      if (posts) for (const p of this.pillars) { if (p.state !== 'stand' || p.up < 0.5) continue; const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / L, 0, 1); if (Math.hypot(ax + dx * t - p.x, az + dz * t - p.z) < p.w * 1.1 + r) return true; }
      return false;
    }
    /** 주인공까지의 거리 지도 (0.5 m 칸, 몸의 크기마다 하나). 길이 막힌 적이 있을 때만, 0.45초에 한 번, 한 걸음에 하나씩만 새로 만든다 */
    paths(K) {
      const N = NAV.n, r = K.r, old = this.nav.get(r); if (old && (this.t - old.t < NAV.every || this.navT === this.tick)) return old.cost; this.navT = this.tick; const cost = old ? old.cost : new Int32Array(N * N), at = (i) => (i + 0.5) * NAV.cell - FIELD.edge, h = this.hero; cost.fill(NAV.far);
      const shut = (x, z, ex, ez, hit) => { const i0 = Math.max(0, Math.floor((x - ex + FIELD.edge) / NAV.cell)), i1 = Math.min(N - 1, Math.floor((x + ex + FIELD.edge) / NAV.cell)), j0 = Math.max(0, Math.floor((z - ez + FIELD.edge) / NAV.cell)), j1 = Math.min(N - 1, Math.floor((z + ez + FIELD.edge) / NAV.cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) hit(j * N + i, at(i) - x, at(j) - z); };
      for (const p of this.pillars) if (p.state === 'stand' && p.up >= 0.5) { const m = p.w * 1.1 + r; shut(p.x, p.z, m, m, (k, x, z) => { if (x * x + z * z < m * m) cost[k] = -1; }); }
      for (const b of this.walls) if (b.up && !b.r) shut(b.x, b.z, BRICK[0] + r, BRICK[2] + r, (k, x, z) => { if (Math.hypot(Math.max(0, Math.abs(x) - BRICK[0]), Math.max(0, Math.abs(z) - BRICK[2])) < r) cost[k] = -1; });
      const Q = this.navQ, m = r + HERO.r + BITE.reach * 0.7; let left = 0; shut(h.x, h.z, m, m, (k, x, z) => { const d = Math.hypot(x, z); if (d < m && cost[k] >= 0) { cost[k] = Math.round(d * 4); Q[cost[k]].push(k); left++; } });
      for (let c = 0; left > 0; c++) { const q = Q[c % 16]; for (let a = 0; a < q.length; a++) { left--; const k = q[a]; if (cost[k] !== c) continue; const i = k % N, j = k / N | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const x = i + u, z = j + v; if (x < 0 || z < 0 || x >= N || z >= N) continue; const o = z * N + x, w = c + (u && v ? 7 : 5); if (cost[o] > w && (!(u && v) || (cost[j * N + x] >= 0 && cost[z * N + i] >= 0))) { cost[o] = w; Q[w % 16].push(o); left++; } } } q.length = 0; }
      this.nav.set(r, { t: this.t, cost }); return cost;
    }
    /** 곧장 갈 수 있으면 곧장, 담에 막히면 거리 지도를 따라 돌아간다 */
    route(f, K) {
      const h = this.hero; let gx = h.x, gz = h.z;
      if (this.barred(f.x, f.z, h.x, h.z, K.r - 0.05, true)) {
        const N = NAV.n, cost = this.paths(K), at = (i) => (i + 0.5) * NAV.cell - FIELD.edge, ci = clamp(Math.floor((f.x + FIELD.edge) / NAV.cell), 0, N - 1), cj = clamp(Math.floor((f.z + FIELD.edge) / NAV.cell), 0, N - 1); let k = -1, low = NAV.far;
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = ci + u, j = cj + v; if (i < 0 || j < 0 || i >= N || j >= N) continue; const c = cost[j * N + i]; if (c < 0 || c >= NAV.far) continue; const l = Math.hypot(at(i) - f.x, at(j) - f.z), w = c + l * 10; if (w < low && !this.barred(f.x, f.z, at(i), at(j), K.r - 0.12, true)) { low = w; k = j * N + i; } }
        if (k >= 0) { // 지도를 따라 내려가며 곧장 보이는 가장 먼 칸을 겨눈다
          for (let n = 0; n < 10; n++) { const i = k % N, j = k / N | 0; let to = -1, c = cost[k]; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const x = i + u, z = j + v; if (x < 0 || z < 0 || x >= N || z >= N) continue; const o = z * N + x; if (cost[o] >= 0 && cost[o] < c && (!(u && v) || (cost[j * N + x] >= 0 && cost[z * N + i] >= 0))) { c = cost[o]; to = o; } } if (to < 0 || this.barred(f.x, f.z, at(to % N), at(to / N | 0), K.r - 0.06, true)) break; k = to; }
          const x = at(k % N) - f.x, z = at(k / N | 0) - f.z, l = Math.hypot(x, z); if (l > 0.02) return [x / l, z / l];
        }
      }
      let dx = gx - f.x, dz = gz - f.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      for (const p of this.pillars) { if (p.state !== 'stand') continue; const ox = p.x - f.x, oz = p.z - f.z, s = ox * dx + oz * dz, l = ox * dz - oz * dx, m = p.w + K.r + 0.35; if (s > 0 && s < 2.6 && Math.abs(l) < m) { const k = (l > 0 ? -1 : 1) * (1 - Math.abs(l) / m) * 1.5; dx += dz * k; dz -= dx * k; d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; } }
      return [dx, dz];
    }
    stepFoes() {
      const h = this.hero; for (const f of this.foes) {
        const K = KINDS[f.kind]; f.px = f.x; f.pz = f.z; f.hit += DT; f.shield = Math.max(0, f.shield - DT); if (f.dead) { f.gone += DT; continue; } f.t += DT;
        const dx = h.x - f.x, dz = h.z - f.z, d = Math.hypot(dx, dz) || 1; let vx = 0, vz = 0;
        if (f.act === 'walk') {
          const [gx, gz] = this.route(f, K), v = K.speed * (1 - (1 - WET.mudFoe) * this.softAt(f.x, f.z)); vx = gx * v; vz = gz * v;
          for (const o of this.foes) { if (o === f || o.dead) continue; const ox = f.x - o.x, oz = f.z - o.z, l = Math.hypot(ox, oz) || 0.01, m = K.r + KINDS[o.kind].r + 0.12; if (l < m) { const k = (m - l) / m * 4; vx += ox / l * k; vz += oz / l * k; } }
          if (d < K.r + HERO.r + BITE.reach && this.phase === 'play') { f.act = 'windup'; f.t = 0; vx = vz = 0; }
        } else if (f.act === 'windup') { if (f.t >= BITE.windup) { f.act = 'rest'; f.t = 0; if (d < K.r + HERO.r + BITE.reach + 0.35) this.harm(K.bite); this.say('bite', { x: f.x, z: f.z }); } }
        else if (f.act === 'rest') { if (f.t >= BITE.rest) { f.act = 'walk'; f.t = 0; } } else if (f.t >= f.stun) { f.act = 'walk'; f.t = 0; }
        if (f.act !== 'stun') { let a = Math.atan2(f.act === 'walk' ? vx : dx, f.act === 'walk' ? vz : dz) - f.face; a = Math.atan2(Math.sin(a), Math.cos(a)); f.face += a * Math.min(1, DT * 8); }
        f.vx = vx; f.vz = vz; f.x += (vx + f.kx) * DT; f.z += (vz + f.kz) * DT; const k = Math.exp(-DT * 6); f.kx *= k; f.kz *= k;
        if (f.vy || f.y > 0) { f.y += f.vy * DT; f.vy -= G * DT; if (f.y <= 0) f.y = f.vy = 0; } this.solid(f, K.r);
      }
      this.foes = this.foes.filter(f => f.gone < 1.6);
    }
    stepHero() {
      const h = this.hero, I = this.input; h.px = h.x; h.pz = h.z; h.hurt += DT; h.mana = Math.min(HERO.mana, h.mana + HERO.regen * DT); for (const k in h.rest) h.rest[k] = Math.max(0, h.rest[k] - DT);
      if (this.phase !== 'play') { h.vx = h.vz = 0; return; }
      const l = Math.max(1, Math.hypot(I.mx, I.mz)), v = HERO.speed * (h.cast ? HERO.castSpeed : 1) * (1 - (1 - WET.mudHero) * this.softAt(h.x, h.z)), k = 1 - Math.exp(-DT * 14); h.vx += (I.mx / l * v - h.vx) * k; h.vz += (I.mz / l * v - h.vz) * k; h.x += h.vx * DT; h.z += h.vz * DT; this.solid(h, HERO.r);
      if (h.cast && (h.cast.t += DT) >= SPELLS[h.cast.spell].cast) { const c = h.cast; h.cast = null; this.fire(c); }
    }

    /** 1/60초 */
    step() {
      this.t += DT; this.tick++;
      if (this.opt.foes !== false && this.phase === 'play') {
        const left = this.foes.some(f => !f.dead), w = WAVES[this.wave];
        if (w && (this.t >= w.at || (this.wave > 0 && !left && this.t > 6))) { this.wave++; for (const [k, x, z] of w.foes) this.spawn(k, x + (this.rnd() - 0.5) * 1.2, -17.2 + (z || 0) * 0.8 + (this.rnd() - 0.5)); this.say('wave', { n: this.wave }); }
        else if (!w && !left) this.finish('won'); else if (this.t >= ROUND) this.finish('time');
      } else if (this.phase !== 'play') this.endT += DT;
      this.stepHero(); this.stepGround(); this.stepRocks();
      for (const p of this.pillars) if (p.state === 'stand') this.stand(p);
      for (const p of this.pillars) if (p.state === 'fall') this.topple(p);
      this.previews(); this.stepFoes();
      let loose = false;
      for (const p of this.pillars) if (p.state === 'rubble') { if (p.t < TOPPLE.lie) loose = true; if (this.fade(p, Array.from({ length: DRUMS }, (_, k) => p.id * DRUMS + k))) p.state = p.id < STONES.length ? 'gone' : 'none'; }
      for (const b of this.walls) if (!b.up && !b.gone) { if (b.t < TOPPLE.lie) loose = true; b.gone = this.fade(b, [b.i]); }
      if (loose) {
        const P = this.pose; this.core.stepPieces(DT);
        this.core.eachChanged((m, at) => { const i = m[at]; if (this.live[i] !== 2) return; const o = i * 7; for (let k = 0; k < 7; k++) P[o + k] = m[at + 1 + k]; });
        const on = this.foes.filter(f => !f.dead && f.shield <= 0); if (on.length) this.core.takeCrush(on.map(f => [f.id, f.x, 0, f.z, KINDS[f.kind].r * 0.8, KINDS[f.kind].h])).forEach((d, k) => { if (d > 6) { on[k].shield = 0.6; this.hurt(on[k], Math.min(60, d), 'rubble', 0, 0); } });
      }
    }
    /** 재는 장면: 비가 오는 가운데 선돌 셋이 함께 무너진다. 게임과 같은 계산을 그대로 지난다 */
    stage() {
      const c = [2, 3, 5]; this.rains.push({ x: 0, z: -2, r: 9, t: 0, lead: 0, last: 12 }); this.wet.fill(0);
      for (let j = 0; j < FIELD.n; j++) for (let i = 0; i < FIELD.n; i++) { const x = (i + 0.5) * 2 - 20, z = (j + 0.5) * 2 - 20; if (x * x + (z + 2) ** 2 < 81) this.wet[j * FIELD.n + i] = WET.full; }
      c.forEach((id, k) => { const p = this.pillars[id], to = [[1, 0.35], [-1, 0.35], [-0.6, 1]][k], l = Math.hypot(...to); p.push = { x: to[0] / l, z: to[1] / l, a: p.limit * 1.01, t: 0 }; });
      for (const [k, x, z] of [['imp', -1.6, 1], ['imp', 1.4, 1.2], ['imp', 0.4, 0.2], ['imp', 2.2, -1.6], ['brute', -0.4, 2.2], ['imp', 3, -2.6]]) this.spawn(k, x, z);
    }
    summary() {
      const S = this.stat, D = S.dealt, terrain = D.topple + D.shock + D.rubble + D.rise, mana = Object.values(S.mana).reduce((a, b) => a + b, 0);
      return { ...S, spent: S.mana, how: this.phase, time: this.t, terrain, direct: D.rock, mana, terrainMana: mana - S.mana.rock, rockMana: S.mana.rock, hp: this.hero.hp };
    }
  }
  return { Sim, DT, DEG, G, FIELD, START, HERO, SPELLS, WET, TOPPLE, KINDS, BITE, WAVES, ROUND, STONES, WALLS, BRICK, DRUMS, MAXP, WALL0, PIECES, lcg, clamp, smooth, turn, tiltQuat, TAU };
});
