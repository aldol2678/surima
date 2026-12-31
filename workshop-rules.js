/* 연금술 공방 규칙: 조합 → 마법 수치, 재료, 벼리기, 저장과 내보내기 코드. 화면(DOM·three.js)도 물리 코어도 모른다.
 * 조합을 하나씩 만들지 않는다. 부품(성질 7 · 형태 4 · 촉매 4종 × 두 자리)은 src/workshop-parts.json에 적고, compile이 어떤 조합이든 같은 식으로 수치로 바꾼다.
 *
 * 마법 하나 = { prop, form, path, end, forge, name, heat? }
 *   prop  성질 (원소 하나 또는 둘을 섞은 것)     form  형태
 *   path  먼저 넣은 재료 (나가는 동안) 또는 null   end   나중에 넣은 재료 (맞은 뒤) 또는 null
 *   forge 벼리기 1단: 'big' | 'swift' | null      name  붙인 이름 ('' = 조합 이름을 쓴다)
 *   heat  불 세기: 'low' | 'high'. 보통 불이면 칸이 없다 (옛 마법과 글자가 같다). 재료가 하나는 있어야 불을 고른다
 *
 * 촉매 하나 = { path, end, heat } = 재료 둘까지와 불 하나. 연금술 공방에서 달이고 마법 공방에서 마법에 끼운다.
 *   마법은 어느 촉매로 만들었는지가 아니라 무엇이 들었는지를 적는다. 그래서 옛 마법과 옛 코드가 그대로 열린다
 */
(function (root, factory) {
  const node = typeof module !== 'undefined' && module.exports;
  // 부품 표: Node에서는 JSON 파일을 바로 읽고, 게임에서는 앞서 담긴 스크립트(src/workshop-parts.ts)가 준다. withParts(표)는 다른 표로 규칙을 하나 더 만든다 (시험)
  const api = factory(node ? require('./src/workshop-parts.json') : root.WorkshopParts);
  api.withParts = factory;
  if (node) module.exports = api;
  root.WorkshopRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';

  /* ---------------- 부품: 표는 src/workshop-parts.json에 있다 ----------------
     여기서는 id로 찾는 표로 바꾸기만 한다. 차례는 JSON에 적힌 그대로다 (재료의 차례는 공유 코드에 남는다) */
  const table = (list, row) => { const o = {}; for (const x of list) o[x.id] = row(x); return o; };
  const ELEMENTS = table(D.elements, (x) => ({ name: x.name, css: x.css }));
  // damage: 몸 피해, struct: 구조 피해(M1의 값), range: 범위 배율, push: 밀어내는 속도, lift: 띄우는 정도
  const PROPS = table(D.props, (x) => ({ name: x.name, els: x.els.slice(), damage: x.damage, mana: x.mana, range: x.range, struct: x.struct, push: x.push, lift: x.lift, color: parseInt(x.css.slice(1), 16), css: x.css, does: x.does, short: x.short || x.does, group: x.group, unlock: x.unlock,
    /* 새 속성(F4): 그림·소리·자취·벽의 성질은 look의 것을 빌린다. fx는 맞았을 때 더 일어나는 일 */
    look: x.look || x.id, fx: x.fx || null, ignite: !!x.ignite, extinguish: !!x.extinguish, cast: x.cast || 1, dense: x.dense || null, over: x.over || null }));
  // radius [r0, r1]: 차지 c일 때 r0 + r1·c (범위 배율을 곱하기 전)
  const FORMS = table(D.forms, (x) => ({ name: x.name, radius: x.radius.slice(), mana: x.mana, damage: x.damage, does: x.does, good: x.good, bad: x.bad, unlock: x.unlock }));
  const CATS = table(D.materials, (x) => ({ name: x.name, css: x.css, path: x.path, end: x.end, cost: x.cost, swap: x.swap !== false, pathShort: x.pathShort || x.path, endShort: x.endShort || x.end, pathHint: x.pathHint || '', endHint: x.endHint || '', since: x.since || null, make: x.make || 0 })); /* since: 두 공방 뒤에 생긴 재료, make: 한 자리의 값(없으면 6) */
  // 불 세기. 보통 불은 표에 없다 (마법에 heat가 없다). 건물에 주는 피해와 건물에 닿는 폭은 보통 불을 넘지 않는다
  const HEATS = table(D.heats || [], (x) => ({ name: x.name, level: x.level, flames: x.flames, short: x.short, does: x.does, tell: x.tell, cost: x.cost, good: x.good, range: x.range, damage: x.damage, mana: x.mana, trail: x.trail ? { ...x.trail } : null }));
  const MID = { name: '보통 불', flames: 2, does: '지금 그대로', good: '두루', ...(D.mid || {}) };
  const TRAILS = D.trails || {};
  // 벽 형태: 속성마다 막는지, 밀려가는지, 떠미는지가 다르다 (src/workshop-parts.json의 walls)
  const WALLS = D.walls || { life: 8, thick: 0.55, height: 2.5, rise: 0.35, max: 2, giant: 1.5, props: {} };
  // 비법: 먼저 넣은 재료, 나중에 넣은 재료, 불이 모두 맞을 때 나오는 촉매
  const SECRETS = table(D.secrets || [], (x) => ({ id: x.id, name: x.name, path: x.path || null, end: x.end || null, heat: x.heat || null, does: x.does, weak: x.weak, tell: x.tell, shots: x.shots.slice() }));
  const FORGE = table(D.forge, (x) => ({ name: x.name, does: x.does, range: x.range, cast: x.cast }));
  const FORGE_DAMAGE = 1.1;                 // 벼리면 적에게 주는 피해 +10%p. 건물에 주는 피해는 그대로
  const CAT_MANA = 0.15;                    // 촉매 하나마다 마력 +15%
  const MAX_EMIT = 9;                       // 한 번 쏠 때 나오는 것의 상한
  const PATH = table(D.materials, (x) => ({ ...x.onPath }));
  // 끝 촉매가 하는 일의 세기 (피해는 그 마법의 한 대에 곱한다)
  const END = table(D.materials, (x) => ({ ...x.onEnd }));
  const DULL = 0.88;                        // 칼날은 적 하나를 꿰뚫을 때마다 무뎌진다
  const STACK = 0.5;                        // 한 번 쏜 마법의 여러 조각이 같은 적을 때리면 둘째부터 절반씩
  const LAVA_POOL = { damage: 0.25, life: 2.5, range: 0.6 }; // 용암이 남기는 웅덩이 (초당)
  const MANA = { max: 100, regen: 12, regenNoTower: 8 };
  const REACH = 22, RISE = 0.6, WHIRL_WEAR = 0.08; // 솟음·회오리를 놓을 수 있는 거리(m), 솟기까지(초), 회오리가 건물을 갉는 비율
  const REST = 0.35, CHARGE = 1.15;         // 한 발의 간격: 쉬는 시간 + 차지 시간 (초). 시전 배율이 둘 다에 붙는다

  const mixOf = (els) => { const same = els.join(), want = els.slice().sort().join(), ks = Object.keys(PROPS); return ks.find(k => PROPS[k].els.join() === same) || ks.find(k => PROPS[k].els.slice().sort().join() === want) || null; }; /* 겹침은 차례까지 같은 것을 먼저 찾는다 (바람+흙과 흙+바람은 다르다). 짙은 불(불+불)이 불+물과 헷갈리지 않게 개수까지 견준다 */
  /* 원소 버튼을 하나 눌렀을 때 다음 성질. 아직 없는 섞기면 새로 누른 원소만 남기고 no로 알린다 */
  function pickElement(prop, el) {
    const now = PROPS[prop].els;
    if (now.includes(el)) return { prop: now.length === 1 ? prop : mixOf(now.filter(e => e !== el)) };
    const mix = now.length === 1 ? mixOf([now[0], el]) : null;
    return mix ? { prop: mix } : { prop: mixOf([el]), no: now.length === 1 ? ELEMENTS[now[0]].name + '+' + ELEMENTS[el].name : null };
  }

  /* ---------------- 조합 → 수치 ---------------- */
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const opt = (o, k) => k === null || has(o, k);
  const none = (x) => x === null || x === undefined;
  const valid = (r) => !!r && has(PROPS, r.prop) && has(FORMS, r.form) && opt(CATS, r.path) && opt(CATS, r.end) && opt(FORGE, r.forge) && (none(r.heat) || has(HEATS, r.heat) && !!(r.path || r.end));
  const recipe = (prop, form, path, end, forge, name, heat) => { const r = { prop, form, path: path || null, end: end || null, forge: forge || null, name: name || '' }; if (heat) r.heat = heat; return r; };

  /* ---------------- 촉매 ---------------- */
  const catOf = (r) => (r && (r.path || r.end) ? { path: r.path || null, end: r.end || null, heat: r.heat || null } : null);
  // 촉매의 이름표: '석재.목재.high'. 재료가 없는 자리는 '-', 보통 불은 'mid'. 책과 선반, 공유 코드에 이대로 적는다
  const catKey = (c) => (c.path || '-') + '.' + (c.end || '-') + '.' + (c.heat || 'mid');
  const KEY = /^([a-z][a-z0-9-]{0,23}|-)\.([a-z][a-z0-9-]{0,23}|-)\.([a-z][a-z0-9-]{0,23})$/;
  const catFrom = (key) => { const m = KEY.exec(String(key)); return m && (m[1] !== '-' || m[2] !== '-') ? { path: m[1] === '-' ? null : m[1], end: m[2] === '-' ? null : m[2], heat: m[3] === 'mid' ? null : m[3] } : null; };
  const catValid = (c) => !!c && !!(c.path || c.end) && opt(CATS, c.path) && opt(CATS, c.end) && (none(c.heat) || has(HEATS, c.heat));
  function cats() {
    const out = [], mats = [null, ...Object.keys(CATS)];
    for (const path of mats) for (const end of mats) if (path || end) for (const heat of [null, ...Object.keys(HEATS)]) out.push({ path, end, heat });
    return out;
  }
  const secretOf = (c) => (c && Object.keys(SECRETS).map(k => SECRETS[k]).find(S => S.path === (c.path || null) && S.end === (c.end || null) && S.heat === (c.heat || null))) || null;
  // 셋(먼저, 나중, 불) 가운데 둘이 맞는 비법들: [{ secret, off: 틀린 하나 }]
  const nearSecrets = (c) => Object.keys(SECRETS).map(k => { const S = SECRETS[k], off = ['path', 'end', 'heat'].filter(f => (c[f] || null) !== S[f]); return off.length === 1 ? { secret: S.id, off: off[0] } : null; }).filter(Boolean);
  const level = (h) => (h ? HEATS[h].level : 0);
  function hintSay(S, c, off) {
    if (off === 'heat') return '재료는 맞다. 불이 더 ' + (level(S.heat) > level(c.heat) ? '세면' : '약하면') + ' 다른 촉매가 될 것 같다.';
    return off === 'path' ? '나중에 넣은 재료와 불은 맞다. 먼저 넣는 재료가 다르면 다른 촉매가 될 것 같다.' : '먼저 넣은 재료와 불은 맞다. 나중에 넣는 재료가 다르면 다른 촉매가 될 것 같다.';
  }
  function all() {
    const out = [], cats = [null, ...Object.keys(CATS)];
    for (const prop of Object.keys(PROPS)) for (const form of Object.keys(FORMS)) for (const path of cats) for (const end of cats) out.push(recipe(prop, form, path, end));
    return out;
  }
  // 마법 하나를 수치로. o.plain: 비법이어도 보통 촉매처럼 (달이기 전의 어림)
  function compile(r, o) {
    if (!valid(r)) throw Error('없는 조합: ' + JSON.stringify(r));
    const P = PROPS[r.prop], F = FORMS[r.form], way = PATH[r.path] || {}, forge = FORGE[r.forge] || {}, H = HEATS[r.heat] || {}, T = TRAILS[P.look] || {}, S = o && o.plain ? null : secretOf(catOf(r));
    const count = way.count || 1, hits = count * (way.bounce ? 2 : 1), cats = (r.path ? 1 : 0) + (r.end ? 1 : 0);
    const frags = r.end === 'wood' ? Math.min(END.wood.n, Math.floor((MAX_EMIT - hits) / hits)) : 0;
    const wide = P.range * (way.range || 1);
    return {
      recipe: r, prop: r.prop, form: r.form, path: r.path, end: r.end, forge: r.forge, color: P.color, css: P.css,
      mana: Math.round(P.mana * F.mana * (1 + CAT_MANA * cats) * (H.mana || 1)),
      cast: (way.cast || 1) * (forge.cast || 1) * P.cast,
      look: P.look, fx: P.fx,
      // 벽의 피해는 서 있는 내내 닿아 있을 때의 합이다. 속성마다 배율이 다르다 (walls)
      damage: P.damage * F.damage * (way.damage || 1) * (r.forge ? FORGE_DAMAGE : 1) * (H.damage || 1) * (r.form === 'wall' && WALLS.props[P.look] && WALLS.props[P.look].damage || 1),
      struct: P.struct * (way.damage || 1) * Math.min(1, H.damage || 1),
      push: P.push, lift: P.lift, count, bounce: !!way.bounce, homing: !!way.homing,
      /* 사냥 재료(B3)를 먼저 넣었을 때. pierce: 첫 적을 꿰뚫는다(뿔). wait: 이만큼(초) 기다리는 덫이 된다(홀씨주머니). stick: 들러붙어 이만큼(초) 늦게 터진다(거인이끼). ember: 지나간 길에 자취가 남는다(숯) */
      pierce: !!way.pierce, wait: way.wait || 0, stick: way.stick || 0, ember: way.ember ? { ...way.ember, life: way.ember.life * (T.life || 1), slow: T.slow || 1, name: T.name || '자취' } : null,
      radius: F.radius.map(x => x * wide * (forge.range || 1) * (H.range || 1)),
      structRadius: F.radius.map(x => x * wide * Math.min(1, H.range || 1)),   // 벼려서 커져도 건물에는 벼리기 전만큼만 닿는다. 약한 불로 넓어져도 같다
      frags, fragDamage: frags ? END.wood.damage * END.wood.n / frags : 0, // 상한에 걸려 개수가 줄어도 피해의 합은 같다
      emits: hits * (1 + frags),
      heat: r.heat || null,
      wall: r.form === 'wall' ? wallOf(r.prop) : null,
      // 자취: 약한 불이 맞은 자리에 남긴다. dps는 한 대의 피해에 견준 초당 피해
      trail: H.trail ? { life: H.trail.life * (T.life || 1), dps: H.trail.dps, slow: T.slow || 1, name: T.name || '자취' } : null,
      // 비법: 같은 재료의 보통 결과가 내는 피해의 합(budget)을 정한 몫으로 나눠 쓴다. 더 세지 않고 다르다
      secret: S ? S.id : null, shots: S ? S.shots.map(k => k * budgetOf(r, hits, frags)) : null,
    };
  }
  // 벽 하나의 성질. life(초) 동안 서 있고, 그동안 내내 닿은 적이 받는 피해의 합이 수치의 damage다 (초당 damage / life)
  function wallOf(prop) { const W = WALLS.props[PROPS[prop].look] || {}, life = WALLS.life * (W.life || 1); return { name: W.name || '벽', block: !!W.block, move: W.move || 0, shove: W.shove || 0, slow: W.slow || 1, life, thick: WALLS.thick, height: WALLS.height, rise: WALLS.rise, does: W.does || '' }; }
  /* 벽(선분 a→b, 두께 thick)에 반지름 r인 것이 겹치면 밀어낼 자리를 준다. 겹치지 않으면 null.
     side: 어느 쪽으로 내보낼지(법선 방향 +1/-1). 안 주면 지금 있는 쪽으로. 끝을 돌아 나갈 수 있게 끝은 둥글다 */
  function wallOut(w, x, z, r, side) {
    const dx = w.bx - w.ax, dz = w.bz - w.az, L2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / L2));
    const px = w.ax + dx * t, pz = w.az + dz * t, ex = x - px, ez = z - pz, e = Math.hypot(ex, ez), need = r + w.thick;
    if (e >= need) return null;
    const L = Math.sqrt(L2), nx = -dz / L, nz = dx / L;
    if (t > 0 && t < 1 || e < 1e-6) { const s = side || ((x - w.ax) * nx + (z - w.az) * nz >= 0 ? 1 : -1); return { x: px + nx * s * need, z: pz + nz * s * need, side: s }; }
    return { x: px + ex / e * need, z: pz + ez / e * need, side: 0 };
  }
  // 한 번 쏜 것이 한 적에게 모두 맞았을 때의 피해의 합 (한 대를 1로). 본 타격 + 나중에 넣은 재료가 더하는 것
  function budgetOf(r, hits, frags) { const tail = r.end === 'wood' ? frags * END.wood.damage * END.wood.n / (frags || 1) : r.end && END[r.end].damage ? END[r.end].damage : 0; return hits * (1 + tail); }
  const budget = (r) => { const p = compile(r, { plain: true }); return budgetOf(r, p.count * (p.bounce ? 2 : 1), p.frags); };
  // 불까지 넣은 2,044가지 (보통 불 700 + 재료가 든 것의 약한 불과 센 불)
  function allHeats() { const out = []; for (const r of all()) { out.push(r); if (r.path || r.end) for (const h of Object.keys(HEATS)) out.push(recipe(r.prop, r.form, r.path, r.end, null, '', h)); } return out; }
  const radiusAt = (rr, c) => rr[0] + rr[1] * c;
  const bodyAt = (plan, c) => plan.damage * (0.35 + 0.65 * c);
  const structAt = (plan, c) => plan.struct * (0.1 + 0.9 * c * c);
  const interval = (plan, c) => plan.cast * (REST + CHARGE * c);

  /* ---------------- 이름과 설명 ---------------- */
  const PRESETS = D.presets.map((x) => recipe(x.prop, x.form, null, null, null, x.name));
  const mixName = (r) => PROPS[r.prop].name + ' ' + FORMS[r.form].name;
  const nameOf = (r) => r.name || mixName(r);
  const partsOf = (r) => mixName(r) + (r.path ? ' · 먼저 ' + CATS[r.path].name : '') + (r.end ? ' · 나중 ' + CATS[r.end].name : '') + (r.heat ? ' · ' + HEATS[r.heat].name : '') + (secretOf(catOf(r)) ? ' · 비법 ' + secretOf(catOf(r)).name : '') + (r.forge ? ' · ' + FORGE[r.forge].name : '');
  // 촉매의 이름과 짧은 설명. plain: 비법이어도 재료 이름으로 (아직 찾지 못했을 때)
  const heatName = (h) => (h ? HEATS[h].name : MID.name);
  const catName = (c, plain) => { const S = plain ? null : secretOf(c); return S ? S.name : [c.path && CATS[c.path].name, c.end && CATS[c.end].name].filter(Boolean).join(' · ') + (c.heat ? ' · ' + HEATS[c.heat].name : ''); };
  const catShort = (c, plain) => { const S = plain ? null : secretOf(c); return S ? S.does : [c.path && CATS[c.path].pathShort, c.end && CATS[c.end].endShort, c.heat && HEATS[c.heat].short].filter(Boolean).join(', '); };
  const WAY = table(D.forms, (x) => ({ ...x.way }));
  const AFTER = table(D.materials, (x) => x.after), VERB = table(D.props, (x) => x.verb);
  const describe = (r) => PROPS[r.prop].name + (/[가-힣]$/.test(PROPS[r.prop].name) && (PROPS[r.prop].name.charCodeAt(PROPS[r.prop].name.length - 1) - 0xAC00) % 28 ? '이 ' : '가 ')
    + WAY[r.form][r.path || 'none'] + ' ' + (r.form === 'wall' && WALLS.props[PROPS[r.prop].look] ? WALLS.props[PROPS[r.prop].look].does : VERB[r.prop]) + '.' + (r.end ? ' ' + AFTER[r.end] : '') + (r.heat ? ' ' + HEATS[r.heat].tell : '');
  // 비법은 제 글로 말한다. plain: 달이기 전의 어림
  const tellOf = (r, plain) => { const S = plain ? null : secretOf(catOf(r)); return S ? PROPS[r.prop].name + ' ' + FORMS[r.form].name + (/[가-힣]$/.test(FORMS[r.form].name) && (FORMS[r.form].name.charCodeAt(FORMS[r.form].name.length - 1) - 0xAC00) % 28 ? '이 ' : '가 ') + S.tell : describe(r); };
  const priceOf = (r) => [secretOf(catOf(r)) ? secretOf(catOf(r)).weak : null, r.path && CATS[r.path].cost, r.heat && HEATS[r.heat].cost, r.forge && FORGE[r.forge].does].filter(Boolean).join(' · ');

  /* ---------------- 재료 ---------------- */
  const MATS = Object.keys(CATS), FIRST = MATS.filter(k => !CATS[k].since); /* FIRST: 두 공방 전부터 있던 재료 넷. 옛 저장은 이것만 안다 */
  const MAKE = 6, FORGE_COST = 10, SWAP = 2, KEEP = 12, SLOTS = 4, NAME_MAX = 10;
  const START = table(D.materials, (x) => x.start);
  const DROP = { swarm: { tooth: 1 }, rammer: { tile: 3 }, den: { tooth: 1 }, // den: 던전의 떼
    /* 필드의 사냥감은 자기 재료를 준다 (B3). 우두머리는 무엇으로 잡아도 모두 준다 */
    fox: { tooth: 2 }, horn: { horn: 2, tile: 1 }, spore: { spore: 2, wood: 1 }, giant: { moss: 4, stone: 5, wood: 5, tile: 5, tooth: 5 } };
  // 쓰러뜨린 적이 주는 것. by: 'stone'(석탑·바위에 깔림) | 'wood'(나무에 깔림) | null(주문, 또는 우리 집 조각) → 종류만 바뀌고 개수는 그대로다
  /* by 'burn'(불에 타는 채로 쓰러짐): 하나만 숯으로 바뀐다. 모두 바뀌면 불을 주로 쓰는 사람은 다른 재료를 영영 못 얻는다 */
  const drop = (kind, by) => {
    const d = DROP[kind]; if (!d) return {}; if (kind === 'giant') return { ...d };
    if (by === 'stone' || by === 'wood') return { [by]: Object.keys(d).reduce((n, k) => n + d[k], 0) };
    const out = { ...d }; if (by === 'burn' && CATS.char) { const k = Object.keys(out)[0]; out[k]--; if (!out[k]) delete out[k]; out.char = (out.char || 0) + 1; } return out;
  };
  // 판이 끝났을 때 무너져 있는 석탑과 나무에서 6개까지. 집은 묻지도 않는다. tower: 무너진 비율, trees: 넘어간 그루 수
  const salvage = (tower, trees) => ({ stone: Math.min(6, Math.round(6 * tower)), wood: Math.min(6, trees * 2) });
  // 이 판이 모르는 재료(새 판에서 온 것)도 이름 그대로 더한다
  function add(mats, more) { for (const k of Object.keys(more)) if (more[k]) mats[k] = (mats[k] || 0) + more[k]; return mats; }
  // 만드는 값: 재료 한 자리에 6. 모자란 것은 다른 재료 2개로 1개를 바꿔 채운다 → { need, pay, swap } 또는 pay가 null(못 냄. lack: 대신 낼 수 없는데 모자란 재료)
  // 대신 내기는 표에 swap이 켜진 재료(석재, 목재, 기와)끼리만 된다. 이빨처럼 사냥해야 나오는 것은 그 재료로만 낸다
  function quote(mats, need) {
    const pay = {}, left = { ...mats }, pool = MATS.filter(k => CATS[k].swap); let lack = 0, stuck = null;
    for (const k of MATS) { left[k] = left[k] || 0; const n = need[k] || 0, own = Math.min(n, left[k]); if (own) pay[k] = own; left[k] -= own; if (n > own && !CATS[k].swap) stuck = stuck || k; lack += n - own; }
    if (stuck) return { need, pay: null, swap: 0, lack: stuck };
    let swap = lack * SWAP;
    // 많이 남은 재료부터 하나씩 덜어 낸다. 바꿔서 채우는 재료 자신은 이미 바닥났으므로 섞이지 않는다
    while (swap > 0) { const k = pool.reduce((a, b) => (left[b] > left[a] ? b : a), pool[0]); if (!k || !left[k]) return { need, pay: null, swap: lack * SWAP }; pay[k] = (pay[k] || 0) + 1; left[k]--; swap--; }
    return { need, pay, swap: lack * SWAP };
  }
  const lackSay = (q) => (q.lack ? CATS[q.lack].name + '이(가) 모자라요. 다른 재료로 대신 낼 수 없어요' : '재료가 모자라요');
  const costOf = (k) => (CATS[k] && CATS[k].make) || MAKE; /* 재료 한 자리의 값. 처음 넷은 6, 사냥 재료(B3)는 4 */
  const makeNeed = (r) => { const n = {}; for (const k of [r.path, r.end]) if (k) n[k] = (n[k] || 0) + costOf(k); return n; };
  // 벼리기 10: 종류를 가리지 않고 많이 가진 것부터
  function forgeQuote(mats) {
    const pay = {}, left = { ...mats };
    for (let i = 0; i < FORGE_COST; i++) { const k = MATS.reduce((a, b) => (left[b] > left[a] ? b : a)); if (!left[k]) return null; pay[k] = (pay[k] || 0) + 1; left[k]--; }
    return pay;
  }
  const listMats = (m) => MATS.filter(k => m[k]).map(k => CATS[k].name + ' ' + m[k]).join(' · ');
  const spend = (mats, pay) => { for (const k of MATS) mats[k] = (mats[k] || 0) - (pay[k] || 0); };

  /* ---------------- 저장 ----------------
     save = { v: 1, mats, spells: [{ id, ...마법, paid(벼리는 데 낸 재료) }], slots: [마법 id 또는 0 × 4], next, locked?(이 판이 모르는 부품이 든 마법) }
     저장 그릇(B0): 이 판이 모르는 것은 버리지 않고 읽은 그대로 들고 있다가 다시 적는다.
       모르는 재료 → mats에 이름과 개수 그대로 (MAT_KINDS가지까지)      모르는 칸 → 저장과 마법에 그대로 (carry)
     새 판이 재료, 책, 선반, 장비 칸을 더해도 옛 판에서 한 번 열었다고 사라지지 않는다 */
  const MAT_KINDS = 64, TOP = ['v', 'mats', 'spells', 'slots', 'next', 'locked', 'known', 'book', 'shelf', 'hints', 'forestReceipts'], SPELL = ['id', 'prop', 'form', 'path', 'end', 'forge', 'name', 'paid', 'slot', 'heat'];
  const EXTRA = /^[a-z][A-Za-z0-9_-]{0,23}$/;
  // 보상 재료와 한 저장 값에 적는 F06 영수증. 새 저장은 빈 칸을 더하지 않고,
  // 모르는 다른 top 칸의 보존 상한을 영수증이 소비하지 않는다. WS1 u는 옛 판도 읽는 자리다.
  function forestReceiptsOf(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    if (raw['forest.108.first-clear'] === true) out['forest.108.first-clear'] = true;
    for (const k of Object.keys(raw)) {
      if (Object.keys(out).length >= 64) break;
      if (raw[k] === true && k.length <= 64 && /^forest(\.[a-z0-9-]+)+$/.test(k)) out[k] = true;
    }
    return out;
  }

  // from에서 known에 없는 칸을 to로 옮긴다. 망가진 저장이 부풀지 않게 칸은 most개, 하나는 JSON으로 size 글자까지
  // 장비와 미수령 선택권은 성장 저장에 속한다. 다른 확장 칸의 한도와 분리해 통째로 옮긴다.
  function carry(to, from, known, most, size) {
    if (known === TOP && Object.hasOwn(from,'growth')) to.growth = structuredClone(from.growth);
    let n = 0;
    for (const k of Object.keys(from)) {
      if (n >= most) break; if ((known === TOP && k === 'growth') || known.includes(k) || !EXTRA.test(k)) continue;
      let t; try { t = JSON.stringify(from[k]); } catch (e) { continue; }
      if (t === undefined || t.length > size) continue;
      to[k] = JSON.parse(t); n++;
    }
    return to;
  }
  // 낸 재료(벼리기): 아는 것부터, 모르는 재료도 이름 그대로. 합쳐서 most개까지
  function paidOf(p, most) {
    if (!p || typeof p !== 'object') return null; let out = null, n = 0;
    for (const k of [...MATS, ...Object.keys(p).filter(k => !has(CATS, k) && PART.test(k))]) { const x = Math.min(count(p[k]), most - n); if (x) { (out = out || {})[k] = x; n += x; } }
    return out;
  }
  function fresh() {
    const s = { v: 1, mats: { ...START }, spells: [], slots: [0, 0, 0, 0], next: 1, known: [], book: [], shelf: {}, hints: [] };
    [0, 1, 2, 3].forEach(i => { s.slots[i] = put(s, PRESETS[i]).id; });
    return s;
  }
  function put(s, r) { const q = { id: s.next++, ...r, paid: null }; s.spells.push(q); return q; }
  const find = (s, id) => s.spells.find(q => q.id === id) || null;
  const cleanName = (t) => Array.from(String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('');
  /* 두 공방: 연금술 공방에서 달이고(brew), 마법 공방에서 끼워 만든다(make).
     s.known = ['석재:path', ...]  넣어 본 재료와 자리. 처음 넣기 전에는 '?'다
     s.book  = ['stone.wood.high', ...]  달여 본 촉매. 아는 촉매는 마법 공방에서 재료를 내고 바로 다시 만든다
     s.shelf = { 'stone.wood.high': [낸 재료, ...] }  달여 둔 촉매. 하나마다 낸 재료를 적어 두어, 쓰지 않고 풀면 그대로 돌려준다
     s.hints = ['chimney:heat', ...]  낌새: 비법의 셋 가운데 둘을 맞혔을 때 책에 남는 반쪽 장 */
  const SHELF = 12;
  const knows = (s, mat, slot) => s.known.includes(mat + ':' + slot);
  const onShelf = (s, key) => (s.shelf[key] ? s.shelf[key].length : 0);
  // 이 촉매에서 보이는 낌새: 아직 찾지 못한 비법만. [{ secret, off, say }]
  const hintsOf = (s, c) => (secretOf(c) ? [] : nearSecrets(c).filter(n => !s.book.includes(catKey(SECRETS[n.secret]))).map(n => ({ ...n, say: hintSay(SECRETS[n.secret], c, n.off) })));
  const shelfCount = (s) => Object.keys(s.shelf).reduce((n, k) => n + s.shelf[k].length, 0);
  function learn(s, c) { const out = []; for (const slot of ['path', 'end']) if (c[slot] && !knows(s, c[slot], slot)) { s.known.push(c[slot] + ':' + slot); out.push({ mat: c[slot], slot }); } return out; }
  // 달인다: 재료를 내고 촉매 하나가 선반에 놓인다. 실패는 없다. → { key, pay, learned(새로 안 재료와 자리), first(처음 달인 촉매), secret(비법이면 id), hint(낌새) }
  function brew(s, c) {
    if (!catValid(c)) return { error: '재료를 하나는 넣어야 해요' };
    if (shelfCount(s) >= SHELF) return { error: '선반이 ' + SHELF + '개로 가득 찼어요. 마법에 끼우거나 풀어 주세요' };
    const q = quote(s.mats, makeNeed(c)); if (!q.pay) return { error: lackSay(q) };
    spend(s.mats, q.pay);
    const key = catKey(c), first = !s.book.includes(key), S = secretOf(c); (s.shelf[key] = s.shelf[key] || []).push(q.pay); if (first) s.book.push(key);
    let hint = null;
    if (!S) for (const n of nearSecrets(c)) { const tag = n.secret + ':' + n.off; if (!s.hints.includes(tag)) s.hints.push(tag); if (!hint) hint = { ...n, say: hintSay(SECRETS[n.secret], c, n.off), found: s.book.includes(catKey(SECRETS[n.secret])) }; }
    return { key, cat: { path: c.path || null, end: c.end || null, heat: c.heat || null }, pay: q.pay, learned: learn(s, c), first, secret: S ? S.id : null, hint };
  }
  // 쓰지 않은 촉매를 푼다: 달일 때 낸 재료를 그대로 돌려받는다
  function unbrew(s, key) { const a = s.shelf[key]; if (!a || !a.length) return null; const pay = a.pop(); if (!a.length) delete s.shelf[key]; add(s.mats, pay); return pay; }
  // 만들 때 촉매를 어떻게 대는가: 'none'(촉매 없음) | 'shelf'(선반의 하나를 쓴다) | 'brew'(아는 촉매라 재료를 내고 바로 달여 끼운다) | 'unknown'(달여 본 적이 없다)
  function makeQuote(s, r, brewing) {
    const c = catOf(r); if (!c) return { way: 'none', pay: {} };
    const key = catKey(c); if (onShelf(s, key)) return { way: 'shelf', pay: {}, key };
    if (!s.book.includes(key) && !brewing) return { way: 'unknown', pay: null, key };
    const q = quote(s.mats, makeNeed(r)); return { way: 'brew', pay: q.pay, key, lack: q.lack };
  }
  // brewing: 달여 본 적이 없는 촉매도 그 자리에서 달여 끼운다 (예전 화면과 시험). 재료는 똑같이 낸다
  function make(s, r, name, brewing) {
    if (!valid(r)) return { error: '없는 조합이에요' };
    if (held(s) >= KEEP) return { error: '내 마법이 ' + KEEP + '개로 가득 찼어요. 하나를 지워 주세요' };
    const q = makeQuote(s, r, brewing);
    if (q.way === 'unknown') return { error: '아직 달여 보지 않은 촉매예요. 연금술 공방에서 먼저 달여요' };
    if (!q.pay) return { error: lackSay(q) };
    if (q.way === 'shelf') { s.shelf[q.key].pop(); if (!s.shelf[q.key].length) delete s.shelf[q.key]; }
    else if (q.way === 'brew') { spend(s.mats, q.pay); if (!s.book.includes(q.key)) s.book.push(q.key); learn(s, catOf(r)); }
    const spell = put(s, recipe(r.prop, r.form, r.path, r.end, null, cleanName(name), r.heat)), free = s.slots.indexOf(0);
    if (free >= 0) s.slots[free] = spell.id;
    return { spell, pay: q.pay, way: q.way };
  }
  function forge(s, id, way) {
    const q = find(s, id);
    if (!q || !has(FORGE, way)) return { error: '벼릴 수 없어요' };
    if (q.forge) return { error: '이미 벼렸어요. 되돌리면 다시 고를 수 있어요' };
    const pay = forgeQuote(s.mats);
    if (!pay) return { error: '벼리려면 재료 ' + FORGE_COST + '개가 있어야 해요' };
    spend(s.mats, pay); q.forge = way; q.paid = pay;
    return { spell: q, pay };
  }
  function unforge(s, id) { const q = find(s, id); if (!q || !q.forge) return false; add(s.mats, q.paid || {}); q.forge = null; q.paid = null; return true; }
  // 지우면 벼리는 데 쓴 재료는 모두, 촉매에 든 재료는 절반을 돌려받는다
  function drain(s, id) {
    const q = find(s, id); if (!q) return null;
    const back = table(D.materials, () => 0);
    add(back, q.paid || {}); for (const k of [q.path, q.end]) if (k) back[k] += costOf(k) / 2;
    add(s.mats, back); s.spells.splice(s.spells.indexOf(q), 1); s.slots = s.slots.map(x => (x === id ? 0 : x));
    return back;
  }
  // 칸을 비운다. 마법은 내 마법에 그대로 남는다
  function unequip(s, id) { const at = s.slots.indexOf(id); if (at < 0) return false; s.slots[at] = 0; return true; }
  // 칸에 끼운다. 이미 다른 칸에 있으면 두 칸을 맞바꾼다
  function equip(s, slot, id) { const at = s.slots.indexOf(id), was = s.slots[slot]; if (!find(s, id)) return false; if (at >= 0) s.slots[at] = was; s.slots[slot] = id; return true; }

  const count = (n) => Number.isInteger(n) && n >= 0 ? Math.min(n, 9999) : 0;
  /* 이 판이 모르는 부품이 든 마법 (새 판에서 만든 저장을 옛 판이 읽을 때 생긴다). 버리면 다음 저장 때 영영 사라지므로 잠가서 그대로 들고 있는다.
     s.locked = [{ id, prop, form, path, end, forge, name, paid, slot(끼워 두었던 칸 또는 -1) }]. 잠긴 것이 없으면 locked 자체가 없다 (옛 저장과 모양이 같다).
     잠긴 마법은 spells에도 slots에도 없어서 쏘거나 끼우거나 벼릴 수 없다. 부품을 아는 판이 다시 읽으면 제자리로 돌아온다 */
  const PART = /^[a-z][a-z0-9-]{0,23}$/;
  const partId = (x) => (x === null || x === undefined || x === 0 || x === '' ? null : typeof x === 'string' && PART.test(x) ? x : undefined);
  function lockOf(q, name, slot) {
    const prop = partId(q.prop), form = partId(q.form), path = partId(q.path), end = partId(q.end), fg = partId(q.forge), heat = partId(q.heat);
    if (!prop || !form || path === undefined || end === undefined || fg === undefined || heat === undefined) return null; // 부품의 이름으로 볼 수 없는 것은 망가진 값이다
    if (heat) q = { ...q, heat }; else if ('heat' in q) { q = { ...q }; delete q.heat; }
    // 벼리는 데 낸 재료는 모두 적는다 (열 가지를 하나씩 냈어도 다 돌려받게)
    return carry({ id: q.id, prop, form, path, end, forge: fg, name, paid: paidOf(q.paid, FORGE_COST), slot: Number.isInteger(slot) && slot >= 0 && slot < SLOTS ? slot : -1, ...(heat ? { heat } : null) }, q, SPELL, 8, 200);
  }
  const lockedOf = (s) => (s && Array.isArray(s.locked) ? s.locked : []);
  const held = (s) => s.spells.length + lockedOf(s).length;      // 보관 12개에는 잠긴 것도 센다. 풀렸을 때 넘치지 않게
  // 잠긴 마법에서 이 판이 모르는 부품의 id
  const unknownOf = (q) => [has(PROPS, q.prop) ? null : q.prop, has(FORMS, q.form) ? null : q.form, opt(CATS, q.path) ? null : q.path, opt(CATS, q.end) ? null : q.end, opt(FORGE, q.forge) ? null : q.forge, none(q.heat) || has(HEATS, q.heat) ? null : q.heat].filter(Boolean);
  // 잠긴 마법을 지운다. 무엇이 들었는지 모르므로 돌려주는 재료는 없다
  function forget(s, id) { const at = lockedOf(s).findIndex(q => q.id === id); if (at < 0) return false; s.locked.splice(at, 1); if (!s.locked.length) delete s.locked; return true; }
  // 저장본·코드에서 읽은 것을 믿지 않고 하나씩 확인해 다시 쌓는다. 모양이 다르면 null
  function clean(d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.spells) || !Array.isArray(d.slots) || !d.mats || typeof d.mats !== 'object') return null;
    const s = { v: 1, mats: {}, spells: [], slots: [0, 0, 0, 0], next: 1 }, ids = new Set(), locked = [], back = [];
    for (const k of MATS) s.mats[k] = count(d.mats[k]);
    let kinds = MATS.length;
    for (const k of Object.keys(d.mats)) { if (kinds >= MAT_KINDS) break; const n = has(CATS, k) || !PART.test(k) ? 0 : count(d.mats[k]); if (n) { s.mats[k] = n; kinds++; } }
    carry(s, d, TOP, 16, 8192);
    const forestReceipts = forestReceiptsOf(d.forestReceipts); if (Object.keys(forestReceipts).length) s.forestReceipts = forestReceipts;
    const was = Array.isArray(d.locked) ? d.locked : [];
    for (const q of [...d.spells, ...was]) {
      if (s.spells.length + locked.length >= KEEP || !q || typeof q !== 'object' || !Number.isInteger(q.id) || q.id < 1 || ids.has(q.id)) continue;
      const r = recipe(q.prop, q.form, q.path, q.end, q.forge, cleanName(q.name), q.path || q.end ? q.heat : null), old = was.includes(q); // 재료 없이 불만 있는 것은 불을 뗀다
      if (!valid(r)) {
        const lock = lockOf(q, r.name, old ? q.slot : d.slots.indexOf(q.id)); if (!lock) continue;
        ids.add(q.id); locked.push(lock); s.next = Math.max(s.next, q.id + 1); continue;
      }
      const paid = r.forge ? paidOf(q.paid, FORGE_COST) || {} : null;
      ids.add(q.id); s.spells.push(carry({ id: q.id, ...r, paid }, q, SPELL, 8, 200)); s.next = Math.max(s.next, q.id + 1);
      if (old) back.push(q); // 잠겨 있다가 풀린 마법
    }
    const open = new Set(s.spells.map(q => q.id));
    for (let i = 0; i < SLOTS; i++) if (open.has(d.slots[i]) && !s.slots.includes(d.slots[i])) s.slots[i] = d.slots[i];
    for (const q of back) if (Number.isInteger(q.slot) && q.slot >= 0 && q.slot < SLOTS && !s.slots[q.slot] && !s.slots.includes(q.id)) s.slots[q.slot] = q.id; // 끼워 두었던 칸이 비어 있으면 돌아간다
    if (locked.length) s.locked = locked;
    /* 책과 선반. known이 없는 저장은 두 공방 전의 것이다: 지금 있는 재료를 모두 아는 것으로 치고, 가진 마법에 든 촉매를 책에 적어 준다 */
    const uniq = (list, re, most) => [...new Set((Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && re.test(x)))].slice(0, most);
    s.known = Array.isArray(d.known) ? uniq(d.known, /^[a-z][a-z0-9-]{0,23}:(path|end)$/, 128) : FIRST.flatMap(k => [k + ':path', k + ':end']);
    s.book = uniq(d.book, KEY, 1024); s.shelf = {}; s.hints = uniq(d.hints, /^[a-z][a-z0-9-]{0,23}:(path|end|heat)$/, 64);
    let jars = 0;
    for (const key of Object.keys(obj(d.shelf))) { if (!KEY.test(key) || !Array.isArray(d.shelf[key])) continue; for (const pay of d.shelf[key]) { const p = paidOf(pay, 2 * MAKE * SWAP); if (p && jars < SHELF) { (s.shelf[key] = s.shelf[key] || []).push(p); jars++; } } }
    // 가진 것은 아는 것이다: 마법에 든 촉매와 선반의 촉매는 책에, 책의 촉매에 든 재료는 아는 재료에
    for (const key of [...s.spells.map(q => catOf(q)).filter(Boolean).map(catKey), ...Object.keys(s.shelf)]) if (!s.book.includes(key)) s.book.push(key);
    for (const key of s.book) { const c = catFrom(key); if (c) for (const slot of ['path', 'end']) if (c[slot] && !s.known.includes(c[slot] + ':' + slot)) s.known.push(c[slot] + ':' + slot); }
    return s;
  }
  const load = (text) => { try { return clean(JSON.parse(text)); } catch (e) { return null; } };

  /* 내보내기 코드: 'WS1.' + base64url(UTF-8 JSON) + '.' + 확인 숫자. 한 글자라도 빠지거나 바뀌면 받지 않는다.
     j에는 공방 밖의 진행(의뢰와 첫 안내)을 그대로 싣는다. 옛 코드에는 j가 없고, 옛 게임은 j를 읽지 않고 지나간다.
     설정 창에서 만든 코드에는 k에 설정도 싣는다 (src/settings-rules.ts) */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  // 재료 적는 법: 처음 넷은 옛 코드처럼 차례로만, 그 뒤는 이름과 함께. 표의 차례가 바뀌거나 재료가 늘어도 개수가 엉뚱한 재료로 가지 않는다
  const FOUR = ['stone', 'wood', 'tile', 'tooth'];
  const four = (m) => FOUR.map(k => m[k] || 0), named = (m) => { const o = {}; for (const k of Object.keys(m)) if (!FOUR.includes(k) && m[k]) o[k] = m[k]; return o; };
  const unfour = (a) => { const m = {}; FOUR.forEach((k, i) => { m[k] = a[i]; }); return Object.assign(m, a[4] && typeof a[4] === 'object' ? a[4] : null); };
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const sum = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  function toCode(s, more, set, travel) {
    const tail = (row, more) => (Object.keys(more).length ? [...row, more] : row), paid = (p) => (p ? tail(four(p), named(p)) : 0), extra = (q) => carry(q.heat ? { heat: q.heat } : {}, q, SPELL, 8, 200);
    const pack = { m: four(s.mats), l: s.slots.map(id => s.spells.findIndex(q => q.id === id)), s: s.spells.map(q => tail([q.prop, q.form, q.path || 0, q.end || 0, q.forge || 0, q.name, paid(q.paid)], extra(q))) };
    const n = named(s.mats), forestReceipts = forestReceiptsOf(s.forestReceipts);
    const u = carry(Object.keys(forestReceipts).length ? { forestReceipts } : {}, s, TOP, 16, 8192);
    if (Object.keys(n).length) pack.n = n;                     // 처음 넷 뒤의 재료는 이름과 함께. 없으면 옛 코드와 글자가 같다
    if (Object.keys(u).length) pack.u = u;                     // 이 판이 모르는 칸
    // 책과 선반: [아는 재료, 달여 본 촉매, 선반(촉매마다 낸 재료들), 낌새]. 옛 코드에는 b가 없고, 없으면 모두 아는 것으로 읽는다
    // 다만 두 공방 전의 저장을 열기만 한 것(재료를 모두 알고, 책에는 가진 마법의 촉매만 있고, 선반과 낌새가 빈 것)은 b를 적지 않는다: 옛 코드와 글자가 같다
    const asOld = Array.isArray(s.known) && s.known.join() === FIRST.flatMap(k => [k + ':path', k + ':end']).join() && !Object.keys(s.shelf || {}).length && !(s.hints || []).length
      && (s.book || []).join() === [...new Set((s.spells || []).map(q => catOf(q)).filter(Boolean).map(catKey))].join();
    if (Array.isArray(s.known) && !asOld) pack.b = [s.known.join(','), (s.book || []).join(','), Object.fromEntries(Object.keys(s.shelf || {}).map(k => [k, s.shelf[k].map(paid)])), (s.hints || []).join(',')];
    if (lockedOf(s).length) pack.x = s.locked.map(q => tail([q.prop, q.form, q.path || 0, q.end || 0, q.forge || 0, q.name, q.paid || 0, q.slot], extra(q))); // 잠긴 마법도 함께 옮긴다. 없으면 옛 코드와 글자가 같다
    if (more !== undefined) pack.j = more; if (set !== undefined) pack.k = set;
    if (travel !== undefined) pack.r = travel; // 지도·꾸미기 등. 옛 판은 이 칸을 무시한다.
    const raw = unescape(encodeURIComponent(JSON.stringify(pack))); let t = '';
    for (let i = 0; i < raw.length; i += 3) {
      const a = raw.charCodeAt(i), b = raw.charCodeAt(i + 1), c = raw.charCodeAt(i + 2), n = a << 16 | (b || 0) << 8 | (c || 0);
      t += B64[n >> 18] + B64[n >> 12 & 63] + (i + 1 < raw.length ? B64[n >> 6 & 63] : '') + (i + 2 < raw.length ? B64[n & 63] : '');
    }
    return 'WS1.' + t + '.' + sum(t);
  }
  function unpack(code) {
    const m = /^WS1\.([\w-]+)\.([0-9a-z]+)$/.exec(String(code).replace(/\s+/g, ''));
    if (!m || sum(m[1]) !== m[2]) return null;
    try {
      let raw = '', bits = 0, n = 0;
      for (const ch of m[1]) { n = n << 6 | B64.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; raw += String.fromCharCode(n >> bits & 255); n &= (1 << bits) - 1; } }
      return JSON.parse(decodeURIComponent(escape(raw)));
    } catch (e) { return null; }
  }
  function fromCode(code) {
    try {
      const d = unpack(code); if (!d) return null;
      const mats = Object.assign(unfour(d.m), obj(d.n));
      const list = (t) => (typeof t === 'string' && t ? t.split(',') : []), b = Array.isArray(d.b) ? d.b : null;
      const book = b ? { known: list(b[0]), book: list(b[1]), shelf: Object.fromEntries(Object.keys(obj(b[2])).map(k => [k, Array.isArray(b[2][k]) ? b[2][k].map(p => (Array.isArray(p) ? unfour(p) : null)) : []])), hints: list(b[3]) } : null;
      return clean({ ...obj(d.u), ...book, v: 1, mats, slots: d.l.map(i => i + 1), spells: d.s.map(([prop, form, path, end, fg, name, paid, more], i) => ({ ...obj(more), id: i + 1, prop, form, path: path || null, end: end || null, forge: fg || null, name, paid: paid ? unfour(paid) : null })),
        locked: Array.isArray(d.x) ? d.x.map(([prop, form, path, end, fg, name, paid, slot, more], i) => ({ ...obj(more), id: d.s.length + i + 1, prop, form, path: path || null, end: end || null, forge: fg || null, name, paid: paid || null, slot })) : [] });
    } catch (e) { return null; }
  }
  // 코드에 함께 실린 진행. 없으면 null
  const moreOf = (code) => { const d = unpack(code); return d && d.j !== undefined ? d.j : null; };

  const setOf = (code) => { const d = unpack(code); return d && d.k !== undefined ? d.k : null; };

  return { ELEMENTS, PROPS, FORMS, CATS, FORGE, HEATS, MID, TRAILS, WALLS, wallOf, wallOut, SECRETS, SHELF, PATH, END, STACK, DULL, LAVA_POOL, MANA, REACH, RISE, WHIRL_WEAR, REST, CHARGE, MAX_EMIT, MATS, FIRST, MAKE, costOf, FORGE_COST, SWAP, KEEP, SLOTS, NAME_MAX, START, PRESETS,
    mixOf, pickElement, valid, recipe, all, allHeats, compile, budget, catOf, catKey, catFrom, catValid, cats, secretOf, nearSecrets, catName, catShort, heatName, tellOf,
    knows, onShelf, shelfCount, brew, unbrew, makeQuote, lackSay, hintsOf, radiusAt, bodyAt, structAt, interval, mixName, nameOf, partsOf, describe, priceOf,
    drop, salvage, add, quote, makeNeed, forgeQuote, listMats, fresh, find, cleanName, make, forge, unforge, drain, equip, unequip, clean, lockedOf, held, unknownOf, forget, load, toCode, fromCode, moreOf, setOf, unpack };
});
