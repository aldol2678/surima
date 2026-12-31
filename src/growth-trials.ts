/* 마탑의 작은 시험장. 시험 중인 표적·대여 주문·체력은 이 창의 지역 상태다.
 * 본편에 알리는 것은 마지막 통과 여부뿐이다. */
import Icons from './growth-icons.ts';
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
  // 한 번의 시험에서 실제로 마쳐야 할 횟수. 날씨와 겨루기는 성공한 회피·반격만 센다.
  const rounds: Record<number, number> = {2:1, 3:3, 4:3, 5:2, 6:2, 7:8, 8:3, 9:4};
  const special=!circle && !!trial && ['frost-mage','flame-mage','glacier','rime-seal','wildfire','detonation'].includes(trial.id);
  const total = special ? 2 : circle ? rounds[circle] : trial ? (short ? 1 : Math.max(2, trial.loan.length)) : 0;
  if (!total) { done(false); return; }
  const stages = ['', '', '기울어진 기둥', '물의 세 얼굴', '빈손 사냥', '두 개의 문', '두 해법', '네 날씨', '돌로 만든 방패', '마지막 겨루기'];
  const title = circle ? circle + '서클 · ' + stages[circle] : member?.name + (short ? ' · 복귀 시험' : ' · 전직 시험');
  const dialog = document.createElement('dialog');
  dialog.id = 'growth-trial';
  dialog.setAttribute('aria-labelledby','gt-title');
  dialog.setAttribute('aria-describedby','gt-goal gt-help');
  dialog.innerHTML = `<style>${styles}</style>
    <header><h2 id="gt-title">${Icons.icon('star',24)}${title}</h2>
      <button data-gt="leave" aria-keyshortcuts="Escape">나가기<kbd aria-hidden="true">Esc</kbd></button></header>
    <div id="gt-progress" role="progressbar" aria-label="시험 진행" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0">${'<i></i>'.repeat(total)}</div>
    <main><section><svg aria-hidden="true" viewBox="0 0 600 252">${backdrop}<g id="gt-actors"></g></svg>
      <div id="gt-track" hidden><i></i><b></b></div></section>
      <div class="gt-right"><strong id="gt-goal"></strong><p id="gt-help"></p>
      <div id="gt-actions" role="group"></div><div id="gt-note" role="status"></div></div></main>`;
  const el = (id: string) => dialog.querySelector<HTMLElement>('#gt-' + id)!;
  const track = el('track'), needle = track.querySelector('b')!, zone = track.querySelector('i')!;
  let frame = 0, timer = 0, handler = (_: string) => {};
  const stop = () => { cancelAnimationFrame(frame); clearTimeout(timer); };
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

  function progress(n: number) {
    const bar = el('progress');
    bar.setAttribute('aria-valuenow',String(n));
    bar.querySelectorAll('i').forEach((cell,i) => cell.classList.toggle('filled',i < n));
  }
  function feedback(text: string, tone: 'good' | 'miss' | '' = '') {
    const note = el('note');
    note.dataset.tone = tone;
    note.textContent = text;
  }
  function scene(art: string, goal: string, help: string, note = '') {
    el('actors').innerHTML = art;
    el('goal').textContent = goal;
    el('help').textContent = help;
    feedback(note);
  }
  function buttons(options: string[], press: (key: string) => void, icons: string[] = [], focus = 0) {
    handler = press;
    const bar = el('actions');
    bar.classList.toggle('gt-four', options.length === 4);
    bar.innerHTML = options.map((name,i) =>
      `<button data-gt="${i+1}" aria-keyshortcuts="${i+1}"><kbd aria-hidden="true">${i+1}</kbd>${icons[i] ? Icons.icon(icons[i],22) : ''}${name}</button>`).join('');
    // 첫 Enter가 ‘나가기’를 누르지 않게 한다.
    bar.querySelectorAll('button')[focus]?.focus({preventScroll:true});
  }
  function victory() {
    stop();
    track.hidden = true;
    progress(total);
    const seal = `<g transform="translate(300 63) scale(.88)" stroke-linejoin="round">
      <path d="M0-56 53-17 33 46H-33L-53-17Z" stroke="#ffe4a2" stroke-width="4" fill="#102d43"/>
      <path d="M-25-4-5 17 28-21" fill="none" stroke="#9dffcf" stroke-width="11" stroke-linecap="round"/></g>`;
    const reward = action === 'job' ? member!.name + '의 길이 열립니다.' :
      action === 'master' ? '대마법을 배웁니다.' : circle + '서클에 오릅니다. ' + data.circles[circle-1].unlocks + ' 개방!';
    scene(at('mage',300) + seal, '시험 통과', '결과를 받으면 ' + reward);
    buttons(['결과 받기'], () => finish(true), ['check']);
    dialog.dataset.success = 'true';
  }

  // 물기를 한 번씩 소모한다. 순서는 자유지만 같은 반응을 두 번 기록하지 않는다.
  function rain() {
    const targets = ['증기','빙결','진흙'], cleared = new Set<number>();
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
      if (cleared.has(2)) art += '<path d="M414 215q12 -32 34 -20 27 -22 49 2 31 -10 40 18Z" stroke="#e9b678" stroke-width="3" fill="#895236"/>';
      progress(cleared.size);
      scene(art, '원소 반응 ' + cleared.size + ' / 3', '물보라로 적신 뒤 불·얼음·흙를 한 번씩 쓰세요. 반응할 때마다 다시 적셔야 합니다.', note);
      el('actions').querySelectorAll('button').forEach((b,i) => {
        b.classList.toggle('suggest', wet ? i > 0 && !cleared.has(i-1) : i === 0);
        b.classList.toggle('done',cleared.has(i-1));
      });
    }
    buttons(['물보라','불꽃탄','얼음 송곳','바위 던지기'], key => {
      if (key === '1') { wet = true; draw('표적이 젖었습니다.'); return; }
      if (!wet) { feedback('표적이 말랐습니다. 물보라를 쓰세요.','miss'); return; }
      wet = false;
      const i = +key - 2, old = cleared.has(i);
      cleared.add(i);
      if (cleared.size === 3) victory();
      else {
        draw('');
        feedback(targets[i] + (old ? ' 반응은 이미 기록했습니다.' : ' 성공! 다시 적셔 주세요.'),old ? 'miss' : 'good');
      }
    }, ['water','fire','ice','earth']);
    draw('먼저 물보라로 표적을 적시세요.');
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
      progress(open.size);
      const order = [...pick].map(k => keys[+k - 1]).join(' → ');
      scene(art,'열린 문 ' + open.size + ' / 2','유리는 흙·바람으로 만든 모래에 불을, 금속은 불·흙으로 만든 용암에 바람을 더하세요.',order || note);
      el('actions').querySelectorAll('button').forEach((b,i) => b.classList.toggle('done',pick.includes(String(i+1))));
    }
    buttons([...keys,'초기화'], key => {
      if (key === '4') { pick = ''; draw('다시 섞습니다.'); return; }
      if (pick.includes(key)) { feedback('이미 넣은 속성입니다.','miss'); return; }
      pick += key;
      if (pick.length < 3) { draw(''); return; }
      const result = pick === '123' ? '유리' : pick === '312' ? '금속' : '';
      const old = open.has(pick);
      if (result) open.add(pick);
      pick = '';
      if (open.size === 2) victory();
      else {
        draw('');
        feedback(result ? result + (old ? '문은 이미 열려 있습니다.' : '문이 열렸습니다.') : '다른 순서로 섞어 보세요.',result && !old ? 'good' : 'miss');
      }
    }, ['earth','wind','fire']);
    draw('세 속성을 차례로 섞으세요.');
  }

  // 받침의 금과 조준점이 포개질 때 시전한다. 적을 향해 쏘면 받침만 복원한다.
  const loan = (id: string) => data.spells.find(s => s.id === id)!.name;
  const paired = target === 'origin' || !g.job ? ['바람과 흙','물과 얼음'] :
    data.branches.filter(b => b.class === g.job).map(b => loan(data.trials.find(t => t.id === b.id)!.loan[0]));
  const order = circle === 0 ? (short ? trial!.loan.slice(0,1) : trial!.loan).map(loan) :
    circle === 6 ? paired : circle === 2 ? ['대폭발'] : ['받침 깨기'];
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
      <g id="gt-reticle" stroke="#ffe191" stroke-width="4" fill="none">
        <circle cx="245" cy="180" r="21"/><path d="M245 146v19m0 30v19M211 180h19m30 0h19"/></g>`;
    scene(art, goal, help, '흰 선이 금빛 구간을 지날 때 누르세요.');
    dialog.dataset.mode = 'aim';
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
      dialog.classList.toggle('gt-in-range',Math.abs(position-center) <= width/2);
      frame = requestAnimationFrame(slide);
    }
    slide(start);
    buttons([spell], () => {
      if (Math.abs(position - center) > width / 2) {
        feedback(position < center ? '금빛 구간보다 왼쪽입니다.' : '금빛 구간보다 오른쪽입니다.','miss');
        return;
      }
      stop();
      progress(++score);
      buttons([], () => {});
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el('stone').animate?.([{transform:'rotate(0deg)'},{transform:'rotate(88deg)'}],
          {duration:430, easing:'ease-in',fill:'forwards'});
      }
      el('victim').animate?.([{opacity:1},{opacity:0}],{delay:270,duration:170,fill:'forwards'});
      feedback(circle === 2 ? '한 번에 셋 적중!' : spell + ' 성공!', 'good');
      timer = window.setTimeout(() => {
        if (score === total) victory();
        else if (circle >= 8) dodge();
        else aim();
      },500);
    });
  }

  // 두 위험 칸의 화살표가 보이는 동안 빈 칸으로 피한다. 보스전은 회피에 성공해야 반격 기회가 생긴다.
  function dodge() {
    dialog.dataset.mode = 'dodge';
    dialog.classList.remove('gt-in-range');
    progress(score);
    const weather = circle === 7;
    const danger = weather ? ['비','가뭄','강풍','한파'][Math.floor(score / 2)] :
      circle === 8 ? '바위 세례' : '스승의 파동';
    const safe = (lane + (Math.random() < .5 ? 1 : 2)) % 3;
    const x = (i: number) => 127 + 173*i;
    const lanes = [0,1,2].map(i => i === safe ?
      `<path fill="#5eeaba" fill-opacity=".19" stroke="#83ffdb" stroke-width="3" stroke-dasharray="8 6" d="M${x(i)-62} 40h124l17 185h-158z"/>
      <ellipse cx="${x(i)}" cy="211" rx="53" ry="11" fill="#55c5ba" stroke="#b2ffe5"/>` + label(x(i),80,'빈 자리','#99ffda') :
      `<path fill="#d85349" opacity=".55" d="M${x(i)-62} 40h124l17 185h-158z"/>
      <path d="M${x(i)} 44v48m-18 -20l18 20 18 -20" stroke="#ffd8bb" stroke-width="8" fill="none"/>`).join('');
    scene(lanes + `<g id="gt-runner">${at('mage',0)}</g>`,
      danger + '　' + score + ' / ' + total + '　' + '♥'.repeat(hearts),
      '막대가 다 차기 전에 화살표가 없는 칸으로 피하세요.', weather ? '날씨마다 두 번씩 피하세요.' : '피하면 반격할 기회가 옵니다.');
    el('actions').setAttribute('aria-label',['왼쪽이','가운데가','오른쪽이'][safe] + ' 빈 자리입니다.');
    function move(i: number) {
      lane = i;
      el('runner').setAttribute('transform','translate(' + x(i) + ' 0)');
      el('actions').querySelectorAll('button').forEach((b,j) => b.setAttribute('aria-pressed',String(j===i)));
    }
    buttons(['왼쪽','가운데','오른쪽'], key => move(+key - 1), [], lane);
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
      progress(score);
      el('actions').removeAttribute('aria-label');
      feedback(clear ? '피했습니다!' : '맞았습니다. 남은 체력 ' + hearts,clear ? 'good' : 'miss');
      timer = window.setTimeout(() => {
        if (!hearts) {
          track.hidden = true;
          scene(at('mage',300),'시험을 다시 볼 수 있어요','레벨과 경험치는 그대로 남습니다.');
          buttons(['다시 도전'], () => { score = 0; hearts = 3; dodge(); });
        } else if (score === total) victory();
        else if (weather || !clear) dodge();
        else aim();
      },400);
    }
    tick(previous);
  }

  // 대여 주문은 별도의 교전에서만 살아 있다. 준비 시간 뒤의 시전·발사체·밀침·표식은 필드와 공유한다.
  function elemental() {
    stop();
    const [a,b]=trial!.loan.map(id=>data.spells.find(s=>s.id===id)!);
    const kind=target!;
    const frost=kind==='frost-mage', flame=kind==='flame-mage', seal=kind==='rime-seal';
    const glacier=kind==='glacier', wild=kind==='wildfire', fuse=kind==='detonation';
    const foe=(id:number,x:number)=>({id,x,z:0,kind:'horn',r:.45,wet:0,nip:0,chill:0,frozen:0,act:'chase'});
    const main=foe(1, frost || flame ? 12 : wild ? 8 : 6), closest=foe(2,10), goal=foe(3,4);
    const foes=wild ? [main,closest,goal] : [main];
    const from={x:0,z:0};
    const x=(m:number)=>66+37*m;
    const inside=()=>Math.abs(main.x-(flame ? 7 : 9))<=1.5;
    const limit=fuse ? 900 : 720;
    let elapsed=0, firstAt=-1, lastHit=-1, snowAt=0, wallAt=-1;
    let passed=false, pushed=false, snow=false, failure='', ready=false;
    let charging:typeof a|null=null, release=0;
    const arena=FrostFlame.trial(foes,(type:string,f:typeof main,id:number)=>{
      if (type==='snow' && id===172) snow=true;
      if (f!==main) return;
      if (type==='push') pushed=!fuse || firstAt>=0;
      if (type==='hit' && id===165) lastHit=elapsed;
      if (type==='freeze' && id===166 && lastHit>=0) passed=true;
      if (type==='interrupt' && id===177) passed=true;
      if (type==='hit' && (id===182 || id===192)) {
        if (inside() && (flame || pushed)) passed=true;
        else failure='원 밖에서 터졌어요.';
      }
    });
    if (wild || fuse) arena.seed(main);
    dialog.dataset.mode=kind;
    delete dialog.dataset.failed;
    const hints:Record<string,string>={
      'frost-mage':'바늘이 닿은 뒤 냉기가 익으면 매듭으로 얼리세요.',
      'flame-mage':'불씨를 새긴 뒤 돌진 표적이 금빛 원에 들어오면 터뜨리세요.',
      glacier:'흰 조준선이 원 위를 지날 때 눈더미를 놓고 빙하로 밀어 넣으세요.',
      'rime-seal':'낙인을 찍고 붉은 돌진 예고가 보일 때 고리를 닫으세요.',
      wildfire:'흰 선이 금빛 구간에 오면 방화선을 세워 가까운 적을 막고 왼쪽으로 불길을 이으세요.',
      detonation:'심지를 묶고 표적을 원으로 밀어 넣으세요. 6초 뒤 터집니다.'
    };
    const cursor=()=>5+7*(1-Math.abs(elapsed%300/150-1));
    const aligned=(position:number)=>Math.abs(position-9)<1;
    let aim=0;
    function begin(key:string) {
      if (key==='3') return elemental();
      if (charging) return;
      if (key==='2' && frost && lastHit<0) return feedback('서리 바늘이 먼저 닿아야 해요.','miss');
      if (key==='2' && fuse && arena.mark(main)!=='fuse') return feedback('먼저 심지를 묶으세요.','miss');
      charging=key==='1' ? a : b;
      release=elapsed+Math.round(charging.castSec*60);
      aim=cursor();
      feedback(charging.name+' 준비 중…');
    }
    function fire(s:typeof a) {
      const id=Number(s.id.slice(1));
      const at={x:s===a && (wild || glacier) ? aim : main.x,z:0};
      const reason=arena.cast(id,from,at,main);
      if (reason) { feedback(reason,'miss'); return; }
      if (s===a) {
        firstAt=elapsed;
        if (glacier || wild) snowAt=aim;
      }
      if (id===171) wallAt=elapsed;
      if (id===187) {
        if (arena.mark(goal)==='ember' && !arena.mark(closest)) passed=true;
        else failure='가까운 적에게 불씨가 옮겨갔어요.';
      }
      feedback(s.name+' 시전');
    }
    function tick() {
      elapsed++;
      if (frost || flame) main.x-=main.chill>0 ? .017 : .025;
      if (seal) main.act=elapsed<120 ? 'chase' : 'windup';
      if (charging && elapsed>=release) { const s=charging; charging=null; fire(s); }
      arena.tick();
      if (glacier && pushed && snow && inside() && Math.abs(snowAt-main.x)<=1.5) passed=true;
      if (main.x<2) failure='돌진을 막지 못했어요.';
      if (seal && elapsed>=300) failure='돌진이 이미 시작됐어요.';
      if (glacier && wallAt>=0 && elapsed-wallAt>=60) failure='빙벽과 눈더미가 빗나갔어요.';
      if (elapsed>=limit) failure='시간이 다 됐어요.';
    }
    let lastDraw=-1;
    function draw() {
      if (elapsed-lastDraw<3 && lastDraw>=0) return;
      lastDraw=elapsed;
      const mark=arena.mark(main);
      const planted=firstAt>=0;
      const timed=glacier || wild;
      ready=frost ? lastHit>=0 && main.chill>0 && main.nip>.5 :
        flame ? !!mark && inside() : seal ? planted && main.act==='windup' :
        fuse ? mark==='fuse' && !pushed : planted && aligned(snowAt);
      const tip=frost ? ready ? '냉기 완성' : main.chill ? '냉기 쌓는 중' : '돌진 중' :
        seal ? main.act==='windup' ? '돌진 준비!' : planted ? '낙인' : '대기 중' :
        fuse && mark==='fuse' ? '심지 '+Math.max(0,6-(elapsed-firstAt)/60).toFixed(1)+'초' :
        mark ? '불씨' : glacier ? '밀기 →' : '돌진 중';
      const color=ready ? '#95fad4' : '#ffdf92';
      let art=at('mage',66);
      if (flame || fuse || timed) {
        const middle=x(flame ? 7 : 9);
        const width=timed ? 37 : 55;
        art+='<ellipse cx="'+middle+'" cy="211" rx="'+width+'" ry="20" fill="#fdd45b44" stroke="#ffda75" stroke-width="4"/>';
      }
      if (timed) {
        const position=planted ? snowAt : charging ? aim : cursor();
        const shade=planted ? wild ? '#ff7042' : '#8ce9ff' : '#fff';
        art+='<path d="M'+x(position)+' 78v154" stroke="'+shade+'" stroke-dasharray="10 5" stroke-width="5"/>';
        if (glacier && planted) art+='<ellipse cx="'+x(position)+'" cy="202" rx="49" ry="22" fill="#beebff" stroke="#fff" stroke-width="3"/>';
        if (wild) art+=at('target',x(goal.x))+label(x(goal.x),102,'목표','#92ffd8')+
          at('target',x(closest.x))+label(x(closest.x),102,'차단','#ff9b79');
        if (wallAt>=0) art+='<rect x="'+x((elapsed-wallAt)/6)+'" y="118" width="16" height="94" fill="#8ce9ffbb" stroke="#fff"/>';
      }
      if (seal && main.act==='windup')
        art+='<path d="M260 196H114V181L82 206 114 229V216H260Z" fill="#ed473f" stroke="#ffc0ae" stroke-width="3"/>';
      if (mark) art+='<circle cx="'+x(main.x)+'" cy="116" r="10" fill="#ff7227" stroke="#ffdc7e" stroke-width="4"/>';
      art+=at('target',x(main.x))+label(x(main.x),mark ? 83 : 111,tip,color);
      el('actors').innerHTML=art;
      el('goal').textContent='대여 시험 · '+Math.ceil((limit-elapsed)/60)+'초';
      el('actions').querySelectorAll('button').forEach((button,i)=>{
        button.classList.toggle('suggest',i===1 ? ready : i===0 && !planted && (!timed || aligned(cursor())));
      });
      progress(planted ? 1 : 0);
      dialog.dataset.ready=ready ? '2' : !planted && (!timed || aligned(cursor())) ? '1' : '';
    }
    let previous=performance.now(), carry=0;
    const attempt=dialog.dataset.attempt=String(Number(dialog.dataset.attempt || 0)+1);
    function animate(t:number) {
      if (exit!==finish || dialog.dataset.attempt!==attempt || passed || failure) return;
      if (!document.hidden) carry+=Math.max(0,Math.min(t-previous,100))*.06;
      previous=t;
      while (carry>=1 && !passed && !failure) { carry--; tick(); }
      if (passed) return victory();
      draw();
      if (failure) {
        dialog.dataset.failed='true';
        feedback(failure,'miss');
        buttons(['다시 도전'],elemental);
        return;
      }
      frame=requestAnimationFrame(animate);
    }
    el('help').textContent=hints[kind];
    buttons([a.name,b.name,'다시'],begin,[a.elements[0],b.elements[0]]);
    feedback(wild || fuse ? '훈련용 불씨 1개가 붙어 있어요.' : '대여 주문은 이 시험에서만 쓸 수 있어요.');
    animate(previous);
  }

  if (special) elemental();
  else if (circle === 3) rain();
  else if (circle === 5) doors();
  else if (circle >= 7) {
    scene(at('mage',300),circle === 7 ? '네 날씨를 견디기' : '회피와 반격',
      '왼쪽·가운데·오른쪽 중 빈 자리로 옮기세요. 세 번 맞으면 처음부터 다시 도전합니다.','화면 버튼이나 숫자 키 1·2·3을 쓰세요.');
    buttons(['시작'],dodge);
  } else aim();
}

const styles = `
#growth-trial {
  width:min(600px,calc(100vw - 16px)); max-width:none; max-height:calc(100% - 16px); padding:0; margin:auto;
  font:16px/1.45 var(--rpg-font); background:var(--rpg-bg); color:var(--rpg-text); border:1px solid var(--rpg-brass); border-radius:13px;
  box-sizing:border-box; box-shadow:var(--rpg-shadow); overscroll-behavior:contain; word-break:keep-all; touch-action:manipulation;
}
#growth-trial::backdrop { background:#050c1bd9 }
#growth-trial header { display:flex; justify-content:space-between; align-items:center; gap:6px; background:var(--rpg-panel); padding:5px 12px }
#growth-trial h2 { display:flex; align-items:center; gap:7px; font:700 19px var(--rpg-display); margin:0; color:#ffdb8a }
#growth-trial .gr-icon { flex:none }
#growth-trial section>svg { width:100%; height:auto; display:block }
#growth-trial #gt-stone { transform-origin:248px 214px }
#gt-progress { display:flex; gap:4px; background:#0c1423 }
#gt-progress i { flex:1; height:6px; background:#496687 }
#gt-progress i.filled { background:#7cedca; box-shadow:0 0 8px #55b8b2aa }
#growth-trial .gt-right { padding:15px; text-align:center }
#growth-trial strong { font:700 19px var(--rpg-font); color:#ffdb8a }
#growth-trial p { margin:7px 0 12px; text-wrap:balance }
#growth-trial button { display:flex; align-items:center; justify-content:center; gap:5px; min-height:46px; cursor:pointer; margin:0;
 color:#fff5db; font:inherit; padding:6px 3px; border:1px solid var(--rpg-line); border-radius:8px; background:var(--rpg-raised) }
#growth-trial button:focus-visible { outline:2px solid #a2efd4; outline-offset:2px }
#growth-trial button:active { transform:translateY(1px) }
#growth-trial header button { flex:none; min-height:44px; padding-inline:10px }
#growth-trial kbd { font:700 13px/19px var(--rpg-font); min-width:19px; color:#fff2cf; background:#101b31; border:1px solid #8691a2; padding:0 2px; border-radius:3px }
#gt-actions { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:8px; min-height:46px }
#gt-actions:has([data-gt="3"]):not(.gt-four) { grid-template-columns:1fr 1fr auto }
#growth-trial #gt-actions button.suggest { box-shadow:0 0 0 2px #ffe3a1 inset }
#gt-actions.gt-four button { padding-inline:1px; gap:3px }
#gt-actions button.suggest { border-color:#ffce74 }
#gt-actions button.done { border-color:#77ccb0; color:#b6ffe9; background:#154241 }
#gt-actions button:only-child { background:linear-gradient(#f9da93,#e5b863); color:#30230e; border-color:var(--rpg-gold); font-weight:700 }
#gt-actions button[aria-pressed=true] { background:#194149; color:var(--rpg-text); border-color:var(--rpg-jade) }
#gt-note { min-height:1.45em; color:#ffe2a2; margin-top:10px }
#gt-note[data-tone=miss] { color:#ffa993 }
#gt-note[data-tone=good],#growth-trial[data-success] strong { color:#9af4d6 }
#gt-note:empty { display:none }
#gt-track { height:18px; background:#0c182e; border:1px solid #7d90a8; margin:16px 20px 6px; position:relative }
#gt-track i,#gt-track b { position:absolute; top:0; bottom:0; background:repeating-linear-gradient(135deg,#d99031 0 5px,#f5bd5e 5px 10px) }
#gt-track b { width:5px; margin-left:-3px; top:-5px; bottom:-5px; background:white; box-shadow:0 0 0 2px #11192b }
#gt-track b::before { content:''; position:absolute; left:-5px; top:-9px; border:7px solid transparent; border-top-color:white }
#growth-trial.gt-in-range #gt-track i { box-shadow:0 0 0 3px #9bffdc,0 0 16px #77edca }
#growth-trial.gt-in-range #gt-reticle { stroke:#a7ffdd; stroke-width:6 }
#growth-trial[data-mode=dodge] #gt-track i { background:#e67e64 }
@media (hover:hover) {
 #growth-trial button:hover { border-color:#fff5c1 }
}
@media (pointer:coarse),(max-width:380px) { #growth-trial kbd { display:none } }
@media(max-width:615px), (max-height:490px) {
 #gt-actions.gt-four { grid-auto-flow:row; grid-template-columns:1fr 1fr }
 #growth-trial .gt-right { padding:10px }
}
@media(max-width:380px),(max-height:490px) {
 #growth-trial { font-size:15px; line-height:1.35 }
 #growth-trial h2,#growth-trial strong { font-size:17px }
 #growth-trial header { padding:3px 6px }
 #growth-trial p,#gt-note { margin:5px 0 }
 #gt-actions { gap:6px }
}
@media(min-width:551px) and (max-height:490px) {
 #growth-trial { width:min(960px,calc(100vw - 12px)) }
 #growth-trial main { display:grid; grid-template-columns:1fr 1fr; align-items:center }
 #growth-trial .gt-right { padding:7px }
 #growth-trial button { padding:3px }
}
`;
export default { show, cancel };
