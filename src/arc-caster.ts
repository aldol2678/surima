/* 시전자의 몸. 마법이 정한 몸짓(Act)을 게임의 주인공에게 얹는다. 게임이 주인공을 한 번 움직이는 HeroView.step만 감싸고, 뼈와 옷자락의 셈은 게임의 것을 그대로 쓴다.
   얹은 것은 게임의 용수철 위에 놓이므로, 손을 놓으면(act = null) 게임의 자세로 저절로 이어진다. 걷거나, 구르거나, 다른 마법을 모으거나 쏘면 몸은 바로 게임의 것이다.
   마법을 모른다: 어떤 큰 마법이든 Act 하나를 내놓으면 된다. */
import ArcHook from './arc-hook.ts';

export type Arm = readonly [number, number, number]; // 몸에서 본 자리와 쪽: x 왼쪽, y 위, z 앞
/* hold 오른팔을 맡기는 정도(0~1) · hand 오른손의 자리(m) · staff 지팡이가 서는 쪽 · quick 팔을 따라 옮기는 빠르기(초당)
   brace 서서 받치는 자세의 정도(0~1). 왼손으로 빛을 받치고 face를 바라본다 · charge 받치는 깊이(0~1) · face 바라보는 쪽(라디안) · up 고개를 든 각
   lean 몸이 기우는 각(+ 앞, - 뒤) · gust 앞에서 덮치는 바람(m/s, -는 앞으로 빨려 드는 바람) · sway 옷자락을 옆으로 채는 빠르기 */
export interface Act { hold: number; hand: Arm; staff: Arm; quick: number; brace: number; charge: number; face: number; up: number; lean: number; gust: number; sway: number }

/* 게임의 셈(hero-view.js)과 같아야 하는 빠르기: 몸의 기울기, 도는 빠르기, 팔 */
const LEAN = 10, TURN = 9, ARM = 17, SNAP = 45;
const near = (a: number, b: number, rate: number, dt: number): number => a + (b - a) * (1 - Math.exp(-rate * dt));

class Caster {
  act: Act | null = null; private still = 0; private braced = false; private step0: any; private unhook: () => void;
  constructor() { this.unhook = ArcHook.wrap(HeroView, 'step', was => { this.step0 = was; return (dt: number, o: any): void => { if (this.act && dt > 0) this.pose(dt, o, this.act); /* dt가 0이면 쏘는 순간이거나 멈춘 화면이다 */ else { if (this.braced && !this.act) this.ease(); this.step0(dt, o); } }; }); }
  /* 받치던 자세를 푼다. 게임은 쏜 뒤 0.9초 동안 조준한 쪽을 보게 하는데, 그만큼 붙잡지 않는다 */
  private ease(): void { this.braced = false; this.still = 0; const S = HeroView.state; S.aimT = Math.min(S.aimT, 0.2); }
  private pose(dt: number, o: any, A: Act): void {
    const S = HeroView.state, busy = o.charging || !!FieldView.mounted?.(), free = busy ? 0 : (1 - (S.dodgeW || 0)) * (1 - S.down) * (1 - S.shotW); this.still = near(this.still, !busy && o.ground && Math.hypot(o.vx, o.vz) < 0.6 ? 1 : 0, 9, dt);
    const stand = A.brace * this.still * free, q = { ...o, vy: (o.vy || 0) - A.gust }; if (stand > 0.5) { this.braced = true; q.charging = true; q.charge = A.charge; q.yaw = A.face; q.pitch = A.up; } else if (this.braced) this.ease();
    /* 게임은 손과 지팡이를 제 목표(goal·dir)로 끌어간다. 그 끌림까지 셈해 미리 비켜 두면, 끝난 자리가 바라던 자리다 */
    const w = A.hold * free, k = 1 - Math.exp(-dt * (S.shotW > 0.5 || S.dodgeW > 0.5 ? SNAP : ARM));
    if (w > 0.001 && dt > 0 && !S.snap && S.goal && S.dir) { const aim = (at: number[], goal: number[], to: Arm): number[] => at.map((v, i) => near(v, goal[i]! + (to[i]! - goal[i]!) * w, A.quick, dt)), unit = (v: number[]): number[] => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, set = (into: number[], want: number[], goal: number[]): void => want.forEach((v, i) => { into[i] = (v - goal[i]! * k) / (1 - k); }); set(S.hand, aim(S.hand, S.goal, A.hand), S.goal); set(S.staff, unit(aim(S.staff, S.dir, unit([...A.staff]) as unknown as Arm)), S.dir); }
    const lean = A.lean * free, sway = A.sway * free; S.lean += lean * Math.exp(LEAN * dt); S.yawV += sway * Math.exp(TURN * dt); this.step0(dt, q); S.lean -= lean; S.yawV -= sway; // 한 프레임만 얹었다가 걷는다. 게임의 값에는 쌓이지 않는다
  }
  detach(): void { this.act = null; if (this.braced) this.ease(); this.unhook(); }
}
const ArcCaster = { attach: (): Caster => new Caster() };
export type ArcCasterSeat = Caster;
export default ArcCaster;
