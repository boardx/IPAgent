import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {industry} from '../src/research/industry.js'
import {validated} from '../src/research/package.js'
import {outcome} from '../public/decisions/calc.js'
import {renderDecision} from '../scripts/decision-cases.mjs'

const read=name=>readFileSync('public/decisions/'+name,'utf8')
test('the four industrial pages are static, bilingual and reproducible from the verified sources',()=>{
 for(const lang of ['zh','en'])for(const topic of industry){
   const directory=(lang==='zh'?'zh/':'')+topic.id+'/'
   const html=read(directory+'index.html')
   assert.equal(html,renderDecision(topic.id,lang))
   assert.ok(html.includes('rel="canonical" href="https://ipagent.boardx.workers.dev/decisions/'+directory+'"'))
   for(const tag of ['en','zh-CN'])assert.ok(html.includes('hreflang="'+tag+'"'))
   assert.ok(html.includes('src="/decisions/'+topic.id+'.svg"'))
   const svg=read(topic.id+'.svg')
   assert.doesNotMatch(svg,/<(?:script|image|foreignObject)|href="(?!#)/)
   assert.doesNotMatch(html,/<form|\bon(?:click|load|error)=|src="(?:https?:|\/\/)|\b(?:undefined|null|NaN)\b/)
   const choices=Array.from(html.matchAll(/name="constraint" id="c(\d)" value="([A-Z0-9]+)"/g))
   assert.equal(choices.length,3)
   assert.equal(new Set(choices.map(c=>c[2])).size,3)
   for(const [,n,id] of choices){
     const r=topic.records.find(item=>item.id===id)
     const card=html.split('<article class="result" id="r'+n+'"')[1].split('</article>')[0]
     assert.ok(card.includes('href="'+r.url+'"'))
     assert.ok(card.includes(r.locator[lang==='zh'?0:1]))
     assert.ok(card.includes(r.mechanism[lang==='zh'?0:1]))
     assert.ok(!card.includes(r.test[lang==='zh'?0:1]))
     assert.ok(card.includes('US$199')&&card.includes('30 '),r.id)
     const preset=card.match(/class="choose" href="([^"]+)"/)[1].replaceAll('&amp;','&')
     const url=new URL(preset,'https://ipagent.boardx.workers.dev')
     assert.equal(url.pathname,'/project/')
     const {src,lang:selected,...brief}=Object.fromEntries(url.searchParams)
     assert.equal(src,'decision');assert.equal(selected,lang)
     assert.deepEqual(brief,validated(brief))
     assert.equal(brief.market,'US')
     assert.equal(brief.topic,topic.id)
     assert.deepEqual([brief.priority,brief.secondary],r.fit)
     assert.equal(card.match(/type="number"/g)?.length,2)
     assert.match(card,/<output for="x\d0 x\d1">-?\d+/)
   }
 }
})
test('calculations preserve units and signs without creating a negative buffer shortage',()=>{
 assert.equal(outcome(8,5,true),3)
 assert.equal(outcome(5,8,true),0)
 assert.equal(outcome(98,91),7)
 assert.equal(outcome(23,15),8)
 assert.equal(outcome(12.4,12),0.4)
 assert.equal(outcome(0.64,0.21),0.43)
 assert.equal(outcome(8.50,6.25),2.25)
 assert.equal(outcome(-0.62,-0.11),-0.51)
 assert.equal(outcome(0.29,0.3),-0.01)
 assert.doesNotMatch(read('calc.js'),/fetch\(|XMLHttpRequest|storage|cookie|\.innerHTML|\.href\b|sendBeacon|postMessage/i)
 const css=read('style.css')
 for(let n=0;n<3;n++)assert.ok(css.includes('#c'+n+':checked~#r'+n))
})
