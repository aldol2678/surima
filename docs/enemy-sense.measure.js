'use strict';
/* 적의 눈과 귀가 한 프레임에 쓰는 시간. 다른 작업과 동시에 돌리지 말 것.
     node docs/enemy-sense.measure.js [되풀이=5]
   지금 들판의 나무·바위 목록(FieldRules.solids)과 적 18마리를 그대로 쓴다. sense.update() 한 번의 시간이고 적의 걸음은 넣지 않는다.
   이 컴퓨터(클라우드 CPU)의 값이다. 폰의 값이 아니다. 최댓값에는 쓰레기 수집과 다른 프로세스에 밀린 시간도 들어간다.
   그래서 똑같은 프레임을 여러 번 되풀이해 프레임마다 가장 짧은 값도 낸다 (우연히 밀린 시간이 빠지고 셈 자체의 최댓값이 남는다). */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), E = require('../src/enemy-sense.ts').default, F = require('../src/field-rules.ts').default, A = require('../lab/enemy-sense/src/arena.js'), W = require('../wasm-core.js');
const REPEAT = +process.argv[2] || 5, SECONDS = 60, LIMIT = 0.3, TAU = Math.PI * 2;
const rounds = F.solids().list, kinds = F.PACKS.flatMap((p, i) => p.kinds.map((kind, k) => ({ kind, k, i, p })));
// 물리 코어에 묻는 조각 120개 (들판 칸의 상한). 무리 둘레에 흩어 놓는다
const core = W.makeFacade(new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(__dirname, '../house.wasm'))), {}).exports);
const bits = (x, z, R) => Array.from({ length: F.MAX_PIECES }, () => { const a = R() * TAU, l = 16 + R() * 10, u = x + Math.sin(a) * l, v = z + Math.cos(a) * l, y = R() * 5; return [u - 0.6, y, v - 0.4, u + 0.6, y + 0.8, v + 0.4]; });
// 끝의 비탈이 가리는가: 2 m마다 땅 끝을 본다
const hill = (ax, ay, az, bx, by, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2); for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (F.edge(x, z) > 0 && F.groundY(x, z) > ay + (by - ay) * t) return true; } return false; };
const piece = (ax, ay, az, bx, by, bz) => { const h = core.ray(ax, ay, az, bx, by, bz, 0.02); return h[0] >= 0 && h[0] < 0.98; };

const home = kinds.map(({ kind, k, i, p }) => { const a = k * TAU / p.kinds.length + i, l = p.boss ? 0 : 2 + k * 0.4; return { kind, x: p.x + Math.sin(a) * l, z: p.z + Math.cos(a) * l, pack: i }; });
const crowd = (R2) => { const c = F.PACKS[3]; return kinds.map(({ kind, i }, n) => { const a = n * TAU / kinds.length, l = 9 + R2() * 4; return { kind, x: c.x + 6 + Math.sin(a) * l, z: c.z + Math.cos(a) * l, pack: i }; }); };
const SCENES = {
  '지금 들판을 걸어서 한 바퀴': { foes: () => home, wall: null, me: (t) => { const p = F.PATHS[0], k = (t / SECONDS * (p.length - 2)) + 1, i = Math.min(p.length - 2, Math.floor(k)), u = k - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * u, p[i][1] + (p[i + 1][1] - p[i][1]) * u]; } },
  '열여덟이 모두 주인공 둘레 14 m 안에서 본다': { foes: crowd, wall: null, all: true },
  '위와 같고, 비탈과 부서지는 조각 120개도 묻는다': { foes: crowd, wall: (...a) => hill(...a) || piece(...a), all: true },
};
const pct = (s, p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
console.log(`Node ${process.version}, ${os.cpus()[0].model} × ${os.cpus().length}\n적 ${kinds.length}마리, 나무·바위 ${rounds.length}개, ${SECONDS}초 × ${REPEAT}번. ms\n장면 | fps | 가운데 | 99% | 99.9% | 최대 | 0.3 ms 넘은 프레임 | 되풀이 최솟값의 최대`);
let bad = 0;
for (const [name, sc] of Object.entries(SCENES)) for (const fps of [30, 60]) {
  const all = [], best = new Float64Array(SECONDS * fps).fill(1e9);
  for (let n = -1; n < REPEAT; n++) {
    const R = A.rng(20261223), c = F.PACKS[3]; core.setWalls(bits(c.x + 6, c.z, R)); const sense = E.createSense({ seed: 9, cover: E.createCover({ rounds }), wall: sc.wall }), foes = sc.foes(R).map(f => ({ ...f, y: 0, face: R() * TAU })); foes.forEach(f => sense.add(f));
    const me = { x: 0, y: 0, z: 0, gait: 'walk' }, eye = { x: 0, z: 0, face: 0, half: 0.7 };
    for (let i = 0; i < SECONDS * fps; i++) {
      const t = i / fps; if (sc.me) [me.x, me.z] = sc.me(t); else { me.x = c.x + 6 + Math.sin(t); me.z = c.z + Math.cos(t); }
      for (const f of foes) if (sc.all) f.face = Math.atan2(me.x - f.x, me.z - f.z); else f.face += 0.3 / fps; eye.x = me.x; eye.z = me.z; if (i % (fps * 4) === 0) sense.noise(me.x, me.z, 'crash'); if (sc.all && i % (fps * 3) === 0) sense.calm();
      const a = process.hrtime.bigint(); sense.update(1 / fps, me, eye); const b = process.hrtime.bigint(); const ms = Number(b - a) / 1e6; if (n >= 0) { all.push(ms); best[i] = Math.min(best[i], ms); } sense.events.length = 0;
    }
  }
  all.sort((x, y) => x - y); const over = all.filter(x => x > LIMIT).length, top = Math.max(...best); if (top > LIMIT) bad++;
  console.log(`${name} | ${fps} | ${pct(all, 0.5).toFixed(4)} | ${pct(all, 0.99).toFixed(4)} | ${pct(all, 0.999).toFixed(4)} | ${all[all.length - 1].toFixed(4)} | ${over} / ${all.length} | ${top.toFixed(4)}`);
}
process.exit(bad ? 1 : 0);
