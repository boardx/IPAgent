import {library} from './library.js'
import {publication,esc} from '../evidence/model.js'
import {industryMatch,preserveQuery} from './search.js'

const advice=/可专利性|能否.{0,6}申请|申请.*专利|专利申请|可以.{0,2}专利|授权概率|自由实施|实施自由|侵权|无效宣告|专利有效|专利代理|专利律师|权利要求撰写|法律意见|\b(?:patentabilit\w*|patentable|patent (?:attorneys?|lawye\w*|filing|applications?|validity|claims?)|infring\w*|freedom.to.operate|fto|invalidat\w*|legal (?:advice|opinion)|(?:file|apply) (?:for )?(?:an? )?patent|can (?:i|we|you) patent|how (?:can|do) (?:i|we) (?:file|apply)|how to patent|do (?:i|we) need a patent)\b/i
const primary=(s)=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9\p{Script=Han}üßöä]+/gu,' ').trim()
const unit=record=>record.id.replace(/[A-Z]\d{0,2}$/,'')
const byTopic=id=>library.find(t=>t.id===id)
const pair=(mode,topic,ids=[])=>({mode,topic,ids})
const none=()=>pair('outside',null)

// Do not claim textual relevance on the basis of a topic or an incomplete ID.
// Bare numbers with a matching office need a kind-code check before quoting.
export function scopeFor(raw,prepared){
 const text=String(raw??'').normalize('NFKC').trim()
 if(!text||text.length>270)return none()
 const number=publication(text)
 if(number){
   const slot=library.find(t=>t.records.some(r=>r.id===number))
   if(slot)return pair('exact',slot,[number])
   const candidate=library.find(t=>t.records.some(r=>unit(r)===number))
   if(candidate)return pair('kind',candidate,candidate.records.filter(r=>unit(r)===number).map(r=>r.id))
   return pair('missing',null)
 }
 if(advice.test(text))return pair('professional',null)
 if(preserveQuery(text)||/www\.|@/iu.test(text))return none()
 // These are contiguous phrases in a public title or route label, not broad
 // matches against synonyms, a family, the claims or an external database.
 const query=primary(text)
 const exactPhrase=s=>/\p{Script=Han}/u.test(query)?
    query.length>=4&&primary(s).includes(query):
    query.length>=7&&query.includes(' ')&&(' '+primary(s)+' ').includes(' '+query+' ')
 const hits=library.map(topic=>({topic,ids:topic.records.filter(r=>[r.title,...r.route].some(exactPhrase)).map(r=>r.id)})).filter(x=>x.ids.length)
 const industry=industryMatch(text),example=prepared?.example
 if(hits.length>1||industry&&example)return none()
 if(hits.length===1)return pair('phrase',hits[0].topic,hits[0].ids)
 const topic=byTopic(industry||example)
 return topic?pair('topic',topic):none()
}
export function showScope(match,lang){
 const zh=lang==='zh',at=zh?0:1,t=(cn,en)=>zh?cn:en
 const {mode,topic,ids}=match
 const sample='/project/sample/'+t('zh/','')
 const open=(link,label,id='')=>`<a class="link"${id?' id="'+id+'"':''} href="${link}">${label} →</a>`
 const kicker=`<div class="label">${t('本站课题库 · 25 篇预选文献','Local collection · 25 selected publications')}</div>`
 if(mode==='professional')return kicker+`<h3>${t('这项判断需要专业核实','Check this with a patent professional')}</h3>
 <p>${t('US$199 研究包只比较公开技术路线，不能判断可专利性、侵权、授权或实施自由，也不代办申请。请勿在公共检索框中输入未公开发明。','The US$199 pack compares public technical approaches. It does not cover patentability, infringement, freedom to operate or filing. Keep unpublished inventions out of the public search box.')}</p>
 <div class="actions">${open('/protect/?lang='+lang,t('梳理申请计划','Prepare a filing plan'))}${open('/experts/?lang='+lang,t('核验专业人士','Check a professional'))}</div>`
 const consult=`<div class="actions">${open('/evidence/?lang='+lang,t('免费导入和对比','Compare your results free'))}${open(sample,t('查看完整报告样例','See a full report example'))}</div>`
 if(!topic)return kicker+`<h3>${mode==='missing'?t('本站未收录这个公开号','This publication ID is outside the set'):t('暂时无法匹配固定课题','No clear match to a fixed topic')}</h3>
 <p>${t('本站范围有限。请用外部数据库检索原文，再导入免费工作台。已有 3–8 篇可分享的公开摘录时，可在工作台继续准备单项目报价。','Coverage is limited. Check the original publications in an external database and bring them to the free workspace. With 3–8 permitted public passages you can prepare a single-project quote there.')}</p>${consult}`
 const kind=mode==='kind'
 const heading=({exact:t('公开号完全相符','Exact publication ID'),phrase:t('题名或技术路线文字相符','Title or route phrase found'),
    topic:t('相关课题，需核对文献','Related topic · Check the sources'),kind:t('缺少文献种类代码','Kind code needed')})[mode]
 const sub=kind?t('请先核对公开号末尾的字母和数字。相同数字部分不代表同一版本。','Check the final letter and digits first. Number stems alone cannot identify a publication version.'):
    t('以下是该课题的全部五篇文献。请先确认研究问题相符。此处未检索外部数据库，也未判断权利范围。','These are all five sources for this topic. Check the question before ordering. No external search or claim analysis has run here.')
 const rows=kind?topic.records.filter(r=>ids.includes(r.id)):topic.records
 const list=rows.map(r=>{
   const found=ids.includes(r.id)
   return `<li data-publication="${r.id}"${found?' class="found"':''}><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${r.id} ↗</a>
   <details${found?' open':''}><summary>${esc(r.route[at])}</summary>
   <p>${esc(r.title)} · ${esc(r.published)}</p><p>${t('查阅','Check')} · ${esc(r.locator[at])}</p></details></li>`
 }).join('')
 return kicker+`<h3>${heading} · ${esc(topic.title[at])}</h3>
 <p class="scope-question">${esc(topic.question[at])}</p><p>${sub}</p>
 <ul>${list}</ul>${kind?consult:`<div class="actions">
 ${open('/project/?lang='+lang+'&amp;src=library&amp;topic='+topic.id,t('查看本课题报价 · 一次性 US$199','Review this project · US$199 once'),'scope-quote')}
 ${open(sample,t('免费阅读行李箱完整样例','Read the free suitcase report'))}
 </div>`}`
}
