import {views} from './views.js'
import {reportCSV,reportHTML} from './report.js'
import {allowedSource,esc,ingress,keyOK,refOK,checkedCheckout,isDemo,asBrief,preferences} from './utils.js'
import {bindImport} from './import.js'
import {receiveSelection,selectionKey} from './selection.js'
import {bindChecks} from './check-view.js'
const initial=ingress(location.hash),recover=location.hash==='#recover'
const params=new URLSearchParams(location.search)
const selection=selectionKey(params,location.hash)
let lang=params.get('lang')==='zh'||(params.get('lang')!=='en'&&navigator.language.startsWith('zh'))?'zh':'en'
function cleanURL(){
 const query=new URLSearchParams({lang})
 if(['luggage','solar','cup','battery','torque','custom'].includes(params.get('topic')))query.set('topic',params.get('topic'))
 history.replaceState(null,'','/project/?'+query)
}
cleanURL()
let source=allowedSource(params.get('src')),catalog,order,quote,activeKey,example=false,busy=false
const t=(cn,en)=>lang==='zh'?cn:en
const $=id=>document.getElementById(id)
const show=id=>$(id)?.scrollIntoView({block:'start'})
const on=(id,fn)=>{if($(id))$(id).onclick=fn}
const record=()=>({id:'',title:'',locator:'',excerpt:''})
const fresh=()=>({topic:'luggage',priority:'performance',secondary:'reliability',stage:'prototype',market:'US',question:'',records:[record(),record(),record()]})
let form=fresh()
let imported=false,selectionNotice=''
const storageName='ipagent:project-v1'
const referenceName=storageName+':checkout'
function recentReference(){
 try{
   const item=JSON.parse(localStorage.getItem(referenceName))
   if(item?.until>Date.now()&&refOK(item.id)&&item.id.startsWith('P199_'))return item.id
   localStorage.removeItem(referenceName)
 }catch{}
 return ''
}
let saved=[]
try{
 const rows=JSON.parse(localStorage.getItem(storageName)||'[]')
 if(Array.isArray(rows))saved=rows.filter(row=>keyOK(row?.key)&&refOK(row?.id)&&Date.parse(row.expires)>Date.now())
}catch{}
function persist(){
 try{localStorage.setItem(storageName,JSON.stringify(saved))}catch{}
}
function measure(event){
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.doNotTrack==='1')return
 fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event}),credentials:'omit',redirect:'error',keepalive:true}).catch(()=>{})
}
async function api(op='',body,timeout=14000){
 const r=await fetch('/api/project'+(op?'/'+op:''),{method:body?'POST':'GET',cache:'no-store',credentials:'omit',redirect:'error',
 headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(timeout)})
 if(!r.ok)throw r.status
 return r.json()
}
function message(e){
 return ({
 400:t('请检查各项。自带文献必须有不同公开号、种类代码、原文标题、出处和足够长的不同摘录。请移除链接和私人信息。','Check the fields. Supply distinct publication numbers with kind codes, titles, locators and substantial, different excerpts. Remove links and private information.'),
 403:t('无法验证访问权限。请从结账邮箱或下方找回入口打开，请勿重复支付。','Access could not be verified. Use your checkout email or recovery below. Do not pay again.'),
 409:t('该订单已有选题。请重新打开报告。','A selection already exists. Reopen the report.'),
 410:t('报价已过期或已使用。如果已经付款，请查看邮箱。','Quote expired or already used. If you paid, check your email.'),
 429:t('请求过于频繁，请稍后再试。','Request limit reached. Please try later.'),
 503:t('服务暂不可用，请稍后再试。如已付款，请勿重复下单。','Service temporarily unavailable. Try again later. If you paid, do not order again.')
 })[e]||t('连接中断。请重试，如已付款请勿再次支付。','Connection interrupted. Retry. If you paid, do not pay again.')
}
function status(text){
 $('status').textContent=text
 $('status').hidden=!text
}
function decorate(){
 document.documentElement.lang=lang==='zh'?'zh-CN':'en'
 document.title=t('单项目专利研究包','Single-project patent research')+' · IPAgent'
 $('brand').href='/?lang='+lang
 $('lost').textContent=t('找回订单','Order access')
 $('language').textContent=t('English','中文')
 $('help').textContent=t('售后帮助','Order help')
 $('help').href=lang==='zh'?'/project/help/#zh':'/project/help/'
 $('free').textContent=t('免费对比工具','Free workspace')
 $('free').href='/evidence/?lang='+lang
}
function recovery(){
 const last=recentReference(),oldRef=$('reference')?.value??last,oldEmail=$('email')?.value??''
 $('recover').innerHTML=`<h2>${t('已有订单？','Already paid?')}</h2>
 ${saved.length||last?`<p>${t('此浏览器保留最近结账的报价编号和已打开的订单凭证。公用设备上请清除。','This browser saves the last checkout reference and opened order keys. Clear them on shared devices.')}</p>
 <div class="row">${saved.map((s,i)=>`<button type="button" data-open="${i}">${t('打开订单','Open order')} · ${esc(s.id.slice(0,8))}</button>`).join('')}
 <button id="forget">${t('清除本机凭证','Clear saved access')}</button></div>`:''}
 <p>${t('用订单号或报价编号和结账邮箱找回。每 10 分钟最多一次，每天最多 3 次。','Enter the order or quote ID and the email used at checkout. Allow 10 minutes between requests, up to three per day.')}</p>
 <form id="restore" autocomplete="off"><label class="field">${t('订单号或报价编号','Order or quote ID')}<input id="reference" required maxlength="59" spellcheck="false"></label>
 <label class="field">${t('结账邮箱','Checkout email')}<input type="email" id="email" required maxlength="254"></label>
 <button class="primary" id="resend">${t('重发访问链接','Request link')}</button></form><p role="status" id="sent"></p>`
 $('reference').value=oldRef;$('email').value=oldEmail
 $('restore').onsubmit=async e=>{
   e.preventDefault()
   const reference=$('reference').value.trim(),email=$('email').value.trim()
   if(!refOK(reference)){$('sent').textContent=t('请复制完整订单号或报价编号。','Paste the complete order or quote ID.');return}
   $('resend').disabled=true
   try{
     await api('recover',{reference,email})
     $('email').value=''
     $('sent').textContent=t('若资料匹配有效订单且未超过上限，链接会发往结账邮箱。请检查垃圾邮件。','If details match an active order within the request limit, a link will be emailed to the checkout address. Check spam as well.')
   }catch(err){$('sent').textContent=message(err)}finally{$('resend').disabled=false}
 }
 on('forget',()=>{
   if(busy)return
   saved=[];persist();activeKey=null;order=null;quote=null;form=fresh();imported=false;selectionNotice=''
   try{localStorage.removeItem(referenceName)}catch{}
   try{sessionStorage.removeItem(storageName)}catch{}
   $('reference').value='';$('email').value='';example=false
   render();show('recover')
 })
 for(const el of document.querySelectorAll('[data-open]'))el.onclick=()=>openOrder(saved[+el.dataset.open].key)
}
function download(file,content,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}))
 a.download=file;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function bindReport(report){
 for(const [id,render,type] of [['html',reportHTML,'text/html'],['csv',reportCSV,'text/csv']]){
   on(id,()=>{
     download('ipagent-'+(example?'sample':'project')+'-'+lang+'.'+id,render(report,lang),type)
     if(!example)measure('p199_export')
   })
 }
 on('print',()=>window.print())
 on('copy',async()=>{
   try{
     await navigator.clipboard.writeText(location.origin+'/project/#access='+activeKey)
     $('copied').textContent=t('已复制，请妥善保管。','Copied. Keep this link private.')
   }catch{$('copied').textContent=t('无法复制，请保存订单邮件。','Clipboard unavailable. Keep the order email.')}
 })
 on('repeat',()=>{if(busy)return;form=fresh();imported=false;selectionNotice='';source='repeat';order=null;quote=null;activeKey=null;render();scrollTo(0,0)})
}
function bindBuilder(){
 const node=$('builder')
 const checks=form.topic==='custom'?bindChecks(node,()=>asBrief(form),lang):null
 if(form.topic==='custom')bindImport(lang,records=>{
   if(busy||!node.isConnected)return
   form.records=records
   imported=true;selectionNotice=''
   render();show('question');$('question').focus({preventScroll:true})
 })
 node.oninput=e=>{
   const x=e.target
   if(x.dataset.name)form.records[+x.closest('fieldset').dataset.row][x.dataset.name]=x.value
   if(x.id==='question')form.question=x.value
   if(x.id==='question'||x.dataset.name){
     if(selectionNotice){selectionNotice='';$('draftNote')?.remove()}
     $('consent').checked=false
     checks?.refresh()
   }
 }
 node.onchange=e=>{
   const x=e.target
   if(x.tagName!=='SELECT'||!['topic','priority','secondary','stage','market'].includes(x.id))return
   selectionNotice=''
   const prior=form.priority
   form[x.id]=x.value
   if(form.secondary===form.priority)form.secondary=prior
   render();$(x.id).focus({preventScroll:true})
 }
 on('add',()=>{selectionNotice='';form.records.push(record());render();show('add');document.querySelector('fieldset:last-of-type input')?.focus()})
 for(const el of node.querySelectorAll('[data-remove]'))el.onclick=()=>{selectionNotice='';form.records.splice(+el.dataset.remove,1);render()}
 node.onsubmit=async e=>{
   e.preventDefault()
   if(busy||isDemo(form)||!$('consent').checked)return
   const brief=asBrief(form)
   if(checks&&!checks.valid())return
   busy=true
   for(const control of node.elements)control.disabled=true
   $('configMsg').textContent=t('正在核对范围…','Checking scope…')
   try{
     if(order?.unselected){
       try{await api('select',{key:activeKey,brief,consent:true})}catch(err){if(err!==409)throw err}
       order=await api('access',{key:activeKey});render();show('delivery')
     }else{
       const q=await api('quote',{brief,source,consent:true})
       if(q.amount!==19900||q.days!==30||!refOK(q.quote))throw 503
       if(imported&&brief.topic==='custom')measure('p199_import')
       quote=q;render();show('quoted')
     }
   }catch(err){for(const control of node.elements)control.disabled=false;$('configMsg').textContent=message(err)}
   finally{busy=false}
 }
}
function render(){
 decorate();recovery()
 const ui=views(lang,catalog,form)
 const w=$('workspace')
 if(order?.report){
   w.innerHTML=ui.report(order,false);bindReport(order.report);return
 }
 if(!catalog)return
 if(order?.unselected){
   w.innerHTML=`<div class="notice"><b>${t('已付款。请选择一个课题，确认后锁定。','Paid. Choose one project. Confirmation locks it.')}</b><p class="number">${esc(order.orderId)}</p>
   <p>${t('有效至','Access until')} ${ui.date(order.expiresAt)}</p></div>`+ui.builder(true)
   bindBuilder()
 }else if(quote){
   w.innerHTML=ui.quote(quote)
   on('print',()=>window.print())
   on('saveQuote',async()=>{
     if(!keyOK(quote?.code)||busy)return
     const link=location.origin+'/project/?lang='+lang+'#quote='+quote.code
     const feedback=$('linkState'),box=$('manualQuote')
     try{
       await navigator.clipboard.writeText(link)
       feedback.textContent=t('已复制，请妥善保管。','Copied. Keep the link private.')
       measure('p199_copy')
     }catch{
       box.hidden=false;box.value=link;box.focus();box.select()
       feedback.textContent=t('请手动复制上方链接。','Copy the selected link above.')
     }
   })
   on('edit',()=>{if(!busy){quote=null;render();show('builder')}})
   if($('agreed'))$('agreed').onchange=()=>{$('buy').disabled=!$('agreed').checked}
   on('buy',async()=>{
     if(busy||!$('agreed').checked||!quote.available)return
     busy=true;$('buy').disabled=true;$('agreed').disabled=true
     try{
       const result=await api('buy',{quote:quote.quote,agreed:true})
       const safe=checkedCheckout(result.url,quote.quote)
       if(!safe)throw 503
       // A broken return redirect or missing receipt should not lose the recovery reference.
       try{localStorage.setItem(referenceName,JSON.stringify({id:quote.quote,until:Date.now()+30*86400000}))}catch{}
       $('reference').value=quote.quote
       location.assign(safe)
     }catch(e){
       busy=false;$('buyMsg').textContent=message(e)
       if(e!==410){$('buy').disabled=false;$('agreed').disabled=false}
     }
   })
   return
 }else{
   w.innerHTML=ui.hero()+(!catalog.available?`<p class="warning">${t('报价开放，暂不可结账。','Quotes available. Checkout currently closed.')}</p>`:'')+ui.builder(false)
   if(selectionNotice&&form.topic==='custom'){
     const note=document.createElement('p')
     note.id='draftNote';note.className='notice';note.setAttribute('role','status')
     note.textContent=selectionNotice==='ok'?
       t('已从工作台带入 3 篇文献。请填写公开问题并核对原文。资料仍在浏览器内，尚未提交报价。','Three records opened from your workspace. Add your public question and check the sources. The draft is still in this browser. No quote submitted.'):
       t('未收到文献。请从工作台重新打开，或在下方导入 CSV。','No records received. Try again from the workspace or use CSV below.')
     $('builder').before(note)
   }
   bindBuilder()
 }
 const sample=()=>{
   example=true;const s=$('sampleView')||document.createElement('section')
   if(!s.id){s.id='sampleView';w.prepend(s)}
   s.innerHTML=ui.report({report:catalog.sample},true)
   s.hidden=false;$('builder').hidden=true
   bindReport(catalog.sample)
   const close=()=>{example=false;render();show('builder')}
   on('closeSample',close);on('back',close);show('sampleView')
 }
 on('freeDemo',sample);on('sample',()=>{if(!example)measure('p199_sample');sample()})
 if(example)sample()
}
async function openOrder(key,session){
 if(busy)return
 busy=true;status(t('正在核对订单…','Checking your order…'))
 try{
   if(session){
     let confirmed=false
     const deadline=Date.now()+60000
     for(let i=0;i<15&&Date.now()<deadline;i++){
       const data=await api('unlock',{session,key},Math.max(1,Math.min(14000,deadline-Date.now())))
       if(data.ok){confirmed=true;break}
       if(!data.waiting)break
       if(i<14)await new Promise(resolve=>setTimeout(resolve,Math.max(0,Math.min(3500,deadline-Date.now()))))
     }
     if(!confirmed)throw 202
   }
   const data=await api('access',{key})
   if(!data.orderId||!(data.report||data.unselected)||(!catalog&&data.unselected))throw 503
   order=data;activeKey=key;quote=null;example=false
   saved=[{id:data.orderId,key,expires:data.expiresAt},...saved.filter(s=>s.id!==data.orderId)]
   persist();if(session)try{sessionStorage.removeItem(storageName)}catch{}
   status('');render();scrollTo(0,0)
 }catch(err){
   status(err===202?t('付款仍在确认。请勿重复付款，请查收邮件或重试。','Payment confirmation is pending. Do not pay again. Check your email or retry.'):message(err))
   if(!catalog&&!order){
     const reload=document.createElement('button')
     reload.textContent=t('重新加载','Reload')
     reload.onclick=()=>location.reload()
     $('status').append(' ',reload)
   }
   const retry=document.createElement('button')
   retry.textContent=t('重试','Retry');retry.onclick=()=>openOrder(key,session)
   $('status').append(' ',retry);$('status').focus()
 }finally{busy=false}
}
async function start(){
 const transferred=selection?receiveSelection(selection):null
 decorate();recovery()
 on('language',()=>{if(!busy){lang=t('en','zh');cleanURL();render()}})
 let pending
 if(initial.session){
   const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
   pending={session:initial.session,key,at:Date.now()}
   try{sessionStorage.setItem(storageName,JSON.stringify(pending))}catch{}
 }else if(!initial.key&&!initial.code&&!recover&&!selection){
   try{
    const row=JSON.parse(sessionStorage.getItem(storageName))
    if(row&&keyOK(row.key)&&Date.now()-row.at<120000&&/^cs_live_[a-zA-Z0-9]{20,220}$/.test(row.session))pending=row
   }catch{}
 }
 try{
   const [available,records]=await Promise.all([api(),transferred])
   if(available.amount!==19900||available.days!==30||!available.topics.length)throw 503
   catalog=available
   if(params.get('topic')==='custom'||catalog.topics.some(x=>x.id===params.get('topic')))form.topic=params.get('topic')
   else form.topic=catalog.topics[0].id
   Object.assign(form,preferences(params))
   if(records){
     form.records=records
     selectionNotice='ok'
     measure('p199_prefill')
   }else if(selection)selectionNotice='missing'
   status('')
 }catch{catalog=null;status(message(503))}
 if(pending||initial.key)await openOrder(initial.key||pending.key,pending?.session)
 else if(catalog&&initial.code){
   busy=true
   try{
     const q=await api('resume',{code:initial.code})
     if(q.amount!==19900||q.days!==30||!refOK(q.quote)||!q.scope?.ids?.length)throw 503
     quote={...q,code:initial.code}
     render();measure('p199_resume')
   }catch(e){
     status(message(e))
     const link=document.createElement('a')
     link.textContent=t('打开项目页','Open project page');link.href='/project/?lang='+lang
     $('status').append(' ',link)
   }finally{busy=false}
 }
 else if(catalog){
   render()
   if(selectionNotice)show('draftNote')
   if(!recover){
     measure('p199_view')
     if(source==='decision')measure('p199_decision')
   }
 }
 if(recover)show('recover')
}
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return
 // A return from checkout may restore this page without rerunning scripts.
 // Always clear prior consent and verify any saved entitlement again.
 busy=false
 if(activeKey){$('workspace').replaceChildren();openOrder(activeKey);return}
 if(quote){
   render()
   status(t('若已付款请勿重复购买，请先查看结账邮箱或找回订单。','If you paid, check your checkout email or use order recovery before trying again.'))
   $('status').focus()
 }
})
start()
