/* 황금 포격 시험장을 만든다 (Node 22.18 이상)
     node lab/golden-barrage/tools/build.mts [나갈 폴더]   기본은 lab/golden-barrage/dist (커밋하지 않는다)
   나가는 것
     index.html          본편 그대로 (바이트가 같다)
     vfx/index.html      본편에 저장 분리와 여는 화면만 얹은 시험장
     vfx/arc-*.js        시험장 전용 스크립트. 필드에 들어간 뒤에 받는다
     vfx/seal-*.png …    전용 문양. 같은 때에 받는다
     music/, vfx/music/  본편의 배경음악 그대로. 게임이 제 주소에서 찾는다
   본편 HTML은 고치지 않으므로 일반 주소에는 시험장의 코드도 요청도 없다. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';

const emit = process.emitWarning; process.emitWarning = ((w: string | Error, ...a: any[]) => (String(w).includes('stripTypeScriptTypes') ? undefined : (emit as any).call(process, w, ...a))) as typeof process.emitWarning;

const ROOT = path.resolve(import.meta.dirname, '../../..'), LAB = path.join(ROOT, 'lab/golden-barrage');
const sha = (b: Buffer | string): string => crypto.createHash('sha256').update(b).digest('hex');

/* 시험장의 스크립트 하나로 묶는다. 모듈마다 제 이름 공간을 준다 */
export function bundle(entry = path.join(LAB, 'src/main.ts')): string {
  const ids = new Map<string, number>(), out: string[] = [];
  const add = (file: string): number => {
    const had = ids.get(file); if (had !== undefined) { if (had < 0) throw Error(`${file}: 서로 부른다`); return had; } ids.set(file, -1); const text = fs.readFileSync(file, 'utf8'); let js: string;
    if (file.endsWith('.glsl')) js = `exports.default = ${JSON.stringify(lean(text))};`;
    else {
      const names: string[] = [], at = (to: string): string => `require(${add(path.resolve(path.dirname(file), to))})`; js = stripTypeScriptTypes(text, { mode: 'strip' }).replace(/^import (\w+) from '(\.[^']+)';/gm, (_: string, name: string, to: string) => `const ${name} = ${at(to)}.default;`).replace(/^import (\{[^}]+\}) from '(\.[^']+)';/gm, (_: string, list: string, to: string) => `const ${list} = ${at(to)};`)
        .replace(/^export default (\w+);/gm, 'exports.default = $1;').replace(/^export (const|let|function|class) (\w+)/gm, (_: string, kind: string, name: string) => { names.push(name); return `${kind} ${name}`; }).replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n'); if (/^(import|export) /m.test(js)) throw Error(`${file}: 옮기지 못한 꼴이 있다`); js += names.map(n => `exports.${n} = ${n};`).join(' ');
    }
    const id = out.length; ids.set(file, id); out.push(`/* ${path.relative(ROOT, file)} */ (exports, require) => {\n${js.trim()}\n}`); return id;
  }; const main = add(entry);
  return `(() => {\n'use strict';\nconst parts = [\n${out.join(',\n')}\n], made = [], require = i => { if (!made[i]) { made[i] = {}; parts[i](made[i], require); } return made[i]; };\nglobalThis.GoldenLab = require(${main}).default;\n})();\n`;
}
/* 셰이더의 주석과 들여쓰기를 뺀다. 줄은 남겨 오류의 자리를 알아볼 수 있게 한다 */
const lean = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n').trim() + '\n';

/* 시험장의 저장은 접두사를 달아 본편과 나눈다. 본편의 저장은 읽지도 쓰지도 않는다 */
const isolate = `(() => { const pre = 'surima:golden-barrage:'; for (const name of ['localStorage', 'sessionStorage']) { let real = null; try { real = window[name]; } catch {} const own = () => { if (!real) throw Error('Storage is unavailable'); return real; }, keys = () => { const s = own(), a = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k !== null && k.startsWith(pre)) a.push(k); } return a; }; Object.defineProperty(window, name, { value: { get length() { return keys().length; }, key: i => keys()[Number(i)]?.slice(pre.length) ?? null, getItem: k => own().getItem(pre + String(k)), setItem: (k, v) => own().setItem(pre + String(k), String(v)), removeItem: k => own().removeItem(pre + String(k)), clear: () => { for (const k of keys()) own().removeItem(k); } } }); } })();`;

export function page(game: string, script: string): string {
  for (const mark of ['<head>', '</body>', '<title>수리마 Surima</title>']) if (game.split(mark).length !== 2) throw Error(`본편에서 ${mark}을 하나만 찾아야 한다`);
  const boot = fs.readFileSync(path.join(LAB, 'src/boot.js'), 'utf8'); if (/<\/script/i.test(boot)) throw Error('여는 스크립트에 닫는 꼬리표가 있다');
  return game.replace('<head>', () => `<head><meta name="robots" content="noindex,nofollow,noarchive"><script>${isolate}</script>`).replace('<title>수리마 Surima</title>', '<title>황금 마법진 집중 포격 · 수리마 시험장</title>').replace('</body>', () => `<script data-base="./" data-src="./${script}">\n${boot}</script></body>`);
}
export function build(dir: string): Record<string, number> {
  const vfx = path.join(dir, 'vfx'); fs.rmSync(vfx, { recursive: true, force: true }); fs.mkdirSync(vfx, { recursive: true }); const game = fs.readFileSync(path.join(ROOT, 'index.html')), js = bundle(); new Function(js); const name = `arc-${sha(js).slice(0, 10)}.js`, files: Record<string, number> = {};
  const put = (f: string, b: Buffer | string): void => { fs.writeFileSync(path.join(dir, f), b); files[f] = Buffer.byteLength(b); }; put('index.html', game); put('vfx/index.html', page(game.toString('utf8'), name)); put('vfx/' + name, js); for (const f of fs.readdirSync(path.join(LAB, 'assets'))) if (f.endsWith('.png')) put('vfx/' + f, fs.readFileSync(path.join(LAB, 'assets', f)));
  for (const to of ['music/', 'vfx/music/']) { fs.mkdirSync(path.join(dir, to), { recursive: true }); for (const f of fs.readdirSync(path.join(ROOT, 'music'))) put(to + f, fs.readFileSync(path.join(ROOT, 'music', f))); } return files;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) { const dir = path.resolve(process.argv[2] ?? path.join(LAB, 'dist')), files = build(dir); for (const [f, n] of Object.entries(files)) console.log(`${String(n).padStart(9)} B  ${f}`); console.log(dir); }
