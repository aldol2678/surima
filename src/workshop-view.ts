/* 공방 새 화면: 한 화면에서 고르고, 위에서 쏘는 것을 보고, 만들고, 그 자리에서 칸에 끼운다 (docs/WORKSHOP.md "새 화면").
   규칙은 workshop-rules.js, 부품의 이름과 색과 설명은 workshop-parts.json, 미리 보기의 무대는 workshop-brew.ts, 모션의 시간표는 workshop-motion.ts에 있다.
   - 속성이 몇 가지인지, 재료가 무엇인지 여기에 적지 않는다. 모두 표에서 읽으므로 표에 줄을 더하면 화면에 저절로 나온다
   - 누르면 규칙이 그 자리에서 끝난다(재료를 내고 저장한다). 모션은 그 뒤를 따라 보여 줄 뿐이라 조작을 막지 않고, 미리 보기를 누르면 건너뛴다
   - 본편(index.html)의 shop 상태를 그대로 쓴다. shop.open이 켜져 있는 동안 본편은 예전 공방과 똑같이 굴러간다 */
import Brew from './workshop-brew.ts';
import type { Shape, Toss } from './workshop-brew.ts';
import M from './workshop-motion.ts';

type Recipe = { prop: string; form: string; path: string | null; end: string | null; forge: string | null; name: string };
type Spell = Recipe & { id: number; paid: Record<string, number> | null };
type Locked = Spell & { slot: number };
type Save = { mats: Record<string, number>; spells: Spell[]; slots: number[]; locked?: Locked[] };
type Where = 'start' | 'field' | 'run';
type PartKey = 'prop' | 'form' | 'path' | 'end';

let CR: any = null; // 규칙. 시험은 다른 부품 표로 바꿔 끼운다 (useRules)
const K = () => DungeonView.kit;
const st = {
  where: 'start' as Where, tab: 'make' as 'make' | 'mine', part: 'prop' as PartKey, group: 'all', mix: null as Recipe | null, name: '', naming: false,
  sel: 0, filter: 'all', pick: null as { id: number; slot: number; fresh: boolean } | null, ask: '', note: '', cap: '', fireT: 0, wait: 0, quiet: false, shots: 0,
};
let win: HTMLElement | null = null, medals: unknown[] = [], flyT = 0, flyEl: HTMLElement | null = null, lastRect = '', v: any = null, d: any = null, to: any = null;
const $ = (id: string) => document.getElementById('ws-' + id) as HTMLElement;
const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const near1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const save = (): Save => shopSave();
const has = (o: object, k: unknown): k is string => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/* ---------------- 표에서 읽는 것 ---------------- */
const GROUPS: Record<string, string> = { basic: '기본', mix: '섞기', class: '직업', item: '장비' };
const PARTS: [PartKey, string][] = [['prop', '속성'], ['form', '형태'], ['path', '가는 길'], ['end', '끝']];
const elCss = (id: string) => (CR.ELEMENTS[id] || { css: '#8a8f98' }).css;
// 속성의 색 점: 섞은 속성은 두 색이 반씩
const dot = (prop: string) => { const els: string[] = has(CR.PROPS, prop) ? CR.PROPS[prop].els : []; const c = els.map(elCss), pic = HUD.iconOf(prop); /* 색 바탕 위에 속성의 그림을 얹는다 (메달의 그 그림). 모르는 속성은 색만 */ return `background:${c.length > 1 ? `linear-gradient(135deg,${c[0]} 50%,${c[c.length - 1]} 50%)` : c[0] || (has(CR.PROPS, prop) ? CR.PROPS[prop].css : '#8a8f98')}${pic ? `;background-image:url(${pic});background-size:cover;background-position:center` : ''}`; };
const matIcon = (k: string, z = 1.5) => Journey.art && Journey.art(k) ? Journey.px(k, z) : `<i class="ws-chip" style="background:${has(CR.CATS, k) ? CR.CATS[k].css : '#8a8f98'}"></i>`;
const medal = (q: unknown, px: number, on?: boolean) => { medals.push([q, px, !!on]); return `<span class="ws-medal" style="width:${px}px;height:${px}px" data-medal="${medals.length - 1}"></span>`; };
const propRow = (id: string) => ({ id, els: CR.PROPS[id].els as string[], css: CR.PROPS[id].css as string });
const elements = () => Object.keys(CR.ELEMENTS).map(id => ({ id, css: CR.ELEMENTS[id].css as string }));
const mixOf = (): Recipe => st.mix || (st.mix = { ...CR.PRESETS[0], name: '' });
// 지금 미리 보는 마법: 칸을 고르는 중이면 그 마법, 내 마법에서는 고른 마법, 만들기에서는 섞고 있는 것
function shown(): Recipe | null {
  const s = save(); if (st.pick) return CR.find(s, st.pick.id);
  return st.tab === 'mine' ? CR.find(s, st.sel) : mixOf();
}
const shapeOf = (r: Recipe): Shape => ({ form: r.form, forge: r.forge, chips: [r.path, r.end].filter((k): k is string => !!k && has(CR.CATS, k)).map(k => CR.CATS[k].css) });
function syncLook() { const r = shown(); if (r && CR.valid(r)) Brew.look(M.lookOf(propRow(r.prop), elements()), shapeOf(r)); }

/* ---------------- 수치와 견주기 ---------------- */
const power = (p: any, r: Recipe) => (p.count > 1 ? p.count + '×' : '') + Math.round(p.damage) + (r.form === 'whirl' ? '/초' : '');
// 견줄 상대: 같은 속성을 끼운 칸, 없으면 원소가 겹치는 칸, 그것도 없으면 첫 칸
function rival(s: Save, r: Recipe, but?: number) {
  const list = s.slots.map((id, i) => ({ i, q: CR.find(s, id) as Spell | null })).filter(o => o.q && o.q.id !== but), els: string[] = CR.PROPS[r.prop].els;
  return list.find(o => o.q!.prop === r.prop) || list.find(o => CR.PROPS[o.q!.prop].els.some((e: string) => els.includes(e))) || list[0] || null;
}
// 달라지는 만큼. 색만으로 알리지 않게 화살표를 함께 쓴다. good: 오르는 것이 좋은가
function delta(now: number, was: number, good: boolean, digits = 0) {
  const k = Math.pow(10, digits), n = Math.round((now - was) * k) / k; if (!n) return '';
  return `<i class="${n > 0 === good ? 'ws-up' : 'ws-down'}">${n > 0 ? '▲' : '▼'}${Math.abs(n)}</i>`;
}
const num = (t: string, val: string, more = '') => `<span><small>${t}</small><b>${val}${more}</b></span>`;
function nums(r: Recipe, vs: Recipe | null, last: string) {
  const p = CR.compile(r), q = vs ? CR.compile(vs) : null, rad = CR.radiusAt(p.radius, 1), sec = CR.interval(p, 1);
  return `<div class="ws-nums">${num('위력', power(p, r), q ? delta(p.damage * p.count, q.damage * q.count, true) : '')}${num('마력', String(p.mana), q ? delta(p.mana, q.mana, false) : '')}`
    + `${num(r.form === 'blade' ? '폭' : '반경', near1(rad) + 'm', q ? delta(rad, CR.radiusAt(q.radius, 1), true, 1) : '')}${num('한 발에', near1(sec) + '초', q ? delta(sec, CR.interval(q, 1), false, 1) : '')}${last}</div>`;
}
const diffText = (r: Recipe, o: Recipe) => { const a = CR.compile(r), b = CR.compile(o), x = Math.round(a.damage * a.count - b.damage * b.count), y = a.mana - b.mana; return [x ? `위력 ${x > 0 ? '▲' : '▼'}${Math.abs(x)}` : '', y ? `마력 ${y > 0 ? '▲' : '▼'}${Math.abs(y)}` : ''].filter(Boolean).join(', ') || '위력과 마력이 같다'; };

/* ---------------- 그리기: 누를 때마다 통째로 다시 쓴다 ---------------- */
function drawHead(s: Save) {
  $('mats').innerHTML = CR.MATS.map((k: string) => `<span title="${esc(CR.CATS[k].name)}" aria-label="${esc(CR.CATS[k].name)} ${s.mats[k]}개">${matIcon(k, 1.25)}<b>${s.mats[k]}</b></span>`).join('');
  const tabs: [string, string][] = st.where === 'run' ? [['mine', '마법 칸']] : [['make', '만들기'], ['mine', `내 마법 ${CR.held(s)}/${CR.KEEP}`]];
  $('tabs').innerHTML = tabs.map(([k, t]) => `<button type="button" role="tab" data-do="tab" data-val="${k}" aria-selected="${st.tab === k}">${t}</button>`).join('');
}
function cardMake(s: Save) {
  const r = mixOf(), vs = rival(s, r), name = st.name.trim() ? CR.cleanName(st.name) : CR.mixName(r), price = CR.priceOf(r);
  return `<div class="ws-who">${medal(r, 52)}<div><h4>${st.naming ? `<input id="ws-name" type="text" maxlength="${CR.NAME_MAX}" placeholder="${esc(CR.mixName(r))}" aria-label="마법 이름" autocomplete="off" value="${esc(st.name)}">` : `<span>${esc(name)}</span>`}<button type="button" class="ws-link" data-do="rename">${st.naming ? '됐다' : '이름 바꾸기'}</button></h4>`
    + `<p class="ws-tell">${esc(CR.describe(r))}${price ? ` <em>${esc(price)}</em>` : ''}</p></div></div>` + nums(r, vs && vs.q, '')
    + `<p class="ws-vs">${vs ? `견주는 것 <b>${vs.i + 1}번 ${esc(CR.nameOf(vs.q))}</b>` : '견줄 마법이 칸에 없다'}</p>`;
}
function opt(doing: string, val: string, on: boolean, icon: string, title: string, sub: string, off = '') {
  return `<button type="button" class="ws-opt${on ? ' on' : ''}${off ? ' off' : ''}" data-do="${doing}" data-val="${esc(val)}" aria-pressed="${on}"${off ? ' aria-disabled="true"' : ''}>${icon}<span><b>${esc(title)}</b><small>${esc(off || sub)}</small></span></button>`;
}
function paneMake(s: Save) {
  const r = mixOf(), part = st.part;
  const parts = PARTS.map(([k, label]) => {
    const id = r[k], name = k === 'prop' ? CR.PROPS[r.prop].name : k === 'form' ? CR.FORMS[r.form].name : id ? CR.CATS[id].name : '없음';
    const icon = k === 'prop' ? `<i class="ws-dot" style="${dot(r.prop)}"></i>` : k === 'form' ? medal({ prop: r.prop, form: r.form, path: null, end: null }, 28) : id ? matIcon(id, 1.5) : '<i class="ws-plus">+</i>';
    return `<button type="button" class="jn-btn ws-part${part === k ? ' on' : ''}" data-do="part" data-val="${k}" aria-pressed="${part === k}" aria-label="${label}: ${esc(name)}">${icon}<b>${esc(name)}</b><small>${label}</small></button>`;
  }).join('');
  let head = '', tip = '', list = '', filter = '';
  if (part === 'prop') {
    const groups = [...new Set(Object.keys(CR.PROPS).map(k => CR.PROPS[k].group as string))], g = st.group === 'sample' || groups.includes(st.group) ? st.group : 'all';
    head = '속성'; tip = g === 'sample' ? '누르면 부품이 채워진다' : CR.PROPS[r.prop].does;
    filter = '<div class="ws-filter" role="group" aria-label="속성 거르기">' + [['all', '모두'], ...groups.map(k => [k, GROUPS[k] || k]), ['sample', '본보기']].map(([k, t]) => `<button type="button" class="jn-btn${g === k ? ' on' : ''}" data-do="group" data-val="${k}" aria-pressed="${g === k}">${t}</button>`).join('') + '</div>';
    list = g === 'sample' ? CR.PRESETS.map((p: Recipe, i: number) => opt('preset', String(i), !r.path && !r.end && p.prop === r.prop && p.form === r.form, medal(p, 36), p.name, CR.mixName(p))).join('')
      : Object.keys(CR.PROPS).filter(k => g === 'all' || CR.PROPS[k].group === g).map(k => { const P = CR.PROPS[k]; return opt('prop', k, r.prop === k, `<i class="ws-dot" style="${dot(k)}"></i>`, P.name, P.els.length > 1 ? P.els.map((e: string) => (CR.ELEMENTS[e] || { name: e }).name).join(' + ') + ' · ' + P.does : P.does, P.unlock || ''); }).join('');
  } else if (part === 'form') {
    head = '형태'; tip = `${CR.FORMS[r.form].good}에게 좋고, ${CR.FORMS[r.form].bad}에게 약하다`;
    list = Object.keys(CR.FORMS).map(k => opt('form', k, r.form === k, medal({ prop: r.prop, form: k, path: null, end: null }, 36), CR.FORMS[k].name, CR.FORMS[k].does, CR.FORMS[k].unlock || '')).join('');
  } else {
    head = part === 'path' ? '가는 길에 넣을 것' : '끝에 넣을 것'; tip = part === 'path' ? '날아가는 동안 듣는다' : '맞은 뒤에 듣는다. 같은 재료도 자리에 따라 다르다';
    list = opt(part, '', !r[part], '<i class="ws-plus">–</i>', '없음', '그대로') + CR.MATS.map((k: string) => opt(part, k, r[part] === k, matIcon(k, 2), CR.CATS[k].name, `${CR.CATS[k][part]} · ${s.mats[k]}개 있다`)).join('');
  }
  return `<div class="ws-parts" role="group" aria-label="부품 네 칸">${parts}</div><div class="ws-line"><h3>${head}</h3><p>${esc(tip)}</p></div>${filter}<div class="ws-opts ws-roll${part === 'path' || part === 'end' ? ' wide' : ''}" data-keep="opts">${list}</div>`;
}
function footMake(s: Save) {
  const r = mixOf(), q = CR.quote(s.mats, CR.makeNeed(r)), full = CR.held(s) >= CR.KEEP, pay = q.pay ? CR.listMats(q.pay) : '';
  const left = st.where === 'field' ? '<button type="button" class="jn-btn" data-do="close">들판으로</button>'
    : st.ask === 'go' ? '<button type="button" class="jn-btn" data-do="walk">직접 쏴 보기</button><button type="button" class="jn-btn" data-do="invade">⚔ 침략</button>' : '<button type="button" class="jn-btn" data-do="go">나가서 쓰기</button>';
  return left + (st.ask === 'go' ? '<button type="button" class="jn-btn" data-do="ask" data-val="">그만</button>'
    : `<button type="button" class="jn-btn go ws-main-btn" data-do="make"${q.pay && !full ? '' : ' disabled'}>${full ? '내 마법이 가득 찼다' : !q.pay ? '재료가 모자라다' : '만들기 · ' + (pay || '공짜')}</button>`);
}
// 칸 고르기: 만든 바로 뒤에, 또는 내 마법에서 '칸 바꾸기'로 온다
function slotRow(s: Save, q: Spell, i: number, on: boolean) {
  const o = CR.find(s, s.slots[i]) as Spell | null; let text = '비어 있다. 끼우면 바로 쓸 수 있다';
  if (o && o.id === q.id) text = '지금 이 칸에 끼워져 있다';
  else if (o) text = (o.prop === q.prop ? `같은 ${CR.PROPS[o.prop].name}이다. ` : CR.PROPS[o.prop].does + '. ').replace('이다', /[가-힣]$/.test(CR.PROPS[o.prop].name) && (CR.PROPS[o.prop].name.charCodeAt(CR.PROPS[o.prop].name.length - 1) - 0xAC00) % 28 ? '이다' : '다') + '바꾸면 ' + diffText(q, o);
  return `<button type="button" class="ws-slot${on ? ' on' : ''}" data-do="slot" data-val="${i}" data-slot="${i}" aria-pressed="${on}"><em>${i + 1}</em>${medal(o, 44, on)}<span><b>${o ? esc(CR.nameOf(o)) : '빈 칸'}</b><small>${esc(text)}</small></span></button>`;
}
function panePick(s: Save) {
  const q = CR.find(s, st.pick!.id) as Spell;
  return `<div class="ws-line"><h3>어느 칸에 끼울까?</h3><p>${esc(CR.nameOf(q))}</p></div><div class="ws-slots ws-roll" data-keep="slots">${[0, 1, 2, 3].map(i => slotRow(s, q, i, st.pick!.slot === i)).join('')}</div>`;
}
function footPick(s: Save) {
  const at = s.slots.indexOf(st.pick!.id), same = at === st.pick!.slot;
  return (st.pick!.fresh && at < 0 ? '<button type="button" class="jn-btn" data-do="later">나중에</button>' : (st.pick!.fresh ? '' : '<button type="button" class="jn-btn" data-do="later">돌아가기</button>') + (at >= 0 ? '<button type="button" class="jn-btn" data-do="unslot">칸에서 빼기</button>' : ''))
    + `<button type="button" class="jn-btn go ws-main-btn" data-do="equip">${same ? `${at + 1}번에 끼웠다 · 됐다` : `${st.pick!.slot + 1}번에 끼우기`}</button>`;
}
const unknown = (q: Locked) => CR.unknownOf(q).join(', ');
function cardMine(s: Save) {
  const lock = CR.lockedOf(s).find((q: Locked) => q.id === st.sel) as Locked | undefined;
  if (lock) return `<div class="ws-who"><span class="ws-lock" aria-hidden="true"></span><div><h4><span>${esc(lock.name || '이름 없는 마법')}</span></h4><p class="ws-tell">이 판에서는 못 쓰는 마법이다. 이 판이 모르는 부품(${esc(unknown(lock))})이 들어 있다. 지우지 않고 그대로 두었으니, 그 부품을 아는 판에서 열면 돌아온다.</p></div></div>`;
  const q = CR.find(s, st.sel) as Spell | null; if (!q) return '<p class="ws-bare">마법을 누르면 여기에 보인다.</p>';
  const at = s.slots.indexOf(q.id);
  return `<div class="ws-who">${medal(q, 52)}<div><h4>${st.naming ? `<input id="ws-name" type="text" maxlength="${CR.NAME_MAX}" placeholder="${esc(CR.mixName(q))}" aria-label="마법 이름" autocomplete="off" value="${esc(st.name)}">` : `<span>${esc(CR.nameOf(q))}</span>`}`
    + (st.where === 'run' ? '' : `<button type="button" class="ws-link" data-do="rename">${st.naming ? '됐다' : '이름 바꾸기'}</button>`) + `</h4><p class="ws-tell">${esc(CR.partsOf(q))}</p></div></div>` + nums(q, null, num('칸', at >= 0 ? `${at + 1}번` : '없음'));
}
function paneMine(s: Save) {
  const els = Object.keys(CR.ELEMENTS), f = els.includes(st.filter) ? st.filter : 'all', locked = CR.lockedOf(s) as Locked[];
  const filter = '<div class="ws-filter" role="group" aria-label="속성으로 거르기">' + [['all', '모두'], ...els.map(k => [k, CR.ELEMENTS[k].name])].map(([k, t]) => `<button type="button" class="jn-btn${f === k ? ' on' : ''}" data-do="filter" data-val="${k}" aria-pressed="${f === k}">${t}</button>`).join('') + '</div>';
  const mine = s.spells.filter(q => f === 'all' || CR.PROPS[q.prop].els.includes(f));
  const cell = (q: Spell) => { const at = s.slots.indexOf(q.id); return `<button type="button" class="ws-cell${st.sel === q.id ? ' on' : ''}" data-do="sel" data-val="${q.id}" aria-pressed="${st.sel === q.id}" aria-label="${esc(CR.nameOf(q))}${at >= 0 ? `, ${at + 1}번 칸` : ''}">${medal(q, 44, st.sel === q.id)}${at >= 0 ? `<em>${at + 1}</em>` : ''}</button>`; };
  const lock = (q: Locked) => `<button type="button" class="ws-cell locked${st.sel === q.id ? ' on' : ''}" data-do="sel" data-val="${q.id}" aria-pressed="${st.sel === q.id}" aria-label="잠긴 마법 ${esc(q.name)}"><span class="ws-lock" aria-hidden="true"></span></button>`;
  const holes = f === 'all' ? '<span class="ws-cell hole" aria-hidden="true"></span>'.repeat(Math.max(0, CR.KEEP - CR.held(s))) : '';
  const grid = `<div class="ws-grid">${mine.map(cell).join('')}${f === 'all' ? locked.map(lock).join('') : ''}${holes}</div>` + (mine.length || locked.length ? '' : '<p class="ws-bare">이 속성으로 만든 마법이 없다.</p>');
  const q = CR.find(s, st.sel) as Spell | null; let more = '';
  if (q && st.where !== 'run') {
    const pay = CR.forgeQuote(s.mats);
    more = `<div class="ws-forge"><div class="${q.forge ? 'done' : ''}"><b>1단 몸집</b><small>${q.forge ? esc(CR.FORGE[q.forge].name + ' 벼렸다. 적에게 주는 피해 +10%') : `${Object.keys(CR.FORGE).map(k => CR.FORGE[k].name).join(' / ')}<br>아무 재료 ${CR.FORGE_COST}${pay ? '' : ' (모자라다)'}`}</small></div>`
      + '<div class="off"><b>2단 여운</b><small>아직 열리지 않았다</small></div><div class="off"><b>3단 각성</b><small>아직 열리지 않았다</small></div></div>'
      + `<div class="ws-two"><button type="button" class="jn-btn" data-do="remix">부품 바꿔 새로</button><button type="button" class="jn-btn" data-do="drain">${st.ask === 'drain' ? '한 번 더 누르면 푼다' : '풀어서 돌려받기'}</button></div>`;
  }
  return `${filter}<div class="ws-roll" data-keep="mine">${grid}${more}</div>`;
}
function footMine(s: Save) {
  const lock = CR.lockedOf(s).some((q: Locked) => q.id === st.sel), q = CR.find(s, st.sel) as Spell | null;
  const close = st.where === 'run' ? '<button type="button" class="jn-btn" data-do="close">닫기</button>' : st.where === 'field' ? '<button type="button" class="jn-btn" data-do="close">들판으로</button>' : '';
  if (lock) return close + `<button type="button" class="jn-btn" data-do="forget">${st.ask === 'forget' ? '한 번 더 누르면 지운다. 돌려받는 재료는 없다' : '잠긴 마법 지우기'}</button>`;
  if (!q) return close || '<button type="button" class="jn-btn" data-do="tab" data-val="make">만들러 가기</button>';
  if (st.ask === 'forge') return Object.keys(CR.FORGE).map(k => `<button type="button" class="jn-btn go" data-do="forge" data-val="${k}"><b>${esc(CR.FORGE[k].name)}</b><small>${esc(CR.FORGE[k].does)}</small></button>`).join('') + '<button type="button" class="jn-btn ws-slim" data-do="ask" data-val="">그만</button>';
  const swap = '<button type="button" class="jn-btn" data-do="swap">칸 바꾸기</button>'; if (st.where === 'run') return close + swap;
  const pay = CR.forgeQuote(s.mats);
  return close + swap + (q.forge ? '<button type="button" class="jn-btn ws-main-btn" data-do="unforge">벼리기 되돌리기</button>' : `<button type="button" class="jn-btn go ws-main-btn" data-do="ask" data-val="forge"${pay ? '' : ' disabled'}>벼리기 · 재료 ${CR.FORGE_COST}</button>`);
}
function draw() {
  if (!win) return; const s = save(), keep: Record<string, number> = {}; win.querySelectorAll<HTMLElement>('[data-keep]').forEach(e => { keep[e.dataset.keep!] = e.scrollTop; });
  const focus = document.activeElement && document.activeElement.id === 'ws-name'; medals = [];
  if (st.tab === 'mine' && !st.pick && !CR.find(s, st.sel) && !CR.lockedOf(s).some((q: Locked) => q.id === st.sel)) st.sel = (CR.find(s, s.slots[craftSel]) || s.spells[0] || { id: 0 }).id;
  drawHead(s); const mode = st.pick ? 'pick' : st.tab; win.dataset.mode = mode; win.dataset.where = st.where;
  $('card').innerHTML = mode === 'make' ? cardMake(s) : mode === 'pick' ? cardPick(s) : cardMine(s);
  $('pane').innerHTML = mode === 'make' ? paneMake(s) : mode === 'pick' ? panePick(s) : paneMine(s);
  $('foot').innerHTML = mode === 'make' ? footMake(s) : mode === 'pick' ? footPick(s) : footMine(s);
  $('note').textContent = st.note || (shopStoreOk ? '' : '이 브라우저에는 저장할 수 없다. 설정의 ‘저장’에서 코드를 복사해 두자.');
  $('cap').textContent = st.cap || (st.where === 'run' ? '' : mode === 'pick' ? '칸을 고르면 그리로 날아간다' : '고른 마법을 허수아비에게 되풀이해 쏜다');
  win.querySelectorAll<HTMLElement>('[data-medal]').forEach(e => { const [q, px, on] = medals[+e.dataset.medal!] as [Recipe | null, number, boolean]; try { e.appendChild(HUD.medal(q && has(CR.FORMS, q.form) ? q : null, px, on)); } catch (err) { e.classList.add('ws-dot'); } });
  win.querySelectorAll<HTMLElement>('[data-keep]').forEach(e => { e.scrollTop = keep[e.dataset.keep!] || 0; });
  const name = document.getElementById('ws-name') as HTMLInputElement | null; if (name && (focus || st.naming === true && !focus && document.activeElement === document.body)) { name.focus(); name.setSelectionRange(name.value.length, name.value.length); }
  syncLook(); lastRect = '';
}
function cardPick(s: Save) {
  const q = CR.find(s, st.pick!.id) as Spell, at = s.slots.indexOf(q.id);
  return `<div class="ws-who">${medal(q, 52)}<div><h4><span>${esc(CR.nameOf(q))}</span></h4><p class="ws-tell">${st.pick!.fresh ? (at >= 0 ? `만들어서 빈 ${at + 1}번 칸에 끼웠다. 다른 칸이 좋으면 고른다.` : '만들었다. 네 칸이 모두 차 있으니 바꿀 칸을 고른다.') : esc(CR.describe(q))}</p></div></div>` + nums(q, null, num('칸', at >= 0 ? `${at + 1}번` : '없음'));
}

/* ---------------- 누르는 일 ---------------- */
const again = (sec = 0.12) => { st.fireT = sec; st.wait = 0; };
// 화면에서 그 단추가 있는 쪽: -1 왼쪽 ~ 1 오른쪽
const sideOf = (el: Element | null) => { if (!el) return 0; const r = el.getBoundingClientRect(); return Math.max(-1, Math.min(1, ((r.left + r.width / 2) / window.innerWidth - 0.5) * 2)); };
function toss(what: Toss, el: Element | null) { Brew.toss(what, sideOf(el)); again(M.lengthOf('toss') + M.FIRE_AFTER); }
function pickDefault(s: Save, q: Spell) { const at = s.slots.indexOf(q.id); if (at >= 0) return at; const free = s.slots.indexOf(0); if (free >= 0) return free; const r = rival(s, q, q.id); return r ? r.i : 0; }
function leavePick() { st.pick = null; st.cap = ''; if (Brew.held) Brew.later(); }
const ACT: Record<string, (val: string, el: HTMLElement) => unknown> = {
  tab(val) { leavePick(); st.tab = val === 'mine' || st.where === 'run' ? 'mine' : 'make'; st.naming = false; st.name = ''; again(); },
  part(val) { st.part = val as PartKey; },
  group(val) { st.group = val; },
  preset(val, el) { const p = CR.PRESETS[+val]; if (!p) return; st.mix = { ...p, name: '' }; toss({ what: 'el', css: CR.PROPS[p.prop].css, id: p.prop }, el); },
  prop(val, el) { if (!has(CR.PROPS, val)) return; if (CR.PROPS[val].unlock) { st.note = CR.PROPS[val].name + ': ' + CR.PROPS[val].unlock; return; } mixOf().prop = val; toss({ what: 'el', css: CR.PROPS[val].css, id: val }, el); },
  form(val, el) { if (!has(CR.FORMS, val)) return; if (CR.FORMS[val].unlock) { st.note = CR.FORMS[val].name + ': ' + CR.FORMS[val].unlock; return; } mixOf().form = val; toss({ what: 'form', css: CR.PROPS[mixOf().prop].css, id: val }, el); },
  path(val, el) { mixOf().path = has(CR.CATS, val) ? val : null; toss(val ? { what: 'mat', css: CR.CATS[val].css, id: val } : { what: 'none', css: '#888888', id: '' }, el); },
  end(val, el) { mixOf().end = has(CR.CATS, val) ? val : null; toss(val ? { what: 'mat', css: CR.CATS[val].css, id: val } : { what: 'none', css: '#888888', id: '' }, el); },
  rename() {
    if (st.tab === 'mine' && st.naming) { const q = CR.find(save(), st.sel) as Spell | null; if (q) { q.name = CR.cleanName(st.name); saveShop(); } st.name = ''; }
    else if (st.tab === 'mine') { const q = CR.find(save(), st.sel) as Spell | null; st.name = q ? q.name : ''; }
    st.naming = !st.naming;
  },
  make() {
    const s = save(), r = CR.make(s, mixOf(), st.name); if (r.error) { st.note = r.error; return; }
    saveShop(); Journey.tell('make', r.spell.id); st.name = ''; st.naming = false; SFX.reset();
    st.pick = { id: r.spell.id, slot: pickDefault(s, r.spell), fresh: true }; st.sel = r.spell.id; st.cap = `${CR.nameOf(r.spell)}을(를) 만들었다`.replace('을(를)', eul(CR.nameOf(r.spell)));
    Brew.make(); const at = s.slots.indexOf(r.spell.id);
    // 빈 칸이 있어 규칙이 바로 끼웠으면, 떠오른 다음 그 칸으로 날아간다
    if (at >= 0) Brew.after(() => { flyTo(at); });
  },
  slot(val) { if (st.pick) st.pick.slot = Math.max(0, Math.min(CR.SLOTS - 1, +val)); },
  equip() {
    const p = st.pick; if (!p) return; const s = save(), was = s.slots.indexOf(p.id);
    if (was !== p.slot) { CR.equip(s, p.slot, p.id); saveShop(); SFX.select(); if (Brew.held || Brew.busy()) Brew.after(() => { flyTo(p.slot); }); }
    const fresh = p.fresh; st.pick = null; st.cap = ''; if (!Brew.busy() && Brew.held) flyTo(p.slot); st.tab = fresh ? 'make' : 'mine'; st.note = `${p.slot + 1}번 칸에 끼웠다`; again(1.2);
  },
  later() { const fresh = st.pick && st.pick.fresh; leavePick(); st.tab = fresh ? 'make' : 'mine'; if (fresh) st.note = '내 마법에 넣어 두었다'; again(0.6); },
  unslot() { const p = st.pick; if (!p) return; if (CR.unequip(save(), p.id)) saveShop(); const fresh = p.fresh; leavePick(); st.tab = fresh ? 'make' : 'mine'; st.note = '칸에서 뺐다. 마법은 내 마법에 남아 있다'; again(0.6); },
  swap() { const s = save(), q = CR.find(s, st.sel) as Spell | null; if (q) st.pick = { id: q.id, slot: pickDefault(s, q), fresh: false }; },
  sel(val) { st.sel = st.sel === +val ? st.sel : +val; st.naming = false; st.name = ''; again(); },
  filter(val) { st.filter = val; },
  ask(val) { st.ask = val; return true; },
  go() { st.ask = 'go'; return true; },
  forge(val) {
    const s = save(), r = CR.forge(s, st.sel, val); st.note = r.error || `${CR.nameOf(r.spell)}: ${CR.FORGE[val].name} 벼렸다`; if (r.error) return;
    saveShop(); SFX.reset(); st.cap = '벼리면 이렇게 달라진다'; Brew.forge(val); again(M.lengthOf('forge') + M.FIRE_AFTER);
  },
  unforge() { if (!CR.unforge(save(), st.sel)) return; saveShop(); st.note = '벼리는 데 쓴 재료를 모두 돌려받았다'; st.cap = ''; Brew.unforge(); again(M.lengthOf('unforge') + M.FIRE_AFTER); },
  remix() { const q = CR.find(save(), st.sel) as Spell | null; if (!q) return; st.mix = { prop: q.prop, form: q.form, path: q.path, end: q.end, forge: null, name: '' }; st.tab = 'make'; st.part = 'prop'; st.note = '부품을 담아 왔다. 바꾸고 만들면 새 마법이 된다'; again(); },
  drain() {
    if (st.ask !== 'drain') { st.ask = 'drain'; return true; }
    const back = CR.drain(save(), st.sel); st.sel = 0; saveShop(); st.note = '풀었다.' + (back && CR.listMats(back) ? ' 돌려받은 재료: ' + CR.listMats(back) : ' 재료가 들지 않은 마법이라 돌려받을 것이 없다'); again();
  },
  forget() { if (st.ask !== 'forget') { st.ask = 'forget'; return true; } if (CR.forget(save(), st.sel)) saveShop(); st.sel = 0; st.note = '잠긴 마법을 지웠다'; },
  skip() { if (Brew.skip()) { landFly(); again(0.05); } return 'still'; },
  close() { closeShop(); return 'gone'; }, walk() { walkRange(); return 'gone'; }, invade() { startCraftInvasion(); beginPlay(); return 'gone'; },
};
// 받침이 있으면 '을', 없으면 '를'
const eul = (t: string) => { const c = t.charCodeAt(t.length - 1); return /[가-힣]$/.test(t) ? ((c - 0xAC00) % 28 ? '을' : '를') : '을(를)'; };
function act(what: string, val: string, el: HTMLElement) {
  const f = ACT[what]; if (!f) return; st.note = ''; shop.note = ''; const r = f(val, el);
  if (r !== true) st.ask = ''; if (r === 'gone') return;
  if (!['make', 'forge', 'equip', 'skip'].includes(what)) SFX.select();
  if (r !== 'still') draw();
}

/* ---------------- 모션과 화면을 잇는다 ---------------- */
// 구슬이 미리 보기 창을 벗어나면, 화면 위의 조각이 이어받아 그 칸까지 날아간다
function flyTo(slot: number) {
  const side = sideOf(win && win.querySelector(`[data-slot="${slot}"]`) || $('tabs')); Brew.equip(side); (flyTo as any).slot = slot;
}
function startFly() {
  if (!win || !flyEl) return; const slot = (flyTo as any).slot as number, target = (win.querySelector(`[data-slot="${slot}"]`) || win.querySelector('[data-val="mine"]') || $('tabs')) as HTMLElement;
  const a = Brew.onScreen(window.innerWidth, window.innerHeight), r = target.getBoundingClientRect(), hole = $('hole').getBoundingClientRect(), r2 = shown();
  const x0 = Math.max(hole.left, Math.min(hole.right, a.x)), y0 = Math.max(hole.top, Math.min(hole.bottom, a.y));
  flyEl.style.cssText = `display:block;${r2 ? dot(r2.prop) : ''};--x0:${x0}px;--y0:${y0}px;--x1:${r.left + Math.min(r.width / 2, 40)}px;--y1:${r.top + r.height / 2}px`; flyEl.classList.remove('go'); void flyEl.offsetWidth; flyEl.classList.add('go'); flyT = M.SEQ.equip[1][1];
  target.classList.add('ws-hit'); window.setTimeout(() => target.classList.remove('ws-hit'), 500);
}
function landFly() { flyT = 0; if (flyEl) { flyEl.style.display = 'none'; flyEl.classList.remove('go'); } }
let wired = false;
function wire() {
  if (wired) return; wired = true;
  Brew.on('splash', () => { playThump(240, 0.07, 0.1); });
  Brew.on('boiled', () => { playThump(110, 0.2, 0.2); });
  Brew.on('risen', () => { K().bell(784, 0.07, 0); K().bell(1175, 0.07, 0.09); });
  Brew.on('out', () => { startFly(); });
  Brew.on('landed', () => { K().bell(1568, 0.05, 0); });
  Brew.on('strike', () => { playThump(620, 0.05, 0.22); K().bell(2093, 0.04, 0); });
}

/* 시험 사격: 구슬에서 허수아비로. 날아간 마법이 다 끝나면 잠시 쉬고 다시 쏜다 */
function shoot() {
  const r = shown(); if (!r || !CR.valid(r)) return; const p = CR.compile(r), far = p.form === 'erupt', t = Brew.targets()[far ? 3 : 0], ground = Brew.root.position.y;
  clearSpells(); if (!shop.field) standDummies();
  Brew.origin(v); to.set(t[0] + (far ? -1.3 : 0.35), ground + 0.75, t[1]); d.copy(to).sub(v).normalize();
  // 들판의 미리 보기는 마을을 부수지 않는다. 부수는 것은 훈련장의 일이다
  castCraft(shop.field ? { ...p, struct: 0 } : p, 1, v.clone(), d, to.clone().setY(ground));
  burst(pFire, v, 10, { speed: 2.2, life: 0.35, color: hexRGB(p.color), grav: 0 }); st.shots++;
}
/** 프레임마다 (본편의 stepShop이 부른다) */
function step(dt: number) {
  if (!win || st.where === 'run') return; Brew.frame(dt, crafts);
  if (flyT > 0 && (flyT -= dt) <= 0) landFly();
  if (st.quiet || !Brew.calm()) return;
  if (crafts.length && st.wait < 7) { st.wait += dt; return; }            // 앞의 것이 끝나기를 기다린다. 아주 오래가는 것은 7초에서 끊는다
  if ((st.fireT -= dt) <= 0) { shoot(); st.fireT = 1.3; st.wait = 0; }
}
/** 카메라 (본편의 shopView가 부른다) */
function view() {
  if (!win || st.where === 'run') return; const r = $('hole').getBoundingClientRect(); Brew.aim(r, window.innerWidth, window.innerHeight); wand.visible = false;
}

const CSS = `
#ws-win { position: fixed; inset: 0; z-index: 22; display: flex; align-items: center; justify-content: center; pointer-events: none; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); } #ws-win.hidden { display: none; }
#ws-in { pointer-events: auto; width: 100%; height: 100%; max-width: 1080px; max-height: 760px; display: grid; grid-template-rows: auto minmax(0, 1fr); box-shadow: 0 0 0 200vmax rgba(10,6,4,.66); image-rendering: pixelated; }
#ws-head { display: grid; grid-template: "title mats x" auto "tabs tabs tabs" auto / auto minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; padding: 0 0 6px; background: #774626; }
#ws-head h2 { grid-area: title; margin: 0; padding-left: 4px; font: 700 22px/26px JnTitle, sans-serif; color: #ffe2a0; white-space: nowrap; }
#ws-mats { grid-area: mats; display: flex; justify-content: flex-end; gap: 2px 7px; min-width: 0; overflow: hidden; } #ws-mats span { display: flex; align-items: center; gap: 3px; } #ws-mats b { font-size: 15px; line-height: 18px; color: #fff; }
#ws-x { grid-area: x; width: 46px; height: 44px; display: flex; align-items: center; justify-content: center; } #ws-x .px { width: 16px; height: 16px; }
#ws-tabs { grid-area: tabs; display: flex; gap: 4px; min-width: 0; } #ws-tabs button { flex: 1 1 0; min-width: 0; min-height: 44px; font-size: 18px; line-height: 22px; white-space: nowrap; color: #ecd2a0; } #ws-tabs button[aria-selected=true] { color: #3b1d0a; }
#ws-main { display: grid; min-height: 0; grid-template: "hole" minmax(84px, 22vh) "card" auto "pane" minmax(0, 1fr) "note" auto "foot" auto / minmax(0, 1fr); }
#ws-hole { grid-area: hole; position: relative; min-height: 0; box-shadow: inset 0 0 0 3px #1c0f0a, inset 0 0 0 6px #b97d47, inset 0 0 0 7.5px #1c0f0a; }
#ws-skip { position: absolute; inset: 0; width: 100%; height: 100%; cursor: pointer; } #ws-cap { position: absolute; left: 10px; bottom: 10px; max-width: calc(100% - 20px); margin: 0; padding: 2px 8px; font-size: 13px; line-height: 18px; color: #fff3d6; background: rgba(20,10,6,.72); pointer-events: none; } #ws-cap:empty { display: none; }
#ws-card, #ws-pane, #ws-note { color: #3b2110; -webkit-text-stroke: .35px; }
#ws-card { grid-area: card; min-width: 0; padding: 4px 8px 6px; } #ws-card-in { padding: 2px 6px 4px; }
#ws-pane { grid-area: pane; min-width: 0; min-height: 0; display: flex; flex-direction: column; padding: 0 8px 6px; }
#ws-note { grid-area: note; min-height: 0; } #ws-note:not(:empty) { padding: 2px 10px 6px; color: #8c2a1f; }
#ws-foot { grid-area: foot; display: flex; gap: 6px; padding: 8px 0 0; background: #774626; } #ws-win #ws-foot .jn-btn { flex: 1 1 0; min-width: 0; min-height: 46px; padding: 1px 6px; font-size: 17px; line-height: 19px; } #ws-win #ws-foot .ws-main-btn { flex: 2.2 1 0; } #ws-win #ws-foot .ws-slim { flex: .6 1 0; }
#ws-foot small { display: block; font-size: 12px; line-height: 14px; }
.ws-roll { flex: 1 1 0; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.ws-who { display: flex; align-items: center; gap: 10px; } .ws-who > div { flex: 1; min-width: 0; } .ws-who h4 { display: flex; align-items: center; gap: 8px; min-height: 30px; font-size: 18px; line-height: 22px; color: #3b1d0a; } .ws-who h4 span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-medal { position: relative; flex: none; display: inline-block; } #ws-win .hud-cv { position: absolute; left: 50%; top: 50%; image-rendering: pixelated; pointer-events: none; transform: none; } .ws-dot { flex: none; display: inline-block; width: 26px; height: 26px; border-radius: 50%; box-shadow: 0 0 0 1.5px #1c0f0a, inset 0 0 0 2px rgba(255,255,255,.35); } .ws-chip { flex: none; display: inline-block; width: 22px; height: 22px; box-shadow: 0 0 0 1.5px #1c0f0a; }
.ws-plus { flex: none; width: 24px; font: 700 22px/24px JnTitle, sans-serif; font-style: normal; text-align: center; }
#ws-win :is(.ws-link, .ws-opt, .ws-slot, .ws-cell, #ws-skip) { border: 0; } #ws-win .ws-link { flex: none; min-width: 44px; min-height: 44px; margin: -7px 0; padding: 0 2px; font: 13px/44px JnBody, sans-serif; color: #7a3f17; text-decoration: underline; -webkit-text-stroke: 0; } #ws-name { flex: 1; min-width: 0; width: 100%; height: 30px; padding: 0 6px; border: 1.5px solid #8a5a2e; border-radius: 0; background: #fff6dc; color: #2a170b; font: 16px/26px JnBody, sans-serif; }
.ws-tell { color: #5b3516; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; } .ws-tell em { font-style: normal; color: #8c2a1f; }
.ws-nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(50px, 1fr)); gap: 2px 6px; padding-top: 4px; } .ws-nums span { display: flex; flex-direction: column; min-width: 0; } .ws-nums small { font-size: 12px; line-height: 15px; color: #5b3516; } .ws-nums b { font-size: 18px; line-height: 21px; color: #3b1d0a; white-space: nowrap; }
.ws-nums i { margin-left: 3px; font-style: normal; font-size: 12px; } .ws-up { color: #2f6b22; } .ws-down { color: #a32018; } .ws-vs { padding-top: 2px; font-size: 13px; line-height: 17px; color: #5b3516; } .ws-vs b { color: #3b1d0a; } .ws-bare { padding: 10px 4px; color: #5b3516; }
.ws-parts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; padding-top: 2px; } #ws-win .ws-part { min-height: 62px; padding: 3px 2px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; } .ws-part b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; line-height: 17px; } .ws-part small { font-size: 12px; line-height: 13px; opacity: .85; } .ws-part .ws-dot, .ws-part .px, .ws-part .ws-medal { margin-bottom: 1px; } .ws-part .ws-dot { width: 22px; height: 22px; }
.ws-line { display: flex; align-items: baseline; gap: 8px; padding: 6px 2px 4px; } .ws-line h3 { flex: none; font-size: 17px; line-height: 21px; color: #3b1d0a; } .ws-line p { flex: 1; min-width: 0; font-size: 13px; line-height: 17px; color: #5b3516; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ws-filter { flex: none; display: flex; gap: 4px; padding: 2px 0 6px; overflow: auto hidden; scrollbar-width: none; } .ws-filter::-webkit-scrollbar { display: none; } #ws-win .ws-filter .jn-btn { flex: none; min-width: 58px; min-height: 44px; padding: 0 10px; font-size: 15px; white-space: nowrap; }
.ws-opts { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 5px; align-content: start; padding: 1px; } .ws-opts.wide { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); }
#ws-win .ws-opt { min-height: 50px; display: flex; align-items: center; gap: 7px; padding: 3px 7px; text-align: left; background: rgba(255,246,220,.62); box-shadow: inset 0 0 0 1.5px #b98b4c; } #ws-win .ws-opt.on { background: #fff3cd; box-shadow: inset 0 0 0 3px #c2571a; } .ws-opt.off { opacity: .55; } .ws-opt span { min-width: 0; display: flex; flex-direction: column; } .ws-opt b { font-size: 15px; line-height: 18px; color: #3b1d0a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ws-opt small { font: 12px/14px JnBody, sans-serif !important; color: #5b3516; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.ws-slots { display: grid; gap: 5px; align-content: start; padding: 1px; } #ws-win .ws-slot { min-height: 56px; display: flex; align-items: center; gap: 8px; padding: 3px 8px; text-align: left; background: rgba(255,246,220,.62); box-shadow: inset 0 0 0 1.5px #b98b4c; } #ws-win .ws-slot.on { background: #fff3cd; box-shadow: inset 0 0 0 3px #c2571a; } .ws-slot em { flex: none; width: 18px; font: 700 22px/24px JnTitle, sans-serif; font-style: normal; color: #3b1d0a; } .ws-slot span { min-width: 0; display: flex; flex-direction: column; } .ws-slot b { font-size: 17px; line-height: 20px; color: #3b1d0a; } .ws-slot small { font: 13px/16px JnBody, sans-serif !important; color: #5b3516; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.ws-hit { animation: ws-hit .45s; } @keyframes ws-hit { 30% { transform: scale(1.06); filter: brightness(1.5); } }
.ws-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr)); gap: 4px; padding: 1px; } #ws-win .ws-cell { position: relative; height: 56px; display: flex; align-items: center; justify-content: center; background: rgba(255,246,220,.5); box-shadow: inset 0 0 0 1.5px #b98b4c; } #ws-win .ws-cell.on { background: #fff3cd; box-shadow: inset 0 0 0 3px #c2571a; } .ws-cell.hole { opacity: .5; } .ws-cell em { position: absolute; right: 2px; bottom: 2px; min-width: 17px; font: 700 12px/17px JnTitle, sans-serif; font-style: normal; text-align: center; color: #ffe9b8; background: #1c0f0a; } .ws-cell.locked { background: rgba(60,40,30,.25); }
.ws-lock { flex: none; position: relative; width: 26px; height: 30px; display: inline-block; } .ws-lock::before { content: ''; position: absolute; left: 5px; top: 1px; width: 16px; height: 16px; border: 4px solid #5b3516; border-bottom: 0; border-radius: 8px 8px 0 0; box-sizing: border-box; } .ws-lock::after { content: ''; position: absolute; left: 1px; top: 13px; width: 24px; height: 16px; background: #5b3516; box-shadow: inset 0 0 0 1.5px #1c0f0a; }
.ws-forge { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; padding-top: 8px; } .ws-forge > div { min-height: 62px; padding: 4px 6px; display: flex; flex-direction: column; box-shadow: inset 0 0 0 1.5px #8a5a2e; background: rgba(255,246,220,.6); } .ws-forge b { font-size: 15px; line-height: 18px; color: #3b1d0a; } .ws-forge small { font: 12px/15px JnBody, sans-serif !important; color: #5b3516; } .ws-forge .off { opacity: .5; } .ws-forge .done { background: #fff3cd; box-shadow: inset 0 0 0 3px #c2571a; }
.ws-two { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding-top: 8px; } #ws-win .ws-two .jn-btn { min-height: 44px; padding: 1px 4px; font-size: 15px; line-height: 17px; }
#ws-fly { display: none; position: fixed; left: 0; top: 0; z-index: 24; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; box-shadow: 0 0 0 2px #fff6dc, 0 0 12px 4px rgba(255,220,140,.9); pointer-events: none; transform: translate(var(--x0), var(--y0)); } #ws-fly.go { animation: ws-fly .3s cubic-bezier(.5,0,.8,.6) forwards; } @keyframes ws-fly { to { transform: translate(var(--x1), var(--y1)) scale(.5); opacity: .6; } }
#ws-win[data-where=run] #ws-hole { display: none; } #ws-win[data-where=run] #ws-main { grid-template-rows: 0 auto minmax(0, 1fr) auto auto; }
@media (orientation: portrait) { #ws-in { max-width: 560px; max-height: 920px; } }
@media (max-width: 419px) { #ws-head h2 { font-size: 19px; } #ws-mats { gap: 2px 5px; } #ws-mats b { font-size: 14px; } }
@media (max-width: 419px) and (orientation: portrait) { .ws-nums i { display: block; margin: -2px 0 0; line-height: 13px; } }
@media (max-width: 359px) { #ws-head h2 { display: none; } #ws-head { grid-template: "mats x" auto "tabs tabs" auto / minmax(0, 1fr) auto; } #ws-mats { justify-content: space-around; } .ws-nums b { font-size: 16px; } #ws-win #ws-foot .jn-btn { font-size: 15px; line-height: 17px; } .ws-opts { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); } }
@media (max-height: 620px) and (orientation: portrait) { .ws-tell { -webkit-line-clamp: 2; } #ws-win .ws-part { min-height: 56px; } #ws-main { grid-template-rows: minmax(76px, 17vh) auto minmax(0, 1fr) auto auto; } .ws-vs, .ws-line p, [data-mode=pick] .ws-nums { display: none; } .ws-line { padding: 3px 2px 2px; } #ws-win .ws-slot { min-height: 50px; } .ws-filter { padding-bottom: 4px; } #ws-foot { padding-top: 6px; } }
@media (orientation: landscape) {
  #ws-head { grid-template: "title tabs mats x" auto / auto minmax(200px, 380px) minmax(0, 1fr) auto; }
  #ws-main { grid-template: "hole pane" minmax(0, 1fr) "card pane" auto "card note" auto "card foot" auto / minmax(240px, 44%) minmax(0, 1fr); }
  #ws-pane { padding-top: 6px; } #ws-foot { padding: 8px 0 0 8px; }
}
@media (orientation: landscape) and (max-height: 480px) { #ws-head h2 { font-size: 18px; } .ws-tell { -webkit-line-clamp: 2; } #ws-win .ws-part { min-height: 54px; } .ws-vs { display: none; } #ws-win .ws-opt { min-height: 46px; } #ws-win #ws-foot .jn-btn { min-height: 44px; } }
.big-text #ws-win .ws-opt small, .big-text #ws-win .ws-slot small, .big-text .ws-vs, .big-text #ws-cap { font-size: 15px !important; line-height: 18px !important; }
@media (prefers-reduced-motion: reduce) { .ws-hit, #ws-fly.go { animation: none; } }
`;
function makeWin() {
  if (win) return; Journey.skinOn(); const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  win = document.createElement('section'); win.id = 'ws-win'; win.className = 'hidden'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', '연금술 공방');
  win.innerHTML = '<div id="ws-in"><header id="ws-head"><h2>연금술 공방</h2><div id="ws-tabs" role="tablist" aria-label="공방"></div><div id="ws-mats"></div><button type="button" id="ws-x" data-do="close" aria-label="닫기"><i class="px px-x"></i></button></header>'
    + '<div id="ws-main"><div id="ws-hole"><button type="button" id="ws-skip" data-do="skip" aria-label="미리 보기. 누르면 모션을 건너뛴다"></button><p id="ws-cap"></p></div>'
    + '<div id="ws-card" class="ws-sheet"><div id="ws-card-in" class="ws-paper"></div></div><div id="ws-pane" class="ws-sheet"></div><p id="ws-note" class="ws-sheet" role="status"></p><footer id="ws-foot"></footer></div></div><i id="ws-fly" aria-hidden="true"></i>';
  document.body.appendChild(win); flyEl = document.getElementById('ws-fly');
  win.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button[data-do]') as HTMLButtonElement | null; if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true' && !['prop', 'form'].includes(b.dataset.do!)) return; act(b.dataset.do!, b.dataset.val || '', b); });
  win.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'ws-name') st.name = t.value; });
  win.addEventListener('keydown', (e) => { if ((e.target as HTMLElement).id === 'ws-name' && e.key === 'Enter') { e.preventDefault(); act('rename', '', e.target as HTMLElement); } });
  v = new THREE.Vector3(); d = new THREE.Vector3(); to = new THREE.Vector3();
}

/** 연다. 본편의 openShop이 세계를 준비한 다음 부른다 */
function show(where: Where) {
  if (!CR) CR = WorkshopRules; makeWin(); wire(); st.where = where; st.pick = null; st.ask = ''; st.note = ''; st.cap = ''; st.naming = false; st.name = '';
  st.tab = where === 'run' ? 'mine' : 'make';
  // 첫 안내가 만들기를 가르치는 중이면 본편이 shop.note에 귀띔을 적어 둔다
  if (shop.note) st.note = shop.note;
  win!.classList.remove('hidden');
  if (where !== 'run') {
    const at = where === 'field' ? FieldView.RANGE : RANGE, y = where === 'field' ? FieldRules.groundY(at.x, at.z) : 0;
    Brew.place({ x: at.x, y, z: at.z }, where === 'field', where === 'field' ? (x, z) => FieldRules.groundY(x, z) : undefined);
  }
  draw(); again(0.5); view();
}
function hide() { if (!win) return; win.classList.add('hidden'); landFly(); if (Brew.shown) { Brew.hide(); Brew.release(); } st.pick = null; }
/** 시험: 다른 부품 표로 화면을 그린다 */
function useRules(rules: unknown) { CR = rules || WorkshopRules; st.mix = null; st.part = 'prop'; st.group = 'all'; if (win && !win.classList.contains('hidden')) draw(); }

export default Object.defineProperty(Object.assign(st, { show, hide, step, view, draw, act, useRules, shoot }), 'win', { get: () => win }) as typeof st & { show: typeof show; hide: typeof hide; step: typeof step; view: typeof view; draw: typeof draw; act: typeof act; useRules: typeof useRules; shoot: typeof shoot; readonly win: HTMLElement | null };
