/* Production mesh contract: actual field, not the lab overlay. */
import assert from 'node:assert/strict';
import B from './invasion.bot.js';
const s = await B.serve({fieldOnly:true}), b = await B.launch();
try {
  for (const [width,height,touch] of [[960,540,false],[390,844,true],[320,568,true],[568,320,true]] as const) {
    const p = await B.open(b,s.url,{vp:{width,height},touch,fieldOnly:true});
    try {
      const r = await p.evaluate(() => {
        canvas.requestPointerLock = () => {};
        enterField(); __T.frames(5);
        const V = FieldView, f = V.field.boss, S = FieldLand.foeShapes();
        const names = ['giantBody','giantHead','giantArm','giantFist','giantLeg','giantLeg'];
        const shape = names.map(n => { const g = S[n].build(); const result = [g.index.count/3,g.attributes.position.count]; g.dispose(); return result; });
        const slot = [...V.set.free.giant,...[...V.views.values()].filter(v=>v.f.kind==='giant').map(v=>v.slot)][0];
        const live = slot.map(i => V.set.beasts.getGeometryRangeAt(V.set.beasts.getGeometryIdAt(i)).indexCount/3);
        const thumb = V.beastArt('giant',true);
        return {shape,live,hp:f.hp,home:[f.hx,f.hz],thumb:!!thumb,trial:!!document.getElementById('giant-trial')||'giantTrial' in window,error:document.getElementById('error-box')!.textContent};
      });
      assert.deepEqual(r.live,[1734,616,683,950,473,473]);
      assert.deepEqual(r.shape.map(x=>x[0]),r.live);
      assert.equal(r.hp,950);
      assert.equal(r.thumb,true);
      assert.equal(r.trial,false);
      assert.equal(r.error,'');
      assert.deepEqual(p.logs,[]);
      console.log(width+'x'+height,JSON.stringify(r));
    } finally { await p.context().close(); }
  }
} finally { await b.close(); s.close(); }
