/* 마탑의 치수와 자리. 그림은 mage-tower.ts, 설계와 까닭은 docs/PLAN_TOWER.md에 있다.
   높이는 모두 마을 땅(0)에서 잰다. 탑은 걷는 땅 밖에 서고 부서지지 않는다. 들판에서 몸이 닿는 것은 층계 문의 기둥 둘뿐이다.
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
// 고리의 홀은 들판과 별개인 좌표계다. 남쪽(+z) 문 안에서 북쪽의 시험장을 본다.
const HALL = { radius: 16, height: 40, seal: 4.5, door: 2.3, master: { x: -4.88, z: -3.1 },
  start: { x: 0, z: 11, yaw: 0, pitch: -0.09 }, back: { x: GATE.x, z: GATE.z + 4, yaw: Math.PI, pitch: -0.15 } };
// 층은 장소이고 서클은 성장 단계다. 방문만으로 마법이나 시험이 해금되지는 않는다.
const floors = [
  { level:1, name:'고리의 홀', icon:'growth', job:'', accent:'#72dffb', title:'마탑 스승', spell:'' },
  { level:2, name:'시험의 방', icon:'gear', job:'', accent:'#72acff', title:'서클 승급', spell:'수호 문장 깨우기' },
  { level:3, name:'중력의 궤도', icon:'gravity', job:'gravity-mage', accent:'#5acbff', title:'중력술사', spell:'중력 뒤집기' },
  { level:4, name:'시간의 종루', icon:'time', job:'time-mage', accent:'#ffc463', title:'시간술사', spell:'시곗바늘 되감기' },
  { level:5, name:'공간의 회랑', icon:'space', job:'space-mage', accent:'#62ffcf', title:'공간술사', spell:'공간 접기' },
  { level:6, name:'그림자 정원', icon:'shadow', job:'shadow-mage', accent:'#c28aff', title:'그림자술사', spell:'그림자 부르기' },
  { level:7, name:'언령의 서고', icon:'word', job:'word-mage', accent:'#ff8962', title:'언령술사', spell:'주문 읽기' },
  { level:8, name:'원소의 제단', icon:'origin', job:'origin', accent:'#50e2e6', title:'원소의 길', spell:'원소 공명' },
  { level:9, name:'하늘마당', icon:'mastery', job:'', accent:'#ffcf71', title:'스승과의 대결', spell:'별자리 깨우기' },
];
const upstairs = { x:0, z:8.5, yaw:0, pitch:-.08 };
const radius = (level:number) => level===2 ? 16 : level===9 ? 15 : level===1 ? HALL.radius : 13;
const forks = (level:number) => level>=3 && level<=7;
const shrine = { x:6.8,z:-3 };
const relic = { x:0,z:-7.5 };
const destination = (job:string) => job ? floors.find(f=>f.job===job)?.level : undefined;
const jobs = ['time-mage', 'shadow-mage', 'gravity-mage', 'word-mage', 'space-mage'];
const alcoves = jobs.map((job, i) => {
  const angle = (i - 2) * Math.PI / 4;
  return { job, x: Math.sin(angle) * 14.5, z: -Math.cos(angle) * 14.5, angle };
});
// 문 바깥에서 안쪽으로 가로질러야 한다. 옆 기둥을 스치거나 마을로 나올 때는 발동하지 않는다.
function crossesGate(x: number, z: number, toX: number, toZ: number, body: number) {
  if (!state.on || z <= GATE.z || toZ > GATE.z) return false;
  const at = x + (toX - x) * (GATE.z - z) / (toZ - z);
  return Math.abs(at - GATE.x) < GATE.half - GATE.post - body;
}
function hallSpot(x: number, z: number, level = 1) {
  if (level !== 1) {
    if (Math.abs(x) <= HALL.door && z >= radius(level)-3.5) return 'exit';
    if (forks(level) && Math.hypot(Math.abs(x)-shrine.x,z-shrine.z) < 2.75) return x<0 ? 'left' : 'right';
    if (Math.hypot(x-relic.x,z-relic.z) < 4.6) return 'relic';
    if (Math.hypot(x,z) <= 3.3) return 'center';
    return '';
  }
  if (Math.abs(x) <= HALL.door && z >= 12.5) return 'exit';
  if (Math.hypot(x - HALL.master.x, z - HALL.master.z) <= 2.5) return 'master';
  if (Math.hypot(x, z) <= HALL.seal) return 'trial';
  if (Math.hypot(Math.abs(x) - 10.25, z - 10.25) < 3) return 'records';
  return alcoves.find(a => Math.hypot(x - a.x, z - a.z) < 3.4)?.job || '';
}
function hallMove(x: number, z: number, body: number, level = 1) {
  function avoid(cx:number, cz:number, r:number) {
    const dx = x-cx, dz = z-cz;
    const d = Math.hypot(dx,dz), gap = body+r;
    if (d < gap) {
      x = cx + (d ? dx/d : 0)*gap;
      z = cz + (d ? dz/d : 1)*gap;
    }
  }
  if (level === 1) avoid(HALL.master.x,HALL.master.z,.54);
  else {
    avoid(relic.x,relic.z,2.25);
    const sign = x<0 ? -1 : 1;
    if (forks(level)) avoid(shrine.x*sign,shrine.z,.76);
    if (level === 2) {
      avoid(4.9*sign,-10.7,.6);
      avoid(4.8*sign,-7.5,.65);
    }
  }
  const limit = radius(level);
  // 원형 벽과 같은 곡률로 문 가장자리까지 걸어서 나갈 수 있게 한다.
  const door = Math.abs(x) <= HALL.door && z > 0 && Math.hypot(x,z) >= limit-1;
  const k = Math.min(1, (limit-.5-body) / Math.max(.01,Math.hypot(x,z)));
  return { x:x*k, z:z*k, door };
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

export default { floors, upstairs, radius, forks, shrine, relic, destination, HALL, alcoves, crossesGate, hallMove, hallSpot, AT, HIGH, PLINTH, TIERS, EAVE, NECK, CROWN, ORB, CLOUD, GATE, STAIRS, HAZE, DEPTH, LOD, state, covers, hides, posts, stairY, foot, depth, hazeCap };
