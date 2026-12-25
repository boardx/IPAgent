import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from '../public/evidence/model.js'
import {publicSelection} from '../public/project/import.js'
import {selectionKey,openSelection,receiveSelection} from '../public/project/selection.js'
import {ingress} from '../public/project/utils.js'
import {journeyEvents} from '../src/campaigns.js'

const articles=()=>['US012345B1','CN234560A','WO324560A1'].map((id,i)=>({
 id,title:'Spacer design '+i,abstract:'An elastomer spacer fits inside a guide that holds a wheel axle. Assembly '+i,
 locator:'PRIVATE location',tag:'PRIVATE label',gap:'PRIVATE note',experiment:'PRIVATE design',
 mechanism:'PRIVATE inference',applicant:'PRIVATE company',question:'PRIVATE topic',consent:true
}))
const key='1'.repeat(64)
const custom=new URLSearchParams('topic=custom&src=evidence')
test('selection accepts one workspace fragment only, disjoint from checkout and access',()=>{
 const fragment='#selection='+key
 assert.equal(selectionKey(custom,fragment),key)
 for(const value of ['#selection=','#recover','#access='+key,'#quote='+key,fragment+'&session=cs_live_'+'q'.repeat(32),
   fragment+'&access='+key,fragment+'0',fragment.slice(0,-1)])
   assert.equal(selectionKey(custom,value),'')
 for(const query of ['','topic=custom','src=evidence','src=protect&topic=custom','src=evidence&topic=solar'])
   assert.equal(selectionKey(new URLSearchParams(query),fragment),'')
 assert.deepEqual(ingress(fragment),{})
 assert.ok(journeyEvents.includes('p199_prefill'))
})
test('only three distinct public rows enter, omitting all annotations and unusable values',()=>{
 const rows=articles(),selected=publicSelection(rows)
 assert.deepEqual(Object.keys(selected[0]),['id','title','abstract'])
 assert.doesNotMatch(JSON.stringify(selected),/PRIVATE|consent/)
 for(const invalid of [null,[],rows.slice(1),[...rows,rows[0]],[rows[1],rows[1],rows[2]]])assert.equal(publicSelection(invalid),null)
 for(const invalid of [{demo:true},{id:'<html>'},{id:'https://patents.google.com/patent/US001234B1/en'},{id:''}]){
   assert.equal(publicSelection([{...rows[0],...invalid},...rows.slice(1)]),null)
 }
 const demo=parse('id,IPAgent source\nUS012345B1,ＤＥＭＯ').docs[0]
 assert.equal(publicSelection([demo,...rows.slice(1)]),null)
 rows[0].title='<img src=x>'
 rows[0].abstract='short'
 rows[1].abstract='a'.repeat(1501)
 rows[2].abstract='A sentence with a private email address person@example.invalid'
 assert.equal(publicSelection(rows)[0].title,'')
 assert.ok(publicSelection(rows).every(r=>r.abstract===''))
 const src=readFileSync(new URL('../public/project/selection.js',import.meta.url),'utf8')
 assert.doesNotMatch(src,/\b(?:fetch|sendBeacon|localStorage|sessionStorage|indexedDB|XMLHttpRequest|document\.cookie)\b/)
})
function tabs(t){
 const native=new Map()
 const channels=[],tabs=[]
 const origin='https://ipagent.invalid'
 const set=(key,value)=>{
   native.set(key,Object.getOwnPropertyDescriptor(globalThis,key))
   Object.defineProperty(globalThis,key,{value,configurable:true})
 }
 const browser=new EventTarget()
 browser.open=(url,where,features)=>{tabs.push({url:new URL(url,origin),where,features});return null}
 set('window',browser)
 set('location',{origin})
 set('BroadcastChannel',class{
   constructor(name){this.name=name;channels.push(this)}
   close(){this.closed=true}
   postMessage(data){
     for(const peer of channels)if(peer!==this&&peer.name===this.name&&!peer.closed){
       const message=structuredClone(data)
       queueMicrotask(()=>{if(!peer.closed)peer.onmessage({origin,data:message})})
     }
   }
 })
 t.after(()=>{for(const [key,d] of native)if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]})
 return {tabs,channels,browser}
}
test('two simultaneous workspaces stay isolated, close on receipt and never expose text or notes',async t=>{
 const {tabs:opened,channels}=tabs(t)
 const a=articles(),b=articles(),outcomes=[]
 b[0].title='Unrelated source'
 openSelection(a,'en',ok=>outcomes.push(ok))
 openSelection(b,'zh',ok=>outcomes.push(ok))
 assert.equal(opened.length,2)
 assert.notEqual(opened[0].url.hash,opened[1].url.hash)
 a[0].title='Edited after opening'
 for(const {url,where,features} of opened){
   assert.doesNotMatch(url.href,/PRIVATE|012345|Spacer|Unrelated/)
   assert.equal(where,'_blank')
   assert.equal(features,'noopener,noreferrer')
 }
 const [x,y]=await Promise.all(opened.toReversed().map(({url})=>receiveSelection(selectionKey(url.searchParams,url.hash))))
 assert.equal(y[0].title,'Spacer design 0')
 assert.equal(x[0].title,'Unrelated source')
 assert.equal(y[0].locator,'Abstract')
 assert.equal(x[0].excerpt,b[0].abstract)
 assert.doesNotMatch(JSON.stringify([x,y]),/PRIVATE|consent/)
 assert.deepEqual(outcomes,[true,true])
 assert.ok(channels.every(c=>c.closed))
})
test('clearing, navigating away, a missing channel and expiry never cause an automatic submission',async t=>{
 const {channels,browser}=tabs(t)
 t.mock.timers.enable({apis:['setTimeout']})
 const outcomes=[]
 const cancel=openSelection(articles(),'zh',ok=>outcomes.push(ok))
 cancel();cancel()
 openSelection(articles(),'en',ok=>outcomes.push(ok))
 browser.dispatchEvent(new Event('pagehide'))
 openSelection(articles(),'en',ok=>outcomes.push(ok))
 const receiver=receiveSelection(key)
 t.mock.timers.tick(21000)
 assert.equal(await receiver,null)
 assert.deepEqual(outcomes,[null,null,null])
 assert.ok(channels.every(c=>c.closed))
 delete globalThis.BroadcastChannel
 assert.equal(await receiveSelection(key),null)
 assert.throws(()=>openSelection(articles(),'en',()=>{}))
})
