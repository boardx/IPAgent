import {esc,translate,source,rubric,labels,clue,clean,outcome,verdict} from './model.js';

export function offline({items,checked},state,lang,sample){
  const t=translate(lang);
  const title=t('Three-technology review','三项技术评审')+(sample?t(' · Free example',' · 免费示例'):'');
  return `<!doctype html><html lang="${lang==='zh'?'zh':'en'}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
  <title>${title} | IPAgent</title>
  <style>body{max-width:920px;margin:auto;padding:4%;color:#142f25;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
  h1,h2{line-height:1.2;letter-spacing:-.035em}article{margin-top:2em;border-top:2px solid #156e5e}p{white-space:pre-wrap}
  a{color:#075d4f}section,aside{padding:1em;background:#eff6f3}table{border-collapse:collapse;width:100%}
  th,td{text-align:left;vertical-align:top;padding:.55em;border-top:1px solid #d2dfd8}th{width:22%}
  small{display:block}tr{break-inside:avoid}@media print{body{font-size:10pt;padding:0}h2{break-after:avoid}article{break-inside:avoid}}</style></head>
  <body>IPAgent · BoardX / ${t('Catalog snapshot','目录快照')} ${esc(checked.slice(0,10))}
  <h1>${title}</h1><section>${esc(verdict(items,state,lang))}</section>
  <p>${t('Your ratings reflect evidence coverage. Multiply each rating by its weight, sum and divide by twice the total weight. Unrated items span 0–2. Summary cues need verification against the linked sources.',
    '评分反映你对证据覆盖程度的判断。各项分数与权重乘积之和除以权重总和的两倍。待评项按 0–2 计算区间。摘要线索请在原文中核实。')}</p>
  ${items.map((r,i)=>{
    const val=outcome(r,i,state,lang);
    return `<article><h2>${esc(clean(r.title))} · ${val.score}</h2>
    <p>${esc(r.id)} · ${esc(r.center)} <a href="${source(r.id)}">${source(r.id)}</a></p>
    <table><tbody>${rubric(lang).map((rule,j)=>`<tr><th>${rule.name} × ${state.weights[j]}
      <small>${esc(state.targets[j])}</small></th><td>${labels(lang)[state.scores[i][j]??3]}<br>
      ${esc(clue(r.summary,rule.cues)||t('No direct cue found. Review the source.','未找到线索，请查阅原文。'))}</td></tr>`).join('')}</tbody></table>
    <p>${t('Notes','备注')} · ${esc(state.notes[i]||'—')}</p><aside>${esc(val.ask)}</aside></article>`;
  }).join('')}
  <p>${t('NASA technology catalog numbers. No legal opinion, licensing rights or performance verification included.',
  '编号来自 NASA 技术目录。工作表不提供法律意见、许可权利或性能验证。')}</p></body></html>`;
}
