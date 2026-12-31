// node docs/arc-field.test.mts
// #89의 조준, 시드, 타격 경계와 적 예고 보존. 실전 MP와 적중은 frost-flame.e2e.mts에서 검사한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Aim from '../src/arc-aim.ts';
import Blizzard from '../src/arc-blizzard-rules.ts';
import Prison from '../src/arc-prison-rules.ts';
import Glacier from '../src/arc-glacier-rules.ts';
import Score from '../src/arc-score.ts';

const source = (file: string) => readFileSync(new URL('../src/' + file,import.meta.url),'utf8');
const from = { x: 7, y: 0, z: 18 }, ground = (x: number, z: number) => Math.sin(x / 6) + Math.cos(z / 6);
function stages(yaw: number,grade: 'high'|'mid'|'low',seed: number) {
  const ahead = Aim.ahead(yaw);
  const aim = (d: number,radius: number,hold: number) => {
    const x = from.x + ahead.x * d, z = from.z + ahead.z * d;
    return { from, at: { x, y: ground(x,z), z }, yaw, radius, hold };
  };
  const opt = { seed, grade, ground };
  return {
    lane: Blizzard.stage({ ...opt, aim: aim(18,3.35,2.25), tip: { ...from, y: 1.6 } }),
    prison: Prison.stage({ ...opt, aim: aim(12,3.5,1.225) }),
    glacier: Glacier.stage({ ...opt, aim: aim(12,5.5,1) }),
  };
}

test('빙결 3종의 조준 방향·타격 범위·시각은 품질과 시드에 무관하다', () => {
  for (const yaw of [0, Math.PI / 2, -1.1]) for (const grade of ['high','mid','low'] as const) {
    const s = stages(yaw,grade,123);
    assert.deepEqual(s, stages(yaw,grade,123));
    for (const {lane:b,prison:p,glacier:g} of [s,stages(yaw,grade,257)]) {
      const point = (d: number,w: number) => [
        from.x + d*b.ahead.x + w*b.right.x,
        from.z + d*b.ahead.z + w*b.right.z,
      ] as const;
      assert.equal(Blizzard.covers(b,...point(-0.1,0)),false);
      assert.equal(Blizzard.covers(b,...point(18.1,0)),false);
      assert.equal(Blizzard.covers(b,...point(17.999,0),86/60),false);
      assert.equal(Blizzard.covers(b,...point(17.999,0),87/60),true);
      for (const d of [0.2,4,9,17.9]) {
        const w = 1.1 + 2.25 * (d/18)**0.72;
        assert(Blizzard.covers(b,...point(d,w-0.01)));
        assert(!Blizzard.covers(b,...point(d,w+0.01)));
      }
      for (const [offset,inside] of [[-0.01,true],[0.01,false]] as const) {
        assert.equal(Prison.covers(p,...point(12,3.5+offset)),inside);
        assert.equal(Glacier.covers(g,...point(12,5.5+offset)),inside);
      }
      assert.equal(p.spears.length,6);
      assert(p.panes.every(pane => Prison.covers(p,pane.a0.x,pane.a0.z)));
      assert.deepEqual([p.T.hits[0],p.T.chain0,Prison.CLOSED,p.T.shatter].map(t=>Math.ceil(t*60)),[52,89,178,251]);
      for (const [tick,threshold] of [[143,g.T.peak],[205,g.T.break0]]) {
        assert(Glacier.tau((tick-1)/60) < threshold);
        assert(Glacier.tau(tick/60) >= threshold);
      }
      for (const stage of [b,p,g]) {
        assert.equal(stage.score.length,6.5);
        const player = Score.play(stage.score);
        player.held=true;
        assert.deepEqual(player.step(30),[]);
        assert.equal(player.t,0);
        for (const tick of [1,143,205,251,390]) {
          player.seek(tick/60);
          assert.equal(player.t,tick/60);
        }
        assert.equal(player.state,'done');
      }
    }
  }
  assert.throws(()=>stages(NaN,'low',123));
});

test('적의 공격 예고를 남기고 땅·풀·꽃에 같은 서리를 쓴다', () => {
  const keep = (name:string) => /\bKEEP = (\d+)/.exec(source(name))![1];
  assert.equal(keep('arc-warn.ts'),keep('vfx-parts.ts'));
  for (const name of ['arc-road','arc-ice','arc-swirl','arc-flare','arc-mote','prison-sheet','prison-pane','prison-crystal',
    'glacier-crack','glacier-ice','glacier-shard','glacier-mist','glacier-glow','glacier-spark']) {
    assert.match(source('shaders/'+name+'.glsl'),/\b(onWarn|seeWarn)\(/,name);
  }
  assert.match(source('arc-warn.ts'), /'uKeepHeight'/);
  assert.match(source('arc-host.ts'), /seeWarn\(cameraPosition \+ vRay\)/);
  const land = source('field-land.ts');
  for (const [part,n] of [['HELPER',3],['READ',2],['GROUND',1],['PETAL',1],['GRASS',1]] as const)
    assert.equal(land.split('Frost.'+part).length-1,n);
  assert.match(source('arc-frost.ts'),/uFrostWay\.z, 0\.0, 1\.0\), 0\.72\)/);
  assert.match(source('shaders/arc-road.glsl'),/uRoad\.x, 0\.0, 1\.0\), 0\.72\)/);
});


test('유휴 시간에 나눠 굽는 잡음은 원본 #89와 같고 다음 주문에서 다시 굽지 않는다', () => {
  assert.equal(Score.primeGrain(),false);
  Score.cancelGrain();
  assert.equal(Score.primeGrain(),false);
  // 백그라운드 준비를 다 마치기 전에 눌러도 첫 시전과 이후 시전에 같은 그림을 쓴다.
  const bytes = Score.grain();
  assert.equal(bytes.length,128*128*4);
  assert.equal(bytes.reduce((h,v)=>(Math.imul(h,31)+v)>>>0,1),1334987093);
  assert.equal(Score.primeGrain(),true);
  Score.cancelGrain();
  assert.equal(Score.grain(),bytes);
});
