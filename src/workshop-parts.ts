/* 공방의 부품 표(workshop-parts.json)를 게임에 담는다. 칸이 빠지거나 글자와 숫자가 뒤바뀌면 빌드가 여기서 멈춘다.
   표를 읽어 마법으로 합치는 규칙은 workshop-rules.js, 표에 적는 약속은 docs/WORKSHOP.md에 있다 */
import DATA from './workshop-parts.json';

export type Element = { id: string; name: string; css: string };
/** group: 화면에서 거르는 갈래 (basic 기본, mix 섞기, class 직업, item 장비). unlock: 아직 못 쓰면 여는 방법을 적고, 쓸 수 있으면 null */
export type Prop = { id: string; name: string; group: string; els: string[]; damage: number; mana: number; range: number; struct: number; push: number; lift: number; css: string; does: string; verb: string; unlock: string | null };
/** way: 길에 넣은 재료마다 날아가는 모습을 적은 글. none은 재료가 없을 때다. 재료를 더하면 형태마다 한 줄씩 더한다 */
export type Form = { id: string; name: string; radius: number[]; mana: number; damage: number; does: string; good: string; bad: string; unlock: string | null; way: Record<string, string> };
/** onPath, onEnd: 길과 끝에 넣었을 때 규칙이 읽는 숫자. 칸을 새로 더하려면 여기 타입에 적고, 읽는 쪽(workshop-rules.js의 compile, 본편의 마법 코드)도 함께 고친다 */
export type Material = { id: string; name: string; css: string; start: number; path: string; end: string; cost: string; after: string; onPath: { range?: number; cast?: number; count?: number; damage?: number; bounce?: boolean; homing?: boolean }; onEnd: { slow?: number; life?: number; range?: number; n?: number; damage?: number; reach?: number; half?: number } };
export type Forge = { id: string; name: string; does: string; range: number; cast: number };
export type Preset = { prop: string; form: string; name: string };
export type Parts = { dataVersion: number; elements: Element[]; props: Prop[]; forms: Form[]; materials: Material[]; forge: Forge[]; presets: Preset[] };

const parts: Parts = DATA;
export default parts;
