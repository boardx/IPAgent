// Only publish URLs from the canonical production sitemap, after a real content release.
import { randomBytes } from 'node:crypto';
import { readFileSync,writeFileSync,readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const host='ipagent.boardx.workers.dev';
const base='https://'+host;
const previous=readdirSync('public').filter(n=>/^ipagent-[0-9a-f]{32}\.txt$/.test(n));
assert.ok(previous.length<=1);
const key=previous[0]?.slice(0,-4) || 'ipagent-'+randomBytes(16).toString('hex');
const file='public/'+key+'.txt';
if(process.argv[2]==='--prepare') {
  if(!previous.length)writeFileSync(file,key,{flag:'wx'});
  console.log('IndexNow verification file ready. No submission made.');
} else if(process.argv[2]==='--submit'){
  assert.ok(previous.length===1,'Prepare and deploy a verification file first.');
  const get=async path=>{
    const res=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(res.status,200);
    return res.text();
  };
  assert.ok((await get('/'+key+'.txt')).trim()===key);
  const xml=await get('/sitemap.xml');
  assert.equal(xml,readFileSync('public/sitemap.xml','utf8'));
  const list=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.ok(list.length===75 && new Set(list).size===list.length);
  for(const url of list) {
    assert.ok(url.startsWith(base+'/') && /^\/(?:research|project\/|lab\/|protect\/|experts\/|evidence\/|decisions\/(?:zh\/)?(?:battery|torque)\/|cases\/(?:zh\/)?(?:luggage|cup|solar)\/|fit\/|plans\/|workbook\/|partners\/|daily\/(?:zh\/)?|guides\/(?:zh\/)?(?:[a-z0-9-]+\/)?|brief\/(?:zh\/)?|field-notes\/(?:[a-z-]+\/)?)?$/.test(url.slice(base.length)));
  }
  const selection=process.argv.slice(3);
  const urlList=selection.length?[...new Set(selection.map(path=>base+path))]:list;
  assert.ok(urlList.every(url=>list.includes(url)),'Only published sitemap pages may be submitted.');
  const res=await fetch('https://api.indexnow.org/indexnow',{method:'POST',redirect:'error',
    headers:{'content-type':'application/json; charset=utf-8'},signal:AbortSignal.timeout(25000),
    body:JSON.stringify({host,key,urlList})});
  console.log('IndexNow response',res.status,'URLs',urlList.length);
  if(![200,202].includes(res.status))process.exitCode=1;
} else throw Error('Use --prepare before deployment or --submit after checking a published release.');
