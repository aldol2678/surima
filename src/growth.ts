/* 마탑과 필드의 접점. 체험에 들어갈 때 공방 전체를 복제하고 저장·내보내기는 원본만 쓴다. */
import data from './growth.json';
import table from './equipment.json';
import Rules from './growth-rules.ts';
import MentorTalk from './mentor-talk.ts';
import Tower from './mage-tower-rules.ts';
import magic from './growth-magic.ts';
import hud from './growth-hud.ts';
import J from './journey-rules.ts';

const rules = Rules.create(data,table,FieldRules.forestEnabled);
type Panel = 'growth' | 'mentor' | 'book' | 'gear' | 'merchant' | 'smith';
let panel: Panel = 'growth';
type Character = ReturnType<typeof rules.fresh>;
let demo: any = null, busy = false, pending = false, queued = false;
const state = (): Character => shopSave().growth;
const mats = () => shopSave().mats;
const sandbox = () => !!demo;
const editable = () => FieldView.atHome() && !FieldView.field.practice;
const bookEditable = () => editable() || (!!ffMode && sandbox() && FieldView.field?.phase==='play' && !FieldView.field.practice);
let cached: Character | undefined, bonuses: ReturnType<typeof rules.stats>;
const claimed = new WeakSet<object>(), rewarded = new WeakSet<object>();
const active:Record<string,number>={};
let frozen:Character|undefined, owner:Character|undefined, retry=0, needsSync=false;
const eq = rules.eq;
function snapshot(g:Character) {
  // 드롭과 레벨업은 즉시 저장하되 이미 착용한 장비의 수치는 마을에서 바뀐다.
  if (!FieldView.atHome() && !frozen && Object.keys(g.equipped).length) {
    owner=g;
    frozen={...g, grade:{...g.grade}, gear:{...g.gear}, option:{...g.option}};
  }
}
function dirty() {
  if (demo || queued) return;
  queued=true;
  queueMicrotask(()=>{
    queued=false;
    if (demo) return;
    saveShop(false);
    if (!shopStoreOk) {
      if (!retry) FieldView.tell('저장 공간이 부족해요 · 다시 저장을 시도합니다',4);
      retry=5;
    } else retry=0;
  });
}
// 처치 기록, XP, 골드, 추첨 결과를 한 복구 기록으로 확정한다.
function killReward(foe: object, fn: () => void) {
  if (demo || FieldView.field?.practice) { fn(); return; }
  if (rewarded.has(foe)) return;
  rewarded.add(foe);
  let storage;
  try { storage = J.rewardStorage(); } catch {
    // 저장소 접근 자체가 막힌 경우에도 게임은 계속되지만 저장 성공으로 표시하지 않는다.
    fn(); shopStoreOk=false; dirty(); return;
  }
  const ok = storage.batch(() => {
    fn();
    Journey.keep(); // 의뢰가 없어도 모든 처치 수를 남긴다.
    saveShop(false);
  });
  shopStoreOk=ok;
  if (!ok) {
    FieldView.tell('보상을 아직 저장하지 못했어요 · 창을 닫기 전에 저장을 확인해 주세요',5,true);
    retry=5;
    dirty();
  }
}
function loot(foe:object,kind:string,zone:string) {
  if (!rule.field || !foe || claimed.has(foe) || FieldView.field?.practice || pending || demo) return;
  const g=state();
  snapshot(g);
  const note=eq.loot(g,kind,zone);
  if (note===null) return;
  claimed.add(foe);
  dirty();
  if (note) hud.reward(note);
}
function proc(type:string,n=1) {
  if (!rule.field || !FieldView.field || FieldView.field.practice || pending || FieldView.field.phase==='down') return;
  const g=state();
  // 체험에서도 내 장비 효과를 시험할 수 있지만 사냥 기록과 과제는 적립하지 않는다.
  if (!demo && eq.progress(g,type,n)) {
    const goal=eq.goals[type];
    const ready=g.learned.includes(goal.second);
    if (ready) rules.refresh(g);
    hud.reward(data.spells.find(s=>s.id===goal.second)!.name+(ready?' 습득':' · '+g.awakeProgress[type]+'/'+goal.target));
    dirty();
  }
  if (FieldView.atHome()) return;
  const kit=owner===g && frozen ? frozen : g;
  if (!kit.equipped[type] && !Object.values(kit.equipped).includes(type)) return;
  if (eq.activate(kit,rules.level(kit).level,active,type)) {
    cached=undefined;
    needsSync=true;
    dirty();
  }
}
function clearBuffs() {
  frozen=owner=cached=undefined;
  for (const slot in active) delete active[slot];
  needsSync=false;
}
function gearTick(dt:number) {
  if (dt<=0 || !FieldView.field || FieldView.field.practice || pending) return;
  const g=state(), home=FieldView.atHome(), down=FieldView.field.phase==='down';
  if (frozen && (home || owner!==g)) { frozen=owner=cached=undefined; needsSync=true; }
  for (const slot in active) {
    if (home || down || (active[slot]-=dt)<=0) {
      delete active[slot]; cached=undefined; needsSync=true;
    }
  }
  for (const slot in g.cooldown) {
    if ((g.cooldown[slot]-=dt)<=0) { delete g.cooldown[slot]; dirty(); }
  }
  if (needsSync) {
    needsSync=false;
    syncLoadout();
    FieldView.refreshStats();
  }
  if (retry && (retry-=dt)<=0) dirty();
}

function stats() {
  const g = state();
  if (cached !== g) { bonuses = rules.stats(g,owner===g && frozen ? frozen : g,active); cached = g; }
  return bonuses;
}
function hydrate(s: any, legacy: boolean) {
  s.growth = rules.clean(s.growth) || rules.fresh(legacy);
  return s;
}

function event(type: string, n = 1, id = '') {
  if (!rule.field || FieldView.field?.practice || pending) return;
  const g = state(), before = JSON.stringify(g), old = rules.level(g), tech = g.techniques.length;
  if (type==='kill') snapshot(g);
  if (rules.apply(g, 'event', { type, n, id }) || before === JSON.stringify(g)) return;
  const now = rules.level(g);
  if (now.level > old.level) {
    const exam = now.required && old.level < now.required && now.level >= now.required;
    FieldView.tell('Lv.' + now.level + ' · 스탯 +' + (now.level-old.level) + '점' +
      (exam ? ' · 마탑에서 ' + (g.circle+1) + '서클 시험 가능' : ''), 4);
  } else if (tech < g.techniques.length) FieldView.tell('새 특기를 배웠어요 · 마탑에서 확인', 3);
  dirty();
}
function refresh(bookOnly=false) {
  if (!bookOnly) clearBuffs();
  syncLoadout();
  if (!bookOnly) {
    FieldView.refreshStats();
    FieldView.checkTowerAccess(state().circle);
    if (state().circle < 4 && FieldView.mounted()) FieldView.toggleBroom();
  }
  if (!loadout[craftSel]) craftSel = Math.max(0, loadout.findIndex(Boolean));
  craftHud(true);
}
// 격리 주소에서만 호출한다. 기존 기록을 고치지 않고 같은 승급·습득·장착 규칙을 통과시킨다.
function quick(branch:string, ids:string[]) {
  const path=data.branches.find(b=>b.id===branch);
  if (!ffMode || !path || !['frost-mage','flame-mage'].includes(path.class) || ids.length!==4 || new Set(ids).size!==4) return false;
  const g=rules.fresh();
  g.xp10=data.levels.at(-1)!*10;
  while (g.circle<9) {
    if (rules.apply(g,'promote',g.circle===5 ? branch : undefined)) return false;
    if (g.circle===3 && rules.apply(g,'job',path.class)) return false;
    if (g.circle===6 && rules.apply(g,'learn',data.spells.find(s=>s.class===g.job && s.access==='mentor')?.id)) return false;
  }
  if (!g.masters.includes(branch) || !rules.available(g).some(s=>s.circle===9 && s.branch===branch)) return false;
  if (ids.some((id,slot)=>rules.apply(g,'slot',{id,slot})) || !rules.clean(g)) return false;
  demo={...structuredClone(shopSave()),growth:g};
  magic.reset();
  return true;
}
function act(action: string, arg?: any): string {
  if (!busy || !(action==='slot' ? bookEditable() : editable()) || pending) return '마을에서 바꿀 수 있어요';
  // 대화 상대와 현재 위치를 다시 검사한다. 일반 성장 창에서는 전용 주문을 전수할 수 없다.
  if (panel === 'mentor') {
    if (!MentorTalk.theme || FieldView.mentorTheme() !== MentorTalk.theme) return '스승에게 다시 말을 걸어 주세요.';
    const job=Tower.themes[MentorTalk.theme-1].job;
    if (action==='job') {
      if (arg!==job && !data.branches.some(b=>b.class===job && b.id===arg)) return '해당 직업의 스승을 찾아가세요.';
    } else if (action==='master') {
      if (state().job!==job) return '현재 직업의 스승과 겨룰 수 있어요.';
    } else if (action==='learn' || action==='slot') {
      const id=action==='learn' ? arg : arg?.id;
      const lesson=data.spells.find(s=>s.access==='mentor' && s.class===job && s.id===id);
      if (!lesson) return '이 스승의 주문을 선택해 주세요.';
      if (action==='learn' && FieldView.towerLevel()<lesson.circle) return lesson.circle+'층 이상에서 전수받을 수 있어요.';
    } else return '대화를 마친 뒤 성장 창을 열어 주세요.';
  } else if (action==='learn') return '마탑에서 해당 직업의 스승과 대화해 주세요.';
  if (action === 'restore') {
    demo = null; magic.reset(); refresh(); return '';
  }
  // 창이 열린 뒤 위치가 달라져도 다른 지역에서 결제되지 않도록 다시 확인한다.
  const vendor = action === 'buy' ? 'merchant' : action === 'forge' ? 'smith' : null;
  if (vendor && (panel !== vendor || FieldView.trader() !== vendor))
    return vendor === 'merchant' ? '상점에서 구매할 수 있어요' : '대장간에서 강화할 수 있어요';
  const gearAction = !!vendor || ['equip','option','awake','claim'].includes(action);
  if (!vendor && gearAction && panel !== 'gear' && !(panel === 'smith' && action === 'awake'))
    return '장비창에서 바꿀 수 있어요';
  if (!gearAction && panel !== 'growth' && panel !== 'book' && panel !== 'mentor') return '마탑에서 바꿀 수 있어요';
  const s = shopSave(), old = s.growth;
  const g = structuredClone(old);
  const error = gearAction ? eq.trade(g,rules.level(g).level,action,arg) : rules.apply(g, action, arg);
  if (!error && gearAction) rules.refresh(g);
  if (error) return error;
  if (action === 'preview') {
    eq.sample(g);
    const amounts = { ...s.mats };
    for (const k of WorkshopRules.MATS) amounts[k] = 99;
    demo = { ...structuredClone(s), growth: g, mats: amounts };
    magic.reset(); refresh(); return '';
  }
  const commit = () => {
    s.growth = g;
    if (!demo) {
      saveShop(false);
      if (!shopStoreOk) {
        s.growth = old;
        return '저장하지 못해 변경을 취소했어요. 기기의 저장 공간을 확인해 주세요.';
      }
    }
    refresh(action==='slot' && !editable());
    return '';
  };
  if (action === 'promote' || action === 'job' || action === 'master') {
    pending = true;
    const finish = (pass: boolean) => {
      pending = false;
      if (!pass || !busy) return;
      if (panel==='mentor' && FieldView.mentorTheme()!==MentorTalk.theme) {
        MentorTalk.result('스승에게 다시 말을 걸어 주세요.');
        return;
      }
      const err = commit();
      if (panel==='mentor') { MentorTalk.result(err,action==='master'); return; }
      GrowthView.show(api, err || (action === 'promote' ? g.circle + '서클에 올랐어요!' :
        action === 'job' ? '새 길을 선택했어요.' : '대마법을 익혔어요.'), !!err);
    };
    // 6서클 승급과 6서클 이후 타 직업에서 처음 오는 경우에도 갈래 시험이 끝나야 한 번만 확정한다.
    const next=(g.job==='frost-mage' || g.job==='flame-mage') ? g.branch : null;
    if (action==='promote' && old.circle===5 && next) GrowthTrials.show(old,'job',next,finish);
    else GrowthTrials.show(old,action,arg,(pass:boolean)=>{
      if (pass && next && !old.passed.includes(next) && next!==arg) GrowthTrials.show(old,'job',next,finish);
      else finish(pass);
    });
    return '';
  }
  return commit();
}

function open(page?: string, focusId = '') {
  if (pending || !FieldView.on) return;
  const next: Panel = page==='lesson' ? 'book' :
    page==='mentor' || page==='gear' || page==='book' || page==='merchant' || page==='smith' ? page : 'growth';
  const first = page==='job' || page==='lesson' ? page : next;
  if (busy) {
    if (next !== 'gear' && next !== 'book' && !(panel==='mentor' && next==='growth')) return;
    MentorTalk.hide();
    panel = next;
    GrowthView.show(api, '', false, first, focusId);
    return;
  }
  if (shop.open || Journey.busy || FieldView.map?.open || FieldView.busy()) return;
  if (next === 'mentor' && (!editable() || !FieldView.mentorTheme())) return;
  if ((next === 'merchant' || next === 'smith') && (!editable() || FieldView.trader() !== next)) return;
  panel = next;
  busy = true;
  FieldView.wild.cancel();
  playing = charging = touchJump = false; charge = 0;
  for (const code of Object.keys(keys)) keys[code] = false;
  joyReset(); cleaveCancel();
  document.body.classList.remove('playing');
  pauseOverlay.classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  if (panel==='mentor') { MentorTalk.show(api,FieldView.mentorTheme()); return; }
  GrowthView.show(api, '', false, first, focusId);
}
function navigate(target: 'merchant' | 'smith') {
  if (!busy || pending || (target !== 'merchant' && target !== 'smith')) return;
  close();
  hud.navigate(target);
}
function close() {
  if (pending) { GrowthTrials.cancel(); return; }
  MentorTalk.hide(); GrowthView.hide(); busy = false;
  beginPlay(); pickCraft(craftSel);
}
function exit() {
  busy = false;
  if (pending) GrowthTrials.cancel();
  MentorTalk.hide(); GrowthView.hide(); hud.exit(); magic.reset(); clearBuffs();
  demo = null;
}

const api = {
  data, state, stats, event, quick, refresh, bookEditable, get pending(){return pending;}, loot, killReward, proc, eq, previewStats: rules.stats, mats, editable, act, open, navigate, close, exit, hydrate, sandbox,
  get busy() { return busy; }, get demo() { return demo; },
  valid: (raw: any) => !!rules.clean(raw),
  level: () => rules.level(state()), available: () => rules.available(state()),
  training: () => editable() ? rules.training(state(),stats().cost) : new Map<string,number>(),
  known: (s: typeof data.spells[number]) => state().learned.includes(s.id) && rules.allowed(state(),s),
  required: rules.required,
  castCircle: (plan: any) => rules.castCircle(plan, WorkshopRules.PROPS[plan?.prop]?.els),
  craftNames() {
    const s = shopSave();
    return s.slots.map((id: number) => {
      const recipe = WorkshopRules.find(s, id);
      return recipe ? WorkshopRules.nameOf(recipe) : '';
    });
  },
  clearSlot: (slot: number) => { state().bookSlots[slot] = null; },
  tick(dt: number) { magic.tick(dt); gearTick(dt); hud.tick(); },
  ...magic.hooks
};
export default api;
