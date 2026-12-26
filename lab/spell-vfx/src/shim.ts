/* 게임 스크립트가 index.html에서 빌려 쓰는 전역을 시험장용으로 만든다. 게임 스크립트는 한 글자도 고치지 않고 싣는다. */
const G = globalThis as any, q = new URLSearchParams(location.search), touch = q.has('phone') || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const canvas = document.getElementById('view') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('film') });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.info.autoReset = false; // index.html과 같은 설정
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700); camera.rotation.order = 'YXZ';
const scene = new THREE.Scene(); scene.background = new THREE.Color(0.5, 0.42, 0.4); scene.add(camera);
const nothing = (): void => {}, eyes: Record<string, boolean> = { 'eyes.shake': !calm, 'eyes.flash': calm, 'eyes.slow': true, 'eyes.freeze': !calm };
Object.assign(G, {
  IS_TOUCH: touch, REDUCED: calm, gfx: { particles: touch ? 0.65 : 1, shadows: false }, renderer, camera, scene, sun: { position: new THREE.Vector3(0.4, 0.5, 0.3) },
  player: { pos: new THREE.Vector3(0, 1.6, 0), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: true }, wandBase: { x: 0, y: 0, s: 1 }, pieces: [], chunks: [], crafts: [], keys: {},
  playing: true, charging: false, charge: 0, wandFlash: 0, shake: 0, run: null, rule: { field: true }, cleave: { on: false, fire: false, slow: 0, plan: null }, vsyncMs: 16.7, spellNow: null, tipNow: new THREE.Vector3(),
  Settings: { get: (k: string) => eyes[k] ?? 1, set: (k: string, v: boolean) => { eyes[k] = v; }, out: () => null }, SpellSfx: { ready: () => false, play: nothing }, // 소리는 내지 않는다
  audio: () => null, snd: () => null, applyViewport: nothing, aimSpot: { x: 0, y: 0, z: 0 }, craftSpot: () => G.aimSpot,
});
G.curPlan = () => G.spellNow; G.wandTipWorld = () => G.tipNow; G.aimDir = () => camera.getWorldDirection(new THREE.Vector3());
