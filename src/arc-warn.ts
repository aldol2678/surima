/* 적의 예고 비켜 주기. 큰 마법의 층은 게임이 예고(그리기 순서 6)를 다 그린 뒤에 얹히므로, 그냥 두면 벽돌과 먼지와 어둠이 붉은 예고를 덮는다.
   게임의 마법(src/vfx.ts)이 쓰는 셰이더(fx-warn.glsl)와 값을 그대로 빌려, 예고 위에서만 우리 그림이 옅어진다. 예고가 없으면 그림은 한 점도 달라지지 않는다.
     땅에 누운 것은 onWarn(xz), 서거나 뜬 것은 seeWarn(세계 자리)을 쓴다. 옅어지는 정도도 게임의 것(누운 것 0.82, 선 것 0.8 안쪽)을 따른다 */
import WARN from './shaders/fx-warn.glsl';

const KEEP = 6; // 한꺼번에 비켜 주는 예고의 수. src/vfx-parts.ts의 KEEP과 같아야 한다 (docs/golden-barrage.test.mts가 본다)
interface Slot { value: any }
export interface Warned { uKeep: Slot; uKeepR: Slot; uKeepOn: Slot }
/* 예고가 없는 처음 값. 도구 상자는 게임을 모르므로, 값은 얹는 자리(src/arc-host.ts)가 heed로 이어 준다 */
const own = (): Warned => ({ uKeep: { value: Array.from({ length: KEEP }, () => new THREE.Vector4()) }, uKeepR: { value: new Array(KEEP).fill(0) }, uKeepOn: { value: new THREE.Vector2(0, 0) } });
/* 게임의 값을 가리키게 한다. 베끼지 않으므로 게임이 고친 것이 그 프레임에 바로 보인다. on(예고의 수, 바닥 높이)만 따로 받는다:
   들판에서 게임은 높이를 늘 0으로 두는데(자국의 높이는 파인 땅의 지도에서 얻으므로), 언덕이나 분화구의 솟은 둘레에서는 비켜 줄 자리가 예고에서 어긋난다 */
const heed = (u: Partial<Warned>, game: Warned, on: Slot = game.uKeepOn): void => { for (const k of ['uKeep', 'uKeepR'] as const) { const s = u[k]; if (s) s.value = game[k].value; } if (u.uKeepOn) u.uKeepOn.value = on.value; };
/* 예고가 놓인 높이. 게임(src/field-view.ts의 over)은 예고가 덮는 땅에서 가장 높은 곳에 표시를 올린다. 줄이면 줄을 따라, 둥글면 둘레를 따라 열두 곳을 본다 */
const perch = (x0: number, z0: number, x1: number, z1: number, r: number, low: (x: number, z: number) => number): number => {
  let top = Math.max(0, low(x0, z0)); const line = Math.hypot(x1 - x0, z1 - z0) > 0.01;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, u = i / 11; top = Math.max(top, line ? low(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u) : low(x0 + Math.sin(a) * r, z0 + Math.cos(a) * r)); } return top;
};
const ArcWarn = { KEEP, GLSL: `#define KEEP ${KEEP}\n` + WARN + '\n', own, heed, perch };
export default ArcWarn;
