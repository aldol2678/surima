/* 화면 파일이 이름으로 바로 쓰는 것들. 본체(index.html)의 스크립트가 만든다. 아직 자바스크립트라 있는지만 알고 모양은 모른다 (any).
   본체에서 이름이 바뀌면 여기도 고친다. 규칙 파일은 이것을 쓰지 않는다 */
declare module '*.glsl' { const text: string; export default text; }
declare module '*.glb' { const base64: string; export default base64; }
declare module '*.woff2' { const base64: string; export default base64; }

declare const THREE: any;
// 먼저 담긴 자바스크립트 스크립트
declare const Settings: any, HudSeat: any, HeroRules: any, Journey: any;
declare const Vfx: any, SpellView: any, Music: any, SpellSfx: any, InvasionRules: any, WorkshopRules: any, DungeonView: any, HeroView: any, FieldRules: any, HudRules: any, HUD: any;
// 뒤에 담기는 것. 부를 때에는 이미 있다
declare const FieldView: any, Portrait: any, ForestSeasons: any;
// 화면과 세계
declare const renderer: any, scene: any, camera: any, sun: any, hemi: any, gfx: any, wandBase: any, wand: any, crystal: any, crystalMat: any, projGroup: any, MAT: any, IS_TOUCH: boolean, boxGeo: any, applyViewport: any, syncSettingsUI: any, defaultGfx: any, noiseBuffer: any, pauseOverlay: HTMLElement, SFX: any;
declare let shadowDirty: boolean, shake: number, wandFlash: number, preStartDirty: boolean;
// 주인공과 조작
declare const bindTap: (el: Element, fn: (e: Event) => void) => void;
declare const player: any, keys: any, joyVec: any, joyEl: HTMLElement, joyKnob: HTMLElement, castBtn: HTMLElement, crossEl: HTMLElement, joyUpdate: any, joyReset: any, aimDir: any, release: any, touchLook: any, wallAim: any, placeAt: any, beginPlay: any;
declare let touchJump: boolean, playing: boolean, started: boolean, charging: boolean, charge: number, joyId: any, lookId: any;
// 부서지는 물건과 물리 코어
declare class Piece { constructor(...args: any[]); [key: string]: any }
declare const pieces: any[], chunks: any[], cleaveOriginals: Map<any, any>, loadPieces: any, sendPiece: any, syncPieces: any, makeChunk: any, releaseChunk: any, piecePolys: any, pieceWorldVerts: any, toughOf: any, crusherOf: any;
declare let physEngine: any, physReady: boolean, physSuspended: boolean, buildTag: any;
declare const cleave: any, cleaveMode: any, cleaveHud: any, cleavePreview: any, cleaveCancel: any, screenRay: any, sendSupports: any, setPieceScale: any, disturb: any;
declare let cleaveFade: any;
// 마법과 공방
declare const hillMeshes: any[], wandTipWorld: any;
declare let curSpell: number;
declare const SPELLS: any[], CR: any, crafts: any, curPlan: any, loadout: any, craftBar: HTMLElement, craftHud: any, craftMark: any, pickCraft: any, prepareKits: any, gain: any, shop: any, openShop: any, shopHide: any, shopSave: any, saveShop: any, takeShop: any;
declare let craftKit: any, craftSel: number, craftRest: any, mana: number, towerUp: any, loot: any;
// 판의 진행
declare let rule: any, run: any, runEnd: any;
declare const setRule: any, setText: any, stands: any, pops: any[], popBox: any, popDamage: any, clearFoes: any, clearSpells: any, hideResult: any, resetInstant: any, leaveInvasion: any, leaveRange: any;
// 공방 새 화면이 쓰는 것
declare const Workshop: any, WorkshopParts: any, burst: any, pFire: any, hexRGB: any, playThump: any, audio: any, castCraft: any, standDummies: any, RANGE: any, closeShop: any, walkRange: any, startCraftInvasion: any;
declare let shopStoreOk: boolean;
// 서클과 장비, 필드 전투
declare const Growth: any, GrowthView: any, GrowthRules: any, GrowthTrials: any, syncLoadout: any, showToast: any, Stage: any;
declare const TerrainView: any;
declare const RuneField: any;
