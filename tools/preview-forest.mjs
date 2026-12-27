// Forest preview of the main field. Reserved key namespace, including across reloads,
// with no access to ordinary/modes save keys even on the same origin.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { expedition, forestArt } from './forest-expedition.mjs';
function isolated(){
  const trip=new URLSearchParams(window.location.search).get('trail')==='1';
  if(trip)document.documentElement.setAttribute('data-expedition','');
  const prefix=trip?'surima:forest-trip:':'surima:forest-f06:';
  for(const name of ['localStorage','sessionStorage']){
    let backing=null;
    try{backing=window[name]}catch{}
    const actual=()=>{if(!backing)throw Error('Storage is unavailable');return backing};
    const keys=()=>{
      const all=[], store=actual();
      for(let i=0;i<store.length;i++){
        const k=store.key(i);if(k!==null&&k.startsWith(prefix))all.push(k);
      }
      return all;
    };
    Object.defineProperty(window,name,{value:{
      get length(){return keys().length},
      key:i=>keys()[Number(i)]?.slice(prefix.length)??null,
      getItem:k=>actual().getItem(prefix+String(k)),
      setItem:(k,v)=>actual().setItem(prefix+String(k),String(v)),
      removeItem:k=>actual().removeItem(prefix+String(k)),
      clear:()=>{for(const k of keys())actual().removeItem(k)}
    }});
  }
}
export function forest(html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8')){
  assert.equal(html.split('<head>').length,2);
  assert.ok(!html.includes('name="surima-preview" content="modes"'));
  assert.ok(!html.includes('id="trail-start"'), '숲 체험은 본편 HTML에서 한 번만 만든다');
  const region = '<meta name="surima-region" content="forest-f06">';
  const marker = html.includes(region) ? '' : region;
  const menu=fs.readFileSync(new URL('./forest-title.html',import.meta.url),'utf8')
    .replace('<!-- forest-silhouettes -->',forestArt);
  return html.replace('<head>',()=>'<head>'+marker+'<meta name="robots" content="noindex,nofollow,noarchive"><script>('+isolated+')();</script>')
    .replace('<title>수리마 Surima</title>','<title>금빛 숲의 두 계절 · 수리마</title>')
    .replace('<div id="sr-art">',()=>menu+'<div id="sr-art">')
    .replace('</body>',()=>'<script>('+expedition+')();</script></body>');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) fs.writeFileSync(process.argv[2]||'forest-f06.html',forest());
