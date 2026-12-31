/* 폰에서 두 거인을 번갈아 보는 시험판: node lab/moss-giant-blender/tools/trial.mts <새 HTML 경로>
   본편 index.html을 읽어 새 파일 하나를 만든다. 본편 파일은 고치지 않는다. music/ 폴더가 옆에 있으면 음악도 난다.
   저장은 이 문서 안에만 있다. 본편의 저장은 쓰지 않고, 그래픽과 조작 설정만 처음에 읽어 온다 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { READ } from './read-giant.mts';
const here = import.meta.dirname, at = (...p: string[]) => path.join(here, ...p);

export function buildTrial(html = fs.readFileSync(at('../../../index.html'), 'utf8')): string {
  const swap = (from: string, to: string) => { if (html.split(from).length !== 2) throw Error('본편이 바뀌었다. 확인할 곳: ' + from); html = html.replace(from, () => to); };
  swap('<head>', `<head>
    <meta name="robots" content="noindex,nofollow">
    <meta name="surima-preview" content="moss-giant">
    <script>
    (() => { // 게임이 저장을 읽기 전에, 이 문서 안에서만 쓰는 저장소로 바꾼다
      const real = (k) => { try { return window[k]; } catch { return null; } }, make = (rows) => new Proxy({
        getItem: (k) => rows.has(String(k)) ? rows.get(String(k)) : null, setItem: (k, v) => { rows.set(String(k), String(v)); }, removeItem: (k) => { rows.delete(String(k)); }, clear: () => rows.clear(), key: (i) => [...rows.keys()][i] ?? null, get length() { return rows.size; },
      }, { get: (box, k) => k in box ? box[k] : rows.get(k), ownKeys: () => [...rows.keys()], getOwnPropertyDescriptor: (_, k) => rows.has(k) ? { value: rows.get(k), enumerable: true, configurable: true, writable: true } : undefined });
      const mine = new Map(), box = real('localStorage'); try { for (let i = 0; box && i < box.length; i++) { const k = box.key(i); if (/^wizard-sandbox:(gfx|settings|feel)\\b/.test(k)) mine.set(k, box.getItem(k)); } } catch {}
      Object.defineProperty(window, 'localStorage', { value: make(mine) }); Object.defineProperty(window, 'sessionStorage', { value: make(new Map()) });
      window.giantTrial = { store: localStorage };
    })();
    </script>`);
  swap('<title>수리마 Surima</title>', '<title>수리마 · 이끼거인 시험판</title>');
  swap('function enterField() { audio(); if (FieldView.enter()) beginPlay(); }', 'function enterField() { audio(); if (window.giantTrial.store !== localStorage || !window.giantTrial.enter) return; if (window.giantTrial.enter()) beginPlay(); }');
  const page = fs.readFileSync(at('trial.page.js'), 'utf8').replace('/*READ*/', () => READ).replace('/*GLB*/', () => fs.readFileSync(at('../moss-giant.glb')).toString('base64'));
  const end = html.lastIndexOf('</body>'); if (end < 0) throw Error('본편의 끝을 찾지 못했다'); return html.slice(0, end) + `<script>\n${page}    </script>\n  ` + html.slice(end);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(import.meta.filename)) {
  if (!process.argv[2]) throw Error('시험판을 저장할 새 HTML 경로를 적어 주세요'); const out = Buffer.from(buildTrial());
  fs.writeFileSync(process.argv[2], out, { flag: 'wx' }); console.log(process.argv[2], out.length, 'B SHA-256', crypto.createHash('sha256').update(out).digest('hex'));
}
