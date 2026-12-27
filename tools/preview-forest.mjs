// Isolated F06 field candidate. No modes, no persistent production save.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
function temporary(){
  for(const name of ['localStorage','sessionStorage']){
    const m=new Map();
    Object.defineProperty(window,name,{value:{
      get length(){return m.size},key:i=>[...m.keys()][i]??null,
      getItem:k=>m.get(String(k))??null,setItem:(k,v)=>m.set(String(k),String(v)),
      removeItem:k=>m.delete(String(k)),clear:()=>m.clear()
    }});
  }
}
export function forest(html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8')){
  assert.equal(html.split('<head>').length,2);
  assert.ok(!html.includes('name="surima-preview" content="modes"'));
  return html.replace('<head>',()=>'<head><meta name="surima-region" content="forest-f06"><meta name="robots" content="noindex,nofollow,noarchive"><script>('+temporary+')();</script>');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) fs.writeFileSync(process.argv[2]||'forest-f06.html',forest());
