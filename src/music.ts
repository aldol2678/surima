/* 배경음악 세 곡. 게임이 열리고 소리가 켜진 뒤에, 지금 장면에 쓸 곡만 music/에서 받는다. 받지 못하면 음악 없이 그대로 돈다.
   음악은 방의 울림을 타지 않게 스피커로 바로 나간다. 음량 설정을 만들면 follow의 loud에 곱한다. */
import assets from './web-assets.ts';
export type Song = 'field' | 'battle' | 'workshop';
export type Scene = { started: boolean; shop: boolean; mode: 'free' | 'range' | 'invasion' | 'dungeon' | 'field'; phase?: string; calm?: number };

// sec: 반복 길이(초). gain: 크기. 세 곡 모두 -18 LUFS라 이 값이면 -28 LUFS쯤이고, 효과음보다 10 dB쯤 작다
const SONGS: Record<Song, { sec: number; gain: number }> = {
  field: { sec: 57.142857, gain: 0.3 }, battle: { sec: 53.333333, gain: 0.34 }, workshop: { sec: 50.526327, gain: 0.3 },
};
const FADE = 1.2, CUT = 0.15, CALM = 4; // 곡이 바뀔 때, 화면을 떠날 때 줄이는 시간(초). 싸움이 끝나고 이만큼 조용하면 들판 곡으로 돌아간다
const KEEP = 2, TRIES = 3, REST = 20;   // 풀어 둔 곡은 하나에 22 MB쯤이라 둘만 둔다. 받지 못하면 쉬었다가(초) 모두 세 번까지

// 지금 장면의 곡. null이면 음악이 없다
export function songOf(s: Scene): Song | null {
  if (!s.started) return null;
  if (s.shop || s.mode === 'range') return 'workshop';
  if (s.mode === 'field') return s.calm !== undefined && s.calm < CALM ? 'battle' : 'field';
  if (s.mode === 'dungeon') return s.phase === 'fight' || s.phase === 'down' ? 'battle' : null;
  if (s.mode === 'invasion') return s.phase === 'wave' ? 'battle' : s.phase === 'prep' ? 'field' : null;
  return 'field';
}

type Playing = { song: Song; src: AudioBufferSourceNode; gain: GainNode; at: number; from: number };
const files = new Map<Song, ArrayBuffer>(), buffers = new Map<Song, AudioBuffer>(), busy = new Set<Song>(), fails = new Map<Song, { n: number; at: number }>(), left = new Map<Song, number>();
let now: Playing | null = null, want: Song | null = null, level = 1;

async function fetchSong(url: string): Promise<ArrayBuffer> {
  if (assets.music) return assets.bytes(assets.music[url], url.endsWith('.ogg') ? 'audio/ogg' : 'audio/mp4');
  const r = await fetch(url);
  if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) { if (r.body) r.body.cancel().catch(() => {}); throw Error(url + ' ' + r.status); } // 없는 파일 대신 첫 화면을 돌려주는 서버가 있다
  return r.arrayBuffer();
}
const decode = (ac: BaseAudioContext, data: ArrayBuffer) => new Promise<AudioBuffer>((ok, no) => { const p = ac.decodeAudioData(data.slice(0), ok, no); if (p) p.catch(no); });
async function load(ac: BaseAudioContext, song: Song): Promise<void> {
  const f = fails.get(song);
  if (busy.has(song) || buffers.has(song) || f && (f.n >= TRIES || ac.currentTime - f.at < REST)) return;
  busy.add(song);
  try {
    const kept = files.get(song); let buf: AudioBuffer | null = null;
    if (kept) buf = await decode(ac, kept);
    else {
      const ogg = `music/${song}-loop-64.ogg`, m4a = `music/${song}-loop-96.m4a`, opus = new Audio().canPlayType('audio/ogg; codecs=opus') !== '';
      for (const url of opus ? [ogg, m4a] : [m4a, ogg]) { try { const data = await fetchSong(url); buf = await decode(ac, data); files.set(song, data); break; } catch { /* 다음 형식 */ } }
      if (!buf) throw Error(song);
    }
    for (const old of [...buffers.keys()]) if (buffers.size >= KEEP && old !== want && old !== now?.song) buffers.delete(old);
    buffers.set(song, buf);
  } catch { fails.set(song, { n: (f ? f.n : 0) + 1, at: ac.currentTime }); console.info('배경음악을 받지 못했다: ' + song); }
  busy.delete(song);
}
// 형식에 따라 앞에 붙는 빈 구간을 건너뛴다. 길이가 반복 길이보다 뚜렷이 길 때만 살핀다
function head(b: AudioBuffer, sec: number): number {
  const room = b.duration - sec; if (room < 0.012) return 0;
  const d = b.getChannelData(0), n = Math.floor(Math.min(room, 0.1) * b.sampleRate); let i = 0; while (i < n && Math.abs(d[i]) < 1e-4) i++;
  return i / b.sampleRate;
}
// 탭을 숨기면서 오디오 시계까지 멈추면 복귀 직후에도 이전 곡의 끝이 남아 있다.
// 장면 간 크로스페이드는 그대로 두고 화면을 떠날 때만 이전 소스의 종료를 기다린다.
let fadingOut: AudioBufferSourceNode | null = null;
function stop(ac: BaseAudioContext, fade: number) {
  if (!now) return; const { song, src, gain, at, from } = now, t = ac.currentTime;
  left.set(song, (from + t - at) % SONGS[song].sec);
  gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, fade / 4); src.stop(t + fade * 1.5);
  src.onended = () => {
    gain.disconnect();
    if (fadingOut === src) fadingOut = null;
  };
  now = null;
}
function start(ac: BaseAudioContext, song: Song, buf: AudioBuffer) {
  const src = ac.createBufferSource(), gain = ac.createGain(), { sec, gain: g } = SONGS[song], h = head(buf, sec), from = song === 'battle' ? 0 : left.get(song) || 0, t = ac.currentTime; // 전투는 늘 처음부터, 나머지는 듣던 곳부터
  src.buffer = buf; src.loop = true; src.loopStart = h; src.loopEnd = Math.min(buf.duration, h + sec);
  gain.gain.setValueAtTime(0, t); gain.gain.setTargetAtTime(g * level, t, FADE / 4); src.connect(gain); gain.connect(ac.destination); src.start(t, h + from);
  now = { song, src, gain, at: t, from };
}
// 자주 부른다(1초에 네 번). 곡이 준비될 때까지는 듣던 곡을 이어 간다. 단일 HTML만 다음 곡도 미리 받는다.
function follow(ac: BaseAudioContext | null, song: Song | null, loud = 1, next?: Song) {
  if (!ac || ac.state !== 'running' || fadingOut?.context === ac) return;
  want = song;
  if (now && now.song !== song && (!song || buffers.has(song))) stop(ac, FADE);
  if (loud !== level) { level = loud; if (now) now.gain.gain.setTargetAtTime(SONGS[now.song].gain * level, ac.currentTime, 0.15); }
  if (!song || !loud) return;
  if (now && now.song === song) { if (next && next !== song && !assets.enabled) void load(ac, next); return; }
  const buf = buffers.get(song); if (buf) start(ac, song, buf); else void load(ac, song);
}
// 화면을 떠날 때. 돌아오면 follow가 다시 튼다
function hush(ac: BaseAudioContext | null) {
  if (!ac || !now) return;
  fadingOut = now.src;
  stop(ac, CUT);
}

export default { songOf, prepare:load, follow, hush, SONGS, held: () => [...buffers.keys()], source: () => now && now.src, playing: (): Song | null => (now && now.song) || null };
