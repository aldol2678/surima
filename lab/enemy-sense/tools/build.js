'use strict';
/* 시험 페이지를 파일 하나짜리 HTML로 만든다 (Node, 의존성 없음)
     node lab/enemy-sense/tools/build.js          → lab/enemy-sense/enemy-sense-lab.html
     node lab/enemy-sense/tools/build.js --check  → 다시 만들어 커밋된 파일과 같은지만 확인 */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const LAB = path.join(__dirname, '..'), OUT = path.join(LAB, 'enemy-sense-lab.html'), read = (f) => fs.readFileSync(path.join(LAB, f), 'utf8');
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const html = Buffer.from(read('src/page.html').replace('<!--DATA-->', () => ['../../enemy-sense.js', 'src/arena.js', 'src/bot.js', 'src/app.js'].map(f => `<script>\n${safe(read(f))}</script>`).join('\n'))), sha = crypto.createHash('sha256').update(html).digest('hex');
if (process.argv.includes('--check')) { const same = fs.existsSync(OUT) && html.equals(fs.readFileSync(OUT)); console.log((same ? '같음 ' : '다름 ') + sha); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, html); console.log(`enemy-sense-lab.html ${html.length} B\nSHA-256 ${sha}`);
