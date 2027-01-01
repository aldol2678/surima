import { readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { source } from './runtime.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const data=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
export function page() {
  const imports={'lab/rules':data('export default (()=>{'+source()+'})();')};
  for(const name of ['arena','tactics','game','view','app']) {
    const js=read(name+'.mjs').replace(/from '\.\/(\w+)\.mjs'/g,"from 'lab/$1'");
    imports['lab/'+name]=data(js);
  }
  return read('index.html').replace('/*CSS*/',read('style.css')).replace('/*MAP*/',JSON.stringify({imports}));
}
export function serve(port=0) {
  const body=page();
  return http.createServer((req,res)=>{
    if(req.url!=='/') {res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(body);
  }).listen(port,'127.0.0.1');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv[2]==='export') writeFileSync(process.argv[3],page());
  else {
    const server=serve(Number(process.argv[2]||4176));
    server.on('listening',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
  }
}
