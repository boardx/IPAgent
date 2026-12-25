import {checkProject} from './check.js'

// Run locally before requesting a quote or locking an already-paid selection.
// An untouched blank input is a missing item, not an error while typing.
export function bindChecks(node,getBrief,lang){
 const t=(zh,en)=>lang==='zh'?zh:en
 const question=node.querySelector('#question')
 const bar=document.createElement('div')
 bar.id='sourceCheck'
 const count=document.createElement('b')
 const next=document.createElement('button')
 next.type='button'
 next.textContent=t('定位待补项 ↓','Go to next field ↓')
 bar.append(count,next)
 question.closest('label').before(bar)
 const fields=new Map()
 const seen=new Set()
 let all=false,first
 function link(key,control){
   const note=document.createElement('span')
   note.className='fieldIssue'
   note.hidden=true
   note.id='issue-'+key.replaceAll('.','-')
   control.after(note)
   fields.set(key,{control,note})
   if(control.value)seen.add(key)
   control.addEventListener('blur',()=>{seen.add(key);refresh()})
 }
 link('question',question)
 for(const el of node.querySelectorAll('fieldset [data-name]')){
   link('records.'+el.closest('fieldset').dataset.row+'.'+el.dataset.name,el)
 }
 function refresh(){
   const brief=getBrief()
   const errors=new Map(checkProject(brief,lang).map(issue=>[issue.field,issue.message]))
   let complete=brief.records.length
   for(let i=0;i<brief.records.length;i++){
     if(['id','title','locator','excerpt'].some(key=>errors.has('records.'+i+'.'+key)))complete--
   }
   first=fields.get(errors.keys().next().value)?.control
   const summary=t(`文献格式 ${complete}/${brief.records.length} 完整`,`${complete} of ${brief.records.length} publications complete`)
   count.textContent=summary+' · '+(errors.size?t(`${errors.size} 项待核对`,errors.size===1?'1 field to review':`${errors.size} fields to review`):
     t('格式检查通过，请核对原文','Format checked. Verify against the originals.'))
   next.hidden=!errors.size
   for(const [key,{control,note}] of fields){
     const message=errors.get(key)
     const show=Boolean(message&&(all||seen.has(key)))
     note.textContent=show?message:''
     note.hidden=!show
     if(show){
       control.setAttribute('aria-invalid','true')
       control.setAttribute('aria-describedby',note.id)
     }else{
       control.removeAttribute('aria-invalid')
       control.removeAttribute('aria-describedby')
     }
   }
   return !errors.size
 }
 function focusFirst(){
   if(!first)return
   seen.add([...fields].find(([,v])=>v.control===first)[0])
   refresh()
   first.scrollIntoView({block:'center'})
   first.focus({preventScroll:true})
 }
 next.onclick=focusFirst
 node.addEventListener('invalid',()=>{if(!all){all=true;refresh()}},true)
 refresh()
 return {refresh,valid(){
   all=true
   if(refresh())return true
   focusFirst()
   return false
 }}
}
