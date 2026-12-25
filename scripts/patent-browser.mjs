// Read-only desktop and mobile release smoke. Intercept metrics and prevent external navigation.
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const live=process.argv.includes('--live');
const base=live?'https://ipagent.boardx.workers.dev':'http://localhost:8812';
const folder='.local/patent-'+(live?'live':'local');
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext({locale:'zh-CN',acceptDownloads:true});
  let metrics=[],errors=[];
  await context.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(!req.url().startsWith(base+'/')){errors.push('offsite '+u.origin);return r.abort()}
    if(u.pathname==='/api/event'){
      const x=JSON.parse(req.postData());
      if(Object.keys(x).join(',')!=='event')errors.push('unexpected payload');
      metrics.push(x.event);return r.fulfill({json:{ok:true}});
    }
    if(req.method()!=='GET'||u.pathname.startsWith('/api/')){errors.push(req.method()+' '+u.pathname);return r.abort()}
    if(live)return r.continue();
    const path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
    if(!/^\/[\w./-]+$/.test(path)||path.includes('..'))return r.abort();
    const type={html:'text/html;charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}[path.split('.').at(-1)];
    return r.fulfill({body:await readFile('public'+path),contentType:type});
  });
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(9500);
  await page.addInitScript(()=>{window.open=(url)=>{window.preview=url}});
  const widths=async name=>{
    for(const width of [320,390,768,850,1360]){
      await page.setViewportSize({width,height:890});
      const ok=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
      if(!ok)errors.push('overflow '+name+' '+width);
      if(name.startsWith('home') && [390,1360].includes(width))
        await page.screenshot({path:folder+'/'+name+width+'.png'});
    }
  };
  for(const lang of ['zh','en']){
    await page.goto(base+'/?lang='+lang);
    await page.waitForSelector('#cards article');
    assert.equal(await page.getAttribute('#public-report','href'),lang==='zh'?'/project/sample/zh/':'/project/sample/');
    assert.equal(await page.locator('#recover-project').evaluate(el=>el.href),base+'/project/?lang='+lang+'#recover');
    await widths('home-'+lang);
    await page.locator('#problem').fill('如何减少轮子噪声');
    await page.locator('#problem').press('Enter');
    await page.waitForSelector('#terms');
    assert.match(await page.locator('#terms').inputValue(),/wheel.*AND.*noise/);
    assert.equal(await page.evaluate(()=>window.preview),undefined);
    assert.equal(new URL(page.url()).search,'?lang='+lang);
    await widths('terms-'+lang);
    await page.locator('#open').click();
    assert.equal(new URL(await page.evaluate(()=>window.preview)).origin,'https://patents.google.com');
    await page.locator('#reset').click();
    await page.locator('#examples [data-case=solar]').click();
    await page.locator('#article').click();
    assert.ok(page.url().endsWith('/solar/'));
    await page.locator('a[href^="/?lang="][href*="case=solar"]').first().click();
    await page.waitForSelector('#terms');
    assert.match(await page.locator('#terms').inputValue(),/solar/);
    await page.locator('#trial a').click();
    await page.waitForSelector('#cards article');
    assert.equal(await page.locator('#cards article').count(),3);
    await widths('matrix-'+lang);
    const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#report').click()]);
    assert.match(await readFile(await file.path(),'utf8'),/CN111974724A/);
    await page.goto(base+'/protect/?lang='+lang);
    await page.selectOption('select[name=filing]','pct');
    await page.check('input[name=created][value=US]');
    await page.click('#builder button[type=submit]');
    await page.waitForSelector('#download');
    await widths('plan-'+lang);
    const [brief]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
    assert.match(await readFile(await brief.path(),'utf8'),/PCT/);
    await page.waitForSelector('#ip-feedback');
    await widths('feedback-'+lang);
    const pick=page.locator('#ip-feedback div').first().getByRole('button').first();
    await pick.click();
    assert.equal(await pick.isDisabled(),true);
    await page.locator('#ip-feedback button').filter({hasText:'199'}).click();
    assert.equal(await page.getAttribute('#exploreProject','href'),'/project/?lang='+lang+'&src=protect');
    assert.equal(await page.getAttribute('#exploreProject','target'),'_blank');
    await page.locator('#result a[href^="/experts/"]').first().click();
    await page.waitForSelector('#directory');
    await widths('experts-'+lang);
  }
  assert.ok(!metrics.includes('ip_matrix'));
  assert.equal(metrics.filter(v=>v==='ip_changed').length,2);
  assert.equal(metrics.filter(v=>v==='ip_project').length,2);
  assert.deepEqual(errors,[]);
  console.log('Local-only test events',metrics);
  console.log('Passed 2 languages, 5 widths, search, case, evidence, report download, protection brief and directories.');
}finally{await browser.close()}
