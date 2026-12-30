/* 큰 마법이 세계에 돌려주는 것의 약속. 마법의 그림(draw)은 게임을 직접 바꾸지 않고 이것만 내놓으며, 얹는 자리(src/arc-host.ts)가 게임의 방식으로 섞는다. */
import type { Act } from './arc-caster.ts';

export interface Lamp { x: number; y: number; z: number; range: number; k: number }
/* 화면의 울림. pitch·yaw·roll 라디안, back 뒤로 밀리는 거리(m) */
export interface Jolt { pitch: number; yaw: number; roll: number; back: number }
/* 땅과 풀에 덧쓰는 서리. xz 한가운데, r 얼어붙은 반지름(m), k 세기(0~1), rough 테두리가 들쭉날쭉한 정도(1이 보통. 녹을 때 키우면 섬처럼 남는다)
   way를 주면 원이 아니라 나팔꼴 길이다: xz에서 (dx, dz) 쪽으로 length까지, 반너비가 r0에서 r으로 넓어진다. front는 지금까지 언 거리, lay는 길과 그 옆의 풀이 그쪽으로 쓸려 눕는 정도(0~1) */
export interface Way { dx: number; dz: number; length: number; r0: number; front: number; lay: number }
export interface Frost { x: number; z: number; r: number; k: number; rough: number; way?: Way }
/* 눕는 풀 [x, z, 반지름, 눕는 정도, 그을음]. 뒤의 둘을 주면 (x, z)에서 거기까지 이은 줄이다 */
export type Press = [number, number, number, number, number, number?, number?];
/* dim: 하늘과 햇빛이 어두워지는 정도(0~1), veil: 화면을 누르는 어둠(0~1), press: 눕는 풀, act: 시전자의 몸짓, jolt: 화면의 울림
   cool: 햇빛이 싸늘해지는 정도(0~1), frost: 얼어붙은 땅 */
export interface Air { lamps: Lamp[]; dim: number; veil: number; press: Press[]; act: Act | null; jolt: Jolt | null; cool?: number; frost?: Frost | null }
