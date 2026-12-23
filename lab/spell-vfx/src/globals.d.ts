/* 게임 파일이 전역으로 내놓는 것과 three.js. 형이 없는 것은 any로 받는다 */
declare const THREE: any;
declare const FieldLand: any;
declare const FieldRules: any;
declare const HeroView: any;
declare const HeroRules: any;
declare const DungeonView: any;
declare const WorkshopRules: any;
declare module '*.glsl' { const text: string; export default text; }
