/* 큰 마법을 게임의 주문에 잇는 자리. 주문의 계획(plan.arc)에 이름이 적혀 있으면 그 연출을 틀고, 틀 수 없으면 null을 돌려주어 게임이 평소의 그림을 그리게 한다.
   판정은 게임이 한다. 여기서는 게임이 알려 주는 시각을 그림이 따라갈 뿐이라, 느린 기기에서도 그림과 피해가 어긋나지 않는다.
   그런 주문을 마법 칸에 넣은 때에만 채비한다(prepare). 넣지 않았으면 감싸는 것도, 굽는 무늬도, 엮는 셰이더도 없다.
   다른 큰 마법을 이을 때: 그 마법의 규칙과 그림을 play에 더하고, 주문의 계획에 그 이름을 arc로 적는다(docs/METEOR.md). 도구 상자는 하나를 함께 쓰므로 detail은 품질마다 가장 큰 것을 따른다 */
import ArcHost from './arc-host.ts';
import ArcKit from './arc-kit.ts';
import ArcMeteor from './arc-meteor.ts';
import ArcMeteorRules from './arc-meteor-rules.ts';
import ArcVoice from './arc-voice.ts';
import type { ArcHostSeat, Show } from './arc-host.ts';
import type { V3 } from './arc-mason.ts';
import type { Grade, Stage, View } from './arc-meteor-rules.ts';

declare const FieldLand: any;
/* at: 겨눈 자리, r: 판정 반지름, clock: 쏜 뒤로 흐른 시각(초), alive: 게임이 아직 그 마법을 들고 있는지 */
export interface Ask { at: { x: number; z: number }; r: number; clock: () => number; alive: () => boolean }
interface Playing extends Show { stage: Stage; most: number }
const GRADES: Grade[] = ['low', 'mid', 'high'], ground = (x: number, z: number): number => FieldView.low(x, z);

/* 두 점 사이를 나무의 우듬지가 가리는지 */
const woods = (a: V3, b: V3): boolean => { const x = b.x - a.x, z = b.z - a.z, l = x * x + z * z || 1; return FieldRules.scenery().trees.some((t: any) => { const u = ((t.x - a.x) * x + (t.z - a.z) * z) / l; return u > 0.02 && u < 1 && Math.hypot(a.x + x * u - t.x, a.z + z * u - t.z) < 2.4 * t.s && a.y + (b.y - a.y) * u < t.y + 7.5 * t.s; }); };

class Desk {
  host: ArcHostSeat | null = null; grade: Grade = 'high'; ready = false; last: Stage | null = null; took = 0; private busy = false; private failed = 0; private soft = false; private n = 0; private slow = 0; private cost = { base: 0, cast: [] as number[], was: 0 };
  /* 마법 칸이 바뀔 때마다 불린다 */
  prepare(on: boolean): void { if (on && !this.host) this.host = ArcHost.attach({ calm: () => !!Settings.get('eyes.flash') || this.soft, shake: () => !!Settings.get('eyes.shake'), eye: () => this.tick(), cue: (c, show) => this.cue(c, show as Playing), over: how => this.over(how) }, ArcMeteor.STAR); }
  /* 품질: 화면 설정의 입자 수를 따르고, 앞선 시전이 느렸으면 한 단계 낮춘다 */
  want(): Grade { const top = gfx.particles < 0.5 ? 0 : IS_TOUCH || gfx.particles < 0.99 ? 1 : 2; return GRADES[Math.max(0, top - this.slow)]!; }
  /* 필드가 한 프레임을 끝낼 때마다. 채비가 안 됐거나 품질이 바뀌었으면 도구 상자를 새로 단다 */
  private tick(): void {
    const now = performance.now(), gap = now - this.cost.was, H = this.host!; this.cost.was = now; if (gap > 0 && gap < 400) { if (H.live) this.cost.cast.push(gap); else this.cost.base = this.cost.base ? this.cost.base * 0.96 + gap * 0.04 : gap; }
    if (!H.live && !this.busy && this.failed < 2 && (!H.kit || this.grade !== this.want())) void this.load(this.want());
  }
  private async load(grade: Grade): Promise<void> {
    this.busy = true; this.ready = false; const t = performance.now(); try { this.host!.equip(ArcKit.make({ detail: ArcMeteor.detail(grade) })); this.grade = grade; await this.host!.warm(); this.took = performance.now() - t; this.ready = true; }
    catch (e) { this.failed++; console.warn('큰 마법의 그림을 준비하지 못했다. 평소의 그림으로 그린다', e); } finally { this.busy = false; }
  }
  /* 연출을 튼다. 돌려준 land는 땅에 떨어진 순간(땅을 판 뒤)에 부른다 */
  play(name: string, ask: Ask): { land(): void } | null {
    const H = this.host; if (name !== 'meteor' || !H || !this.ready || !H.kit || H.live || !FieldView.on) return null; const P = player.pos, c = camera, eye = { x: c.position.x, y: c.position.y, z: c.position.z }, target = { x: ask.at.x, y: ground(ask.at.x, ask.at.z), z: ask.at.z }, view: View = { fov: c.fov, aspect: c.aspect, pitch: c.rotation.x, eye };
    const clear = (a: V3, b: V3, strict: boolean): boolean => !(strict && woods(a, b)) && FieldRules.trace(a.x, a.y, a.z, b.x, b.y, b.z, 0.5) < 0 && !(pieces.length && physEngine.ray(a.x, a.y, a.z, b.x, b.y, b.z, 0.3)[0] >= 0), tip = new THREE.Vector3(), { T } = ArcMeteorRules;
    const stage = this.last = ArcMeteorRules.stage({ seed: 1231 + 48271 * this.n++ % 2147483647, grade: this.grade, from: { x: P.x, y: ground(P.x, P.z) + 1.35, z: P.z }, target, r: ask.r, view, ground, clear }), S = FieldLand.SUN, b = ArcMeteor.make(H.kit, stage, { tip: () => { FieldView.tip(tip); return tip; }, ground, sun: { x: S[0], y: S[1], z: S[2] } });
    let down = 0; this.soft = false; this.cost.cast.length = 0; const show: Playing = { score: stage.score, stage, most: b.most, settle: () => b.settle(), draw: (t, time, o) => b.draw(t, time, o), clock: () => down === 1 ? (down = 2, T.fall + 0.004) : down ? null : ask.alive() ? Math.min(ask.clock(), T.fall - 0.002) : NaN };
    H.begin(show); return { land: () => { if (H.show !== show) return; down = 1; b.settle(); if (H.player!.t < T.fall - 0.05) H.player!.seek(T.fall - 0.01); } };
  }
  private cue(c: { t: number; name: string; i: number }, show: Playing): void { if (c.name === 'fall' && !DungeonView.kit.fx.mayFlash()) this.soft = true; ArcVoice.meteor(show.stage, c); } // 번쩍임은 게임의 다른 것과 합쳐 1초에 세 번까지다
  private over(how: 'done' | 'cut'): void {
    ArcVoice.still(false); this.soft = false; const q = this.cost.cast.slice().sort((a, b) => a - b); if (how === 'done' && q.length > 60 && this.cost.base > 0 && q[q.length >> 1]! > 24 && q[Math.floor(q.length * 0.95)]! > 1.6 * this.cost.base && this.slow < 2) this.slow++;
  }
  /* 지금 살아 있는 것: 시험이 읽는다 */
  stats(): object { const H = this.host, k = H?.kit, p = H?.player; return { on: !!H, ready: this.ready, live: !!H?.live, t: p ? p.t : 0, grade: this.grade, motes: (H?.show as Playing | null)?.most ?? 0, lost: k ? k.layers.map(l => l.lost) : [], bricks: k ? k.bricks.n : 0, ...(k ? k.live() : { calls: 0, items: 0 }) }; }
}
const ArcCast = new Desk();
export default ArcCast;
