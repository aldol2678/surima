/* 월드맵의 규칙: 가 본 땅을 40 m 칸으로 적고 기기에 남긴다. 화면은 모른다 (시험은 docs/world.test.mts)
   길이 열렸는지는 여기에 적지 않는다: 여정의 기록(journey-rules.ts)에서 거인을 이긴 적이 있는지를 본다. 그래서 옛 저장도 그대로 열린다.
   저장은 따로 둔다(wizard-sandbox:world:v1). 공방과 여정의 저장, 공유 코드는 건드리지 않는다 */
export type Seen = { v: 1; seen: string[] };
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export type Area = { x0: number; x1: number; z0: number; z1: number };

const KEY = 'wizard-sandbox:world:v1', CELL = 40, MOST = 600, ID = /^-?\d{1,3},-?\d{1,3}$/;
const fresh = (): Seen => ({ v: 1, seen: [] });
// 읽은 것은 믿지 않고 하나씩 확인해 다시 쌓는다. 모양이 다르면 null
function clean(d: unknown): Seen | null {
  if (!d || typeof d !== 'object' || Array.isArray(d) || (d as Seen).v !== 1 || !Array.isArray((d as Seen).seen)) return null;
  const out = fresh(), had = new Set<string>(); for (const k of (d as Seen).seen.slice(0, MOST * 2)) if (typeof k === 'string' && ID.test(k) && !had.has(k) && had.size < MOST) { had.add(k); out.seen.push(k); } return out;
}
const parse = (text: string): Seen | null => { try { return clean(JSON.parse(text)); } catch (e) { return null; } };
// 읽지 못한 것은 버리고 새로 적는다: 가 본 곳은 다시 걸으면 채워진다
function open(store: Store | null): Seen { try { const raw = store ? store.getItem(KEY) : null; return raw && parse(raw) || fresh(); } catch (e) { return fresh(); } }
function keep(s: Seen, store: Store | null): boolean { try { if (!store) return false; store.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }

const cell = (x: number, z: number) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
// 지금 선 칸을 적는다. 처음 온 칸이면 true
function visit(s: Seen, x: number, z: number): boolean { const k = cell(x, z); if (s.seen.includes(k) || s.seen.length >= MOST) return false; s.seen.push(k); return true; }
// 그 땅(area)에서 걸을 수 있는 칸 가운데 가 본 칸의 몫 (0~1). inside(x, z): 걸을 수 있는 곳인가
function share(s: Seen, area: Area, inside: (x: number, z: number) => boolean): number {
  const had = new Set(s.seen); let all = 0, got = 0;
  for (let cz = Math.floor(area.z0 / CELL); cz * CELL < area.z1; cz++) for (let cx = Math.floor(area.x0 / CELL); cx * CELL < area.x1; cx++) {
    let land = false; for (let a = 0.125; a < 1 && !land; a += 0.25) for (let b = 0.125; b < 1 && !land; b += 0.25) { const x = (cx + a) * CELL, z = (cz + b) * CELL; land = z >= area.z0 && z < area.z1 && inside(x, z); }
    if (land) { all++; if (had.has(cx + ',' + cz)) got++; }
  }
  return all ? got / all : 0;
}
const WorldRules = { KEY, CELL, MOST, fresh, clean, parse, open, keep, cell, visit, share };
export default WorldRules;
