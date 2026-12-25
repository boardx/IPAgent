// Check the two public briefs without contacting customers or starting checkout.
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import evidence from '../src/evidence.json' with {type:'json'};

const live=process.argv.includes('--live');
const base=live?'https://ipagent.boardx.workers.dev':'http://127.0.0.1:8899';
const dir=live?'.local/live':'.local/local';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext({locale:'en-US'});
  const errors=[], counts=[];
  // A live run must never send a metric. Use a local stub to verify click events.
  if(live)await context.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await context.route('**/*',r=>{
    const req=r.request(), url=new URL(req.url());
    if(url.origin===base){
      if(req.method()==='GET')return r.continue();
      if(!live && url.pathname==='/api/event'){
        counts.push(req.postDataJSON());
        return r.fulfill({json:{ok:true}});
      }
    }
    errors.push('Unexpected request '+req.method()+' '+url.pathname);
    return r.abort();
  });
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  context.setDefaultTimeout(15000);
  const page=await context.newPage();
  for(const lang of ['en','zh']){
    const path=lang==='en'?'/brief/':'/brief/zh/';
    await page.goto(base+'/research?lang='+lang+'&case=optical-travel');
    const link=page.locator('a.r-brief');
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),path);
    const [brief]=await Promise.all([page.waitForEvent('popup'),link.click()]);
    await brief.waitForLoadState();
    assert.equal(brief.url(),base+path);
    assert.equal(await brief.evaluate(()=>window.opener===null && !document.referrer),true);
    const body=await brief.locator('body').innerText();
    for(const s of ['BoardX','2,500','Stripe','90','HTML','CSV']) assert.ok(body.includes(s),s);
    for(const sample of [evidence.battery[0],evidence.torque[0]]){
      assert.ok(body.includes(sample.id));
      assert.equal(await brief.locator('a[href="'+sample.sources[0].url+'"]').count(),1);
    }
    assert.equal(await brief.locator('a[href="/research?lang='+lang+'#terms"]').count(),1);
    assert.equal(await brief.locator('form,script,iframe,input').count(),0);
    assert.doesNotMatch(await brief.content(),/cs_live_|#access=|#session=|buy\.stripe\.com|optical-travel/);
    for(const width of [320,375,768,1280]){
      await brief.setViewportSize({width,height:920});
      assert.ok(await brief.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+' '+width);
      if(width===375||width===1280){
        const height=await brief.evaluate(()=>document.documentElement.scrollHeight);
        await brief.setViewportSize({width,height});
        assert.ok(await brief.locator('footer').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
        await brief.screenshot({path:dir+'/brief-'+lang+'-'+width+'.png'});
      }
    }
    for(const format of ['Letter','A4']){
      const pdf=await brief.pdf({format,printBackground:true,path:dir+'/brief-'+lang+'-'+format+'.pdf'});
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1,lang+' '+format+' print pages');
    }
    await brief.locator('a[href="/research?lang='+lang+'"]').first().click();
    await brief.locator('.r-price').waitFor();
    assert.ok((await brief.locator('.r-price').innerText()).includes('2,500'));
    if(live)assert.ok(await brief.locator('#r-buy button').isDisabled());
    await brief.close();
  }
  assert.deepEqual(counts.filter(v=>v.event==='brief_click'),live?[]:[{event:'brief_click'},{event:'brief_click'}]);
  assert.deepEqual(errors,[]);
  console.log('Both languages, public-only links, four widths, Letter and A4 single-page print, return path and privacy checks passed.');
}finally{await browser.close()}
