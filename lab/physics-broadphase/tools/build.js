'use strict';
/* 폰 측정용 단일 HTML 만들기 (Node, 의존성 없음)
     node lab/physics-broadphase/tools/build.js          → lab/physics-broadphase/physics-broadphase-lab.html
     node lab/physics-broadphase/tools/build.js --check  → 다시 만들어 커밋된 파일과 같은지만 확인
   전 코어는 before.wasm.br(커밋 2882024의 house.wasm), 후 코어는 지금의 house.wasm이다. --after 파일로 바꿀 수 있다. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const LAB = path.join(__dirname, '..'), ROOT = path.join(LAB, '../..'), OUT = path.join(LAB, 'physics-broadphase-lab.html');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), text = (f) => fs.readFileSync(path.join(LAB, f), 'utf8');
const unpack = (f) => zlib.brotliDecompressSync(fs.readFileSync(path.join(LAB, f)));
const k = process.argv.indexOf('--after'), before = unpack('before.wasm.br'), after = fs.readFileSync(k > 0 ? process.argv[k + 1] : path.join(ROOT, 'house.wasm'));
if (before.equals(after)) throw Error('전과 후가 같은 코어다. house.wasm을 먼저 다시 빌드할 것');
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), tag = (attrs, s) => `<script${attrs}>${s}</script>\n`;
const trace = unpack('trace/collapse.json.br').toString(), core = fs.readFileSync(path.join(ROOT, 'wasm-core.js'), 'utf8'), scenes = text('src/scenes.js'), app = text('src/app.js'), page = text('src/page.html');
// 물리에 쓰지 않는 그림 자료는 뺀다
const slim = JSON.stringify((({ settle, ticks, hashes }) => ({ settle, ticks: ticks.map(t => ({ c: t.c })), hashes }))(JSON.parse(trace)));
const id = sha([page, app, scenes, core, slim, sha(before), sha(after)].join('\0')).slice(0, 10);
const html = Buffer.from(page.replace('<!--DATA-->', () =>
  tag(' type="application/json" id="lab-meta"', JSON.stringify({ id, before: sha(before), after: sha(after) })) + tag(' type="application/json" id="lab-trace"', safe(slim)) +
  tag(' type="text/plain" id="lab-before"', before.toString('base64')) + tag(' type="text/plain" id="lab-after"', after.toString('base64')) + tag('', safe(core)) + tag('', safe(scenes)) + tag('', safe(app))));
if (process.argv.includes('--check')) { const same = fs.existsSync(OUT) && html.equals(fs.readFileSync(OUT)); console.log((same ? '같음 ' : '다름 ') + sha(html)); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, html);
console.log(`physics-broadphase-lab.html ${html.length} B\nSHA-256 ${sha(html)}\n빌드 ${id}`);
