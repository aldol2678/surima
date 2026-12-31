/* 월드맵의 규칙: 가 본 땅을 40 m 칸으로 적고 기기에 남긴다. 화면은 모른다 (시험은 docs/world.test.mts)
   길이 열렸는지는 여기에 적지 않는다: 여정의 기록(journey-rules.ts)에서 거인을 이긴 적이 있는지를 본다. 그래서 옛 저장도 그대로 열린다.
   저장은 따로 둔다(wizard-sandbox:world:v1). 공방과 여정의 저장, 공유 코드는 건드리지 않는다 */
export type Seen = { v: 1; seen: string[]; forestSeen?: string[] };
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export type Area = { x0: number; x1: number; z0: number; z1: number };

const KEY = 'wizard-sandbox:world:v1', CELL = 40, FOREST_CELL = 8, MOST = 600, ID = /^-?\d{1,3},-?\d{1,3}$/;
const fresh = (): Seen => ({ v: 1, seen: [] });
// 읽은 것은 믿지 않고 하나씩 확인해 다시 쌓는다. 모양이 다르면 null
function clean(d: unknown): Seen | null {
  if (!d || typeof d !== 'object' || Array.isArray(d) || (d as Seen).v !== 1 || !Array.isArray((d as Seen).seen)) return null;
  const out = fresh(), had = new Set<string>(); for (const k of (d as Seen).seen.slice(0, MOST * 2)) if (typeof k === 'string' && ID.test(k) && !had.has(k) && had.size < MOST) { had.add(k); out.seen.push(k); }
  // Region-specific membership is never inferred from old, overlapping 40 m cells.
  const raw = (d as Seen).forestSeen; if (Array.isArray(raw)) {
    const ids = [...new Set(raw.filter(k => typeof k==='string' && ID.test(k)))].slice(0,MOST);
    if(ids.length) out.forestSeen=ids;
  }
  return out;
}
const parse = (text: string): Seen | null => { try { return clean(JSON.parse(text)); } catch (e) { return null; } };
// 읽지 못한 것은 버리고 새로 적는다: 가 본 곳은 다시 걸으면 채워진다
function open(store: Store | null): Seen { try { const raw = store ? store.getItem(KEY) : null; return raw && parse(raw) || fresh(); } catch (e) { return fresh(); } }
function keep(s: Seen, store: Store | null): boolean { try { if (!store) return false; store.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }

const cell = (x: number, z: number) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
// 지금 선 칸을 적는다. 처음 온 칸이면 true
function visit(s: Seen, x: number, z: number, region?: string): boolean {
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  let changed=false;const k=cell(x,z);
  if(!s.seen.includes(k) && s.seen.length<MOST){s.seen.push(k);changed=true;}
  if(region==='forest'){
    const r=Math.floor(x/FOREST_CELL)+','+Math.floor(z/FOREST_CELL), cells=s.forestSeen ||= [];
    if(ID.test(r) && !cells.includes(r) && cells.length<MOST){cells.push(r);changed=true;}
  }
  return changed;
}
// 그 땅(area)에서 걸을 수 있는 칸 가운데 가 본 칸의 몫 (0~1). inside(x, z): 걸을 수 있는 곳인가
function share(s: Seen, area: Area, inside: (x: number, z: number) => boolean): number {
  const had = new Set(s.seen); let all = 0, got = 0;
  for (let cz = Math.floor(area.z0 / CELL); cz * CELL < area.z1; cz++) for (let cx = Math.floor(area.x0 / CELL); cx * CELL < area.x1; cx++) {
    let land = false; for (let a = 0.125; a < 1 && !land; a += 0.25) for (let b = 0.125; b < 1 && !land; b += 0.25) { const x = (cx + a) * CELL, z = (cz + b) * CELL; land = z >= area.z0 && z < area.z1 && inside(x, z); }
    if (land) { all++; if (had.has(cx + ',' + cz)) got++; }
  }
  return all ? got / all : 0;
}
function forestShare(seen: readonly string[], area: Area, inside:(x:number,z:number)=>boolean):number{
  const had=new Set(seen),c=FOREST_CELL;let all=0,got=0;
  for(let z=Math.floor(area.z0/c);z*c<area.z1;z++)for(let x=Math.floor(area.x0/c);x*c<area.x1;x++){
    let valid=false;for(const a of [.25,.5,.75])for(const b of [.25,.5,.75]){
      const px=(x+a)*c,pz=(z+b)*c;
      if(px>=area.x0 && px<area.x1 && pz>=area.z0 && pz<area.z1 && inside(px,pz)) valid=true;
    }
    if(valid){all++;if(had.has(x+','+z))got++;}
  }
  return all?got/all:0;
}
const WorldRules = { KEY, CELL, FOREST_CELL, MOST, fresh, clean, parse, open, keep, cell, visit, share, forestShare };
export default WorldRules;
