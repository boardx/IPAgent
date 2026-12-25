import {guidance as demoGuidance} from './demo-guidance.js';
// Stable, deterministic triage of a fixed evidence set. No competing routes
// are assigned unsupported efficacy scores and no remote calls are made.
const criteria=['performance','retrofit','reliability','cost'];
function orderBy(records,first,second){
  const tier=r=>Number(r.fit.includes(first))*2+Number(r.fit.includes(second));
  return records.map((_,i)=>i).sort((a,b)=>tier(records[b])-tier(records[a])||a-b);
}
export function buildReport(topic,brief,{searchTerms,stagePlan,marketPlan,pivot}=demoGuidance){
  const {priority,secondary,stage,market}=brief;
  if(topic.id!==brief.topic || !criteria.includes(priority)||!criteria.includes(secondary)||
     priority===secondary || !['prototype','production','review'].includes(stage) ||
     !['US','CN','EP','JP','KR','other'].includes(market))throw Error('Invalid project choices');
  const records=topic.records;
  if(!Array.isArray(records)||records.length<3||new Set(records.map(r=>r.id)).size!==records.length ||
     records.some(r=>!Array.isArray(r.fit)||r.fit.some(tag=>!criteria.includes(tag))))throw Error('Invalid sources');
  const ranking=orderBy(records,priority,secondary);
  const alternate=orderBy(records,secondary,priority);
  const first=ranking[0];
  // Prefer a different known family when choosing a challenge to the lead.
  const other=alternate.filter(i=>i!==first);
  const second=other.find(i=>records[i].family && records[first].family && records[i].family!==records[first].family)??other[0];
  const families=new Set(records.map(r=>r.family).filter(Boolean)).size;
  const signals=Object.fromEntries(criteria.map(key=>[key,ranking.filter(i=>records[i].fit.includes(key))]));
  // Keep only the decisions in the brief. Custom text is in topic.records.
  const local=ranking.filter(i=>market!=='other'&&records[i].id.startsWith(market));
  const questions=searchTerms[topic.id]??[];
  const coverage=ranking.filter(i=>records[i].fit.includes(priority)&&records[i].fit.includes(secondary));
  return {format:'project.v1',brief:{topic:topic.id,priority,secondary,stage,market},topic,
    ranking,alternate,first,second,families,signals,
    local,questions,coverage,
    stagePlan:stagePlan[stage],marketPlan:marketPlan[market],pivot:pivot[topic.id]??pivot.custom};
}
