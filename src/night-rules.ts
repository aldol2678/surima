/* 9서클 "바닥 없는 밤"(s155)의 판정: 언제, 얼마나 넓게, 얼마나 세게 당기고 때리는가. 순수 함수뿐이고 화면도 물리도 모른다.
 * 점화(0~1초) → 흡입(1~3.5초, 끌림과 지속 피해) → 압축(3.5~4.5초, 붙든 채 정적) → 방출(4.5초, 한 번의 큰 피해와 그릇 모양의 땅).
 * 차례대로 부르는 것은 index.html의 swallow, 남는 땅은 dig-rules.ts의 bowl, 주문의 계획에 적는 것은 growth-magic.ts다.
 * T의 값은 모아의 제안에서 시작한 기본값이다. 알돌이 정한 것은 깊이 11 m(dig-rules.ts)와 '주인공도 약하게 끌린다'뿐이다. 얼마나 약한지(hero)는 우리가 고른 값이다. */
const T = {
  /** 끌림과 피해의 반지름(m): [충전 0, 완전 충전에서 더해지는 만큼]. 완전 충전 14 m. 유성과 같다 */
  radius: [2.5, 11.5] as [number, number],
  /** 때(초): 끌기 시작, 다 끌어모음, 방출 */
  pull: 1, shut: 3.5, burst: 4.5,
  /** 피해 480을 나누는 몫. ticks에 같은 크기로 나눠 주는 지속 피해와, 방출의 한 번. 가장자리 감쇠는 둘 다 다른 주문과 같다(invasion-rules.js의 EDGE) */
  share: { hold: 0.5, burst: 0.5 },
  /** 지속 피해가 들어가는 때. 맞은 적은 하얗게 번쩍이므로 1초에 두 번까지만 둔다 */
  ticks: [1.5, 2, 2.5, 3, 3.5],
  /** 끌림(m/s). 가운데에서의 거리에 반비례한다. edge: 반지름 14 m인 밤의 가장자리에서 안쪽으로(좁은 밤은 그만큼 느리다), most: 아무리 가까워도 이보다 빠르지 않다
      spin: 안쪽으로 가는 빠르기에 대한 옆으로 도는 빠르기의 몫(둘이 합쳐 나선이 된다), ease: 다 세지기까지의 초
      ring: 끌려온 적이 맴도는 고리의 반지름(m), soft: 고리에 이만큼(m) 다가오면 안쪽으로 가던 것이 도는 것으로 바뀐다, whirl: 고리를 도는 빠르기 [흡입, 압축] */
  drag: { edge: 3.5, most: 12, spin: 0.7, ease: 0.35, ring: 1.2, soft: 1.5, whirl: [6, 10] as [number, number] },
  /** 쏜 주인공도 약하게 끌린다. hold: 같은 자리의 적이 안쪽으로 끌리는 빠르기의 몫(0이면 끌리지 않는다). 옆으로는 돌리지 않는다: 가려는 쪽과 어긋나면 조작이 미끄럽다
      stop: 완전 충전에서 가운데로부터 이만큼(m) 앞에서 멎는다(좁은 밤은 그만큼 가깝다). 가만히 서 있어도 제 마법과 모인 적 속으로 빨려 들지 않는다. 더 안쪽이면 도는 땅과 흙덩이가 렌즈를 스쳐 1초에 세 번 넘게 번쩍인다(5 m에서 재니 넘었다), soft: 이만큼(m) 앞에서부터 느려진다 */
  hero: { hold: 1 / 3, stop: 7, soft: 1.5 },
  /** 방출이 바깥으로 미는 속도(m/s)와 띄우는 비율. 우두머리는 밀리지 않는다 */
  out: { push: 4, lift: 0.6 },
};

type Foe = { x: number; y: number; z: number; dead?: boolean; hold?: boolean; mill?: unknown };
type Body = { radius: number; height: number; firm?: number };
const STEP = 1 / 240; // 끌림을 셈하는 잘게 나눈 시간. 한 프레임이 길어도 같은 길을 간다

/** 이 적을 끄는가. 닿는 자리는 피해와 같은 규칙으로 잰다(몸의 겉면까지). 밀리지 않는 적(firm 0: 이끼거인, 늪왕, 고목)과 방앗간은 끌지 않는다 */
function grips(f: Foe, k: Body, at: { x: number; y: number; z: number }, r: number): boolean {
  if (f.dead || f.hold || f.mill || k.firm === 0) return false;
  return Math.hypot(Math.max(0, Math.hypot(f.x - at.x, f.z - at.z) - k.radius), Math.max(0, at.y - (f.y + k.height), f.y - at.y)) <= r;
}

/** 가운데에서 본 자리 (x, z)에 있던 것이 a초에서 b초까지 끌려간 자리 */
function drag(x: number, z: number, r: number, a: number, b: number): [number, number] {
  a = Math.max(a, T.pull); b = Math.min(b, T.burst); if (!(b > a)) return [x, z];
  const D = T.drag, ring = Math.min(D.ring, r * 0.3), n = Math.ceil((b - a) / STEP - 1e-9), h = (b - a) / n; let d = Math.hypot(x, z), w = d > 1e-3 ? Math.atan2(x, z) : 0;
  for (let i = 0; i < n; i++) {
    const t = a + (i + 0.5) * h, on = Math.min(1, (t - T.pull) / D.ease), near = Math.max(-1, Math.min(1, (d - ring) / D.soft)), v = Math.min(D.most, D.edge * r * r / 14 / Math.max(d, 0.1)) * on, whirl = D.whirl[t < T.shut ? 0 : 1] * Math.min(1, r / 14 * 2) * on;
    d -= v * near * h; w += (v * D.spin * Math.max(0, near) + whirl * (1 - Math.abs(near))) / Math.max(d, ring) * h;
  }
  return [Math.sin(w) * d, Math.cos(w) * d];
}

/** 가운데에서 본 자리 (x, z)에 있던 주인공이 a초에서 b초까지 끌려간 자리. 가운데로 곧장, 적의 hold배로. 몸의 한가운데가 반지름 안에 있어야 끌린다 */
function tug(x: number, z: number, r: number, a: number, b: number): [number, number] {
  a = Math.max(a, T.pull); b = Math.min(b, T.burst); const D = T.drag, H = T.hero, k = r / 14, from = Math.hypot(x, z), stop = H.stop * k; if (!(b > a) || from > r || from <= stop) return [x, z];
  const n = Math.ceil((b - a) / STEP - 1e-9), h = (b - a) / n; let d = from;
  for (let i = 0; i < n; i++) d -= H.hold * Math.min(D.most, D.edge * r * k / d) * Math.min(1, (a + (i + 0.5) * h - T.pull) / D.ease) * Math.min(1, (d - stop) / (H.soft * k)) * h;
  return [x * d / from, z * d / from];
}

export default { T, grips, drag, tug };
