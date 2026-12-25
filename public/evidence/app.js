import {cases} from '../patents/cases.js'
import {offerFeedback} from '../patents/feedback.js'
import {parse,record,merge,stats,url,esc,matrix,brief,eligible,BYTES} from './model.js'
import {guidance,builder,appendPlan} from './analysis.js'
import {openSelection} from '../project/selection.js'
import {publicSelection} from '../project/import.js'
const $=s=>document.querySelector(s)
const query=new URLSearchParams(location.search)
let plan={}, analysisTimer, cancelSelection
let zh=query.get('lang')==='zh', docs=[], active=null, picked=new Set(), problem='',experiment='', filter='', order='id',page=0, draft=''
const t=(a,b)=>zh?a:b, lang=()=>zh?'zh':'en'
const msg=s=>{$('#msg').textContent=s}
const sampleIds=new Set(cases.flatMap(c=>c.records.map(d=>d.id)))
const tags={
  EP2590531A1:['弹性隔振','Elastic isolation'],US7195322B2:['弹簧导向','Guided spring'],US4707881A:['弹性隔振','Elastic isolation'],
  WO2005032950A2:['夹紧密封','Clamp seal'],US20180279815A1:['翻片预压','Preloaded flap'],US20190270550A1:['自闭狭缝','Self-closing slit'],
  CN111974724A:['雾化回收','Mist recovery'],CN203124299U:['振动除静电','Vibration and neutralization'],US12438499B1:['压缩空气','Air jet']
}
function switchLanguage(){
  if(active){
    const localize=(value,pair)=>pair&&value===t(...pair)?pair[zh?1:0]:value
    problem=localize(problem,active.question)
    experiment=localize(experiment,active.experiment)
    for(const d of docs){
      const item=active.records.find(v=>v.id===d.id)
      if(!item)continue
      for(const k of ['locator','mechanism','gap'])d[k]=localize(d[k],item[k])
      d.tag=localize(d.tag,tags[d.id])
    }
  }
  zh=!zh
  shell()
}
function measure(event){
  if(navigator.globalPrivacyControl || navigator.doNotTrack==='1' || window.doNotTrack==='1')return
  fetch('/api/event',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({event})}).catch(()=>{})
}
const selected=()=>docs.filter(d=>picked.has(d.id))
const info=()=>t('仅用于研发分析。未评估权利范围、可专利性或实施自由。','For R&D research only. Claim scope, patentability and freedom to operate are unevaluated.')
const title=()=>t('专利证据工作台','Patent evidence workspace')
function shell(){
  cancelSelection?.()
  document.documentElement.lang=zh?'zh-CN':'en'
  document.title=title()+' · IPAgent'
  $('#app').innerHTML=`<header><nav><a class="brand" href="/?lang=${lang()}"><img src="/mark.svg" alt="" width="31" height="31"> IPAgent</a>
  <a href="/?lang=${lang()}">${t('专利检索','Search')}</a><a href="/protect/?lang=${lang()}">${t('保护规划','Plan protection')}</a><a href="/experts/?lang=${lang()}">${t('找专业人士','Find counsel')}</a><button id="lang">${t('English','中文')}</button></nav></header>
  <main><div class="hero"><div><small>IPAGENT / ${t('证据分析','EVIDENCE')}</small><h1>${title()}</h1>
  <p>${t('把检索结果变成可验证的试验。对照文献原文，记录不同技术路线能解决什么、还缺什么。','Turn search results into an experiment. Trace each mechanism to a source and identify what remains to test.')}</p></div>
  <aside><strong>${t('只处理公开资料','Public records only')}</strong>
  ${t('本页在浏览器内处理文献和笔记。你可以主动把勾选的公开资料带到本机的报价页。离开前请下载。勿填未公开发明、个人资料或商业机密。','Work stays in this browser. You can open selected public records in a separate quote tab. Download before leaving. Omit unpublished inventions, personal data and confidential details.')}
  <details><summary>${t('数据说明','Data details')}</summary>${t('打开原文会将文献号交给 Google Patents。导入与导出时仅统计事件名，遵从 DNT 和 GPC。下载文件未加密，分享前请检查。','Opening a publication sends its ID to Google Patents. Import and export counters send only event names and respect DNT and GPC. Files are unencrypted. Review before sharing.')}</details></aside></div>
  <section><div class="line"><h2><em>01</em>${t('导入公开文献','Bring in publications')}</h2><select id="sample" aria-label="${t('示例','Example')}"><option value="">${t('试用真实专利示例','Try a worked example')}</option>${cases.map(c=>`<option value="${esc(c.id)}" ${active===c?'selected':''}>${esc(t(...c.question))}</option>`).join('')}</select></div>
  <div class="import"><div><label for="paste">${t('公开号列表或带表头的表格','Publication IDs or a table with headers')}</label>
  <textarea id="paste" rows="3" spellcheck="false" placeholder="${esc(cases[0]?.records.slice(0,2).map(d=>d.id).join('\n'))}">${esc(draft)}</textarea></div>
  <div class="buttons"><button id="add" class="primary">${t('添加文献','Add records')}</button><button id="file">${t('打开 CSV / TSV','Open CSV / TSV')}</button><input type="file" id="pickfile" accept=".csv,.tsv,.txt" hidden></div></div>
  <details><summary>${t('格式、来源与限制','Formats, sources and limits')}</summary>${t('支持 Google Patents、Lens 等导出的常见表头。推荐 Publication Number、Title、Applicant、Priority Date、Abstract、Family ID，也可单独输入公开号。UTF-8，每次最多 3 MiB，工作台最多 1,000 条。只按标准化公开号去重，保留最先导入的记录。请保留文献种类代码，仅作格式检查，不验证真伪。','Common headers from Google Patents, Lens and other exports include Publication Number, Title, Applicant, Priority Date, Abstract and Family ID. A publication ID alone works. UTF-8 up to 3 MiB per file and 1,000 records total. First normalized ID wins. Keep kind codes. IDs are checked for format only.')}</details>
  <div id="msg" role="status"></div></section>
  <div id="work" hidden><section><div class="line"><h2><em>02</em>${t('选取比较对象','Select publications')}</h2><button id="reset">${t('清空','Clear all')}</button></div>
  <p id="demo" class="notice" hidden>${t('示例模式 · 导入自己的记录将替换示例。','Example mode · Your first successful import replaces the example.')}</p>
  <div id="stats"></div>
  <div class="line tools"><input type="search" id="filter" placeholder="${t('按标题、申请人、路线或编号筛选','Filter by title, applicant, route or ID')}" aria-label="${t('筛选','Filter')}"><select id="order" aria-label="${t('分组','Group by')}"><option value="id">${t('导入顺序','Import order')}</option><option value="tag">${t('按技术路线分组','Group by mechanism')}</option><option value="family">${t('按专利族分组','Group by family')}</option></select><button id="unpick">${t('取消勾选','Deselect all')}</button></div>
  <div id="list"></div><div id="pager" class="line"></div></section>
  <div id="selectedProject"></div>
  <section id="compare"><div class="line"><h2><em>03</em>${t('对照证据与推断','Compare evidence and interpretation')}</h2><span id="count"></span></div>
  <label for="problem">${t('要解决的公开技术问题','Public engineering question')}</label><textarea rows="2" id="problem" maxlength="1500">${esc(problem)}</textarea>
  <div id="analysis"></div>
  <div id="cards"></div>
  <div id="builder">${builder(plan,zh)}</div>
  <label for="experiment">${t('下一步试验','Next experiment')}</label><textarea rows="3" id="experiment" maxlength="4000" placeholder="${t('固定什么条件？比较哪两种方案？测量什么指标，达到什么值再继续？','Which approaches will you compare? Hold conditions constant and specify a metric and decision threshold.')}">${esc(experiment)}</textarea>
  <div class="line actions"><button class="primary" id="report">${t('下载所选文献简报 · HTML','Download selected brief · HTML')}</button><button id="csv">${t('导出全部文献 · CSV','Export all records · CSV')}</button></div>
  <p>${t('简报可离线阅读或打印，CSV 可重新导入。所有筛选均只影响上方列表。','Read or print the brief offline. Reimport the CSV to resume. Filters only affect the selection list.')}</p>
  <div class="next"><a href="/protect/?lang=${lang()}">${t('为改进方案规划保护','Plan protection for an improvement')} →</a><a href="/experts/?lang=${lang()}">${t('核验合适的专利专业人士','Check a patent professional')} →</a></div></section></div>
  <footer>${info()} <a href="/project/?lang=${lang()}&amp;src=evidence&amp;topic=custom" target="_blank" rel="noreferrer">${t('用已导出的 CSV 准备单项目报价 · US$199 →','Use your exported CSV for a project quote · US$199 →')}</a>
  <p>${t('如需对比 4–8 篇，可在项目页导入 CSV 后再选取。文件不会自动传过去。请勿提交未公开内容。','For 4–8 publications, choose the CSV on the project page and review your selection there. Files stay here. Omit private notes.')}</p></footer></main>`
  $('#lang').onclick=switchLanguage
  $('#paste').oninput=e=>draft=e.target.value
  $('#add').onclick=()=>ingest(draft)
  $('#pickfile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    if(file.size>BYTES)return msg(limit())
    try {ingest(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))}
    catch{msg(t('请检查文件与 UTF-8 编码。','Check the file and its UTF-8 encoding.'))}
  }
  $('#file').onclick=()=>$('#pickfile').click()
  $('#sample').onchange=e=>{
    const c=cases.find(c=>c.id===e.target.value)
    if(c && ok())demo(c)
    else e.target.value=active?.id||''
  }
  $('#reset').onclick=()=>{if(ok())replace([],null)}
  $('#filter').value=filter
  $('#filter').oninput=e=>{filter=e.target.value;page=0;list()}
  $('#order').value=order
  $('#order').onchange=e=>{order=e.target.value;page=0;list()}
  $('#unpick').onclick=()=>{picked.clear();refresh()}
  $('#problem').oninput=e=>problem=e.target.value
  $('#experiment').oninput=e=>experiment=e.target.value
  $('#builder').oninput=e=>{
    const k=e.target.dataset.plan
    if(k)plan[k]=e.target.value
    $('#plan-status').textContent=''
  }
  $('#append').onclick=()=>{
    const result=appendPlan(plan,experiment,zh)
    if(result.ok)$('#experiment').value=experiment=result.text
    $('#plan-status').textContent=result.message
  }
  $('#report').onclick=()=>download(true)
  $('#csv').onclick=()=>download(false)
  refresh()
}
const limit=()=>t('请使用 UTF-8，最多 1,000 条、250 列、3 MiB。','Use UTF-8 with up to 1,000 records, 250 columns and 3 MiB.')
const ok=()=>!docs.length || confirm(t('替换当前记录和笔记？未下载的更改会丢失。','Replace current records and notes? Unsaved changes will be lost.'))
function demo(c){
  replace(c.records.map(d=>record({...d,scheme:'Google Patents',demo:true,tag:t(...(tags[d.id]||['',''])),locator:t(...d.locator),mechanism:t(...d.mechanism),gap:t(...d.gap)})),c,t(...c.question),t(...c.experiment))
}
function replace(items,c,p='',exp=''){
  plan={}
  docs=items;active=c;problem=p;experiment=exp;draft=filter='';page=0;order='id'
  picked=new Set(docs.slice(0,3).map(d=>d.id))
  shell()
}
function ingest(raw){
  try {
    const {docs:incoming,invalid,problem:p,experiment:exp}=parse(raw)
    if(!incoming.length)return msg(t('未找到公开号。请检查 Publication Number 列或每行粘贴一个公开号。','No publication IDs found. Check the Publication Number column or paste one ID per line.'))
    const prior=active?[]:docs
    const result=merge(prior,incoming)
    const real=result.docs.slice(prior.length).some(d=>!d.demo&&!sampleIds.has(d.id))
    if(!prior.length)replace(result.docs,null,p,exp)
    else {
      docs=result.docs;draft='';$('#paste').value=''
      for(const d of docs.slice(prior.length))if(picked.size<3)picked.add(d.id)
      refresh()
    }
    msg(t(`新增 ${result.added} 条，跳过 ${result.duplicates} 条重复、${invalid} 条无法识别。`,`${result.added} added · ${result.duplicates} duplicates · ${invalid} unrecognized`))
    if(real)measure('ip_import')
  } catch(err){msg(err.message==='limit'?limit():err.message==='columns'?
    t('请检查表头是否重复，以及每行列数是否和表头一致。','Check for duplicate headers. Each row needs the same number of columns as the header.'):
    t('请检查 CSV 引号和列格式。','Check CSV quoting and column format.'))}
}

function refresh(){
  $('#work').hidden=!docs.length
  if(!docs.length)return
  $('#demo').hidden=!active
  summary();list();cards()
}
function summary(){
  const s=stats(docs)
  $('#stats').textContent=t(`${docs.length} 份公开文献 · ${s.families} 个显式专利族 · ${s.unknown} 条未注明专利族 · ${s.reviewed} 条有定位和原理`,`${docs.length} publications · ${s.families} explicit families · ${s.unknown} without family ID · ${s.reviewed} with locator and mechanism`)
}
function list(){
  const rows=docs.filter(d=>[d.id,d.title,d.applicant,d.tag,d.family].some(v=>v.toLowerCase().includes(filter.trim().toLowerCase())))
  const group=d=>order==='family'?(d.family?d.scheme+' · '+d.family:''):d.tag
  if(order!=='id')rows.sort((a,b)=>group(a).localeCompare(group(b)))
  let previous=null
  const start=page*8
  $('#list').innerHTML=rows.slice(start,start+8).map(d=>{
    const k=group(d), heading=order!=='id'&&previous!==k
    previous=k
    return `${heading?`<h3>${esc(k)||t('未标注','Unassigned')}</h3>`:''}<label class="row"><input type="checkbox" value="${d.id}" ${picked.has(d.id)?'checked':''} ${picked.size>=3&&!picked.has(d.id)?'disabled':''}><b>${d.id}</b><span>${esc(d.title)||esc(d.applicant)||'—'}</span><span>${esc(d.tag)||esc(d.published)||'—'}</span></label>`
  }).join('')
  $('#list').onchange=e=>{if(e.target.checked)picked.add(e.target.value);else picked.delete(e.target.value);list();cards()}
  $('#pager').innerHTML=`<span>${rows.length?start+1+'–'+Math.min(start+8,rows.length)+' / '+rows.length:t('无符合项','No matches')}</span>${rows.length>8?`<div><button id="prev" ${page?'':'disabled'}>← ${t('上一页','Previous')}</button> <button id="next" ${start+8>=rows.length?'disabled':''}>${t('下一页','Next')} →</button></div>`:''}`
  if($('#prev'))$('#prev').onclick=()=>{page--;list()}
  if($('#next'))$('#next').onclick=()=>{page++;list()}
}
function analyze(){
  clearTimeout(analysisTimer)
  $('#analysis').innerHTML=guidance(selected(),zh)
}
function projectOption(){
  cancelSelection?.()
  const box=$('#selectedProject')
  const link='/project/?lang='+lang()+'&amp;src=evidence&amp;topic='
  if(active){
    box.innerHTML=`<aside><b>${t('想把这道题做得更深？','Want to explore this example further?')}</b>
    <a href="${link+active.id}" target="_blank" rel="noreferrer">${t('查看同课题的 5 篇文献与单项目报价 · US$199 →','See five sources for this topic and a US$199 project quote →')}</a>
    <p>${t('只打开课题，不带入示例笔记或你的编辑。','Opens the fixed topic. Your edits stay here.')}</p></aside>`
    return
  }
  const records=publicSelection(selected())
  if(!records){
    box.innerHTML=`<p>${t('如需双语研究包，请选满 3 篇自己的公开文献。示例行不可带入。','For a bilingual pack, select three of your own publications. Example rows are excluded.')}</p>`
    return
  }
  box.innerHTML=`<aside>
    <div class="line"><div><b>${t('把这 3 篇文献做成双语研究包','Build a bilingual research pack from these three')}</b>
    <p>${t('比较技术路线，按你的优先级排序，设计对照试验。一次性 US$199。','Compare approaches, rank them by your priorities and plan a test. US$199 once.')}</p></div>
    <button id="takeSelection" type="button" class="primary">${t('带入 3 篇，准备免费报价 ↗','Prepare a free quote with these 3 ↗')}</button></div>
    <p>${t('点击后，仅将公开号、标题和公开摘要带到本机新标签页。问题和笔记留在这里。核对并同意后才能提交报价。','Only IDs, titles and public abstracts open in the new tab. Your question and notes stay here. Review and consent before submitting.')}</p>
    <details><summary>${t('核对将带入的内容','Review what will carry over')} · ${records.map(r=>esc(r.id)).join(' · ')}</summary>
    ${records.map(r=>`<div><b>${esc(r.id)} · ${esc(r.title||t('标题需补充','Title needed'))}</b>
      <p>${esc(r.abstract||t('摘要缺失或未通过检查，请在新页面补充。','Abstract missing or unsuitable. Add an excerpt on the next page.'))}</p></div>`).join('')}</details>
    <p id="selectionState" role="status"></p>
    <a hidden id="manualFile" target="_blank" rel="noreferrer" href="${link}custom">${t('也可将导出的 CSV 加载到项目页 →','Alternatively, use the exported CSV on the project page →')}</a>
  </aside>`
  const button=$('#takeSelection'),state=$('#selectionState'),fallback=$('#manualFile')
  button.onclick=()=>{
    button.disabled=true
    fallback.hidden=false
    state.textContent=t('正在等新标签页打开，请暂时保留本页。','Keep this tab open while the project tab loads.')
    const finish=done=>{
      button.disabled=false
      fallback.hidden=!!done
      state.textContent=done?t('已在新标签页预填。尚未提交报价。','Prefilled in the new tab. No quote submitted.'):
        t('未确认预填，请检查弹窗设置或改用 CSV。','Prefill unconfirmed. Check pop-up settings or use CSV.')
    }
    try{cancelSelection=openSelection(records,lang(),finish)}catch{finish(false)}
  }
}
function cards(){
  analyze()
  projectOption()
  $('#count').textContent=t(`已选 ${picked.size} / 3`,`${picked.size} / 3 selected`)
  $('#report').disabled=!picked.size
  $('#cards').innerHTML=selected().map(d=>{
    const field=(key,name,hint,n=0)=>`<label>${name}${n?`<textarea data-key="${key}" placeholder="${hint}" rows="${n}" maxlength="3000">${esc(d[key])}</textarea>`:`<input data-key="${key}" placeholder="${hint}" value="${esc(d[key])}" maxlength="500">`}</label>`
    return `<article data-id="${d.id}"><a href="${url(d)}" rel="noopener noreferrer" target="_blank">${d.id} ↗</a>
    <p>${esc([d.applicant,d.published&&t('公开 ','Published ')+d.published,d.priority&&t('优先权 ','Priority ')+d.priority,d.family&&d.scheme+' '+d.family].filter(Boolean).join(' · '))||'—'}</p>
    ${field('title',t('标题','Title'),t('文献标题','Publication title'),2)}
    <details><summary>${t('查看或补录公开摘要','Review or add abstract')}</summary>
    <label>${t('公开摘要原文','Published abstract')}<textarea data-key="abstract" rows="5" maxlength="12000" placeholder="${t('从公开文献粘贴摘要','Paste the abstract from the public record')}">${esc(d.abstract)}</textarea></label></details>
    ${field('locator',t('原文定位','Source locator'),t('权利要求、段落或附图编号','Claim, paragraph or figure number'),2)}
    ${field('tag',t('技术路线','Mechanism group'),t('相同路线填同一标签','Reuse a tag to group records'))}
    ${field('mechanism',t('原理推断','Mechanism inferred'),t('哪些部件如何配合？','How do the parts interact?'),4)}
    ${field('gap',t('待验证问题','Open question'),t('哪些工况还需试验？','Which conditions need testing?'),3)}
    </article>`
  }).join('')||t('请先勾选上方文献。','Select publications above to compare.')
  $('#cards').oninput=e=>{
    const key=e.target.dataset.key
    if(!['title','abstract','locator','tag','mechanism','gap'].includes(key))return
    const doc=docs.find(d=>d.id===e.target.closest('article').dataset.id)
    doc[key]=e.target.value
    if(key==='title'||key==='abstract'){
      projectOption()
      clearTimeout(analysisTimer)
      analysisTimer=setTimeout(analyze,350)
    }
    if(key==='title'||key==='tag'){page=0;list()}
    else summary()
  }
}
function download(html){
  const data=html?selected():docs
  const content=html?brief(data,problem,experiment,zh):matrix(data,problem,experiment)
  const blob=new Blob([content],{type:html?'text/html;charset=utf-8':'text/csv;charset=utf-8'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=html?'ipagent-brief.html':'ipagent-matrix.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  if(eligible(data.filter(d=>!sampleIds.has(d.id)))){
    measure('ip_matrix')
    offerFeedback($('#report').closest('.actions'),zh)
  }
}
const startCase=cases.find(c=>c.id===query.get('case'))
if(startCase)demo(startCase)
else shell()
