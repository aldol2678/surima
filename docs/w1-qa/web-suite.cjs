// node -r ./docs/w1-qa/web-suite.cjs docs/m45-field.e2e.cjs
// 기존 시험의 필드 진입 환경과 서버만 분리 배포본으로 교체한다. 검증식은 그대로 실행한다.
require('./chromium.cjs');
const B = require('../invasion.bot.js');
const web = require('node:path').resolve(process.env.WEB || 'dist/web');
const open = B.open;
const script = require('node:path').basename(process.argv[1]);
B.serve = async () => {
  const {serve,release} = await import('./http.mjs');
  const build = release(web);
  if (!build.web) throw Error('먼저 npm run build:web을 실행하세요');
  return serve(build);
};
B.open = async (b,url,options) => {
  // 두 숲 시험은 자체 HTML 전용 서버를 만들고 각 한 페이지를 연다.
  const forest = ['forest-boss.e2e.mts','forest-complete.e2e.mts'].includes(script);
  const alternate = forest ? await B.serve() : null;
  try {
    const p = await open(b,alternate?.url ?? url,{...options,fieldOnly:true});
    if (alternate) p.context().once('close',alternate.close);
    return p;
  } catch(e) { alternate?.close(); throw e; }
};
// m45-field는 cwd의 index.html과 서버 응답의 SHA-256을 대조한다.
if (script==='m45-field.e2e.cjs') process.chdir(web);
