'use strict';
/* 7-04 ~ 7-08: 작은 화면에서 잘리거나 겹치는 자리를 잰다. 9서클, 재료 8종 99개씩.
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-layout.cjs [사진 둘 폴더] */
const H = require('../harness.cjs'), dir = process.argv[2];
const PHONE = [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [667, 375], [844, 390], [915, 412]], PC = [[1100, 680], [1366, 768], [1920, 1080], [2560, 1080]];
H.run(async ({ open, log }) => {
  for (const touch of [true, false]) {
    const p = await open({ clock: 'fake', vp: { width: 390, height: 844 }, touch }); await H.enterField(p);
    await p.evaluate(() => { __T.prepareCircle(9); __T.frames(20); for (const k of WorkshopRules.MATS) shopSave().mats[k] = 99; window.__off = () => { if (Growth.busy) Growth.close(); if (Journey.busy) Journey.close(); if (shop.open) closeShop(); locked = false; playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); __T.frames(6); }; });
    for (const [w, h] of touch ? PHONE : PC) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); await p.evaluate(() => { __off(); __T.frames(30); }); const size = w + 'x' + h;
      if (touch) { // 들판 단추와 조준점
        const g = await p.evaluate(() => { const X = innerWidth / 2, Y = innerHeight / 2, out = []; for (const e of document.querySelectorAll('#growth-hud button')) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(), dx = Math.max(r.left - X, 0, X - r.right), dy = Math.max(r.top - Y, 0, Y - r.bottom); out.push(e.id + ' ' + Math.hypot(dx, dy).toFixed(0) + 'px'); } return out.join(' · '); });
        log(size, '조준점에서 성장 단추까지:', g); if (dir) await p.screenshot({ path: `${dir}/layout-${size}-field.png` });
        const gold = []; for (const n of [0, 999, 9999, 99999, 123456]) gold.push(n + (await p.evaluate(n => { const s = shopSave(); s.growth.gold = n; Growth.open('gear'); const d = document.querySelector('#growth-win'), h = d.querySelector('h1,h2').getBoundingClientRect(), x = [...d.querySelectorAll('button')].find(b => /닫기/.test(b.getAttribute('aria-label') || '')).getBoundingClientRect(), t = d.textContent.match(/[\d,]+ 골드/); __shown = t && t[0]; return (x.top > h.bottom + 8 ? ' 아래 줄 왼쪽(x=' + x.left.toFixed(0) + ', y=' + x.top.toFixed(0) + ')' : ' 제자리') + ' [' + __shown + ']'; }, n))); // 표시된 골드도 함께 적어 헛것이 아닌지 본다
        if (w < 400) log('   장비 창 닫기 단추:', gold.join(' | ')); if (dir && w < 400) await p.screenshot({ path: `${dir}/layout-${size}-gear.png` }); await p.evaluate(() => __off());
      }
      const a = await p.evaluate(() => { openShop('field', true); if (!/연금술/.test(document.querySelector('#ws-title').textContent)) Workshop.act('room', '', document.body); Workshop.act('tab', 'brew', document.body); const clip = e => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); let q = e, k = { l: -1e9, r: 1e9, t: -1e9, b: 1e9 }; while (q && q !== document.body) { const c = getComputedStyle(q); if (c.overflowX !== 'visible' || c.overflowY !== 'visible') { const b = q.getBoundingClientRect(); k.l = Math.max(k.l, b.left); k.r = Math.min(k.r, b.right); } q = q.parentElement; } return t.right > Math.min(k.r, innerWidth) + 2 || t.left < k.l - 2; };
        const top = [...document.querySelectorAll('#ws-mats b')], card = [...document.querySelectorAll('#ws-win button b')].filter(b => /\d+$/.test(b.textContent) && b.checkVisibility()); const small = [...document.querySelectorAll('#ws-win button small')].filter(e => e.checkVisibility() && e.scrollHeight > e.clientHeight + 4).map(e => e.textContent + ' ' + (e.scrollHeight - e.clientHeight) + 'px');
        return { top: top.length, cut: top.filter(clip).length, cards: card.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent + ' ' + (b.scrollWidth - b.clientWidth) + 'px'), small }; });
      log(size, '연금술 윗줄 재료 수', a.cut + '/' + a.top, '잘림 · 카드 이름 말줄임:', a.cards.join(', ') || '없음', '· 설명 잘림:', a.small.join(', ') || '없음'); if (dir) await p.screenshot({ path: `${dir}/layout-${size}-brew.png` }); await p.evaluate(() => __off());
    }
    if (touch) { // 연구실과 저장 이전의 작은 단추
      await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => RuneLab.open('menu')); await p.waitForTimeout(150);
      log('390x844 연구실 44px 미만:', (await p.evaluate(() => [...document.querySelectorAll('dialog[open] button, dialog[open] select')].filter(e => e.checkVisibility()).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => Math.min(r.width, r.height) < 43.5).map(([e, r]) => (e.id || e.textContent.trim().slice(0, 8)) + ' ' + r.width.toFixed(0) + '×' + r.height.toFixed(0)))).join(', '));
    }
    await p.close();
  }
});
