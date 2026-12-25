import {esc,url} from './model.js'

// Candidate terms are literal spans. No translation or generation from private notes.
const STOP=new Set(`a an and are as at by can for from has have in into is it its may of on or such that the then this to under using via was where which with without about after also another any based been between both includes including comprising comprises comprise containing contains more one first second third least each plurality configured adapted providing provided provides wherein thereof said when than their they thus how there together through further other two present disclosure invention embodiments embodiment abstract patent method methods apparatus device devices system systems utility model according relates relating thereof useful used use having includes
der des die das eine einer und mit für den
一种 用于 系统 装置 设备 方法 机构 发明 本发明 本实用新型 本申请 申请 专利 公开 通过 其中 所述 以及 具有 采用 包含 包括 其特征在于 技术 领域 涉及 提供 使得 能够 可以 一种 第二 第一 第三 一个 多个 分别 所以 从而 实现 进一步 有益 效果 上述 本文 主要 实施 方式 例子 新型 实用`.split(/\s+/))
const LIMIT=12000
const tokenizer=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null
const zhConnector=/^[的了是为与及和将而或在于有从使并以该之其所把由对]$/
const zhSuffix=/^[能板度波器机刷层片膜环轴盖架泵罩轮体阀管槽头座力端孔门网箱杆块盘件式带]$/
function tokens(text){
  const result=[]
  for(const match of text.matchAll(/[\p{Script=Han}]+|[\p{Script=Latin}][\p{Script=Latin}\d]*/gu)){
    const raw=match[0],start=match.index
    if(!/\p{Script=Han}/u.test(raw)){
      if(raw.length>=3 && raw.length<=42 && !STOP.has(raw))result.push([raw,start,false])
      continue
    }
    if(tokenizer){
      const parts=Array.from(tokenizer.segment(raw))
      for(let i=0;i<parts.length;i++){
        let {segment,index}=parts[i]
        if(STOP.has(segment)||zhConnector.test(segment))continue
        // Keep consecutive individual characters together, including terms like 光伏板.
        if(segment.length===1){
          while(segment.length<5&&parts[i+1]?.segment.length===1&&!zhConnector.test(parts[i+1].segment))segment+=parts[++i].segment
        }else if(zhSuffix.test(parts[i+1]?.segment||''))segment+=parts[++i].segment
        if(segment.length>=2&&!STOP.has(segment))result.push([segment,start+index,true])
      }
    }else{
      for(let i=0;i<raw.length-1;i++){
        const part=raw.slice(i,i+2)
        if(!STOP.has(part)&&!/[的了是为与及和将而]/.test(part))result.push([part,start+i,true])
      }
    }
  }
  return result
}
function terms(doc){
  const found=new Map()
  for(const key of ['title','abstract']){
    const text=(doc[key]||'').slice(0,LIMIT).normalize('NFKC').toLowerCase()
    const words=tokens(text)
    const collect=(word,pair)=>{
      const item=found.get(word)||{word,fields:new Set(),pair,count:0}
      item.count++
      item.fields.add(key)
      found.set(word,item)
    }
    for(let i=0;i<words.length;i++){
      const [word,start,han]=words[i]
      collect(word,false)
      const next=words[i+1]
      if(!next||next[2]!==han)continue
      const end=start+word.length
      const gap=text.slice(end,next[1])
      if(han?next[1]===end:/^(?:\s+|-)$/.test(gap))collect(word+(han?'':gap==='-'?'-':' ')+next[0],true)
    }
  }
  return found
}
function top(items,n){
  const picks=[]
  for(const item of items.sort((a,b)=>b.hits.length-a.hits.length||b.score-a.score)){
    if(picks.some(v=>v.word.includes(item.word)||item.word.includes(v.word)||v.word.split(/[ -]/).some(part=>item.word.split(/[ -]/).includes(part))))continue
    picks.push(item)
    if(picks.length===n)break
  }
  return picks
}
export function compareTerms(docs){
  const index=new Map()
  const sources=docs.map(doc=>{
    const words=terms(doc)
    for(const {word,fields,pair,count} of words.values()){
      const item=index.get(word)||{word,hits:[],score:0}
      item.hits.push({doc,fields:[...fields]})
      item.score+=(fields.has('title')?5:0)+(pair?3:0)+Math.min(count,4)
      index.set(word,item)
    }
    return {doc,readable:words.size>0,truncated:['title','abstract'].some(k=>doc[k]?.length>LIMIT)}
  })
  const ready=sources.filter(s=>s.readable).length>=2
  const entries=[...index.values()]
  const shared=top(entries.filter(v=>v.hits.length>=2),4)
  for(const s of sources)s.distinct=ready?top(entries.filter(v=>v.hits.length===1&&v.hits[0].doc===s.doc),3):[]
  return {sources,ready,shared}
}

export function guidance(docs,zh){
  const t=(a,b)=>zh?a:b
  const {shared,sources,ready}=compareTerms(docs)
  const link=d=>`<a target="_blank" rel="noopener noreferrer" href="${url(d)}">${esc(d.id)} ↗</a>`
  const label=fields=>fields.map(k=>k==='title'?t('标题','title'):t('摘要','abstract')).join(' + ')
  const token=word=>`<b>${esc(word)}</b>`
  const sourceRows=sources.map(({doc,readable,truncated,distinct})=>{
    const notes=[]
    if(!doc.title?.trim())notes.push(t('缺标题','title missing'))
    if(!doc.abstract?.trim())notes.push(t('缺摘要','abstract missing'))
    if(truncated)notes.push(t('每栏只分析前 12,000 个字符','first 12,000 characters per field only'))
    if(!readable)notes.push(t('没有可比较的词','no usable terms'))
    return `<div>${link(doc)} ${notes.length?`<span>${notes.join(' · ')}</span>`:''}
    ${ready&&readable?`<div>${distinct.map(v=>`${token(v.word)} <span>${label(v.hits[0].fields)}</span>`).join(' ')||t('未筛出单篇词','No single-source terms selected')}</div>`:''}</div>`
  }).join('')
  const common=shared.map(v=>`<div>${token(v.word)} ${v.hits.map(h=>`${link(h.doc)} <span>${label(h.fields)}</span>`).join(' · ')}</div>`).join('')
  const unique=sources.flatMap(s=>s.distinct.slice(0,1))[0]
  const questions=[]
  if(shared.length){
    const term=token(shared[0].word)
    questions.push(t(`逐篇查找 ${term}。它们指的是同一部件、同一功能，还是仅仅用词相似？标记对应的段落或附图。`,`Find ${term} in each linked publication. Does it identify the same component or function? Record the supporting paragraph or drawing.`))
  }else if(ready){
    questions.push(t('能否用同义词、译名或附图标号找到同类部件？先核对原文，再比较功能。','Could translations, synonyms or figure labels identify comparable parts? Check the originals before comparing functions.'))
  }
  if(unique){
    const term=token(unique.word)
    questions.push(t(`在 ${link(unique.hits[0].doc)} 核对 ${term}。其他文献是否用不同名称描述相同做法？改变这一项，哪个指标会变化？`,`Verify ${term} in ${link(unique.hits[0].doc)}. Do the other sources describe it differently? Which metric would change if you varied this feature?`))
  }
  return `<h3>${t('从文字线索到验证问题','From text clues to verification questions')}</h3>
  <p>${t('仅在本地对比所选标题和摘要中的字面用词，忽略大小写和常见词。用词差异可能来自翻译或资料不全，不能据此判断新颖性。','Local literal matching of selected titles and abstracts only. Common words and case are ignored. Translation or missing text can hide matches. These clues cannot establish novelty.')}</p>
  ${!ready?`<p class="notice">${t('选择至少两篇有标题或摘要的文献。只有公开号时，可从原文补录下方的标题。','Select at least two publications with usable titles or abstracts. For IDs alone, add the published titles below.')}</p>`:''}
  <div class="clues">${ready?`<div><strong>${t('至少两篇出现的词','Terms in two or more sources')}</strong>${common||t('未筛出相同用词','No shared terms selected')}</div>`:''}
  <div><strong>${ready?t('仅一篇出现的词','Terms seen in a single source'):t('资料完整度','Available evidence')}</strong>${sourceRows}</div></div>
  ${questions.length?`<ol>${questions.map(q=>`<li>${q}</li>`).join('')}</ol>`:''}`
}

const fields=[
  ['control','对照组','Control','现用脚轮','Current wheel assembly'],
  ['change','只改变一个因素','Single change','加一个阻尼片','Add one damping patch'],
  ['conditions','固定条件','Fixed conditions','总重 15 kg，相同速度与路面','15 kg, same speed and surface'],
  ['runs','每组重复次数','Trials per arm','10','10'],
  ['metric','指标和单位','Metric and units','平均峰值声级 dB(A)','Mean peak level in dB(A)'],
  ['threshold','继续条件','Decision threshold','比对照组降低至少 3 dB(A)','At least 3 dB(A) below control']
]
export function builder(values,zh){
  const t=(a,b)=>zh?a:b
  return `<h3>${t('设计对照试验','Design a controlled test')}</h3>
  <p>${t('每次只改变一个因素。填写后点追加，计划才会写入下方笔记并随文件导出。','Change one factor at a time. Only an appended plan is included in your notes and downloads.')}</p>
  <div class="plan">${fields.map(([key,cn,en,pCN,pEN])=>`<label>${t(cn,en)}<input data-plan="${key}" value="${esc(values[key]||'')}" maxlength="180" placeholder="${t(pCN,pEN)}" ${key==='runs'?'inputmode="numeric"':''}></label>`).join('')}</div>
  <button id="append">${t('追加到试验笔记','Append to experiment notes')}</button> <span id="plan-status" role="status"></span>`
}
export function appendPlan(values,existing,zh){
  const t=(a,b)=>zh?a:b
  const reject=message=>({text:existing,message,ok:false})
  const [control,change,conditions,runs,metric,threshold]=fields.map(([k])=>String(values[k]||'').trim())
  if(![control,change,conditions,runs,metric,threshold].every(Boolean))return reject(t('请填完六项再追加。','Complete all six fields first.'))
  if(!/^[1-9]\d{0,5}$/.test(runs))return reject(t('重复次数需为 1 至 999999 的整数。','Enter 1 to 999999 whole trials.'))
  const plan=t(`以「${control}」为对照，仅改变「${change}」。两组保持「${conditions}」，各重复 ${runs} 次。记录「${metric}」。满足「${threshold}」才继续，否则复查假设。`,`Compare “${control}” with one change, “${change}”. Hold “${conditions}” constant across both arms for ${runs} trial(s) each. Measure “${metric}”. Proceed if “${threshold}” is met. Otherwise revisit the hypothesis.`)
  if(existing.includes(plan))return reject(t('这份计划已在笔记中。','This plan is already in your notes.'))
  const text=existing+(existing?'\n\n':'')+plan
  if(text.length>4000)return reject(t('超过 4,000 字符，请先精简笔记。','Shorten the notes to fit within 4,000 characters.'))
  return {text,ok:true,message:t('已追加，可在下方编辑。','Appended. Edit the notes below.')}
}
