/* 바닥 없는 밤의 그림. 규칙(src/arc-night-rules.ts)이 정한 시각과 자리에 구멍과 꺼지는 하늘, 나선의 땅, 빛줄기, 뜯긴 땅을 놓는다.
   유성은 위에서 아래로 떨어져 터지고 불로 끝난다. 이것은 모든 것이 한 점으로 모이고, 멎고, 되돌아 나온다. 보랏빛에서 흰빛으로 가는 차가운 빛 하나뿐이고 불은 없다. 가장 밝은 흰색은 방출에만 쓴다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않으므로 어디서 멈추거나 끊어도 남는 것이 없다.
   땅의 둘레, 나선, 물결, 반구는 모두 실제 판정 반지름(stage.r)에서 끝난다. 덜 충전하면 그만큼 작다. */
import HOLE from './shaders/arc-hole.glsl';
import SHELL from './shaders/arc-shell.glsl';
import STRAND from './shaders/arc-strand.glsl';
import VOID from './shaders/arc-void.glsl';
import WHIRL from './shaders/arc-whirl.glsl';
import ArcInlay from './arc-inlay.ts';
import ArcNightAct from './arc-night-act.ts';
import ArcNightRules from './arc-night-rules.ts';
import ArcScore from './arc-score.ts';
import ArcSow from './arc-sow.ts';
import ArcTurn from './arc-turn.ts';
import { Mason } from './arc-mason.ts';
import type { Air, Lamp } from './arc-barrage.ts';
import type { ArcKitBox, Detail, More, Palette } from './arc-kit.ts';
import type { V3 } from './arc-mason.ts';
import type { Seat } from './arc-meteor.ts';
import type { Grade } from './arc-meteor-rules.ts';
import type { Stage } from './arc-night-rules.ts';

const { smooth, out, into, swell, clamp, mix } = ArcScore, { GRADES, T, SPIN, RATE, crest, reached, gape, disk, whirl, tight } = ArcNightRules, { TILE } = ArcInlay, { add, unit } = ArcTurn, TAU = Math.PI * 2;
const ARMS: Record<Grade, number> = { low: 7, mid: 9, high: 11 };
function detail(grade: Grade): Detail { const D = GRADES[grade]; return { bricks: D.torn + D.held + D.spew + 8, groups: 1, beams: 1, flares: 4, motes: D.motes * 4, sheet: D.sheet }; }
/* 이 마법만 쓰는 층과 셰이더의 갈래. 칸에 넣은 때에만 만든다 */
function more(grade: Grade): More {
  const D = GRADES[grade], v4 = (): any => ({ value: new THREE.Vector4() }); return {
    defines: { NIGHT: '1', SPIN: SPIN.toFixed(4), RATE: RATE.toFixed(4) },
    uniforms: () => ({ uHole: v4(), uNight: v4(), uPress: v4(), uTilt: { value: new THREE.Vector3(0, 1, 0) }, uSky: v4(), uFlow: v4(), uLanes: { value: D.lanes }, uGround: v4(), uShock: v4(), uArms: { value: ARMS[grade] }, uShell: v4() }),
    sheets: [ // 어둠은 하늘과 먼 산(1.5) 바로 뒤, 물(1.8)보다 먼저 칠한다. 적의 예고와 날아오는 것은 모두 그 위에 그려진다
      { name: 'void', source: VOID, shape: 'screen', order: 1.6 }, { name: 'stars', source: VOID, shape: 'screen', order: 20, defines: { STARS: '1' } }, { name: 'whirl', source: WHIRL, shape: 'polar', order: 21 },
      { name: 'hole', source: HOLE, shape: 'quad', order: 23 }, { name: 'shell', source: SHELL, shape: 'polar', order: 27, rings: 15 }],
    layers: [{ name: 'strand', source: STRAND, cap: D.strands + D.orbits + D.rays, vecs: 3, along: grade === 'low' ? 14 : 24, order: 24 }],
  };
}

/* 밤빛: 짙은 보라 → 청보라 → 하늘빛 → 흰빛 */
const NIGHT: Palette = { deep: [0.135, 0.045, 0.40], body: [0.42, 0.33, 1], pale: [0.62, 0.86, 1], core: [0.92, 0.985, 1], stone: [0.085, 0.080, 0.165], rim: [0.50, 0.46, 1], soil: [0.25, 0.19, 0.145], dust: [0.33, 0.30, 0.40], light: [0.56, 0.60, 1] };

/* 판정 반지름 안에 선 시전자에게 충격파와, 땅과 하늘을 밝히는 빛을 눅이는 정도 */
const NEAR = [0.5, 0.4] as const;
/* 카메라가 구멍에 더 가까울 때 고리와 나선의 밝기의 몫, 그 자리(판정 반지름의 배, 안과 밖). 가만히 끌려 들어간 자리(반지름의 절반, 카메라는 0.86배)에서는 닿지 않는다 */
const DEEP = [0.55, 0.60, 0.80] as const;

class Night {
  readonly stage: Stage; readonly most: number; private kit: ArcKitBox; private o: Seat; private key: V3; private base: number | null = null;
  constructor(kit: ArcKitBox, stage: Stage, o: Seat) {
    this.kit = kit; this.stage = stage; this.o = o; const S = stage; this.key = unit(add(add({ x: 0, y: 0.75, z: 0 }, S.ahead, -0.45), S.right, S.right.x * o.sun.x + S.right.z * o.sun.z < 0 ? -0.5 : 0.5)); kit.survey(S.target.x, S.target.z, 1.45 * S.r, o.ground);
    this.kit.u.uHole.value.set(S.hole.x, S.hole.y, S.hole.z, S.hole.r); this.most = this.sow(); this.build(); this.wind();
  }
  /* 땅이 파였다. 흙덩이가 떨어질 바닥과 물결이 지나갈 비탈을 다시 잰다 */
  settle(): void { const S = this.stage, y = this.kit.u.uFieldAt.value.w; this.kit.survey(S.target.x, S.target.z, 1.45 * S.r, this.o.ground); this.base ??= y; }

  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, U = K.u, k = S.k, r = S.r, calm = o.calm ? 1 : 0, soft = calm ? 0.5 : 1, fin = t - T.burst, none: Air = { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }, M = K.more;
    U.uT.value = t; U.uTime.value = time; U.uGlow.value = calm ? 0.66 : 1; K.paint(NIGHT); K.begin(); K.play(t); if (t >= T.end) { K.clear(); return none; } if (t >= T.rest) { K.end(); return none; }
    /* dusk 하늘이 저문 정도, pull 끌림이 세진 정도, press 압축의 깊이, home 삼킨 별이 돌아온 정도, back 아직 밤인 정도 */
    const dusk = smooth(0, 0.42, t), pull = smooth(T.pull - 0.15, T.shut - 0.2, t), press = smooth(T.shut - 0.08, T.shut + 0.32, t) * (fin < 0 ? 1 : 0), home = fin > 0 ? out(fin / (T.home - T.burst), 2.4) : 0, back = 1 - smooth(T.home + 0.2, T.day, t), burst = swell(fin + 0.012, 0.012, 0.09, 0.80), g = gape(t);
    const off = Math.hypot(camera.position.x - S.target.x, camera.position.z - S.target.z), deep = 1 - smooth(DEEP[1] * r, DEEP[2] * r, off), calmIn = mix(1, DEEP[0], deep); // 한가운데까지 걸어 들어가면 도는 고리와 나선이 화면을 채운다. 가라앉히지 않으면 돌 때마다 번쩍인다
    const near = 1 - smooth(1.2 * r, 1.6 * r, off), hush = mix(1, NEAR[0], near) * mix(1, 0.5, deep), dull = mix(1, NEAR[1], near); // 판정 반지름 안에 서 있으면 꺼지는 땅과 둑이 렌즈 앞을 지난다. 그 뒤가 너무 밝으면 가렸다 열릴 때마다 번쩍인다
    U.uHole.value.set(S.hole.x, S.hole.y, S.hole.z, S.hole.r * g); U.uNight.value.set(r, T.burst, press, whirl(t)); U.uPress.value.set(tight(t), (0.62 * smooth(0.1, 0.7, t) + 0.30 * pull + 0.55 * press) * mix(1, 0.8, calm) * calmIn * mix(1, 0.4, deep * press), disk(t), burst * mix(1, 0.62, calm));
    { const a = 0.24 + 0.05 * Math.sin(time * 0.7), b = 0.13 * Math.cos(time * 0.53), n = unit(add(add({ x: 0, y: 1, z: 0 }, S.ahead, -a), S.right, b)); U.uTilt.value.set(n.x, n.y, n.z); } // 고리의 판은 시전자 쪽으로 조금 기울어 천천히 비틀거린다

    /* ---- 하늘: 저물고, 구멍 쪽부터 검어지고, 별이 하나씩 꺼지며 끌려간다. 압축에서는 별 하나 없다. 터지면 삼킨 별이 쏟아져 제자리로 돌아간다 ---- */
    const front = fin < 0 ? 2.6 * into((t - T.snuff[0]) / (T.snuff[1] - T.snuff[0]), 1.35) : 3.4, black = fin < 0 ? 1 : 1 - smooth(0.05, 1.5, fin); U.uSky.value.set(front, 0.97 * dusk * back, black * dusk * back, (0.55 * smooth(0.4, 1.4, t) + 0.35 * pull) * (1 - press) * (fin < 0 ? 1 : 0) + 0.9 * swell(fin + 0.02, 0.03, 0.2, 1.4) * soft);
    { const run = clamp((t - 0.6) / (T.shut - 0.6), 0, 1), flow = fin < 0 ? 1.7 * Math.pow(run, 1.7) : 1.7 * (1 - home), rush = fin < 0 ? 0.42 * Math.pow(run, 0.8) * smooth(0.6, 1.1, t) : 0.5 * Math.pow(1 - home, 0.9); U.uFlow.value.set(flow, rush * 0.55, dusk * back * (fin < 0 ? 1 - smooth(T.shut - 0.35, T.shut + 0.02, t) : smooth(0.02, 0.2, fin)) * mix(1, 0.8, calm), fin < 0 ? 0 : 1); M.stars.visible = U.uFlow.value.z > 0.004; M.void.visible = dusk * back > 0.002; }

    /* ---- 땅 ---- */
    const base = this.base ?? S.target.y, held = 0.42 + 0.58 * smooth(T.pull - 0.5, T.pull, t); U.uAt.value.set(S.target.x, base, S.target.z); U.uSpan.value = 1.36 * r;
    if (fin < 0) { U.uGround.value.set(0.80 * smooth(0.2, 1.2, t) + 0.14 * press, (0.55 * smooth(0.35, 1.0, t) + 0.50 * pull) * (1 - 0.80 * press) * calmIn, smooth(1.25, T.shut, t) * (1 - 0.30 * press), smooth(0.15, 0.6, t) * held * (1 - 0.42 * press)); U.uShock.value.set(0, 0, 0, base); }
    else { U.uGround.value.set(0, 0, 0, 0.75 * (1 - smooth(0.35, 0.9, fin))); U.uShock.value.set(crest(t, r), Math.pow(clamp(1 - fin / 0.85, 0, 1), 1.3) * mix(1.1, 0.7, calm) * hush, smooth(0.25, 0.7, fin) * (1 - smooth(6.6, T.day + 0.3, t)), base); }
    M.whirl.visible = t > 0.1; M.hole.visible = (fin < 0 ? g > 0.004 : U.uPress.value.w > 0.003); M.hole.material.depthTest = fin < 0 || fin > 0.2 || near < 0.5; // 가까이서 터지면 처음 0.2초는 눈부심이다. 렌즈를 스치는 둑과 지팡이가 흰빛을 가렸다 열지 않는다
    { const e = fin > 0 ? 1 - smooth(0.16, 0.62, fin) : 0; U.uShell.value.set(crest(t, r), e * mix(1, 0.6, calm) * hush, smooth(0.2, 0.62, fin), 0); M.shell.visible = e > 0.003; }

    /* ---- 뜯긴 땅과 붙들린 것 ---- */
    U.uDay.value.set((1 - 0.52 * dusk * back) * (1 - 0.30 * press) + 0.40 * burst, 0.10 * pull * (fin < 0 ? 1 : 0) + 0.10 * press, 0, 0); U.uSize.value = Math.max(0.6, k); U.uRight.value.set(S.right.x, 0, S.right.z); U.uFace.value.set(-S.ahead.x, 0, -S.ahead.z); U.uKey.value.set(this.key.x, this.key.y, this.key.z);
    /* 끌림이 시작되는 순간과 닫히는 순간, 구멍 자리에 네모별이 한 번 맺힌다 */
    { const e = swell(t - 0.02, 0.06, 0.05, 0.4) * 0.9; if (e > 0.01) K.flares.put(S.hole.x, S.hole.y, S.hole.z, 2.6 * Math.max(0.6, k), 0, e * soft, 0, 0.3, e, 0, 1, 0.8); }
    { const warm = smooth(4.8, 5.4, t) * (1 - smooth(6.8, T.day + 0.4, t)); if (warm > 0.01) K.flares.put(S.target.x, base + 0.04 * r, S.target.z, 1.35 * r, 4, warm * (0.74 + 0.06 * Math.sin(time * 1.9)), 0, 0.6, warm, 0, 0.5, 1.5); } // 바닥은 둑에 가려 보이지 않으므로, 식어 가는 빛이 둑 위로 비친다
    K.end();

    /* ---- 세계에 주는 것 ---- */
    const lamps: Lamp[] = [], lamp = (p: V3, y: number, range: number, v: number): void => { if (v > 0.01) lamps.push({ x: p.x, y: p.y + y, z: p.z, range, k: v }); }; lamp(S.hole, fin < 0 ? 0.4 : 4 * k, fin < 0 ? mix(16, 30, pull) * Math.max(0.6, k) : 70 * Math.max(0.6, k), fin < 0 ? (1.1 * smooth(0.1, 0.7, t) + 2.3 * pull) * (1 - 0.45 * press) : 10 * burst * soft * dull); lamp({ x: S.from.x, y: S.target.y, z: S.from.z }, 5, 15, (0.55 + 0.25 * pull) * dusk * (1 - smooth(0.2, 1.2, fin))); // 압축에서도 주인공은 보인다
    lamp(S.target, 1.5, 24 * Math.max(0.7, k), 1.5 * smooth(0.4, 1.0, fin) * (1 - smooth(6.8, T.day, t)));
    const gloom = Math.max(0.90 * dusk, press), flash = burst * soft * dull; return {
      lamps, light: NIGHT.light, dim: gloom * back * (1 - 0.55 * flash), veil: (0.84 * dusk + 0.36 * press) * back * (1 - 0.85 * flash),
      press: [[S.target.x, S.target.z, r * mix(0.3, 1.06, smooth(0.3, T.pull + 0.8, t)), 0.92 * smooth(0.3, 1.4, t) * (1 - smooth(6.8, T.day, t)), 0]], act: ArcNightAct.act(S, t), jolt: ArcNightAct.jolt(S, t),
    };
  }

  /* 뜯겨 끌려가는 땅, 구멍 둘레에 붙들려 돌다가 날아가는 덩이, 터질 때 솟는 흙 */
  private build(): void {
    const S = this.stage, D = GRADES[S.grade], k = Math.max(0.6, S.k), R = ArcScore.rng(S.seed, 5), L = this.kit.bricks, M = new Mason(L), a = (lo: number, hi: number): number => lo + (hi - lo) * R(), v = (x: number, y: number, z: number): V3 => ({ x, y, z }); L.begin(); L.from = 0; L.to = T.rest;
    for (const [i, c] of S.torn.entries()) { const d = Math.hypot(c.at.x - S.target.x, c.at.z - S.target.z), h = Math.max(0.35, S.k) * (i % 7 ? a(0.13, 0.30) : a(0.34, 0.60)); M.torn(c.at, v(h * a(0.8, 1.3), h * a(0.35, 0.75), h * a(0.8, 1.3)), i % 6 ? TILE.sod : TILE.ember, c.t - 0.35, c.span, a(0.4, 1.8) * k * (0.4 + d / S.r), c.seed); }
    for (let i = 0; i < D.held; i++) { const u = a(0.25, 0.95), d = S.r * Math.sqrt(u), w = R() * TAU, x = S.target.x + Math.sin(w) * d, z = S.target.z + Math.cos(w) * d, go = a(0.80, 1), t = mix(T.pull, T.shut - 0.25 - ArcNightRules.span(d, S.r) * 0.75, R()), h = k * a(0.10, 0.27); M.torn({ x, y: this.o.ground(x, z), z }, v(h * a(0.8, 1.2), h * a(0.6, 1), h * a(0.8, 1.2)), i % 4 ? TILE.sod : TILE.ember, t - 0.35, Math.min(ArcNightRules.span(d, S.r), T.shut - 0.1 - t) * go, a(0.5, 1.5) * k, R(), { r: a(2.6, 5.4), tilt: a(0.05, 0.4), out: a(11, 21) * Math.sqrt(k), hot: a(0.5, 1) }); }
    for (let i = 0; i < D.spew; i++) { const w = R() * TAU, s = a(1.5, 11) * k, up = a(9, 27) * Math.sqrt(k), h = k * (i % 5 ? a(0.10, 0.26) : a(0.30, 0.55)); M.clod({ x: S.hole.x + Math.cos(w) * 0.6 * k, y: S.hole.y - 0.5, z: S.hole.z + Math.sin(w) * 0.6 * k }, v(h * a(0.7, 1.2), h * a(0.6, 1), h * a(0.7, 1.2)), i % 4 ? TILE.sod : TILE.ember, T.burst - 0.03, T.burst + 0.02 + 0.10 * R(), 0, v(Math.cos(w) * s, up, Math.sin(w) * s), a(0.25, 0.9), R()); }
    L.end();
  }
  /* 빛줄기를 감는다 */
  private wind(): void {
    const S = this.stage, D = GRADES[S.grade], k = Math.max(0.6, S.k), R = ArcScore.rng(S.seed, 9), L = this.kit.extra.strand!, a = (lo: number, hi: number): number => lo + (hi - lo) * R(); L.begin(); L.from = 0; L.to = T.burst + 1.6;
    for (let i = 0; i < D.strands; i++) { // 닿는 때를 고르게 두고 거슬러 떠나는 때를 정한다. 끌림이 시작되기 전에는 떠나지 않는다
      const land = mix(T.pull + 0.45, T.shut + 0.06, (i + R()) / D.strands), room = land - T.pull + 0.06, u = Math.min(1, room * RATE / 0.62) * Math.pow(a(0.12, 1), 0.7), d = S.r * Math.sqrt(u), w = i * 2.39996 + a(0, 0.6), life = Math.min(u / RATE * a(0.62, 0.95), room), x = S.target.x + Math.sin(w) * d, z = S.target.z + Math.cos(w) * d;
      L.put(x, this.o.ground(x, z), z, land - life, 0, life, k * (i % 5 ? a(0.035, 0.08) : a(0.12, 0.20)), R(), k * (i % 3 ? a(0.15, 1.0) : a(1.2, 5.0)), 0, 0, Math.min(0.62, life * 0.55)); }
    for (let i = 0; i < D.orbits; i++) L.put(0, 0, 0, mix(1.9, T.shut + 0.1, i / D.orbits), 1, T.burst - mix(1.9, T.shut + 0.1, i / D.orbits), k * a(0.025, 0.06), R(), a(1.7, 5.2), a(0.1, 0.8), R() * TAU, a(0.9, 2.3));
    for (let i = 0; i < D.rays; i++) { const w = i * 2.39996, h = a(0.10, 1.25), s = a(12, 25) * k * (i % 4 ? 1 : 1.25); L.put(S.hole.x, S.hole.y, S.hole.z, T.burst + 0.01 + 0.05 * R(), 2, a(0.7, 1.4), k * a(0.05, 0.13), R(), Math.cos(w) * Math.cos(h) * s, Math.sin(h) * s * 1.35, Math.sin(w) * Math.cos(h) * s, a(0.10, 0.20)); }
    L.end();
  }
  /* 입자를 심는다 */
  private sow(): number {
    const S = this.stage, D = GRADES[S.grade], k = Math.max(0.6, S.k), r = S.r, sow = ArcSow.make(ArcScore.rng(S.seed, 3), D.motes / 1200, T.rest), a = (lo: number, hi: number): number => sow.a(lo, hi), many = (n: number, least = 1): number => sow.many(n, least);
    /* 풀잎과 흙과 빛이 온 원에서 끌려온다. 가까운 것부터 먼 것까지 고르게 */
    const n = many(2500, 90); for (let i = 0; i < n; i++) { const land = mix(T.pull + 0.25, T.shut + 0.02, (i + a(0, 1)) / n), room = land - T.pull + 0.15, u = Math.min(1, room * RATE / 0.62) * Math.pow(a(0.03, 1), 0.7), d = r * Math.sqrt(u), w = i * 2.39996 + a(0, 0.5), life = Math.min(u / RATE * a(0.62, 1), room), x = S.target.x + Math.sin(w) * d, z = S.target.z + Math.cos(w) * d, lit = i % 3 === 0; if (life < 0.12) continue; sow.mote(8, land - life, { x, y: this.o.ground(x, z), z }, { x: a(0.1, 2.6) * k * (0.4 + 0.6 * d / r), y: 0, z: 0 }, life, (lit ? a(0.05, 0.11) : a(0.07, 0.17)) * k, 0, 0, 0, lit ? 0.8 : 0.1, 1); }
    /* 지팡이 끝으로 모이는 빛 */
    sow.suck(this.o.tip(), 0, 0.5, many(40, 4), { near: 0.4, far: 1.8, flat: 0.8, life: [0.25, 0.45], size: 0.045, floor: S.target.y + 0.15 });
    /* 터지는 순간: 불티와 흙먼지, 물결을 뒤따르는 먼지의 벽 */
    const f = T.burst + 0.01; sow.burst(S.hole, f, many(300, 14), k, { out: 25 * k, lift: 27 * k, far: 0.8 * k, kind: 0, life: [0.5, 1.7], size: [0.08, 0.22], g: -17, drag: 0.9, hot: 0.95, alpha: 1, late: 0.25 });
    for (let i = 0; i < many(230, 12); i++) { const w = a(0, TAU), d = r * a(0.45, 0.97), s = a(1.5, 6) * k; sow.mote(2, reached(d, r) + a(0, 0.08), { x: S.target.x + Math.cos(w) * d, y: S.target.y + a(0.2, 1.2), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * s * (1 - 0.7 * d / r), y: a(1.5, 7.5) * k, z: Math.sin(w) * s * (1 - 0.7 * d / r) }, a(1.0, 2.1), a(1.0, 2.6) * k, -2.2, 1.6, 0, 0.35, 0.55); }
    for (let i = 0; i < many(150, 8); i++) { const w = a(0, TAU), s = a(0.5, 4.5) * k; sow.mote(2, f + a(0, 0.22), { x: S.target.x, y: S.target.y + a(-2, 1), z: S.target.z }, { x: Math.cos(w) * s, y: a(6, 20) * k, z: Math.sin(w) * s }, a(1.1, 2.4), a(1.2, 3.2) * k, -7, 1.0, 0, 0.45, 0.6); }
    /* 여운: 둑 위의 흙이 비탈을 따라 천천히 흘러내린다 */
    for (let i = 0; i < many(260, 14); i++) { const w = a(0, TAU), d = r * a(0.72, 1.03), s = -a(1.6, 4.2) * k; sow.mote(i % 4 ? 2 : 1, a(T.burst + 0.9, 7.4), { x: S.target.x + Math.cos(w) * d, y: S.target.y + 0.6, z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * s, y: a(0, 0.6), z: Math.sin(w) * s }, a(1.0, 1.9), i % 4 ? a(0.35, 0.9) * k : a(0.05, 0.12) * k, -7, 0.25, 0, 0.0, i % 4 ? 0.42 : 0.9); }
    const { list, top } = sow.settle(D.motes, () => false); ArcSow.to(this.kit.motes, list); return top;
  }
}
const ArcNight = { NIGHT, detail, more, make: (kit: ArcKitBox, stage: Stage, o: Seat): Night => new Night(kit, stage, o) };
export type ArcNightShow = Night;
export default ArcNight;
