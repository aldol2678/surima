/* 마탑의 치수와 자리. 그림은 mage-tower.ts, 설계와 까닭은 docs/PLAN_TOWER.md에 있다.
   높이는 모두 마을 땅(0)에서 잰다. 탑은 걷는 땅 밖에 서고 부서지지 않는다. 몸이 닿는 것은 층계 문의 기둥 둘뿐이다.
   주소에 ?tower=0을 붙이면 탑 없이 연다 (같은 자리에서 탑이 있을 때와 없을 때의 프레임을 견주려는 것). */
const AT = { x: 2, z: -92 }, HIGH = 300;
// 기단 세 겹: 한 변의 절반, 아래, 위
const PLINTH = [[26, 2, 8], [24, 8, 16], [22, 16, 24]] as const;
// 아홉 단: 위로 갈수록 낮고 좁다 (한 단이 앞 단의 0.93배). 한 단이 한 서클이다
const TIERS = (() => { const list: { y0: number; y1: number; half: number }[] = []; let y = 24, tall = 28.6; for (let i = 0; i < 9; i++) { list.push({ y0: y, y1: +(y + tall).toFixed(1), half: 18 - i * 0.8 }); y = list[i].y1; tall *= 0.93; } return list; })();
const EAVE = 1.35;                                   // 지붕돌이 몸돌보다 나온 비율
const NECK = { r: 9.5, y0: TIERS[8].y1, y1: 246 };   // 아홉째 지붕돌과 관 사이의 가는 목. 구름 띠가 여기 걸린다
const CROWN = { r: 22, y0: 246, wide: 258, y1: 270 };
const ORB = { y: 287, r: 6 };
const CLOUD = { y0: 224, y1: 246, r: 75, dense: 150, thin: 400, least: 0.25 }; // 가까울수록 짙다: dense(m) 안에서 짙고 thin 밖에서 least만 남는다
const GATE = { x: 2, z: -47, half: 5, high: 9, post: 0.9, near: 7 }; // 층계 문. near: 이만큼 다가가면 한 줄을 띄운다
/* 큰 층계: 보는 것이고 오르지 않는다. 가로 20 m. flights: [z0, y0, z1, y1]. 산자락의 땅보다 늘 높게 잡았다.
   걷는 땅의 끝이 비스듬해서(서쪽은 z −52, 동쪽은 −55.5까지 걷는다) 층계의 밑동은 세로 띠(strip m)마다 걷는 땅이 끝난 곳에서 시작한다 (foot) */
const STAIRS = { half: 10, high: 24, z0: -52.7, z1: -70, strip: 2, flights: [[-52.7, 0.6, -57, 6.9], [-57, 6.9, -70, 24]] } as const;
// 층계의 z에서의 높이
function stairY(z: number): number { for (const [z0, y0, z1, y1] of STAIRS.flights) if (z >= z1) return y0 + (y1 - y0) * Math.max(0, z0 - z) / (z0 - z1); return STAIRS.high; }
// x0~x1 띠의 층계가 시작하는 z. edge: 걷는 땅의 끝까지의 거리(안이 음수, FieldRules.edge). 몸(반지름 0.4 m)이 닿는 곳보다 0.3 m 뒤다
function foot(x0: number, x1: number, edge: (x: number, z: number) => number): number {
  let far: number = STAIRS.z0; for (let i = 0; i <= 4; i++) { const x = x0 + (x1 - x0) * i / 4; let z = GATE.z; while (z > STAIRS.z1 && edge(x, z) < 0.3) z -= 0.1; far = Math.min(far, z); } return +far.toFixed(1);
}
const HAZE = { low: 0.6, top: 0.35 };                // 탑만 흐림을 여기서 멈춘다 (밑, 꼭대기)
const DEPTH = { from: 0.85, max: 0.999995 };         // 카메라가 그리는 거리의 이 비율부터 깊이를 눌러 담는다
const LOD = { near: 300, mid: 1300, phone: 0.8 };    // 이보다 멀면 간단한 모양으로 바꾼다 (m). 폰은 near에 phone을 곱한다
const state = { on: typeof location === 'undefined' || !/[?&]tower=0(&|$)/.test(location.search) };

// 탑, 큰 층계, 층계 문이 덮는 땅인가. 그 자리의 나무는 그리지도 부딪히지도 않는다 (나무 목록은 그대로 둔다)
function covers(x: number, z: number): boolean {
  if (Math.max(Math.abs(x - AT.x), Math.abs(z - AT.z)) < PLINTH[0][0] + 2) return true;
  if (z < STAIRS.z0 + 0.5 && z > AT.z && Math.abs(x - GATE.x) < STAIRS.half + 3) return true;
  return Math.abs(x - GATE.x) < GATE.half + 2.5 && Math.abs(z - GATE.z) < 4.5;
}
const hides = (x: number, z: number) => state.on && covers(x, z);
// 층계 문의 기둥: FieldRules.solids와 같은 꼴 [x, z, 반지름, 높이]
function posts(): number[][] { return state.on ? [[GATE.x - GATE.half, GATE.z, GATE.post, GATE.high], [GATE.x + GATE.half, GATE.z, GATE.post, GATE.high]] : []; }
/* 카메라에서 d(m) 떨어진 점의 깊이(-1~1). 그리는 거리의 끝(far)보다 먼 곳도 잘리지 않게, far × DEPTH.from부터는 남은 깊이에 눌러 담는다.
   그 앞에서는 다른 물체와 같은 값이라 가까운 땅과 나무가 탑을 그대로 가린다. 셰이더(mage-tower-depth.glsl)가 같은 식을 쓴다 */
function depth(d: number, near: number, far: number): number {
  const a = (far + near) / (far - near), b = 2 * far * near / (far - near), from = far * DEPTH.from, z0 = a - b / from;
  return d <= from ? a - b / Math.max(d, near) : z0 + (DEPTH.max - z0) * (1 - from / d);
}
const hazeCap = (y: number) => HAZE.low + (HAZE.top - HAZE.low) * Math.max(0, Math.min(1, y / HIGH));

export default { AT, HIGH, PLINTH, TIERS, EAVE, NECK, CROWN, ORB, CLOUD, GATE, STAIRS, HAZE, DEPTH, LOD, state, covers, hides, posts, stairY, foot, depth, hazeCap };
