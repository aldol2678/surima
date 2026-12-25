/* 실험일지(M0): 섬에 남은 실험의 증거 셋을 모으고 마을에서 맞춰 본다. 셈과 저장만 한다. 화면은 evidence-view.ts, 보이는 글은 evidence.json (시험은 docs/evidence.test.mts)
   증거는 그 자리에서 단추를 눌러야만 적힌다. 지나가기, 지도, 도감(foes)의 만남과 처치 수는 여기로 들어오지 않는다.
   저장은 따로 둔다(wizard-sandbox:exp:v1). 옛 저장에서 짐작해 채우지 않는다. id는 저장에 남으니 바꾸지 않고, 없앤 id를 다시 쓰지 않는다 */
export type Kind = 'R' | 'W' | 'E'; // 기록 · 흔적 · 관찰
export type About = 'sky' | 'land' | 'life';
// how: 얻은 방법, got: 모았는가, seen: 본 것 (흔적은 돌마다, 관찰은 본 적의 종류)
export type Note = { zone: string; kind: Kind; how: string; got: boolean; seen: string[] };
export type Log = { v: 1; notes: Record<string, Note>; solved: boolean };
export type Spot = { x: number; z: number };
export type Beast = Spot & { kind: string; dead?: boolean };
// 지금 여기. clear: 그 적과 나 사이가 트였고 화면 안에 있는가 (본편이 잰다)
export type Here = { me: Spot; open: boolean; zoneOf(z: number): { id: string }; foes: readonly Beast[]; clear(f: Beast): boolean };
export type Offer = { id: string; mark: string; foe: Beast | null };
// 거절하는 까닭. had는 이미 적은 것이다
export type Why = '' | 'had' | 'far' | 'zone' | 'shut' | 'dead' | 'kind' | 'hidden';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const EvidenceRules = (() => {
  const KEY = 'wizard-sandbox:exp:v1', MOST = 64, ID = /^exp(\.[a-z0-9-]+)+$/, WORD = /^[a-z][a-z0-9-]{0,23}$/;
  const R = 'exp.meadow.r', E = 'exp.meadow.e', W = 'exp.valley.w', IDS = [R, E, W];
  const TABLE: Record<string, { zone: string; kind: Kind; how: string; about: About }> = {
    [R]: { zone: 'meadow', kind: 'R', how: 'read', about: 'sky' }, [E]: { zone: 'meadow', kind: 'E', how: 'watch', about: 'life' }, [W]: { zone: 'valley', kind: 'W', how: 'compare', about: 'land' },
  };
  const BEASTS = ['fox', 'horn', 'spore'], REACH = 2.6, NEAR = 12;
  /* 자리: 셋 다 적이 가장 멀리 배회해도 알아채는 거리의 밖이고(시험이 셈한다), 부서지는 물건이 아니다. r·h는 몸이 부딪히는 크기
     물때 돌 둘은 방앗간과 다리 사이의 서쪽 둑에 있다. mark: 물때의 높이(m) */
  const BOARD = { x: -42, z: 169, r: 0.55, h: 1.7 }, STONES: Record<string, Spot & { r: number; h: number; mark: number }> = { high: { x: 4, z: 486, r: 0.5, h: 2.3, mark: 1.7 }, low: { x: 3.2, z: 491.2, r: 0.5, h: 1.7, mark: 0.75 } }, MARKS = Object.keys(STONES);
  const solids = () => [BOARD, ...Object.values(STONES)].map(s => [s.x, s.z, s.r, s.h]);
  const isObj = (d: unknown): d is Record<string, unknown> => !!d && typeof d === 'object' && !Array.isArray(d), gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

  /* ---------------- 읽고 쓰기 ----------------
     읽은 것은 믿지 않고 다시 쌓는다. 아는 id는 표와 맞아야 하고, 모르는 id는 모양만 맞으면 그대로 둔다 (새 버전의 기록이 옛 버전을 거치며 사라지지 않는다) */
  const fresh = (): Log => ({ v: 1, notes: {}, solved: false });
  const has = (s: Log, id: string) => !!s.notes[id]?.got, all = (s: Log) => IDS.every(id => has(s, id)), count = (s: Log) => IDS.filter(id => has(s, id)).length;
  function note(id: string, d: unknown): Note | null {
    if (!ID.test(id) || !isObj(d) || typeof d.zone !== 'string' || !WORD.test(d.zone) || typeof d.how !== 'string' || !WORD.test(d.how) || d.kind !== 'R' && d.kind !== 'W' && d.kind !== 'E') return null;
    const seen = [...new Set(Array.isArray(d.seen) ? d.seen.filter((k): k is string => typeof k === 'string' && WORD.test(k)) : [])].slice(0, 8), out: Note = { zone: d.zone, kind: d.kind, how: d.how, got: d.got === true, seen }, t = TABLE[id]; if (!t) return out;
    if (t.zone !== out.zone || t.kind !== out.kind || t.how !== out.how) return null;
    if (id === R) return out.got ? { ...out, seen: [] } : null;
    if (id === E) { out.seen = seen.filter(k => BEASTS.includes(k)).slice(0, 1); return out.got && out.seen.length ? out : null; }
    out.seen = MARKS.filter(k => seen.includes(k)); out.got = out.seen.length === MARKS.length; return out.seen.length ? out : null; // 둘을 다 보아야 견준 것이다
  }
  function clean(d: unknown): Log | null {
    if (!isObj(d) || d.v !== 1 || !isObj(d.notes)) return null; const s = fresh();
    for (const id of Object.keys(d.notes).slice(0, MOST)) { const n = note(id, d.notes[id]); if (n) s.notes[id] = n; }
    s.solved = d.solved === true && all(s); return s;
  }
  const parse = (text: string): Log | null => { try { return clean(JSON.parse(text)); } catch (e) { return null; } };
  // 읽지 못한 저장본은 journey-rules.ts와 같은 방식으로 옆자리(…:broken)에 옮긴다. 옮기지 못하면 잠그고 덮어쓰지 않는다
  function aside(o: { locked: boolean }, store: Store | null) {
    try {
      const raw = store ? store.getItem(KEY) : null; if (!raw || parse(raw)) { o.locked = false; return; }
      for (let i = 1; i <= 99 && store; i++) { const k = KEY + ':broken' + (i > 1 ? i : ''), was = store.getItem(k); if (was === null) store.setItem(k, raw); if (was === null || was === raw) { o.locked = false; return; } }
    } catch (e) { /* 자리가 없다 */ }
  }
  function open(store: Store | null) {
    const o = { save: fresh(), broken: false, ok: !!store, locked: false }; let raw: string | null = null; try { raw = store ? store.getItem(KEY) : null; } catch (e) { o.ok = false; }
    if (!raw) return o; const s = parse(raw); if (s) { o.save = s; return o; }
    o.broken = o.locked = true; aside(o, store); if (o.locked) o.ok = false; return o;
  }
  type Book = ReturnType<typeof open>;
  function keep(o: Book, store: Store | null) { if (o.locked) aside(o, store); if (o.locked || !store) return o.ok = false; try { store.setItem(KEY, JSON.stringify(o.save)); o.ok = true; } catch (e) { o.ok = false; } return o.ok; }

  /* ---------------- 그 자리에서 적기 ---------------- */
  const line = (id: string): Note => { const t = TABLE[id]; return { zone: t.zone, kind: t.kind, how: t.how, got: false, seen: [] }; };
  // 지금 이것을 할 수 있는가. 누르는 순간에 한 번 더 묻는다
  function why(s: Log, h: Here, o: Offer): Why {
    const t = TABLE[o.id]; if (!t) return 'kind'; if (h.zoneOf(h.me.z).id !== t.zone) return 'zone';
    if (o.id === E) {
      const f = o.foe; if (!f || !BEASTS.includes(f.kind)) return 'kind'; if (f.dead) return 'dead'; if (h.zoneOf(f.z).id !== t.zone) return 'zone';
      return gap(h.me, f) > NEAR ? 'far' : !h.clear(f) ? 'hidden' : has(s, E) ? 'had' : '';
    }
    const at = o.id === R ? BOARD : STONES[o.mark]; if (!at) return 'kind'; if (gap(h.me, at) > REACH) return 'far';
    if (t.zone === 'valley' && !h.open) return 'shut'; return has(s, o.id) || s.notes[o.id]?.seen.includes(o.mark) ? 'had' : '';
  }
  // 손이 닿는 것 하나. 기록판과 물때 돌은 다시 읽을 수 있어 적은 뒤에도 나온다
  function offer(s: Log, h: Here): Offer | null {
    if (gap(h.me, BOARD) <= REACH) return { id: R, mark: '', foe: null };
    const mark = MARKS.filter(k => gap(h.me, STONES[k]) <= REACH).sort((a, b) => gap(h.me, STONES[a]) - gap(h.me, STONES[b]))[0]; if (mark) return { id: W, mark, foe: null };
    if (has(s, E)) return null; let best: Offer | null = null, far = NEAR;
    for (const f of h.foes) { const d = gap(h.me, f); if (d > far) continue; const o = { id: E, mark: '', foe: f }; if (!why(s, h, o)) { best = o; far = d; } } return best;
  }
  // 적는다. 까닭이 있으면 아무것도 바꾸지 않고 그 까닭을 돌려준다
  function take(s: Log, h: Here, o: Offer): Why {
    const no = why(s, h, o); if (no) return no; const n = s.notes[o.id] || (s.notes[o.id] = line(o.id));
    if (o.id === E) n.seen = [o.foe!.kind]; if (o.id === W) n.seen = MARKS.filter(k => k === o.mark || n.seen.includes(k)); n.got = o.id !== W || n.seen.length === MARKS.length; return '';
  }

  /* ---------------- 마을에서 맞춰 보기 ----------------
     고른 것이 틀리면 어느 증거가 어긋났는지만 알려 준다. 잃는 것도 받는 것도 없다 */
  function check(s: Log, home: boolean, picks: Record<string, string>): { ok: boolean; why: '' | 'home' | 'lack' | 'pick' | 'wrong'; id: string } {
    if (!home) return { ok: false, why: 'home', id: '' }; const lack = IDS.find(id => !has(s, id)); if (lack) return { ok: false, why: 'lack', id: lack };
    const none = IDS.find(id => !picks[id]); if (none) return { ok: false, why: 'pick', id: none }; const bad = IDS.find(id => picks[id] !== TABLE[id].about); if (bad) return { ok: false, why: 'wrong', id: bad };
    s.solved = true; return { ok: true, why: '', id: '' };
  }

  /* ---------------- 내보내기 코드 ----------------
     여정이 담기는 배열(journey-rules.ts의 pack)의 여섯째 칸에 담는다. 옛 게임은 그 칸을 읽지 않고, 옛 코드에는 그 칸이 없다(null) */
  const SLOT = 5;
  function pack(s: Log): unknown { return [1, Object.entries(s.notes).map(([id, n]) => [id, n.zone, n.kind, n.how, n.got ? 1 : 0, n.seen]), s.solved ? 1 : 0]; }
  function unpack(more: unknown): Log | null {
    const d = Array.isArray(more) ? more[SLOT] : null; if (!Array.isArray(d) || d[0] !== 1 || !Array.isArray(d[1])) return null; const notes: Record<string, unknown> = {};
    for (const n of d[1]) if (Array.isArray(n) && typeof n[0] === 'string' && ID.test(n[0])) notes[n[0]] = { zone: n[1], kind: n[2], how: n[3], got: n[4] === 1, seen: n[5] }; return clean({ v: 1, notes, solved: d[2] === 1 });
  }
  return { KEY, R, E, W, IDS, TABLE, BEASTS, REACH, NEAR, BOARD, STONES, MARKS, SLOT, solids, fresh, clean, parse, open, keep, has, all, count, why, offer, take, check, pack, unpack };
})();
export default EvidenceRules;
