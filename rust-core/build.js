'use strict';
/* 물리 코어 빌드 · 내장본 갱신 · 일치 확인 (Node, 의존성 없음. rustup이 rust-toolchain.toml의 컴파일러를 쓴다)
     node rust-core/build.js            cargo test → 릴리스 빌드 → house.wasm 갱신 → index.html 내장본 갱신
     node rust-core/build.js --check    아무것도 고치지 않고 확인만: 소스 빌드 == house.wasm == index.html 내장 base64, 파일로 둔 스크립트 == 내장본 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process'), { stripTypeScriptTypes } = require('node:module');
const ROOT = path.join(__dirname, '..'), CHECK = process.argv.includes('--check');
const at = (f) => path.join(ROOT, f), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const target = process.env.CARGO_TARGET_DIR || path.join(os.tmpdir(), 'house-core-target'); // 저장소 안에 빌드 산출물을 남기지 않는다
const cargo = (...a) => execFileSync('cargo', [...a, '--target-dir', target], { cwd: __dirname, stdio: ['ignore', 'inherit', 'inherit'] });

cargo('test', '--release', '--quiet');
cargo('build', '--release', '--quiet', '--target', 'wasm32-unknown-unknown');
const built = fs.readFileSync(path.join(target, 'wasm32-unknown-unknown/release/house.wasm'));

const WASM = /(data:application\/octet-stream;base64,)([A-Za-z0-9+/=]+)/g, JS = /(<script src="data:application\/javascript;base64,)([A-Za-z0-9+/=]+)("><\/script>)/g;
// 원본 파일로 관리하고 index.html에 넣어 두는 스크립트: 파일 이름 → 그 파일임을 알아보는 문구
const SCRIPTS = { 'wasm-core.js': 'root.HouseWasmCore = api', 'src/spell-sounds.ts': 'globalThis.SpellSounds = ', 'src/spell-sfx.ts': 'globalThis.SpellSfx = ', 'src/music.ts': 'globalThis.Music = ',
  'invasion-rules.js': 'root.InvasionRules = api', 'workshop-rules.js': 'root.WorkshopRules = api',
  'dungeon-rules.js': 'root.DungeonRules = api', 'dungeon-view.js': 'root.DungeonView = view',
  'hero-rules.js': 'root.HeroRules = api', 'hero-motion.js': 'root.HeroMotion = {', 'hero-view.js': 'root.HeroView = view',
  'field-rules.js': 'root.FieldRules = api', 'field-land.js': 'root.FieldLand = land', 'hud-rules.js': 'root.HudRules = api', 'hud-view.js': 'view = root.HUD = {', 'field-view.js': 'root.FieldView = view' };
// 타입스크립트(src/*.ts)는 타입만 지워 담는다 (Node 22.13 이상). `export default`가 전역 이름으로 나가고, `import`는 앞서 담긴 전역 이름을 읽는다
const globalOf = (f) => SCRIPTS[f].match(/\w+(?= = $)/)[0];
const source = (f) => !f.endsWith('.ts') ? fs.readFileSync(at(f)) : Buffer.from(`/* 원본은 ${f}. node rust-core/build.js가 만든 것이라 여기서 고치지 않는다 */\n(() => {\n` + stripTypeScriptTypes(fs.readFileSync(at(f), 'utf8'))
  .replace(/^import (\w+) from '\.\/([\w-]+\.ts)';$/gm, (m, name, from) => `const ${name} = globalThis.${globalOf('src/' + from)};`).replace(/^export (?=function|const)/gm, '').replace(/^export default /m, SCRIPTS[f]) + '})();\n');
const nameOf = (b64) => { const b = Buffer.from(b64, 'base64'); return Object.keys(SCRIPTS).find(f => b.includes(SCRIPTS[f])); };
let html = fs.readFileSync(at('index.html'), 'utf8');
if (!CHECK) {
  fs.writeFileSync(at('house.wasm'), built);
  html = html.replace(WASM, (m, a) => a + built.toString('base64')).replace(JS, (m, a, b, c) => { const f = nameOf(b); return f ? a + source(f).toString('base64') + c : m; });
  fs.writeFileSync(at('index.html'), html);
}
let bad = 0;
const same = (name, a, b) => { const ok = a.equals(b); if (!ok) bad++; console.log(`${ok ? '같음' : '다름'}  ${name}  ${a.length} B ${sha(a).slice(0, 16)}… / ${b.length} B ${sha(b).slice(0, 16)}…`); };
const wasm = fs.readFileSync(at('house.wasm')), embedded = [...html.matchAll(WASM)], scripts = [...html.matchAll(JS)].map(m => [nameOf(m[2]), m[2]]).filter(m => m[0]);
same('소스 빌드 / house.wasm', built, wasm);
embedded.forEach((m, i) => same(`house.wasm / index.html 내장 ${i + 1}`, wasm, Buffer.from(m[2], 'base64')));
scripts.forEach(([f, b64]) => same(f + ' / index.html 내장', source(f), Buffer.from(b64, 'base64')));
if (!embedded.length || scripts.length !== Object.keys(SCRIPTS).length) { bad++; console.log('다름  index.html에서 내장본을 찾지 못함'); }
console.log('house.wasm SHA-256 ' + sha(wasm));
process.exit(bad ? 1 : 0);
