'use strict';
/* 물리 코어 빌드 · 내장본 갱신 · 일치 확인 (Node, 의존성 없음. rustup이 rust-toolchain.toml의 컴파일러를 쓴다)
     node rust-core/build.js            cargo test → 릴리스 빌드 → house.wasm 갱신 → index.html 내장본 갱신
     node rust-core/build.js --check    아무것도 고치지 않고 확인만: 소스 빌드 == house.wasm == index.html 내장 base64, wasm-core.js == 내장본 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), CHECK = process.argv.includes('--check');
const at = (f) => path.join(ROOT, f), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const target = process.env.CARGO_TARGET_DIR || path.join(os.tmpdir(), 'house-core-target'); // 저장소 안에 빌드 산출물을 남기지 않는다
const cargo = (...a) => execFileSync('cargo', [...a, '--target-dir', target], { cwd: __dirname, stdio: ['ignore', 'inherit', 'inherit'] });

cargo('test', '--release', '--quiet');
cargo('build', '--release', '--quiet', '--target', 'wasm32-unknown-unknown');
const built = fs.readFileSync(path.join(target, 'wasm32-unknown-unknown/release/house.wasm'));

const WASM = /(data:application\/octet-stream;base64,)([A-Za-z0-9+/=]+)/g, JS = /(<script src="data:application\/javascript;base64,)([A-Za-z0-9+/=]+)("><\/script>)/g;
const isFacade = (b64) => Buffer.from(b64, 'base64').includes('root.HouseWasmCore = api');
let html = fs.readFileSync(at('index.html'), 'utf8');
if (!CHECK) {
  fs.writeFileSync(at('house.wasm'), built);
  const facade = fs.readFileSync(at('wasm-core.js')).toString('base64');
  html = html.replace(WASM, (m, a) => a + built.toString('base64')).replace(JS, (m, a, b, c) => isFacade(b) ? a + facade + c : m);
  fs.writeFileSync(at('index.html'), html);
}
let bad = 0;
const same = (name, a, b) => { const ok = a.equals(b); if (!ok) bad++; console.log(`${ok ? '같음' : '다름'}  ${name}  ${a.length} B ${sha(a).slice(0, 16)}… / ${b.length} B ${sha(b).slice(0, 16)}…`); };
const wasm = fs.readFileSync(at('house.wasm')), embedded = [...html.matchAll(WASM)], facades = [...html.matchAll(JS)].filter(m => isFacade(m[2]));
same('소스 빌드 / house.wasm', built, wasm);
embedded.forEach((m, i) => same(`house.wasm / index.html 내장 ${i + 1}`, wasm, Buffer.from(m[2], 'base64')));
facades.forEach(m => same('wasm-core.js / index.html 내장', fs.readFileSync(at('wasm-core.js')), Buffer.from(m[2], 'base64')));
if (!embedded.length || !facades.length) { bad++; console.log('다름  index.html에서 내장본을 찾지 못함'); }
console.log('house.wasm SHA-256 ' + sha(wasm));
process.exit(bad ? 1 : 0);
