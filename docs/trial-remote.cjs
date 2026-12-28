// Reuse the field driver against only the new Worker. No response substitution.
const assert=require('node:assert/strict'), B=require('./invasion.bot.js'), {createHash}=require('node:crypto');
const origin=process.env.PREVIEW_URL;
assert.equal(origin,'https://surima-m34-trials-preview.aldol-lab.workers.dev');
const expected=createHash('sha256').update(require('node:fs').readFileSync('index.html')).digest('hex');
B.launch=require('./trial-browser.cjs');
const open=B.open;
B.open=async (browser,unused,options)=>{
  const p=await open(browser,origin+'/',options);
  assert.equal(new URL(p.url()).origin,origin);
  const hash=await p.evaluate(async()=>{
    const res=await fetch(location.href,{cache:'no-store'});
    if(!res.ok)throw Error(String(res.status));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await res.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
  });
  assert.equal(hash,expected);
  console.log('Preview verified',origin,hash);
  return p;
};
