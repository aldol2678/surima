/* 마탑과 장비·거래 창이 대화상자와 키보드 이동을 공유한다.
   화면을 여는 시점에 역할이 정해진다. 마탑 안에서만 탭을 전환한다. */
import type { Growth as Character } from './growth-rules.ts';
import Icons from './growth-icons.ts';
import Tower from './mage-tower-rules.ts';
import css from './growth-skin.ts';
import Equipment from './equipment-view.ts';

const { icon } = Icons;
type Data = typeof import('./growth.json');
type Spell = Data['spells'][number];
type Amounts = Record<string, number>;

const forms: Record<string, string> = { bolt:'탄', blade:'칼날', whirl:'회오리', erupt:'솟음', wall:'벽', shower:'비' };
const fmt = (x: number) => x.toLocaleString('ko-KR',{maximumFractionDigits:4});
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

function show(api: any, message = '', isError = false, first = 'growth', focusId = '') {
  hide();
  Journey.skinOn();
  const dlg = document.createElement('dialog');
  win = dlg;
  dlg.id = 'growth-win';
  const place = first === 'gear' || first === 'merchant' || first === 'smith' ? first : null;
  const name = place ? Equipment.titles[place] : '마탑';
  dlg.setAttribute('aria-label', name);
  if (place) dlg.dataset.place = place;
  const data: Data = api.data;
  const groups = [...new Set(data.attributes.map(a => a.group))];
  let group = groups[0];
  const spells = new Map(data.spells.map(s => [s.id,s]));
  const compact = window.matchMedia('(max-width: 700px), (max-height: 570px)');
  let query = '', circle = 0, detail = false, listTop = 0;
  const heading = (art: string, name: string, sub: string) =>
    `<div class="gr-head">${art}<div>${title(name,sub)}</div></div>`;
  const tile = (art: string, name: string, sub = '') =>
    `<span class="gr-tile">${art}<span>${name}${sub ? `<small>${sub}</small>` : ''}</span></span>`;
  const split = (list: string, body: string) =>
    `<div class="gr-pair">${panel(list,'gr-list')}${panel(btn('back','',icon('back',18)+'목록으로',false,'class="gr-back"') + body,'gr-detail')}</div>`;
  const jobName = (id: string) => data.classes.find(c => c.id === id)?.name || data.branches.find(c => c.id === id)?.name;
  const activePath = (g: Character) => g.branch || g.job || '';
  let tab = first, filter = 'ready', spell = '', technique = '';
  let job = '', branch = '', targetPath = '', preview = 6;
  const gear = Equipment.create(api, { btn, split, inspect, draw, tell, list: () => {
    detail = false;
    draw(true);
  } }, place);
  function follow() {
    gear.reset();
    const g = api.state();
    job = g.job || data.classes[0].id;
    branch = g.branch || data.branches.find(b => b.class === job)?.id || '';
    technique = g.active || g.techniques[0] || data.techniques[0].id;
    spell = targetPath = '';
    group = groups[0];
  }
  follow();
  let lesson = first==='lesson' ? Tower.roomAt(FieldView.towerLevel(),focusId) : undefined;
  if (first==='lesson') {
    tab = 'book';
    filter = 'all';
    const g: Character = api.state();
    spell = data.spells.find(s=>s.circle===lesson?.level && s.class===g.job && s.branch===g.branch)?.id || '';
  }
  if (first === 'job') {
    const fork = data.branches.find(b => b.id === focusId);
    if (fork || data.classes.some(c => c.id === focusId)) {
      job = fork?.class || focusId;
      branch = fork?.id || api.state().lastBranch[job] || data.branches.find(b => b.class === job)?.id || '';
    }
  }
  if (place === 'gear' && focusId && api.eq.data.items.some((i: {id:string}) => i.id === focusId)) {
    gear.reset(focusId);
    detail = true;
  }
  if (first === 'book' && spells.has(focusId)) {
    filter = spells.get(focusId)!.access === 'item' ? 'item' : 'all';
    spell = focusId;
    detail = true;
  }

  function action(type: string, val: string, label: string, disabled = false, extra = '') {
    return btn(type, val, label, !(type==='slot' ? api.bookEditable() : api.editable()) || disabled, `class="gr-gold" ${extra}`);
  }
  function promotion(g: Character) {
    const next = data.circles[g.circle];
    const lv = api.level();
    const progress = lv.next === null ? 100 : 100 * (lv.xp - lv.start) / (lv.next - lv.start);
    const fraction = lv.next === null ? '최고 레벨' : `${fmt(lv.xp - lv.start)} / ${fmt(lv.next - lv.start)} XP`;
    const ready = lv.required !== null && lv.level >= lv.required;
    const mastered = g.masters.includes(activePath(g));
    const name = jobName(activePath(g)) || '견습 마법사';
    let controls = '';
    if (next) {
      if (next.id === 6) {
        const options = data.branches.filter(b => b.class === g.job).map(b => `<option value="${b.id}"${targetPath === b.id ? ' selected' : ''}>${b.name}</option>`);
        if (!g.usedClass) options.push(`<option value="origin"${targetPath === 'origin' ? ' selected' : ''}>원소의 길</option>`);
        controls = `<select id="growth-target" aria-label="6서클 갈래">${options.join('')}</select>`;
      }
      controls += action('promote', '', `${next.id}서클 승급 시험`, !ready);
    } else if (!mastered) controls = action('master', '', '스승과 겨루기');
    const active = data.techniques.find(t => t.id === g.active);
    const prompt=next?.id===6 && ['frost-mage','flame-mage'].includes(g.job || '') ?
      '선택한 갈래의 대여 주문으로 전직 시험을 봅니다. 직업 마법을 쓰지 않았다면 원소의 길도 선택할 수 있어요.' : next?.test;
    const exam = next ? row(`<h3>${next.id}서클 승급</h3>`, ready ? '<strong>시험 가능</strong>' : `<b>${icon('lock',17)} Lv.${lv.required} 필요</b>`) +
      `<p>${esc(prompt)}</p><small>통과 보상 · ${esc(next.unlocks)}</small>` :
      title('마탑의 아홉 고리',mastered ? '대마법을 익혔습니다.' : '스승을 이기면 이 길의 대마법을 배웁니다.');
    // 마법책의 실제 서클을 따라간다. 레벨이 높아도 시험에 합격하기 전에는 열리지 않는다.
    const gates = [['s009','번개'],['s020','낙뢰'],['s030','소나기'],['s036','가르기'],['s121','날씨']].map(([id,label]) => {
      const s = spells.get(id)!;
      const open = g.circle >= s.circle;
      const status = `${s.name} · ${s.circle}서클 · ${open ? '사용 가능' : '잠김'}`;
      return btn('gate',id,`<span>${Icons.spell(s,29)}${icon(open ? 'check' : 'lock',14)}</span>${label}<small>${s.circle}서클</small>`,
        false,`class="${open ? 'gr-open' : ''}" title="${status}" aria-label="${status} · 마법책 보기"`);
    }).join('');
    return panel(`<div class="gr-banner">${tower(g.circle)}
        <div><small>${name}</small><h2>Lv.${lv.level}</h2>
        <span>${fraction}</span>
        <div class="gr-meter" role="progressbar" aria-label="레벨 경험치" aria-valuenow="${Math.round(progress)}" aria-valuetext="${fraction}"><i style="width:${progress}%"></i></div></div>
        <b>${g.circle}서클</b>
      </div>
      <div class="gr-exam">${exam}</div>
      <div class="gr-options">${controls}</div>
      ${g.circle >= 3 && !g.job ? btn('tab','job','직업 고르기') : ''}
      ${!api.sandbox() ? btn('to-preview','',icon('preview')+'장비와 마법 미리 체험하기',false,'class="gr-demo-link"') : ''}
      <h4>주요 마법 해금</h4>
      <div class="gr-gates">${gates}</div>
      <div class="gr-quick">
        ${btn('tab','tech',icon(active?.id || 'tech')+(active?.name || '특기 선택')+icon('next',14))}
        ${btn('to-stats','',icon('stats')+'스탯 '+lv.left+'점'+icon('next',14))}
      </div>`,'gr-promotion');
  }

  function stats(g: Character) {
    const values = api.stats(), { spent, left } = api.level();
    const extra = api.eq.bonus(g,api.level().level);
    const categories = groups.map(name => {
      const used = data.attributes.filter(a => a.group === name).reduce((n,a) => n + g.stats[a.key],0);
      return pick('group',name,`${name}<small>${used}점</small>`,group === name);
    }).join('');
    const rows = data.attributes.filter(a => a.group === group).map(a => {
      const {key,name,unit,cap,step,desc} = a;
      const value = g.stats[key];
      const more = (d: number) => btn('stat',key,d === 1 ? '+' : '−', !api.editable() || (d === 1 ? !left || value >= cap : !value),
        `data-delta="${d}" aria-label="${name} 1점 ${d === 1 ? '배분' : '회수'}"`);
      const marks = Array.from({length:cap},(_,i) => i < value ? '<i class="on"></i>' : '<i></i>').join('');
      const equipment = extra[key] ? ` · 장비 +${fmt(Math.min(extra[key],(cap-value)*step))}${unit}` : '';
      return `<div class="gr-stat">
        ${tile(icon(a.icon,30),`${name} <strong>${fmt(values[key])}${unit}</strong>`,`1점당 +${fmt(step)}${unit}${equipment}`)}
        <div class="gr-step">${more(-1)}<div><b>${value}</b><span> / ${cap}</span><div class="gr-pips" aria-hidden="true">${marks}</div></div>${more(1)}</div>
        <small>${esc(desc)}</small>
      </div>`;
    }).join('');
    return panel(row('<h3>스탯 배분</h3>',`<strong>남은 점수 ${left}</strong>`)
      + `<div class="gr-groups" role="group" aria-label="스탯 분류">${categories}</div>` + rows
      + row(`<small>레벨당 1점 · 총 ${spent + left}점<br>마을에서 무료로 재배분할 수 있어요.</small>`,btn('reset','','전체 회수',!spent || !api.editable())), 'gr-stats');
  }
  function growth(g: Character) {
    const circles = data.circles.map(c => `<option value="${c.id}"${preview === c.id ? ' selected' : ''}>${c.id}서클</option>`).join('');
    const demo = api.sandbox();
    const trial = ffMode ? '' : panel(heading(icon('preview',32),demo ? '서클 체험 중' : '서클 체험',
      '9서클에서 깃든 장비를 장착·각성하면 주문 두 개가 열려요.') +
      '<small>체험 종료 시 성장·장비·골드·공방은 복원되고 탐험·의뢰는 남아요.</small>' +
      `<div class="gr-options"><select id="growth-preview" aria-label="체험 서클">${circles}</select>
      ${action('preview','',demo ? '다시 체험' : '체험 시작')}</div>`, 'gr-try');
    return `<div class="gr-home"><div class="gr-rank">${promotion(g)}<button type="button" data-rune-lab style="width:100%;min-height:42px">✧ 마법 연구실</button>${trial}</div>${stats(g)}</div>`;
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
  const trainingBadge = '<span class="gr-training-badge">강화 가능</span>';
  const manaChange = (now: number, next: number) => `마력 ${fmt(now)} → ${fmt(next)}`;
  // 상세 정보와 시전이 같은 비용·시전 시간·재사용 규칙을 쓴다.
  function spellPanel(g: Character, s: Spell, ready: boolean, nextMana?: number) {
    const item = s.access === 'item' && data.gear.find(i => i.element === s.elements[0]);
    const teacher = s.access === 'mentor' && !g.learned.includes(s.id) && Tower.firstRoom(s.class || '');
    const locked = [
      teacher && ('마탑 '+Math.max(teacher.level,s.circle)+'~9층 '+teacher.name+' · 스승 '+Tower.mentors[teacher.theme].name+'에게 배우기'),
      item && gear.spellLock(g,item.id,s),
      g.circle < s.circle && `${s.circle}서클 승급`,
      s.class && s.class !== g.job && `${jobName(s.class)} 전직`,
      s.branch && s.branch !== g.branch && `${jobName(s.branch)} 선택`,
      s.circle === 9 && !g.masters.includes(s.branch || s.class || '') && '해당 스승에게 승리'
    ].filter(Boolean).join(' · ');
    const index = g.bookSlots.indexOf(s.id), info = api.spellInfo(s);
    const titleBar = heading(Icons.spell(s,60),s.name,`${s.circle}서클 · ${ready ? (index < 0 ? '사용 가능' : (index+1) + '번 칸 사용 중') : '잠김'}`);
    const effect = `<p>${esc(info.effect)}</p>` + (s.id === 's036' ? '' :
      `<dl class="gr-metrics"><div><dt>마력</dt><dd>${fmt(info.mana)}</dd></div>
       <div><dt>충전</dt><dd>${fmt(info.cast)}초</dd></div>
       <div><dt>재사용</dt><dd>${info.rest ? fmt(info.rest)+'초' : '즉시'}</dd></div></dl>`);
    if (!ready) return titleBar + effect + `<h4>필요한 조건</h4><p>${locked || '2서클 승급'}</p>` +
      (item ? btn('gear-jump',item.id,icon('gear') + item.name + ' 보기') : '') +
      (s.class && tab !== 'job' ? btn('to-job',s.id,icon('job') + '직업 보기') : '');
    const training = nextMana === undefined ? '' : `<div class="gr-training">
      <div>${trainingBadge} <strong>${manaChange(info.mana,nextMana)}</strong></div>
      <small>공통 스탯 · 모든 주문과 블링크에 적용</small>
      ${action('stat','cost',`마력 절약 1점 배분 · 남은 ${api.level().left}점`,false,'data-delta="1" data-training')}
    </div>`;
    const craft = api.craftNames();
    const belt = g.bookSlots.map((id,i) => {
      const other = id && spells.get(id);
      const name = other ? other.name : craft[i] || '빈 칸';
      const text = `<b>${i+1}</b><span>${esc(name)}<small>${index === i ? '장착 중' : other ? '마법서' : craft[i] ? '공방' : '장착 가능'}</small></span>`;
      return btn('slot',s.id,text,!api.bookEditable(),`data-slot="${i}" aria-pressed="${index === i}" aria-label="${i+1}번 칸 · ${esc(name)} · ${index === i ? '장착 중' : s.name+' 장착'}"`);
    }).join('');
    return titleBar + effect + training + `<h4>장착할 칸 선택</h4><div class="gr-belt">${belt}</div>` +
      (index >= 0 ? action('slot','',`${index+1}번 칸 해제`,false,`data-slot="${index}"`) + `<small>해제 후 · ${esc(craft[index] || '빈 칸')}</small>` :
        '<small>선택한 칸의 공방 마법은 해제하면 돌아옵니다.</small>');
  }

  const filters = [
    ['ready','사용 가능'], ['all','전체'], ['worn','장착 중'], ['basic','기본'],
    ['mix','조합'], ['jobs','직업'], ['item','장비'], ['locked','잠김'], ['weather','날씨']
  ];
  const normalize = (value: string) => value.normalize('NFC').replace(/\s/g,'').toLowerCase();
  const searchKeys = new Map(data.spells.map(s => [s.id,normalize([s.name, jobName(s.class || ''), jobName(s.branch || ''),
    forms[s.form], s.access === 'item' ? data.gear.find(i => i.element === s.elements[0])?.name : ''].join(' '))]));
  function spellList(g: Character) {
    const ready = new Set<string>(api.available().map((s: Spell) => s.id));
    const word = normalize(query);
    const list = data.spells.filter(s => {
      if (tab === 'job') return s.class === job && (!s.branch || s.branch === branch);
      // 겹고리·대마법은 공통 주문이 없어 수업실에서 모든 직업의 같은 서클 주문을 비교한다.
      if (lesson) return Tower.inLesson(lesson,s);
      if ((circle && s.circle !== circle) || !searchKeys.get(s.id)!.includes(word)) return false;
      if (filter === 'ready') return ready.has(s.id);
      if (filter === 'locked') return !ready.has(s.id);
      if (filter === 'worn') return g.bookSlots.includes(s.id);
      if (filter === 'jobs') return !!s.class;
      return filter === 'all' || s.access === filter;
    });
    if (!list.length) return panel(`<div class="gr-empty">${icon('book',48)}<h3>${filter === 'worn' && !word && !circle ? '장착한 마법서 주문이 없습니다.' : '조건에 맞는 마법이 없습니다.'}</h3>
      ${btn('clear-filter','','모든 마법 보기')}</div>`);
    const selected = list.find(s => s.id === spell) || list[0];
    const training: Map<string,number> | undefined = lesson ? api.training() : undefined;
    const levels = data.circles.map(c => {
      const choices = list.filter(s => s.circle === c.id).map(s => {
        const index = g.bookSlots.indexOf(s.id);
        const mark = index >= 0 ? `<em>${index + 1}번</em>` :
          !ready.has(s.id) ? `<em class="gr-lock">${icon('lock',16)}<span>잠김</span></em>` : '';
        const next = training?.get(s.id);
        const label = next === undefined ? s.name : s.name+' '+trainingBadge;
        const cost = next === undefined ? '' : manaChange(api.spellInfo(s).mana,next);
        return pick('spell',s.id,tile(Icons.spell(s,29),label,cost)+mark,selected.id === s.id);
      });
      return choices.length ? `<div class="gr-tier"><h4>${c.id}서클</h4><div>${choices.join('')}</div></div>` : '';
    }).join('');
    const head = lesson ? lesson.level+'서클 수업' : tab === 'job' ? '직업 마법' : filters.find(([id]) => id === filter)![1];
    return split(row(`<h3>${head} · ${list.length}</h3>`,'<small>주문 선택</small>') + levels,
      spellPanel(g,selected,ready.has(selected.id),training?.get(selected.id)));
  }
  function spellBook(g: Character) {
    if (tab === 'job') return `<div class="gr-tools">${professions(g)}</div>`+spellList(g);
    if (lesson) return `<div class="gr-tools">${row(
      heading(icon(lesson.icon,34),lesson.name,lesson.job ? lesson.title : Tower.floors[lesson.level-1].title),
      btn('clear-filter','','모든 마법 보기'))}</div>`+spellList(g);
    const options = data.circles.map(c => `<option value="${c.id}"${c.id === circle ? ' selected' : ''}>${c.id}서클</option>`).join('');
    // 입력 중에는 목록만 바꾼다. 한글 조합과 모바일 키보드 포커스를 보존한다.
    return `<div class="gr-tools">
      <div class="gr-filters">${filters.map(([id,name]) => pick('filter',id,name,filter === id)).join('')}</div>
      <div class="gr-search"><label>${icon('search',22)}<input id="growth-search" aria-label="마법 검색" placeholder="마법·직업 검색" title="마법 이름, 직업, 형태 검색 (/)" value="${esc(query)}" maxlength="40" autocomplete="off" enterkeyhint="search"></label>
      ${btn('clear-query','',icon('close',16),false,`aria-label="검색어 지우기"${query ? '' : ' hidden'}`)}
      <select id="growth-circle" aria-label="마법 서클"><option value="0">모든 서클</option>${options}</select></div></div>
      <div id="growth-results">${spellList(g)}</div>`;
  }
  const tabs: Record<string,string> = { growth:'성장', job:'직업', tech:'특기', book:'마법책' };
  const pages: Record<string,(g: Character) => string> = { growth, job:spellBook, tech:techniqueTree, book:spellBook };
  dlg.innerHTML = `<style>${css}${place ? Equipment.css : ''}</style>${place ? Equipment.sprite : ''}<div class="gr-frame">
    <header>${place ? gear.header() : '<h2>마탑</h2><nav aria-label="마탑 메뉴"></nav>'}
      ${btn('close','',icon('close',24),false,`aria-label="${name} 닫기" title="닫기 (Esc)"`)}</header>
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
    if (place) dlg.querySelector('#eq-wallet')!.textContent = g.gold.toLocaleString('ko-KR')+' 골드';
    else dlg.querySelector('nav')!.innerHTML = Object.entries(tabs).map(([key,name]) =>
      pick('tab',key,icon(key,29)+`<span>${name}</span>`,tab === key)).join('');
    bar.innerHTML = api.sandbox() ? `<b>${icon('preview',21)}${g.circle}서클 체험 중</b><span>${ffMode ? '이 체험의 진행은 저장되지 않아요.' : '성장·장비·골드·공방은 임시 저장'}</span>` + btn('restore','','체험 종료') : '';
    pagesNode.classList.toggle('gr-inspect',detail);
    pagesNode.innerHTML = place ? gear.page(g) : pages[tab](g);
    pagesNode.scrollTop = top ? 0 : pos;
    if (!top && offset) pagesNode.querySelector('.gr-detail')?.scrollTo(0,offset);
    if (active?.do) {
      const same = [...dlg.querySelectorAll('button')].find(b => !b.disabled && b.dataset.do === active.do && b.dataset.val === active.val && b.dataset.delta === active.delta && b.dataset.slot === active.slot);
      same?.focus({preventScroll:true});
    }
  }
  function tell(message: string, error = false) {
    note.classList.toggle('gr-error',error);
    note.textContent = api.editable() ? message : api.bookEditable() ? message || '체험 중에는 필드에서도 마법 칸을 바꿀 수 있습니다.' : '마을에서만 변경할 수 있습니다.';
  }
  function changePage(name: string) {
    if (place || !Object.hasOwn(tabs,name)) return;
    lesson = undefined;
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
    const chosen = pagesNode.querySelector<HTMLButtonElement>(place ?
      '[data-do=eq-item][aria-pressed=true]' : '.gr-list button[aria-pressed=true]');
    chosen?.focus({preventScroll:true});
    chosen?.scrollIntoView({block:'nearest'});
  }
  function updateSearch() {
    spell = ''; detail = false;
    pagesNode.classList.remove('gr-inspect');
    pagesNode.querySelector<HTMLElement>('#growth-results')!.innerHTML = spellList(api.state());
    pagesNode.querySelector<HTMLButtonElement>('[data-do=clear-query]')!.hidden = !query;
    pagesNode.scrollTop = 0;
    tell('');
  }
  function resetSearch() { lesson = undefined; query = ''; circle = 0; spell = ''; filter = 'ready'; }
  function press(button: HTMLButtonElement) {
    const type = button.dataset.do!, val = button.dataset.val!;
    tell('');
    if (type==='restore' && ffMode) { location.replace(location.pathname); return; }
    if (type.startsWith('eq-')) { if (place) gear.press(type,val); return; }
    if (place && !['back','close','restore'].includes(type)) return;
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
      case 'to-preview':
        pagesNode.querySelector('.gr-try')?.scrollIntoView({block:'center'});
        dlg.querySelector<HTMLSelectElement>('#growth-preview')?.focus({preventScroll:true}); return;
      case 'to-stats':
        pagesNode.querySelector<HTMLButtonElement>('.gr-groups button[aria-pressed=true]')?.focus({preventScroll:true});
        pagesNode.querySelector('.gr-stats')?.scrollIntoView({block:'start'}); return;
      case 'group': group = val; draw(); return;
      case 'gear-jump': api.open('gear',val); return;
      case 'gate':
        resetSearch(); filter = spells.get(val)!.access === 'item' ? 'item' : 'all'; circle = spells.get(val)!.circle; spell = val;
        changePage('book'); inspect(); return;
      case 'to-job': {
        const s = spells.get(val)!;
        job = s.class!; branch = s.branch || data.branches.find(b => b.class === job)?.id || '';
        spell = val; changePage('job'); return;
      }
    }
    if (!['stat','slot','preview','promote','restore','job','master','tech','reset'].includes(type)) return;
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
      stat:button.hasAttribute('data-training') ? `마력 절약에 1점을 배분했어요. 현재 절약률 ${fmt(api.stats().cost)}%` : '',
      reset:'스탯을 모두 회수했습니다.', slot:val ? `${spells.get(val)?.name} · ${Number(button.dataset.slot)+1}번 칸에 장착했습니다.` : '마법을 뺐습니다.',
      restore:'원래 캐릭터로 돌아왔습니다.', preview:`${here.circle}서클 체험을 시작했습니다.`,
      tech:here.active ? '특기를 적용했습니다.' : '특기를 해제했습니다.',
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
    if (place) { gear.select(target); return; }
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
    if (place && gear.cancel()) { draw(true); return; }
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
