/* 마탑과 필드의 접점. 체험에 들어갈 때 공방 전체를 복제하고 저장·내보내기는 원본만 쓴다. */
import data from './growth.json';
import Rules from './growth-rules.ts';
import magic from './growth-magic.ts';
import hud from './growth-hud.ts';

const rules = Rules.create(data);
type Character = ReturnType<typeof rules.fresh>;
let demo: any = null, busy = false, pending = false, queued = false;
const state = (): Character => shopSave().growth;
const mats = () => shopSave().mats;
const sandbox = () => !!demo;
const editable = () => FieldView.atHome() && !FieldView.field.practice;
let cached: Character | undefined, bonuses: ReturnType<typeof rules.stats>;
function stats() {
  const g = state();
  if (cached !== g) { bonuses = rules.stats(g); cached = g; }
  return bonuses;
}
function hydrate(s: any, legacy: boolean) {
  s.growth = rules.clean(s.growth) || rules.fresh(legacy);
  return s;
}

function event(type: string, n = 1, id = '') {
  if (!rule.field || FieldView.field?.practice || pending) return;
  const g = state(), before = JSON.stringify(g), old = rules.level(g), tech = g.techniques.length;
  if (rules.apply(g, 'event', { type, n, id }) || before === JSON.stringify(g)) return;
  const now = rules.level(g);
  if (now.level > old.level) {
    const exam = now.required && old.level < now.required && now.level >= now.required;
    FieldView.tell('Lv.' + now.level + ' · 스탯 +' + (now.level-old.level) + '점' +
      (exam ? ' · 마탑에서 ' + (g.circle+1) + '서클 시험 가능' : ''), 4);
  } else if (tech < g.techniques.length) FieldView.tell('새 특기를 배웠어요 · 마탑에서 확인', 3);
  if (!demo && !queued) {
    queued = true;
    queueMicrotask(() => { queued = false; saveShop(false); });
  }
}
function refresh() {
  syncLoadout();
  FieldView.refreshStats();
  if (state().circle < 4 && FieldView.mounted()) FieldView.toggleBroom();
  if (!loadout[craftSel]) craftSel = Math.max(0, loadout.findIndex(Boolean));
  craftHud(true);
}
function act(action: string, arg?: any): string {
  if (!busy || !editable() || pending) return '마을에서 바꿀 수 있어요';
  if (action === 'restore') {
    demo = null; magic.reset(); refresh(); return '';
  }
  const s = shopSave(), old = s.growth, oldMats = s.mats;
  const g = structuredClone(old), amounts = { ...oldMats };
  const error = rules.apply(g, action, arg);
  if (error) return error;
  if (action === 'preview') {
    for (const k of WorkshopRules.MATS) amounts[k] = 99;
    demo = { ...structuredClone(s), growth: g, mats: amounts };
    magic.reset(); refresh(); return '';
  }
  const commit = () => {
    s.growth = g; s.mats = amounts;
    if (!demo) {
      saveShop(false);
      if (!shopStoreOk) {
        s.growth = old; s.mats = oldMats;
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
      const err = commit();
      GrowthView.show(api, err || (action === 'promote' ? g.circle + '서클에 올랐어요!' :
        action === 'job' ? '새 길을 선택했어요.' : '대마법을 익혔어요.'), !!err);
    });
    return '';
  }
  return commit();
}

function open(page?: string) {
  if (busy || !FieldView.on || shop.open || Journey.busy || FieldView.map?.open || FieldView.busy()) return;
  busy = true;
  FieldView.wild.cancel();
  playing = charging = touchJump = false; charge = 0;
  for (const code of Object.keys(keys)) keys[code] = false;
  joyReset(); cleaveCancel();
  document.body.classList.remove('playing');
  pauseOverlay.classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  GrowthView.show(api, '', false, page === 'book' ? 'book' : 'growth');
}
function close() {
  if (pending) { GrowthTrials.cancel(); return; }
  GrowthView.hide(); busy = false;
  beginPlay(); pickCraft(craftSel);
}
function exit() {
  busy = false;
  if (pending) GrowthTrials.cancel();
  GrowthView.hide(); hud.exit(); magic.reset();
  demo = null;
}

const api = {
  data, state, stats, event, mats, editable, act, open, close, exit, hydrate, sandbox,
  get busy() { return busy; }, get demo() { return demo; },
  valid: (raw: any) => !!rules.clean(raw),
  level: () => rules.level(state()), available: () => rules.available(state()),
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
  tick(dt: number) { magic.tick(dt); hud.tick(); },
  ...magic.hooks
};
export default api;
