export const MAX = 1000, BYTES = 3 * 1024 * 1024
// Read the full file or reject it. Never split quoted multiline CSV cells.
function rows(raw,sep) {
  const result = []
  let row = [], cell = '', quoted = false, closed = false
  for(let i=0;i<=raw.length;i++) {
    const c=raw[i]
    if (quoted) {
      if(c==='"' && raw[i+1]==='"'){cell+='"';i++}
      else if(c==='"'){quoted=false;closed=true}
      else if(c===undefined) throw new Error('quote')
      else cell+=c
    } else if(c===sep || !c || c==='\n' || c==='\r') {
      row.push(cell.trim())
      cell='';closed=false
      if(row.length>250) throw new Error('limit')
      if(c===sep) continue
      if(row.some(Boolean)) result.push(row)
      if(result.length>MAX+12) throw new Error('limit')
      row=[]
    } else if(closed){
      if(!/\s/u.test(c))throw new Error('quote')
    } else if(c==='"'){
      if(cell.trim())throw new Error('quote')
      quoted=true;cell=''
    } else cell+=c
  }
  return result
}
const aliases = {
  id:['publication number','publication no','publication id','patent number','patent publication number','document identifier','document id','patent publication','document number','simple doc id','publication','patent id','公开（公告）号','公开号','公告号','公开公告号','专利公开号','id'],
  jurisdiction:['jurisdiction','country','country code','国别'],kind:['kind','kind code','文献种类代码'], number:['doc number','doc num','publication num'],
  title:['title','patent title','invention title','标题','发明名称','名称'],applicant:['applicant','applicants','applicant(s)','assignee','assignee(s)','current assignee','申请人','专利权人'],
  priority:['priority','priority date','earliest priority date','earliest priority claim date','优先权日','最早优先权日'],published:['publication date','published','date published','公开日','公开公告日'],
  family:['family','family id','patent family id','simple family id','docdb family id','inpadoc family id','同族id','专利族id'],scheme:['family scheme'],abstract:['abstract','摘要'],
  tag:['route','tag','技术路线'],locator:['locator','出处'], mechanism:['mechanism','工作原理'],gap:['gap','待验证'], problem:['problem'],experiment:['experiment'],source:['ipagent source']
}
const canon = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const lookup=new Map(Object.entries(aliases).flatMap(([key,options])=>options.map(name=>[canon(name),key])))
function columns(header){
  const names=header.map(canon), keys=names.map(name=>lookup.get(name))
  // Only validate headers, never a preamble or a pasted list of IDs.
  if(!keys.includes('id')&&!(keys.includes('jurisdiction')&&keys.includes('number')))return null
  const seen=new Set(), found={}
  for(const [pos,key] of keys.entries()){
    if(!names[pos])continue
    if(seen.has(names[pos])||(key&&key in found))throw new Error('columns')
    seen.add(names[pos])
    if(key)found[key]=pos
  }
  return found
}
export function publication(raw){
  const id=String(raw||'').trim().normalize('NFKC').toUpperCase().replace(/^HTTPS:\/\/PATENTS\.GOOGLE\.COM\/PATENT\/([^/?#]+).*$/,'$1')
    .replace(/^([A-Z]{2}_\d+_[A-Z]\d?)_\d{8}$/,'$1').replace(/[\s,_./-]/g,'')
  return /^[A-Z]{2}(?:RE|PP|D|H|S|T|X)?\d{3,15}(?:[A-Z]\d{0,2})?$/.test(id)?id:''
}
export function record(item) {
  const id=publication(item.id)
  if(!id) return null
  const data={id}
  for(const k of ['title','applicant','priority','published','family','scheme','abstract','tag','locator','mechanism','gap']) data[k]=String(item[k]||'').trim()
  data.demo=item.demo===true
  return data
}
export function parse(raw) {
  if(raw.length>BYTES || raw.includes('\0')) throw new Error('limit')
  // A trailing tab is an empty final cell, not disposable whitespace.
  raw=raw.replace(/^\uFEFF/,'').replace(/^(?:[^\S\r\n]*[\r\n])+/,'')
  let table, fields, header
  const first=raw.split(/\r\n?|\n/,12)
  outer: for(let n=0;n<first.length;n++){
    for(const sep of [',','\t',';']){
      let h
      try {h=rows(first[n],sep)[0]||[]} catch{continue}
      const f=columns(h)
      if(f){
        table=rows(raw.split(/\r\n?|\n/).slice(n).join('\n'),sep)
        header=table.shift();fields=f
        break outer
      }
    }
  }
  if(!table) {
    table=raw.trim().split(/[\n\r\t;，]+|,(?=\s*(?:[a-z]{2}|https:))|\s+(?=[a-z]{2}[-_ ]?\d{3,})/i).filter(Boolean).map(s=>[s])
    fields={id:0};header=['id']
  }
  if(table.length>MAX)throw new Error('limit')
  let invalid=0,problem='',experiment=''
  const docs=[]
  for(const row of table) {
    // A shifted row could otherwise turn a private note into a public abstract.
    if(row.length!==header.length)throw new Error('columns')
    const obj={}
    for(const [key,p] of Object.entries(fields)) obj[key]=row[p]||''
    if(!obj.id) obj.id=obj.number||''
    if(/^\d/.test(obj.id) && obj.jurisdiction) obj.id=obj.jurisdiction+obj.id
    if(obj.kind && !/[a-z]\d?$/i.test(obj.id)) obj.id+=obj.kind
    if(obj.family && !obj.scheme) obj.scheme=header[fields.family]
    obj.demo=canon(obj.source||'')==='demo'
    const doc=record(obj)
    if(!doc) {invalid++; continue}
    docs.push(doc)
    problem ||= obj.problem || ''
    experiment ||= obj.experiment || ''
  }
  return {docs,invalid,problem,experiment}
}
export function merge(existing,incoming){
  const m=new Map(existing.map(d=>[d.id,d]))
  for(const d of incoming) if(!m.has(d.id)) m.set(d.id,d)
  if(m.size>MAX) throw new Error('limit')
  return {docs:[...m.values()],added:m.size-existing.length,duplicates:incoming.length+existing.length-m.size}
}
export function stats(docs){
  const known=docs.filter(d=>d.family)
  const groups=new Set(known.map(d=>JSON.stringify([d.scheme,d.family])))
  return {families:groups.size,unknown:docs.length-known.length,reviewed:docs.filter(d=>d.mechanism.trim()&&d.locator.trim()).length}
}
export function eligible(docs) {
  return !docs.some(d=>d.demo) && stats(docs).reviewed>=2
}
export const url=d=>'https://patents.google.com/patent/'+publication(d.id)+'/en'
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function cell(value){
  let str=String(value??'')
  if(/^[\s\p{Cf}\p{Cc}]*[=+\-@]|^[\t\r\n]/u.test(str.normalize('NFKC'))) str="'"+str
  return '"'+str.replaceAll('"','""')+'"'
}
export function matrix(docs,problem,experiment) {
  const keys=['id','title','applicant','published','priority','family','scheme','tag','locator','mechanism','gap','abstract']
  const items=docs.map((d,i)=>[...keys.map(k=>d[k]),url(d),i?'':problem,i?'':experiment,d.demo?'demo':'user'])
  return '\uFEFF'+[['Publication number','Title','Applicant','Published','Priority','Family','Family scheme','Route','Locator','Mechanism','Gap','Abstract','Link','Problem','Experiment','IPAgent source'],...items].map(row=>row.map(cell).join(',')).join('\r\n')
}
export function brief(docs,problem,experiment,zh) {
  const t=(a,b)=>zh?a:b
  const field=(k,v)=>v?`<p><b>${k}</b>${esc(v)}</p>`:''
  return `<!doctype html><html lang="${zh?'zh-CN':'en'}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><title>IPAgent · ${t('研发简报','Research brief')}</title>
<style>body{font:17px/1.55 system-ui;color:#192620;max-width:46rem;margin:3rem auto;padding:0 1rem;overflow-wrap:anywhere}b{display:block;font-size:.85em;color:#185a48}article{border-top:1px solid #cad8cf;margin-top:2rem;break-inside:avoid}p{white-space:pre-wrap}a{color:#a6390d}h1{font-size:1.65rem}</style>
<header>IPAgent · ${docs.some(d=>d.demo)?t('示例','Example'):t('研发简报','Research brief')} · ${new Date().toISOString().slice(0,10)}</header>
<h1>${esc(problem)||t('专利对照','Patent comparison')}</h1>${field(t('下一步试验','Next experiment'),experiment)}
${t('所选公开文献及研究笔记。原理与待验证项属于分析推断。未评估权利范围、可专利性或实施自由。','Selected publications and research notes. Mechanisms and gaps are interpretations. No assessment of claim scope, patentability or freedom to operate.')}
${docs.map(d=>`<article><h2><a href="${url(d)}" rel="noreferrer">${esc(d.id)}</a> ${esc(d.title)}</h2>
${field(t('申请人或受让人','Applicant or assignee'),d.applicant)}${field(t('公开日','Publication'),d.published)}${field(t('优先权日','Priority'),d.priority)}${field(t('专利族','Family'),[d.scheme,d.family].filter(Boolean).join(' '))}${field(t('原文定位','Source locator'),d.locator)}${field(t('路线','Route'),d.tag)}${field(t('原理推断','Mechanism inferred'),d.mechanism)}${field(t('待验证','Open question'),d.gap)}</article>`).join('')}</html>`
}
