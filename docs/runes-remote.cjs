// Optional launcher for the field bot on the isolated preview URL only.
const pw=require('playwright').chromium, launch=pw.launch.bind(pw);
const B=require('./invasion.bot.js'),open=B.open;
pw.launch=async o=>{
 const b=await launch({...o,args:[...o.args,'--disable-gpu-compositing'],...(process.env.QA_PROXY==='1'?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 const create=b.newContext.bind(b);
 b.newContext=opts=>create({...opts,ignoreHTTPSErrors:process.env.QA_PROXY==='1'});
 return b;
};
B.open=async(browser,url,opt)=>{
 const p=await open(browser,'https://surima-runes-m123-preview.aldol-lab.workers.dev/',opt);
 const hash=await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(location.href)).arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join(''));
 require('node:assert/strict').equal(hash,require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('index.html')).digest('hex'));console.log('Preview verified',hash);
 return p;
};
