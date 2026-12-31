/* 큰 마법의 소리. 받을 파일이 없다: 게임이 쓰는 합성 소리(dungeon-view.js의 tone, hiss, bell)를 악보의 신호에 맞춰 부른다.
   정적(still)은 효과음의 문과 배경음악을 함께 닫는다. 울림이 남지 않고 정말로 아무 소리도 나지 않는다. 다시 열 때까지는 이쪽이 맡으므로, 중간에 끊겨도 반드시 연다. */
import ArcMeteorRules from './arc-meteor-rules.ts';
import type { Stage } from './arc-meteor-rules.ts';
import type { Cue } from './arc-score.ts';

let shut = false;
function still(on: boolean): void { if (shut === on) return; shut = on; const ac = audio(); Settings.still(on ? 0 : 1, on ? 0.012 : 0.05); Music.dim(ac, on ? 0 : 1, on ? 0.02 : 0.35); }
/* 신호 하나에 소리 하나. 자리는 땅의 표적이다 */
function meteor(S: Stage, c: Cue): void {
  const { tone, hiss, bell } = DungeonView.kit, { T } = ArcMeteorRules, at = S.target, k = 0.55 + 0.45 * Math.min(1, S.k);
  if (c.name === 'begin') { hiss(700, 5200, 1.25, 0.12, { type: 'bandpass', q: 1.4, a: 0.9 }); tone(196, 392, 1.3, 0.09, { type: 'triangle', a: 0.8 }); for (let i = 0; i < 9; i++) tone(1568 * Math.pow(2, [0, 3, 7, 10, 12, 15, 19, 22, 24][i]! / 12) * 0.5, 1568, 0.5, 0.022, { w: 0.12 + i * 0.12, a: 0.02 }); }
  else if (c.name === 'lock' && c.i < S.hoops.length) { const f = [146.8, 196, 293.7][c.i]!; bell(f, 0.17, 0, undefined); tone(92, 38, 0.42, 0.55); hiss(1800, 160, 0.24, 0.26); }
  else if (c.name === 'hush') still(true);
  else if (c.name === 'wake') { still(false); const n = T.fall - T.wake; hiss(140, 2400, n, 0.62 * k, { a: n * 0.9 }); tone(38, 118, n, 0.55 * k, { type: 'sawtooth', lp: 320, a: n * 0.85 }); tone(1500, 330, n, 0.09, { a: 0.5 }); hiss(3800, 900, n, 0.16 * k, { type: 'bandpass', q: 2.5, a: n * 0.7 }); }
  else if (c.name === 'fall') { tone(58, 21, 2.6, 1.0 * k, { at }); tone(118, 26, 0.7, 0.7 * k, { at }); hiss(3200, 45, 2.2, 0.85 * k, { at }); hiss(260, 38, 3.6, 0.6 * k, { at, w: 0.12, a: 0.2 }); for (let i = 0; i < 12; i++) hiss(1900 - i * 90, 380, 0.07, 0.24, { at, w: 0.10 + i * 0.075, type: 'bandpass', q: 3 }); }
  else if (c.name === 'rain') for (let i = 0; i < 14; i++) { const w = i * 0.13 + (i % 3) * 0.05; tone(110 - i * 3, 42, 0.16, 0.20 * k, { at, w }); hiss(1300, 260, 0.10, 0.13, { at, w, type: 'bandpass', q: 2 }); }
}
const ArcVoice = { still, meteor };
export default ArcVoice;
