import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildLibrary} from '../scripts/project-index.mjs'
import {catalogue,sourceFor} from '../src/research/package.js'
import {library} from '../public/patents/library.js'
import {cases} from '../public/patents/cases.js'
import {prepare} from '../public/patents/search.js'
import {scopeFor,showScope} from '../public/patents/scope.js'
import {allowedSource} from '../public/project/utils.js'

const classify=q=>scopeFor(q,prepare(q,cases))
const render=(q,lang='en')=>showScope(classify(q),lang)
const path=part=>new URL('../public/patents/'+part,import.meta.url)
test('static 25-publication catalogue follows the real fixed offer and omits analysis and orders',()=>{
 const contents=readFileSync(path('library.js'),'utf8')
 assert.equal(contents,buildLibrary())
 assert.equal(library.length,5)
 assert.deepEqual(library.map(x=>x.id),catalogue().map(x=>x.id))
 assert.equal(new Set(library.flatMap(t=>t.records.map(r=>r.id))).size,25)
 for(const topic of library){
   const item=catalogue().find(x=>x.id===topic.id)
   assert.deepEqual(topic.question,item.question)
   assert.deepEqual(topic.records.map(({id,title,url})=>({id,title,url})),item.records)
   for(const doc of topic.records){
     assert.deepEqual(Object.keys(doc),['id','title','route','locator','published','url'])
     assert.ok(doc.url.startsWith('https://patents.google.com/patent/'+doc.id+'/'))
     assert.equal(doc.route.length,2)
     assert.equal(doc.locator.length,2)
     assert.ok(Date.parse(doc.published))
   }
 }
 assert.doesNotMatch(contents,/P199_|#session|client_reference|payment_link|orderId|"(?:gap|test|fit|excerpt|mechanism|ranking|priorities|experiment)"\s*:/i)
})
test('each fixed source can be found by kind-specific ID and URL and gives a correctly scoped neutral quote',()=>{
 for(const topic of library)for(const doc of topic.records){
   for(const query of [doc.id.toLowerCase(),doc.url+'?q=PRIVATE#ignore',doc.id.replace(/(\d)([A-Z]\d?)$/,'$1 $2')]){
     const m=classify(query)
     assert.equal(m.mode,'exact',query)
     assert.deepEqual(m.ids,[doc.id])
     assert.equal(m.topic.id,topic.id)
   }
   for(const lang of ['en','zh']){
     const html=render(doc.url+'?q=PRIVATE#ignore',lang)
     assert.equal((html.match(/data-publication=/g)||[]).length,5)
     assert.equal((html.match(/class="found"/g)||[]).length,1)
     assert.equal((html.match(/<details open>/g)||[]).length,1)
     assert.ok(html.includes('href="/project/?lang='+lang+'&amp;src=library&amp;topic='+topic.id+'"'))
     assert.doesNotMatch(html,/PRIVATE|#ignore|stripe|#quote|<form|consent|checked|\/api\//)
     assert.ok(html.includes(doc.url))
   }
 }
 assert.equal(allowedSource('library'),'library')
 assert.equal(sourceFor('library'),'library')
})
test('an unverified version is never passed off as a match',()=>{
 for(const topic of library)for(const doc of topic.records){
   const stem=doc.id.replace(/[A-Z]\d{0,2}$/,'')
   assert.equal(classify(stem).mode,'kind')
   assert.equal(classify(stem+'X8').mode,'missing')
   for(const q of [stem,stem+'X8'])assert.doesNotMatch(render(q),/scope-quote|src=library/)
 }
})
test('legal and filing questions lead to professional tools, with no recommendation to buy',()=>{
 for(const q of ['Can I patent a cup lid?','battery inspection patentability','FTO on solar panel cleaning',
   'Will my luggage wheel infringe US7195322B2?', '杯盖防漏设计是否侵权？','如何申请电芯超声检测专利？','机器人扭矩传感的自由实施']){
   assert.equal(classify(q).mode,'professional',q)
   for(const lang of ['en','zh']){
     assert.match(render(q,lang),/href="\/experts\//)
     assert.doesNotMatch(render(q,lang),/scope-quote|src=library|data-publication/)
   }
 }
})
test('phrase, topic and missing scope lead to distinct, bounded prompts',()=>{
 for(const [q,id] of [['strain bridge cross-check','US10352793B2'],['阵列转位与气流吹扫','US12438499B1'],['Slide-lock lid','US12179966B2']]){
   assert.equal(classify(q).mode,'phrase')
   assert.deepEqual(classify(q).ids,[id])
 }
 for(const item of cases)for(const q of item.keywords){
   assert.equal(classify(q).topic?.id,item.id,q)
 }
 for(const q of ['ultrasonic battery cell defect inspection','机器人关节扭矩传感器']){
   assert.equal(classify(q).mode,'topic')
   assert.equal(classify(q).ids.length,0)
 }
 for(const q of ['industrial water filtration','coffee cup heat loss','robot torque control without a sensor',
    'ultrasonic battery recycling','PRIVATE<img src=x>','optical lens','https://example.org/PRIVATE','not a field of interest']){
   assert.equal(classify(q).mode,'outside',q)
   assert.doesNotMatch(render(q),/scope-quote|src=library|<img|PRIVATE/)
 }
 const text=readFileSync(path('scope.js'),'utf8')
 assert.doesNotMatch(text,/fetch\(|localStorage|sessionStorage|document\.cookie|sendBeacon|XMLHttpRequest|\.postMessage\(/)
})
