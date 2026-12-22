'use strict';
/* 단일 HTML 만들기:  node lab/engine-render/tools/build.js          → lab/engine-render/engine-render-lab.html
                     node lab/engine-render/tools/build.js --check  → 다시 만들어 커밋된 파일과 같은지만 확인
   three.js와 house.wasm은 본게임이 쓰는 것을 그대로 넣는다. 묶기는 esbuild(버전 고정)를 npx로 쓴다. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib'), { execFileSync } = require('node:child_process');
const LAB = path.join(__dirname, '..'), ROOT = path.join(LAB, '../..'), OUT = path.join(LAB, 'engine-render-lab.html');
const ESBUILD = 'esbuild@0.25.12', ENGINE = '7c88929c3be185396b40745c21ddc6c9af74ec3b', GAME = 'a3b11f8195a270f4a2cac8fe88ea13b7f3b6cbbc';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), wasm = fs.readFileSync(path.join(ROOT, 'house.wasm'));
const three = Buffer.from(index.match(/<script src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"/)[1], 'base64').toString();
const trace = zlib.brotliDecompressSync(fs.readFileSync(path.join(LAB, 'trace/collapse.json.br'))).toString();
const m = JSON.parse(trace).meta;
if (m.wasmSha256 !== sha(wasm) || m.indexSha256 !== sha(index)) throw Error('기록이 지금의 index.html·house.wasm에서 나온 것이 아니다. tools/record.js를 다시 돌릴 것');
if (!index.includes(wasm.toString('base64'))) throw Error('house.wasm이 index.html 내장본과 다르다');
const app = execFileSync('npx', ['--yes', ESBUILD, path.join(LAB, 'src/app.mjs'), '--bundle', '--format=iife', '--target=es2022', '--charset=utf8', '--legal-comments=inline', '--log-level=warning'], { cwd: LAB, maxBuffer: 1 << 26 }).toString();
const core = fs.readFileSync(path.join(ROOT, 'wasm-core.js'), 'utf8'), license = fs.readFileSync(path.join(LAB, 'engine/LICENSE'), 'utf8');
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const id = sha(app + three + core + trace + sha(wasm) + fs.readFileSync(path.join(LAB, 'src/page.html'))).slice(0, 10);
const tag = (attrs, s) => `<script${attrs}>${s}</script>\n`;
const html = fs.readFileSync(path.join(LAB, 'src/page.html'), 'utf8').replace('<!--DATA-->', () =>
  `<!--\n이 파일에 들어 있는 것\n- three.js r186: Copyright 2010-2026 Three.js Authors, MIT License (전문은 아래 코드의 표기와 https://github.com/mrdoob/three.js/blob/master/LICENSE)\n- 알돌엔진 ${ENGINE} research/engine-next 일부:\n\n${license}\n-->\n` +
  tag(' type="application/json" id="lab-meta"', JSON.stringify({ game: GAME, engine: ENGINE, id, wasm: sha(wasm), three: 'r186' })) +
  tag(' type="application/json" id="lab-trace"', safe(trace)) + tag(' type="text/plain" id="lab-wasm"', wasm.toString('base64')) +
  tag('', safe(three)) + tag('', safe(core)) + tag('', safe(app)));
const buf = Buffer.from(html);
if (process.argv.includes('--check')) {
  const same = fs.existsSync(OUT) && buf.equals(fs.readFileSync(OUT));
  console.log((same ? '같음 ' : '다름 ') + sha(buf)); process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, buf);
console.log(`engine-render-lab.html ${buf.length} B\nSHA-256 ${sha(buf)}\n빌드 ${id}`);
