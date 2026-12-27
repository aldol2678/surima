/* 물리 코어 빌드 · 타입 검사와 변환 · 내장본 갱신 · 일치 확인. 처음 한 번 npm ci가 필요하다 (자세한 것은 docs/BUILD.md)
     node rust-core/build.mts             cargo test → 릴리스 빌드 → house.wasm 갱신 → 타입 검사 → index.html 내장본 갱신
     node rust-core/build.mts --scripts   Rust는 두고 스크립트만: 타입 검사 → index.html 내장본 갱신
     node rust-core/build.mts --check     아무것도 고치지 않고 확인만: 소스 빌드 == house.wasm == index.html 내장 base64, 스크립트 원본 == 내장본
   rustup이 rust-toolchain.toml의 컴파일러를 쓴다. 타입이 하나라도 틀리면 index.html을 건드리지 않고 멈춘다. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, SCRIPTS, buildScripts } from './scripts.mts';

const CHECK = process.argv.includes('--check'), ONLY = process.argv.includes('--scripts');
const at = (f: string) => path.join(ROOT, f), sha = (b: Buffer) => crypto.createHash('sha256').update(b).digest('hex');
// 서로 다른 작업 트리에서 같은 이름의 코어(예: ABI 7과 8)를 빌드해도 이전 바이너리를 가져오지 않는다.
const target = process.env.CARGO_TARGET_DIR || path.join(os.tmpdir(), 'house-core-target', sha(Buffer.from(ROOT)).slice(0, 16));
const cargo = (...a: string[]) => execFileSync('cargo', [...a, '--target-dir', target], { cwd: import.meta.dirname, stdio: ['ignore', 'inherit', 'inherit'] });

const scripts = buildScripts(); // 타입이 틀리면 여기서 멈춘다
let built: Buffer | null = null;
if (!ONLY) {
  cargo('test', '--release', '--quiet');
  cargo('build', '--release', '--quiet', '--target', 'wasm32-unknown-unknown');
  built = fs.readFileSync(path.join(target, 'wasm32-unknown-unknown/release/house.wasm'));
}

const WASM = /(data:application\/octet-stream;base64,)([A-Za-z0-9+/=]+)/g, JS = /(<script src="data:application\/javascript;base64,)([A-Za-z0-9+/=]+)("><\/script>)/g;
let html = fs.readFileSync(at('index.html'), 'utf8');
const slots = [...html.matchAll(JS)].length; // 첫 자리는 three.js다. 그다음부터 SCRIPTS의 순서와 같다
if (slots !== SCRIPTS.length + 1) { console.error(`index.html의 스크립트 자리가 ${slots}개인데 ${SCRIPTS.length + 1}개여야 한다`); process.exit(1); }
if (!CHECK) {
  if (built) { const wasm = built; fs.writeFileSync(at('house.wasm'), wasm); html = html.replace(WASM, (_, a) => a + wasm.toString('base64')); }
  let i = -1; html = html.replace(JS, (m, a, _, c) => i++ < 0 ? m : a + scripts[i - 1].js.toString('base64') + c);
  fs.writeFileSync(at('index.html'), html);
}
let bad = 0;
const same = (name: string, a: Buffer, b: Buffer) => { const ok = a.equals(b); if (!ok) bad++; console.log(`${ok ? '같음' : '다름'}  ${name}  ${a.length} B ${sha(a).slice(0, 16)}… / ${b.length} B ${sha(b).slice(0, 16)}…`); };
const wasm = fs.readFileSync(at('house.wasm')), embedded = [...html.matchAll(WASM)], inside = [...html.matchAll(JS)].slice(1);
if (built) same('소스 빌드 / house.wasm', built, wasm);
embedded.forEach((m, i) => same(`house.wasm / index.html 내장 ${i + 1}`, wasm, Buffer.from(m[2], 'base64')));
scripts.forEach((s, i) => same(s.file + ' / index.html 내장', s.js, Buffer.from(inside[i][2], 'base64')));
if (!embedded.length) { bad++; console.log('다름  index.html에서 물리 코어의 내장본을 찾지 못함'); }
console.log('house.wasm SHA-256 ' + sha(wasm) + `\nindex.html ${Buffer.byteLength(html)} B SHA-256 ` + sha(Buffer.from(html)));
process.exit(bad ? 1 : 0);
