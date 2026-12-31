/* 게임의 함수를 감싸고 푼다. 풀 때 그 자리가 아직 내 것이면 원래 함수로 되돌린다. 그 위에 남이 또 감쌌으면 건드리지 않고, 내 것은 그냥 지나가는 껍데기로 남는다.
   그래서 어떤 순서로 풀어도 남의 것을 지우거나 이미 푼 것을 되살리지 않는다. */
type Fn = (...a: any[]) => any;
function wrap(o: any, key: string, make: (was: Fn) => Fn): () => void {
  const was = o[key] as Fn; let mine: Fn | null = make(was); const shell: Fn = (...a) => (mine ?? was)(...a); o[key] = shell;
  return () => { if (!mine) return; mine = null; if (o[key] === shell) o[key] = was; };
}
const ArcHook = { wrap };
export default ArcHook;
