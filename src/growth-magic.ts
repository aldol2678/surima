import gear from './equipment-magic.ts';
import Rules from './growth-rules.ts';
/* 마법서는 공방의 탄도·벽·충돌 처리를 그대로 쓴다. 적 대상의 피해와 보조 효과만 따로 싣는다. */
type Spell = (typeof import('./growth.json'))['spells'][number];
const looks: Record<string, string> = {
  sand:'earth-wind', pressure:'dense-wind', crystal:'ice', gravity:'magnet', time:'ice', space:'light',
  shadow:'cloud', word:'sound', thread:'plant', paper:'wind', spin:'storm', bounce:'bubble', friction:'earth',
  mirror:'light', glass:'ice', metal:'magnet', salt:'earth', poison:'plant', slime:'bubble', star:'lava',
  moon:'water', memory:'water-ice', luck:'lightning', clone:'light', size:'dense-earth', dream:'cloud',
  dark:'magnet', life:'plant', ink:'dense-water'
};
// 같은 주문을 단축키와 마법 칸에 동시에 올려도 마력과 재사용 시간은 하나다.
const fieldSpells: Record<string, string> = {s006:'push', s008:'stone', s009:'bolt', s020:'thunder', s030:'rain'};
const skies: Record<string, string> = {s121:'rain', s122:'drought', s123:'gale', s124:'cold', s125:'clear'};
const cooldown = new Map<string, number>();
// 전용 주문은 마법책 교체·서클 체험·타이틀 복귀로 대기시간을 지울 수 없다.
// 같은 탭에서 새로 고칠 때 남은 전투 시간만 보관한다. 기존 저장과 WS1에는 추가하지 않는다.
const fieldRest = new Map<string, number>();
const sessionKey = 'wizard-sandbox:spell-rest:v1';
if (!ffMode) {
  try {
    const rows = JSON.parse(sessionStorage.getItem(sessionKey) || '[]');
    if (Array.isArray(rows)) for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const [id,t] = row;
      if (typeof id==='string' && /^s(16[5-9]|17[0-9]|18[0-9]|19[0-6])$/.test(id) &&
          Number.isFinite(t) && t>0 && t<=180) fieldRest.set(id,t);
    }
  } catch { /* 저장소가 닫힌 탭에서도 현재 교전의 시간은 유지한다. */ }
  window.addEventListener('pagehide',()=>{
    try {
      if (fieldRest.size) sessionStorage.setItem(sessionKey,JSON.stringify([...fieldRest]));
      else sessionStorage.removeItem(sessionKey);
    } catch { /* 저장소를 사용할 수 없는 사생활 모드 */ }
  });
}
const timers = (p:any) => p.ff && !Growth.sandbox() && !FieldView.field?.practice ? fieldRest : cooldown;
let weather = 0, warning = '', until = 0;
const key = (s: Spell) => skies[s.id] ? 'weather' : s.id;
function readyIn(p: any) {
  if (!p?.skill) return 0;
  const wild = fieldSpells[p.skill.id];
  return wild ? FieldView.wildState(wild).rest * p.skill.cooldownSec : timers(p).get(key(p.skill)) || 0;
}
function advance(map: Map<string,number>, dt:number) {
  for (const [k,t] of map) {
    if (t<=dt) map.delete(k); else map.set(k,t-dt);
  }
}
function tick(dt: number) {
  if (dt <= 0) return;
  gear.tick(dt);
  advance(cooldown,dt);
  if (fieldRest.size && !Growth.sandbox() && !FieldView.field?.practice) advance(fieldRest,dt);
  if (weather > 0 && (weather -= dt) <= 0) FieldView.air.hold(null, false);
}
function reset() {
  gear.reset(); FrostFlame.reset();
  if (weather > 0) FieldView.air?.hold(null, false);
  weather = until = 0; warning = ''; cooldown.clear();
}

function adjust(p: any) {
  const a = Growth.stats();
  p.mana = Rules.manaCost(p.mana,a.cost);
  p.cast *= 1 - a.cast / 100;
  return p;
}
function named(s: Spell) {
  const ff = +s.id.slice(1);
  if (ff>=165 && ff<=196) {
    const prop = ff<=180 ? 'ice' : 'fire';
    const form = [165,166,176,177,178,179,181,182,184,186,187,192,194].includes(ff) ? 'bolt' :
      [168,170,172,173,180,188,189,190,191,195,196].includes(ff) ? 'erupt' : 'blade';
    const p = CR.compile(CR.recipe(prop,form,null,null,null,s.name));
    return adjust(Object.assign(p,{id:s.id,skill:s,ff,display:p.recipe,recipe:null,damage:s.damage,cast:s.castSec/CR.CHARGE,
      mana:s.mana,radius:[FrostFlame.radius[ff]||0,0],struct:0,push:0}));
  }
  const el = s.elements[0], prop = (s.recipe && CR.mixOf(s.recipe)) || looks[el] || el;
  const form = s.form === 'target' || s.form === 'shower' || s.id === 's161' ? 'erupt' : s.form === 'self' ? 'whirl' : s.form;
  const recipe = CR.recipe(prop, form, null, null, null, s.name);
  const p = CR.compile(recipe);
  p.skill = s; p.id = s.id;
  p.cast = s.castSec / CR.CHARGE;
  p.mana = s.mana;
  p.damage = s.damage;
  // 보조 마법의 범위 표시는 조준점과 같다. 구조물에 피해를 주는 주문만 공방의 물리력을 낸다.
  if (!s.damage || s.form === 'self') p.struct = 0;
  if (s.form === 'shower' || s.form === 'self' || s.form === 'target')
    p.radius = [2.5, s.circle >= 9 ? 10 : 5 + s.circle * .35];
  if (s.form === 'bolt' && ['lightning','luck','gravity'].includes(el)) p.homing = true;
  if (s.form === 'blade' && ['wind','glass','ink'].includes(el)) p.pierce = true;
  if (el === 'star' || el === 'size') p.lift += 4;
  if (s.access === 'mentor') {
    // 단발의 판정으로 당기거나 미는 힘은 pulse에서 한 번만 준다.
    p.push = 0;
    p.radius = [2, s.circle === 6 ? 3 : 2];
  }
  // 각성 주문은 충전량으로 피해만 달라진다. 조준 고리는 실제 판정 반경에 맞춘다.
  if (s.access === 'item') {
    const radius:Record<string,number> = {s057:3,s058:3,s060:2.8,s061:3,s063:2,s064:2.8,s066:3,s067:2.8,s068:2.7};
    if (radius[s.id]) p.radius = [radius[s.id],0];
  }
  return adjust(p);
}
function compile(slot: number, craft: any) {
  const id = Growth.state().bookSlots[slot];
  const s = id && Growth.available().find((row: Spell) => row.id === id);
  return s ? named(s) : craft && adjust(craft);
}

const effectText: Record<string, string> = {
  pull:'중심으로 당김', bind:'발 묶기', blind:'시야 차단', stop:'행동 중단', slow:'감속 지대',
  rain:'지면을 적시는 소나기', heal:'내 체력 회복', lift:'공중에 띄우기', burn:'발화', repel:'밀어내기'
};
function effect(s: Spell) {
  if (s.id === 's029') return 'rain';
  if (s.id === 's055') return 'lift';
  if (s.id === 's056') return 'stop';
  if (s.id === 's160') return 'stop';
  if (s.id === 's161') return 'repel';
  if (s.id === 's164') return 'freeze';
  const el = s.elements.at(-1)!;
  if (['gravity','dark','magnet','spin'].includes(el)) return 'pull';
  if (['thread','ink','friction','shadow','plant'].includes(el)) return 'bind';
  if (['dream','cloud','paper','light','mirror'].includes(el)) return 'blind';
  if (['word','sound','luck','lightning'].includes(el)) return 'stop';
  if (['memory','time','ice','slime','salt','metal'].includes(el)) return 'slow';
  if (s.id === 's004' || s.id === 's023') return 'slow';
  if (el === 'moon' && !s.damage) return 'rain';
  if (el === 'life' || (s.form === 'self' && !s.damage)) return 'heal';
  if (s.damage) return '';
  if (el === 'fire') return 'burn';
  if (['wind','bounce','space','clone'].includes(el)) return 'repel';
  return 'lift';
}
const rest = (s: Spell) => skies[s.id] ? 90 - .25 * Growth.stats().weather : s.cooldownSec;
const duration = () => 45 + .2 * Growth.stats().weather;
function quickCast(p: any) {
  if (p.skill?.id === 's036') { pickCraft(4); return true; }
  const wild = fieldSpells[p.skill?.id];
  if (!wild) return false;
  if (FieldView.castFromBook(wild, p.mana)) Growth.event('cast', 1, p.skill.form);
  return true;
}
function spellInfo(s: Spell) {
  if (s.id === 's036') return { effect: '가르기로 전환한 뒤 화면에 선을 그어 구조물을 자릅니다. 기존 가르기와 게이지를 공유합니다.', mana: 0, cast: 0, rest: 0 };
  const p = named(s), tag = effect(s);
  if (p.ff) return {effect:[FrostFlame.describe(p.ff),s.foe,s.damage?'기본 피해 '+s.damage:''].filter(Boolean).join(' · '),
    mana:p.mana,cast:+(p.cast*CR.CHARGE).toFixed(2),rest:rest(s)};
  if (s.access === 'mentor') return { effect: s.foe + ' · 완전 충전 피해 ' + s.damage + ' · 반경 ' + CR.radiusAt(p.radius, 1) + 'm',
    mana: p.mana, cast: +(p.cast * CR.CHARGE).toFixed(2), rest: rest(s) };
  if (s.access === 'item') return { effect: gear.info[s.id] + (s.damage ? ' · 완전 충전 총 피해 ' + s.damage : ''),
    mana: p.mana, cast: +(p.cast * CR.CHARGE).toFixed(2), rest: rest(s) };
  const what = fieldSpells[s.id] ? s.foe + ' · 들판 전용, 단축키와 대기 시간 공유' : skies[s.id] ? '들판 전체에 ' + duration() + '초 적용 · 다른 날씨와 대기 시간 공유' :
    [CR.PROPS[p.prop].name, s.form === 'self' ? '내 주변' : CR.FORMS[p.form].name, s.damage ? '완전 충전 피해 ' + s.damage : '보조',
      effectText[tag], p.homing && '유도', p.pierce && '관통', p.bounce && '반사'].filter(Boolean).join(' · ');
  return { effect: what, mana: p.mana, cast: +(p.cast * CR.CHARGE).toFixed(2), rest: rest(s) };
}
function description(s: Spell) {
  const info = spellInfo(s);
  if (s.id === 's036') return info.effect;
  return info.effect + ' / 마력 ' + info.mana + ' · 충전 ' + info.cast + '초' +
    (info.rest ? ' · 재사용 ' + info.rest + '초' : '');
}
const usesJob = (s: Spell) => s.class && s.class !== 'origin';
// 단축키·마법서·공방·가방이 같은 조건을 쓴다. 체험 종료 후 남은 이전 주문도 시전 전에 다시 확인한다.
const fieldNames: Record<string, string> = { cleave:'가르기', rain:'소나기', bolt:'번개 화살', thunder:'낙뢰' };
function lockCircle(action: any, notify = false): number {
  if (!rule.field || !action) return 0;
  const key = typeof action === 'string';
  const required = key ? Growth.required(action) : Growth.castCircle(action);
  if (required <= Growth.state().circle) {
    if (key) return 0;
    // 마법 칸을 다시 그리기 전 남은 계획도 직업·착용·각성·개별 습득을 다시 검사한다.
    const g = Growth.state(), skill = action.skill;
    if (action.ff && (!g.bookSlots.includes(skill.id) || !Growth.known(skill))) {
      if (notify) FieldView.tell('직업과 마법책의 장착 상태를 확인하세요.',2);
      return required || 1;
    }
    if (skill?.access === 'mentor') {
      if (g.job === skill.class && g.learned.includes(skill.id)) return 0;
      if (notify) FieldView.tell(skill.name + ' · 해당 직업을 선택하고 스승에게 주문을 배워야 해요.', 2);
      return required;
    }
    const els = skill?.elements ?? action.elements ?? CR.PROPS[action.prop]?.els ?? [action.prop];
    const item = Growth.data.gear.find((i: any) => els.includes(i.element));
    if (!item && skill?.access !== 'item') return 0;
    if (item && g.circle >= 4 && g.awake === item.id && Object.values(g.equipped).includes(item.id) &&
        !Growth.data.gear.some((i:any)=>i.id!==item.id && els.includes(i.element)) &&
        (skill ? g.learned.includes(skill.id) : g.learned.includes(Growth.eq.goals[item.id].first))) return 0;
    if (notify) FieldView.tell((item?.name || '장비') + ' · 4서클부터 장비를 각성하고 주문을 배워야 해요.',2);
    return 4;
  }
  if (notify) {
    const name = key ? fieldNames[action] : action.skill?.name || CR.nameOf(action.recipe || action);
    FieldView.tell(name + ' · ' + required + '서클부터 사용할 수 있어요.', 2);
  }
  return required;
}
function canCast(p: any) {
  if (lockCircle(p, true)) return false;
  const s: Spell = p.skill;
  if (!s) return true;
  if (s.access === 'item' && FieldView.atHome() && !FieldView.field.practice) {
    FieldView.tell('마을 밖에서 각성 주문을 사용할 수 있어요.', 2);
    return false;
  }
  if (readyIn(p)) { FieldView.tell('다시 쓰기까지 ' + Math.ceil(readyIn(p)) + '초', 1); return false; }
  const g = Growth.state();
  if (usesJob(s) && !g.usedClass && g.circle < 6 && !FieldView.field.practice) {
    if (warning !== s.id || performance.now() > until) {
      warning = s.id; until = performance.now() + 5000;
      FieldView.tell('지금 쓰면 원소의 길이 닫혀요. 5초 안에 다시 시전하면 확정합니다.', 5);
      return false;
    }
  }
  return true;
}

// 노출된 약점을 겨냥한 탄·칼날에만 적용한다. 장판, 연쇄와 구조물은 제외한다.
function multiplier(f: any, cast: any, at: any) {
  if (FieldView.field.practice) return 1;
  const els = CR.PROPS[cast.plan.prop].els;
  const reaction = (f.wet > 0 && (els.includes('lightning') || els.includes('ice'))) ||
    (f.burn > 0 && els.includes('water'));
  const rate = reaction ? 1 + Math.min(.3, Growth.stats().reaction / 100) : 1;
  if (!['bolt','blade'].includes(cast.plan.form) || !(f.exposed > 0 || f.act === 'stun')) return rate;
  const direct = Math.hypot(at.x - f.x, at.z - f.z) < InvasionRules.KINDS[f.kind].radius + .45;
  return direct ? 1.5 + Growth.stats().crit : rate;
}
// 탄은 충돌점, 칼날은 처음 닿은 적, 솟음은 실제로 올라온 자리가 기준이다.
function contact(cast: any, at: any, hits: number) {
  const p = cast.plan;
  gear.relay(cast,at);
  if (at && !p.ff && p.damage>0 && CR.PROPS[p.prop]?.els.includes('ice'))
    FrostFlame.contact(at,CR.radiusAt(p.radius,cast.c));
  if (!p.skill || p.form === 'wall' || cast.pulsed) return;
  if (p.form === 'blade' && !hits && !run.foes.some((f: any) =>
    !f.dead && Math.hypot(f.x - at.x, f.z - at.z) <= CR.radiusAt(p.radius, cast.c))) return;
  cast.pulsed = true;
  pulse(p, at, cast.c);
}
function pulse(p: any, spot: any, c: number) {
  const s: Spell = p.skill, tag = effect(s);
  if (!tag) return;
  const at = spot || FieldView.spot({form:'erupt'}), { x, z } = at, field = FieldView.field;
  const r = CR.radiusAt(p.radius, c), mastery = 1 + Growth.stats().mastery * .005, t = (1 + s.circle * .12) * mastery;
  if (tag === 'rain') { FieldView.pour(x,z); return; }
  if (tag === 'heal') { field.hp = Math.min(field.maxHp(), field.hp + 5 + 2 * s.circle); return; }
  if (tag === 'slow') { run.zones.push({ x, z, r, slow:.45, life:t * 2 }); return; }
  if (s.id === 's160') run.zones.push({ x, z, r, slow:.45, life:3 * mastery });
  if (s.id === 's161') field.dodgeRest = Math.max(0, field.dodgeRest - 1);
  for (const f of run.foes) {
    const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz);
    if (f.dead || f.hold || d > r || InvasionRules.KINDS[f.kind].firm === 0) continue;
    const n = (tag === 'pull' ? 1 : -1) * (6 + c * 5) / (d || 1);
    switch (tag) {
      case 'pull': case 'repel':
        f.kx += dx*n; f.kz += dz*n;
        if (s.id === 's159') f.ky += 5 + 2*c;
        break;
      case 'lift': f.ky += 5 + 2*c; break;
      case 'bind':
        f.root = Math.max(f.root || 0, s.id === 's162' ? 2 * mastery : t);
        if (s.id === 's162') f.blind = Math.max(f.blind || 0, 2 * mastery);
        break;
      case 'blind': f.blind = Math.max(f.blind || 0, t); break;
      case 'stop':
        field.dazed(f, .7*t);
        if (s.id === 's163') f.exposed = Math.max(f.exposed || 0, 3 * mastery);
        break;
      case 'freeze':
        // 직접 맞은 적은 이미 물에 젖었다. 가장자리의 적도 같은 물 → 얼음 반응을 거친다.
        if (!(f.wet > 0)) field.struck(f, 'water');
        field.struck(f, 'ice');
        break;
      case 'burn': field.struck(f, 'fire'); break;
    }
  }
}
function onCast(p: any, c: number, shot: any) {
  const s: Spell = p.skill;
  Growth.event('cast', 1, s?.form || p.form);
  if (p.mana >= 10 && FieldView.fighting()) Growth.proc('offhand');
  if (!p.ff) gear.guide(p,shot);
  if (!s) return true;
  if (usesJob(s)) Growth.event('castClass');
  if (rest(s)) timers(p).set(key(s), rest(s));
  if (p.ff) { warning=''; until=0; return false; }
  if (s.access === 'item') {
    gear.cast(p,c,shot,()=>cooldown.set(s.id, Math.min(1, cooldown.get(s.id) || 0)));
    return false;
  }
  if (skies[s.id]) {
    FieldView.air.hold(skies[s.id], false);
    weather = duration();
    FieldView.tell(s.name + ' · ' + weather + '초', 3);
    return false;
  }
  if (s.form === 'self') shot.spot = new THREE.Vector3(player.pos.x, 0, player.pos.z);
  if (p.form === 'wall' && shot.spot) pulse(p, shot.spot, c);
  return true;
}
export default { tick, reset, hooks: { gearSpeed:gear.gearSpeed, gearBlock:gear.gearBlock, compile, spellInfo, description, quickCast, canCast, lockCircle, onCast, multiplier, readyIn, contact, rest } };
