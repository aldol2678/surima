/* 마탑의 작은 시험장. 시험 중인 표적·대여 주문·체력은 이 창의 지역 상태다.
 * 본편에 알리는 것은 마지막 통과 여부뿐이다. */
type Data = typeof import('./growth.json');
let exit: ((pass: boolean) => void) | null = null;
const cancel = () => exit?.(false);

const backdrop = `<defs>
  <linearGradient id="gt-sky" x2="0" y2="1"><stop stop-color="#101933"/><stop offset=".8" stop-color="#496987"/></linearGradient>
  <radialGradient id="gt-light"><stop stop-color="#ffefac" stop-opacity=".44"/><stop offset="1" stop-color="#ffefac" stop-opacity="0"/></radialGradient>
  <pattern id="gt-stars" width="119" height="77" patternUnits="userSpaceOnUse"><path d="M23 19h2v2h-2zM91 61h2v2h-2zM60 48h1v1h-1z" fill="#c2e3ff"/></pattern>
  <g id="gt-pillar" stroke="#111d32" stroke-width="2"><path d="M-18 0v-150h36V0Z" fill="#657793"/><path d="M6 0v-150H18V0Z" fill="#384a68"/>
    <path fill="#899db2" d="M-24 -148v-15h48v15zM-24 0v-13h48V0Z"/><path fill="#e2b465" d="M-20 -144v9h40v-9zM-21 -21v9h42v-9z"/></g>
  <g id="gt-target" stroke="#191d30" stroke-width="3"><path stroke="#a1794f" stroke-width="9" d="M0 0v-56M-25 -36h50"/>
    <path fill="#aed3d0" d="M-17 -39h34l-5 26h-24Z"/><circle cy="-55" r="14" fill="#edbd79"/>
    <path fill="#67373a" d="M-14 -59h28v7h-28z"/><path stroke="#fff2ac" d="M-8 -55h4m8 0h4"/></g>
  <g id="gt-mage" stroke="#111b34" stroke-width="3"><path fill="#457999" d="M-10 -46L-26 -4h52L10 -46Z"/>
    <path fill="#a4e5ca" d="M-16 -37h32l-4 8h-24z"/><path fill="#17263e" d="M-17 -65h34v20h-34z"/>
    <path stroke="#ffed9d" d="M-6 -54h5m8 0h5"/><path fill="#4e81ac" d="M-30 -61l13 -9 9 -19 18 -10 -1 11 12 18 10 9Z"/>
    <path stroke="#ffce7c" d="M-15 -72h34M26 -1l10 -60"/><path fill="#aaffff" d="M28 -69l9 -14 9 14 -9 12Z"/></g>
  <g id="gt-door" stroke="#b0cde0" stroke-width="4"><path fill="#17243f" d="M-47 0v-98l47 -38 47 38V0Z"/>
    <path fill="none" d="M-34 -4v-87l34 -28 34 28V-4M0 0v-118"/><path fill="currentColor" d="M0 -96l18 27 -18 27 -18 -27Z"/></g>
  </defs>
  <rect width="600" height="252" fill="url(#gt-sky)"/><rect width="600" height="170" fill="url(#gt-stars)"/>
  <circle cx="300" cy="86" r="118" fill="url(#gt-light)"/><g stroke="#eac985" stroke-opacity=".6" fill="none">
    <circle cx="300" cy="86" r="52"/><circle cx="300" cy="86" r="59" stroke-dasharray="4 8"/>
    <path d="M300 16l70 70 -70 70 -70 -70Z"/></g>
  <path fill="#2f4a69" d="M0 173L107 99 150 129 200 84 340 177 420 123 460 132 535 79 600 158V208H0Z"/>
  <path fill="#182f4c" d="M0 120L75 164 151 134 306 190 388 147 432 164 600 107V201H0Z"/>
  <g fill="#213550" stroke="#6687a0"><path d="M0 181H600V252H0Z"/><path d="M0 198H600M0 222H600M180 181L66 252M420 181L534 252M300 181V252"/></g>
  <ellipse cx="300" cy="213" rx="225" ry="25" stroke="#87aec4" stroke-width="2" fill="none"/>
  <g fill="#101e33"><path d="M0 0H116L43 52V192H0ZM600 0H484L557 52V192H600Z"/></g>
  <g stroke="#d7b26d" fill="none" stroke-width="3"><path d="M17 188V48L89 0M583 188V48L511 0"/></g>`;
const at = (name: string, x: number, y = 214, extra = '') =>
  `<use href="#gt-${name}" transform="translate(${x} ${y})" ${extra}/>`;
const label = (x: number, y: number, text: string, color = '#ffdf92') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="24" font-weight="bold" text-anchor="middle" paint-order="stroke" stroke-width="6" stroke="#15233c">${text}</text>`;

function show(g: any, action: string, target: string | undefined, done: (pass: boolean) => void) {
  cancel();
  const data: Data = Growth.data;
  const circle = action === 'job' ? 0 : action === 'master' ? 9 : g.circle + 1;
  const trial = data.trials.find(t => t.id === target);
  const member = [...data.classes, ...data.branches].find(t => t.id === target);
  const short = !!trial && g.passed.includes(target);
  const stages = ['', '', '기울어진 기둥', '비의 세 얼굴', '빈손 사냥', '두 개의 문', '두 해법', '네 날씨', '돌로 만든 방패', '마지막 겨루기'];
  const title = circle ? circle + '서클 · ' + stages[circle] : member?.name + (short ? ' · 복귀 시험' : ' · 전직 시험');
  const dialog = document.createElement('dialog');
  dialog.id = 'growth-trial';
  dialog.setAttribute('aria-labelledby','gt-title');
  dialog.innerHTML = `<style>${styles}</style>
    <header><h2 id="gt-title">${title}</h2><button data-gt="leave">나가기</button></header>
    <main><section><svg aria-hidden="true" viewBox="0 0 600 252">${backdrop}<g id="gt-actors"></g></svg>
      <div id="gt-track" hidden><i></i><b></b></div></section>
      <div class="gt-right"><strong id="gt-goal"></strong><p id="gt-help"></p><div id="gt-actions"></div>
      <div id="gt-note" role="status"></div></div></main>`;
  const el = (id: string) => dialog.querySelector<HTMLElement>('#gt-' + id)!;
  const track = el('track'), needle = track.querySelector('b')!, zone = track.querySelector('i')!;
  let frame = 0, timer = 0, handler = (_: string) => {};
  const stop = () => { cancelAnimationFrame(frame); clearTimeout(timer); track.hidden = true; };
  const finish = (pass: boolean) => {
    if (exit !== finish) return;
    exit = null;
    stop();
    dialog.close();
    dialog.remove();
    done(pass);
  };
  exit = finish;
  dialog.addEventListener('cancel', e => { e.preventDefault(); finish(false); });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[1-4]$/.test(e.key)) el('actions').querySelectorAll('button')[+e.key - 1]?.click();
  });
  dialog.addEventListener('click', e => {
    const key = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.gt;
    if (key === 'leave') finish(false);
    else if (key) handler(key);
  });
  document.body.appendChild(dialog);
  dialog.showModal();

  function scene(art: string, goal: string, help: string, note = '') {
    el('actors').innerHTML = art;
    el('goal').textContent = goal;
    el('help').textContent = help;
    el('note').textContent = note;
  }
  function buttons(options: string[], press: (key: string) => void) {
    handler = press;
    const bar = el('actions');
    bar.classList.toggle('gt-four', options.length === 4);
    bar.innerHTML = options.map((name,i) => `<button data-gt="${i+1}">${name}</button>`).join('');
  }
  function victory() {
    stop();
    scene(at('mage',300) + label(300,79,'✦  ✦  ✦'), '시험 통과', '마법진이 빛나며 다음 길을 엽니다.');
    buttons(['결과 받기'], () => finish(true));
    el('actions').querySelector('button')!.focus();
  }
  function flash(text: string) {
    el('note').textContent = text;
    el('note').animate?.([{color:'#ff9984'}, {color:'#98e3d5'}], {duration:900});
  }

  // 물기를 한 번씩 소모한다. 순서는 자유지만 같은 반응을 두 번 기록하지 않는다.
  function rain() {
    const targets = ['증기','빙결','전이'], cleared = new Set<number>();
    let wet = false;
    function draw(note: string) {
      let art = at('mage',81);
      targets.forEach((name, i) => {
        const x = 196 + 125 * i;
        art += at('target',x) + label(x,69,(cleared.has(i) ? '✓ ' : '') + name, cleared.has(i) ? '#95fad4' : '#ffdf92');
        if (wet) art += `<path d="M${x - 21} 90l-8 20m29 -20l-8 20m29 -20l-8 20" stroke="#91e8ff" stroke-width="6"/>`;
      });
      art += at('target',511);
      if (wet) art += '<path d="M496 90l-8 20m29 -20l-8 20" stroke="#91e8ff" stroke-width="6"/>';
      if (cleared.has(2)) art += '<path d="M449 141l32 -17 -7 17 33 -11" stroke="#ffeb89" stroke-width="5" fill="none"/>';
      scene(art, '반응 ' + cleared.size + ' / 3', '소나기로 적신 뒤 불·얼음·번개를 각각 써 보세요. 반응마다 다시 적셔야 합니다.', note);
    }
    draw('먼저 표적에 비를 내리세요.');
    buttons(['소나기','불꽃탄','얼음 송곳','번개 화살'], key => {
      if (key === '1') { wet = true; draw('표적이 젖었습니다.'); return; }
      if (!wet) { flash('표적이 말랐습니다. 소나기를 쓰세요.'); return; }
      wet = false;
      const i = +key - 2, old = cleared.has(i);
      cleared.add(i);
      if (cleared.size === 3) victory();
      else draw(targets[i] + (old ? ' 반응은 이미 기록했습니다.' : ' 성공!'));
    });
  }

  function doors() {
    const keys = ['흙','바람','불'], open = new Set<string>();
    let pick = '';
    function draw(note: string) {
      let art = at('mage',98);
      for (const [combo,x,name] of [['123',270,'유리'], ['312',462,'금속']] as const) {
        art += at('door',x,214,open.has(combo) ? 'opacity=".3"' : 'color="#efbd77"');
        art += label(x,53, (open.has(combo) ? '열림' : name),open.has(combo) ? '#95fad4' : '#ffdf92');
      }
      const order = [...pick].map(k => keys[+k - 1]).join(' → ');
      scene(art,'열린 문 ' + open.size + ' / 2','흙과 바람으로 만든 모래에 불을 더하세요. 금속은 불과 흙으로 만든 용암에 바람을 불어넣습니다.',order || note);
    }
    draw('서로 다른 세 속성을 차례로 선택하세요.');
    buttons([...keys,'초기화'], key => {
      if (key === '4') { pick = ''; draw('다시 섞습니다.'); return; }
      if (pick.includes(key)) { flash('이미 넣은 속성입니다.'); return; }
      pick += key;
      if (pick.length < 3) { draw(''); return; }
      const result = pick === '123' ? '유리' : pick === '312' ? '금속' : '';
      if (result) open.add(pick);
      pick = '';
      if (open.size === 2) victory();
      else draw(result ? result + '문이 열렸습니다.' : '문이 반응하지 않습니다. 순서를 바꿔 보세요.');
    });
  }

  // 받침의 금과 조준점이 포개질 때 시전한다. 적을 향해 쏘면 받침만 복원한다.
  const loan = (id: string) => data.spells.find(s => s.id === id)!.name;
  const paired = target === 'origin' || !g.job ? ['바람과 흙','물과 얼음'] :
    data.branches.filter(b => b.class === g.job).map(b => loan(data.trials.find(t => t.id === b.id)!.loan[0]));
  const order = circle === 0 ? (short ? trial!.loan.slice(0,1) : trial!.loan).map(loan) :
    circle === 6 ? paired : circle === 2 ? ['대폭발'] : ['받침 깨기'];
  const total = circle === 0 ? short ? 1 : Math.max(2, order.length) : circle === 4 ? 3 :
    circle === 6 ? 2 : circle === 7 ? 8 : circle === 8 ? 3 : circle === 9 ? 4 : 1;
  let score = 0, hearts = 3, lane = 1;
  function aim() {
    const actors = circle === 4 ? (score < 2 ? 2 : 1) : 3;
    const help = !circle ? (short ? trial!.short : trial!.goal) :
      circle === 2 ? '금 간 받침을 깨서 허수아비 셋을 한꺼번에 쓰러뜨리세요.' :
      circle === 4 ? '마법을 직접 맞히지 않고 기둥을 쓰러뜨려 다섯을 잡으세요.' :
      circle === 6 ? '같은 방을 두 번 엽니다. 매번 다른 마법을 빌려 길을 여세요.' :
      circle === 8 ? '직격을 흡수하는 적입니다. 기둥을 쓰러뜨려 공격하세요.' :
      '스승이 공격한 직후에 기둥을 쓰러뜨리세요.';
    const spell = order[score % order.length];
    const goal = circle === 4 ? '무너뜨려 처치 ' + (score * 2) + ' / 5' :
      circle >= 8 ? '남은 방어 ' + (total - score) + '　' + '♥'.repeat(hearts) :
      circle === 2 ? '금 간 받침' : '대여 · ' + spell + '　' + (score + 1) + ' / ' + total;
    const enemy = circle === 9 ? at('mage',390) :
      circle === 8 ? '<g transform="translate(388 214) scale(1.65)">' + at('target',0,0) + '</g>' :
      Array.from({length:actors}, (_,i) => at('target',296 + i*55)).join('');
    const art = at('mage',75) + `<g id="gt-victim">${enemy}</g><g id="gt-stone">${at('pillar',248)}
      <path d="M230 169l18 7 -6 8 24 5" fill="none" stroke="#ffd78e" stroke-width="5"/></g>
      <path d="M122 145L230 181" stroke="#ffdc95" stroke-dasharray="7 6" stroke-width="3"/>
      <circle cx="245" cy="180" r="21" stroke="#ffe191" stroke-width="3" fill="none"/>`;
    scene(art, goal, help, '흰 선이 금빛 구간을 지날 때 누르세요.');
    const center = [47,72,28,61][score], width = circle < 4 ? 26 : 22;
    let position = 0;
    track.hidden = false;
    zone.style.left = (center - width / 2) + '%';
    zone.style.width = width + '%';
    const start = performance.now();
    function slide(t: number) {
      const p = (Math.max(0,t - start) / 1620) % 2;
      position = (p < 1 ? p : 2-p) * 100;
      needle.style.left = position + '%';
      frame = requestAnimationFrame(slide);
    }
    slide(start);
    buttons([spell], () => {
      if (Math.abs(position - center) > width / 2) {
        flash(position < center ? '금보다 왼쪽에 맞았어요. 다시 조준하세요.' : '금보다 오른쪽에 맞았어요. 다시 조준하세요.');
        return;
      }
      stop();
      score++;
      buttons([], () => {});
      el('stone').animate?.([{transform:'rotate(0deg)'},{transform:'rotate(88deg)'}],
        {duration:430, easing:'ease-in',fill:'forwards'});
      el('victim').animate?.([{opacity:1},{opacity:0}],{delay:270,duration:170,fill:'forwards'});
      el('note').textContent = circle === 2 ? '한 번에 셋 적중!' : spell + ' 성공!';
      timer = window.setTimeout(() => {
        if (score === total) victory();
        else if (circle >= 8) dodge();
        else aim();
      },500);
    });
  }

  // 두 위험 칸이 떨리는 동안 빈 칸으로 피한다. 보스전은 회피에 성공해야 반격 기회가 생긴다.
  function dodge() {
    const weather = circle === 7;
    const danger = weather ? ['비','가뭄','강풍','한파'][Math.floor(score / 2)] :
      circle === 8 ? '바위 세례' : '스승의 파동';
    const safe = (lane + (Math.random() < .5 ? 1 : 2)) % 3;
    const x = (i: number) => 127 + 173*i;
    const lanes = [0,1,2].map(i => i === safe ?
      label(x(i),80,'빈 자리','#99ffda') : `<path fill="#e07468" opacity=".42" d="M${x(i)-62} 40h124l17 185h-158z"/>
      <path d="M${x(i)} 44v48m-18 -20l18 20 18 -20" stroke="#ffb89a" stroke-width="8" fill="none"/>`).join('');
    scene(lanes + `<g id="gt-runner">${at('mage',0)}</g>`,
      danger + '　' + score + ' / ' + total + '　' + '♥'.repeat(hearts),
      '막대가 다 차기 전에 화살표가 없는 칸으로 피하세요.', weather ? '날씨마다 두 번씩 피하세요.' : '피하면 반격할 기회가 옵니다.');
    function move(i: number) {
      lane = i;
      el('runner').setAttribute('transform','translate(' + x(i) + ' 0)');
      el('actions').querySelectorAll('button').forEach((b,j) => b.setAttribute('aria-pressed',String(j===i)));
    }
    buttons(['왼쪽','가운데','오른쪽'], key => move(+key - 1));
    move(lane);
    track.hidden = false;
    zone.style.left = '0%';
    let previous = performance.now(), elapsed = 0;
    function tick(t: number) {
      // 탭을 벗어났다가 돌아와도 한 프레임에 시험 시간이 전부 지나가지 않는다.
      elapsed += Math.min(100, Math.max(0, t - previous));
      previous = t;
      const pct = Math.min(100, elapsed / (weather ? 22 : 19));
      needle.style.left = zone.style.width = pct + '%';
      if (pct < 100) { frame = requestAnimationFrame(tick); return; }
      stop();
      buttons([], () => {});
      const clear = lane === safe;
      if (!clear) hearts--;
      else if (weather) score++;
      flash(clear ? '피했습니다!' : '맞았습니다. 남은 체력 ' + hearts);
      timer = window.setTimeout(() => {
        if (!hearts) {
          scene(at('mage',300),'시험을 다시 볼 수 있어요','장비와 경험치는 그대로 남습니다.');
          buttons(['다시 도전'], () => { score = 0; hearts = 3; dodge(); });
        } else if (score === total) victory();
        else if (weather || !clear) dodge();
        else aim();
      },400);
    }
    tick(previous);
  }

  if (circle === 3) rain();
  else if (circle === 5) doors();
  else if (circle >= 7) {
    scene(at('mage',300),circle === 7 ? '네 날씨를 견디기' : '회피와 반격',
      '왼쪽·가운데·오른쪽 중 빈 자리로 옮기세요. 세 번 맞으면 처음부터 다시 도전합니다.','화면 버튼이나 숫자 키 1·2·3을 쓰세요.');
    buttons(['시작'],dodge);
  } else if (circle === 0 && !trial) finish(false);
  else aim();
}

const styles = `
#growth-trial {
  width:min(600px,calc(100vw - 16px)); max-width:none; max-height:calc(100% - 16px); padding:0; margin:auto;
  font:15px/1.5 JnBody,sans-serif; background:#101829; color:#f0f4ff; border:3px solid #bd9151;
  box-sizing:border-box; box-shadow:0 14px 80px #080c18; overscroll-behavior:contain; word-break:keep-all; touch-action:manipulation;
}
#growth-trial::backdrop { background:#050c1bbf }
#growth-trial header { display:flex; justify-content:space-between; align-items:center; background:#202e46; padding:5px 12px }
#growth-trial h2 { font:bold 19px JnTitle,sans-serif; margin:0; color:#ffdb8a }
#growth-trial svg { width:100%; height:auto; display:block }
#growth-trial #gt-stone { transform-origin:248px 214px }
#growth-trial .gt-right { padding:15px; text-align:center }
#growth-trial strong { font:18px JnTitle,sans-serif; color:#ffdb8a }
#growth-trial p { margin:7px 0 12px }
#growth-trial button { min-height:46px; flex:1; cursor:pointer; margin:0; color:#fff5db; font:inherit; padding:7px; border:1px solid #bf975b; border-radius:5px; background:#273d58 }
#growth-trial button:hover,#growth-trial button:focus-visible { border-color:#fff5c1; outline:2px solid #a2efd4 }
#growth-trial button:active { transform:translateY(1px) }
#growth-trial header button { flex:none; min-height:44px; padding-inline:12px }
#gt-actions { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:6px }
#gt-actions button:only-child,#gt-actions button[aria-pressed="true"] { background:linear-gradient(#ffe3a0,#dfaa55); color:#422618; font-weight:700 }
#gt-note { min-height:1.5em; color:#92e5cd; margin-top:10px }
#gt-track { height:18px; background:#293750; border:1px solid #7d90a8; margin:14px 20px 6px; position:relative }
#gt-track i,#gt-track b { position:absolute; top:0; bottom:0; background:repeating-linear-gradient(135deg,#d99031 0 5px,#f5bd5e 5px 10px) }
#gt-track b { width:5px; margin-left:-3px; top:-5px; bottom:-5px; background:white; box-shadow:0 0 0 2px #11192b }
@media(max-width:460px) {
 #gt-actions.gt-four { grid-auto-flow:row; grid-template-columns:1fr 1fr }
 #growth-trial .gt-right { padding:10px }
}
@media(min-width:551px) and (max-height:490px) {
 #growth-trial { width:min(960px,calc(100vw - 12px)) }
 #growth-trial main { display:grid; grid-template-columns:1fr 1fr; align-items:center }
 #growth-trial .gt-right { padding:8px }
 #growth-trial button { padding:4px }
}
`;
export default { show, cancel };
