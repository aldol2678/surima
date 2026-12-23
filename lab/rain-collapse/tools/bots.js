'use strict';
/* 봇 비교: 지형만 쓰는 봇, 바위만 던지는 봇, 모두 섞어 쓰는 봇을 같은 씨앗으로 돌린다.
     node lab/rain-collapse/tools/bots.js [판 수=40] [--each]   표를 찍는다. 지형 / 사격의 비가 1.5~2.5배를 벗어나면 실패(1)로 끝난다
   견주는 값은 '마력 1에 준 피해'다. 피해는 적에게 남아 있던 체력까지만 센다 (넘치게 때린 몫은 뺀다). */
const R = require('../src/rules.js'), B = require('../src/bots.js'), core = require('./core.js'), os = require('node:os'), { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const N = +(process.argv[2] || 40), each = process.argv.includes('--each');
function play(kind, seed) { const sim = new R.Sim(core(), seed), bot = B.make(kind, sim, seed); while (sim.phase === 'play') { bot(); sim.step(); sim.events.length = 0; } return { ...sim.summary(), log: sim.log, casts: sim.stat.casts, foes: sim.nextFoe - 1 }; }
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), sum = (rs, f) => rs.reduce((n, r) => n + f(r), 0);
function run(out) {
  const per = (r) => (r.terrain + r.direct) / Math.max(1, r.mana), T = out.terrain, D = out.direct, ratio = sum(T, r => r.terrain + r.direct) / sum(T, r => r.mana) / (sum(D, r => r.terrain + r.direct) / sum(D, r => r.mana)), pairs = T.map((r, i) => per(r) / per(D[i])).sort((a, b) => a - b);
  return { out, per, ratio, pairs };
}
/** 씨앗을 코어 수만큼 나눠 함께 돌린다. 판끼리는 아무것도 나누지 않으므로 순서대로 돌린 것과 결과가 같다 */
async function all(n) {
  const w = Math.max(1, Math.min(8, os.availableParallelism ? os.availableParallelism() : os.cpus().length)), parts = await Promise.all(Array.from({ length: w }, (_, k) => new Promise((ok, no) => { const j = new Worker(__filename, { workerData: { k, w, n } }); j.on('message', ok); j.on('error', no); })));
  const out = { terrain: [], direct: [], mix: [] }; for (const p of parts) for (const [s, kind, r] of p) out[kind][s - 1] = r; return out;
}
if (!isMainThread && workerData && workerData.w) {
  const got = []; for (let s = 1 + workerData.k; s <= workerData.n; s += workerData.w) for (const k of ['terrain', 'direct', 'mix']) got.push([s, k, play(k, s)]); parentPort.postMessage(got);
} else if (require.main === module) (async () => {
  const { out, per, ratio, pairs } = run(await all(N)), at = (q) => pairs[Math.min(pairs.length - 1, Math.floor(q * pairs.length))];
  const row = (name, f) => console.log(`| ${name} | ${f(out.terrain)} | ${f(out.direct)} | ${f(out.mix)} |`), avg = (f, d = f1) => (rs) => d(mean(rs.map(f)));
  console.log(`같은 씨앗 ${N}판씩\n\n| | 지형만 | 사격만 | 섞기 |\n| --- | ---: | ---: | ---: |`);
  row('**마력 1에 준 피해**', rs => `**${f2(sum(rs, r => r.terrain + r.direct) / sum(rs, r => r.mana))}**`); row('판마다의 값 (가장 낮은 판 ~ 가장 높은 판)', rs => { const v = rs.map(per).sort((a, b) => a - b); return `${f2(v[0])} ~ ${f2(v[v.length - 1])}`; });
  row('쓴 마력', avg(r => r.mana)); row('준 피해', avg(r => r.terrain + r.direct)); row('1초에 준 피해', avg(r => (r.terrain + r.direct) / r.time)); row('한 판의 길이 (초)', avg(r => r.time)); row('이긴 판', rs => `${rs.filter(r => r.how === 'won').length}/${N}`); row('남은 체력', avg(r => r.hp));
  row('시전: 비 · 기둥 · 떠밀기 · 번개 · 바위', rs => ['rain', 'pillar', 'push', 'bolt', 'rock'].map(k => f1(mean(rs.map(r => r.casts[k])))).join(' · ')); row('피해: 기둥 · 잔해와 솟음 · 감전 · 날린 돌 · 돌진 · 불 · 번개 · 바위', rs => [['topple'], ['shock', 'rubble', 'rise'], ['spark'], ['stone'], ['ram'], ['fire'], ['bolt'], ['rock']].map(k => f1(mean(rs.map(r => k.reduce((n, q) => n + r.dealt[q], 0))))).join(' · '));
  row('넘어간 기둥 (그중 연쇄)', rs => `${f1(mean(rs.map(r => r.falls)))} (${f1(mean(rs.map(r => r.chains)))})`);
  row('한 판의 반응: 감전된 적 · 날린 돌 명중 · 들이받은 기둥 · 가장 긴 도미노 · 불붙은 적', rs => ['spark', 'stone', 'ram', 'domino', 'burn'].map(k => f1(mean(rs.map(r => r.react[k])))).join(' · '));
  row('남은 적', avg(r => r.foes - r.kills.terrain - r.kills.direct));
  console.log(`\n지형 / 사격 = **${f2(ratio)}배**. 같은 씨앗끼리 견준 값: 가장 낮은 판 ${f2(pairs[0])}, 가운데 ${f2(at(0.5))}, 가장 높은 판 ${f2(pairs[pairs.length - 1])}. 1.5~2.5배에 든 판 ${pairs.filter(x => x >= 1.5 && x <= 2.5).length}/${N}`);
  if (each) out.terrain.forEach((r, i) => console.log(i + 1, r.how, f1(r.time), f2(per(r)), '|', out.direct[i].how, f1(out.direct[i].time), f2(per(out.direct[i])), '|', out.mix[i].how, f1(out.mix[i].time), f2(per(out.mix[i]))));
  process.exitCode = ratio >= 1.5 && ratio <= 2.5 ? 0 : 1;
})();
module.exports = { play };
