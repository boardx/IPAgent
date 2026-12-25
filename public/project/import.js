import {publication,esc} from '../evidence/model.js'

const maxBytes=1024*1024
const langFor=lang=>(zh,en)=>lang==='zh'?zh:en
const fail=code=>{throw Error(code)}
const canonical=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{N}\p{L}]+/gu,'')
const names={
 id:['publication number','publication no','publication id','patent publication number','patent number','document id','document number','publication','id','公开号','公开（公告）号','专利公开号','公告号'],
 kind:['kind code','kind','文献种类代码'],country:['jurisdiction','country code','country','国别'],
 title:['title','patent title','invention title','标题','名称','发明名称'],
 abstract:['abstract','摘要'],excerpt:['excerpt','public excerpt','原文摘录','摘录'],
 locator:['locator','source locator','原文定位','出处'],origin:['ipagent source']
}
const lookup=new Map(Object.entries(names).flatMap(([key,arr])=>arr.map(alias=>[canonical(alias),key])))

// Reject broken quoting and shifted columns. A misplaced delimiter must never
// turn a private notes column into the next publication's abstract.
function readTable(input,sep,headerOnly=false){
 const rows=[]
 let row=[],cell='',quoted=false,closed=false
 for(let i=0;i<=input.length;i++){
   const ch=input[i]
   if(quoted){
     if(ch===undefined)fail('csv')
     if(ch==='"'){
       if(input[i+1]==='"'){cell+='"';i++}
       else{quoted=false;closed=true}
     }else cell+=ch
   }else if(ch===sep||ch==='\n'||ch==='\r'||ch===undefined){
     row.push(cell.trim())
     if(row.length>250)fail('limit')
     cell='';closed=false
     if(ch===sep)continue
     if(row.some(Boolean))rows.push(row)
     if(rows.length>1001)fail('limit')
     if(headerOnly)break
     row=[]
   }else if(closed){
     if(!/\s/u.test(ch))fail('csv')
   }else if(ch==='"'){
     if(cell.trim())fail('csv')
     cell='';quoted=true
   }else cell+=ch
 }
 return rows
}
function locateTable(text){
 // Google Patents exports can begin with search information. Skip metadata
 // without displaying it, using only an explicitly recognised publication field.
 const first=text.split(/\r\n?|\n/,12)
 let offset=0
 for(const line of first){
   for(const sep of [',','\t',';']){
     let header
     try{header=readTable(line,sep,true)[0]}catch{continue}
     if(!header)continue
     const fields=header.map(value=>lookup.get(canonical(value)))
     if(!fields.includes('id'))continue
     const relevant=fields.filter(Boolean)
     if(new Set(relevant).size!==relevant.length)fail('header')
     const rows=readTable(text.slice(offset),sep)
     rows.shift()
     return {fields,rows}
   }
   offset+=line.length
   if(text[offset]==='\r')offset++
   if(text[offset]==='\n')offset++
 }
 fail('header')
}

// Omit a field in full if it cannot safely prefill the form. Never shorten,
// invent or combine passages. The quote service still validates the edited set.
function field(raw,min,max){
 if(typeof raw!=='string'||!raw||raw.length>max||/[\uFFFD\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(raw))return ''
 const value=raw.trim().replace(/\s+/gu,' ')
 const normalized=value.normalize('NFKC')
 if(value.length<min||normalized.length>max||
    /^[\s'"]*[-+=@]|[<>@\x60\p{Cf}\p{Cs}]|&(?:lt|gt|#\d+|#x[\da-f]+);/iu.test(normalized)||
    /(?:https?|ftp|file|javascript|mailto|data)\s*:|www\.|\/\/[a-z0-9]|\b(?:password|passphrase|token|secret|api[-_ ]?key|密钥|密码)\s*[:=]|\b(?:sk|rk)[_-][\w-]{8,}|PRIVATE KEY/i.test(normalized))return ''
 return value
}
// Whitelist the three public columns that can leave the evidence workspace.
// In particular, its analyst's locator may apply to a drawing, not the abstract.
export function publicSelection(docs){
 if(!Array.isArray(docs)||docs.length!==3)return null
 const ids=new Set(),items=[]
 for(const row of docs){
   if(!row||row.demo||typeof row.id!=='string'||row.id.length>44||
      !row.id||publication(row.id)!==row.id||ids.has(row.id))return null
   ids.add(row.id)
   items.push({id:row.id,title:field(row.title,4,240),abstract:field(row.abstract,40,1500)})
 }
 return items
}
const complete=record=>/[A-Z]\d{0,2}$/.test(record.id)&&record.title&&record.locator&&record.excerpt

export function importRecords(raw){
 if(typeof raw!=='string'||raw.length>maxBytes||new TextEncoder().encode(raw).length>maxBytes)fail('limit')
 if(/[\uFFFD\p{Cs}\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(raw))fail('encoding')
 const {fields,rows}=locateTable(raw.replace(/^\uFEFF/,''))
 const found=new Map()
 let skipped=0
 for(const row of rows){
   if(row.length!==fields.length)fail('csv')
   const get=key=>row[fields.indexOf(key)]||''
   const source=get('id')
   const number=/^\d/.test(source)?get('country')+source:source
   const base=publication(number)
   const id=base&&!/[A-Z]\d{0,2}$/.test(base)&&get('kind')?publication(base+get('kind')):base
   if(!id||found.has(id)||get('origin').normalize('NFKC').toLowerCase()==='demo'){skipped++;continue}
   // An IPAgent comparison sheet can contain analyst notes and custom
   // locators. Its Abstract is the only eligible passage, with its own locator.
   const explicit=!fields.includes('origin')&&get('excerpt')
   const excerpt=field(explicit||get('abstract'),40,1500)
   const locator=explicit?field(get('locator'),2,100):excerpt?'Abstract':''
   found.set(id,{id,title:field(get('title'),4,240),locator,excerpt})
 }
 return {records:[...found.values()],skipped}
}

export function renderImport(lang){
 const t=langFor(lang)
 return `<details id="importer" class="no-print">
 <summary>${t('从 CSV 或 TSV 预填文献','Prefill from CSV or TSV')}</summary>
 <p class="fine">${t('文件只在本机读取。可用 Google Patents 或 IPAgent 导出的表格。请保留表头和公开号列，最多 1,000 行、250 列、1 MiB，使用 UTF-8。','Read locally in this browser. Use a Google Patents or IPAgent export with headers and a publication number column. UTF-8, up to 1,000 rows, 250 columns and 1 MiB.')}</p>
 <label class="field">${t('选择文件','Choose a file')}<input id="importFile" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"></label>
 <label class="field">${t('或粘贴含表头的表格','Or paste a table with headers')}<textarea id="importPaste" rows="3" spellcheck="false" autocomplete="off" placeholder="Publication Number,Title,Abstract"></textarea></label>
 <div class="row"><button id="importPreview" type="button">${t('在本机预览','Preview locally')}</button>
 <button id="importClear" type="button">${t('清空导入区','Clear import')}</button></div>
 <p class="fine">${t('仅提取公开号、标题及公开摘要。自制表格也可用 Excerpt 和 Locator 列提供原文及位置。不会将研究笔记填入摘录。','Uses publication IDs, titles and public abstracts. For your own table, use Excerpt and Locator for an exact passage and its location. Research notes are excluded.')}</p>
 <p id="importError" role="alert"></p><p id="importStatus" role="status"></p>
 <div id="importSelection" hidden>
 <div id="importRows" role="group" aria-label="${t('挑选文献','Choose publications')}"></div>
 <p class="fine">${t('缺失、超长或含不安全文本的字段留空。请补齐并核对文献种类代码、原文与出处，再申请报价。','Missing, oversized or unsafe fields stay blank. Check kind codes, passages and locators and complete the fields before requesting a quote.')}</p>
 <p role="status" id="importCount"></p>
 <label class="check"><input id="importConfirm" type="checkbox"><span>${t('我已核对所选文献。同意用它们替换下方全部文献，包括已填写的内容。','I reviewed my selection. Replace all publication fields below, including any previous entries.')}</span></label>
 <button class="primary" type="button" id="importApply" disabled>${t('将所选文献填入表单','Fill the form with selected records')}</button>
 </div></details>`
}
function preview(records,t){
 return records.map((r,i)=>`<article>
 <label><input type="checkbox" data-pick="${i}" ${records.length<=8?'checked':''}>
 <span><b>${esc(r.id)}</b> ${esc(r.title||t('标题待补','Title needed'))}
 ${complete(r)?'':'<small>'+t('待补充','Incomplete')+'</small>'}</span></label>
 ${r.excerpt?`<details><summary>${esc(r.locator||t('原文定位待补','Locator needed'))} · ${t('查看摘录','Read passage')}</summary><p>${esc(r.excerpt)}</p></details>`:''}
 </article>`).join('')
}

export function bindImport(lang,onApply){
 const box=document.getElementById('importer')
 if(!box)return
 const t=langFor(lang), el=name=>box.querySelector('#import'+name)
 const file=el('File'),paste=el('Paste'),rows=el('Rows'),confirm=el('Confirm'),apply=el('Apply')
 let version=0,records=[]
 const selected=()=>Array.from(rows.querySelectorAll('[data-pick]:checked'),x=>records[+x.dataset.pick])
 const reset=()=>{
   version++;records=[];rows.replaceChildren()
   el('Error').textContent='';el('Status').textContent=''
   el('Selection').hidden=true;confirm.checked=false;apply.disabled=true
 }
 const clear=()=>{reset();file.value='';paste.value=''}
 el('Clear').onclick=clear
 paste.oninput=()=>{file.value='';reset()}
 const update=()=>{
   const count=selected().length
   const ready=count>=3&&count<=8
   confirm.disabled=!ready
   apply.disabled=!ready||!confirm.checked
   el('Count').textContent=t(`已选 ${count} 篇，请选 3–8 篇。`,`${count} selected. Choose 3–8 publications.`)
 }
 rows.onchange=()=>{confirm.checked=false;update()}
 confirm.onchange=update
 apply.onclick=()=>{
   const chosen=selected()
   if(!confirm.checked||chosen.length<3||chosen.length>8||chosen.some(x=>!x))return
   clear()
   onApply(chosen)
 }
 const inspect=async()=>{
   reset()
   const ticket=version
   try{
     const item=file.files?.[0]
     if(item&&item.size>maxBytes)fail('limit')
     let raw=paste.value
     if(item){
       const buffer=await item.arrayBuffer()
       if(ticket!==version||!box.isConnected)return
       try{raw=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}catch{fail('encoding')}
     }
     const parsed=importRecords(raw)
     records=parsed.records
     el('Status').textContent=t(
       `读取 ${records.length} 篇，跳过 ${parsed.skipped} 条重复、示例或无效记录。`,
       `${records.length} publications. Skipped ${parsed.skipped} duplicate, sample or invalid rows.`)
     if(records.length<3)fail('few')
     rows.innerHTML=preview(records,t)
     el('Selection').hidden=false
     update()
   }catch(err){
     if(ticket!==version)return
     el('Error').textContent=({
       few:t('请导入至少三篇不同的公开文献。','Import at least three distinct public documents.'),
       header:t('请检查表头。需要一个公开号列，各表头不可重复。','Check the headers. Include one Publication Number column and avoid duplicate fields.'),
       limit:t('请使用不超过 1 MiB、1,000 行、250 列的表格。','Use at most 1 MiB, 1,000 rows and 250 columns.'),
       encoding:t('文字编码无效，请另存为 UTF-8。','Invalid text encoding. Save as UTF-8 and retry.')
     })[err.message]||t('请检查文件、引号与表格列数。','Check the file, quoting and number of columns.')
   }
 }
 file.onchange=()=>{paste.value='';return inspect()}
 el('Preview').onclick=inspect
}
