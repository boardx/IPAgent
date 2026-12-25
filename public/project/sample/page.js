import {bindTrial} from './trial.js'

const node=id=>document.getElementById(id)
const zh=document.documentElement.lang==='zh-CN'
const address=location.origin+(zh?'/project/sample/zh/':'/project/sample/')
const copy=node('copy-sample'),print=node('print-sample')
copy.hidden=print.hidden=false
copy.onclick=async()=>{
 const out=node('copy-result')
 try{
   await navigator.clipboard.writeText(address)
   out.textContent=zh?'已复制公开链接，不含试算数据。':'Public link copied without trial data.'
 }catch{
   out.textContent=address
 }
}
print.onclick=()=>window.print()
bindTrial(node('trial'))
// The worksheet has no network listeners. Count only the public page opening.
if(!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1'&&window.doNotTrack!=='1'){
 fetch('/api/event',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',keepalive:true,
  headers:{'content-type':'application/json'},body:JSON.stringify({event:'p199_public'})}).catch(()=>{})
}
