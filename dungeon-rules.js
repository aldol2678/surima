/* 던전 첫 방의 규칙: 방의 치수와 물건, 플레이어의 체력·구르기·되살아나기, 떼가 둘러싸고 덤비는 방식.
 * 화면(DOM·three.js)도 물리 코어도 모른다. 길이는 m, 시간은 초, 북쪽(문이 있는 쪽)이 -z다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DungeonRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------- 방 ---------------- */
  const ROOM = { name: '기둥 홀', floor: '1층', x: 7.5, z0: -18, z1: 16, h: 11, thick: 3 };
  const START = { x: 0, z: 13.2, yaw: 0, pitch: 0.05 };
  const ALTAR = { x: 0, z: -7, tiers: [[2.9, 0.3], [2.2, 0.6], [1.5, 0.9], [0.72, 1.75]], hole: 3 }; // [반쪽 폭, 윗면 높이]
  const PILLAR = { x: 4.4, z: [10, 4.5, -1, -12.2], half: 0.65, foot: 0.95, base: 0.5, drums: 9, top: 9.05 };
  const BRAZIERS = [[-2.7, 7.2], [2.7, 7.2], [-3.2, -2.9], [3.2, -2.9]].map(([x, z]) => ({ x, z, half: 0.42, h: 1.2 })); // 가까운 쌍부터
  const STATUE = { x: 5.7, z: -16.6, h: 4.8 };   // 문 양옆의 석상
  const DOOR = { half: 2.3, h: 6.4 };
  const MAX_PIECES = 180;     // 부서지는 조각의 상한 (물리 비용은 조각 수의 제곱으로 는다)
  const MAX_FALLING = 40;     // 한꺼번에 움직이는 조각의 상한. 넘으면 다음 기둥은 앞의 것이 내려앉을 때까지 버틴다
  // 처음부터 금이 가 있는 기둥 [줄, 왼쪽(-1)·오른쪽(1)]: 무엇이 무너지는지 푸른 금으로 먼저 보여 준다
  const WEAK = [[1, 1], [2, -1]];

  // 움직이지 않는 상자 [x0, y0, z0, x1, y1, z1]
  function solids() {
    const { x, z0, z1, h, thick: t } = ROOM, out = [
      [-x - t, -1, z0 - t, -x, h + t, z1 + t], [x, -1, z0 - t, x + t, h + t, z1 + t],
      [-x - t, -1, z0 - t, x + t, h + t, z0], [-x - t, -1, z1, x + t, h + t, z1 + t], [-x - t, h, z0 - t, x + t, h + t, z1 + t],
    ];
    for (const [half, top] of ALTAR.tiers) out.push([ALTAR.x - half, 0, ALTAR.z - half, ALTAR.x + half, top, ALTAR.z + half]);
    for (const p of pillars()) out.push([p.x - PILLAR.foot, 0, p.z - PILLAR.foot, p.x + PILLAR.foot, PILLAR.base, p.z + PILLAR.foot]);
    for (const b of BRAZIERS) out.push([b.x - b.half, 0, b.z - b.half, b.x + b.half, b.h, b.z + b.half]);
    for (const s of [-1, 1]) out.push([s * STATUE.x - 0.85, 0, STATUE.z - 0.85, s * STATUE.x + 0.85, STATUE.h, STATUE.z + 0.85]);
    return out;
  }
  function pillars() {
    const out = [];
    PILLAR.z.forEach((z, row) => { for (const side of [-1, 1]) out.push({ x: side * PILLAR.x, z, row, side, weak: WEAK.some(([r, s]) => r === row && s === side) }); });
    return out;
  }
  /* 부서지는 조각 { kind, x, y, z, half, mass, tough, pillar(번호) 또는 -1, floor(아래에서 몇째), ry } */
  function pieces() {
    const out = [], hd = (PILLAR.top - PILLAR.base) / PILLAR.drums / 2;
    pillars().forEach((p, i) => {
      for (let k = 0; k < PILLAR.drums; k++) {
        const w = PILLAR.half * (k === 0 ? 1.12 : k === PILLAR.drums - 1 ? 1.16 : 1);
        out.push({ kind: k === 0 ? 'foot' : k === PILLAR.drums - 1 ? 'cap' : 'drum', x: p.x, y: PILLAR.base + hd * (2 * k + 1), z: p.z, half: [w, hd, w], mass: 1.5, tough: p.weak && k < 3 ? 16 : 100, pillar: i, floor: k, ry: 0 });
      }
    });
    const thing = (kind, x, z, half, o) => { const g = { kind, x, y: half[1], z, half, mass: 0.6, tough: 5, pillar: -1, floor: 0, ry: 0, ...o }; out.push(g); return g; };
    // 무너지다 만 낮은 담
    for (const [x, z, n] of [[-4.4, 7.25, 3], [4.4, 1.75, 3]]) for (let r = 0; r < 2; r++) for (let c = 0; c < n - r; c++)
      thing('brick', x, z + (c - (n - 1) / 2 + r * 0.45) * 1.02, [0.34, 0.31, 0.5], { y: 0.31 + r * 0.62, mass: 1, tough: 40, floor: r });
    // 상자와 항아리: 살짝만 건드려도 깨진다
    for (const [x, z, s, y] of [[6.35, 8.6, 0.46, 0], [6.5, 7.5, 0.4, 0], [6.4, 8.45, 0.36, 0.92], [-6.5, 12.2, 0.46, 0], [-6.4, 0.6, 0.44, 0]]) thing('crate', x, z, [s, s, s], { y: y + s, floor: y ? 1 : 0, tough: 12 });
    for (const [x, z, s] of [[-6.55, 10.6, 0.3], [-6.1, 9.9, 0.24], [6.5, 12.9, 0.3], [5.95, 13.4, 0.24], [6.6, -3.2, 0.3], [6.1, -3.9, 0.26], [-6.6, -6.2, 0.3], [-3.4, -16.4, 0.32], [3.4, -16.4, 0.32]]) thing('urn', x, z, [s, s * 1.35, s], { mass: 0.3 });
    return out;
  }

  /* ---------------- 플레이어 ---------------- */
  const BODY = { r: 0.35, h: 1.8, step: 0.45, eye: 1.7 };
  const HERO = { hp: 100, revives: 2, hurtRest: 0.35 };                   // hurtRest: 한 번 맞고 다시 맞기까지
  const ROLL = { time: 0.42, dist: 4.4, safe: 0.32, rest: 0.4 };          // safe: 구르기 시작부터 맞지 않는 시간

  /* ---------------- 떼 ---------------- */
  // 처음 넷은 제단 앞에서 눈을 뜨고, 나머지 넷은 앞의 무리가 하나만 남거나 25초가 지나면 어두운 옆 복도에서 나온다
  const PACKS = [
    { foes: [[-1.75, 1.7], [1.9, 0.5], [-3.1, -0.9], [2.75, -2.0]] },
    { foes: [[-6.4, -9.3], [6.4, -9.3], [-6.3, -14.2], [6.3, -14.2]], left: 1, after: 25 },
  ];
  const FOE_COUNT = PACKS.reduce((n, p) => n + p.foes.length, 0);
  const BITERS = 3;           // 한꺼번에 덤비는 수. 나머지는 둘레를 돈다
  const CIRCLE = 3.4;

  // 발밑을 막는 고정된 물건 [x, z, 반쪽 폭]: 떼가 돌아서 간다. 무너진 조각은 타고 넘으므로 여기에 없다
  const LOW = [...ALTAR.tiers.slice(3).map(([h]) => [ALTAR.x, ALTAR.z, h]), ...pillars().map(p => [p.x, p.z, PILLAR.foot]), ...BRAZIERS.map(b => [b.x, b.z, b.half]), ...[-1, 1].map(s => [s * STATUE.x, STATUE.z, 0.85])];
  // (x, z)에서 (tx, tz)로 곧장 걸어도 막히지 않는가
  function open(x, z, tx, tz, r) {
    for (const b of LOW) {
      let t0 = 0, t1 = 1;
      for (const [p, c, d] of [[x, b[0], tx - x], [z, b[1], tz - z]]) {
        const h = b[2] + r;
        if (Math.abs(d) < 1e-9) { if (Math.abs(p - c) > h) t1 = -1; continue; }
        const a = (c - h - p) / d, e = (c + h - p) / d;
        t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
      }
      if (t0 < t1) return false;
    }
    return true;
  }
  /* 길: 0.5 m 칸마다 주인공까지의 거리를 적어 두고, 떼는 거리가 줄어드는 쪽으로 걷는다. 주인공이 선 칸이 바뀔 때만 다시 적는다 */
  function createWay(r) {
    const C = 0.5, W = Math.round(ROOM.x * 2 / C), H = Math.round((ROOM.z1 - ROOM.z0) / C), dist = new Float32Array(W * H), px = (i) => -ROOM.x + (i % W + 0.5) * C, pz = (i) => ROOM.z0 + ((i / W | 0) + 0.5) * C;
    const shut = Array.from(dist, (_, i) => Math.abs(px(i)) > ROOM.x - r || pz(i) < ROOM.z0 + r || pz(i) > ROOM.z1 - r || LOW.some(b => Math.abs(px(i) - b[0]) < b[2] + r && Math.abs(pz(i) - b[1]) < b[2] + r));
    const near = (x, z, ok) => { let best = -1, len = 1e9; const cx = Math.floor((x + ROOM.x) / C), cz = Math.floor((z - ROOM.z0) / C); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const u = cx + a, v = cz + b, i = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || shut[i] || !ok(i)) continue; const l = Math.hypot(px(i) - x, pz(i) - z); if (l < len) { len = l; best = i; } } return best; };
    const next = (i, f) => { const u = i % W, v = i / W | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b || u + a < 0 || u + a >= W || v + b < 0 || v + b >= H) continue; const j = i + b * W + a; if (shut[j] || a && b && (shut[i + a] || shut[i + b * W])) continue; f(j, a && b ? 1.414 : 1); } };
    let from = -1;
    function to(x, z) {
      const s = near(x, z, () => true); if (s < 0 || s === from) return; from = s; dist.fill(1e9); dist[s] = 0;
      for (let q = [s]; q.length;) { const more = []; for (const i of q) next(i, (j, c) => { if (dist[i] + c < dist[j] - 1e-4) { dist[j] = dist[i] + c; more.push(j); } }); q = more; }
    }
    // 다음에 디딜 자리: 거리를 따라 내려가다가 곧장 보이는 가장 먼 칸
    function step(x, z) {
      let i = near(x, z, (k) => dist[k] < 1e8), spot = null; if (i < 0) return null; spot = [px(i), pz(i)];
      for (let k = 0; k < 14 && dist[i] > 0; k++) { let to = i; next(i, (j) => { if (dist[j] < dist[to]) to = j; }); if (to === i) break; i = to; if (!open(x, z, px(i), pz(i), r * 0.98)) break; spot = [px(i), pz(i)]; }
      return spot;
    }
    return { to, step, dist, shut };
  }

  /* ---------------- 방 한 판 ----------------
     phase: intro(입장 연출) → fight → down(쓰러짐, 곧 되살아남) → fight … → clear(다 쓰러뜨림) → done(촉매를 집음) | out(세 번째로 쓰러짐) */
  function createRoom() {
    const room = {
      phase: 'intro', hp: HERO.hp, revives: HERO.revives, time: 0, pack: 0, killer: null, down: 0,
      rolling: 0, rollRest: 0, rollX: 0, rollZ: 0, hurtRest: 0, stats: { hits: 0, rolls: 0, falls: 0 }, events: [],
      begin, step, hurt, roll, goal, pushOf, take,
    };
    let sincePack = 0, me = { x: START.x, y: 0, z: START.z }, biters = new Set(), slot = new Map(); const way = createWay(0.42);
    const say = (type, more) => room.events.push({ type, ...more });
    function call(run) {
      const p = PACKS[room.pack++]; sincePack = 0;
      const list = p.foes.map(([x, z]) => { const f = run.place('den', x, z); f.face = Math.atan2(START.x - x, START.z - z); return f; });
      say('pack', { n: room.pack, foes: list });
    }
    // 입장 연출 전에 첫 무리를 세워 두고(눈을 감고 있다) 연출이 끝나면 싸움을 연다
    function begin(run) { if (!room.pack) { call(run); return; } if (room.phase === 'intro') { room.phase = 'fight'; say('fight'); } }
    function step(dt, run, at) {
      me = at;
      room.rollRest = Math.max(0, room.rollRest - dt); room.rolling = Math.max(0, room.rolling - dt); room.hurtRest = Math.max(0, room.hurtRest - dt);
      if (room.phase === 'down') {
        if ((room.down -= dt) > 0) return;
        room.phase = 'fight'; room.hp = HERO.hp; room.hurtRest = 1.5; say('revive', { left: room.revives });
        return;
      }
      if (room.phase !== 'fight') return;
      room.time += dt; sincePack += dt;
      const live = run.foes.filter(f => !f.dead);
      const next = PACKS[room.pack];
      if (next && (live.length <= next.left || sincePack > next.after)) call(run);
      else if (!next && !live.length) { room.phase = 'clear'; say('clear'); return; }
      // 가까운 셋만 덤빈다. 이미 물려고 몸을 젖힌 놈은 차례를 빼앗기지 않는다
      const near = live.map(f => [Math.hypot(f.x - me.x, f.z - me.z) - (f.act !== 'walk' ? 6 : biters.has(f.id) ? 0.8 : 0), f]).sort((a, b) => a[0] - b[0]);
      biters = new Set(near.slice(0, BITERS).map(n => n[1].id));
      near.slice(BITERS).forEach(([, f], i) => slot.set(f.id, i));
    }
    // 떼가 묻는 '어디로 갈까' (InvasionRules의 world.goal). 쓰러져 있거나 연출 중이면 갈 곳이 없다
    function goal(x, z, f) {
      if (room.phase !== 'fight' || !f) return null;
      const r = 0.4, d = Math.hypot(me.x - x, me.z - z), walk = (tx, tz) => { if (open(x, z, tx, tz, r)) return [tx, tz]; way.to(me.x, me.z); return way.step(x, z) || [tx, tz]; };
      if (biters.has(f.id)) {
        const [gx, gz] = walk(me.x, me.z), direct = gx === me.x && gz === me.z;
        return { x: gx, y: me.y + 0.6, z: gz, d: direct && Math.abs(me.y - f.y) < 1.2 ? Math.max(0, d - BODY.r) : 9 };
      }
      const a = Math.atan2(x - me.x, z - me.z) + ((slot.get(f.id) || 0) % 2 ? 0.7 : -0.7); // 둘레를 돌며 빈틈을 본다
      const lim = (v, m) => Math.max(-m, Math.min(m, v));
      const tx = lim(me.x + Math.sin(a) * CIRCLE, ROOM.x - 0.7), tz = Math.max(ROOM.z0 + 0.7, Math.min(ROOM.z1 - 0.7, me.z + Math.cos(a) * CIRCLE));
      const [gx, gz] = walk(tx, tz);
      return { x: gx, y: 0.6, z: gz, d: 9 };
    }
    // 맞았는가. 구르는 앞부분과 방금 맞은 직후는 맞지 않는다
    function hurt(damage, who) {
      if (room.phase !== 'fight' || room.hurtRest > 0 || room.rolling > ROLL.time - ROLL.safe) return false;
      room.hp = Math.max(0, room.hp - damage); room.hurtRest = HERO.hurtRest; room.stats.hits++;
      if (room.hp > 0) { say('hurt', { damage, who }); return true; }
      room.stats.falls++; room.killer = who || '떼'; room.rolling = 0;
      if (room.revives > 0) { room.revives--; room.phase = 'down'; room.down = 1.6; say('down', { left: room.revives }); }
      else { room.phase = 'out'; say('out'); }
      return true;
    }
    // (dx, dz)로 구른다. 방향이 없으면 부르는 쪽이 뒤를 넣는다
    function roll(dx, dz) {
      const l = Math.hypot(dx, dz);
      if (!l || room.rollRest > 0 || !['fight', 'clear'].includes(room.phase)) return false;
      room.rolling = ROLL.time; room.rollRest = ROLL.time + ROLL.rest; room.rollX = dx / l; room.rollZ = dz / l; room.stats.rolls++; say('roll');
      return true;
    }
    // 구르는 속도: 처음이 빠르고 끝이 느리다. 더하면 dist가 된다
    function pushOf() { if (room.rolling <= 0) return null; const k = room.rolling / ROLL.time, v = ROLL.dist / ROLL.time * (0.5 + k); return [room.rollX * v, room.rollZ * v]; }
    // 제단의 촉매를 집는다
    function take() { if (room.phase !== 'clear') return null; room.phase = 'done'; say('done'); return { ...REWARD }; }
    return room;
  }
  const REWARD = { stone: 2, tooth: 1 };
  const SUITS = { form: 'erupt', why: '기둥 사이로 몰려오는 떼는 땅에서 솟는 마법에 약하다. 푸른 금이 간 기둥도 함께 노려 보자.' };

  /* 연출·흔들림을 저마다 끌 수 있다. PC와 폰의 값은 따로 저장한다 */
  const FEEL = { shake: true, flash: true, freeze: true, buzz: true };
  function cleanFeel(d) { const o = { ...FEEL }; if (d && typeof d === 'object') for (const k of Object.keys(FEEL)) if (typeof d[k] === 'boolean') o[k] = d[k]; return o; }

  return { ROOM, START, ALTAR, PILLAR, BRAZIERS, STATUE, DOOR, MAX_PIECES, MAX_FALLING, WEAK, BODY, HERO, ROLL, PACKS, FOE_COUNT, BITERS, CIRCLE, REWARD, SUITS, FEEL,
    solids, pillars, pieces, open, createWay, createRoom, cleanFeel };
});
