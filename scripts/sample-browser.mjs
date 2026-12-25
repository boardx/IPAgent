// Local assets and signed purchase fixtures by default. --live reads only public
// site resources. Both modes intercept metrics, block redirects and forbid writes
// to a real Worker, payment processor, email service or third-party site.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {localShop,origin} from './project-local.mjs'
import {sample,catalogue} from '../src/research/package.js'
import {reportCSV} from '../public/project/report.js'

const live=process.argv.includes('--live')
const folder='.local/sample-browser-'+(live?'live':'local')
await mkdir(folder,{recursive:true})
const ids=sample().topic.records.map(r=>r.id)
const battery=catalogue().find(x=>x.id==='battery').records.map(r=>r.id)
const samplePath=lang=>'/project/sample/'+(lang==='zh'?'zh/':'')
const types={html:'text/html;charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',csv:'text/csv;charset=utf-8'}
const paths=new Set(['/mark.svg','/project/','/api/project',...['en','zh'].flatMap(lang=>{
  const path=samplePath(lang)
  return [path,path+'wheel-comparison.csv']
})])
const handoff=(lang,topic)=>origin+'/project/?lang='+lang+'&src=sample&topic='+topic
const destinations=['en','zh'].flatMap(lang=>['custom','battery'].map(id=>handoff(lang,id)))
const browser=await chromium.launch({channel:'chrome',headless:true,
 args:['--disable-background-networking',...live?[]:['--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1']]})
let shop,paid=false,downloads
// Chrome can use the native download manager for <a download>, outside
// Playwright's fetch interception. Restrict that path to two loopback fixtures.
async function csvFixtures(){
 const files=new Map()
 for(const code of ['en','zh']){
   const path=samplePath(code)+'wheel-comparison.csv'
   files.set(path,await readFile('public'+path))
 }
 const server=createServer((req,res)=>{
   if(req.method!=='GET'||!files.has(req.url))return res.writeHead(404).end()
   res.writeHead(200,{'content-type':types.csv}).end(files.get(req.url))
 })
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
 return server
}

async function check(lang,enabled){
 const base=enabled||live?origin:'http://127.0.0.1:'+downloads.address().port
 const ctx=await browser.newContext({locale:lang==='zh'?'zh-CN':'en-US',javaScriptEnabled:enabled,
    acceptDownloads:true,serviceWorkers:'block'})
 const errors=[],writes=[],metrics=[]
 let permitFixture=false
 ctx.setDefaultTimeout(15000)
 ctx.on('page',tab=>tab.on('pageerror',e=>errors.push(e.message)))
 await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),path=url.pathname
   try{
     if(!live&&url.origin==='https://buy.stripe.com'&&path==='/local'){
       assert.ok(permitFixture&&!paid)
       const ref=url.searchParams.get('client_reference_id')
       assert.match(ref,/^P199_[a-f0-9]{32}$/)
       const session=await shop.purchase(ref)
       paid=true
       return await route.fulfill({contentType:'text/html',body:'<script>location.replace("'+origin+'/project/#session='+session.id+'")</script>'})
     }
     assert.equal(url.origin,base)
     assert.ok(!url.search||destinations.includes(url.href))
     if(path==='/api/event'){
       assert.equal(req.method(),'POST')
       const body=req.postDataJSON()
       assert.deepEqual(Object.keys(body),['event'])
       assert.ok(['p199_public','p199_view'].includes(body.event))
       metrics.push(body.event)
       return await route.fulfill({json:{ok:true}})
     }
     if(req.method()==='GET'){
       assert.ok(paths.has(path)||/^\/(?:project(?:\/sample)?|evidence|patents)\/[\w-]+\.(js|css|svg)$/.test(path),'Unexpected resource')
       if(live){
         const response=await route.fetch({maxRedirects:0})
         assert.equal(response.status(),200)
         return await route.fulfill({response})
       }
       if(!enabled&&path.endsWith('.csv'))return await route.continue()
       if(path!=='/api/project'){
         const file='public'+path+(path.endsWith('/')?'index.html':'')
         return await route.fulfill({body:await readFile(file),contentType:types[file.split('.').at(-1)]})
       }
     }else{
       assert.ok(!live&&permitFixture,'Unexpected submission')
       assert.equal(req.method(),'POST')
       assert.match(path,/^\/api\/project\/(quote|buy|unlock|access)$/)
       writes.push(path)
       if(path==='/api/project/quote'){
         const body=req.postDataJSON()
         assert.equal(body.source,'sample')
         assert.equal(body.consent,true)
         assert.equal(body.brief.topic,'battery')
         assert.deepEqual(Object.keys(body.brief).sort(),['market','priority','secondary','stage','topic'])
       }
     }
     assert.ok(shop&&!live)
     const result=await shop.request(path,req.method()==='GET'?undefined:req.postDataJSON())
     assert.equal(result.status,200)
     await route.fulfill({body:await result.text(),contentType:'application/json'})
   }catch(e){errors.push(path+' '+e.message);await route.abort()}
 })
 try{
   const page=await ctx.newPage()
   const url=base+samplePath(lang)
   if(!enabled){
     await page.goto(base+'/project/')
     for(const code of ['zh','en']){
       const link=page.locator('a[href="'+samplePath(code)+'"]').first()
       assert.ok(await link.isVisible(),'Missing static fallback for '+code)
     }
   }
   await page.goto(url)
   const cards=page.locator('#full-report .pr-card')
   assert.equal(await cards.count(),5)
   for(const card of await cards.all())assert.ok(await card.isVisible())
   const report=await page.innerText('#full-report')
   for(const id of ids)assert.ok(report.includes(id))
   assert.equal(await page.locator('#full-report .pr-section').count(),7)
   assert.equal(await page.locator('#trial tbody tr').count(),10)
   const result=page.locator('#trial-result')
   assert.equal(await result.getAttribute('data-state'),'hold')
   if(!enabled){
     assert.equal(await page.locator('#trial input:enabled').count(),0)
     assert.ok(await result.isVisible())
     const sheet=page.locator('a#worksheet')
     assert.ok(await sheet.isVisible())
     assert.equal(await sheet.getAttribute('href'),samplePath(lang)+'wheel-comparison.csv')
     assert.equal(await sheet.getAttribute('download'),'ipagent-sample-'+lang+'.csv')
     let text
     if(live){
       // Explicit GET keeps even a misconfigured CDN redirect on the allowlist.
       const response=await ctx.request.get(url+'wheel-comparison.csv',{maxRedirects:0})
       assert.equal(response.status(),200)
       text=await response.text()
     }else{
       const [csv]=await Promise.all([page.waitForEvent('download'),sheet.click()])
       text=await readFile(await csv.path(),'utf8')
       await csv.delete()
     }
     const normalized=x=>x.replaceAll('\r\n','\n').trimEnd()
     assert.equal(normalized(text),normalized(reportCSV(sample(),lang)))
     assert.deepEqual(errors,[])
     console.log(lang,'No JavaScript: 5 publications, 7 sections, trial and complete CSV verified')
     return
   }
   await page.waitForSelector('#trial tbody input')
   assert.equal(await page.locator('#trial tbody input').count(),40)
   await page.evaluate(()=>document.fonts.ready.then(()=>true))
   for(const width of [320,390,768,1370]){
     await page.setViewportSize({width,height:880})
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
     const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
     assert.ok(extra<2,lang+' overflow '+extra+'px at '+width+'px')
     if(width===390||width===1370){
       for(const name of ['top','trial','projects']){
         await page.evaluate(name=>name==='top'?window.scrollTo(0,0):document.getElementById(name).scrollIntoView(),name)
         await page.screenshot({path:folder+'/'+lang+'-'+name+'-'+width+'.png'})
       }
     }
   }
   const initialMetrics=await page.evaluate(()=>navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.doNotTrack==='1'?[]:['p199_public'])
   assert.deepEqual(metrics,initialMetrics)
   await page.click('#trial-pass')
   assert.equal(await result.getAttribute('data-state'),'pass')
   const first=page.locator('#trial tbody input').first()
   await first.fill('')
   assert.equal(await result.getAttribute('data-state'),'invalid')
   assert.equal(await first.getAttribute('aria-invalid'),'true')
   await page.click('#trial-hold')
   assert.equal(await result.getAttribute('data-state'),'hold')
   await page.evaluate(()=>{
     history.replaceState(null,'',location.pathname+'?src=internal#private-test')
     Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copiedLink=value}}})
   })
   await page.click('#copy-sample')
   assert.equal(await page.evaluate(()=>window.copiedLink),url)
   assert.deepEqual(metrics,initialMetrics,'Changing trial data or copying the public URL must not send events')
   for(const [selector,topic] of [['#own-project','custom'],['#battery-project','battery']]){
     assert.equal(await page.locator('a'+selector).evaluate(el=>el.href),handoff(lang,topic))
     await page.click(selector)
     await page.waitForSelector('#quote')
     assert.equal(await page.inputValue('#topic'),topic)
     assert.equal(await page.isChecked('#consent'),false)
     assert.deepEqual(writes,[])
     if(topic==='custom'){
       assert.equal(await page.inputValue('#question'),'')
       await page.goto(url)
     }
   }
   if(!live&&lang==='en'){
     await page.check('#consent')
     permitFixture=true
     await page.click('#quote')
     await page.waitForSelector('#agreed')
     assert.equal(await page.isDisabled('#buy'),true)
     assert.deepEqual(writes,['/api/project/quote'])
     await page.check('#agreed')
     await page.click('#buy')
     await page.waitForSelector('#copy')
     assert.equal(await page.locator('#report .pr-card').count(),5)
     const delivery=await page.innerText('#report')
     for(const id of battery)assert.ok(delivery.includes(id))
     assert.ok(paid)
     const order=await shop.db.prepare("SELECT COUNT(*) n FROM project_orders WHERE source='sample' AND state='paid' AND amount_cents=19900 AND opened_at IS NOT NULL AND mail_state='sent'").first()
     assert.equal(order.n,1)
     assert.equal((await shop.db.prepare('SELECT COUNT(*) n FROM fixture_mail').first()).n,1)
   }
   assert.deepEqual(errors,[])
   console.log(lang,'Layouts, trial, public copy and both project links verified',permitFixture?'with simulated delivery':'without a submission')
 }catch(e){console.error(errors);throw e}
 finally{await ctx.close()}
}
try{
 if(!live){downloads=await csvFixtures();shop=await localShop()}
 for(const lang of ['en','zh'])for(const enabled of [false,true])await check(lang,enabled)
}finally{downloads?.close();await browser.close();await shop?.close()}
