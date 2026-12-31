'use strict';
/* 마법 그림이 얼마나 무거운지 두 판을 견준다: 그리기 호출, 입자와 조각의 수, 반투명으로 칠하는 넓이, 한 프레임의 시간.
   node docs/vfx.measure.js [기준 폴더] [지금 폴더]     기준 폴더에는 index.html과 docs/invasion.bot.js가 있어야 한다 (git worktree로 옛 판을 꺼내면 된다)
   --count를 붙이면 시간은 재지 않는다.
   다른 작업과 동시에 돌리지 말 것. 시간은 소프트웨어 렌더러(SwiftShader)의 값이라 폰의 값이 아니다: 두 판의 비율만 본다. 폰에서 재는 법은 SPELL_VFX.md에 있다. */
const path = require('node:path'), { launch } = require('./invasion.bot.js');
const args = process.argv.slice(2), PASS = args.includes('--count') ? ['count'] : ['count', 'time'], roots = args.filter(a => a[0] !== '-'); if (!roots.length) roots.push('.');

/* 넓이 재기: 조각 셰이더의 끝에 '칠한 겹 하나 = 1/255'를 덧붙이고, 재는 프레임에서만 반투명 그림을 더하기로 바꿔 겹 수를 센다. 불투명한 것은 깊이만 남긴다 */
function hook() {
  const P = WebGL2RenderingContext.prototype, kind = new WeakMap(), M = window.__M = { on: false, n: { draws: 0, bits: 0, soft: 0 }, now: performance.now.bind(performance) };
  const make = P.createShader, src = P.shaderSource, clear = P.clear;
  P.createShader = function (t) { const s = make.call(this, t); kind.set(s, t); return s; };
  P.shaderSource = function (s, t) {
    if (kind.get(s) === this.FRAGMENT_SHADER) { const o = /layout\s*\(\s*location\s*=\s*0\s*\)\s*out\s+(?:highp\s+|mediump\s+|lowp\s+)?vec4\s+(\w+)/.exec(t); if (o) t = t.replace(/void\s+main\s*\(\s*(?:void)?\s*\)/, 'void main_()') + `\nuniform float uCount_;\nvoid main() { main_(); if (uCount_ > 0.5) ${o[1]} = vec4(1.0 / 255.0); }\n`; }
    return src.call(this, s, t);
  };
  P.clear = function (m) { if (!M.on || this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) return clear.call(this, m); const c = this.getParameter(this.COLOR_CLEAR_VALUE); this.clearColor(0, 0, 0, 0); clear.call(this, m); this.clearColor(...c); };
  const wrap = (raw, bits) => function (...a) {
    const g = this instanceof WebGL2RenderingContext ? this : M.gl; if (!M.on || g.getParameter(g.DRAW_FRAMEBUFFER_BINDING)) return raw.apply(this, a);
    const soft = g.isEnabled(g.BLEND), at = g.getUniformLocation(g.getParameter(g.CURRENT_PROGRAM), 'uCount_'); M.n.draws++; M.n.bits += bits(a, g); if (soft) M.n.soft++;
    const mask = g.getParameter(g.COLOR_WRITEMASK), b = ['BLEND_SRC_RGB', 'BLEND_DST_RGB', 'BLEND_SRC_ALPHA', 'BLEND_DST_ALPHA', 'BLEND_EQUATION_RGB', 'BLEND_EQUATION_ALPHA'].map(k => g.getParameter(g[k]));
    if (soft && at) { g.uniform1f(at, 1); g.colorMask(true, true, true, true); g.blendEquation(g.FUNC_ADD); g.blendFunc(g.ONE, g.ONE); } else g.colorMask(false, false, false, false);
    raw.apply(this, a);
    if (soft && at) g.uniform1f(at, 0); g.colorMask(...mask); g.blendFuncSeparate(b[0], b[1], b[2], b[3]); g.blendEquationSeparate(b[4], b[5]);
  };
  P.drawArrays = wrap(P.drawArrays, (a, g) => (a[0] === g.POINTS ? a[2] : 0)); P.drawElements = wrap(P.drawElements, (a, g) => (a[0] === g.POINTS ? a[1] : 0));
  P.drawArraysInstanced = wrap(P.drawArraysInstanced, a => a[3]); P.drawElementsInstanced = wrap(P.drawElementsInstanced, a => a[4]);
  const ext = P.getExtension; P.getExtension = function (k) { const e = ext.call(this, k); if (k === 'WEBGL_multi_draw' && e && !e.seen_) { M.gl = this; e.seen_ = true; for (const [f, n] of [['multiDrawArraysWEBGL', 5], ['multiDrawElementsWEBGL', 6]]) e[f] = wrap(e[f].bind(e), a => a[n] | 0); } return e; };
  M.count = (gl, draw) => { M.on = true; M.n = { draws: 0, bits: 0, soft: 0 }; draw(); M.on = false; const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i]; return { ...M.n, area: s / (w * h) }; };
}

const FOUR = [['fire', 'bolt'], ['water', 'blade'], ['storm', 'whirl'], ['steam', 'erupt']], HEAVY = [['fire', 'whirl'], ['lava', 'erupt'], ['water', 'wall'], ['cloud', 'bolt']];
const PHONE = { vp: { width: 412, height: 915 }, touch: true, particles: 0.65 };
const FIELD = "for (const f of run.foes) FieldView.dropFoe(f.id); run.foes.length = 0; FieldView.air.hold('clear'); player.pos.set(30, FieldRules.groundY(30, 10) + 1.7, 10); player.yaw = 0; player.pitch = -0.2;";
const HALL = 'DungeonView.room.hurtRest = 999; player.pos.set(0, 1.7, 9); player.yaw = 0; player.pitch = -0.05;';
const SCENES = [
  { name: '들판 · 폰 보통 · 네 마법 잇달아', mode: 'field', ...PHONE, setup: FIELD, craft: FOUR },
  { name: '들판 · 폰 보통 · 무거운 넷', mode: 'field', ...PHONE, setup: FIELD, craft: HEAVY },
  { name: '던전 · 폰 보통 · 네 마법 잇달아', mode: 'dungeon', ...PHONE, setup: HALL, craft: FOUR },
  { name: '던전 · 작은 폰 낮음 · 네 마법', mode: 'dungeon', vp: { width: 320, height: 568 }, touch: true, particles: 0.35, setup: HALL, craft: FOUR },
  { name: '자유 · 폰 보통 · 주문 일곱 잇달아', mode: 'free', ...PHONE, setup: 'player.pos.set(6, 1.7, 2); __T.aim(12, 3, -18);', spells: [0, 1, 2, 3, 4, 5, 6] },
  { name: '들판 · PC 높음 · 네 마법 잇달아', mode: 'field', vp: { width: 1280, height: 720 }, particles: 1, setup: FIELD, craft: FOUR },
];

async function one(browser, B, url, sc, pass) {
  const wrap = { newContext: async o => { const c = await browser.newContext(o); await c.addInitScript(hook); return c; } };
  const p = await B.open(wrap, url, { vp: sc.vp, touch: sc.touch, scale: 1, gfx: { v: 1, preset: 'custom', shadows: false, particles: sc.particles, resolution: 1, fpsCap: 60 } });
  const r = await p.evaluate(({ sc, pass }) => {
    canvas.requestPointerLock = () => {}; __seed(11);
    if (sc.mode === 'field') { __T.prepareCircle?.(5); enterField(); } else if (sc.mode === 'dungeon') enterDungeon();
    locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
    __T.frames(20); if (sc.mode === 'dungeon') DungeonView.skip(); __T.frames(3); (0, eval)(sc.setup); __T.frames(40);
    if (sc.craft) sc.craft.forEach(([a, b], i) => { loadout[i] = WorkshopRules.compile(WorkshopRules.recipe(a, b)); });
    const gl = renderer.getContext(), M = __M, one = new Uint8Array(4), list = sc.craft || sc.spells, gap = 15, rows = [], shot = () => pass === 'count' ? M.count(gl, __draw) : (() => { const t = M.now(); __draw(); const j = M.now() - t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return { js: j, all: M.now() - t }; })();
    const cast = (i) => { mana = 100; craftRest = 0; if (sc.craft) pickCraft(i); else selectSpell(sc.spells[i]); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); charge = 1; release(1); charge = 0; };
    // 한 바퀴를 먼저 돌려 셰이더 번역을 재는 데서 뺀다
    list.forEach((_, i) => { cast(i); __T.frames(gap); __draw(); }); __T.frames(500); for (let i = 0; i < 4; i++) __draw();
    const idle = shot(); for (let f = 0; f < list.length * gap + 90; f++) { if (f % gap === 0 && f / gap < list.length) cast(f / gap); if (pass === 'count' && f % 5) __frame(); else rows.push(shot()); } // 세는 일은 느려서 다섯 프레임에 한 번만
    return { idle, rows };
  }, { sc, pass });
  const logs = [...new Set(p.logs)]; await p.context().close(); if (logs.length) console.log('  기록:', logs.slice(0, 3).join(' | ')); return r;
}

(async () => {
  const b = await launch(), mid = (a, q = 0.5) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))], f = (n, d = 0) => n.toFixed(d);
  console.log('장면 | 판 | 그리기 호출 가운데/최대 (평소) | 입자·조각 최대 | 반투명 넓이 가운데/최대 (화면 몇 장, 평소를 뺀 값) | JS ms 가운데/느린 5% | 끝까지 ms 가운데/느린 5%\n---|---|---|---|---|---|---');
  for (const sc of SCENES) for (const [i, root] of roots.entries()) {
    const B = require(path.resolve(root, 'docs/invasion.bot.js')), s = await B.serve(), c = await one(b, B, s.url, sc, 'count'), t = PASS[1] ? await one(b, B, s.url, sc, 'time') : { rows: [{ js: 0, all: 0 }] }; s.close();
    const d = c.rows.map(r => r.draws), a = c.rows.map(r => r.area - c.idle.area), n = c.rows.map(r => r.bits - c.idle.bits), js = t.rows.map(r => r.js), all = t.rows.map(r => r.all);
    console.log(`${sc.name} | ${roots.length > 1 ? ['전', '후'][i] || root : '지금'} | ${mid(d)}/${Math.max(...d)} (${c.idle.draws}) | ${Math.max(...n)} | ${f(mid(a), 2)}/${f(Math.max(...a), 2)} | ${f(mid(js), 1)}/${f(mid(js, 0.95), 1)} | ${f(mid(all), 1)}/${f(mid(all, 0.95), 1)}`);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
