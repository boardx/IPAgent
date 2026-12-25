import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {refOK,ingress,checkedCheckout,asBrief,isDemo,allowedSource} from '../public/project/utils.js'
import {views} from '../public/project/views.js'
import {sampleBrief,catalogue,sample} from '../src/research/package.js'

const quote='P199_'+'f'.repeat(32),key='2'.repeat(64),session='cs_live_'+'a'.repeat(32)
const catalogueResponse={topics:catalogue(),sample:sample()}
test('project accepts only recognized fragments, identifies and excludes the demo',()=>{
 assert.deepEqual(ingress('#session='+session),{session})
 assert.deepEqual(ingress('#access='+key),{key})
 for(const hash of ['#access=','?access='+key,'#session=cs_test_fake','#access=bad','#recover']){
   assert.deepEqual(ingress(hash),{})
 }
 assert.ok(refOK(quote))
 assert.ok(refOK('91dfda3a-2bf6-44c1-aa43-8d27c04f702d'))
 assert.ok(!refOK(key))
 assert.ok(isDemo(sampleBrief))
 assert.equal(allowedSource('private'), 'direct')
 assert.equal(allowedSource('case'), 'case')
})
test('payment destination is fixed to a confirmed quote and Stripe origin',()=>{
 const url='https://buy.stripe.com/abcd1234?client_reference_id='+quote
 assert.equal(checkedCheckout(url,quote),url)
 for(const invalid of [url.replace('https:','http:'),url.replace('buy.stripe.com','buy.stripe.com.example.com'),url+'#token',url+'&extra=1',url.replace(quote,'P199_'+'a'.repeat(32)),null])assert.equal(checkedCheckout(invalid,quote),null)
})
test('unselected fields cannot be sent as a hidden custom project',()=>{
 const record={id:' US-7195322-B2 ',locator:'Claim 1',title:'A title',excerpt:'A text',extra:'discard'}
 const b={...sampleBrief,question:'A technical question',records:[record],cost:250000}
 assert.deepEqual(asBrief(b),sampleBrief)
 const custom=asBrief({...b,topic:'custom'})
 assert.equal(custom.records[0].id,'US7195322B2')
 assert.equal(custom.records[0].extra,undefined)
 assert.equal(custom.cost,undefined)
})
test('both languages provide transparent terms, gated purchase and recovery actions',()=>{
 for(const lang of ['en','zh']){
   const ui=views(lang,catalogueResponse,sampleBrief)
   assert.match(ui.builder(false),/id="quote" disabled/)
   const active=views(lang,catalogueResponse,{...sampleBrief,topic:'solar'})
   assert.doesNotMatch(active.builder(false),/id="quote" disabled/)
   assert.match(active.builder(true),/id="select"/)
   const q={quote,summary:['光伏','Solar'],validUntil:new Date().toISOString(),available:false}
   assert.doesNotMatch(active.quote(q),/id="buy"/)
   assert.match(active.quote({...q,available:true}),/id="buy" disabled/)
   assert.match(active.quote(q),/US\$199/)
   const demo=ui.report({report:catalogueResponse.sample},true)
   assert.match(demo,/id="report"/)
   assert.doesNotMatch(demo,/id="copy"/)
   const custom=views(lang,catalogueResponse,{...sampleBrief,topic:'custom',question:'"><bad>',records:[{title:'<script>',excerpt:'</textarea><script>'}]})
   assert.doesNotMatch(custom.builder(false),/<script>|<bad>/)
 }
 const src=readFileSync(new URL('../public/project/app.js',import.meta.url),'utf8')
 assert.match(src,/history.replaceState/)
 assert.match(src,/globalPrivacyControl/)
 assert.match(src,/id="resend"/)
 assert.match(src,/sessionStorage.setItem/)
 assert.doesNotMatch(src,/plink_|buy\.stripe\.com|localStorage\.setItem\([^\n]*(session|email|brief)/)
})

import {preferences} from '../public/project/utils.js'
test('only whitelisted public decision options are transferred, without customer text or checkout consent',()=>{
 const params=new URLSearchParams({topic:'torque',priority:'reliability',secondary:'cost',stage:'review',market:'EP',consent:true,
   question:'private',price:1,agreed:true,records:'not records'})
 assert.deepEqual(preferences(params),{priority:'reliability',secondary:'cost',stage:'review',market:'EP'})
 for(const [k,v] of Object.entries({topic:'custom',market:'ZZ',stage:'sell',secondary:'reliability',priority:'arbitrary'})){
   const p=new URLSearchParams(params);p.set(k,v);assert.deepEqual(preferences(p),{})
 }
 assert.equal(allowedSource('decision'),'decision')
 assert.deepEqual(ingress('#quote='+key),{code:key})
 assert.deepEqual(ingress('?quote='+key),{})
 assert.deepEqual(ingress('#quote='+quote),{})
 const ui=views('en',catalogueResponse,{...sampleBrief,topic:'custom',records:[]})
 const scope={...sampleBrief,topic:'torque',market:'JP',ids:['JP1234567A']}
 const markup=ui.quote({quote,code:key,scope,available:true,summary:['扭矩','Torque'],validUntil:new Date().toISOString()})
 assert.match(markup,/JP1234567A/)
 assert.match(markup,/Japan/)
 assert.doesNotMatch(markup,new RegExp('id="edit"|'+key+'|checked'))
 assert.match(markup,/id="saveQuote"/)
})
