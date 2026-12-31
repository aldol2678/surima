// 배포 전용. 네 원본은 커밋과 SHA-256으로 고정한다. 조회 문자열로 원격 경로를 바꿀 수 없다.
import benchmark from './fps.js';
import preview from './preview.js'; // Workers Text 모듈
const versions = {
  a:['94aef7f186ac69ea6c560905fa55dfb346982325','26454ba96259270e5aa3823d193d19d51b1969e83f5f4992802c28417cc4b971'],
  before:['a239429cc2841ac1cedd7233d3030cf5b043ec1d','0e869c6c73b7492a9832a210f286a41f6a37a75143f264d51c529429e6db10a7'],
  first:['fa66d8f75c72b0069b2ba5574d84318bfa09686c','79e95a1c5e2980c6f40b3145d875a618ef3dc3311d69741660cd50516091f56e'],
  base:['0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad','86431fc66ec9ec2170f377f4d54df47bc71b826a022edc1e2781b5388f72b62b']
};
async function game(req,ctx,version) {
  const [rev,sha] = versions[version];
  const key = new Request(new URL('/_cache/'+sha,req.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await fetch('https://raw.githubusercontent.com/aldol2678/surima/'+rev+'/index.html');
  if(!r.ok) throw Error('upstream '+r.status);
  const payload = await r.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',payload)),
    b=>b.toString(16).padStart(2,'0')).join('');
  if(digest !== sha) throw Error('build mismatch');
  const response = new Response(payload,{headers:{
    'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=86400',
    'x-surima-revision':rev,'x-robots-tag':'noindex'
  }});
  ctx.waitUntil(cache.put(key,response.clone()));
  return response;
}
export default {
  async fetch(req,env,ctx) {
    if(!['GET','HEAD'].includes(req.method)) return new Response(null,{status:405});
    const { pathname:path, searchParams:params } = new URL(req.url);
    if(path==='/preview.js'||path==='/fps.js') return new Response(path==='/fps.js'?benchmark:preview,{headers:{
      'content-type':'application/javascript; charset=utf-8','cache-control':'no-store'
    }});
    if(path==='/favicon.ico') return new Response(null,{status:204});
    const directPaths = new Map([['/a.html','a'],['/before.html','before'],['/first.html','first'],['/base.html','base']]);
    if(path!=='/' && path!=='/fps' && !directPaths.has(path)) return new Response(null,{status:404});
    const order = params.get('order')==='baab'?'baab':'abba';
    const step = Number(params.get('step')||0);
    if (path==='/fps' && (!Number.isInteger(step)||step<0||step>3)) return new Response(null,{status:400});
    const before = path==='/fps' ? order[step]==='a' : params.get('version')==='before';
    const version = directPaths.get(path) || (before?'before':'a');
    try {
      const response=await game(req,ctx,version);
      if (directPaths.has(path)) {
        const direct = new Response(response.body, response);
        direct.headers.set('cache-control','no-cache');
        return direct;
      }
      const html = new HTMLRewriter().on('body',{element(e) {
        const script = path==='/fps' ? '<script src="/fps.js" data-build="'+order[step]+'"></script>' : '<script src="/preview.js"></script>';
        e.append(script,{html:true});
      }}).transform(response);
      html.headers.set('cache-control','no-store');
      return html;
    } catch (e) {
      console.error(e);
      return new Response('미리보기 로드 실패 · 잠시 후 다시 열어 주세요.',{status:502});
    }
  }
};
