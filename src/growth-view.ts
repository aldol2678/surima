/* 마탑의 성장 창. 선택한 항목과 탭만 화면에 보관한다.
   성장·재료 변경은 본편과 체험에서 모두 같은 act를 거친다. */
import type { Growth as Character } from './growth-rules.ts';
import Icons from './growth-icons.ts';
import css from './growth-skin.ts';

const { icon } = Icons;
type Data = typeof import('./growth.json');
type Spell = Data['spells'][number];
type Item = Data['items'][number];
type Amounts = Record<string, number>;

const slots: Record<string, string> = { staff:'지팡이', offhand:'보조 손', robe:'로브', gloves:'장갑', boots:'장화', charm:'부적' };
const forms: Record<string, string> = { bolt:'탄', blade:'칼날', whirl:'회오리', erupt:'솟음', wall:'벽', shower:'비' };
const labels: Record<string, string> = {
  cost:'마력 절약', cast:'시전 단축', crit:'치명타 배율', reaction:'원소 반응', stagger:'자세 무너뜨리기', reach:'사거리',
  mastery:'원소 숙련', regen:'마력 회복', sense:'지형 감각', chain:'연쇄', armor:'방어력', debris:'잔해 지배', move:'이동 속도',
  tenacity:'강인함', haste:'블링크 가속', weather:'날씨 지배', onHitMana:'적중 마력 회복',
  'resist.fire':'불 방어', 'resist.water':'물 방어', 'resist.earth':'흙 방어', 'resist.wind':'바람 방어',
  'resist.lightning':'번개 방어', 'resist.ice':'얼음 방어'
};
const unit: Record<string, string> = { haste:'', mastery:'', weather:'', regen:'/초', sense:' m', onHitMana:'', crit:'배' };
const fmt = (x: number) => (+x.toFixed(2)).toLocaleString('ko-KR');
const esc = (x: unknown) => String(x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (act: string, id: string, text: string, disabled = false, extra = '') =>
  `<button type="button" data-do="${act}" data-val="${esc(id)}" ${extra}${disabled ? ' disabled' : ''}>${text}</button>`;
const pick = (act: string, id: string, text: string, chosen: boolean) => btn(act, id, text, false, `aria-pressed="${chosen}"`);
const row = (text: string, controls: string) => `<div class="gr-row"><div>${text}</div>${controls}</div>`;
const panel = (markup: string, cls = '') => `<section class="gr-panel ${cls}">${markup}</section>`;
const title = (name: string, sub: string) => `<h3>${name}</h3><small>${sub}</small>`;

let win: HTMLDialogElement | null = null;
function hide() {
  if (!win) return;
  win.close();
  win.remove();
  win = null;
}

function show(api: any, message = '', isError = false, first = 'growth') {
  hide();
  Journey.skinOn();
  const dlg = document.createElement('dialog');
  win = dlg;
  dlg.id = 'growth-win';
  dlg.setAttribute('aria-label', '마탑');
  const data: Data = api.data;
  const items = data.items;
  const spells = new Map(data.spells.map(s => [s.id,s]));
  const compact = window.matchMedia('(max-width: 700px), (max-height: 570px)');
  let query = '', circle = 0, detail = false, listTop = 0;
  const heading = (art: string, name: string, sub: string) =>
    `<div class="gr-head">${art}<div>${title(name,sub)}</div></div>`;
  const tile = (art: string, name: string, sub = '') =>
    `<span class="gr-tile">${art}<span>${name}${sub ? `<small>${sub}</small>` : ''}</span></span>`;
  const split = (list: string, body: string) =>
    `<div class="gr-pair">${panel(list,'gr-list')}${panel(btn('back','',icon('back',18)+'목록으로',false,'class="gr-back"') + body,'gr-detail')}</div>`;
  function points(g: Character) {
    const total = data.circles.slice(0,g.circle).reduce((n,c) => n+c.statPoints,0);
    const spent = Object.values(g.stats).reduce((a,b) => a+b,0);
    return { spent, left:total-spent };
  }
  const jobName = (id: string) => data.classes.find(c => c.id === id)?.name || data.branches.find(c => c.id === id)?.name;
  const activePath = (g: Character) => g.branch || g.job || '';
  let tab = first, slot = 'staff', filter = 'ready', spell = '', item = '', ask = '', technique = '';
  let job = '', branch = '', targetPath = '', preview = 6;
  function follow() {
    const g = api.state();
    job = g.job || data.classes[0].id;
    branch = g.branch || data.branches.find(b => b.class === job)?.id || '';
    technique = g.active || g.techniques[0] || data.techniques[0].id;
    item = spell = targetPath = '';
  }
  follow();

  function action(type: string, val: string, label: string, disabled = false, extra = '') {
    return btn(type, val, label, !api.editable() || disabled, `class="gr-gold" ${extra}`);
  }
  function promotion(g: Character) {
    const current = data.circles[g.circle - 1], next = data.circles[g.circle], xp = g.xp10 / 10;
    const progress = next ? Math.min(100, Math.max(0, 100 * (xp - current.xp) / (next.xp - current.xp))) : 100;
    const mastered = g.masters.includes(activePath(g));
    const name = jobName(activePath(g)) || '견습 마법사';
    let controls = '';
    if (next) {
      if (next.id === 6) {
        const options = data.branches.filter(b => b.class === g.job).map(b => `<option value="${b.id}"${targetPath === b.id ? ' selected' : ''}>${b.name}</option>`);
        if (!g.usedClass) options.push(`<option value="origin"${targetPath === 'origin' ? ' selected' : ''}>원소의 길</option>`);
        controls = `<select id="growth-target" aria-label="6서클 갈래">${options.join('')}</select>`;
      }
      controls += action('promote', '', `${next.id}서클 승급 시험`, xp < next.xp);
    } else if (!mastered) controls = action('master', '', '스승과 겨루기');
    const call = !next ? mastered ? '대마법을 익혔습니다.' : '스승을 이기면 이 길의 대마법을 배웁니다.'
      : xp >= next.xp ? '승급 시험을 볼 수 있습니다.' : `다음 시험까지 ${fmt(next.xp - xp)} XP`;
    const active = data.techniques.find(t => t.id === g.active);
    return panel(`<div class="gr-banner">${tower(g.circle)}
        <div><small>${name}</small><h2>${g.circle}서클</h2>
        <span>${fmt(xp)}${next ? ' / ' + fmt(next.xp) : ''} XP</span>
        <div class="gr-meter" role="progressbar" aria-label="서클 진행도" aria-valuenow="${Math.round(progress)}"><i style="width:${progress}%"></i></div></div>
      </div>
      <h3>${call}</h3><p>${next ? esc(next.test) : '마탑의 아홉 고리가 모두 빛납니다.'}</p>
      <div class="gr-options">${controls}</div>
      ${g.circle >= 3 && !g.job ? btn('tab','job','직업 고르기') : ''}
      <div class="gr-quick">
        ${btn('tab','tech',icon(active?.id || 'tech')+(active?.name || '특기 선택')+icon('next',14))}
        ${btn('tab','gear',icon('gear')+'장비 '+Object.keys(g.equipped).length+'/6'+icon('next',14))}
      </div>`,'gr-promotion');
  }

  function stats(g: Character) {
    const values = api.stats(), { spent, left } = points(g);
    const props = [['hp','체력','+8'], ['mana','마력','+6'], ['cast','시전 단축','+2%'], ['mastery','원소 숙련','+4']];
    return panel(row('<h3>스탯 배분</h3>',`<strong>남은 점수 ${left}</strong>`)
      + props.map(([key,name,step]) => {
        const value = g.stats[key];
        const more = (d: number) => btn('stat',key,d === 1 ? '+' : '−', !api.editable() || (d === 1 ? !left || value >= 8 : !value),
          `data-delta="${d}" aria-label="${name} 1점 ${d === 1 ? '배분' : '회수'}"`);
        const marks = Array.from({length:8},(_,i) => i < value ? '<i class="on"></i>' : '<i></i>').join('');
        return row(tile(icon(key,34),`${name} <strong>${fmt(values[key])}${key === 'cast' ? '%' : ''}</strong>`,`1점당 ${step}`),
          `<div class="gr-step">${more(-1)}<div><b>${value}</b><span> / 8</span><div class="gr-pips" aria-hidden="true">${marks}</div></div>${more(1)}</div>`);
      }).join('') + row('<small>승급마다 2점 획득<br>표시 수치는 장비 효과 포함</small>',btn('reset','','초기화',!spent || !api.editable())), 'gr-stats');
  }
  function growth(g: Character) {
    const levels = data.circles.map(c => `<option value="${c.id}"${preview === c.id ? ' selected' : ''}>${c.id}서클</option>`).join('');
    const demo = api.sandbox();
    return `<div class="gr-home">${promotion(g)}${stats(g)}
      ${panel(heading(icon('preview',36),demo ? '서클 체험 중' : '서클 체험','종료하면 성장과 공방은 복원되고 탐험과 의뢰 기록은 남습니다.') +
        `<div class="gr-options"><select id="growth-preview" aria-label="체험 서클">${levels}</select>
        ${action('preview','',demo ? '다시 체험' : '체험 시작')}</div>`, 'gr-try')}</div>`;
  }
  function techniqueTree(g: Character) {
    const list = data.techniques, selected = list.find(t => t.id === technique)!;
    const parent = list.find(t => t.id === selected.parent), known = g.techniques.includes(technique);
    const cell = (t: typeof selected) => {
      const status = g.active === t.id ? '적용 중' : g.techniques.includes(t.id) ? '습득' : t.circle + '서클 · 잠김';
      return pick('pick-tech',t.id,tile(icon(t.id,28),t.name,status),t.id === technique);
    };
    const tree = list.filter(t => !t.parent).map(t =>
      `<div class="gr-fork">${cell(t)}<svg aria-hidden="true" viewBox="0 0 24 100" preserveAspectRatio="none"><path d="M0 50H12V25H24M12 50V75H24" fill="none" stroke="#d6af6e" stroke-width="2"/></svg>${list.filter(u => u.parent === t.id).map(cell).join('')}</div>`).join('');
    const times: Amounts = {rime:3, spark:3, slipstream:2};
    const count = times[technique] ? ` (${g.progress[technique] || 0} / ${times[technique]})` : '';
    const locked = parent && !g.techniques.includes(parent.id);
    return split(title('특기 나무','왼쪽 특기를 배운 뒤 두 갈래가 열립니다. 한 번에 하나만 적용할 수 있습니다.') + tree,
      heading(icon(selected.id,58),selected.name,selected.circle + '서클 · ' + (g.active === technique ? '적용 중' : known ? '습득' : '잠김')) + `<p>${selected.effect}</p>` +
      (known ? action('tech',technique,g.active === technique ? '특기 해제' : '특기 적용') :
       `<h4>습득 조건</h4><p>${locked ? parent.name + ' 습득 후 ' : ''}${selected.learn}${count}</p>
        ${locked ? btn('pick-tech',parent.id,'선행 특기 · '+parent.name+icon('next',15)) : ''}`));
  }

  function professions(g: Character) {
    const profession = data.classes.find(c => c.id === job)!;
    const paths = data.branches.filter(b => b.class === job);
    const locked = profession.hidden && !g.originOpen;
    const choices = data.classes.map(c => pick('pick-job',c.id,tile(icon(c.element || 'origin',27),c.name,
      c.id === g.job ? '현재 직업' : c.hidden && !g.originOpen ? '숨은 직업' : c.circle + '서클'),job === c.id));
    const forks = paths.map(b => pick('pick-branch',b.id,tile(icon(b.element,29),b.name,
      b.id === g.branch ? '현재 갈래' : '6서클 · '+b.master),branch === b.id));
    const target = g.job === job && branch ? branch : job;
    const requirement = data.branches.find(b => b.id === target)?.circle || profession.circle;
    let status = '';
    if (locked) status = g.usedClass ? '직업 마법을 쓴 기록이 있어 원소의 길은 닫혔습니다.' : '직업 마법을 쓰지 않고 6서클에 오르면 열립니다.';
    else if (g.circle < requirement) status = `${requirement}서클부터 ${jobName(target)}로 전직할 수 있습니다.`;
    else if (target === activePath(g)) status = `현재 ${jobName(target)}의 길을 걷고 있습니다.`;
    else {
      const informed = g.job ? (g.passed.includes(target) ? '복귀 시험' : '변경 시험') : '전직';
      const next = target === job && g.circle >= 6 && paths.length ? g.lastBranch[job] || paths[0].id : '';
      status = action('job',target,`${jobName(target)} ${informed}`) + (next ? `<small>전직 후 갈래 · ${jobName(next)}</small>` : '');
    }
    return `<div class="gr-choices">${choices.join('')}</div>
      <div class="gr-branches">${forks.join('')}</div><div class="gr-path">${status}</div>`;
  }
  // 상세 정보와 시전이 같은 비용·시전 시간·재사용 규칙을 쓴다.
  function spellPanel(g: Character, s: Spell, ready: boolean) {
    const gear = s.access === 'item' && data.gear.find(i => i.element === s.elements[0]);
    const locked = [
      g.circle < s.circle && `${s.circle}서클 승급`,
      s.class && s.class !== g.job && `${jobName(s.class)} 전직`,
      s.branch && s.branch !== g.branch && `${jobName(s.branch)} 선택`,
      gear && g.awake !== gear.id && `${gear.name} 장착 후 깨우기`,
      s.circle === 9 && !g.masters.includes(s.branch || s.class || '') && '해당 스승에게 승리'
    ].filter(Boolean).join(' · ');
    const index = g.bookSlots.indexOf(s.id), info = api.spellInfo(s);
    const titleBar = heading(Icons.spell(s,60),s.name,`${s.circle}서클 · ${ready ? (index < 0 ? '사용 가능' : (index+1) + '번 칸 사용 중') : '잠김'}`);
    const effect = `<p>${esc(info.effect)}</p>` + (s.id === 's036' ? '' :
      `<dl class="gr-metrics"><div><dt>마력</dt><dd>${fmt(info.mana)}</dd></div>
       <div><dt>충전</dt><dd>${fmt(info.cast)}초</dd></div>
       <div><dt>재사용</dt><dd>${info.rest ? fmt(info.rest)+'초' : '즉시'}</dd></div></dl>`);
    if (!ready) return titleBar + effect + `<h4>필요한 조건</h4><p>${locked || '2서클 승급'}</p>` +
      (gear ? btn('to-item',gear.id,icon('gear') + gear.name + ' 보기') :
        s.class && tab !== 'job' ? btn('to-job',s.id,icon('job') + '직업 보기') : '');
    const craft = api.craftNames();
    const belt = g.bookSlots.map((id,i) => {
      const other = id && spells.get(id);
      const name = other ? other.name : craft[i] || '빈 칸';
      const text = `<b>${i+1}</b><span>${esc(name)}<small>${index === i ? '장착 중' : other ? '마법서' : craft[i] ? '공방' : '장착 가능'}</small></span>`;
      return btn('slot',s.id,text,!api.editable(),`data-slot="${i}" aria-pressed="${index === i}" aria-label="${i+1}번 칸 · ${esc(name)} · ${index === i ? '장착 중' : s.name+' 장착'}"`);
    }).join('');
    return titleBar + effect + `<h4>장착할 칸 선택</h4><div class="gr-belt">${belt}</div>` +
      (index >= 0 ? action('slot','',`${index+1}번 칸 해제`,false,`data-slot="${index}"`) + `<small>해제 후 · ${esc(craft[index] || '빈 칸')}</small>` :
        '<small>선택한 칸의 공방 마법은 해제하면 돌아옵니다.</small>');
  }

  const filters = [
    ['ready','사용 가능'], ['all','전체'], ['worn','장착 중'], ['basic','기본'],
    ['mix','조합'], ['jobs','직업'], ['item','장비'], ['weather','날씨']
  ];
  const normalize = (value: string) => value.normalize('NFC').replace(/\s/g,'').toLowerCase();
  const searchKeys = new Map(data.spells.map(s => [s.id,normalize([s.name, jobName(s.class || ''), jobName(s.branch || ''),
    forms[s.form], data.gear.find(i => i.element === s.elements[0])?.name].join(' '))]));
  function spellList(g: Character) {
    const ready = new Set<string>(api.available().map((s: Spell) => s.id));
    const word = normalize(query);
    const list = data.spells.filter(s => {
      if (tab === 'job') return s.class === job && (!s.branch || s.branch === branch);
      if ((circle && s.circle !== circle) || !searchKeys.get(s.id)!.includes(word)) return false;
      if (filter === 'ready') return ready.has(s.id);
      if (filter === 'worn') return g.bookSlots.includes(s.id);
      if (filter === 'jobs') return !!s.class;
      return filter === 'all' || s.access === filter;
    });
    if (!list.length) return panel(`<div class="gr-empty">${icon('book',48)}<h3>${filter === 'worn' && !word && !circle ? '장착한 마법서 주문이 없습니다.' : '조건에 맞는 마법이 없습니다.'}</h3>
      ${btn('clear-filter','','모든 마법 보기')}</div>`);
    const selected = list.find(s => s.id === spell) || list[0];
    const levels = data.circles.map(c => {
      const choices = list.filter(s => s.circle === c.id).map(s => {
        const index = g.bookSlots.indexOf(s.id);
        const mark = index >= 0 ? `<em>${index + 1}번</em>` :
          !ready.has(s.id) ? `<em class="gr-lock">${icon('lock',16)}<span>잠김</span></em>` : '';
        return pick('spell',s.id,tile(Icons.spell(s,29),s.name)+mark,selected.id === s.id);
      });
      return choices.length ? `<div class="gr-tier"><h4>${c.id}서클</h4><div>${choices.join('')}</div></div>` : '';
    }).join('');
    const head = tab === 'job' ? '직업 마법' : filters.find(([id]) => id === filter)![1];
    return split(row(`<h3>${head} · ${list.length}</h3>`,'<small>마법을 선택하세요</small>') + levels, spellPanel(g,selected,ready.has(selected.id)));
  }
  function spellBook(g: Character) {
    if (tab === 'job') return `<div class="gr-tools">${professions(g)}</div>`+spellList(g);
    const options = data.circles.map(c => `<option value="${c.id}"${c.id === circle ? ' selected' : ''}>${c.id}서클</option>`).join('');
    // 입력 중에는 목록만 바꾼다. 한글 조합과 모바일 키보드 포커스를 보존한다.
    return `<div class="gr-tools">
      <div class="gr-filters">${filters.map(([id,name]) => pick('filter',id,name,filter === id)).join('')}</div>
      <div class="gr-search"><label>${icon('search',22)}<input id="growth-search" aria-label="마법 검색" placeholder="마법·직업·장비" title="마법 이름, 직업, 장비 검색 (/)" value="${esc(query)}" maxlength="40" autocomplete="off" enterkeyhint="search"></label>
      ${btn('clear-query','',icon('close',16),false,`aria-label="검색어 지우기"${query ? '' : ' hidden'}`)}
      <select id="growth-circle" aria-label="마법 서클"><option value="0">모든 서클</option>${options}</select></div></div>
      <div id="growth-results">${spellList(g)}</div>`;
  }
  function bonuses(entry: Item, rank: number, next: boolean) {
    return Object.entries(entry.stats).map(([key,[base,step]]) => {
      const name = key === 'cost' && entry.form ? forms[entry.form] + ' ' + labels[key] : labels[key];
      const val = base + step * rank, suffix = unit[key] ?? '%';
      return row(name,`<strong>+${fmt(val)}${suffix}${next && step ? ' → ' + fmt(val + step) + suffix : ''}</strong>`);
    }).join('');
  }
  function forging(selected: Item, stage: number) {
    if (stage >= data.upgrades.length) return `<h4>${icon('check',18)} 최종 강화</h4>`;
    const price = api.quote(selected.id), mats = api.mats();
    const names: Record<string, string> = { stone:'석재', wood:'목재', tile:'기와', horn:'뿔' };
    const cost = Object.entries<number>(price?.pay || price?.need || data.upgrades[stage]).filter(([,n]) => n > 0)
      .map(([k,n]) => `<span>${names[k] || esc(k)} <strong class="${(mats[k] || 0) < n ? 'gr-short' : ''}">${mats[k] || 0} / ${n}</strong></span>`).join('');
    const button = ask === selected.id ? action('upgrade',selected.id,'재료를 내고 강화') + btn('cancel','','취소') :
      action('upgrade', selected.id, price?.pay ? `+${stage + 1} 강화` : '재료 부족', !price?.pay);
    return `<h4>강화 재료${price?.swap ? ' · 대체 포함' : ''}</h4><small>보유 / 필요</small>
      <div class="gr-mats">${cost}</div><div class="gr-options">${button}</div>`;
  }
  function gear(g: Character) {
    const choices = Object.entries(slots).map(([id,name]) => {
      const worn = items.find(i => i.id === g.equipped[id]);
      return pick('slot-type',id,tile(worn ? Icons.item(worn,28) : icon(id,28),name,worn?.name || '비어 있음'),slot === id);
    });
    const options = items.filter(i => i.slot === slot);
    const equipped = options.find(i => i.id === g.equipped[slot]);
    const selected = options.find(i => i.id === item) || equipped || options.find(i => i.id in g.gear) || options[0];
    const id = selected.id, stage = g.gear[id], owned = stage !== undefined, awake = g.awake === id;
    const magic = data.gear.find(i => i.id === id);
    const list = options.map(i => {
      const rank = g.gear[i.id];
      const label = rank === undefined ? '미획득' : (i === equipped ? g.awake === i.id ? '각성 중 · ' : '장착 중 · ' : '보유 · ') + '+' + rank;
      return pick('pick-item',i.id,tile(Icons.item(i,36),i.name,label),i === selected);
    }).join('');
    const wear = action('equip',id,selected === equipped ? '장착 해제' : g.circle < selected.circle ? selected.circle+'서클 필요' : '장착',g.circle < selected.circle);
    const wake = magic && selected === equipped ? action('awake',id,awake ? '속성 재우기' : '속성 깨우기') : '';
    const powers = magic && data.spells.filter(s => s.access === 'item' && s.elements.includes(magic.element));
    const compare = equipped && selected !== equipped ? `<div class="gr-compare">${tile(Icons.item(equipped,28),'장착 중 · '+equipped.name+' +'+g.gear[equipped.id])}
      ${bonuses(equipped,g.gear[equipped.id],false)}${equipped.passive ? `<small>${equipped.passive}</small>` : ''}</div>` : '';
    const body = heading(Icons.item(selected,58),selected.name + (owned ? ' +' + stage : ''),
        `${selected.circle}서클 · ${owned ? selected === equipped ? '장착 중' : '보유' : '미획득'}`) +
      bonuses(selected,stage || 0,owned && stage < data.upgrades.length) +
      (selected.passive ? `<p>${selected.passive}</p>` : '') +
      (owned ? `<div class="gr-options">${wear}${wake}</div>` : `<h4>획득 조건</h4><p>${esc(api.source(selected))}</p>`) +
      (powers ? `<h4>${awake ? '깨어난 마법' : '속성을 깨우면 열리는 마법'}</h4>
        <div class="gr-powers">${powers.map(s => btn('to-spell',s.id,Icons.spell(s,22)+s.name)).join('')}</div>
        <small>장비 한 개만 깨울 수 있습니다.</small>` : '') +
      compare + (owned ? forging(selected,stage) : '');
    return `<div class="gr-tools gr-choices">${choices.join('')}</div>` +
      split(row(`<h3>${slots[slot]}</h3>`,`<small>보유 ${options.filter(i => i.id in g.gear).length} / ${options.length}</small>`)
      + `<div class="gr-inventory">${list}</div>`,body);
  }

  const tabs: Record<string,string> = { growth:'성장', job:'직업', tech:'특기', book:'마법책', gear:'장비' };
  const pages: Record<string,(g: Character) => string> = { growth, job:spellBook, tech:techniqueTree, book:spellBook, gear };
  dlg.innerHTML = `<style>${css}</style><div class="gr-frame">
    <header><h2>마탑</h2><nav aria-label="마탑 메뉴"></nav>
      ${btn('close','',icon('close',24),false,'aria-label="마탑 닫기" title="닫기 (Esc)"')}</header>
    <div id="growth-bar"></div><div id="growth-pages"></div>
    <div id="growth-note" role="status"></div></div>`;
  const pagesNode = dlg.querySelector<HTMLElement>('#growth-pages')!;
  const bar = dlg.querySelector<HTMLElement>('#growth-bar')!;
  const note = dlg.querySelector<HTMLElement>('#growth-note')!;
  const search = () => dlg.querySelector<HTMLInputElement>('#growth-search');
  const focused = () => (document.activeElement as HTMLElement | null)?.dataset;
  function draw(top = false) {
    const active = focused(), pos = pagesNode.scrollTop;
    const offset = pagesNode.querySelector('.gr-detail')?.scrollTop || 0;
    const g: Character = api.state();
    dlg.querySelector('nav')!.innerHTML = Object.entries(tabs).map(([key,name]) =>
      pick('tab',key,icon(key,29)+`<span>${name}</span>`,tab === key)).join('');
    bar.innerHTML = api.sandbox() ? `<b>${icon('preview',21)}${g.circle}서클 체험 중</b><span>성장과 공방은 임시 저장</span>` + btn('restore','','체험 종료') : '';
    pagesNode.classList.toggle('gr-inspect',detail);
    pagesNode.innerHTML = pages[tab](g);
    pagesNode.scrollTop = top ? 0 : pos;
    if (!top && offset) pagesNode.querySelector('.gr-detail')?.scrollTo(0,offset);
    if (active?.do) {
      const same = [...dlg.querySelectorAll('button')].find(b => !b.disabled && b.dataset.do === active.do && b.dataset.val === active.val && b.dataset.delta === active.delta && b.dataset.slot === active.slot);
      same?.focus({preventScroll:true});
    }
  }
  function tell(message: string, error = false) {
    note.classList.toggle('gr-error',error);
    note.textContent = api.editable() ? message : '마을에서만 변경할 수 있습니다.';
  }
  function changePage(name: string) {
    tab = name;
    detail = false;
    draw(true);
  }
  function inspect() {
    if (!detail) listTop = pagesNode.scrollTop;
    detail = true;
    draw(compact.matches);
    if (compact.matches) pagesNode.querySelector<HTMLButtonElement>('.gr-back')?.focus({preventScroll:true});
    else {
      const body = pagesNode.querySelector('.gr-detail');
      body?.scrollTo(0,0);
      if (body && body.getBoundingClientRect().top > pagesNode.getBoundingClientRect().top + pagesNode.clientHeight * .5)
        body.scrollIntoView({ block:'start' });
    }
  }
  function back() {
    detail = false;
    pagesNode.classList.remove('gr-inspect');
    pagesNode.scrollTop = listTop;
    const chosen = pagesNode.querySelector<HTMLButtonElement>('.gr-list button[aria-pressed=true]');
    chosen?.focus({preventScroll:true});
    chosen?.scrollIntoView({block:'nearest'});
  }
  function updateSearch() {
    spell = ''; detail = false; ask = '';
    pagesNode.classList.remove('gr-inspect');
    pagesNode.querySelector<HTMLElement>('#growth-results')!.innerHTML = spellList(api.state());
    pagesNode.querySelector<HTMLButtonElement>('[data-do=clear-query]')!.hidden = !query;
    pagesNode.scrollTop = 0;
    tell('');
  }
  function resetSearch() { query = ''; circle = 0; spell = ''; filter = 'ready'; }
  function press(button: HTMLButtonElement) {
    const type = button.dataset.do!, val = button.dataset.val!;
    const confirm = ask;
    ask = '';
    tell('');
    switch (type) {
      case 'close': api.close(); return;
      case 'back': back(); return;
      case 'tab': spell = ''; changePage(val); return;
      case 'filter': filter = val; spell = ''; detail = false; draw(true); return;
      case 'clear-filter': resetSearch(); filter = 'all'; changePage('book'); return;
      case 'clear-query': search()!.value = query = ''; updateSearch(); search()!.focus(); return;
      case 'spell': spell = val; inspect(); return;
      case 'pick-tech': technique = val; inspect(); return;
      case 'pick-job':
        job = val; branch = api.state().lastBranch[job] || data.branches.find(b => b.class === job)?.id || '';
        spell = ''; changePage('job'); return;
      case 'pick-branch': branch = val; spell = ''; changePage('job'); return;
      case 'slot-type': slot = val; item = ''; changePage('gear'); return;
      case 'pick-item': item = val; inspect(); return;
      case 'to-item': slot = items.find(i => i.id === val)!.slot; item = val; changePage('gear'); inspect(); return;
      case 'to-spell': resetSearch(); filter = 'item'; spell = val; changePage('book'); inspect(); return;
      case 'to-job': {
        const s = spells.get(val)!;
        job = s.class!; branch = s.branch || data.branches.find(b => b.class === job)?.id || '';
        spell = val; changePage('job'); return;
      }
      case 'cancel': draw(); return;
      case 'upgrade': if (confirm !== val) { ask = val; draw(); return; } break;
    }
    const args = type === 'stat' ? { key:val, delta:Number(button.dataset.delta) } :
      type === 'slot' ? { id:val || null, slot:Number(button.dataset.slot) } :
      type === 'preview' ? preview : type === 'promote' ? dlg.querySelector<HTMLSelectElement>('#growth-target')?.value : val || undefined;
    const error = api.act(type,args);
    if (win !== dlg || (!error && ['promote','job','master'].includes(type))) return;
    if (!error && (type === 'preview' || type === 'restore')) {
      follow(); resetSearch(); detail = false; tab = 'growth';
    }
    if (!error && type === 'slot' && filter === 'worn' && !val) detail = false;
    draw(type === 'preview' || type === 'restore');
    const here = api.state();
    const messages: Record<string,string> = {
      reset:'스탯을 모두 회수했습니다.', slot:val ? `${spells.get(val)?.name} · ${Number(button.dataset.slot)+1}번 칸에 장착했습니다.` : '마법을 뺐습니다.',
      upgrade:'장비를 강화했습니다.', restore:'원래 캐릭터로 돌아왔습니다.', preview:`${here.circle}서클 체험을 시작했습니다.`,
      tech:here.active ? '특기를 적용했습니다.' : '특기를 해제했습니다.',
      equip:here.equipped[slot] ? '장비를 착용했습니다.' : '장비를 벗었습니다.',
      awake:here.awake ? '속성을 깨웠습니다. 장비 마법을 눌러 장착하세요.' : '속성을 재웠습니다.'
    };
    tell(error || messages[type] || '',!!error);
  }
  dlg.addEventListener('click', e => {
    const target = (e.target as Element).closest<HTMLButtonElement>('button[data-do]');
    if (target && !target.disabled) press(target);
  });
  dlg.addEventListener('input', e => {
    if (e.target === search()) { query = search()!.value; updateSearch(); }
  });
  dlg.addEventListener('change', e => {
    const target = e.target as HTMLSelectElement;
    if (target.id === 'growth-target') targetPath = target.value;
    if (target.id === 'growth-preview') preview = Number(target.value);
    if (target.id === 'growth-circle') { circle = Number(target.value); updateSearch(); }
  });
  dlg.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target as HTMLElement;
    if (el === search()) {
      if (e.key === 'Enter') { e.preventDefault(); el.blur(); pagesNode.querySelector<HTMLButtonElement>('[data-do=spell]')?.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); dlg.querySelector<HTMLButtonElement>('nav [aria-pressed=true]')!.focus(); }
      return;
    }
    if (el.tagName === 'SELECT') return;
    if (e.key === '/' && search() && !(compact.matches && detail)) { e.preventDefault(); search()!.focus(); }
    if (el.closest('nav') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const ids = Object.keys(tabs);
      const index = (ids.indexOf(tab) + (e.key === 'ArrowLeft' ? -1 : 1) + ids.length) % ids.length;
      press(dlg.querySelector<HTMLButtonElement>(`nav [data-val="${ids[index]}"]`)!);
      dlg.querySelector<HTMLButtonElement>('nav [aria-pressed=true]')!.focus();
    }
  });
  dlg.addEventListener('cancel', e => {
    e.preventDefault();
    if (detail && compact.matches) back(); else api.close();
  });
  draw(true);
  tell(message, isError);
  document.body.appendChild(dlg);
  dlg.showModal();
}

// 아홉 층의 빛은 들판 마탑과 같은 서클 값을 읽는다.
function tower(circle: number) {
  const levels = Array.from({length:9}, (_,i) => {
    const w = 32 - 1.95*i, lit = i < circle;
    return `<g transform="translate(155 ${161-13*i})">
      <path fill="#162342" stroke="#456186" d="M-${w} 0v-14h${2*w}V0z"/>
      <path fill="#34476a" d="M0 -14h${w}V0H0z"/>
      <path stroke="${lit ? '#ffdf90' : '#6582a1'}" stroke-width="2" d="M-${w+5} -2q${w+5} 7 ${2*w+10} 0"/>
      <path stroke="${lit ? '#fff2b5' : '#4a6488'}" stroke-width="4" d="M-10 -5v-5M0 -4v-6M10 -5v-5"/>
      <ellipse rx="${w+8}" ry="5" cy="-2" fill="none" stroke="${lit ? '#ffe19d' : '#879ec4'}" opacity="${lit ? '.94' : '.34'}"/>
    </g>`;
  }).join('');
  return `<svg viewBox="0 0 280 190" fill="none" aria-hidden="true">
    <defs><radialGradient id="gr-sky"><stop stop-color="#ffefb6"/><stop offset=".42" stop-color="#7ed9d8" stop-opacity=".57"/><stop offset="1" stop-color="#568ad0" stop-opacity="0"/></radialGradient></defs>
    <circle cx="155" cy="75" r="108" fill="url(#gr-sky)"/>
    <g stroke="#fcd98e"><circle cx="155" cy="93" r="74" opacity=".48"/>
    <circle cx="155" cy="93" r="68" stroke-dasharray="1 5" opacity=".8"/>
    <ellipse cx="155" cy="95" rx="115" ry="24" transform="rotate(-23 155 95)" opacity=".8"/></g>
    <path fill="#4e7697" d="M16 169l54-40 24 9 22-27 34 27 40-34 20 19 35-24 35 27v64H0z"/>
    <path fill="#294667" d="M0 184l47-42 28 13 32-33 19 21 53-15 28 19 30-26 43 27v42H0z"/>
    ${levels}
    <path d="M128 46l4-24 8 13 15-25 15 25 8-13 4 24-27 6z" stroke="#ecbf75" stroke-width="1.6" fill="#1a2c45"/>
    <path d="M155 15l7 15-7 13-7-13z" fill="#ffdc74"/><path d="M155 15v28l-7-13z" fill="#fff6c0"/>
    <path d="M0 178l50-23 34 11 37-16 47 12 31-10 20 4 40-23 21 6v51H0z" fill="#101d38"/>
    <path d="M94 55l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM221 64l2 8 7 2-7 2-2 8-2-8-7-2 7-2zM69 113l1 4 5 2-5 1-1 5-1-5-5-1 5-2z" fill="#ffeeb4"/>
    <g fill="#fff3cd">${[[46,84],[83,32],[105,92],[242,29],[226,114],[205,48],[68,70],[254,82],[117,14],[208,107]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.5"/>`).join('')}</g>
  </svg>`;
}

export default { show, hide };
