/* 적의 예고 비켜 주기. 큰 마법의 층은 빛과 겹쳐 그리므로, 그냥 두면 벽돌과 먼지와 얼음판과 어둠이 붉은 예고를 덮는다.
   게임의 마법(src/vfx.ts)이 쓰는 셰이더(fx-warn.glsl)와 값을 그대로 빌려, 예고 위에서만 우리 그림이 옅어진다. 예고가 없으면 그림은 한 점도 달라지지 않는다.
     땅에 누운 것은 onWarn(xz), 서거나 뜬 것은 seeWarn(세계 자리)을 쓴다. 겹쳐 그리는 얼음과 안개는 외곽선에서 완전히 걷어 낸다 */
import WARN from './shaders/fx-warn.glsl';

const KEEP = 6; // 한꺼번에 비켜 주는 예고의 수. src/vfx-parts.ts의 KEEP과 같아야 한다 (docs/golden-barrage.test.mts와 docs/ice-spells.test.mts가 본다)
interface Slot { value: any }
export interface Warned { uKeep: Slot; uKeepR: Slot; uKeepHeight: Slot; uKeepOn: Slot }
/* 예고가 없는 처음 값. 도구 상자는 게임을 모르므로, 값은 얹는 자리(src/arc-host.ts)가 heed로 이어 준다 */
const own = (): Warned => ({ uKeep: { value: Array.from({ length: KEEP }, () => new THREE.Vector4()) }, uKeepR: { value: new Array(KEEP).fill(0) }, uKeepHeight: { value: new Array(KEEP).fill(0) }, uKeepOn: { value: new THREE.Vector2(0, 0) } });
/* 게임의 값을 가리키게 한다. 베끼지 않으므로 게임이 고친 것이 그 프레임에 바로 보인다 */
const heed = (u: Partial<Warned>, game: Warned): void => { for (const k of ['uKeep', 'uKeepR', 'uKeepHeight', 'uKeepOn'] as const) { const s = u[k]; if (s && game[k]) s.value = game[k].value; } };
const ArcWarn = { KEEP, GLSL: `#define KEEP ${KEEP}\n` + WARN + '\n', own, heed };
export default ArcWarn;
