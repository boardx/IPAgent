// Public read-only release and scheduled job checks. No form submissions.
import assert from 'node:assert/strict';
import {scout} from '../public/match.js';
import { campaigns } from '../src/campaigns.js';
import {plans} from '../src/plans.js';
import {guidePaths} from './guides.mjs';
import {buildLibrary} from './project-index.mjs';
import {library} from '../public/patents/library.js';
const base='https://ipagent.boardx.workers.dev';
async function get(path){
  const response=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(18000)});
  if(!response.ok && path!=='/api/health') throw Error(path+' HTTP '+response.status);
  return response.json();
}
const [status,catalog,refs,offer]=await Promise.all(['/api/health','/api/catalog','/references.json','/api/offer'].map(get));
assert.ok(!('pilots' in catalog) && !('email' in catalog));
assert.equal(status.expected,24);
assert.equal(status.feeds,status.expected);
assert.ok(status.records>0);
assert.ok(Array.isArray(catalog.changes));
assert.ok(catalog.rows.length>0);
const rows=catalog.rows.map(r=>({...r,...refs[r.id]}));
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
const issues=[];
const project=await get('/api/project');
if(!project.available || project.amount!==19900||project.days!==30||project.topics?.length!==5||
   project.topics.some(t=>t.count!==5||t.records?.some(r=>/DRAFT|TODO/.test(r.title)))||
   project.sample?.topic?.records?.length!==5)issues.push('Review project offering, delivery or snapshot.');
const coverage=await fetch(base+'/patents/library.js',{redirect:'error',signal:AbortSignal.timeout(18000)});
if(!coverage.ok||await coverage.text()!==buildLibrary())issues.push('Public source index differs from the fixed research sets.');
for(const t of library){
  const offerTopic=project.topics?.find(v=>v.id===t.id);
  if(!offerTopic||t.records.some((r,i)=>r.id!==offerTopic.records?.[i]?.id||r.url!==offerTopic.records?.[i]?.url))
    issues.push('Check publication IDs and URLs for '+t.id);
}
for(const [id,plan] of Object.entries(plans)){
  const live=offer.plans?.[id];
  if(!live?.available || live.amount!==plan.amount || live.days!==plan.days)issues.push('Check plan '+id);
}
if(!offer.available || !offer.emailDelivery)issues.push('Review checkout configuration or email binding.');
assert.equal(offer.previews.battery.id,'LAR-TOPS-395');
assert.equal(offer.previews.torque.id,'MSC-TOPS-81');
const sitemap=await (await fetch(base+'/sitemap.xml',{redirect:'error',signal:AbortSignal.timeout(15000)})).text();
const paths=['/', '/lab/', '/project/', '/protect/', '/experts/', '/evidence/',
  '/project/sample/','/project/sample/zh/',
  ...['battery','torque'].flatMap(id=>['/decisions/'+id+'/','/decisions/zh/'+id+'/']),
  ...['luggage','cup','solar'].flatMap(id=>['/cases/'+id+'/','/cases/zh/'+id+'/']), '/research','/brief/','/brief/zh/','/fit/','/field-notes/',...campaigns.map(s=>'/field-notes/'+s+'/'),
  '/plans/','/workbook/','/partners/','/daily/','/daily/zh/',...guidePaths];
assert.equal(paths.length,77);
for(let i=0;i<paths.length;i+=5)await Promise.all(paths.slice(i,i+5).map(async path=>{
  if(!sitemap.includes('<loc>'+base+path+'</loc>'))issues.push('Missing sitemap entry '+path);
  const res=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(18000)});
  const content=await res.text();
  if(!res.ok || !content.includes('IPAgent') || /noindex/i.test(res.headers.get('x-robots-tag')||''))issues.push('Check public page '+path);
  if(path.startsWith('/field-notes/') && !content.includes('/research?lang=en'))issues.push('No research link on '+path);
  if(path==='/' && (!content.includes('/patents/home.js')||!content.includes('id="source-match"')))issues.push('Missing patent search or scope check');
  if(path.startsWith('/decisions/')&&(!content.includes('src=decision')||
      !content.includes('https://patents.google.com/patent/')||!content.includes('199')))issues.push('Missing interactive review '+path);
  if(path==='/project/' && (!content.includes('199')||!content.includes('app.js')))issues.push('Missing project client');
  if(path==='/project/' && (!content.includes('href="/project/sample/"')||!content.includes('href="/project/sample/zh/"')))issues.push('Project fallback missing');
  if(path.startsWith('/project/sample/')&&((content.match(/class="pr-card"/g)||[]).length!==5||
      !content.includes('id="trial"')||!content.includes('src=sample')||
      !project.sample.topic.records.every(r=>content.includes(r.id))))issues.push('Check static report '+path);
  if((path==='/'||path.startsWith('/cases/'))&&!content.includes('/project/'))issues.push('Missing project handoff '+path);
  if(path.startsWith('/cases/') && (!content.includes('/evidence/') || !content.includes('https://patents.google.com/patent/')))issues.push('Missing evidence '+path);
  if(path==='/research' && !content.includes('/research.js'))issues.push('No checkout client');
  if(path==='/fit/' && !content.includes('fit.js'))issues.push('No review checklist');
  if(path.startsWith('/brief/') && (!content.includes('/research?lang='+(path==='/brief/'?'en':'zh')) ||
     !content.includes('2,500') || !content.includes('BoardX')))issues.push('Check procurement brief '+path);
}));
if(!status.ok)issues.push('Check syncs and data freshness.');
if(!status.lastScheduled || !(Date.now()-Date.parse(status.lastScheduled.replace(' ','T')+'Z')<7200000))
  issues.push('No scheduled attempt within two hours.');
for(const [q,id] of [['电池无损检测','LAR-TOPS-395'],['扭矩传感器','MSC-TOPS-81'],['US 11,201,358','MSC-TOPS-77']]){
  const result=scout(rows,q).results[0];
  if(!result || result.id!==id || !rows.find(r=>r.id===id).summary.includes(result.evidence))
    issues.push('Review source coverage or ranking for '+id);
}
console.log(JSON.stringify({status,visible:rows.length,observations:catalog.changes.length,
  orderPage:offer.available,emailBinding:offer.emailDelivery,pages:paths.length,issues},null,2));
if(issues.length)process.exitCode=1;
