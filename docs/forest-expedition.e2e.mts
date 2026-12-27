// 같은 호스트의 본편, 일반 모험, 숲길 체험에서 저장이 섞이지 않아야 한다.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import B from './invasion.bot.js';
import {forest} from '../tools/preview-forest.mjs';

const base=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const preview=forest(base);
const server=createServer((req,res)=>{
  if(!req.url?.startsWith('/game')){res.statusCode=204;res.end();return}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(req.url.startsWith('/game/main')?base:preview);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+(server.address() as any).port+'/game';
const browser=await B.launch(process.env.F06_CHROMIUM||undefined);
try {
  for(const [width,height,touch] of [[1280,720,false],[320,568,true],[568,320,true]] as const){
    const p=await B.open(browser,url+'?trail=1',{fieldOnly:true,vp:{width,height},touch});
    try {
      const visit=async(path:string)=>{
        await p.goto(url+path);
        await B.wait(p,()=>typeof physReady!=='undefined'&&physReady);
      };
      const go=()=>p.evaluate(async()=>{
        const el=document.querySelector<HTMLButtonElement>('#trail-start')!, rect=el.getBoundingClientRect();
        if(el.disabled || rect.height<44 || rect.y<0 || rect.bottom>innerHeight ||
          !el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)))throw Error('체험 입장 단추 가림');
        canvas.requestPointerLock=()=>{};
        el.click();for(let frame=0;frame<8;frame++)__frame();
        if(!FieldView.on)throw Error('체험 로딩 실패');
        // PC의 포인터 잠금 완료와 타이틀 숨김을 모의하고, 화면 전환 관찰자까지 기다린다.
        if(!IS_TOUCH){locked=playing=started=true;startOverlay.classList.add('hidden')}
        await Promise.resolve();
        return [Growth.level().level,Growth.state().circle,Journey.forestOpen(),FieldView.map.goal?.id,
          Journey.save().quests[JourneyRules.FOREST_QUEST]?.state,FieldRules.regionAt(player.pos.x,player.pos.z).id,
          run.foes.filter(f=>/^isle-(025|026|027|028|049)$/.test(f.kind)).length];
      });
      const expected=[10,3,true,'q.forest.seasons','on','forest',9];
      assert.deepEqual(await go(),expected);
      assert.equal(await p.evaluate(()=>FieldView.map.goal.name.includes('뒤영벌')),true);
      await p.evaluate(()=>{ Journey.study('isle-049'); __T.frames(5) });
      await visit('?journey=1');
      assert.deepEqual(await p.evaluate(()=>[Journey.forestOpen(),Growth.level().level,!!Journey.save().quests[JourneyRules.FOREST_QUEST]]),[false,1,false]);
      assert.ok(await p.evaluate(()=>{
        const link=document.getElementById('trail-link')!, rect=link.getBoundingClientRect();
        return rect.height>=44 && link.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
      }), '일반 모험의 체험 단추가 타이틀 그림에 가려졌다');
      await visit('/main?trail=1');
      assert.deepEqual(await p.evaluate(()=>[FieldRules.forestEnabled,Journey.forestOpen(),Growth.level().level,
        Growth.state().circle,document.getElementById('trail-start'),document.getElementById('trail-link')]),[true,false,1,1,null,null]);
      await visit('?trail=1');
      assert.deepEqual(await go(),expected);
      assert.equal(await p.evaluate(()=>FieldView.map.goal.name.includes('다람쥐')),true);
      assert.deepEqual(p.logs,[]);
      console.log('숲길 입장·길 안내·일반 모험 분리·체험 이어하기 통과',width,height);
    }finally{await p.context().close()}
  }
}finally{await browser.close();server.close()}
