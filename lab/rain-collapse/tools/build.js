'use strict';
/* 파일 하나짜리 시험 페이지 만들기 (Node, 의존성 없음)
     node lab/rain-collapse/tools/build.js          → lab/rain-collapse/rain-collapse-lab.html
     node lab/rain-collapse/tools/build.js --check  → 다시 만들어 커밋된 파일과 같은지만 확인
   three.js(r186, MIT)는 본편 index.html에 이미 들어 있는 묶음을 그대로 꺼내 쓴다. 물리 코어(house.wasm)와 wasm-core.js도 저장소의 것 그대로다. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const LAB = path.join(__dirname, '..'), ROOT = path.join(LAB, '../..'), OUT = path.join(LAB, 'rain-collapse-lab.html');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), text = (f) => fs.readFileSync(path.join(LAB, 'src', f), 'utf8');
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), tag = (attrs, s) => `<script${attrs}>${s}</script>\n`;
const three = Buffer.from(/<script src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'))[1], 'base64').toString('utf8');
if (!/REVISION|"186"/.test(three)) throw Error('index.html의 첫 묶음이 three.js가 아니다');
const wasm = fs.readFileSync(path.join(ROOT, 'house.wasm')), core = fs.readFileSync(path.join(ROOT, 'wasm-core.js'), 'utf8'), page = text('page.html'), src = ['rules.js', 'shapes.js', 'view.js', 'sound.js', 'app.js'].map(text);
const id = sha([page, ...src, three, core, sha(wasm)].join('\0')).slice(0, 10);
const html = Buffer.from(page.replace('<!--DATA-->', () => tag(' type="application/json" id="lab-meta"', JSON.stringify({ id, wasm: sha(wasm) })) + tag(' type="text/plain" id="lab-wasm"', wasm.toString('base64')) + tag('', '/* three.js r186, MIT License, Copyright 2010-2026 three.js authors */\n' + safe(three)) + tag('', safe(core)) + src.map(s => tag('', safe(s))).join('')));
if (process.argv.includes('--check')) { const same = fs.existsSync(OUT) && html.equals(fs.readFileSync(OUT)); console.log((same ? '같음 ' : '다름 ') + sha(html)); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, html);
console.log(`rain-collapse-lab.html ${html.length} B\nSHA-256 ${sha(html)}\n빌드 ${id}`);
