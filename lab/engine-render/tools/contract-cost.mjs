// 엔진 계약의 CPU 몫을 나눠 잰다 (GL 없이, 이 컴퓨터).   node lab/engine-render/tools/contract-cost.mjs
import { createRenderFrame, frameChecksum } from '../engine/renderer/src/frame.mjs';
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const [name, per] of [['지금 계약(조각마다 엔티티 2개: 위치 + 쿼터니언 우회)', 2], ['쿼터니언 칸이 생겼다고 칠 때(조각마다 1개)', 1]]) {
  const make = () => ({ version: 1, tick: 1, worldId: 'w', events: [], entities: Array.from({ length: 475 * per }, (_, i) => ({ id: i + 1, kind: 'p12.3', x: i * 0.37, y: Math.sin(i), z: -i * 0.11, yaw: 0.1 * i, scale: 1 })) });
  const b = [], v = [], c = [];
  for (let i = 0; i < 1500; i++) { const t0 = performance.now(), f = make(), t1 = performance.now(), r = createRenderFrame(f), t2 = performance.now(); if (!r.ok) throw Error(r.error.message); frameChecksum(r.value); const t3 = performance.now(); if (i > 300) { b.push(t1 - t0); v.push(t2 - t1); c.push(t3 - t2); } }
  console.log(`${name}: 만들기 ${med(b).toFixed(2)}, 검증·동결 ${med(v).toFixed(2)}, 체크섬 ${med(c).toFixed(2)} ms (중앙값)`);
}
