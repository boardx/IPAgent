// Only for an isolated wrangler dev --local on loopback. No hosted checkout is opened.
import {chromium} from 'playwright';
import {randomBytes} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
const origin='http://127.0.0.1:8899';
const link=JSON.parse(readFileSync('wrangler.jsonc','utf8')).vars.LINK_ID;
const unique=randomBytes(18).toString('hex');
const session='cs_live_'+unique;
const metadata={service:'ipagent',offer:'scout90_v1'};
const base={payment_intent:'pi_'+unique,metadata,livemode:true,currency:'usd'};
const paid={...base,object:'checkout.session',id:session,mode:'payment',status:'complete',payment_status:'paid',
  amount_total:250000,amount_subtotal:250000,payment_link:link,customer_details:{email:'buyer@example.com'}};
const refund={...base,object:'charge',id:'ch_'+unique,refunded:true,amount:250000,amount_refunded:250000};
async function emit(type,data){
  const payload=JSON.stringify({id:'evt_'+randomBytes(15).toString('hex'),object:'event',
    type,livemode:true,created:Math.floor(Date.now()/1000),data:{object:data}});
  const signature=Stripe.webhooks.generateTestHeaderString({payload,secret:'whsec_localfixtureonly'});
  const response=await fetch(origin+'/api/stripe/webhook',{method:'POST',redirect:'error',
    headers:{'Stripe-Signature':signature,'Content-Type':'application/json'},body:payload});
  assert.equal(response.status,200,'signed local webhook');
}
mkdirSync('.local/local',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:900}});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.goto(origin+'/research?lang=zh');
  await page.locator('.r-example').waitFor();
  assert.equal(await page.locator('#r-buy').count(),0);
  const wait=page.waitForResponse(r=>r.url().endsWith('/api/unlock')&&r.status()===202);
  await page.goto(origin+'/research?lang=zh&topic=torque#session='+session);
  // Force a full navigation even if the previously selected topic was torque.
  await wait;
  assert.equal(new URL(page.url()).hash,'');
  await emit('checkout.session.completed',paid);
  await emit('checkout.session.completed',paid);
  await page.locator('#r-report .ipr-record').first().waitFor();
  assert.equal(await page.locator('.ipr-record').count(),5);
  assert.match(await page.locator('#r-report').innerText(),/MSC-TOPS-81/);
  await page.selectOption('#r-focus','validation');
  await page.click('#r-settings button');
  await page.locator('#r-report .ipr-lede').filter({hasText:'工程验证'}).waitFor();
  await page.screenshot({path:'.local/local/report.png'});
  const key=await page.evaluate(()=>localStorage.getItem('ipa:research:access'));
  assert.ok(/^[a-f0-9]{64}$/.test(key));
  for (const kind of ['html','csv']){
    const promise=page.waitForEvent('download');
    await page.click('[data-export="'+kind+'"]');
    const file=await (await promise).path();
    const report=readFileSync(file,'utf8');
    for(const str of [key,session,'buyer@example.com'])assert.ok(!report.includes(str));
    assert.ok(report.includes('MSC-TOPS-81')&&report.includes('GSC-TOPS-351'));
  }
  await page.click('[data-topic=battery]');
  await page.locator('#r-report .ipr-record').first().waitFor();
  assert.match(await page.locator('#r-report').innerText(),/LAR-TOPS-395/);
  await page.setViewportSize({width:375,height:820});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();
  await page.locator('#r-report .ipr-record').first().waitFor();
  await emit('charge.refunded',refund);
  await page.reload();
  await page.getByText('无法使用此访问凭证').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Local Worker + D1 passed: waiting, paid, duplicate, both reports, exports, mobile, reload, refund.');
} finally {await browser.close();}
