import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.argv[2]||'http://127.0.0.1:8899';
const origin=new URL(base);
const remote=origin.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(origin.hostname);
const dir='.local/'+(remote?'live':'local');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},locale:'zh-CN',acceptDownloads:true});
page.setDefaultTimeout(22000);
const errors=[];
// The public smoke test is read-only. Never submit a lead or open checkout.
if(remote){
  await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await page.route('**/*',route=>{
    const req=route.request();
    if(req.method()==='GET' && new URL(req.url()).origin===origin.origin)return route.continue();
    errors.push('Unexpected public request: '+req.method());
    return route.abort();
  });
}
page.on('pageerror',e=>errors.push(e.message));
page.on('console',msg=>{if(msg.type()==='error')console.log('Console:',msg.text());});
page.on('response',res=>{if(res.url().includes('/api/'))console.log(res.status(),res.request().method(),res.url())});
const click=selector=>page.locator(selector).first().click();
const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
const get=async(str)=>{await page.fill('#search input',str);await page.locator('#search button').click()};
async function checkHome(lang) {
  const link='/plans/?lang='+lang;
  for(const selector of ['.actions .dark','#offer .outline','footer a:last-child']){
    assert.equal(await page.locator(selector).getAttribute('href'),link);
  }
  assert.ok(await page.locator('nav a[href="/field-notes/"]').isVisible());
  const offer=await page.locator('#offer').innerText();
  assert.match(offer,/US\$49.*\$490.*\$2,500/);
  assert.equal(await page.locator('#offer .explore a').count(),3);
  assert.match(offer,lang==='zh'?/每日评审练习/:/Daily exercise/);
  assert.match(offer,lang==='zh'?/一次付清/:/One-time purchase/);
  assert.equal(await page.locator('#pilot,input[type=email],[data-do=pilot]').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
try{
  const home=await page.goto(base+'/lab/?lang=zh');
  assert.match(await home.text(),/<a [^>]*href="\/field-notes\/"/);
  await page.waitForSelector('.grid .card');
  assert.equal(await page.locator('.grid .card').count(),6);
  await checkHome('zh');
  await shot('home');
  await page.setViewportSize({width:390,height:844});
  await checkHome('zh');await shot('mobile');
  await click('.language');await checkHome('en');await shot('mobile-en');
  await page.setViewportSize({width:320,height:760});await checkHome('en');
  await page.setViewportSize({width:1440,height:960});await checkHome('en');await shot('home-en');
  await click('.language');
  await click('.example');
  await page.waitForSelector('.tags');
  assert.equal(await page.locator('#offer').isVisible(),false);
  await shot('results');
  await click('.title');
  await shot('detail');
  await click('dialog .bookmark');
  const download=page.waitForEvent('download');
  await click('[data-do=single]');
  const dl=await download;await dl.saveAs(dir+'/brief.txt');
  await click('.x');
  await click('[data-do=watch]');
  await page.waitForSelector('.watch');
  await page.waitForSelector('.history');
  await page.reload();
  await page.waitForSelector('.card');
  await click('[data-val=saved]');
  assert.equal(await page.locator('article.card').count(),1);
  await click('.bookmark');
  await click('[data-val=watches]');await page.waitForSelector('.watch');
  await click('[data-do=unwatch]');
  await click('.logo');
  await get('电池无损检测');
  await page.getByText('LAR-TOPS-395',{exact:true}).waitFor();
  await get('US 11,201,358 B2');
  await page.getByText('MSC-TOPS-77',{exact:true}).waitFor();
  await get('扭矩传感器');
  await page.getByText('MSC-TOPS-81',{exact:true}).waitFor();
  await get('电池回收');
  await page.waitForSelector('.empty');
  await shot('empty'); console.log(await page.locator('.empty').innerText());
  await page.getByText('暂去掉「回收」',{exact:false}).click();
  await page.waitForSelector('.tags');
  await get('火星冰激凌无人送货');
  await page.waitForSelector('.empty');
  await click('.logo');await click('.browse');
  await page.selectOption('#filter','Sensors');
  await page.locator('article.card').first().waitFor();
  if(!remote){
    // An old receipt must still be removable from the privacy panel.
    // Exercise only browser state, with no application or order in the database.
    const receipt={date:'2026-12-24',plan:'pilot',token:'local-receipt'};
    await page.evaluate(r=>localStorage.setItem('ipa:receipts',JSON.stringify([r])),receipt);
    let withdrawal;
    await page.route('**/api/pilot',route=>{
      const req=route.request();
      withdrawal={method:req.method(),body:req.postDataJSON()};
      return route.fulfill({json:{ok:true}});
    });
    await page.reload();
    await click('footer [data-do=info]');
    await click('[data-do=revoke]');
    await page.locator('.success').filter({hasText:'撤回并删除申请'}).waitFor();
    assert.deepEqual(withdrawal,{method:'DELETE',body:{token:receipt.token}});
    assert.equal(await page.evaluate(()=>localStorage.getItem('ipa:receipts')),'[]');
  }
  assert.deepEqual(errors,[]);
  console.log('Browser flow passed.');
}finally{await browser.close()}
