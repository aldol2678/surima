/* 공방의 부품 표(workshop-parts.json)를 게임에 담는다. 칸이 빠지거나 글자와 숫자가 뒤바뀌면 빌드가 여기서 멈춘다.
   표를 읽어 마법으로 합치는 규칙은 workshop-rules.js, 표에 적는 약속은 docs/WORKSHOP.md에 있다 */
import DATA from './workshop-parts.json';

export type Element = { id: string; name: string; css: string };
/** group: 화면에서 거르는 갈래 (basic 기본, mix 섞기, class 직업, item 장비). unlock: 아직 못 쓰면 여는 방법을 적고, 쓸 수 있으면 null */
export type Prop = { id: string; name: string; group: string; els: string[]; damage: number; mana: number; range: number; struct: number; push: number; lift: number; css: string; short: string; does: string; verb: string; unlock: string | null };
/** way: 길에 넣은 재료마다 날아가는 모습을 적은 글. none은 재료가 없을 때다. 재료를 더하면 형태마다 한 줄씩 더한다 */
export type Form = { id: string; name: string; radius: number[]; mana: number; damage: number; does: string; good: string; bad: string; unlock: string | null; way: Record<string, string> };
/** onPath, onEnd: 길과 끝에 넣었을 때 규칙이 읽는 숫자. 칸을 새로 더하려면 여기 타입에 적고, 읽는 쪽(workshop-rules.js의 compile, 본편의 마법 코드)도 함께 고친다 */
/** swap: 석재·목재·기와처럼 서로 2 대 1로 대신 낼 수 있는가. pathShort, endShort: 촉매 목록에 쓰는 짧은 말. pathHint, endHint: 처음 넣기 전에 보이는 귀띔 */
export type Material = { id: string; swap: boolean; pathShort: string; endShort: string; pathHint: string; endHint: string; name: string; css: string; start: number; path: string; end: string; cost: string; after: string; onPath: { range?: number; cast?: number; count?: number; damage?: number; bounce?: boolean; homing?: boolean }; onEnd: { slow?: number; life?: number; range?: number; n?: number; damage?: number; reach?: number; half?: number } };
export type Forge = { id: string; name: string; does: string; range: number; cast: number };
export type Preset = { prop: string; form: string; name: string };
/** 불 세기. 보통 불은 표에 없고(마법에 heat가 없다) mid에 이름만 있다. level: 약한 쪽이 -1, 센 쪽이 1. trail: 맞은 자리에 남는 자취 (dps는 한 대의 피해에 견준 초당 피해) */
export type Heat = { id: string; name: string; level: number; flames: number; short: string; does: string; tell: string; cost: string; good: string; range: number; damage: number; mana: number; trail: { life: number; dps: number } | null };
/** 속성마다 자취의 이름과 다른 점. life: 남는 시간의 배율, slow: 그 위의 적에게 남는 속도 (1이면 늦추지 않는다) */
export type Trail = { name: string; life: number; slow: number };
/** 비법: 먼저 넣은 재료, 나중에 넣은 재료, 불이 모두 맞을 때 나오는 촉매. shots: 피해의 합을 나누는 몫 (더하면 1) */
export type Secret = { id: string; name: string; path: string | null; end: string | null; heat: string | null; does: string; weak: string; tell: string; shots: number[] };
export type Parts = { dataVersion: number; elements: Element[]; props: Prop[]; forms: Form[]; materials: Material[]; heats: Heat[]; mid: { name: string; flames: number; does: string; good: string }; trails: Record<string, Trail>; secrets: Secret[]; forge: Forge[]; presets: Preset[] };

const parts: Parts = DATA;
export default parts;
