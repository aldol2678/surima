/* 연금술 공방 규칙: 부품 표, 조합 → 마법 수치, 재료, 벼리기, 저장과 내보내기 코드. 화면(DOM·three.js)도 물리 코어도 모른다.
 * 조합을 하나씩 만들지 않는다. 부품(성질 7 · 형태 4 · 촉매 4종 × 두 자리)만 여기 적고, compile이 어떤 조합이든 같은 식으로 수치로 바꾼다.
 *
 * 마법 하나 = { prop, form, path, end, forge, name }
 *   prop  성질 (원소 하나 또는 둘을 섞은 것)     form  형태
 *   path  촉매 '길' (나가는 동안) 또는 null        end   촉매 '끝' (맞은 뒤) 또는 null
 *   forge 벼리기 1단: 'big' | 'swift' | null      name  붙인 이름 ('' = 조합 이름을 쓴다)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WorkshopRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------- 부품 ---------------- */
  const ELEMENTS = {
    fire: { name: '불', css: '#ff7a26' }, water: { name: '물', css: '#3fa9f5' },
    wind: { name: '바람', css: '#9fe870' }, earth: { name: '흙', css: '#d9a45b' },
  };
  // damage: 몸 피해, struct: 구조 피해(M1의 값), range: 범위 배율, push: 밀어내는 속도, lift: 띄우는 정도
  const PROPS = {
    fire: { name: '불', els: ['fire'], damage: 60, mana: 10, range: 1, struct: 60, push: 4, lift: 0.45, color: 0xff7a26, css: '#ff7a26', does: '맞은 곳을 태운다' },
    water: { name: '물', els: ['water'], damage: 52, mana: 9, range: 1.2, struct: 15, push: 10, lift: 0.3, color: 0x3fa9f5, css: '#3fa9f5', does: '적을 멀리 밀고 불을 끈다' },
    wind: { name: '바람', els: ['wind'], damage: 66, mana: 9, range: 0.95, struct: 40, push: 7, lift: 0.9, color: 0x9fe870, css: '#9fe870', does: '적을 띄워 올린다' },
    earth: { name: '흙', els: ['earth'], damage: 76, mana: 14, range: 0.6, struct: 160, push: 3, lift: 0.3, color: 0xd9a45b, css: '#d9a45b', does: '좁지만 가장 아프고, 벽도 부순다' },
    steam: { name: '증기', els: ['fire', 'water'], damage: 46, mana: 16, range: 1.45, struct: 30, push: 5, lift: 0.4, color: 0xeef4f6, css: '#eef4f6', does: '아주 넓게 퍼진다' },
    storm: { name: '불바람', els: ['fire', 'wind'], damage: 52, mana: 15, range: 1.15, struct: 50, push: 5, lift: 0.7, color: 0xffb03a, css: '#ffb03a', does: '넓게 태우며 띄운다' },
    lava: { name: '용암', els: ['fire', 'earth'], damage: 56, mana: 20, range: 0.9, struct: 60, push: 2, lift: 0.3, color: 0xff4d00, css: '#ff4d00', does: '맞은 땅에 용암이 잠시 남는다' },
  };
  // radius [r0, r1]: 차지 c일 때 r0 + r1·c (범위 배율을 곱하기 전)
  const FORMS = {
    bolt: { name: '탄', radius: [2.7, 2.3], mana: 1, damage: 1, does: '날아가 터진다', good: '뭉친 적', bad: '벽 뒤의 적' },
    blade: { name: '칼날', radius: [1.1, 0.6], mana: 1, damage: 1, does: '얇게 한 줄을 꿰뚫는다', good: '줄지어 오는 적', bad: '옆으로 퍼진 적' },
    whirl: { name: '회오리', radius: [2, 1], mana: 1.5, damage: 0.47, does: '돌아다니며 갉는다', good: '크고 단단한 적', bad: '급한 순간' },
    erupt: { name: '솟음', radius: [2, 1.3], mana: 1.1, damage: 0.85, does: '겨눈 땅에서 솟는다', good: '벽 뒤의 적', bad: '빠르게 움직이는 적' },
  };
  const CATS = {
    stone: { name: '석재', css: '#a9b0b6', path: '크고 묵직하게', end: '돌무더기가 남는다', cost: '시전이 1.3배 느리다' },
    wood: { name: '목재', css: '#b98654', path: '셋으로 갈라진다', end: '조각 셋이 튄다', cost: '하나하나는 0.58배로 약하다' },
    tile: { name: '기와', css: '#c8643f', path: '다음 적에게 튕긴다', end: '뒤로 부채꼴로 퍼진다', cost: '첫 타격이 0.66배다' },
    tooth: { name: '이빨', css: '#d8c9ff', path: '적을 쫓아간다', end: '가까운 적에게 옮겨 간다', cost: '피해가 0.92배다' },
  };
  const FORGE = {
    big: { name: '크게', does: '범위 +25%, 시전 25% 느림', range: 1.25, cast: 1.25 },
    swift: { name: '날렵하게', does: '범위 −20%, 시전 25% 빠름', range: 0.8, cast: 0.75 },
  };
  const FORGE_DAMAGE = 1.1;                 // 벼리면 적에게 주는 피해 +10%p. 건물에 주는 피해는 그대로
  const CAT_MANA = 0.15;                    // 촉매 하나마다 마력 +15%
  const MAX_EMIT = 9;                       // 한 번 쏠 때 나오는 것의 상한
  const PATH = { stone: { range: 1.35, cast: 1.3 }, wood: { count: 3, damage: 0.58, range: 0.8 }, tile: { damage: 0.66, bounce: true }, tooth: { damage: 0.92, homing: true } };
  // 끝 촉매가 하는 일의 세기 (피해는 그 마법의 한 대에 곱한다)
  const END = {
    stone: { slow: 0.4, life: 6, range: 0.75 }, wood: { n: 3, damage: 0.35, range: 0.5 },
    tile: { damage: 0.4, reach: 7, half: 0.65 }, tooth: { damage: 0.55, reach: 8 },
  };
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
  const PRESETS = [
    recipe('fire', 'bolt', null, null, null, '불꽃탄'), recipe('water', 'bolt', null, null, null, '물보라'), recipe('wind', 'blade', null, null, null, '바람칼'),
    recipe('earth', 'bolt', null, null, null, '바위 던지기'), recipe('steam', 'bolt', null, null, null, '증기 폭발'), recipe('storm', 'whirl', null, null, null, '불폭풍'),
    recipe('lava', 'erupt', null, null, null, '용암 분출'),
  ];
  const mixName = (r) => PROPS[r.prop].name + ' ' + FORMS[r.form].name;
  const nameOf = (r) => r.name || mixName(r);
  const partsOf = (r) => mixName(r) + (r.path ? ' · 길 ' + CATS[r.path].name : '') + (r.end ? ' · 끝 ' + CATS[r.end].name : '') + (r.forge ? ' · ' + FORGE[r.forge].name : '');
  const WAY = {
    bolt: { stone: '크고 묵직한 덩이로 날아가', wood: '셋으로 갈라져 날아가', tile: '날아가 터지고 다음 적에게 한 번 더 튕겨', tooth: '적을 쫓아 휘어 날아가', none: '날아가' },
    blade: { stone: '넓고 묵직한 날로 한 줄을 꿰뚫어', wood: '세 갈래 날로 갈라져 꿰뚫어', tile: '한 줄을 꿰뚫고 다음 적에게 꺾어', tooth: '적을 따라 휘며 꿰뚫어', none: '얇게 한 줄을 꿰뚫어' },
    whirl: { stone: '커다란 기둥으로 돌아다니며', wood: '작은 기둥 셋으로 돌아다니며', tile: '한 자리를 갉고 다음 적에게 옮겨 가며', tooth: '적을 쫓아다니며', none: '돌아다니며' },
    erupt: { stone: '겨눈 땅에서 크게 솟아', wood: '나란히 세 줄기로 솟아', tile: '솟고 나서 다음 적 밑에서 또 솟아', tooth: '가까운 적 밑을 찾아 솟아', none: '겨눈 땅에서 솟아' },
  };
  const AFTER = { stone: '맞은 자리에 돌무더기가 남아 적을 늦춘다.', wood: '맞은 자리에서 작은 조각이 튄다.', tile: '맞은 뒤 뒤쪽으로 부채꼴로 퍼진다.', tooth: '맞은 뒤 가까운 적 하나로 옮겨 간다.' };
  const VERB = { fire: '태운다', water: '밀어낸다', wind: '띄워 올린다', earth: '내리찍는다', steam: '넓게 덮는다', storm: '태우며 띄운다', lava: '녹인다' };
  const describe = (r) => PROPS[r.prop].name + (/[가-힣]$/.test(PROPS[r.prop].name) && (PROPS[r.prop].name.charCodeAt(PROPS[r.prop].name.length - 1) - 0xAC00) % 28 ? '이 ' : '가 ')
    + WAY[r.form][r.path || 'none'] + ' ' + VERB[r.prop] + '.' + (r.end ? ' ' + AFTER[r.end] : '');
  const priceOf = (r) => [r.path && CATS[r.path].cost, r.forge && FORGE[r.forge].does].filter(Boolean).join(' · ');

  /* ---------------- 재료 ---------------- */
  const MATS = Object.keys(CATS);
  const MAKE = 6, FORGE_COST = 10, SWAP = 2, KEEP = 12, SLOTS = 4, NAME_MAX = 10;
  const START = { stone: 6, wood: 6, tile: 6, tooth: 6 };
  const DROP = { swarm: ['tooth', 1], rammer: ['tile', 3], den: ['tooth', 1], // den: 던전의 떼
    fox: ['tooth', 2], horn: ['tile', 3], spore: ['wood', 2], giant: { stone: 5, wood: 5, tile: 5, tooth: 5 } }; // 필드의 사냥감. 우두머리는 무엇으로 잡아도 네 가지를 모두 준다
  // 쓰러뜨린 적이 주는 것. by: 'stone'(석탑·바위에 깔림) | 'wood'(나무에 깔림) | null(주문, 또는 우리 집 조각) → 종류만 바뀌고 개수는 그대로다
  const drop = (kind, by) => { const d = DROP[kind]; if (d && !Array.isArray(d)) return { ...d }; return d ? { [by === 'stone' || by === 'wood' ? by : d[0]]: d[1] } : {}; };
  // 판이 끝났을 때 무너져 있는 석탑과 나무에서 6개까지. 집은 묻지도 않는다. tower: 무너진 비율, trees: 넘어간 그루 수
  const salvage = (tower, trees) => ({ stone: Math.min(6, Math.round(6 * tower)), wood: Math.min(6, trees * 2) });
  function add(mats, more) { for (const k of MATS) if (more[k]) mats[k] += more[k]; return mats; }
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
     save = { v: 1, mats, spells: [{ id, ...마법, paid(벼리는 데 낸 재료) }], slots: [마법 id 또는 0 × 4], next } */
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
    if (s.spells.length >= KEEP) return { error: '내 마법이 ' + KEEP + '개로 가득 찼어요. 하나를 지워 주세요' };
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
    const back = { stone: 0, wood: 0, tile: 0, tooth: 0 };
    add(back, q.paid || {}); for (const k of [q.path, q.end]) if (k) back[k] += MAKE / 2;
    add(s.mats, back); s.spells.splice(s.spells.indexOf(q), 1); s.slots = s.slots.map(x => (x === id ? 0 : x));
    return back;
  }
  // 칸을 비운다. 마법은 내 마법에 그대로 남는다
  function unequip(s, id) { const at = s.slots.indexOf(id); if (at < 0) return false; s.slots[at] = 0; return true; }
  // 칸에 끼운다. 이미 다른 칸에 있으면 두 칸을 맞바꾼다
  function equip(s, slot, id) { const at = s.slots.indexOf(id), was = s.slots[slot]; if (!find(s, id)) return false; if (at >= 0) s.slots[at] = was; s.slots[slot] = id; return true; }

  const count = (n) => Number.isInteger(n) && n >= 0 ? Math.min(n, 9999) : 0;
  // 저장본·코드에서 읽은 것을 믿지 않고 하나씩 확인해 다시 쌓는다. 모양이 다르면 null
  function clean(d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || !Array.isArray(d.spells) || !Array.isArray(d.slots) || !d.mats || typeof d.mats !== 'object') return null;
    const s = { v: 1, mats: {}, spells: [], slots: [0, 0, 0, 0], next: 1 }, ids = new Set();
    for (const k of MATS) s.mats[k] = count(d.mats[k]);
    for (const q of d.spells) {
      if (s.spells.length >= KEEP || !q || !Number.isInteger(q.id) || q.id < 1 || ids.has(q.id)) continue;
      const r = recipe(q.prop, q.form, q.path, q.end, q.forge, cleanName(q.name));
      if (!valid(r)) continue;
      let paid = null;
      if (r.forge) { paid = {}; let n = 0; for (const k of MATS) { const x = Math.min(count(q.paid && q.paid[k]), FORGE_COST - n); if (x) paid[k] = x; n += x; } }
      ids.add(q.id); s.spells.push({ id: q.id, ...r, paid }); s.next = Math.max(s.next, q.id + 1);
    }
    for (let i = 0; i < SLOTS; i++) if (ids.has(d.slots[i]) && !s.slots.includes(d.slots[i])) s.slots[i] = d.slots[i];
    return s;
  }
  const load = (text) => { try { return clean(JSON.parse(text)); } catch (e) { return null; } };

  /* 내보내기 코드: 'WS1.' + base64url(UTF-8 JSON) + '.' + 확인 숫자. 한 글자라도 빠지거나 바뀌면 받지 않는다.
     j에는 공방 밖의 진행(의뢰와 첫 안내)을 그대로 싣는다. 옛 코드에는 j가 없고, 옛 게임은 j를 읽지 않고 지나간다.
     설정 창에서 만든 코드에는 k에 설정도 싣는다 (src/settings-rules.ts) */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const sum = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  function toCode(s, more, set) {
    const pack = { m: MATS.map(k => s.mats[k]), l: s.slots.map(id => s.spells.findIndex(q => q.id === id)), s: s.spells.map(q => [q.prop, q.form, q.path || 0, q.end || 0, q.forge || 0, q.name, q.paid ? MATS.map(k => q.paid[k] || 0) : 0]) }; if (more !== undefined) pack.j = more; if (set !== undefined) pack.k = set;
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
      const d = unpack(code), mats = {}; if (!d) return null;
      MATS.forEach((k, i) => { mats[k] = d.m[i]; });
      return clean({ v: 1, mats, slots: d.l.map(i => i + 1), spells: d.s.map(([prop, form, path, end, fg, name, paid], i) => ({ id: i + 1, prop, form, path: path || null, end: end || null, forge: fg || null, name, paid: paid ? Object.fromEntries(MATS.map((k, j) => [k, paid[j]])) : null })) });
    } catch (e) { return null; }
  }
  // 코드에 함께 실린 진행. 없으면 null
  const moreOf = (code) => { const d = unpack(code); return d && d.j !== undefined ? d.j : null; };

  const setOf = (code) => { const d = unpack(code); return d && d.k !== undefined ? d.k : null; };

  return { ELEMENTS, PROPS, FORMS, CATS, FORGE, PATH, END, STACK, DULL, LAVA_POOL, MANA, REACH, RISE, WHIRL_WEAR, REST, CHARGE, MAX_EMIT, MATS, MAKE, FORGE_COST, SWAP, KEEP, SLOTS, NAME_MAX, START, PRESETS,
    mixOf, pickElement, valid, recipe, all, compile, radiusAt, bodyAt, structAt, interval, mixName, nameOf, partsOf, describe, priceOf,
    drop, salvage, add, quote, makeNeed, forgeQuote, listMats, fresh, find, cleanName, make, forge, unforge, drain, equip, unequip, clean, load, toCode, fromCode, moreOf, setOf };
});
