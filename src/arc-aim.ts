/* 조준 입력의 약속. 빙결 마법은 모두 이것 하나를 받아 자리와 시각을 정한다. 누가 어떻게 겨눴는지(십자선, 표적 고정, 시험장의 구도)도, 어떤 화면으로 보는지도 묻지 않는다.
   보이는 범위와 판정의 범위는 같은 수에서 나온다: 규칙마다 covers(자리, x, z)가 "여기가 얼어 보이는 곳인가"를 답한다. 얼마나 아프고 얼마나 느려지는지는 여기서 정하지 않는다. */
export interface V3 { x: number; y: number; z: number }
/* from   시전자의 발밑
   at     겨눈 자리. 땅 위의 점이다
   yaw    시전하는 방향(라디안). 게임의 player.yaw와 같은 규약: 앞 = (-sin, 0, -cos)
   radius 판정 반경(m). 균열은 at을 두른 원, 빙옥은 감옥의 반지름, 블리자드는 at에서 잰 길 끝의 반너비 (길은 from에서 yaw 쪽으로, at까지의 거리만큼 뻗는다)
   hold   판정이 사는 시간(초). 균열은 빙하가 서 있는 동안, 빙옥은 감옥이 닫혀 있는 동안, 블리자드는 회오리가 끝까지 뻗어 부는 동안 */
export interface Aim { readonly from: V3; readonly at: V3; readonly yaw: number; readonly radius: number; readonly hold: number }
export type Ground = (x: number, z: number) => number;

/* 받을 수 있는 범위. 벗어난 값은 가장 가까운 끝으로 옮긴다. 그림이 무너지지 않는 한계일 뿐, 게임의 수치를 정하는 것이 아니다 */
export interface Limits { readonly radius: readonly [number, number]; readonly hold: readonly [number, number] }
const within = (v: number, [a, b]: readonly [number, number]): number => Math.max(a, Math.min(b, v));
function check(o: Aim, L: Limits): Aim {
  for (const v of [o.from.x, o.from.y, o.from.z, o.at.x, o.at.y, o.at.z, o.yaw, o.radius, o.hold]) if (!Number.isFinite(v)) throw Error('조준에 수가 아닌 것이 있다');
  return { from: { ...o.from }, at: { ...o.at }, yaw: o.yaw, radius: within(o.radius, L.radius), hold: within(o.hold, L.hold) };
}
const ahead = (yaw: number): V3 => ({ x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) });
/* 앞을 보고 선 사람의 오른쪽 */
const rightOf = (a: V3): V3 => ({ x: -a.z, y: 0, z: a.x });
/* 두 점을 잇는 방향의 yaw */
const toward = (from: V3, at: V3): number => Math.atan2(from.x - at.x, from.z - at.z);
/* 악보에서 at 뒤의 시각을 by초만큼 민다. 판정이 사는 시간이 늘거나 줄면 그 뒤의 일이 통째로 따라간다 */
function shift<K extends string>(T: Readonly<Record<K, number>>, at: number, by: number): Record<K, number> { const out = {} as Record<K, number>; for (const k in T) out[k] = T[k] > at ? T[k] + by : T[k]; return out; }

const ArcAim = { check, ahead, rightOf, toward, shift };
export default ArcAim;
