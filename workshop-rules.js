/* 연금술 공방 규칙: 조합 → 마법 수치, 재료, 벼리기, 저장과 내보내기 코드. 화면(DOM·three.js)도 물리 코어도 모른다.
 * 조합을 하나씩 만들지 않는다. 부품(성질 7 · 형태 4 · 촉매 4종 × 두 자리)은 src/workshop-parts.json에 적고, compile이 어떤 조합이든 같은 식으로 수치로 바꾼다.
 *
 * 마법 하나 = { prop, form, path, end, forge, name }
 *   prop  성질 (원소 하나 또는 둘을 섞은 것)     form  형태
 *   path  촉매 '길' (나가는 동안) 또는 null        end   촉매 '끝' (맞은 뒤) 또는 null
 *   forge 벼리기 1단: 'big' | 'swift' | null      name  붙인 이름 ('' = 조합 이름을 쓴다)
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
  const PROPS = table(D.props, (x) => ({ name: x.name, els: x.els.slice(), damage: x.damage, mana: x.mana, range: x.range, struct: x.struct, push: x.push, lift: x.lift, color: parseInt(x.css.slice(1), 16), css: x.css, does: x.does, group: x.group, unlock: x.unlock }));
  // radius [r0, r1]: 차지 c일 때 r0 + r1·c (범위 배율을 곱하기 전)
  const FORMS = table(D.forms, (x) => ({ name: x.name, radius: x.radius.slice(), mana: x.mana, damage: x.damage, does: x.does, good: x.good, bad: x.bad, unlock: x.unlock }));
  const CATS = table(D.materials, (x) => ({ name: x.name, css: x.css, path: x.path, end: x.end, cost: x.cost }));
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

  const mixOf = (els) => Object.keys(PROPS).find(k => PROPS[k].els.length === els.length && PROPS[k].els.every(e => els.includes(e))) || null;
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
  const valid = (r) => !!r && has(PROPS, r.prop) && has(FORMS, r.form) && opt(CATS, r.path) && opt(CATS, r.end) && opt(FORGE, r.forge);
  const recipe = (prop, form, path, end, forge, name) => ({ prop, form, path: path || null, end: end || null, forge: forge || null, name: name || '' });
  function all() {
    const out = [], cats = [null, ...Object.keys(CATS)];
    for (const prop of Object.keys(PROPS)) for (const form of Object.keys(FORMS)) for (const path of cats) for (const end of cats) out.push(recipe(prop, form, path, end));
    return out;
  }
  function compile(r) {
    if (!valid(r)) throw Error('없는 조합: ' + JSON.stringify(r));
    const P = PROPS[r.prop], F = FORMS[r.form], way = PATH[r.path] || {}, forge = FORGE[r.forge] || {};
    const count = way.count || 1, hits = count * (way.bounce ? 2 : 1), cats = (r.path ? 1 : 0) + (r.end ? 1 : 0);
    const frags = r.end === 'wood' ? Math.min(END.wood.n, Math.floor((MAX_EMIT - hits) / hits)) : 0;
    const wide = P.range * (way.range || 1);
    return {
      recipe: r, prop: r.prop, form: r.form, path: r.path, end: r.end, forge: r.forge, color: P.color, css: P.css,
      mana: Math.round(P.mana * F.mana * (1 + CAT_MANA * cats)),
      cast: (way.cast || 1) * (forge.cast || 1),
      damage: P.damage * F.damage * (way.damage || 1) * (r.forge ? FORGE_DAMAGE : 1),
      struct: P.struct * (way.damage || 1),
      push: P.push, lift: P.lift, count, bounce: !!way.bounce, homing: !!way.homing,
      radius: F.radius.map(x => x * wide * (forge.range || 1)),
      structRadius: F.radius.map(x => x * wide),   // 벼려서 커져도 건물에는 벼리기 전만큼만 닿는다
      frags, fragDamage: frags ? END.wood.damage * END.wood.n / frags : 0, // 상한에 걸려 개수가 줄어도 피해의 합은 같다
      emits: hits * (1 + frags),
    };
  }
  const radiusAt = (rr, c) => rr[0] + rr[1] * c;
  const bodyAt = (plan, c) => plan.damage * (0.35 + 0.65 * c);
  const structAt = (plan, c) => plan.struct * (0.1 + 0.9 * c * c);
  const interval = (plan, c) => plan.cast * (REST + CHARGE * c);

  /* ---------------- 이름과 설명 ---------------- */
  const PRESETS = D.presets.map((x) => recipe(x.prop, x.form, null, null, null, x.name));
  const mixName = (r) => PROPS[r.prop].name + ' ' + FORMS[r.form].name;
  const nameOf = (r) => r.name || mixName(r);
  const partsOf = (r) => mixName(r) + (r.path ? ' · 길 ' + CATS[r.path].name : '') + (r.end ? ' · 끝 ' + CATS[r.end].name : '') + (r.forge ? ' · ' + FORGE[r.forge].name : '');
  const WAY = table(D.forms, (x) => ({ ...x.way }));
  const AFTER = table(D.materials, (x) => x.after), VERB = table(D.props, (x) => x.verb);
  const describe = (r) => PROPS[r.prop].name + (/[가-힣]$/.test(PROPS[r.prop].name) && (PROPS[r.prop].name.charCodeAt(PROPS[r.prop].name.length - 1) - 0xAC00) % 28 ? '이 ' : '가 ')
    + WAY[r.form][r.path || 'none'] + ' ' + VERB[r.prop] + '.' + (r.end ? ' ' + AFTER[r.end] : '');
  const priceOf = (r) => [r.path && CATS[r.path].cost, r.forge && FORGE[r.forge].does].filter(Boolean).join(' · ');

  /* ---------------- 재료 ---------------- */
  const MATS = Object.keys(CATS);
  const MAKE = 6, FORGE_COST = 10, SWAP = 2, KEEP = 12, SLOTS = 4, NAME_MAX = 10;
  const START = table(D.materials, (x) => x.start);
  const DROP = { swarm: ['tooth', 1], rammer: ['tile', 3], den: ['tooth', 1], // den: 던전의 떼
    fox: ['tooth', 2], horn: ['tile', 3], spore: ['wood', 2], giant: { stone: 5, wood: 5, tile: 5, tooth: 5 } }; // 필드의 사냥감. 우두머리는 무엇으로 잡아도 네 가지를 모두 준다
  // 쓰러뜨린 적이 주는 것. by: 'stone'(석탑·바위에 깔림) | 'wood'(나무에 깔림) | null(주문, 또는 우리 집 조각) → 종류만 바뀌고 개수는 그대로다
  const drop = (kind, by) => { const d = DROP[kind]; if (d && !Array.isArray(d)) return { ...d }; return d ? { [by === 'stone' || by === 'wood' ? by : d[0]]: d[1] } : {}; };
  // 판이 끝났을 때 무너져 있는 석탑과 나무에서 6개까지. 집은 묻지도 않는다. tower: 무너진 비율, trees: 넘어간 그루 수
  const salvage = (tower, trees) => ({ stone: Math.min(6, Math.round(6 * tower)), wood: Math.min(6, trees * 2) });
  // 이 판이 모르는 재료(새 판에서 온 것)도 이름 그대로 더한다
  function add(mats, more) { for (const k of Object.keys(more)) if (more[k]) mats[k] = (mats[k] || 0) + more[k]; return mats; }
  // 만드는 값: 촉매 한 자리에 6. 모자란 것은 다른 재료 2개로 1개를 바꿔 채운다 → { need, pay, swap } 또는 pay가 null(못 냄)
  function quote(mats, need) {
    const pay = {}, left = { ...mats }; let lack = 0;
    for (const k of MATS) { const n = need[k] || 0, own = Math.min(n, left[k]); if (own) pay[k] = own; left[k] -= own; lack += n - own; }
    let swap = lack * SWAP;
    // 많이 남은 재료부터 하나씩 덜어 낸다. 바꿔서 채우는 재료 자신은 이미 바닥났으므로 섞이지 않는다
    while (swap > 0) { const k = MATS.reduce((a, b) => (left[b] > left[a] ? b : a)); if (!left[k]) return { need, pay: null, swap: lack * SWAP }; pay[k] = (pay[k] || 0) + 1; left[k]--; swap--; }
    return { need, pay, swap: lack * SWAP };
  }
  const makeNeed = (r) => { const n = {}; for (const k of [r.path, r.end]) if (k) n[k] = (n[k] || 0) + MAKE; return n; };
  // 벼리기 10: 종류를 가리지 않고 많이 가진 것부터
  function forgeQuote(mats) {
    const pay = {}, left = { ...mats };
    for (let i = 0; i < FORGE_COST; i++) { const k = MATS.reduce((a, b) => (left[b] > left[a] ? b : a)); if (!left[k]) return null; pay[k] = (pay[k] || 0) + 1; left[k]--; }
    return pay;
  }
  const listMats = (m) => MATS.filter(k => m[k]).map(k => CATS[k].name + ' ' + m[k]).join(' · ');
  const spend = (mats, pay) => { for (const k of MATS) mats[k] -= pay[k] || 0; };

  /* ---------------- 저장 ----------------
     save = { v: 1, mats, spells: [{ id, ...마법, paid(벼리는 데 낸 재료) }], slots: [마법 id 또는 0 × 4], next, locked?(이 판이 모르는 부품이 든 마법) }
     저장 그릇(B0): 이 판이 모르는 것은 버리지 않고 읽은 그대로 들고 있다가 다시 적는다.
       모르는 재료 → mats에 이름과 개수 그대로 (MAT_KINDS가지까지)      모르는 칸 → 저장과 마법에 그대로 (carry)
     새 판이 재료, 책, 선반, 장비 칸을 더해도 옛 판에서 한 번 열었다고 사라지지 않는다 */
  const MAT_KINDS = 64, TOP = ['v', 'mats', 'spells', 'slots', 'next', 'locked'], SPELL = ['id', 'prop', 'form', 'path', 'end', 'forge', 'name', 'paid', 'slot'];
  const EXTRA = /^[a-z][A-Za-z0-9_-]{0,23}$/;
  // from에서 known에 없는 칸을 to로 옮긴다. 망가진 저장이 부풀지 않게 칸은 most개, 하나는 JSON으로 size 글자까지
  function carry(to, from, known, most, size) {
    let n = 0;
    for (const k of Object.keys(from)) {
      if (n >= most) break; if (known.includes(k) || !EXTRA.test(k)) continue;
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
    const s = { v: 1, mats: { ...START }, spells: [], slots: [0, 0, 0, 0], next: 1 };
    [0, 1, 2, 3].forEach(i => { s.slots[i] = put(s, PRESETS[i]).id; });
    return s;
  }
  function put(s, r) { const q = { id: s.next++, ...r, paid: null }; s.spells.push(q); return q; }
  const find = (s, id) => s.spells.find(q => q.id === id) || null;
  const cleanName = (t) => Array.from(String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('');
  function make(s, r, name) {
    if (!valid(r)) return { error: '없는 조합이에요' };
    if (held(s) >= KEEP) return { error: '내 마법이 ' + KEEP + '개로 가득 찼어요. 하나를 지워 주세요' };
    const q = quote(s.mats, makeNeed(r));
    if (!q.pay) return { error: '재료가 모자라요' };
    spend(s.mats, q.pay);
    const spell = put(s, recipe(r.prop, r.form, r.path, r.end, null, cleanName(name))), free = s.slots.indexOf(0);
    if (free >= 0) s.slots[free] = spell.id;
    return { spell, pay: q.pay };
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
  // 지우면 벼리는 데 쓴 재료는 모두, 촉매는 절반을 돌려받는다
  function drain(s, id) {
    const q = find(s, id); if (!q) return null;
    const back = table(D.materials, () => 0);
    add(back, q.paid || {}); for (const k of [q.path, q.end]) if (k) back[k] += MAKE / 2;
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
    const prop = partId(q.prop), form = partId(q.form), path = partId(q.path), end = partId(q.end), fg = partId(q.forge);
    if (!prop || !form || path === undefined || end === undefined || fg === undefined) return null; // 부품의 이름으로 볼 수 없는 것은 망가진 값이다
    // 벼리는 데 낸 재료는 모두 적는다 (열 가지를 하나씩 냈어도 다 돌려받게)
    return carry({ id: q.id, prop, form, path, end, forge: fg, name, paid: paidOf(q.paid, FORGE_COST), slot: Number.isInteger(slot) && slot >= 0 && slot < SLOTS ? slot : -1 }, q, SPELL, 8, 200);
  }
  const lockedOf = (s) => (s && Array.isArray(s.locked) ? s.locked : []);
  const held = (s) => s.spells.length + lockedOf(s).length;      // 보관 12개에는 잠긴 것도 센다. 풀렸을 때 넘치지 않게
  // 잠긴 마법에서 이 판이 모르는 부품의 id
  const unknownOf = (q) => [has(PROPS, q.prop) ? null : q.prop, has(FORMS, q.form) ? null : q.form, opt(CATS, q.path) ? null : q.path, opt(CATS, q.end) ? null : q.end, opt(FORGE, q.forge) ? null : q.forge].filter(Boolean);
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
    const was = Array.isArray(d.locked) ? d.locked : [];
    for (const q of [...d.spells, ...was]) {
      if (s.spells.length + locked.length >= KEEP || !q || typeof q !== 'object' || !Number.isInteger(q.id) || q.id < 1 || ids.has(q.id)) continue;
      const r = recipe(q.prop, q.form, q.path, q.end, q.forge, cleanName(q.name)), old = was.includes(q);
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
  function toCode(s, more, set) {
    const tail = (row, more) => (Object.keys(more).length ? [...row, more] : row), paid = (p) => (p ? tail(four(p), named(p)) : 0), extra = (q) => carry({}, q, SPELL, 8, 200);
    const pack = { m: four(s.mats), l: s.slots.map(id => s.spells.findIndex(q => q.id === id)), s: s.spells.map(q => tail([q.prop, q.form, q.path || 0, q.end || 0, q.forge || 0, q.name, paid(q.paid)], extra(q))) };
    const n = named(s.mats), u = carry({}, s, TOP, 16, 8192);
    if (Object.keys(n).length) pack.n = n;                     // 처음 넷 뒤의 재료는 이름과 함께. 없으면 옛 코드와 글자가 같다
    if (Object.keys(u).length) pack.u = u;                     // 이 판이 모르는 칸
    if (lockedOf(s).length) pack.x = s.locked.map(q => tail([q.prop, q.form, q.path || 0, q.end || 0, q.forge || 0, q.name, q.paid || 0, q.slot], extra(q))); // 잠긴 마법도 함께 옮긴다. 없으면 옛 코드와 글자가 같다
    if (more !== undefined) pack.j = more; if (set !== undefined) pack.k = set;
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
      return clean({ ...obj(d.u), v: 1, mats, slots: d.l.map(i => i + 1), spells: d.s.map(([prop, form, path, end, fg, name, paid, more], i) => ({ ...obj(more), id: i + 1, prop, form, path: path || null, end: end || null, forge: fg || null, name, paid: paid ? unfour(paid) : null })),
        locked: Array.isArray(d.x) ? d.x.map(([prop, form, path, end, fg, name, paid, slot, more], i) => ({ ...obj(more), id: d.s.length + i + 1, prop, form, path: path || null, end: end || null, forge: fg || null, name, paid: paid || null, slot })) : [] });
    } catch (e) { return null; }
  }
  // 코드에 함께 실린 진행. 없으면 null
  const moreOf = (code) => { const d = unpack(code); return d && d.j !== undefined ? d.j : null; };

  const setOf = (code) => { const d = unpack(code); return d && d.k !== undefined ? d.k : null; };

  return { ELEMENTS, PROPS, FORMS, CATS, FORGE, PATH, END, STACK, DULL, LAVA_POOL, MANA, REACH, RISE, WHIRL_WEAR, REST, CHARGE, MAX_EMIT, MATS, MAKE, FORGE_COST, SWAP, KEEP, SLOTS, NAME_MAX, START, PRESETS,
    mixOf, pickElement, valid, recipe, all, compile, radiusAt, bodyAt, structAt, interval, mixName, nameOf, partsOf, describe, priceOf,
    drop, salvage, add, quote, makeNeed, forgeQuote, listMats, fresh, find, cleanName, make, forge, unforge, drain, equip, unequip, clean, lockedOf, held, unknownOf, forget, load, toCode, fromCode, moreOf, setOf, unpack };
});
