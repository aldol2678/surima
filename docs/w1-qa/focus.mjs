// Playwright 기본 포커스 에뮬레이션은 탭을 전환해도 document.hidden을 false로 유지한다.
// 이 시험만 일회용 새 Chromium 프로필에 기본값을 바꾸지 않고 연결한다.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { open } from './controlled.mjs';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const options = require('./launcher.cjs')();

export async function audioPage(server, run) {
  const dir=mkdtempSync(join(tmpdir(),'w1-audio-'));
  const file=join(dir,'DevToolsActivePort');
  const proc=spawn(options.executablePath||chromium.executablePath(),[
    ...options.args,'--no-first-run','--no-default-browser-check','--no-sandbox','--disable-background-networking',
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'
  ],{stdio:'ignore'});
  const exit=once(proc,'exit');
  let b;
  try {
    for(let i=0;i<300 && !existsSync(file) && proc.exitCode===null;i++) await delay(100);
    assert(existsSync(file),'Chromium 시작 실패. 가상 디스플레이와 QA_CHROMIUM을 확인하세요.');
    const port=Number(readFileSync(file,'utf8').split('\n')[0]);
    b=await chromium.connectOverCDP('http://127.0.0.1:'+port,{noDefaults:true});
    const ctx=b.contexts()[0];
    await ctx.addInitScript(()=>{
      window.realAudio=window.AudioContext;
      window.interval=window.setInterval;
    });
    const adapter={newContext:async opts=>({newPage:async()=>{
      const p=await ctx.newPage();
      await p.bringToFront();
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('Emulation.setDeviceMetricsOverride',{...opts.viewport,mobile:true,deviceScaleFactor:1});
      await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
      return p;
    }})};
    return await run(await open(adapter,server));
  } finally {
    if (b?.isConnected()) {
      await (await b.newBrowserCDPSession()).send('Browser.close').catch(()=>{});
      await b.close();
    }
    if (proc.exitCode===null && !proc.signalCode) proc.kill();
    await exit;
    rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}
