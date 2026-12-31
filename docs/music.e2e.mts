/* 배경음악 세 곡이 맞는 장면에서 나고, 이어지고, 받지 못해도 게임이 도는지 확인한다: node docs/music.e2e.mts [이름 일부]
   무엇이 나는지만 본다. 어떻게 들리는지와 이음매가 자연스러운지는 사람이 들어야 안다. */
import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import Music from '../src/music.ts';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js'), buildPreview = require('../tools/preview-modes.js'), { chromium } = require('playwright');
const ROOT = path.join(import.meta.dirname, '..'), only = process.argv[2] || '';
const tests: [string, (b: any) => Promise<void>][] = [], test = (name: string, f: (b: any) => Promise<void>) => { tests.push([name, f]); };
let asked: string[] = [];
// kind: real 파일 그대로, modes 파일 그대로인데 화면은 모드 프리뷰(침략과 던전은 본편에 없다), html 없는 파일 대신 첫 화면을 주는 서버, none 404, noogg ogg만 없음
const servers: any[] = [];
const serve = (kind: string) => new Promise<string>(res => {
  const s = http.createServer((q, r) => {
    const f = (q.url || '').split('?')[0].slice(1), type = f.endsWith('.ogg') ? 'audio/ogg' : 'audio/mp4';
    if (!f.startsWith('music/')) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(kind === 'modes' ? buildPreview() : fs.readFileSync(path.join(ROOT, 'index.html'))); return; }
    asked.push(kind + ' ' + f);
    if (kind === 'none' || kind === 'noogg' && f.endsWith('.ogg')) { r.writeHead(404); r.end(); return; }
    if (kind === 'html') { r.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); return; }
    r.writeHead(200, { 'content-type': type }); fs.createReadStream(path.join(ROOT, f)).pipe(r);
  });
  servers.push(s); s.listen(0, '127.0.0.1', () => res(`http://127.0.0.1:${(s.address() as any).port}/`));
});
const open = async (b: any, kind = 'real') => {
  const keep = { newContext: async (c: any) => { const x = await b.newContext(c); await x.addInitScript(() => { (window as any).realAudio = window.AudioContext; }); return x; } };
  const p = await B.open(keep, await serve(kind), { fieldOnly: kind !== 'modes' });
  await p.evaluate(`window.AudioContext = realAudio; canvas.requestPointerLock = () => {}; window.wait = (ms) => new Promise(r => setTimeout(r, ms));
    window.until = async (song, ms = 8000) => { for (let t = 0; t < ms; t += 50) { stepMusic(); if (Music.playing() === song) return song; await wait(50); } return Music.playing(); };
    window.go = () => { started = playing = locked = true; startOverlay.classList.add('hidden'); }`);
  return p;
};

test('장면마다 곡 고르기', async () => {
  const s = (o: any) => Music.songOf({ started: true, shop: false, mode: 'free', ...o });
  assert.equal(s({ started: false }), null); assert.equal(s({}), 'field'); assert.equal(s({ mode: 'range' }), 'workshop'); assert.equal(s({ mode: 'field', calm: 0, shop: true }), 'workshop');
  assert.deepEqual([9, 4, 3.9, 0].map(calm => s({ mode: 'field', calm })), ['field', 'field', 'battle', 'battle']);
  assert.deepEqual(['prep', 'wave', 'won', 'lost'].map(phase => s({ mode: 'invasion', phase })), ['field', 'battle', null, null]);
  assert.deepEqual(['intro', 'fight', 'down', 'clear', 'done', 'out'].map(phase => s({ mode: 'dungeon', phase })), [null, 'battle', 'battle', null, null, null]);
});
test('시작하기 전에는 받지 않고, 한 장면에 쓸 곡만 받는다', async (b) => {
  asked = []; const p = await open(b); await p.evaluate('(async () => { for (let i = 0; i < 6; i++) { stepMusic(); await wait(30); } audio(); for (let i = 0; i < 6; i++) { stepMusic(); await wait(30); } })()'); assert.deepEqual(asked, []);
  assert.equal(await p.evaluate(`(async () => { go(); return until('field'); })()`), 'field'); await p.evaluate('(async () => { for (let i = 0; i < 6; i++) { stepMusic(); await wait(50); } })()');
  assert.deepEqual(asked, ['real music/field-loop-64.ogg']);
});
test('실제 게임: 들판 → 싸움 → 들판 → 공방, 풀어 둔 곡은 둘까지', async (b) => {
  const p = await open(b), r = await p.evaluate(`(async () => { audio(); __seed(11); enterField(); go(); const o = []; let most = 0; const see = async (s) => { o.push(await until(s)); most = Math.max(most, Music.held().length); };
    __T.frames(3); clearFoes(); await see('field'); for (let i = 0; i < 60 && Music.held().length < 2; i++) { stepMusic(); await wait(50); } o.push(Music.held().join());
    FieldView.field.calm = 0; await see('battle'); FieldView.field.calm = 9; await see('field'); openShop('field'); await see('workshop'); shopHide(); playing = true; await see('field'); leaveInvasion(); await see('field'); return { o, most }; })()`);
  assert.deepEqual(r, { o: ['field', 'field,battle', 'battle', 'field', 'workshop', 'field', 'field'], most: 2 });
});
test('실제 게임: 침략은 준비 때 들판, 웨이브 때 전투. 던전은 싸울 때만', async (b) => {
  const p = await open(b, 'modes'), r = await p.evaluate(`(async () => { audio(); go(); startInvasion(3); const o = [await until('field')]; run.phase = 'wave'; o.push(await until('battle')); leaveInvasion();
    enterDungeon(); go(); __T.frames(20); o.push(await until(null)); DungeonView.skip(); __T.frames(3); o.push(DungeonView.room.phase, await until('battle')); return o; })()`);
  assert.deepEqual(r, ['field', 'battle', null, 'fight', 'battle']);
});
test('반복: 정해진 길이로 돌고, 끝과 처음의 소리 크기가 튀지 않는다', async (b) => {
  const p = await open(b), r = await p.evaluate(`(async () => { audio(); go(); const o = []; for (const s of ['field', 'battle', 'workshop']) { for (let i = 0; i < 100 && Music.playing() !== s; i++) { Music.follow(AC, s); await wait(50); }
    const n = Music.source(), d = n.buffer.getChannelData(0), R = n.buffer.sampleRate, a = Math.round(n.loopStart * R), e = Math.min(d.length - 1, Math.round(n.loopEnd * R)); let step = 0; for (let i = a + 1; i < a + R; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); 
    o.push({ s, loop: n.loop, len: n.loopEnd - n.loopStart, jump: Math.abs(d[a] - d[e - 1]), step }); } return o; })()`);
  for (const x of r) { assert.ok(x.loop && Math.abs(x.len - Music.SONGS[x.s as 'field'].sec) < 0.0005, JSON.stringify(x)); assert.ok(x.jump <= Math.max(0.02, x.step), '이음매가 튐 ' + JSON.stringify(x)); console.log('      ' + x.s, x.len.toFixed(4) + '초, 이음매 차이 ' + x.jump.toFixed(4) + ', 곡 안의 가장 큰 차이 ' + x.step.toFixed(4)); }
});
test('받지 못하면: 게임은 오류 없이 돌고, 첫 화면을 대신 주는 서버에도 속지 않는다', async (b) => {
  for (const kind of ['none', 'html']) {
    asked = []; const p = await open(b, kind), r = await p.evaluate(`(async () => { audio(); __seed(11); enterField(); go(); __T.frames(30); await until('field', 1500); __T.frames(30); return [Music.playing(), document.getElementById('error-box').textContent]; })()`);
    assert.deepEqual(r, [null, '']); assert.ok(asked.length === 2, kind + ' ' + asked);
  }
});
test('떠나면 끄고 돌아오면 듣던 곳부터, 멈춤 화면에서는 줄인다', async (b) => {
  const p = await open(b), r = await p.evaluate(`(async () => { audio(); go(); await until('field'); await wait(700); const first = Music.source(); let ended = false; first.addEventListener('ended', () => { ended = true; }); let hid = true; Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); const off = Music.playing(); hid = false;
    const start = AudioBufferSourceNode.prototype.start; let from = 0, overlap = false; AudioBufferSourceNode.prototype.start = function (t, o) { if (!ended) overlap = true; from = o; return start.call(this, t, o); }; document.dispatchEvent(new Event('visibilitychange')); const on = await until('field', 1500);
    const T = AudioParam.prototype.setTargetAtTime, to = []; AudioParam.prototype.setTargetAtTime = function (v, ...a) { to.push(+v.toFixed(3)); return T.call(this, v, ...a); }; playing = false; stepMusic(); playing = true; stepMusic(); stepMusic(); return { off, on, from, to, overlap }; })()`);
  assert.equal(r.overlap, false);
  assert.deepEqual(r.to, [0.12, 0.3]);
  assert.equal(r.off, null); assert.equal(r.on, 'field'); assert.ok(r.from > 0.5 && r.from < 5, '이어 튼 자리 ' + r.from);
});

test('받지 못하면 20초씩 쉬며 세 번까지만 다시 받는다', async () => {
  const G: any = globalThis, was = [G.fetch, G.Audio], ac: any = { state: 'running', currentTime: 0 }; let n = 0;
  G.fetch = async () => { n++; throw Error('끊김'); }; G.Audio = class { canPlayType() { return 'probably'; } };
  for (let t = 0; t < 200; t += 5) { ac.currentTime = t; Music.follow(ac, 'field'); await new Promise(r => setTimeout(r, 1)); if (t === 15) assert.equal(n, 2, '쉬는 동안 다시 받음'); }
  [G.fetch, G.Audio] = was; assert.equal(n, 6); // 한 번에 두 형식씩
});
test('Ogg를 받지 못하면 예비 m4a로 넘어간다', async (b) => {
  asked = []; const p = await open(b, 'noogg'), aac = await p.evaluate(`new Audio().canPlayType('audio/mp4; codecs="mp4a.40.2"')`), r = await p.evaluate(`(async () => { audio(); go(); const s = await until('field', 4000), n = Music.source(); return n ? [s, n.loopStart, n.loopEnd - n.loopStart, n.buffer.duration] : [s]; })()`);
  assert.deepEqual(asked.slice(0, 2), ['noogg music/field-loop-64.ogg', 'noogg music/field-loop-96.m4a']);
  console.log('      m4a를 푸는 브라우저인가: ' + (aac || '아니오') + ', 결과 ' + JSON.stringify(r)); if (aac) assert.equal(r[0], 'field');
});

const list = tests.filter(t => t[0].includes(only)), fails: string[] = []; let ok = 0;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
for (const [name, f] of list) { const at = Date.now(); try { await f(b); ok++; console.log(`확인  ${name}  (${Math.round((Date.now() - at) / 1000)}초)`); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n' + (e.stack || e).toString().slice(0, 900)); } for (const c of b.contexts()) await c.close(); }
await b.close(); for (const s of servers) s.close();
console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
