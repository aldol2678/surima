'use strict';
/* 7-01 반증용: playwright의 초점 흉내를 쓰지 않고 크로미움을 따로 켜(원격 규약만) 탭을 실제로 바꾼다. blur와 잠금 풀림을 브라우저가 스스로 보낸다
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-verify-blur.cjs */
const H = require('../harness.cjs'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { chromium } = require('playwright');
H.run(async ({ browser, url, log }) => {
  await browser.close(); // 한 번에 하나만 켠다
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit7-')), exe = process.env.CHROME || chromium.executablePath();
  const proc = spawn(exe, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,760', 'about:blank'], { stdio: 'ignore' });
  try {
    const f = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(f); i++) await H.sleep(100); const port = fs.readFileSync(f, 'utf8').split('\n')[0], api = (p, m = 'GET') => fetch(`http://127.0.0.1:${port}/json/${p}`, { method: m }).then(r => r.text()).then(t => { try { return JSON.parse(t); } catch { return t; } });
    const t = (await api('list')).find(t => t.type === 'page'), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wait = {}; ws.onmessage = e => { const m = JSON.parse(e.data); wait[m.id]?.(m.result || m.error); };
    const send = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); return r.exceptionDetails ? 'ERR ' + r.exceptionDetails.exception?.description : r.result?.value; };
    const until = async x => { for (let i = 0; i < 300; i++) { if (await ev(x) === true) return; await H.sleep(100); } throw Error('기다림 ' + x); };
    const click = async s => { const [x, y] = await ev(`(()=>{const r=document.querySelector('${s}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
    const key = type => send('Input.dispatchKeyEvent', { type, code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
    await send('Page.navigate', { url }); await until(`typeof physReady!=='undefined'&&physReady`); await ev(`localStorage.setItem('wizard-sandbox:gfx:v1',JSON.stringify({v:1,preset:'low'}))`); await send('Page.reload'); await H.sleep(500); await until(`typeof physReady!=='undefined'&&physReady`);
    await click('#field-btn'); await until(`started&&playing&&FieldView.atHome()`); await H.sleep(500);
    await ev(`window.__ev=[];addEventListener('blur',()=>__ev.push('blur'));addEventListener('focus',()=>__ev.push('focus'));document.addEventListener('visibilitychange',()=>__ev.push(document.visibilityState));document.addEventListener('pointerlockchange',()=>__ev.push(document.pointerLockElement?'잠금':'풀림'));0`);
    const st = () => ev(`JSON.stringify({playing,locked,freeMouse,paused:!pauseOverlay.classList.contains('hidden'),held:Object.keys(keys).filter(k=>keys[k]).join(),at:[+player.pos.x.toFixed(1),+player.pos.z.toFixed(1)],ev:__ev.join()})`);
    for (const lost of [false, true]) {
      await ev('__ev.length=0'); await key('keyDown'); await H.sleep(400); if (!lost) await key('keyUp');
      const other = await api('new?about:blank', 'PUT'); await api('activate/' + other.id); await H.sleep(800); // W는 다른 탭에서 떼었다: 이 탭에는 keyup이 오지 않는다
      await api('activate/' + t.id); await H.sleep(1600); await api('close/' + other.id);
      log(lost ? 'W를 누른 채 탭을 바꿈' : 'W를 떼고 탭을 바꿈(견줌)', await st()); if (!await ev('playing')) await click('#resume-btn'); await H.sleep(500);
      const a = JSON.parse(await st()); await H.sleep(2000); const b = JSON.parse(await st()); log('   이어서 아무것도 누르지 않은 2초', Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]).toFixed(1) + 'm', JSON.stringify(b));
    }
  } finally { proc.kill(); await H.sleep(300); fs.rmSync(dir, { recursive: true, force: true }); }
});
