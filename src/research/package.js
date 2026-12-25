import {house} from './house.js';
import {industry} from './industry.js';
import {customTopic,normalizeCustom} from './custom.js';
import {loadContent} from './content.js';
import {buildReport} from './engine.js';

const corpus=[...house,...industry];
const choices=['performance','retrofit','reliability','cost'];
export const publicationsReady=corpus.length===5&&new Set(corpus.map(t=>t.id)).size===5&&
  corpus.every(t=>t.records.length===5&&new Set(t.records.map(r=>r.family)).size===5&&
    t.records.every(r=>r.family&&r.title&&!/DRAFT|TODO/i.test(r.title)&&r.url.startsWith('https://patents.google.com/patent/'+r.id+'/')
      &&['locator','mechanism','gap','route','test'].every(k=>r[k]?.length===2&&r[k].every(Boolean))));
export const sampleBrief={topic:'luggage',priority:'performance',secondary:'retrofit',stage:'prototype',market:'US'};
export const product='project_v1';
export const website='https://ipagent.boardx.workers.dev';
export const price={amount:19900,days:30};
export const sourceFor=v=>['home','case','daily','evidence','protect','experts','invite','partner','repeat','decision','sample','library'].includes(v)?v:'direct';

export function validated(data){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid');
  const {topic,priority,secondary,stage,market}=data;
  if(!choices.includes(priority)||!choices.includes(secondary)||secondary===priority||
    !['prototype','production','review'].includes(stage)||!['US','CN','EP','JP','KR','other'].includes(market))throw Error('invalid');
  const base={topic,priority,secondary,stage,market};
  if(topic==='custom')return {...base,...normalizeCustom(data)};
  if(!corpus.some(t=>t.id===topic))throw Error('invalid');
  return base;
}

// Static generation and public preview use the example bundle only.
export function pack(data){
  const brief=validated(data);
  const topic=brief.topic==='custom'?customTopic(brief):corpus.find(t=>t.id===brief.topic);
  return snapshot(brief,topic);
}

// Store the private edition in the quote. Never fall back to a sample on a failed D1 read.
export async function paidPack(env,data){
  let brief;
  try{brief=validated(data)}catch{return null}
  const [topic,guidance]=await Promise.all([
    brief.topic==='custom' ? customTopic(brief) : loadContent(env,'project:'+brief.topic),
    loadContent(env,'guidance')
  ]);
  if(topic.id!==brief.topic || !guidance?.stagePlan?.[brief.stage] ||
    !guidance.marketPlan?.[brief.market] || !guidance.pivot?.[brief.topic])
    throw Error('Research edition mismatch');
  if(brief.topic!=='custom'){
    const expected=corpus.find(t=>t.id===brief.topic).records;
    if(topic.records.length!==expected.length || topic.records.some((r,i)=>r.id!==expected[i].id))
      throw Error('Research catalogue mismatch');
  }
  return snapshot(brief,topic,guidance);
}

function snapshot(brief,topic,guidance){
  // Freeze the result and all source pointers before checkout. Fulfilment never
  // depends on another search, a third-party model or a customer's browser.
  const report=buildReport(topic,brief,guidance);
  const encoded=JSON.stringify(report);
  if(!encoded||new TextEncoder().encode(encoded).length>350000)throw Error('size');
  return {snapshot:encoded,summary:topic.title};
}
export function catalogue(){
  return corpus.map(({id,title,question,records})=>({id,title,question,count:records.length,
    records:records.map(({id,url,title})=>({id,url,title}))}));
}
export function sample(){
  return JSON.parse(pack(sampleBrief).snapshot);
}
export function configured(env,url){
  return publicationsReady&&new URL(url).origin===website && !!env.STRIPE_WEBHOOK_SECRET && !!env.EMAIL && env.MAIL_DISABLED!=='true' &&
    env.PROJECT_OPEN==='yes' && /^plink_[A-Za-z0-9]+$/.test(env.PROJECT_LINK_ID)&&
    /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/.test(env.PROJECT_PAY_URL) &&
    ['','SHEET_','BATTERY_','TORQUE_'].every(p=>env.PROJECT_LINK_ID!==env[p+'LINK_ID']&&env.PROJECT_PAY_URL!==env[p+'PAY_URL']);
}
