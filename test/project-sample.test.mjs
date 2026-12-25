import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {samplePage,pathForSample,worksheet} from '../scripts/project-sample.mjs'
import {sample,website,sourceFor,pack,catalogue} from '../src/research/package.js'
import {reportCSV,renderReport} from '../public/project/report.js'
import {allowedSource} from '../public/project/utils.js'
import {journeyEvents} from '../src/campaigns.js'
import {renderEdition} from '../src/daily.js'

const get=path=>readFileSync(new URL('../public'+path,import.meta.url),'utf8')
for(const lang of ['en','zh']){
 const path=pathForSample(lang),page=get(path+'index.html'),r=sample()
 test('public sample '+lang+' is a complete reproducible copy with only intended sources',()=>{
   assert.equal(page,samplePage(lang)+'\n')
   assert.equal(get(path+'wheel-comparison.csv'),worksheet(lang))
   assert.equal(worksheet(lang),reportCSV(r,lang).replaceAll('\r\n','\n')+'\n')
   const content=page.split('<article id="full-report">')[1].split('</article>\n</div>\n<p class="try-lead">')[0]
   assert.equal(content.replace(/ id="part-\d\d"/g,''),renderReport(r,lang).replace(/[ \t]+$/gm,''))
   assert.equal((page.match(/class="pr-card"/g)||[]).length,5)
   for(const i of [1,2,3,4,5,6,7]){
     assert.equal(page.split('id="part-0'+i+'"').length,2)
     assert.match(page,new RegExp('href="#part-0'+i+'"'))
   }
   assert.ok(page.includes('<link rel="canonical" href="'+website+path+'">'))
   assert.ok(get('/sitemap.xml').includes('<loc>'+website+path+'</loc>'))
   assert.ok(get('/project/index.html').includes('href="'+path+'"'))
   for(const target of ['en','zh'])assert.ok(page.includes('rel="alternate" hreflang="'+(target==='en'?'en':'zh-CN')+'" href="'+website+pathForSample(target)+'"'))
   assert.doesNotMatch(page+worksheet(lang),/noindex|#access=|#session=|#quote=|client_reference_id|buy\.stripe|cs_live_|P199_|@example|<iframe|<form|<script[^>]*>[^<]+<|undefined|NaN/i)
   for(const topic of catalogue())if(topic.id!=='luggage')for(const row of topic.records)assert.equal(page.includes(row.id),false)
 })
 test('public destinations '+lang+' use only fixed topics without order data or consent',()=>{
   const anchors=Array.from(page.matchAll(/href="(\/project\/\?[^"]+)"/g),m=>new URL(m[1].replaceAll('&amp;','&'),website))
   assert.deepEqual(anchors.map(u=>u.searchParams.get('topic')).sort(),['battery','cup','custom','solar','torque'])
   for(const {searchParams:p,hash} of anchors){
     assert.deepEqual([...p.keys()],['lang','src','topic'])
     assert.equal(hash,'')
     assert.equal(p.get('lang'),lang)
     assert.equal(sourceFor(p.get('src')),'sample')
     assert.equal(allowedSource(p.get('src')),'sample')
   }
   for(const subject of ['luggage','cup','solar']){
     const entry=get('/cases/'+(lang==='zh'?'zh/':'')+subject+'/index.html')
     assert.ok(entry.includes('href="'+path+'"'))
     assert.ok(entry.includes('topic='+subject+'&amp;src=case'))
   }
   const first=renderEdition({number:1,day:'2026-12-25',slug:'rfid-audit',audience:'students',route:'example'},lang==='zh')
   assert.ok(first.includes('href="'+path+'"'))
 })
}
test('quoted engineering test gates use the same strict rise threshold in English and Chinese',()=>{
 for(const id of ['luggage','solar']){
   const rows=JSON.parse(pack({...sample().brief,topic:id}).snapshot).topic.records
   const pairs=rows.filter(row=>row.test[1].includes('over 20%')||row.test[1].includes('more than 20%'))
   assert.equal(pairs.length,1)
   assert.match(pairs[0].test[0],/增幅超过 20%/)
   assert.doesNotMatch(pairs[0].test[0],/20% 以上/)
 }
})
test('public report clipboard and optional counter have no reference to private inputs',()=>{
 const src=get('/project/sample/page.js')
 assert.ok(journeyEvents.includes('p199_public'))
 assert.match(src,/globalPrivacyControl/)
 assert.match(src,/doNotTrack/)
 assert.match(src,/JSON.stringify\(\{event:'p199_public'\}\)/)
 assert.doesNotMatch(src,/location\.(?:hash|search|href)|document\.URL|referrer\b(?!')|localStorage|sessionStorage|\.value\b|\/api\/project/)
 assert.ok(get('/index.html').includes('href="/project/#recover"'))
 assert.ok(get('/index.html').includes('href="/research" data-en="NASA orders"'))
})
