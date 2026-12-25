// Read-only production checks. Block all non-GET requests. Never submit an order.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import prospects from './prospects.json' with {type:'json'};
const base='https://ipagent.boardx.workers.dev';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  await mkdir('.local/live',{recursive:true});
  const page=await browser.newPage({locale:'en-US',viewport:{width:1350,height:920}});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await page.route('**/*',r=>{
    const req=r.request();
    if(req.method()==='GET' && new URL(req.url()).origin===base) return r.continue();
    errors.push('Unexpected storefront request '+req.method());
    return r.abort();
  });
  for (const p of prospects) {
    console.log('Checking',p.case);
    await page.goto(base+'/field-notes/'+p.case+'/');
    const value=page.locator('.calc-result strong');
    await value.waitFor();
    const original=await value.textContent();
    await page.locator('.calc-fields input').first().fill('');
    await page.locator('.calc-result.invalid').waitFor();
    await page.locator('.calculator button').click();
    assert.equal(await value.textContent(),original);
    const cta=page.locator('a.button').first();
    const href=new URL(await cta.getAttribute('href'),base);
    assert.equal(href.searchParams.get('case'),p.case);
    assert.equal(href.searchParams.get('topic'),p.topic);
    await cta.click();
    await page.waitForSelector('#r-agreed');
    assert.equal(await page.locator('[aria-pressed=true][data-topic]').getAttribute('data-topic'),p.topic);
    const buy=page.locator('#r-buy button');
    assert.ok(await buy.isDisabled());
    assert.match(await page.locator('.r-price').innerText(),/\$2,500/);
    assert.match(await page.locator('.r-example').innerText(),p.topic==='battery'?/LAR-TOPS-395/:/MSC-TOPS-81/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.screenshot({path:'.local/live/research.png'});
  await page.click('[data-r=language]');
  await page.setViewportSize({width:375,height:820});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'.local/live/research-zh-mobile.png'});
  await page.goto(base+'/research#terms');
  await page.waitForSelector('#terms h2');
  assert.match(await page.locator('#terms').innerText(),/BoardX/);
  assert.deepEqual(errors,[]);
  console.log('7 calculators → relevant samples, price, consent gate, terms and mobile passed. No order submitted.');
} finally {await browser.close()}
