/* 고른 마법 효과음 12개를 푼다·튼다. 소리의 원본은 spell-sounds.ts, 어느 마법에서 부르는지는 index.html과 dungeon-view.js가 정한다.
   play가 false를 돌려주면 부른 쪽이 예전의 코드 소리를 낸다: 아직 풀지 못했거나, 파일이 깨졌거나, 브라우저가 소리를 막아 둔 때.
   어디로 내보낼지(out)는 부른 쪽이 준다. 코드 소리와 같은 길로 나가므로 그 길을 줄이거나 막으면 이 소리도 함께 줄고 막힌다. */
import sounds from './spell-sounds.ts';
import assets from './web-assets.ts';

export type SpellSound = 'impact_fire' | 'impact_water' | 'impact_wind' | 'impact_earth' | 'impact_steam' | 'impact_firestorm' | 'impact_lava'
  | 'cast_projectile' | 'cast_blade' | 'cast_whirlwind' | 'cast_burst' | 'cleave';
type Voice = { name: SpellSound; src: AudioBufferSourceNode; gain: GainNode; at: number };

// gain: 크기. skip: 앞에서 건너뛰는 초. 두 소리는 0.4~0.6초 뒤에야 가장 커져서, 섬광·회오리가 다 자라는 때(0~0.25초)에 맞춘다
const MIX: Record<SpellSound, { gain: number; skip?: number }> = {
  impact_fire: { gain: 1.3 }, impact_water: { gain: 1.3 }, impact_wind: { gain: 1.2 }, impact_earth: { gain: 1.3 }, impact_steam: { gain: 1.3 },
  impact_firestorm: { gain: 1.2, skip: 0.35 }, impact_lava: { gain: 1.3 },
  cast_projectile: { gain: 0.8 }, cast_blade: { gain: 0.8 }, cast_whirlwind: { gain: 0.9, skip: 0.3 }, cast_burst: { gain: 0.9 }, cleave: { gain: 1.3 },
};
const GAP = 0.06;            // 같은 소리는 이 시간(초) 안에 다시 틀지 않는다: 한 번에 여러 갈래로 쏜 마법
const SAME = 3, TOTAL = 10;  // 같은 소리, 모든 소리가 한꺼번에 나는 수. 넘치면 가장 오래된 것을 줄여 끈다

const buffers = new Map<SpellSound, AudioBuffer>();
let voices: Voice[] = [], loading: Promise<void> | null = null;

async function decode(ac: BaseAudioContext, name: SpellSound): Promise<void> {
  try {
    const bytes = assets.enabled ? await assets.bytes(sounds[name],'audio/mpeg')
      : Uint8Array.from(atob(sounds[name]), c => c.charCodeAt(0)).buffer;
    buffers.set(name, await new Promise<AudioBuffer>((ok, no) => { const p = ac.decodeAudioData(bytes, ok, no); if (p) p.catch(no); })); // 옛 사파리는 약속을 돌려주지 않는다
  } catch { console.info('효과음을 풀지 못해 코드 소리로 대신한다: ' + name); }
}
// 웹에서는 장착한 마법의 발사·착탄만 준비한다. 준비 중이나 실패한 효과는 기존 합성음으로 즉시 대신한다.
const requested = new Set<SpellSound>();
const audible = () => !document.hidden && !Settings.get('sound.mute') && Settings.get('sound.all') && Settings.get('sound.sfx');
function request(ac: BaseAudioContext, name: SpellSound) {
  if (requested.has(name) || !audible()) return;
  requested.add(name);
  void decode(ac,name);
}
function prepare(ac: BaseAudioContext, plans: ({form:string; look:string} | null)[]) {
  for (const plan of plans) if (plan) {
    const {form,look} = plan;
    request(ac,form === 'bolt' ? 'cast_projectile' : form === 'blade' ? 'cast_blade' : form === 'whirl' ? 'cast_whirlwind' : 'cast_burst');
    const impact = ('impact_' + (look === 'storm' ? 'firestorm' : look)) as SpellSound;
    if (MIX[impact]) request(ac,impact);
  }
}
// 단일 HTML은 소리를 처음 켤 때 한 번 부른다. 하나가 깨져도 나머지는 쓴다
function load(ac: BaseAudioContext): Promise<void> {
  return loading ??= Promise.all((Object.keys(MIX) as SpellSound[]).map(name => decode(ac, name))).then(() => undefined);
}
// 멈춘 동안 튼 소리는 쌓였다가 깨어날 때 한꺼번에 난다. 그래서 흐르고 있을 때만 쓴다
const ready = (name: SpellSound, ac: BaseAudioContext): boolean => ac.state === 'running' && buffers.has(name);

function hush(v: Voice, now: number) {
  v.gain.gain.setTargetAtTime(0, now, 0.015); v.src.stop(now + 0.08);
  voices = voices.filter(o => o !== v);
}
// 틀었거나, 방금 튼 같은 소리에 묻어 가면 true
function play(name: SpellSound, ac: BaseAudioContext, out: AudioNode, loud = 1): boolean {
  if (assets.enabled && !buffers.has(name)) request(ac,name);
  if (!ready(name, ac)) return false;
  const now = ac.currentTime, same = voices.filter(v => v.name === name);
  if (same.some(v => now - v.at < GAP)) return true;
  if (same.length >= SAME) hush(same[0], now); else if (voices.length >= TOTAL) hush(voices[0], now);
  const src = ac.createBufferSource(), gain = ac.createGain(), { gain: level, skip = 0 } = MIX[name], v: Voice = { name, src, gain, at: now };
  src.buffer = buffers.get(name)!;
  if (skip) { gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(level * loud, now + 0.02); } else gain.gain.value = level * loud; // 중간부터 틀 때 '틱' 소리가 나지 않게
  src.connect(gain); gain.connect(out);
  src.onended = () => { voices = voices.filter(o => o !== v); gain.disconnect(); };
  src.start(now, skip); voices.push(v);
  return true;
}

export default { load, prepare, ready, play, MIX, playing: (): SpellSound[] => voices.map(v => v.name) };
