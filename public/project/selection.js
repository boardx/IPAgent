import {publicSelection} from './import.js'

// One local tab pair per click. The URL fragment contains a short-lived random
// channel name, never a record, an access key, a reference or a quote.
export function selectionKey(params,hash){
 return params.get('src')==='evidence'&&params.get('topic')==='custom'&&
   /^#selection=[a-f0-9]{64}$/.test(hash)?hash.slice(11):''
}
function channel(key,onMessage,finish,timeout){
 const pipe=new BroadcastChannel('ipagent-selection-'+key)
 let ended=false
 const close=value=>{
   if(ended)return
   ended=true
   clearTimeout(timer)
   window.removeEventListener('pagehide',cancel)
   pipe.close()
   finish(value)
 }
 const cancel=()=>close(null)
 const timer=setTimeout(cancel,timeout)
 window.addEventListener('pagehide',cancel,{once:true})
 pipe.onmessageerror=cancel
 pipe.onmessage=event=>{
   if(event.origin!==location.origin)return
   try{onMessage(event.data,send,close)}catch{cancel()}
 }
 const send=data=>pipe.postMessage(data)
 return {send,cancel}
}
export function openSelection(docs,lang,onDone){
 const selected=publicSelection(docs)
 if(!selected)throw Error('selection')
 const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
 let sent=false
 const pipe=channel(key,(message,send,close)=>{
   if(!sent&&message==='ready'){sent=true;send(selected)}
   else if(sent&&message==='loaded')close(true)
 },onDone,20000)
 try{
   window.open('/project/?lang='+(lang==='zh'?'zh':'en')+'&src=evidence&topic=custom#selection='+key,'_blank','noopener,noreferrer')
 }catch{pipe.cancel()}
 return pipe.cancel
}
export function receiveSelection(key){
 return new Promise(resolve=>{
   if(!/^[a-f0-9]{64}$/.test(key))return resolve(null)
   let pipe
   try{
     pipe=channel(key,(data,send,close)=>{
       const records=publicSelection(data)
       if(!records)return close(null)
       send('loaded')
       close(records.map(({id,title,abstract})=>({id,title,locator:abstract?'Abstract':'',excerpt:abstract})))
     },resolve,5500)
     pipe.send('ready')
   }catch{if(pipe)pipe.cancel();else resolve(null)}
 })
}
