// Real client and workerd integration. Only signed local fixtures. --live permits read-only GETs.
import {chromium} from 'playwright';
import {localShop,origin} from './project-local.mjs';
import {readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const live=process.argv.includes('--live');
const folder='.local/project-browser-'+(live?'live':'local');
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const shop=live?null:await localShop();
const errors=[];
try{
 const context=await browser.newContext({locale:'en-US',acceptDownloads:true});
 let lastQuote,payments=0,writes=0;
 const intercept=async route=>{
   const req=route.request(),url=new URL(req.url()),u=url.pathname;
   try{
    if(!live&&url.origin==='https://buy.stripe.com'&&u==='/local'){
      const ref=url.searchParams.get('client_reference_id');
      assert.match(ref,/^P199_[0-9a-f]{32}$/);
      lastQuote=ref;
      const s=await shop.purchase(ref);
      payments++;
      return route.fulfill({contentType:'text/html',body:'<script>location.replace("'+origin+'/project/#session='+s.id+'")</script>'});
    }
    assert.equal(url.origin,origin);
    if(u==='/api/event'){
      assert.deepEqual(Object.keys(req.postDataJSON()),['event']);
      if(live)return route.fulfill({json:{ok:true}});
    }
    if(live){
      assert.equal(req.method(),'GET');return route.continue();
    }
    if(u.startsWith('/api/')){
      if(req.method()==='POST'&&u!=='/api/event')writes++;
      const res=await shop.request(u,req.method()==='POST'?req.postDataJSON():undefined);
      if(!res.ok)errors.push(u+' returned '+res.status);
      return route.fulfill({status:res.status,body:await res.text(),contentType:'application/json'});
    }
    assert.match(u,/^\/[a-zA-Z0-9./_-]*$/);
    assert.ok(!u.includes('..'));
    const target='public'+u+(u.endsWith('/')?'index.html':'');
    const type={css:'text/css',js:'text/javascript',svg:'image/svg+xml',html:'text/html;charset=utf-8'}[target.split('.').at(-1)];
    return route.fulfill({body:await readFile(target),contentType:type});
   }catch(e){errors.push(u+' '+e.message);return route.abort()}
 };
 await context.route('**/*',intercept);
 let page=await context.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',err=>errors.push(err.message));
 const widths=async name=>{
   await page.waitForLoadState('load');
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   for(const width of [320,390,768,1370]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
    const extra=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    if(extra>1){
      const nodes=await page.evaluate(()=>Array.from(document.querySelectorAll('body *'))
        .filter(el=>el.getBoundingClientRect().right>innerWidth+1)
        .map(el=>el.tagName+'.'+el.className+'#'+el.id).slice(0,8));
      errors.push(name+' overflow '+extra+'px at '+width+' '+nodes.join(','));
    }
    if([390,1370].includes(width)&&['home','zh','paid','quote','sample','battery','torque','preview','handoff','scope-en','scope-zh'].includes(name))await page.screenshot({path:folder+'/'+name+width+'.png'});
   }
 };
 const download=async type=>{
    const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+type)]);
    const content=await readFile(await d.path(),'utf8');
    assert.ok(content.length>500);
    assert.doesNotMatch(content,/cs_live_|#access=|@example\.invalid/);
 };
 const checkLibrary=async lang=>{
   const initialWrites=writes;
   await page.goto(origin+'/?lang='+lang);
   await page.waitForSelector('#cards article');
   for(const [q,mode] of [['US12025586','kind'],['US12025586B1','missing'],['industrial water filtration','outside'],
       ['电芯超声回收','outside'],['Can I patent a cup lid?','professional'],['US 12,025,586 B2','exact']]){
     await page.fill('#problem',q);
     assert.equal(await page.locator('#scope-quote').count(),0);
     assert.equal(await page.locator('#review-match').getAttribute('href'),null);
     await page.press('#problem','Enter');
     await page.waitForSelector('#source-match[data-mode="'+mode+'"]');
     if(mode==='professional')assert.equal(await page.locator('#source-match a[href^="/experts/"]').count(),1);
     if(mode!=='exact')assert.equal(await page.locator('#scope-quote').count(),0);
   }
   assert.equal(await page.locator('[data-publication]').count(),5);
   assert.equal(await page.locator('[data-publication="US12025586B2"] details[open]').count(),1);
   assert.equal(await page.inputValue('#terms'),'US12025586B2');
   await widths('scope-'+lang);
   await page.fill('#terms','PRIVATE_LOCAL_EDIT');
   assert.equal(await page.locator('#scope-quote').evaluate(el=>el.href),origin+'/project/?lang='+lang+'&src=library&topic=battery');
   await page.click('#scope-quote');
   await page.waitForSelector('#quote');
   assert.equal(page.url(),origin+'/project/?lang='+lang+'&topic=battery');
   assert.equal(await page.inputValue('#topic'),'battery');
   assert.equal(await page.isChecked('#consent'),false);
   assert.equal(await page.locator('#consent').evaluate(el=>el.required&&el.validity.valueMissing),true);
   if(!live){
     await page.click('#quote');
     assert.equal(await page.locator('#agreed').count(),0);
   }
   assert.equal(writes,initialWrites);
 };
 try{
   for(const lang of ['zh','en'])await checkLibrary(lang);
   for(const [topic,lang,question] of [['battery','en','battery inspection with ultrasound'],['torque','zh','机器人关节扭矩传感器']]){
     await page.goto(origin+'/?lang='+lang);
     await page.waitForSelector('#cards article');
     const entry=origin+'/decisions/'+(lang==='zh'?'zh/':'')+topic+'/';
     assert.equal(await page.locator('[data-industry="'+topic+'"]').evaluate(el=>el.href),entry);
     await page.fill('#problem',question);await page.press('#problem','Enter');
     await page.waitForSelector('#review-match:visible');
     assert.equal(await page.locator('#review-match').evaluate(el=>el.href),entry);
     await page.click('#review-match');
     await page.waitForSelector('.result:visible .choose');
     await widths(topic);
     for(const n of [0,1,2]){
       await page.click('label[for=c'+n+']');
       assert.equal(await page.locator('.result:visible').count(),1);
       const panel=page.locator('#r'+n);
       const target=await panel.locator('a.choose').evaluate(el=>el.href);
       const calc=panel.locator('.math input').first();
       await calc.fill('');
       assert.match(await panel.locator('output').innerText(),/范围|within range/);
       assert.equal(await panel.locator('a.choose').evaluate(el=>el.href),target);
       await panel.locator('.math button').click();
       assert.match(await panel.locator('output').innerText(),/\d/);
       assert.equal(new URL(target).searchParams.get('topic'),topic);
     }
     const url=new URL(await page.locator('.result:visible .choose').evaluate(el=>el.href));
     await page.click('.result:visible .choose');await page.waitForSelector('#quote');
     for(const name of ['topic','priority','secondary','market','stage'])
       assert.equal(await page.inputValue('#'+name),url.searchParams.get(name));
     assert.equal(await page.isChecked('#consent'),false);
   }
   await page.goto(origin+'/project/?src=invite&topic=battery&lang=en');
   await page.waitForSelector('#sample');
   assert.equal(await page.inputValue('#topic'),'battery');
   assert.match(await page.innerText('main'),/199/);
   assert.doesNotMatch(await page.innerText('main'),/Checkout currently closed/i);
   await widths('home');
   await page.click('#sample');await page.waitForSelector('#report');
   await widths('sample');
   await download('html');await download('csv');
   await page.click('#closeSample');
   await page.click('#language');
   await widths('zh');
   assert.equal(await page.getAttribute('html','lang'),'zh-CN');
   await page.selectOption('#topic','luggage');
   await page.selectOption('#secondary','retrofit');
   assert.equal(await page.isDisabled('#quote'),true);
   await page.selectOption('#topic','custom');
   await widths('custom');
   await page.goto(origin+'/project/help/');
   await page.waitForSelector('a[href*="recover"]');await widths('help');
   if(!live){
    for(const topic of ['battery','torque','custom']){
     if(topic==='battery')await checkLibrary('en');
     else await page.goto(origin+'/project/?src=invite&lang=en&topic='+topic);
     await page.waitForSelector('#quote');
     if(topic==='custom'){
      const before=writes;
      await page.fill('#question','How can we reduce vibration in a caster wheel?');
      const sources=[['US1234567B2','Elastomer spacer','A caster wheel uses an elastomer spacer to reduce vibration. The spacer fits into a protective sleeve.'],
       ['EP123450A1','Spring carrier','The caster wheel is mounted on a spring carrier. A curved slot in the spring carrier limits axle travel.'],
       ['WO2025123456A1','Seal assembly','The wheel assembly uses a seal to reduce dust penetration and wear in a housing with a replaceable bushing.']];
      await page.click('#importer > summary');
      const grid=['Publication Number\tTitle\tExcerpt\tLocator',...sources.map(r=>[...r,'Claim 1'].join('\t'))].join('\n');
      await page.fill('#importPaste',grid);
      await page.click('#importPreview');
      await page.waitForSelector('#importConfirm');
      await widths('preview');
      assert.equal(await page.isDisabled('#importApply'),true);
      await page.check('#importConfirm');
      await page.click('#importApply');
      assert.equal(await page.isChecked('#consent'),false);
      assert.equal(await page.inputValue('#question'),'How can we reduce vibration in a caster wheel?');
      assert.equal(await page.inputValue('[data-row="0"] [data-name="excerpt"]'),sources[0][2]);
      assert.equal(writes,before,'Local intake cannot submit project material');
     }
     await page.check('#consent');await page.click('#quote');
     await page.waitForSelector('#agreed');await widths('quote');
     assert.equal(await page.isDisabled('#buy'),true);
     if(topic==='custom'){
       const scope=await page.innerText('#quoted .number');
       await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.privateLink=s}}}));
       await page.click('.handoff summary');await page.click('#saveQuote');
       const link=await page.evaluate(()=>window.privateLink);
       assert.equal(new URL(link).origin,origin);
       assert.match(new URL(link).hash,/^#quote=[a-f0-9]{64}$/);
       const buyer=await browser.newContext({locale:'en-US',acceptDownloads:true});
       await buyer.route('**/*',intercept);
       page=await buyer.newPage();page.setDefaultTimeout(8000);
       page.on('pageerror',err=>errors.push(err.message));
       await page.goto(link);await page.waitForSelector('#buy');
       assert.equal(new URL(page.url()).hash,'');
       assert.equal(await page.innerText('#quoted .number'),scope);
       assert.equal(await page.isDisabled('#buy'),true);
       assert.doesNotMatch(await page.innerText('main'),/Elastomer spacer|How can we reduce/);
       assert.equal(await page.locator('#edit').count(),0);
       await widths('handoff');
     }
     await page.check('#agreed');await page.click('#buy');
     await page.waitForSelector('#copy');await widths('paid');
     assert.equal(new URL(page.url()).hash,'');
     assert.equal(await page.inputValue('#reference'),lastQuote);
     if(topic==='battery'){
       assert.match(await page.innerText('#report'),/US12025586B2/);
       const record=await shop.db.prepare('SELECT q.source AS entry,o.source AS origin,o.amount_cents AS amount FROM project_orders o JOIN project_quotes q ON o.quote_id=q.id WHERE q.id=?').bind(lastQuote).first();
       assert.deepEqual(record,{entry:'library',origin:'library',amount:19900});
     }
     await download('html');await download('csv');
     await page.click('#repeat');await page.click('[data-open="0"]');
     await page.waitForSelector('#report');
     await page.click('#forget');await page.waitForSelector('#quote');
     assert.equal(await page.inputValue('#reference'),'');
     await page.fill('#reference',lastQuote);await page.fill('#email','local@example.invalid');
     await page.click('#resend');await page.waitForSelector('#sent:not(:empty)');
     const rows=await shop.db.prepare('SELECT content FROM fixture_mail ORDER BY rowid').all();
     assert.equal(rows.results.length,2*payments);
     const fragment=rows.results.at(-1).content.match(/#access=[0-9a-f]{64}/)[0];
     await page.goto(origin+'/project/?src=direct'+fragment);
     await page.waitForSelector('#copy');
     assert.equal(new URL(page.url()).hash,'');
     assert.equal(await page.locator('#report').innerText().then(v=>v.includes('US1234567B2')),topic==='custom');
    }
    assert.equal(payments,3);
    const direct=await shop.purchase(null);
    await page.goto(origin+'/project/#session='+direct.id);
    await page.waitForSelector('#select');
    await page.selectOption('#topic','solar');
    await page.check('#consent');await page.click('#select');await page.waitForSelector('#copy');
   }
   assert.deepEqual(errors,[]);
   console.log(live?'Live GET only':'Simulated hosted checkout, signed workerd, private delivery, recovery, custom import, second-browser quote and bare-link flows','OK. Desktop, mobile, EN/ZH, sample HTML+CSV, help, no outbound POSTs.');
 }catch(e){console.error(errors,(await page.locator('main').innerText().catch(()=>'')).slice(-550));throw e}
}finally{await browser.close();await shop?.close()}
