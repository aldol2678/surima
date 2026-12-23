/* 게임 파일이 index.html에서 빌려 쓰는 전역을 시험장용으로 만든다. 게임 파일은 고치지 않고 그대로 싣기 위한 자리다. */
const G = globalThis as any, q = new URLSearchParams(location.search), touch = q.has('phone') || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const canvas = document.getElementById('view') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('film') });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.info.autoReset = false; // index.html과 같은 설정
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700); camera.rotation.order = 'YXZ';
const scene = new THREE.Scene(); scene.background = new THREE.Color(0.5, 0.42, 0.4); scene.add(camera);
const nothing = (): void => {};
Object.assign(G, {
  IS_TOUCH: touch, REDUCED: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), gfx: { particles: 1, shadows: false }, renderer, camera, scene,
  player: { pos: new THREE.Vector3(0, 1.6, 0), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: true }, wandBase: { x: 0, y: 0, s: 1 }, pieces: [], chunks: [], crafts: [], keys: {},
  playing: true, charging: false, charge: 0, wandFlash: 0, shake: 0, run: null, rule: { field: true }, cleave: { on: false, fire: false, slow: 0, plan: null }, vsyncMs: 16.7,
  spellNow: { prop: 'fire', form: 'bolt', radius: [2.7, 2.3], count: 1, path: 'none' }, tipNow: new THREE.Vector3(),
  audio: () => null, applyViewport: nothing, craftSpot: () => ({ x: 0, y: 0, z: 0 }), // 소리는 내지 않는다
});
G.curPlan = () => G.spellNow; G.wandTipWorld = () => G.tipNow; G.aimDir = () => camera.getWorldDirection(new THREE.Vector3());
