// 이전 W1 웹 빌드와 현재 웹 빌드를 대조하는 PC 전용 진단.
// BASE=/path/to/previous-worktree DEVICES=pc PC_ENTRY=1 OUT=/tmp/pc.jsonl node docs/w1-qa/bench.mjs
// 두 작업 트리에서 먼저 npm run build:web을 실행한다. readPixels로 인한 대기까지
// 측정하는 별도 실험이므로 기본 W1 성능 표본에 섞지 않는다.
export function pcEntryProbe() {
  document.addEventListener('click', e => {
    if (!e.target.closest?.('#field-btn')) return;
    const render = renderer.render;
    const gl = renderer.getContext();
    const pixel = new Uint8Array(4);
    const now = () => Math.round(performance.now() * 10) / 10;
    const probe = window.w1.pcEntry = {early:0};
    renderer.render = function(...args) {
      if (args[0] !== scene || args[1] !== camera || !rule.field) return render.apply(this,args);
      if (wantPlay && !started) probe.early++;
      const start = now();
      const result = render.apply(this,args);
      const submitted = now();
      const {moved,castRender} = window.w1;
      const kind = moved && !probe.move ? 'move' : castRender && !probe.cast ? 'cast' : null;
      if (kind && renderer.getRenderTarget() === null) {
        gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const finished = now();
        const {calls,triangles,points} = renderer.info.render;
        probe[kind] = {start,submitted,finished,calls,triangles,points,programs:renderer.info.programs.length};
        if (kind === 'cast') renderer.render = render;
      }
      return result;
    };
  },true);
}
