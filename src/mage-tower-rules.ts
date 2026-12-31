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
// 층 번호는 출입 서클이다. 같은 직업의 방은 여러 층에 있어도 고유한 문장과 스승을 공유한다.
const floors = [
  {level:1,name:'고리의 홀',icon:'growth',accent:'#72dffb',title:'기초 원소',study:'원소 교실',spell:'원소 깨우기'},
  {level:2,name:'융합의 홀',icon:'steam',accent:'#63efbf',title:'원소 조합',study:'조합 공방',spell:'두 원소 잇기'},
  {level:3,name:'서약의 홀',icon:'job',accent:'#ffae71',title:'첫 전직',study:'문장 회관',spell:'일곱 문장 켜기'},
  {level:4,name:'뇌광의 홀',icon:'lightning',accent:'#ffe571',title:'번개 조합',study:'번개 실험실',spell:'전류 흘리기'},
  {level:5,name:'소나기 홀',icon:'storm',accent:'#7cafff',title:'국지 날씨',study:'비구름 온실',spell:'소나기 부르기'},
  {level:6,name:'분기의 홀',icon:'origin',accent:'#ff99c6',title:'갈래와 원소',study:'가르기 도장',spell:'고리 가르기'},
  {level:7,name:'창공의 홀',icon:'wind',accent:'#7af2ed',title:'광역 날씨',study:'기상 관측소',spell:'사계절 돌리기'},
  {level:8,name:'겹고리 홀',icon:'crystal',accent:'#c3a0ff',title:'상위 마법',study:'겹고리 서실',spell:'룬 포개기'},
  {level:9,name:'정점의 홀',icon:'mastery',accent:'#ffcd76',title:'대마법',study:'별빛 천문대',spell:'아홉 고리 밝히기'},
];
const themes = [
  { theme:1, name:'고리의 홀', icon:'growth', job:'', accent:'#72dffb', title:'마탑 스승', spell:'' },
  { theme:2, name:'시험의 방', icon:'gear', job:'', accent:'#72acff', title:'서클 승급', spell:'수호 문장 깨우기' },
  { theme:3, name:'중력의 궤도', icon:'gravity', job:'gravity-mage', accent:'#5acbff', title:'중력술사', spell:'중력 뒤집기' },
  { theme:4, name:'시간의 종루', icon:'time', job:'time-mage', accent:'#ffc463', title:'시간술사', spell:'시곗바늘 되감기' },
  { theme:5, name:'공간의 회랑', icon:'space', job:'space-mage', accent:'#62ffcf', title:'공간술사', spell:'공간 접기' },
  { theme:6, name:'그림자 정원', icon:'shadow', job:'shadow-mage', accent:'#c28aff', title:'그림자술사', spell:'그림자 부르기' },
  { theme:7, name:'언령의 서고', icon:'word', job:'word-mage', accent:'#ff8962', title:'언령술사', spell:'주문 읽기' },
  { theme:8, name:'원소의 제단', icon:'origin', job:'origin', accent:'#50e2e6', title:'원소의 길', spell:'원소 공명' },
  { theme:9, name:'하늘마당', icon:'mastery', job:'', accent:'#ffcf71', title:'스승과의 대결', spell:'별자리 깨우기' },
  { theme:10, name:'수업실', icon:'book', job:'', accent:'#72dffb', title:'수업', spell:'' },
  { theme:11, name:'서리의 온실', icon:'ice', job:'frost-mage', accent:'#85edff', title:'빙결술사', spell:'서리꽃 피우기' },
  { theme:12, name:'불씨의 화로', icon:'fire', job:'flame-mage', accent:'#ff723d', title:'화염술사', spell:'화로에 숨 불어넣기' },
];
const upstairs = { x:0, z:8.5, yaw:0, pitch:-.08 };
const radius = (theme:number) => theme===2 ? 16 : theme===9 ? 15 : theme===1 ? HALL.radius : 13;
const forks = (theme:number, level:number) => {
  const job=themes[theme-1]?.job;
  return level>=6 && !!job && job!=='origin';
};
// 입구에서 오른쪽. 중앙 마법진으로 곧장 걸어가는 길은 비워 둔다.
const mentor = { x:2.8, z:2.3, reach:2.55 };
const mentors: Record<number,{name:string; greeting:string; advice:string; lesson:string}> = {
  3:{name:'바루', greeting:'저 돌들이 떨어지지 않는 게 신기한가? 실은 모두 한 점을 향해 끊임없이 떨어지고 있지.',
    advice:'무게의 중심을 찾는 눈부터 기르게. 낙성술사는 별을 떨어뜨리고, 조수술사는 밀물처럼 적을 끌어오지.',
    lesson:'흩어진 적들 사이에 닻을 던져 보게. 다들 한 점으로 모인 순간, 땅에서 발이 떨어질 걸세.'},
  4:{name:'세온', greeting:'종이 울리기 직전에 도착했네요. 어제의 당신도 그랬어요. 오늘은 어떤 시간을 찾으러 왔나요?',
    advice:'흘러간 한순간을 다시 붙잡는 회귀술사와 다가올 한순간을 바꾸는 운명술사. 어느 쪽이 마음에 드나요?',
    lesson:'적이 손을 드는 순간에 모래시계를 눕혀요. 공격을 끊고, 다음 발걸음까지 늦출 수 있어요.'},
  5:{name:'라엘', greeting:'문을 몇 개나 지나왔어? 여긴 첫 번째 문과 마지막 문을 맞대 놓은 곳이야.',
    advice:'공간을 나누면 내가 둘이 되고, 늘리면 내 몸이 산만 해지지. 분신술사와 거인술사의 출발점은 같아.',
    lesson:'포위됐을 땐 발밑의 틈을 벌려 봐. 적이 밀려난 사이에 블링크로 빠져나오는 거야.'},
  6:{name:'월하', greeting:'쉿. 네 그림자가 먼저 와서 꽃을 구경하고 있더구나. 달빛을 가리지 않게 이리 앉으렴.',
    advice:'꿈속으로 들어가면 몽환술사, 그늘 깊은 곳으로 내려가면 심연술사란다. 둘 다 두려움을 다루는 법을 배우지.',
    lesson:'저 달을 손으로 가려 보렴. 적의 눈앞이 어두워지는 그 순간에 그림자를 밟아 발까지 묶는 거야.'},
  7:{name:'이솔', greeting:'책이 저절로 넘어가죠? 누군가 제 이름을 불러 주길 기다리는 말들이에요. 당신은 어떤 말을 찾나요?',
    advice:'말에 숨을 불어넣는 창생술사와 먹으로 그 형상을 붙드는 서화술사. 어느 쪽이든 첫 획이 중요해요.',
    lesson:'한 호흡에 외치세요. “드러나라!” 상대가 움찔할 때 드러난 약점을 겨누면 됩니다.'},
  8:{name:'아루', greeting:'불꽃 옆의 물방울이 보이나? 둘은 만나자마자 새로운 모습이 되지. 자네도 처음 배운 마법을 기억하나?',
    advice:'여섯 번째 고리를 열 때까지 직업 마법을 시전하지 않은 이에게 원소의 길이 열리지. 배우거나 장착만 했다면 괜찮네.',
    lesson:'물로 적을 적시고 얼음으로 그 자리에 붙들게. 두 원소를 잇는 순서가 힘을 만드는 법이지.'},
  11:{name:'설하', greeting:'얼음꽃이 벌어지는 소리가 들려? 서리 바늘이 닿은 뒤 서두르지 말고 반 박자를 기다려 봐.',
    advice:'가장 먼저 얼릴 적을 골라. 나머지가 어디로 피하는지 봐야 하거든. 빙하술사는 무리를 몰고 봉인술사는 돌진을 끊지.',
    lesson:'물기를 지우기 전에 다음 목표를 정해 봐. 빙옥을 벗어나면 사슬이 끊기니 적들이 모였을 때 써.'},
  12:{name:'단휘', greeting:'여기 작은 불씨가 보이지? 서둘러 터뜨리지 말고 누가 그 곁을 지나가는지 지켜봐.',
    advice:'다 태울 필요는 없어. 불을 끊을 자리부터 정해 봐. 들불술사는 불길을 잇고 폭렬술사는 심지를 묶지.',
    lesson:'불씨를 하나 남기면 다음 파동을 준비할 수 있어. 손에 갈무리한 뒤엔 젖은 적에게도 불씨를 새길 수 있지.'},
};
const shrine = { x:6.8,z:-3 };
const relic = { x:0,z:-7.5 };
const bays:Record<string,number> = {study:-1,trial:1,'time-mage':-4,'shadow-mage':-2,'gravity-mage':0,'word-mage':2,origin:3,'space-mage':4,'frost-mage':-3,'flame-mage':5};
const layouts = floors.map(({level,name,icon,accent,study,spell})=>{
  const rooms = [
    {...themes[0],level,id:'hall',name,icon,accent,title:'중앙 홀'},
    {...themes[9],level,id:'study',name:study,accent,title:level+'서클 수업',spell},
    {...themes[level===9 ? 8 : 1],level,id:'trial'},
    ...themes.filter(t=>t.job && level>=(t.job==='origin'?6:3)).map(t=>({...t,level,id:t.job})),
  ];
  const portals = rooms.slice(1).map(room=>{
    const bay=bays[room.id], angle=bay*Math.PI/8;
    return {...room,bay,angle,x:Math.sin(angle)*14.5,z:-Math.cos(angle)*14.5};
  });
  return {rooms,portals};
});
const rooms = (level:number) => layouts[level-1]?.rooms || [];
const portals = (level:number) => layouts[level-1]?.portals || [];
const roomAt = (level:number,id='hall') => rooms(level).find(r=>r.id===id);
const canEnter = (circle:number,level:number,id='hall') =>
  Number.isInteger(circle) && Number.isInteger(level) && circle<=floors.length && level<=circle && !!roomAt(level,id);
const firstRoom = (job:string) => {
  if (job) for (const layout of layouts) {
    const room=layout.rooms.find(r=>r.job===job);
    if (room) return room;
  }
};
type Room = (typeof layouts)[number]['rooms'][number];
// 8·9층은 공통 주문이 없어 수업실에서 같은 서클의 직업별 주문을 함께 비교한다.
function inLesson(room:Room, spell:{circle:number; class?:string|null}) {
  return spell.circle===room.level && (room.job ? spell.class===room.job :
    room.id==='study' && (!spell.class || room.level>=8));
}
const entrance = layouts[0].rooms[0];
// 문 바깥에서 안쪽으로 가로질러야 한다. 옆 기둥을 스치거나 마을로 나올 때는 발동하지 않는다.
function crossesGate(x: number, z: number, toX: number, toZ: number, body: number) {
  if (!state.on || z <= GATE.z || toZ > GATE.z) return false;
  const at = x + (toX - x) * (GATE.z - z) / (toZ - z);
  return Math.abs(at - GATE.x) < GATE.half - GATE.post - body;
}
function hallSpot(x: number, z: number, {theme,level}:Room = entrance) {
  if (theme !== 1) {
    if (Math.abs(x) <= HALL.door && z >= radius(theme)-3.5) return 'exit';
    if (mentors[theme] && Math.hypot(x-mentor.x,z-mentor.z) <= mentor.reach) return 'mentor';
    if (forks(theme,level) && Math.hypot(Math.abs(x)-shrine.x,z-shrine.z) < 2.75) return x<0 ? 'left' : 'right';
    if (Math.hypot(x-relic.x,z-relic.z) < 4.6) return 'relic';
    if (Math.hypot(x,z) <= 3.3) return 'center';
    return '';
  }
  if (Math.abs(x) <= HALL.door && z >= 12.5) return 'exit';
  if (Math.hypot(x - HALL.master.x, z - HALL.master.z) <= 2.5) return 'master';
  if (Math.hypot(x, z) <= HALL.seal) return 'promotion';
  // 5번 벽감과 6번 기록의 벽까지의 중심 거리 5.65m 안에서 두 판정이 겹치지 않게 한다.
  if (Math.hypot(Math.abs(x) - 10.25, z - 10.25) < (x>0 && level>=3 ? 2.8 : 3)) return 'records';
  return portals(level).find(a => Math.hypot(x-a.x,z-a.z) < 2.78)?.id || '';
}
function hallMove(x: number, z: number, body: number, {theme,level}:Room = entrance) {
  function avoid(cx:number, cz:number, r:number) {
    const dx = x-cx, dz = z-cz;
    const d = Math.hypot(dx,dz), gap = body+r;
    if (d < gap) {
      x = cx + (d ? dx/d : 0)*gap;
      z = cz + (d ? dz/d : 1)*gap;
    }
  }
  if (theme === 1) avoid(HALL.master.x,HALL.master.z,.54);
  else {
    avoid(relic.x,relic.z,2.25);
    if (mentors[theme]) avoid(mentor.x,mentor.z,.54);
    const sign = x<0 ? -1 : 1;
    if (forks(theme,level)) avoid(shrine.x*sign,shrine.z,.76);
    if (theme === 2) {
      avoid(4.9*sign,-10.7,.6);
      avoid(4.8*sign,-7.5,.65);
    }
  }
  const limit = radius(theme);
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

export default { mentor, mentors, floors, themes, rooms, roomAt, inLesson, firstRoom, portals, canEnter, upstairs, radius, forks, shrine, relic, HALL, crossesGate, hallMove, hallSpot, AT, HIGH, PLINTH, TIERS, EAVE, NECK, CROWN, ORB, CLOUD, GATE, STAIRS, HAZE, DEPTH, LOD, state, covers, hides, posts, stairY, foot, depth, hazeCap };
