// 주소를 인자로 받는 기존 연구실 복귀 시험을 로컬 출력 두 종류에 그대로 적용한다.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { release, serve } from './http.mjs';

const paths={field:process.env.BASE,single:'.',web:process.env.WEB||'dist/web'};
const {CASES='single,web',VARIANTS='native,denied,silent,blur,escape,touch'}=process.env;
for (const key of CASES.split(',')) {
  const build=release(paths[key]), server=await serve(build);
  try {
    console.log(key,build.html);
    for (const scenario of VARIANTS.split(',')) {
      const child=spawn(process.execPath,['--require','./docs/w1-qa/chromium.cjs',
        'docs/runes-return.e2e.cjs',server.url,scenario],{stdio:'inherit'});
      const [code]=await once(child,'exit');
      console.log(code===0?'PASS':'FAIL',key,scenario);
      if (code!==0) process.exitCode=1;
    }
  } finally {server.close();}
}
