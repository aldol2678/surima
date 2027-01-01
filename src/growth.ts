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
let cached: Character | undefined, bonuses: ReturnType<typeof rules.stats>;
const claimed = new WeakSet<object>(), rewarded = new WeakSet<object>();
const active:Record<string,number>={};
let frozen:Character|undefined, owner:Character|undefined, retry=0, needsSync=false;
const eq = rules.eq;
const evolutionEnabled=new URLSearchParams(location.search).get('gearEvolution')==='1';
const effects=eq.combat(active,evolutionEnabled);
function relic(id:string,source:object) {
  if (!source || !rule.field || !FieldView.field || FieldView.field.practice || FieldView.atHome() ||
      FieldView.field.phase!=='play' || pending) return;
  const g=state();
  snapshot(g);
  const kit=owner===g && frozen ? frozen : g;
  const before=g.evoCooldown;
  const name=demo ? eq.activate(kit,rules.level(kit).level,active,id) : effects.trigger(g,kit,rules.level(kit).level,id,source,n=>FieldView.refundRune(n));
  if (!name) return;
  if (!before && g.evoCooldown) hud.reward(name+' · 진화 '+g.evoCount[id]+'/10');
  cached=undefined;
  needsSync=true;
  dirty();
}
function directHit(source:object,target:object,boss:boolean) {
  if (demo || FieldView.field.practice || FieldView.atHome()) return 0;
  const damage=effects.hit(source,target,boss);
  if (active.stagger) cached=undefined;
  return damage;
}
function snapshot(g:Character) {
  // 드롭과 레벨업은 즉시 저장하되 이미 착용한 장비의 수치는 마을에서 바뀐다.
  if (!FieldView.atHome() && owner!==g && Object.keys(g.equipped).length) {
    if (owner) clearBuffs();
    owner=g;
    frozen={...structuredClone(g),cooldown:g.cooldown};
  }
}
function dirty() {
  if (demo || queued) return;
  const target=state();
  queued=true;
  queueMicrotask(()=>{
    queued=false;
    if (demo || state()!==target) return;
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
  const {stones,promotion}=g;
  const note=eq.loot(g,kind,zone);
  if (note===null) return;
  claimed.add(foe);
  dirty();
  const parts=[note,g.stones>stones?'단련석 +'+(g.stones-stones):'',promotion!==g.promotion?'영웅 승급권 획득':''];
  if (parts.some(Boolean)) hud.reward(parts.filter(Boolean).join(' · '));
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
  if (!kit.equipped[type]) return;
  if (eq.activate(kit,rules.level(kit).level,active,type)) {
    cached=undefined;
    needsSync=true;
    dirty();
  }
}
function clearBuffs() {
  frozen=owner=cached=undefined;
  effects.clear();
  needsSync=false;
}
function gearTick(dt:number) {
  if (FieldView.field?.practice) { clearBuffs(); return; }
  if (dt<=0 || !FieldView.field || pending) return;
  const g=state(), home=FieldView.atHome(), down=FieldView.field.phase==='down';
  if (home || down || (owner && owner!==g)) {
    if (frozen || Object.keys(active).length) { clearBuffs(); needsSync=true; }
  }
  effects.tick(dt);
  if (g.evoCooldown>0) {
    const before=Math.ceil(g.evoCooldown);
    g.evoCooldown-=dt;
    if (before!==Math.ceil(g.evoCooldown)) dirty();
    if (g.evoCooldown<=1e-9) { g.evoCooldown=0; dirty(); }
  }
  for (const slot in active) {
    if (home || down || (active[slot]-=dt)<=0) {
      delete active[slot]; cached=undefined; needsSync=true;
    }
  }
  for (const slot in g.cooldown) {
    if ((g.cooldown[slot]-=dt)<=1e-9) { delete g.cooldown[slot]; dirty(); }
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
  const growth=s.growth===undefined ? rules.fresh(legacy) : rules.clean(s.growth);
  if (!growth) throw Error('성장 저장을 읽을 수 없어요');
  s.growth=growth;
  clearBuffs();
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
function refresh() {
  clearBuffs();
  syncLoadout();
  FieldView.refreshStats();
  FieldView.checkTowerAccess(state().circle);
  if (state().circle < 4 && FieldView.mounted()) FieldView.toggleBroom();
  if (!loadout[craftSel]) craftSel = Math.max(0, loadout.findIndex(Boolean));
  craftHud(true);
}
function act(action: string, arg?: any): string {
  if (!busy || !editable() || pending) return '마을에서 바꿀 수 있어요';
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
      if (!data.spells.some(s=>s.access==='mentor' && s.class===job && s.id===id)) return '이 스승의 주문을 선택해 주세요.';
    } else return '대화를 마친 뒤 성장 창을 열어 주세요.';
  } else if (action==='learn') return '마탑에서 해당 직업의 스승과 대화해 주세요.';
  if (action === 'restore') {
    demo = null; magic.reset(); refresh(); return '';
  }
  // 창이 열린 뒤 위치가 달라져도 다른 지역에서 결제되지 않도록 다시 확인한다.
  const vendor = action === 'buy' ? 'merchant' : action === 'forge' ? 'smith' : null;
  if (vendor && (panel !== vendor || FieldView.trader() !== vendor))
    return vendor === 'merchant' ? '상점에서 구매할 수 있어요' : '대장간에서 강화할 수 있어요';
  const gearAction = !!vendor || ['equip','option','allocation','awake','claim','style','millMain','evolve'].includes(action);
  if (!vendor && gearAction && panel !== 'gear' && !(panel === 'smith' && ['allocation','awake'].includes(action)))
    return '장비창에서 바꿀 수 있어요';
  if (!gearAction && panel !== 'growth' && panel !== 'book' && panel !== 'mentor') return '마탑에서 바꿀 수 있어요';
  const s = shopSave(), old = s.growth;
  if (!demo && gearAction) {
    try {
      if (!J.writer()) return '다른 탭을 닫고 새로고침해 주세요.';
      if (!J.rewardStorage().retry()) return '저장 중인 보상이 있어요. 저장 공간을 확인하세요.';
    } catch { return '저장소에 접근할 수 없어요.'; }
  }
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
    if (s!==shopSave() || old!==s.growth) return '저장이 바뀌었어요. 다시 확인하세요.';
    s.growth = g;
    if (!demo) {
      saveShop(false);
      if (!shopStoreOk) {
        s.growth = old;
        if (!J.writer()) return '다른 탭을 닫고 새로고침해 주세요.';
        return '저장하지 못해 변경을 취소했어요. 기기의 저장 공간을 확인해 주세요.';
      }
    }
    refresh();
    return '';
  };
  if (action === 'promote' || action === 'job' || action === 'master') {
    pending = true;
    GrowthTrials.show(old, action, arg, (pass: boolean) => {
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

function canProgress(id:string) {
  if (demo || !FieldView.field || FieldView.field.practice || FieldView.atHome()) return false;
  if (id==='giant-staff' || id==='giant-charm')
    return !!FieldView.rain?.pillars.length || state().circle>=rules.required('stone');
  if (id==='mill-boots') return run.foes.some((f:any)=>!f.dead && (f.mill || f.kind.startsWith('isle-')));
  return true;
}

const api = {
  canProgress,relic,directHit,evolutionEnabled,absorb:effects.absorb,slow:effects.slow,
  data, state, stats, event, loot, killReward, proc, eq, previewStats: rules.stats, mats, editable, act, open, navigate, close, exit, hydrate, sandbox,
  get busy() { return busy; }, get demo() { return demo; },
  valid: (raw: any) => !!rules.clean(raw),
  level: () => rules.level(state()), available: () => rules.available(state()),
  training: () => editable() ? rules.training(state(),stats().cost) : new Map<string,number>(),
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
