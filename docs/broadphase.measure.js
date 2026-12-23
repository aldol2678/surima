'use strict';
/* 물리 한 스텝의 시간을 조각 수와 움직이는 비율별로 잰다 (Node, 의존성 없음, 약 1분). 다른 작업과 동시에 돌리지 말 것.
     node docs/broadphase.measure.js [전.wasm 후.wasm]     기본: 커밋 2882024의 코어와 지금 house.wasm
     ROUNDS=3 STEPS=20                                     번갈아 되풀이하는 수, 장면마다 재는 스텝 수
   실제 게임의 441조각 배치를 이어 붙인 마을을 한쪽 끝부터 걷어차고 바로 잰다. 이 컴퓨터의 CPU 값이고 폰 성능이 아니다. */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), zlib = require('node:zlib');
const ROOT = path.join(__dirname, '..'), LAB = path.join(ROOT, 'lab/physics-broadphase');
const S = require(path.join(LAB, 'src/scenes.js')), { makeFacade } = require(path.join(ROOT, 'wasm-core.js'));
const unpack = (f) => zlib.brotliDecompressSync(fs.readFileSync(path.join(LAB, f)));
const bytes = process.argv.length > 3 ? process.argv.slice(2, 4).map(f => fs.readFileSync(f)) : [unpack('before.wasm.br'), fs.readFileSync(path.join(ROOT, 'house.wasm'))];
const cores = bytes.map(b => makeFacade(new WebAssembly.Instance(new WebAssembly.Module(b), {}).exports));
const trace = JSON.parse(unpack('trace/collapse.json.br')), v = S.village(trace), ROUNDS = +process.env.ROUNDS || 3, STEPS = +process.env.STEPS || 20;
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], f = (x) => x.toFixed(x < 1 ? 3 : 2);
const now = () => performance.now();
for (const c of cores) { S.town(c, v, 441, 1); for (let k = 0; k < 120; k++) c.stepPieces(1 / 60); } // 예열

function row(name, make, steps = STEPS) {
  const ms = [[], []], end = new Set(); let moving = [];
  for (let r = 0; r < ROUNDS; r++) for (const w of r % 2 ? [1, 0] : [0, 1]) {
    const c = cores[w], list = []; make(c); if (w) moving = [];
    for (let k = 0; k < steps; k++) { const t = now(); c.stepPieces(1 / 60); list.push(now() - t); if (w) moving.push(S.moving(c)); }
    ms[w].push(med(list)); end.add(S.hash(c));
  }
  const [a, b] = ms.map(med);
  console.log(`| ${name} | ${med(moving)} | ${f(a)} [${f(Math.min(...ms[0]))}–${f(Math.max(...ms[0]))}] | ${f(b)} [${f(Math.min(...ms[1]))}–${f(Math.max(...ms[1]))}] | ${(a / b).toFixed(0)}배 |${end.size > 1 ? ' 주의: 결과가 다름' : ''}`);
}
console.log(`Node ${process.version}, ${os.cpus()[0].model} × ${os.cpus().length}, ${STEPS}스텝 중앙값을 ${ROUNDS}번 잰 중앙값 [최소–최대], ms/스텝`);
console.log('| 장면 | 움직인 조각 | 전 | 후 | 차이 |\n| --- | ---: | ---: | ---: | ---: |');
for (const n of [50, 100, 150]) for (const share of [0, 1]) row(`${n}개, ${share * 100}%`, c => S.town(c, v, n, share), 200);
for (const n of [441, 760, 1000, 2000]) for (const share of [0, 0.1, 0.25, 0.5, 1]) row(`${n.toLocaleString('en')}개, ${share * 100}%`, c => S.town(c, v, n, share));
row('1,000개를 3 m 안에 몰아넣음', c => S.pile(c, v, 1000, 3));
const real = cores.map(() => []);
for (let r = 0; r < 2; r++) for (const w of r ? [1, 0] : [0, 1]) { const g = S.replayer(cores[w], trace), list = []; for (let t = 0; t < 360; t++) { const ms = g.step(now); if (t >= 240) list.push(ms); } real[w].push(med(list)); }
console.log(`| 기록한 붕괴 장면(475조각)의 240~360틱 | - | ${f(med(real[0]))} | ${f(med(real[1]))} | ${(med(real[0]) / med(real[1])).toFixed(0)}배 |`);
