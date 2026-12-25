// Local Chrome only. Production checks never submit events or leave the product domain.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const live=process.argv.includes('--live');
const home=live?'https://ipagent.boardx.workers.dev':'http://127.0.0.1:8899';
const dir='.local/'+(live?'live':'local');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({locale:'en-US',viewport:{width:1280,height:970}});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',response=>{if(!response.ok())errors.push(response.status()+' '+new URL(response.url()).pathname)});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.testNote=text}}});
  });
  await page.route('**/*',r=>{
    const req=r.request();
    if(req.method()==='GET'&&new URL(req.url()).origin===home)return r.continue();
    errors.push('Unexpected '+req.method());
    return r.abort();
  });
  for(const [role,topic] of [['funded','cell'],['consulting','portfolio']]){
    await page.goto(home+'/fit/#'+role);
    await page.reload();
    await page.locator('#tool').waitFor();
    assert.ok(await page.locator('[value='+role+']').isChecked());
    assert.ok(await page.locator('[value='+topic+']').isChecked());
    await page.locator('[value=compare]').check();
    assert.match(await page.locator('#note').textContent(),role==='funded'?/spending rules/:/client/);
  }
  await page.goto(home+'/fit/?track=portfolio');
  await page.locator('#tool').waitFor();
  assert.ok(await page.locator('[value=portfolio]').isChecked());
  await page.locator('[value=compare]').check();
  await page.locator('#steps input').first().check();
  await page.screenshot({path:dir+'/fit.png',fullPage:true});
  for(const topic of ['portfolio','joint','cell','other']){
    await page.locator('[value='+topic+']').check();
    for(const need of ['legal','test','discover','compare']){
      await page.locator('[value='+need+']').check();
      const fit=need==='compare'&&topic!=='other';
      assert.equal(await page.locator('#handoff').isVisible(),fit);
      if(fit){
        await page.locator('#handoff summary').click();
        for(const team of ['consulting','funded']){
          await page.locator('[value='+team+']').check();
          const note=await page.locator('#note').textContent();
          assert.match(note,team==='consulting'?/internal review/:/verify spending rules/);
          await page.locator('#copy-note').click();
          assert.equal(await page.evaluate(()=>window.testNote),note);
        }
      }
      assert.equal(await page.locator('#next .action').count(),fit?(topic==='portfolio'?2:1):0);
      assert.equal(await page.locator('#next a[href="/brief/"]').count(),fit?1:0);
      assert.equal(await page.locator('#copy').isVisible(),topic!=='other');
      assert.ok(await page.locator('#diagram').evaluate(async el=>{await el.decode();return el.naturalWidth>0}));
    }
    for(const width of [320,375,820,1280]){
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),topic+' '+width);
    }
    for(const format of ['Letter','A4']){
      const pdf=await page.pdf({format,printBackground:true,path:dir+'/fit-'+topic+'-'+format+'.pdf'});
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1);
    }
  }
  await page.locator('[value=joint]').check();
  await page.locator('#next .action').click();
  await page.locator('.r-example').waitFor();
  assert.equal(await page.locator('[aria-pressed=true][data-topic]').getAttribute('data-topic'),'torque');
  if(live)assert.ok(await page.locator('#r-buy button').isDisabled());
  else assert.equal(await page.locator('#r-buy').count(),0);
  assert.ok(await page.locator('a[href="/fit/?track=joint"]').isVisible());
  assert.ok(await page.locator('a[href="https://technology.nasa.gov/license"]').isVisible());
  assert.deepEqual(errors,[]);
  console.log('Fit check passed · 16 decisions, 4 widths, Letter and A4, topic handoff, no POST.');
}finally{await browser.close()}
