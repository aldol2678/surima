/* 세 빙결 주문이 실제 필드에 빌리는 자리. 확정 때 만든 stage 하나가 연출과 판정을 함께 맡는다.
   전투 쪽은 advance에 경과 틱을 주며, 그리기 빈도나 입자 수는 타격에 관여하지 않는다. */
import ArcAim from './arc-aim.ts';
import ArcScore from './arc-score.ts';
import ArcHost from './arc-host.ts';
import ArcKit from './arc-kit.ts';
import ArcBlizzard from './arc-blizzard.ts';
import ArcBlizzardRules from './arc-blizzard-rules.ts';
import ArcPrison from './arc-prison.ts';
import ArcPrisonRules from './arc-prison-rules.ts';
import ArcPrisonKit from './arc-prison-kit.ts';
import ArcGlacier from './arc-glacier.ts';
import ArcGlacierRules from './arc-glacier-rules.ts';
import ArcGlacierKit from './arc-glacier-kit.ts';
import type { Aim, V3 } from './arc-aim.ts';
import type { ArcHostSeat, Show } from './arc-host.ts';
import type { Grade } from './arc-blizzard-rules.ts';
import type { ArcKitBox } from './arc-kit.ts';
import type { PrisonKit } from './arc-prison-kit.ts';
import type { ArcGlacierKitBox } from './arc-glacier-kit.ts';

declare const FieldLand: any;
type Point = Pick<V3, 'x' | 'z'>;
type Id = 169 | 170 | 173;
interface Seat { host: ArcHostSeat; grade: Grade }
interface Cast {
  ticks: number[];
  covers(x: number, z: number, tick: number): boolean;
  advance(tick: number): void;
}
const seats = new Map<Id, Seat>();
let current: Seat | null = null;
const grade = (): Grade => gfx.particles < 0.5 ? 'low' : IS_TOUCH || gfx.particles < 0.99 ? 'mid' : 'high';
const ground = (x: number, z: number): number => FieldView.low(x, z);
const feet = ({ x, z }: Point): V3 => ({ x, y: ground(x, z), z });
function grass(x: number, z: number): number {
  if (FieldRules.grassIn(x, z) > 0) return 1.1;
  const m = FieldLand.U.uMap.value.image, b = FieldRules.BOUNDS, i = Math.floor(x - b.x0), j = Math.floor(z - b.z0);
  return i < 0 || j < 0 || i >= m.width || j >= m.height ? 0 : 0.62 * m.data[(j * m.width + i) * 4 + 3] / 255;
}

const lane = { L: { near: 1.1, far: 3.35 } };
const halfWidth = (u: number): number => ArcBlizzardRules.halfWidth(lane, u);

/* 전투가 주는 atan2(dx,dz)를 지팡이와 화면의 앞(-sin,-cos)으로 바꾼다. */
function aim(id: Id, from: Point, at: Point, yaw: number): Aim {
  const angle = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
  const start = feet(from);
  if (id === 169) {
    const d = ArcAim.ahead(angle);
    const end = feet({ x: from.x + d.x * 18, z: from.z + d.z * 18 });
    return { from: start, at: end, yaw: angle, radius: lane.L.far, hold: 2.25 };
  }
  return { from: start, at: feet(at), yaw: angle, radius: id === 170 ? 3.5 : 5.5, hold: id === 170 ? 1.225 : 1 };
}

function load(id: Id, g: Grade): Seat {
  const hue = id === 169 ? ArcBlizzard.HUE : id === 170 ? ArcPrisonKit.ICE : ArcGlacier.HUE;
  const host = ArcHost.attach({
    digs: false, frost: id !== 170,
    calm: () => !!Settings.get('eyes.flash'), shake: () => !!Settings.get('eyes.shake'),
    over: () => { if (current?.host === host) current = null; },
  }, hue);
  try {
    if (id === 169) host.equip(ArcKit.make({ detail: ArcBlizzard.detail(g) }));
    else if (id === 170) host.equip(ArcPrisonKit.make({ detail: ArcPrisonRules.detail(g) }));
    else host.equip(ArcGlacierKit.make({ detail: ArcGlacierRules.detail(g) }));
    return { host, grade: g };
  } catch (e) {
    host.detach();
    throw e;
  }
}
function prepare(id: Id, one = false): boolean {
  if (!FieldView.on || current || (id !== 169 && id !== 170 && id !== 173)) return false;
  const old = seats.get(id), g = grade();
  try {
    if (old?.grade !== g || !old.host.kit) {
      old?.host.detach();
      seats.delete(id);
      seats.set(id, Vfx.quiet(() => load(id, g)));
      if (one) return false;
    }
    return Vfx.quiet(() => seats.get(id)!.host.warm(one));
  } catch (e) {
    seats.get(id)?.host.detach();
    seats.delete(id);
    console.error('빙결 연출 준비 실패', id, e);
    return false;
  }
}

function begin(id: Id, from: Point, at: Point, yaw: number, seed: number): Cast | null {
  if (!prepare(id)) return null;
  const seat = seats.get(id)!, { host, grade } = seat;
  try {
    host.check();
    const a = aim(id, from, at, yaw), v = new THREE.Vector3();
    const tip = (): V3 => FieldView.tip(v);
    const [x, y, z] = FieldLand.SUN, sceneInfo = { tip, grass, ground, sun: { x, y, z } };
    const options = { seed, grade, aim: a, ground };
    let ticks: number[], covers: Cast['covers'], show: Show;
    if (id === 169) {
      const s = ArcBlizzardRules.stage({ ...options, tip: { ...tip() } });
      const fx = ArcBlizzard.make(host.kit as ArcKitBox, s, sceneInfo);
      show = { score: s.score, most: fx.most, draw: (t, time, o) => fx.draw(t, time, o) };
      ticks = Array.from({ length: 5 }, (_, i) => Math.round(60 * s.T.surge1) + 30 * i);
      covers = (x, z, tick) => ArcBlizzardRules.covers(s, x, z, tick / 60);
    } else if (id === 170) {
      const s = ArcPrisonRules.stage(options);
      const fx = ArcPrison.make(host.kit as PrisonKit, s, sceneInfo);
      show = { score: s.score, most: fx.most, draw: (t, time, o) => fx.draw(t, time, o) };
      ticks = [s.T.hits[0]!, s.T.chain0, ArcPrisonRules.CLOSED, s.T.shatter].map(t => Math.ceil(t * 60));
      covers = (x, z) => ArcPrisonRules.covers(s, x, z);
    } else {
      const s = ArcGlacierRules.stage(options);
      const fx = ArcGlacier.make(host.kit as ArcGlacierKitBox, s, { tip, sun: [x, y, z] });
      show = { score: s.score, most: fx.most, draw: (t, time, o) => fx.draw(t, time, o) };
      ticks = [s.T.peak, s.T.break0].map(t => {
        let i = 0;
        while (ArcGlacierRules.tau(i / 60) < t) i++;
        return i;
      });
      covers = (x, z) => ArcGlacierRules.covers(s, x, z);
    }
    host.begin(show);
    host.clock(0);
    current = seat;
    return {
      ticks,
      covers: (x, z, tick) => host.show === show && covers(x, z, tick),
      advance(tick) { if (host.show === show) host.clock(tick / 60); },
    };
  } catch (e) {
    host.detach();
    seats.delete(id);
    console.error('빙결 연출 시작 실패', id, e);
    return null;
  }
}
function busy(): number {
  const p = current?.host.player;
  return p ? Math.max(0, p.score.length - p.t) : 0;
}
function clear(): void {
  ArcScore.cancelGrain();
  for (const { host } of seats.values()) host.detach();
  seats.clear();
  current = null;
}
function prime(id: number): boolean {
  if (id !== 169 && id !== 170 && id !== 173) return true;
  if (!FieldView.on || current || !ArcScore.primeGrain()) return false;
  return prepare(id, true);
}
const ArcField = { aim, halfWidth, prepare, prime, begin, busy, clear, rendering: ArcHost.rendering };
export default ArcField;
