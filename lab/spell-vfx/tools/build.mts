/* 시험장을 파일 하나짜리 HTML로 만든다 (Node 22.18 이상)
     node lab/spell-vfx/tools/build.mts          → spell-vfx-lab.html
     node lab/spell-vfx/tools/build.mts --check  → 다시 만들어 커밋된 파일과 같은지만 확인
   지금 그림은 게임에 담기는 스크립트를 그대로, 옛 그림은 before/dungeon-view.js(PR #46의 ce4d4ea)를 그대로 싣는다. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, buildScripts } from '../../../rust-core/scripts.mts';

const emit = process.emitWarning; process.emitWarning = ((w: string | Error, ...a: any[]) => (String(w).includes('stripTypeScriptTypes') ? undefined : (emit as any).call(process, w, ...a))) as typeof process.emitWarning;
const LAB = path.join(ROOT, 'lab/spell-vfx'), read = (f: string) => fs.readFileSync(path.join(LAB, f), 'utf8'), sha = (b: Buffer) => crypto.createHash('sha256').update(b).digest('hex');
const t = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/typescript/bin/tsc'), '-p', LAB], { encoding: 'utf8' }); if (t.status) { console.error(t.stdout); process.exit(1); }

/* 시험장의 소스: 이름이 겹치지 않는 모듈을 차례로 이어 붙인다 */
const plain = (f: string) => stripTypeScriptTypes(read('src/' + f), { mode: 'strip' }).replace(/^import .*$/gm, '').replace(/^export (?=const|let|function|class)/gm, '').replace(/^export .*$/gm, '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
/* 게임에서 그대로 가져오는 것. 앞의 스크립트를 부르는 차례는 rust-core/scripts.mts의 것이다 */
const GAME = ['invasion-rules.js', 'src/workshop-parts.ts', 'workshop-rules.js', 'src/vfx-rules.ts', 'src/vfx-parts.ts', 'src/vfx.ts', 'dungeon-rules.js', 'dungeon-view.js', 'src/enemy-sense.ts', 'src/weather-rules.ts', 'src/rain-rules.ts', 'src/mage-tower-rules.ts', 'src/evidence-rules.ts', 'src/field-rules.ts', 'src/tall-grass.ts', 'src/mage-tower.ts', 'src/field-land.ts', 'src/weather-view.ts', 'hero-rules.js', 'hero-motion.js', 'hero-view.js'];
const all = new Map(buildScripts().map(s => [s.file, s.js.toString('utf8')])), three = Buffer.from(/<script src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'))![1]!, 'base64').toString('utf8');
const game = GAME.flatMap(f => { const js = all.get(f); if (js === undefined) throw Error(f + ': 게임에 담기지 않는 파일이다'); const now = `/* ==== 게임의 것 그대로: ${f} ==== */\n${js}`; return f === 'dungeon-view.js' ? ['/* ==== 옛 그림: ce4d4ea의 dungeon-view.js ==== */\n' + read('before/dungeon-view.js') + '\nglobalThis.DungeonOld = globalThis.DungeonView;', now] : [now]; });
const parts = ['/* three.js r186, MIT License, Copyright 2010-2026 three.js authors */\n' + three, `(() => {\n'use strict';\n${plain('shim.ts')}\n})();`, ...game, `(() => {\n'use strict';\n${['cut.ts', 'shots.ts', 'stage.ts', 'main.ts'].map(plain).join('\n\n')}\n})();`];
for (const p of parts) new Function(p); // 문법이 틀리면 여기서 멈춘다
const tag = (s: string) => `<script>\n${s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}\n</script>`;
const html = Buffer.from(read('src/page.html').replace('/*STYLE*/', () => read('src/style.css')).replace('<!--SCRIPTS-->', () => parts.map(tag).join('\n'))), out = path.join(LAB, 'spell-vfx-lab.html');
if (process.argv.includes('--check')) { const same = fs.existsSync(out) && html.equals(fs.readFileSync(out)); console.log(`${same ? '같다' : '다르다. 게임 파일이 바뀌었으면 시험장도 다시 만든다'}  ${html.length} B  ${sha(html)}`); process.exit(same ? 0 : 1); }
fs.writeFileSync(out, html); console.log(`spell-vfx-lab.html  ${html.length} B\n  SHA-256 ${sha(html)}`);
