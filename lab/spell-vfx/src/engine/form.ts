/* 형태 넷: 어디에서 어느 쪽으로 나가는가, 얼마나 큰가. 성질은 전혀 모른다.
 * 성질의 줄(Puff)이 부르는 자리 여섯(심·몸·바닥·위로·떠도는 것·박히는 것)을 형태마다 다르게 놓는다. */
import { Rng, TAU, mix } from './rng.ts';
import type { Form, Place } from './data.ts';

/* 놓을 자리. x·y·z: 한가운데에서 떨어진 m, vx·vy·vz: 빠르기 1일 때의 m/s, wait: 늦게 태어나는 초, tilt: 박힌 돌이 기우는 각 */
export interface Spot { x: number; y: number; z: number; vx: number; vy: number; vz: number; wait: number; size: number; tx: number; tz: number }
export interface Way { x: number; z: number } // 날아온 쪽 (길이 1)
export interface FormShape {
  speed: number; // 탄·칼날의 빠르기 (index.html의 FORM과 같다)
  count: Record<Place, number>; // 성질이 적은 개수에 곱하는 몫
  place(at: Place, r: Rng, R: number, way: Way, o: Spot): void;
  mark(R: number): [number, number]; // 자국의 폭과 길이의 반
  wave: number; // 바닥에 퍼지는 고리의 크기 (0이면 없다)
}
const set = (o: Spot, x: number, y: number, z: number, vx: number, vy: number, vz: number, wait: number, size: number): void => { o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.wait = wait; o.size = size; o.tx = o.tz = 0; };

export const FORMS: Record<Form, FormShape> = {
  /* 탄: 한 점에서 둥글게 터진다 */
  bolt: {
    speed: 44, wave: 1.15, count: { core: 1, body: 1, low: 1, up: 1, mote: 1, root: 1 }, mark: (R) => [R * 0.72, R * 0.72],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, s = Math.sin(a), c = Math.cos(a);
      if (at === 'core') { const h = r.in(-0.3, 1), q = Math.sqrt(1 - h * h); set(o, s * q * R * 0.1, h * R * 0.08, c * q * R * 0.1, s * q * R * 1.6, h * R * 1.3 + 0.6, c * q * R * 1.6, r.next() * 0.03, 1); }
      else if (at === 'body') { const h = r.in(-0.25, 1), q = Math.sqrt(1 - h * h), d = R * r.in(0.08, 0.26); set(o, s * q * d, h * d, c * q * d, s * q * R * 2.5, h * R * 1.7 + 0.8, c * q * R * 2.5, r.next() * 0.05, 1); }
      else if (at === 'low') set(o, s * R * 0.22, -9, c * R * 0.22, s * R * 2.5, 0.3, c * R * 2.5, r.next() * 0.04, 1);
      else if (at === 'up') { const q = Math.sqrt(r.next()); set(o, s * q * R * 0.2, 0, c * q * R * 0.2, s * q * R * 1.5, 5 + 4.5 * r.next(), c * q * R * 1.5, r.next() * 0.04, 1); }
      else if (at === 'mote') { const q = Math.sqrt(r.next()) * R * 0.5; set(o, s * q, r.next() * R * 0.3, c * q, s * R * 0.8, 1.2, c * R * 0.8, r.next() * 0.06, 1); }
      else { const q = R * r.in(0.42, 0.66); set(o, s * q, 0, c * q, 0, 0, 0, 0, r.in(0.7, 1.1)); o.tx = c * 0.55; o.tz = -s * 0.55; } // 가장자리에 바깥으로 기운 돌
    },
  },
  /* 칼날: 옆으로 긴 줄에서 앞으로 스쳐 나간다 */
  blade: {
    speed: 44, wave: 0, count: { core: 0.9, body: 1, low: 0.75, up: 0.8, mote: 0.8, root: 1.5 }, mark: (R) => [R * 0.38, R * 1.9],
    place(at, r, R, way, o) {
      const u = r.in(-1, 1), side = u * R * 1.45, x = way.z * side, z = -way.x * side, push = 9.5 * (1 - 0.45 * Math.abs(u)), wide = u * 2.6;
      const vx = way.x * push + way.z * wide, vz = way.z * push - way.x * wide, w = 0.05 + 0.04 * Math.abs(u);
      if (at === 'core') set(o, x * 0.7, r.in(-0.1, 0.12), z * 0.7, vx * 0.7, r.in(-0.3, 0.9), vz * 0.7, 0, 1.8);
      else if (at === 'body') set(o, x, r.in(-0.15, 0.2), z, vx, r.in(0, 2.2), vz, r.next() * w, 1.75);
      else if (at === 'low') set(o, x * 0.8, -9, z * 0.8, vx * 0.75, 0.2, vz * 0.75, r.next() * w, 1.2);
      else if (at === 'up') set(o, x * 0.7, 0, z * 0.7, vx * 0.4 + r.in(-1.4, 1.4), 3 + 3.6 * r.next(), vz * 0.4 + r.in(-1.4, 1.4), r.next() * 0.04, 1.3);
      else if (at === 'mote') set(o, x + way.x * r.in(-0.5, 1.6), r.in(0, 0.6), z + way.z * r.in(-0.5, 1.6), vx * 0.25, 1, vz * 0.25, r.next() * 0.1, 1.15);
      else { const l = r.in(-1, 1), k = l * R * 1.6, b = (0.35 - 0.75 * l * l + r.in(-0.08, 0.08)) * R; set(o, way.x * b + way.z * k, 0, way.z * b - way.x * k, 0, 0, 0, Math.abs(l) * 0.07, 2.9 - 1.5 * Math.abs(l)); o.tx = way.z * 0.35; o.tz = -way.x * 0.35; } // 칼날의 모양대로 옆으로 휘어 늘어선 돌: 가운데가 높고 앞으로 기운다
    },
  },
  /* 회오리: 돌던 것이 풀리며 옆으로 흩어진다 */
  whirl: {
    speed: 2.6, wave: 1.2, count: { core: 0.8, body: 1, low: 1, up: 0.9, mote: 1.1, root: 0.7 }, mark: (R) => [R * 1.05, R * 1.05],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, h = r.next(), q = R * (0.28 + 0.5 * h), s = Math.sin(a), c = Math.cos(a), spin = 5.6, out = 2.4;
      if (at === 'low') set(o, s * R * 0.5, -9, c * R * 0.5, s * out * 1.6 + c * spin * 0.7, 0.3, c * out * 1.6 - s * spin * 0.7, r.next() * 0.1, 0.95);
      else if (at === 'root') { const d = R * r.in(0.5, 0.85); set(o, s * d, 0, c * d, 0, 0, 0, r.next() * 0.1, r.in(0.6, 0.95)); o.tx = s * 0.5; o.tz = c * 0.5; } // 도는 쪽으로 누운 돌
      else set(o, s * q, h * (at === 'core' ? 1.8 : at === 'up' ? 2 : 3.4) - 0.2, c * q, s * out + c * spin, at === 'up' ? 2 + 4 * r.next() : r.in(0.4, 2), c * out - s * spin, r.next() * 0.12, 0.95);
    },
  },
  /* 솟음: 좁은 바닥에서 0.45초 동안 잇달아 밀어 올린다 */
  erupt: {
    speed: 0, wave: 1.3, count: { core: 1.1, body: 1.35, low: 1, up: 1.3, mote: 1.1, root: 1.35 }, mark: (R) => [R * 1.02, R * 1.02],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, q = Math.sqrt(r.next()), s = Math.sin(a), c = Math.cos(a);
      if (at === 'core') set(o, s * q * R * 0.16, 0.1, c * q * R * 0.16, s * 0.7, r.in(7, 13), c * 0.7, r.next() * 0.34, 1);
      else if (at === 'body') set(o, s * q * R * 0.34, 0.1, c * q * R * 0.34, s * q * 2.6, r.in(5.5, 13), c * q * 2.6, r.next() * 0.42, 0.95);
      else if (at === 'low') set(o, s * R * 0.4, -9, c * R * 0.4, s * R * 2.1, 0.3, c * R * 2.1, r.next() * 0.16, 1);
      else if (at === 'up') set(o, s * q * R * 0.5, 0, c * q * R * 0.5, s * r.in(0.5, 3.4), r.in(7, 13), c * r.in(0.5, 3.4), r.next() * 0.26, 1.05);
      else if (at === 'mote') set(o, s * q * R * 0.5, r.in(0.4, 3.2), c * q * R * 0.5, s * 1.4, r.in(1, 3), c * 1.4, 0.12 + r.next() * 0.3, 1.05);
      else { const d = R * Math.pow(r.next(), 0.7) * 0.72; set(o, s * d, 0, c * d, 0, 0, 0, d / R * 0.12, mix(2, 0.75, d / R / 0.72)); o.tx = c * d / R * 0.75; o.tz = -s * d / R * 0.75; } // 가운데가 가장 높은 돌 무더기
    },
  },
};
