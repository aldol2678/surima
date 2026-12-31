/* 실제 페이지를 여는 시험(docs/*.e2e.mts)이 페이지 안에서 쓰는 이름. 본체의 것은 src/globals.d.ts에 있고, 여기에는 그 밖의 본체 이름과 시험 도구를 적는다.
   __로 시작하는 것은 docs/invasion.bot.js가, 나머지 짧은 이름은 시험마다 처음에 window에 놓는다 */
declare const FieldRules: any, canvas: any, enterField: any, enterDungeon: any, startInvasion: any, closeShop: any, startOverlay: HTMLElement, pauseOverlay: HTMLElement, pressReset: any, release: any, stepPlayer: any, HUD: any;
declare let locked: boolean, touchJump: boolean;
declare const __T: any, __seed: any, __frame: any, __draw: any;
declare const JourneyRules: any, MinimapRules: any, DungeonView: any, HeroView: any, HV: any, FieldLand: any, setGfx: any, GFX_STORE_KEY: any, SHOP_KEY: any, gfxStoreOk: any, openSettings: any, shopSave: any, saveShop: any, leaveInvasion: any;
declare let wantPlay: boolean;
declare const stride: any, clear: any, spot: any, info: any, pick: any, page: any, back: any, box: any;
declare const RainRules: any, R: any, go: any, wild: any, pillar: any, ups: any, selectSpell: any, CLEAVE_IDX: number, cleaveBegin: any, cleaveMove: any, cleaveEnd: any, cleaveTip: any;
declare const F: any, V: any, at: any, only: any, aim: any, shoot: any, tank: any, onlyFoe: any, stuck: any, ways: any, ready: any, front: any;
interface Window { [key: string]: any }
declare const BoltRules: any, hold: any, line: any, aimFoe: any, key: any, roll: any, said: any, heard: any; // bolt.e2e.mts와 bolt.bots.mts의 도우미
declare const tap: any, rich: any, fit: any, WorkshopBrew: any, WorkshopMotion: any; // workshop-neo.e2e.mts의 도우미와 공방 새 화면의 무대
declare const previewShot: any, drawShop: any, fire1: any; // workshop-two.e2e.mts가 쓰는 사격장
declare const raise: any, walker: any, walk: any, fresh: any, shopSpot: any, rangeGuests: any, spot: any, shoot: any, RANGE: any, castCraft: any, hitFoes, hitWalls, frail, syncLoadout: any, blockers: any; // docs/workshop-wall.e2e.mts가 페이지에 심는 것
declare const lost: any, liveTraps: any, ember: any, fire: any; // docs/workshop-mats.e2e.mts가 페이지에서 쓰는 것
declare const E: any, boom: any, hit: any, heap: any, pile: any; // dig.e2e.mts가 페이지에 심는 것
declare const MageTower: any, MageTowerRules: any; // 마탑 (src/mage-tower.ts, src/mage-tower-rules.ts)
declare const site: any, run1: any; // world-dig.e2e.mts가 페이지에 심는 것
declare const WeatherRules: any, WeatherView: any; // 오늘의 날씨 (src/weather-rules.ts, src/weather-view.ts)
declare const Evidence: any, EvidenceRules: any, X: any, act: any, press: any, board: any, stone: any, stand: any, watch: any, got: any, kept: any, solve: any, trip: any, tick: any, projectiles: any[], heard: any; // evidence.e2e.mts가 페이지에 심는 것
declare const GiantRules: any, GiantView: any, G: any, wake: any, win: any, until: any, dim: any, end: any; // 이끼거인 (src/giant-rules.ts, src/giant-view.ts)과 giant.e2e.mts가 페이지에 심는 것
declare const GrowthMagic: any, log: any[], clock: number, step: any, fall: any, pin: any, boss: any, pass: any; // meteor.bots.mts와 night.e2e.mts가 페이지에 심는 것
declare const ArcCast: any, ArcVoice: any, ArcMeteorRules: any, ArcNightRules: any, NightRules: any, DigRules: any, Music: any, H: any, now: any, shot: any, light: any, flicker: any, look: any, warns: any, crafts: any[]; // 큰 마법(src/arc-*.ts)과 meteor.bots.mts의 ready가 페이지에 심는 것
