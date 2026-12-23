/* 시험 페이지를 파일 하나짜리 HTML로 만든다 (먼저 npm ci가 필요하다)
     node lab/enemy-sense/tools/build.mts          → lab/enemy-sense/enemy-sense-lab.html
     node lab/enemy-sense/tools/build.mts --check  → 다시 만들어 커밋된 파일과 같은지만 확인 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildScripts } from '../../../rust-core/scripts.mts';
const LAB = path.join(import.meta.dirname, '..'), OUT = path.join(LAB, 'enemy-sense-lab.html'), read = (f: string) => fs.readFileSync(path.join(LAB, f), 'utf8');
const safe = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const sense = buildScripts().find(s => s.file === 'src/enemy-sense.ts')!.js.toString();
const html = Buffer.from(read('src/page.html').replace('<!--DATA-->', () => [sense, ...['src/arena.js', 'src/bot.js', 'src/app.js'].map(read)].map(s => `<script>\n${safe(s)}</script>`).join('\n'))), sha = crypto.createHash('sha256').update(html).digest('hex');
if (process.argv.includes('--check')) { const same = fs.existsSync(OUT) && html.equals(fs.readFileSync(OUT)); console.log((same ? '같음 ' : '다름 ') + sha); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, html); console.log(`enemy-sense-lab.html ${html.length} B\nSHA-256 ${sha}`);
