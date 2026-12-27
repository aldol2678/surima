/* 마탑의 성장 창. 선택한 항목과 탭만 화면에 보관한다.
   성장·재료 변경은 본편과 체험에서 모두 같은 act를 거친다. */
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
const split = (list: string, detail: string) => `<div class="gr-pair">${panel(list)}${panel(detail, 'gr-detail')}</div>`;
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
  const spellName = (id: string) => data.spells.find(s => s.id === id)?.name;
  const jobName = (id: string) => data.classes.find(c => c.id === id)?.name || data.branches.find(c => c.id === id)?.name;
  const activePath = (g: any) => g.branch || g.job;
  let tab = first, slot = 'staff', filter = 'ready', spell = '', item = '', ask = '', technique = '';
  let job = '', branch = '', preview = 6;
  function follow() {
    const g = api.state();
    job = g.job || data.classes[0].id;
    branch = g.branch || data.branches.find(b => b.class === job)?.id || '';
    technique = g.active || g.techniques[0] || data.techniques[0].id;
    item = spell = '';
  }
  follow();

  function action(type: string, val: string, label: string, disabled = false, extra = '') {
    return btn(type, val, label, !api.editable() || disabled, `class="gr-gold" ${extra}`);
  }
  function promotion(g: any) {
    const current = data.circles[g.circle - 1], next = data.circles[g.circle], xp = g.xp10 / 10;
    const progress = next ? Math.min(100, Math.max(0, 100 * (xp - current.xp) / (next.xp - current.xp))) : 100;
    const arch = data.branches.find(b => b.id === g.branch)?.master || data.classes.find(c => c.id === g.job)?.master;
    const mastered = g.masters.includes(activePath(g));
    const name = mastered ? arch : jobName(activePath(g));
    let controls = '';
    if (next) {
      if (next.id === 6) {
        const options = data.branches.filter(b => b.class === g.job).map(b => `<option value="${b.id}">${b.name}</option>`);
        if (!g.usedClass) options.push('<option value="origin">원소의 길</option>');
        controls = `<select id="growth-target" aria-label="6서클 갈래">${options.join('')}</select>`;
      }
      controls += action('promote', '', `${next.id}서클 승급 시험`, xp < next.xp);
    } else if (!mastered) controls = action('master', '', '스승과 겨루기');
    const call = !next ? mastered ? '대마법을 익혔습니다.' : '스승을 이기면 이 길의 대마법을 배웁니다.'
      : xp >= next.xp ? '승급 시험을 볼 수 있습니다.' : `다음 시험까지 ${fmt(next.xp - xp)} XP`;
    return panel(`<div class="gr-banner">${tower(g.circle)}<h2>${g.circle}서클</h2>
      <strong>${name || '견습 마법사'}</strong>
      <div>${fmt(xp)}${next ? ' / ' + fmt(next.xp) : ''} XP</div>
      <div class="gr-meter"><i style="width:${progress}%"></i></div></div>
      <h3>${call}</h3><p>${next ? esc(next.test) : '마탑의 아홉 고리가 모두 빛납니다.'}</p>
      <div class="gr-options">${controls}</div>
      ${g.circle >= 3 && !g.job ? btn('tab','job','직업 고르기') : ''}
      <small>${g.active ? '특기 · ' + data.techniques.find(t => t.id === g.active)?.name : '특기 미적용'}　장비 ${Object.values(g.equipped).filter(Boolean).length} / 6</small>`);
  }
  function stats(g: any) {
    const values = api.stats(), spent = Object.values<number>(g.stats).reduce((a,b) => a + b, 0);
    const left = data.circles.slice(0,g.circle).reduce((sum,c) => sum + c.statPoints, 0) - spent;
    const props = [['hp','체력','+8'], ['mana','마력','+6'], ['cast','시전 단축','+2%'], ['mastery','원소 숙련','+4']];
    return panel(row('<h3>스탯 배분</h3>',`<strong>남은 점수 ${left}</strong>`)
      + props.map(([key,name,step]) => {
        const value = g.stats[key];
        const more = (d: number) => btn('stat',key,d === 1 ? '+' : '−', !api.editable() || (d === 1 ? !left || value >= 8 : !value),
          `data-delta="${d}" aria-label="${name} 1점 ${d === 1 ? '배분' : '회수'}"`);
        return row(`${name} <strong>${fmt(values[key])}${key === 'cast' ? '%' : ''}</strong><small>1점당 ${step}</small>`,
          `<div class="gr-step">${more(-1)}<b>${value}</b>${more(1)}</div>`);
      }).join('') + row('<small>승급마다 2점 · 항목당 최대 8점<br>장비 효과 포함</small>',btn('reset','','초기화',!spent || !api.editable())));
  }
  function growth(g: any) {
    const levels = data.circles.map(c => `<option value="${c.id}"${preview === c.id ? ' selected' : ''}>${c.id}서클</option>`).join('');
    return `<div class="gr-pair">${promotion(g)}${stats(g)}</div>` +
      panel(`<div class="gr-preview">${title('서클 체험','성장과 공방은 체험 종료 시 복원됩니다. 탐험과 의뢰 기록은 남습니다.')}</div>
        <div class="gr-options"><select id="growth-preview" aria-label="체험 서클">${levels}</select>
        ${action('preview','',api.sandbox() ? '체험 다시 시작' : '체험 시작')}</div>`, 'gr-try');
  }
  function techniqueTree(g: any) {
    const list = data.techniques, selected = list.find(t => t.id === technique)!;
    const parent = list.find(t => t.id === selected.parent), known = g.techniques.includes(technique);
    const cell = (t: typeof selected) => pick('pick-tech',t.id,`${t.name}<small>${g.active === t.id ? '● 적용 중' : g.techniques.includes(t.id) ? '○ 습득' : t.circle + '서클 · 잠김'}</small>`,t.id === technique);
    const tree = list.filter(t => !t.parent).map(t => `<div class="gr-fork">${cell(t)}${list.filter(u => u.parent === t.id).map(cell).join('')}</div>`).join('');
    const times: Amounts = {rime:3, spark:3, slipstream:2};
    const count = times[technique] ? ` (${g.progress[technique] || 0} / ${times[technique]})` : '';
    return split(title('특기 나무','앞 특기를 익히고 두 갈래로 이어집니다. 한 번에 하나만 적용합니다.') + tree,
      title(selected.name,selected.circle + '서클') + `<p>${selected.effect}</p>` +
      (known ? action('tech',technique,g.active === technique ? '특기 해제' : '특기 적용') :
       `<strong>습득 조건</strong><p>${parent ? parent.name + ' 습득 후 ' : ''}${selected.learn}${count}</p>`));
  }

  function professions(g: any) {
    const profession = data.classes.find(c => c.id === job)!;
    const paths = data.branches.filter(b => b.class === job);
    const locked = profession.hidden && !g.originOpen;
    const choices = data.classes.map(c => pick('pick-job',c.id,c.name + (c.id === g.job ? '<small>현재 직업</small>' : ''),job === c.id));
    const forks = paths.map(b => pick('pick-branch',b.id,`${b.name}<small>${b.id === g.branch ? '현재 · ' : ''}${b.master}</small>`,branch === b.id));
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
    return `<div class="gr-options gr-classes">${choices.join('')}</div>
      <div class="gr-options">${forks.join('')}</div><div class="gr-path">${status}</div>`;
  }

  // 연계와 해금은 다르다. 본편 규칙이 허용한 주문만 네 칸에 올린다.
  function spellPanel(g: any, s: Spell, ready: boolean) {
    const gear = data.gear.find(i => i.element === s.elements[0]);
    const locked = [
      g.circle < s.circle && `${s.circle}서클 승급`,
      s.class && s.class !== g.job && `${jobName(s.class)} 전직`,
      s.branch && s.branch !== g.branch && `${jobName(s.branch)} 선택`,
      gear && g.awake !== gear.id && `${gear.name} 장착 후 깨우기`,
      s.circle === 9 && !g.masters.includes(s.branch || s.class) && '해당 스승에게 승리'
    ].filter(Boolean).join(' · ');
    const slot = g.bookSlots.indexOf(s.id);
    const titleBar = title(s.name,`${s.circle}서클 · ${ready ? (slot < 0 ? '사용 가능' : (slot+1) + '번 칸 사용 중') : '잠김'}`);
    const effect = `<p>${esc(api.description(s))}</p>`;
    if (!ready) return titleBar + effect + `<strong>필요한 조건</strong><p>${locked || '2서클 승급'}</p>`;
    return titleBar + effect + '<strong>끼울 마법 칸</strong>' +
      `<div class="gr-belt">` + g.bookSlots.map((id: string | null,i: number) => {
        const name = id ? spellName(id) : '공방';
        const text = (i+1) + '번<small>' + esc(name) + '</small>';
        return btn('slot',s.id,text,!api.editable(),`data-slot="${i}" aria-pressed="${slot === i}"`);
      }).join('') + '</div>' + (slot >= 0 ? action('slot','',`${slot + 1}번 칸 해제`,false,`data-slot="${slot}"`) : '<small>마법을 빼면 그 칸의 공방 마법을 다시 씁니다.</small>');
  }
  function spellBook(g: any) {
    const available: Spell[] = api.available(), ready = new Set(available.map(s => s.id));
    let options: string, list: Spell[];
    if (tab === 'job') {
      options = professions(g);
      list = data.spells.filter(s => s.class === job && (!s.branch || s.branch === branch));
    } else {
      const groups = {ready:'사용 가능', basic:'기본', mix:'조합', item:'장비', weather:'날씨'};
      options = '<div class="gr-options">' + Object.entries(groups).map(([id,name]) =>
        pick('filter',id,name + (id === 'ready' ? ' ' + available.length : ''),filter === id)).join('') + '</div>';
      list = filter === 'ready' ? available : data.spells.filter(s => s.access === filter);
    }
    if (!list.length) return options + panel('아직 사용할 수 있는 주문이 없습니다.');
    const selected = list.find(s => s.id === spell) || list.find(s => s.circle === g.circle && ready.has(s.id)) || list[0];
    const levels = data.circles.map(c => {
      const choices = list.filter(s => s.circle === c.id).map(s => {
        const index = g.bookSlots.indexOf(s.id);
        const mark = index >= 0 ? (index + 1) + '번 · ' : ready.has(s.id) ? '' : '잠김 · ';
        return pick('spell',s.id,`${mark}${s.name}`,selected.id === s.id);
      });
      return choices.length ? `<div class="gr-tier"><b>${c.id}</b><div class="gr-options">${choices.join('')}</div></div>` : '';
    }).join('');
    return options + split(title(tab === 'job' ? '직업 마법' : '마법책','서클별 마법을 눌러 효과를 확인하세요.') + levels,
      spellPanel(g,selected,ready.has(selected.id)));
  }

  function bonuses(entry: Item, rank: number, next: boolean) {
    return Object.entries(entry.stats).map(([key,[base,step]]) => {
      const name = key === 'cost' && entry.form ? forms[entry.form] + ' ' + labels[key] : labels[key];
      const val = base + step * rank, suffix = unit[key] ?? '%';
      return row(name,`<strong>+${fmt(val)}${suffix}${next && step ? ' → ' + fmt(val + step) + suffix : ''}</strong>`);
    }).join('');
  }
  function forging(g: any, selected: Item, stage: number) {
    if (stage >= data.upgrades.length) return '<strong>최종 강화</strong>';
    const price = api.quote(selected.id), mats = api.mats();
    const names: Record<string, string> = { stone:'석재', wood:'목재', tile:'기와', horn:'뿔' };
    const cost = Object.entries<number>(price?.pay || price?.need || data.upgrades[stage]).filter(([,n]) => n > 0)
      .map(([k,n]) => `${names[k] || esc(k)} ${mats[k] || 0}/${n}`).join(' · ');
    const button = ask === selected.id ? action('upgrade',selected.id,'재료를 내고 강화') + btn('cancel','','취소') :
      action('upgrade', selected.id, price?.pay ? `+${stage + 1} 강화` : '재료 부족', !price?.pay);
    return `<h4>강화 재료${price?.swap ? ' · 대체 포함' : ''}</h4><small>보유/필요　${cost}</small><div class="gr-options">${button}</div>`;
  }
  function gear(g: any) {
    const choices = Object.entries(slots).map(([id,name]) => pick('slot-type',id,`${name}<small>${items.find(i => i.id === g.equipped[id])?.name || '비어 있음'}</small>`,slot === id));
    const options = items.filter(i => i.slot === slot);
    const equipped = options.find(i => i.id === g.equipped[slot]);
    const selected = options.find(i => i.id === item) || equipped || options.find(i => i.id in g.gear) || options[0];
    const id = selected.id, stage = g.gear[id], owned = stage !== undefined, awake = g.awake === id;
    const magic = data.gear.find(i => i.id === id);
    const list = options.map(i => {
      const rank = g.gear[i.id];
      const label = rank === undefined ? '미획득' : (i === equipped ? '장착 중 · ' : '') + '+' + rank;
      return pick('pick-item',i.id,`${i.name}<small>${label}</small>`,i === selected);
    }).join('');
    const wear = action('equip',id,selected === equipped ? '장착 해제' : '장착',g.circle < selected.circle);
    const wake = magic && selected === equipped ? action('awake',id,awake ? '속성 재우기' : '속성 깨우기') : '';
    const spells = magic && data.spells.filter(s => s.access === 'item' && s.elements.includes(magic.element)).map(s => s.name);
    const detail = title(selected.name + (owned ? ' +' + stage : ''),`${selected.circle}서클 · ${owned ? selected === equipped ? '장착 중' : '보유' : '미획득'}`)
      + bonuses(selected,stage || 0,owned && stage < data.upgrades.length)
      + (selected.passive ? `<p>${selected.passive}</p>` : '')
      + (spells ? `<p>${awake ? '활성' : '깨우면 사용'} · ${spells.join(', ')}<small>장비 하나만 깨울 수 있습니다.</small></p>` : '')
      + (owned ? `<div class="gr-options">${wear}${wake}</div>` + forging(g,selected,stage) : `<p>획득 · ${esc(api.source(selected))}</p>`);
    const compare = equipped && selected !== equipped ? `<h4>장착 중 · ${equipped.name}</h4>` + bonuses(equipped,g.gear[equipped.id],false) : '';
    return `<div class="gr-options gr-classes">${choices.join('')}</div>` + split(`<h3>${slots[slot]}</h3><div class="gr-inventory">${list}</div>${compare}`,detail);
  }

  const tabs: Record<string,string> = { growth:'성장', job:'직업', tech:'특기', book:'마법책', gear:'장비' };
  const pages: Record<string,(g: any) => string> = { growth, job:spellBook, tech:techniqueTree, book:spellBook, gear };
  dlg.innerHTML = `<style>${css}</style><div class="gr-frame">
    <header><h2>✦ 마탑</h2><nav aria-label="마탑 메뉴"></nav>
      ${btn('close','','×',false,'aria-label="닫기"')}</header>
    <div id="growth-bar"></div><div id="growth-pages"></div>
    <div id="growth-note" role="status"></div></div>`;
  const pagesNode = dlg.querySelector<HTMLElement>('#growth-pages')!;
  const bar = dlg.querySelector<HTMLElement>('#growth-bar')!;
  const note = dlg.querySelector<HTMLElement>('#growth-note')!;
  function draw(top = false, detail = false) {
    const active = document.activeElement as HTMLButtonElement | null, pos = pagesNode.scrollTop;
    dlg.querySelector('nav')!.innerHTML = Object.entries(tabs).map(([key,name]) => pick('tab',key,name,tab === key)).join('');
    bar.innerHTML = api.sandbox() ? '<b>체험 중 · 성장과 공방은 임시 저장</b>' + btn('restore','','체험 종료') : '';
    pagesNode.innerHTML = pages[tab](api.state());
    pagesNode.scrollTop = top ? 0 : pos;
    if (active?.dataset.do) {
      const same = [...dlg.querySelectorAll('button')].find(b => !b.disabled && b.dataset.do === active.dataset.do && b.dataset.val === active.dataset.val && b.dataset.delta === active.dataset.delta && b.dataset.slot === active.dataset.slot);
      same?.focus({ preventScroll:true });
    }
    if (detail) pagesNode.querySelector('.gr-detail')?.scrollIntoView({block:'nearest'});
  }
  function tell(message: string, error = false) {
    note.classList.toggle('gr-error',error);
    note.textContent = api.editable() ? message : '마을에서만 변경할 수 있습니다.';
  }
  function press(button: HTMLButtonElement) {
    const type = button.dataset.do!, val = button.dataset.val!;
    const confirm = ask;
    ask = '';
    tell('');
    switch (type) {
      case 'close': api.close(); return;
      case 'tab': tab = val; spell = ''; draw(true); return;
      case 'filter': filter = val; spell = ''; draw(true); return;
      case 'spell': spell = val; draw(false,true); return;
      case 'pick-tech': technique = val; draw(false,true); return;
      case 'pick-job':
        job = val; branch = api.state().lastBranch[job] || data.branches.find(b => b.class === job)?.id || '';
        spell = ''; draw(true); return;
      case 'pick-branch': branch = val; spell = ''; draw(true); return;
      case 'slot-type': slot = val; item = ''; draw(true); return;
      case 'pick-item': item = val; draw(false,true); return;
      case 'cancel': draw(); return;
      case 'upgrade': if (confirm !== val) { ask = val; draw(false,true); return; } break;
    }
    const args = type === 'stat' ? { key:val, delta:Number(button.dataset.delta) } :
      type === 'slot' ? { id:val || null, slot:Number(button.dataset.slot) } :
      type === 'preview' ? preview : type === 'promote' ? dlg.querySelector<HTMLSelectElement>('#growth-target')?.value : val || undefined;
    const error = api.act(type,args);
    if (win !== dlg) return;
    if (!error && ['preview','restore','job','promote','master'].includes(type)) follow();
    draw();
    const messages: Record<string,string> = {
      reset:'스탯을 모두 회수했습니다.', slot:val ? '마법을 끼웠습니다.' : '마법을 뺐습니다.',
      upgrade:'장비를 강화했습니다.', restore:'원래 캐릭터로 돌아왔습니다.', preview:'체험 캐릭터로 바꿨습니다.'
    };
    tell(error || messages[type] || '',!!error);
  }
  dlg.addEventListener('click', e => {
    const target = (e.target as Element).closest<HTMLButtonElement>('button[data-do]');
    if (target && !target.disabled) press(target);
  });
  dlg.addEventListener('change', e => {
    const target = e.target as HTMLSelectElement;
    if (target.id === 'growth-preview') preview = Number(target.value);
  });
  dlg.addEventListener('keydown', e => { e.stopPropagation(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); api.close(); });
  draw(true);
  tell(message, isError);
  document.body.appendChild(dlg);
  dlg.showModal();
}

function tower(circle: number) {
  const rings = Array.from({length:9}, (_,i) =>
    `<ellipse cy="${150 - i*11}" rx="${31-i*2}" ry="3" fill="#162035" stroke="${i < circle ? '#ffd98b' : '#55667e'}" stroke-width="2"/>`);
  return `<svg viewBox="100 0 235 175" aria-hidden="true" fill="none" stroke="#e8b96a">
    <circle cx="215" cy="84" r="74" opacity=".45"/><circle cx="215" cy="84" r="68" stroke-dasharray="2 6" opacity=".55"/>
    <ellipse cx="215" cy="84" rx="110" ry="32" transform="rotate(-22 215 84)" opacity=".6"/>
    <path fill="#ffdf99" stroke="none" d="M151 22l2 6 5 2-5 2-2 6-2-6-5-2 5-2ZM293 77l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z"/>
    <g transform="translate(215 0)"><path d="M-8 59 -29 162H29L8 59Z" fill="#304261" stroke="none"/>
    ${rings.join('')}
    <path fill="#152b44" d="M-11 67 -24 39 -8 54 0 43 8 54 24 39 11 67Z"/>
    <path fill="#ffedb8" d="M0 15 7 31 0 44 -7 31Z"/></g>
    <path fill="#182234" stroke="none" d="M100 175 143 144 166 153 208 155 257 168 294 148 335 162V175Z"/>
  </svg>`;
}

const css = `
#growth-win {
  --gold:#ffdb8a; --jade:#92e5cd; --line:#46546b; --dim:#bacbe0;
  padding:0; width:min(900px,96vw); height:min(690px,95vh); height:min(690px,95dvh);
  max-width:calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 8px);
  max-height:calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 8px);
  box-sizing:border-box; border:3px solid #bd9151; color:#fff2d5; background:#101829;
  box-shadow:0 0 0 3px #291811, inset 0 0 0 3px #3b2b25, 0 10px 30px #0008;
  font:15px/1.4 JnBody,sans-serif; word-break:keep-all; overflow-wrap:anywhere; text-align:left;
}
#growth-win::backdrop { background:rgba(4,8,17,.72) }
#growth-win * { box-sizing:border-box; min-width:0 }
.gr-frame { height:100%; display:flex; flex-direction:column; padding:5px; background:radial-gradient(ellipse at left top,#29465e,transparent 70%) }
#growth-win header,#growth-win nav,.gr-row,.gr-step,.gr-options,.gr-path,.gr-try,#growth-bar { display:flex; align-items:center; gap:7px }
#growth-win header { padding:6px; border-bottom:2px solid #ab7641; background:linear-gradient(#87522e,#542e21) }
#growth-win h2,#growth-win h3,#growth-win h4,#growth-win p { margin:0 }
#growth-win h2,#growth-win h3,#growth-win h4,#growth-win strong,#growth-win b { font:700 17px/1.4 JnTitle,sans-serif; color:var(--gold) }
#growth-win h2 { font-size:23px; margin-inline:10px }
#growth-win h4 { margin:12px 0 4px; font-size:15px }
#growth-win strong { color:var(--jade); font-size:15px }
#growth-win small { display:block; font:14px/1.4 JnBody,sans-serif; color:var(--dim) }
#growth-win p { margin:8px 0 12px }
#growth-win nav { flex:1 }
#growth-win button,#growth-win select {
  font:700 15px/1.3 JnTitle,sans-serif; color:#fff1cb; border:2px solid #4f627b;
  background:linear-gradient(#304767,#22344b); border-radius:3px; cursor:pointer;
  min-width:44px; min-height:44px; padding:5px 10px; touch-action:manipulation;
  box-shadow:inset 0 1px #ffffff18,0 2px #0d1522; -webkit-tap-highlight-color:transparent
}
#growth-win select { background:#19263b; font-size:16px }
#growth-win header button { flex:1; background:#49291a; border-color:#ae7747; padding-inline:2px }
#growth-win header button[data-do=close] { flex:0 0 44px; font:24px/1 sans-serif }
#growth-win button[aria-pressed=true],#growth-win button.gr-gold {
  color:#391f13; border-color:#f9d486; background:linear-gradient(#ffe4a4,#dfa248); box-shadow:0 2px #7c461e
}
#growth-win button[aria-pressed=true] small { color:#63350e }
#growth-win button:disabled { color:#9faec1; background:#202b3d; border-color:#354359; cursor:default; box-shadow:none }
#growth-win button:enabled:hover { border-color:var(--gold) }
#growth-win button:enabled:active { transform:translateY(1px) }
#growth-win :focus-visible { outline:2px solid var(--jade); outline-offset:2px }
#growth-pages { flex:1; overflow:auto; overscroll-behavior:contain; scrollbar-color:#92764f #111b2e; padding:16px }
#growth-bar,#growth-note { padding:6px 16px; text-align:center; background:#1a3a42; color:var(--jade); justify-content:space-between }
#growth-note.gr-error { color:#ffcdab; background:#5b2521 }
#growth-bar:empty,#growth-note:empty { display:none }
.gr-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-items:start }
.gr-panel { padding:16px; background:linear-gradient(110deg,#202e46,#172238); border:1px solid #6f705f; box-shadow:inset 0 0 0 3px #101a2b }
.gr-detail { position:sticky; top:0; border-color:#c09b60 }
.gr-row { justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--line) }
.gr-row:last-child { border-bottom:0 }
.gr-step { flex-shrink:0 }
.gr-step b { min-width:21px; text-align:center }
#growth-win .gr-step button { font:20px sans-serif }
.gr-options { margin:10px 0; flex-wrap:wrap }
.gr-options:first-child { margin-top:0 }
.gr-options:empty { display:none }
.gr-options button,.gr-options select { flex:1 0 auto }
#growth-win .gr-classes button { flex:1 0 14%; padding-inline:3px }
.gr-path { margin:10px 0; color:var(--jade); flex-wrap:wrap }
.gr-try { margin-top:14px; justify-content:space-between; gap:12px }
.gr-try .gr-options { flex-wrap:nowrap; flex-shrink:0; margin:0 }
.gr-banner { position:relative; isolation:isolate; margin:-12px -12px 14px; padding:18px 12px; line-height:1.8; background:radial-gradient(circle at 80% 42%,#427680,#1d3652 40%,#151f35) }
.gr-banner svg { position:absolute; width:48%; height:100%; right:0; bottom:0; z-index:-1 }
#growth-win .gr-banner h2 { font-size:26px; margin:0 }
.gr-meter { margin-top:9px; width:55%; height:11px; padding:2px; background:#070f1d; border:1px solid #59617b }
.gr-meter i { display:block; height:100%; background:var(--gold) }
.gr-tier { display:flex; gap:9px; align-items:start; margin-top:9px }
.gr-tier .gr-options { margin:0; flex:1 }
#growth-win .gr-tier b { min-width:27px; line-height:25px; border:1px solid #b69459; border-radius:50%; text-align:center; margin-top:8px }
.gr-fork { position:relative; display:grid; grid-template-columns:1fr 1fr; gap:7px 22px; margin-top:12px }
.gr-fork button:first-child { grid-row:span 2; align-self:center }
.gr-fork::before { content:''; position:absolute; height:50%; width:10px; left:50%; top:25%; border-left:1px solid #cea765; border-block:1px solid #cea765 }
.gr-fork::after { content:''; position:absolute; top:50%; left:calc(50% - 11px); width:11px; height:1px; background:#cea765 }
.gr-inventory,.gr-belt { display:grid; gap:6px; grid-template-columns:1fr 1fr; margin-top:12px }
.gr-belt { grid-template-columns:repeat(4,1fr); margin:7px 0 }
#growth-win .gr-belt button { padding-inline:2px; align-self:stretch }
.big-text #growth-win,.big-text #growth-win small { font-size:17px }
@media(max-width:770px) {
  #growth-win header h2 { display:none }
  #growth-win header,#growth-win nav { gap:4px }
  #growth-pages { padding:8px }
  #growth-win .gr-classes button { flex-basis:30% }
  .gr-pair { gap:8px }
  .gr-panel { padding:12px }
  .gr-banner { margin:-8px -8px 10px }
  .gr-try { flex-wrap:wrap }
  .gr-try .gr-options { width:100% }
}
@media(max-width:640px) {
  #growth-win { width:calc(100vw - 8px); height:calc(100% - 8px) }
  .gr-pair { grid-template-columns:1fr }
  .gr-detail { position:static }
  #growth-win nav button { font-size:14px; padding:2px 0 }
  .gr-try .gr-options { flex-wrap:wrap }
  #growth-win header { padding:3px }
  .gr-row { padding:5px 0 }
  #growth-bar { padding:4px 10px }
  #growth-win #growth-bar b { font-size:14px }
}
@media(max-width:360px) {
  #growth-win nav button { font-size:12px }
  #growth-win .gr-inventory button { padding-inline:4px }
  .gr-frame { padding:3px }
}
@media(max-height:480px) {
  #growth-win { height:calc(100% - 8px) }
  #growth-pages,#growth-win header,#growth-bar { padding-block:3px }
  .gr-detail { position:static }
}
`;
export default { show, hide };
