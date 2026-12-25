import {scout} from '../match.js';

export const example=['DRC-TOPS-9','DRC-TOPS-26','LAR-TOPS-79'];
export const translate=lang=>(en,zh)=>lang==='zh'?zh:en;
export const source=id=>'https://technology.nasa.gov/patent/'+encodeURIComponent(id);
export const clean=text=>String(text).replace(/&#(?:x([0-9A-Fa-f]+)|(\d+));/g,(m,h,n)=>{
  const cp=h?parseInt(h,16):Number(n);
  return cp>=32 && cp<0x110000 ? String.fromCodePoint(cp):' ';
}).replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');
export const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function search(rows,query,lang){
  const q=query.normalize('NFKC').trim().toLowerCase();
  if(!q)return rows;
  const byId=new Map(rows.map(r=>[r.id,r]));
  const hits=new Set();
  for(const r of rows)if(r.id.toLowerCase()===q || r.title.toLowerCase().includes(q))hits.add(r.id);
  for(const r of scout(rows,q,lang).results)hits.add(r.id);
  for(const r of rows)if([r.summary,r.category,r.center,r.id].some(s=>s?.toLowerCase().includes(q)))hits.add(r.id);
  return [...hits].map(id=>byId.get(id));
}

export function validIds(ids,rows,exact=false){
  return Array.isArray(ids) && ids.length<=3 && (!exact||ids.length===3) &&
    new Set(ids).size===ids.length && ids.every(id=>rows.some(r=>r.id===id));
}
export function toggle(ids,id,rows){
  const next=ids.includes(id)?ids.filter(i=>i!==id):[...ids,id];
  return validIds(next,rows)?next:ids;
}

export function rubric(lang){
  const t=translate(lang);
  return [
    {name:t('Application fit','应用场景'),hint:t('Operating environment or use case','适用环境或目标场景'),
      cues:/\b(?:applications?|applicable|designed for|potential uses?|used (?:in|for|to)|markets?|industries|environments?|structures?)\b/i,
      ask:t('Which operating conditions were tested, and which use cases are only proposed?','在哪些工况下完成了验证，哪些用途还只是设想？')},
    {name:t('Measured results','实测结果'),hint:t('Metric, threshold and baseline','指标、阈值与对照基准'),
      cues:/\b(?:tested|demonstrated|measured|evaluated|validated|experiments?|benchmarks?)\b|\d+(?:\.\d+)?\s*(?:%|times|x\b|hz|mm|db|kg|per\b|°)/i,
      ask:t('Can you share measurements against a named baseline, including sample size and uncertainty?','能否提供针对明确基准的实测数据、样本量与不确定度？')},
    {name:t('Integration','集成条件'),hint:t('Interfaces, size or installation limits','接口、尺寸或安装限制'),
      cues:/\b(?:compatible|installe?d?|installation|integration|integrate[ds]?|interfaces?|components?|requires?|fabrication|bandwidth|operates?|mounted|connectors?|assembl(?:y|ies))\b/i,
      ask:t('What hardware, interfaces and tolerances are required to reproduce the result?','复现结果需要哪些硬件、接口和公差条件？')}
  ];
}

// Return an original sentence, never an inferred result or performance rating.
export function clue(summary,cues){
  return clean(summary).split(/(?<=[.!?])\s+(?=[A-Z0-9])|\n+/).find(sentence=>cues.test(sentence))?.trim()||'';
}

export function fresh(){
  return {weights:[3,5,2],targets:['','',''],scores:Array.from({length:3},()=>[null,null,null]),notes:['','','']};
}
const triple=(a,fn)=>Array.isArray(a)&&a.length===3&&a.every(fn);
export function restore(value){
  if(!triple(value?.weights,n=>Number.isInteger(n)&&n>=1&&n<=5) ||
    !triple(value.targets,s=>typeof s==='string'&&s.length<=90) ||
    !triple(value.scores,row=>triple(row,s=>[null,0,1,2].includes(s))) ||
    !triple(value.notes,s=>typeof s==='string'&&s.length<=600))return fresh();
  return {weights:value.weights,targets:value.targets,scores:value.scores,notes:value.notes};
}

export function assess(scores,weights){
  const total=weights.reduce((n,w)=>n+w,0)*2;
  const points=scores.reduce((n,s,i)=>n+(s??0)*weights[i],0);
  const unknown=scores.reduce((n,s,i)=>n+(s===null?2*weights[i]:0),0);
  const unresolved=scores.map((s,i)=>({i,gap:weights[i]*(2-(s??0)),unknown:s===null}))
    .filter(r=>r.gap>0).sort((a,b)=>b.gap-a.gap||Number(b.unknown)-Number(a.unknown)||a.i-b.i);
  return {points,total,min:Math.round(points*100/total),max:Math.round((points+unknown)*100/total),
    next:unresolved[0]?.i??null,remaining:scores.filter(s=>s===null).length};
}
export function sensitivity({scores,weights}){
  if(scores.some(row=>row.includes(null)))return null;
  function top(w){
    const totals=scores.map(row=>assess(row,w).points);
    return totals.flatMap((n,i)=>n===Math.max(...totals)?[i]:[]);
  }
  const primary=top(weights),equal=top([1,1,1]);
  return {primary,equal,changed:primary.join()!==equal.join()};
}

export function labels(lang){
  const t=translate(lang);
  return [t('0 · Gap','0 · 缺口'),t('1 · Partial','1 · 部分'),t('2 · Supported','2 · 充分'),t('Unrated','未评估')];
}
export function outcome(row,i,state,lang){
  const t=translate(lang);
  const {min,max,next,remaining}=assess(state.scores[i],state.weights);
  const rule=rubric(lang)[next];
  const ask=rule?rule.name+' · '+[state.targets[next].trim(),rule.ask].filter(Boolean).join(' — '):
    t('Recheck the strongest claim against an independent source.','用独立来源复核最关键的结论。');
  return {score:remaining?min+'–'+max+'%':min+'%',ask,id:row.id};
}
export function verdict(rows,state,lang){
  const t=translate(lang), result=sensitivity(state);
  if(!result){
    const left=state.scores.flat().filter(s=>s===null).length;
    return t(left+' unrated. Ranges span ratings from 0 to 2 for each open question. Complete all ratings to check sensitivity to weights.', '尚有 '+left+' 项未评估。区间表示待评项从 0 到 2 分时的可能范围。全部评完后可比较等权结果。');
  }
  const ids=list=>list.map(i=>rows[i].id).join(' / ');
  return t('Highest evidence score with your weights','当前权重下证据评分最高')+' · '+ids(result.primary)+t('. ','。')+
    t('With equal weights','等权评分最高')+' · '+ids(result.equal)+' · '+
    (result.changed?t('The leading set changes. Revisit the weights.','领先项发生变化，请复核权重。'):t('The same set leads in both cases.','两种权重下的领先项相同。'));
}

export function csvCell(value){
  const s=String(value??'');
  const safe=/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function csv({items,checked},state,lang){
  const t=translate(lang),rules=rubric(lang);
  const lines=[[t('NASA ID','目录编号'),t('Title','名称'),t('NASA source','NASA 来源'),t('Catalog date','目录日期'),
    t('Criterion','评审维度'),t('Target','目标'),t('Weight','权重'),t('Summary cue only','摘要线索'),t('My rating','我的评分'),
    t('Weighted range or score','加权范围或得分'),t('Priority follow-up','优先问题'),t('My notes','我的备注')]];
  items.forEach((r,i)=>{
    const {score,ask}=outcome(r,i,state,lang);
    rules.forEach((rule,j)=>lines.push([r.id,clean(r.title),source(r.id),checked.slice(0,10),rule.name,state.targets[j],
      state.weights[j],clue(r.summary,rule.cues),labels(lang)[state.scores[i][j]??3],score,ask,state.notes[i]]));
  });
  return '\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n');
}
