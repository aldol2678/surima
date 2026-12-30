// 그림·규칙 대조용. 저장소의 가상 프레임 도구를 쓰며 로딩 시간 측정에는 쓰지 않는다.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sizes } from './browser.mjs';
const require = createRequire(import.meta.url);
const B = require('../invasion.bot.js');
export const web = process.env.WEB || 'dist/web';
export const manifest = require(resolve(web,'manifest.json'));
export const wait = B.wait;

export function save(name, data) {
  if (!process.env.RESULTS) return;
  mkdirSync(process.env.RESULTS,{recursive:true});
  const path = join(process.env.RESULTS,name);
  writeFileSync(path,Buffer.isBuffer(data) ? data : JSON.stringify(data,null,2)+'\n');
}

export async function open(b, s, device='touch', scale=1) {
  const [width,height] = sizes[device];
  const p = await B.open(b,s.url,{fieldOnly:true, vp:{width,height},touch:device!=='pc',scale,
    gfx:{v:1,preset:'custom',particles:1,resolution:1,shadows:false,fpsCap:60}});
  await p.evaluate(() => __seed(11));
  return p;
}

export async function enter(p) {
  await p.evaluate(() => {
    canvas.requestPointerLock=()=>{};
    enterField(); locked=playing=started=true;
    document.body.classList.add('playing');
    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    FieldView.air.hold('clear');
    __T.frames(6);
  });
}

export const sheetState = p => p.evaluate(() => SurimaSheets.report());
export const sheetIdle = p => wait(p, () => !SurimaSheets.report().loading);
