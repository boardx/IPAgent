import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matrix,record} from '../public/evidence/model.js'
import {normalizeCustom} from '../src/research/custom.js'
import {importRecords,renderImport,bindImport} from '../public/project/import.js'

const fixture=[
 {id:'US1234567B2',title:'A flexible spacer',abstract:'A vibration isolator places a resilient spacer between a caster and the rotating support.'},
 {id:'EP123456A1',title:'Spring casing',abstract:'A telescopic caster suspension compresses a coil spring when a platform encounters a raised surface.'},
 {id:'WO2025123456A1',title:'An annular seal',abstract:'A radial seal protects the central axle from dust and water during operation of the wheel.'}
]
test('project CSV and TSV accept quoted public source fields, metadata, bilingual headers and explicit locators',()=>{
 const data='\uFEFFSearch URL,https://example.invalid/test\r\n"Publication Number","Title","Abstract"\r\n'+
  fixture.map(d=>[d.id,d.title,d.abstract].map(x=>'"'+x+'"').join(',')).join('\r\n')
 const {records,skipped}=importRecords(data)
 assert.equal(skipped,0)
 assert.deepEqual(records,fixture.map(d=>({id:d.id,title:d.title,excerpt:d.abstract,locator:'Abstract'})))
 assert.deepEqual(normalizeCustom({question:'How does the wheel limit wear?',records}).records,records)
 const text='公开号\t标题\t原文定位\t原文摘录\nUS-1234567-B2\t"A, ""wheel""\nunit"\tClaim 2\t'+fixture[0].abstract
 assert.deepEqual(importRecords(text).records[0],{id:'US1234567B2',title:'A, "wheel" unit',locator:'Claim 2',excerpt:fixture[0].abstract})
 const idOnly=importRecords('Country;Publication No.;Kind code;Title\nEP;123456;A1;Spring casing').records[0]
 assert.deepEqual(idOnly,{id:'EP123456A1',title:'Spring casing',locator:'',excerpt:''})
})
test('public evidence exports never fill private notes or inferred fields, demo and duplicate rows excluded',()=>{
 const docs=fixture.map((item,i)=>record({...item,locator:'NOTES',mechanism:'NOTES',gap:'NOTES',applicant:'NOTES',abstract:i?item.abstract:''}))
 docs.push({...docs[0],id:'US333333B2',demo:true},docs[1])
 const data=matrix(docs,'NOTES','NOTES')
 const result=importRecords(data)
 assert.equal(result.skipped,2)
 assert.equal(result.records.length,3)
 assert.deepEqual(result.records[0],{id:docs[0].id,title:docs[0].title,locator:'',excerpt:''})
 assert.equal(result.records[1].locator,'Abstract')
 assert.ok(!JSON.stringify(result).includes('NOTES'))
})
test('project preview rejects malformed encodings, excessive input, unsafe formulas, script text and altered columns',()=>{
 for(const raw of ['id,title\nUS123456B1,"truncated','id,title\nUS123456B1,"quote"x','id,title\nUS123456B1,ab,c','id,title,title\nUS123456B1,abc,def','title,number\na,b','id\n\u0000','id\n\uFFFD'])
   assert.throws(()=>importRecords(raw))
 assert.throws(()=>importRecords('id,title,abstract,notes\nUS123456B1,Title,private notes'),/csv/)
 for(const raw of ['字'.repeat(350000),'id\n'+'US123456A1\n'.repeat(1001),'id'+',x'.repeat(250)+'\nUS123456B1'])
   assert.throws(()=>importRecords(raw),/limit|header/)
 for(const risky of ['<svg onload=confirm(1)>','\uFF1Dformula','@DANGER',"'=SUM(A1)",'＋1234','-DANGER','https://test.invalid','somebody@example.invalid','www.example.com','\u202Emalicious','password=1234']){
   const entry=importRecords('id\ttitle\tabstract\nUS123456A1\t'+risky+'\t'+risky+fixture[1].abstract).records[0]
   assert.equal(entry.title,'')
   assert.equal(entry.excerpt,'')
 }
 assert.equal(importRecords('id,title,abstract\nUS123456B1,This is a title,'+'X'.repeat(1501)).records[0].excerpt,'')
})
function mounted(t){
 const dom=Object.fromEntries(['File','Paste','Preview','Rows','Apply','Confirm','Selection','Count','Clear','Status','Error'].map(name=>[name,{}]))
 const box={isConnected:true,querySelector:key=>dom[key.slice(7)]}
 const previous=globalThis.document
 t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous})
 globalThis.document={getElementById:id=>id==='importer'?box:null}
 const applied=[]
 let picks=[]
 dom.Rows.querySelectorAll=()=>picks.map(p=>({dataset:{pick:String(p)}}))
 dom.Rows.replaceChildren=()=>{picks=[]}
 dom.pick=items=>{picks=items;dom.Rows.onchange()}
 dom.confirm=()=>{dom.Confirm.checked=true;dom.Confirm.onchange()}
 bindImport('en',items=>applied.push(items))
 return {dom,applied}
}
test('local table selection requires three to eight entries and fresh review after any change',async t=>{
 const {dom,applied}=mounted(t)
 dom.Paste.value='id,title\n'+Array.from({length:9},(_,i)=>'US12345'+i+'B1,"R&D ""wheel"""').join('\n')
 await dom.Preview.onclick()
 assert.equal(dom.Selection.hidden,false)
 assert.match(dom.Rows.innerHTML,/R&amp;D &quot;wheel&quot;/)
 assert.doesNotMatch(dom.Rows.innerHTML,/checked/)
 for(const ids of [[0,1],[0,1,2,3,4,5,6,7,8]]){
   dom.pick(ids);dom.confirm();dom.Apply.onclick()
   assert.equal(dom.Apply.disabled,true)
   assert.equal(applied.length,0)
 }
 dom.pick([0,1,2]);dom.confirm();assert.equal(dom.Apply.disabled,false)
 dom.pick([1,2,3]);dom.Apply.onclick()
 assert.equal(applied.length,0)
 dom.confirm();dom.Apply.onclick()
 assert.deepEqual(applied[0].map(r=>r.id),['US123451B1','US123452B1','US123453B1'])
 assert.equal(dom.Paste.value,'')
 assert.equal(dom.Selection.hidden,true)
 dom.Apply.onclick()
 assert.equal(applied.length,1)
})
test('file reader rejects invalid UTF-8, blocks oversized files before reading, and ignores stale completions',async t=>{
 const {dom,applied}=mounted(t)
 dom.File.files=[{size:2,arrayBuffer:async()=>new Uint8Array([255,255]).buffer}]
 await dom.Preview.onclick()
 assert.match(dom.Error.textContent,/UTF-8/)
 dom.File.files=[{size:1048577,arrayBuffer:async()=>assert.fail()}]
 await dom.Preview.onclick()
 assert.match(dom.Error.textContent,/1 MiB/)
 let finish
 dom.File.files=[{size:100,arrayBuffer:()=>new Promise(resolve=>{finish=resolve})}]
 const pending=dom.Preview.onclick()
 dom.Clear.onclick()
 finish(new TextEncoder().encode('id\nUS12345A1\nUS123456B1\nUS1234567A1').buffer)
 await pending
 assert.equal(dom.Selection.hidden,true)
 assert.equal(applied.length,0)
})
test('import has no submission, network, storage or analytics calls and offers bilingual local review',()=>{
 for(const lang of ['en','zh']){
   const html=renderImport(lang)
   assert.match(html,/<details id="importer"/)
   assert.match(html,/id="importApply" disabled/)
   assert.match(html,lang==='en'?/Preview locally/:/在本机预览/)
   assert.doesNotMatch(html,/type="submit"|name=|<form|href=|\srequired/)
 }
 const src=readFileSync(new URL('../public/project/import.js',import.meta.url),'utf8')
 assert.doesNotMatch(src,/\b(?:fetch|sendBeacon|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|measure|submit)\b/)
})
