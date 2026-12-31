// 배포 전용. 세 원본은 커밋과 SHA-256으로 고정한다. 조회 문자열로 원격 경로를 바꿀 수 없다.
import preview from './preview.js'; // Workers Text 모듈
const versions = {
  a:['a239429cc2841ac1cedd7233d3030cf5b043ec1d','0e869c6c73b7492a9832a210f286a41f6a37a75143f264d51c529429e6db10a7'],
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
    const path = new URL(req.url).pathname;
    if(path==='/preview.js') return new Response(preview,{headers:{
      'content-type':'application/javascript; charset=utf-8','cache-control':'no-store'
    }});
    if(path==='/favicon.ico') return new Response(null,{status:204});
    if(!['/','/a.html','/first.html','/base.html'].includes(path)) return new Response(null,{status:404});
    try {
      const response=await game(req,ctx,path==='/base.html'?'base':path==='/first.html'?'first':'a');
      if (path!=='/') {
        const direct = new Response(response.body, response);
        direct.headers.set('cache-control','no-cache');
        return direct;
      }
      const html = new HTMLRewriter().on('body',{element(e) {
        e.append('<script src="/preview.js"></script>',{html:true});
      }}).transform(response);
      html.headers.set('cache-control','no-store');
      return html;
    } catch (e) {
      console.error(e);
      return new Response('미리보기 로드 실패 · 잠시 후 다시 열어 주세요.',{status:502});
    }
  }
};
