// Synthetic records only. Never post to production, Stripe or external services.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {localShop,origin} from './project-local.mjs'

const live=process.argv.includes('--live')
const folder='.local/selection-browser-'+(live?'live':'local')
await mkdir(folder,{recursive:true})
const fixtures=[
 ['US1234567B2','Elastomer spacer','A caster wheel uses an elastomer spacer to reduce vibration. The spacer fits into a protective sleeve.'],
 ['JP567890A1','NOTSELECTED','NOTSELECTED abstract is on a separate line and must never appear in an order or cross the tab boundary.'],
 ['EP123450A1','Spring carrier','The caster wheel is mounted on a spring carrier. A curved slot in the spring carrier limits axle travel.'],
 ['WO2025123456A1','Seal assembly','The wheel assembly uses a seal to reduce dust penetration and wear in a housing with a replaceable bushing.']
]
const grid=['Publication Number\tTitle\tAbstract\tLocator\tApplicant\tGap\tMechanism',
 ...fixtures.map(row=>[...row,'LOCALONLY locator','LOCALONLY applicant','LOCALONLY gap','LOCALONLY theory'].join('\t'))].join('\n')
const publicRows=[0,2,3].map(i=>{
 const [id,title,excerpt]=fixtures[i]
 return {id,title,locator:'Abstract',excerpt}
})
const forbidden=/LOCALONLY|NOTSELECTED|JP567890A1/
const anyRecord=/LOCALONLY|NOTSELECTED|JP567890A1|US1234567B2|WO2025123456A1|EP123450A1|Elastomer|Spring carrier|Seal assembly|caster wheel/i
const browser=await chromium.launch({channel:'chrome',headless:true})
let shop
try{
 if(!live)shop=await localShop()
 for(const lang of ['en','zh']){
   const errors=[],writes=[],metrics=[]
   let canSubmit=false,paid=false
   const ctx=await browser.newContext({locale:lang==='zh'?'zh-CN':'en-US',acceptDownloads:true,serviceWorkers:'block'})
   ctx.setDefaultTimeout(12000)
   ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
   // Inspect the actual cross-tab payload, even fields never rendered by the receiving page.
   await ctx.addInitScript(()=>{
     const post=BroadcastChannel.prototype.postMessage
     window.selectionMessages=[]
     BroadcastChannel.prototype.postMessage=function(data){
       window.selectionMessages.push(structuredClone(data))
       return post.call(this,data)
     }
   })
   await ctx.route('**/*',async route=>{
     const req=route.request(),url=new URL(req.url()),path=url.pathname
     try{
       assert.doesNotMatch(decodeURIComponent(req.url()),anyRecord)
       assert.doesNotMatch(JSON.stringify(req.headers()),anyRecord)
       if(!live&&url.origin==='https://buy.stripe.com'&&path==='/local'){
         assert.ok(canSubmit&&!paid)
         const ref=url.searchParams.get('client_reference_id')
         assert.match(ref,/^P199_[a-f0-9]{32}$/)
         const s=await shop.purchase(ref)
         paid=true
         return await route.fulfill({contentType:'text/html',body:'<script>location.replace("'+origin+'/project/#session='+s.id+'")</script>'})
       }
       assert.equal(url.origin,origin)
       if(path==='/api/event'){
         const body=req.postDataJSON()
         assert.deepEqual(Object.keys(body),['event'])
         assert.match(body.event,/^(?:ip_|p199_)[a-z_]+$/)
         assert.doesNotMatch(req.postData(),anyRecord)
         metrics.push(body.event)
         return await route.fulfill({json:{ok:true}})
       }
       if(req.method()!=='GET'){
         writes.push(path)
         assert.ok(!live&&canSubmit,'Unexpected submission')
         assert.equal(req.method(),'POST')
         assert.match(path,/^\/api\/project\/(quote|buy|unlock|access)$/)
         assert.doesNotMatch(req.postData(),forbidden)
         if(path==='/api/project/quote'){
           const body=req.postDataJSON()
           assert.equal(body.source,'evidence')
           assert.equal(body.consent,true)
           assert.deepEqual(body.brief.records,publicRows)
         }
       }else{
         assert.match(path,/^\/(?:mark\.svg|(?:evidence|project|patents)\/(?:[\w-]+\.(?:js|css))?|api\/project)$/)
         for(const [key,value] of url.searchParams){
           assert.ok(['lang','src','topic','case'].includes(key))
           assert.ok(['en','zh','evidence','custom','solar'].includes(value))
         }
       }
       if(live){
         assert.equal(req.method(),'GET')
         const response=await route.fetch({maxRedirects:0})
         assert.equal(response.status(),200)
         return await route.fulfill({response})
       }
       if(path.startsWith('/api/')){
         const response=await shop.request(path,req.method()==='GET'?undefined:req.postDataJSON())
         assert.equal(response.status,200)
         return await route.fulfill({body:await response.text(),contentType:'application/json'})
       }
       const file='public'+path+(path.endsWith('/')?'index.html':'')
       const contentType={css:'text/css',js:'text/javascript',html:'text/html;charset=utf-8',svg:'image/svg+xml'}[file.split('.').at(-1)]
       return await route.fulfill({body:await readFile(file),contentType})
     }catch(e){errors.push(path+' '+e.message);await route.abort()}
   })
   const layout=async(page,selector,name)=>{
     await page.evaluate(()=>document.fonts.ready.then(()=>true))
     for(const width of [320,390,768,1370]){
       await page.setViewportSize({width,height:885})
       await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'start'}))
       const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
       assert.ok(overflow<2,name+' overflows at '+width+'px')
       if([390,1370].includes(width))await page.screenshot({path:folder+'/'+lang+'-'+name+'-'+width+'.png'})
     }
   }
   try{
     const page=await ctx.newPage()
     const inputPage=origin+'/evidence/?lang='+lang
     await page.goto(inputPage+'&case=solar')
     await page.waitForSelector('#cards article')
     assert.equal(await page.locator('#takeSelection').count(),0)
     assert.equal(await page.locator('#selectedProject a').evaluate(el=>el.href),origin+'/project/?lang='+lang+'&src=evidence&topic=solar')
     await page.goto(inputPage)
     await page.fill('#paste',grid)
     await page.click('#add')
     await page.uncheck('#list input[value="JP567890A1"]')
     assert.equal(await page.locator('#takeSelection').count(),0)
     await page.check('#list input[value="WO2025123456A1"]')
     await page.fill('#problem','LOCALONLY private question')
     await page.fill('#experiment','LOCALONLY test plan')
     await page.fill('#cards article:first-child [data-key="gap"]','LOCALONLY updated gap')
     assert.doesNotMatch(await page.locator('#selectedProject').textContent(),forbidden)
     if(!live){
       const [brief]=await Promise.all([page.waitForEvent('download'),page.click('#report')])
       await brief.delete()
       await page.locator('#ip-feedback button').filter({hasText:'199'}).click()
       assert.equal(await page.getAttribute('#exploreProject','href'),'#selectedProject')
       await page.click('#exploreProject')
       assert.equal(new URL(page.url()).hash,'#selectedProject')
       assert.equal(ctx.pages().length,1)
     }
     await layout(page,'#selectedProject','selection')
     const handoff=async()=>{
       const [target]=await Promise.all([ctx.waitForEvent('page'),page.click('#takeSelection')])
       await target.waitForSelector('#question')
       await page.waitForSelector('#takeSelection:enabled')
       assert.equal(await page.isVisible('#manualFile'),false)
       assert.equal(await target.evaluate(()=>window.opener===null),true)
       assert.equal(await target.inputValue('#topic'),'custom')
       assert.equal(await target.inputValue('#question'),'')
       assert.equal(await target.isChecked('#consent'),false)
       assert.equal(await target.getAttribute('html','lang'),lang==='zh'?'zh-CN':'en')
       assert.equal(new URL(target.url()).hash,'')
       assert.equal(new URL(target.url()).search,'?lang='+lang+'&topic=custom')
       assert.equal(await page.inputValue('#problem'),'LOCALONLY private question')
       assert.equal(await page.inputValue('#experiment'),'LOCALONLY test plan')
       assert.equal(await page.inputValue('#cards article:first-child [data-key="gap"]'),'LOCALONLY updated gap')
       const wire=await page.evaluate(()=>window.selectionMessages.at(-1))
       assert.deepEqual(wire,publicRows.map(({id,title,excerpt})=>({id,title,abstract:excerpt})))
       assert.equal(await target.locator('[data-row]').count(),3)
       for(const [i,row] of publicRows.entries())for(const [key,value] of Object.entries(row)){
         assert.equal(await target.inputValue('[data-row="'+i+'"] [data-name="'+key+'"]'),value)
       }
       assert.doesNotMatch(await target.content(),forbidden)
       for(const tab of [page,target]){
         assert.doesNotMatch(await tab.evaluate(()=>JSON.stringify([sessionStorage,localStorage,history.state])),anyRecord)
       }
       assert.deepEqual(writes,[])
       return target
     }
     const once=await handoff()
     await once.reload()
     await once.waitForSelector('#question')
     assert.equal(await once.locator('[data-name="id"]').first().inputValue(),'')
     await once.close()
     const target=await handoff()
     assert.match(await target.innerText('#sourceCheck'),lang==='en'?/3 of 3.*1 field/:/3\/3.*1 项/)
     await target.click('#sourceCheck button')
     assert.equal(await target.evaluate(()=>document.activeElement.id),'question')
     await layout(target,'#builder','prefill')
     if(!live){
       await target.fill('#question','How can we reduce vibration in a caster wheel?')
       const excerpt=target.locator('[data-row="2"] [data-name="excerpt"]')
       await excerpt.fill(publicRows[0].excerpt)
       await target.check('#consent')
       await target.click('#quote')
       assert.equal(await excerpt.evaluate(el=>document.activeElement===el),true)
       assert.deepEqual(writes,[])
       await layout(target,'fieldset[data-row="2"]','duplicate')
       await excerpt.fill(publicRows[2].excerpt)
       assert.equal(await target.isChecked('#consent'),false,'Changing an excerpt must clear prior consent')
       await target.check('#consent')
       canSubmit=true
       await target.click('#quote')
       await target.waitForSelector('#agreed')
       assert.equal(await target.locator('#draftNote').count(),0)
       assert.deepEqual(writes,['/api/project/quote'])
       assert.equal(await target.isDisabled('#buy'),true)
       await target.check('#agreed')
       await target.click('#buy')
       await target.waitForSelector('#copy')
       assert.ok(paid)
       for(const type of ['csv','html']){
         const [file]=await Promise.all([target.waitForEvent('download'),target.click('#'+type)])
         const report=await readFile(await file.path(),'utf8')
         assert.doesNotMatch(report,forbidden)
         for(const row of publicRows)for(const value of Object.values(row))assert.ok(report.includes(value))
       }
     }
     await target.close()
     await page.evaluate(()=>{window.BroadcastChannel=undefined})
     await page.click('#takeSelection')
     await page.waitForSelector('#manualFile:visible')
     assert.equal(await page.isEnabled('#takeSelection'),true)
     assert.equal(ctx.pages().length,1)
     assert.equal(new URL(await page.locator('#manualFile').evaluate(el=>el.href)).searchParams.get('topic'),'custom')
     assert.equal(metrics.filter(value=>value==='p199_prefill').length,2)
     assert.equal(metrics.includes('p199_import'),false)
     assert.deepEqual(errors,[])
     console.log(lang,live?'Read-only display and local selection':'Local synthetic quote, checkout, delivery, HTML and CSV','passed at 320, 390, 768 and 1370px')
   }catch(e){console.error(errors);throw e}
   finally{await ctx.close()}
 }
 if(shop){
   const row=await shop.db.prepare("SELECT COUNT(*) n FROM project_orders WHERE source='evidence' AND state='paid' AND amount_cents=19900 AND opened_at IS NOT NULL AND mail_state='sent'").first()
   assert.equal(row.n,2)
   assert.equal((await shop.db.prepare('SELECT COUNT(*) n FROM fixture_mail').first()).n,2)
 }
}finally{await browser.close();await shop?.close()}
