'use strict';
/* 시험장을 파일 하나짜리 HTML로 만든다 (Node 22.13 이상, 의존성 없음)
     node lab/spell-vfx/tools/build.js          → spell-vfx-lab.html, dist/spell-vfx.js
     node lab/spell-vfx/tools/build.js --check  → 다시 만들어 커밋된 파일과 같은지만 확인
     node lab/spell-vfx/tools/build.js --types  → tsc로 형 검사까지 (tsc가 있어야 한다)
   형은 Node에 든 stripTypeScriptTypes로 지운다. 배경·주인공·"전" 효과는 게임 파일을 읽기만 해서 그대로 넣는다. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { stripTypeScriptTypes } = require('node:module');
const emit = process.emitWarning; process.emitWarning = (w, ...a) => (String(w).includes('stripTypeScriptTypes') ? undefined : emit.call(process, w, ...a));
const LAB = path.join(__dirname, '..'), ROOT = path.join(LAB, '../..'), read = (f) => fs.readFileSync(f, 'utf8'), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/* ---------------- 아주 작은 묶음 도구: 이름이 겹치지 않는 모듈을 차례로 이어 붙인다 ---------------- */
function bundle(entry, outer) { // outer: { 파일: '전역 이름' } 이 파일에서 가져오는 이름은 묶지 않고 전역에서 꺼낸다
  const seen = new Set(), out = [];
  const visit = (file) => {
    if (seen.has(file)) return; seen.add(file); const dir = path.dirname(file), name = path.relative(path.join(LAB, 'src'), file);
    if (file.endsWith('.glsl')) throw new Error('glsl은 이름으로 가져온다: ' + file);
    let code = stripTypeScriptTypes(read(file), { mode: 'strip' }), head = '';
    code = code.replace(/^import\s+(?:(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';?[ \t]*$/gm, (_, one, many, from) => {
      const at = path.join(dir, from);
      if (one) { if (!from.endsWith('.glsl')) throw new Error('기본 내보내기는 glsl만: ' + from); return `const ${one} = ${JSON.stringify(read(at).replace(/\r/g, ''))};`; }
      const names = many.split(',').map(s => s.trim()).filter(Boolean); if (names.some(n => / as /.test(n))) throw new Error('이름을 바꿔 가져오지 않는다: ' + name);
      if (outer && outer[at]) return names.length ? `const { ${names.join(', ')} } = ${outer[at]};` : '';
      visit(at); return '';
    });
    if (/^import\s/m.test(code)) throw new Error('못 읽은 import: ' + name + '\n' + /^import.*$/m.exec(code)[0]);
    const names = [...code.matchAll(/^export\s+(?:const|let|function|class)\s+(\w+)/gm)].map(m => m[1]); if (file === entry) head = names.join(', ');
    code = code.replace(/^export\s+(?=const|let|function|class|async)/gm, '').replace(/^export\s*\{[^}]*\};?[ \t]*$/gm, (m) => { if (file === entry) head = [head, m.replace(/^export\s*\{|\};?\s*$/g, '').trim()].filter(Boolean).join(', '); return ''; });
    code = code.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    out.push(`/* ---- ${name} ---- */\n${code}`); if (file === entry) out.names = head;
  };
  visit(entry); return { code: out.join('\n\n'), names: out.names };
}

const engineAt = path.join(LAB, 'src/engine/index.ts'), eng = bundle(engineAt);
const engine = `/* 《마법사 샌드박스》 마법 효과 엔진. lab/spell-vfx/src/engine에서 만들어진 파일이다: 직접 고치지 말고 tools/build.js로 다시 만든다.\n * three.js를 전역 THREE로 받는다. 붙이는 방법은 docs/SPELL_VFX.md */\n(function (root) {\n'use strict';\n${eng.code}\n\nroot.SpellVfx = { ${eng.names} };\n})(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
const lab = bundle(path.join(LAB, 'src/lab/main.ts'), { [engineAt]: 'SpellVfx' }), shim = bundle(path.join(LAB, 'src/lab/shim.ts'));

/* ---------------- 게임에서 그대로 가져오는 것 ---------------- */
const GAME = ['invasion-rules.js', 'workshop-rules.js', 'dungeon-rules.js', 'dungeon-view.js', 'field-rules.js', 'field-land.js', 'hero-rules.js', 'hero-motion.js', 'hero-view.js'];
const three = Buffer.from(/<script src="data:application\/javascript;base64,([A-Za-z0-9+\/=]+)"/.exec(read(path.join(ROOT, 'index.html')))[1], 'base64').toString('utf8');
const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), tag = (s) => `<script>\n${safe(s)}\n</script>`;
const parts = ['/* three.js r186, MIT License, Copyright 2010-2026 three.js authors */\n' + three, `(() => {\n${shim.code}\n})();`, ...GAME.map(f => `/* ==== 게임 파일 그대로: ${f} ==== */\n` + read(path.join(ROOT, f))), engine, `(() => {\n'use strict';\n${lab.code}\n})();`];
for (const p of parts) new Function(p); // 문법이 틀리면 여기서 멈춘다
const html = Buffer.from(read(path.join(LAB, 'src/lab/page.html')).replace('/*STYLE*/', () => read(path.join(LAB, 'src/lab/style.css'))).replace('<!--SCRIPTS-->', () => parts.map(tag).join('\n')));

const files = [['spell-vfx-lab.html', html], ['dist/spell-vfx.js', Buffer.from(engine)]];
if (process.argv.includes('--types')) { const r = require('node:child_process').spawnSync('tsc', ['-p', LAB], { encoding: 'utf8' }); if (r.error) { console.log('tsc가 없다'); process.exit(2); } if (r.status) { console.log(r.stdout); process.exit(1); } console.log('형 검사 통과'); }
if (process.argv.includes('--check')) {
  let bad = 0; for (const [f, b] of files) { const p = path.join(LAB, f), same = fs.existsSync(p) && b.equals(fs.readFileSync(p)); if (!same) bad = 1; console.log(`${same ? '같음' : '다름'} ${f} ${b.length} B ${sha(b)}`); }
  if (bad) console.log('게임 파일이 바뀌었으면 시험장도 다시 만들어야 한다: ' + GAME.map(f => f + ' ' + sha(read(path.join(ROOT, f))).slice(0, 8)).join(', ')); process.exit(bad);
}
for (const [f, b] of files) { fs.mkdirSync(path.dirname(path.join(LAB, f)), { recursive: true }); fs.writeFileSync(path.join(LAB, f), b); console.log(`${f} ${b.length} B\n  SHA-256 ${sha(b)}`); }
