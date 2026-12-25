import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../public/plans/chooser.js';

test('01 · expose exact pricing and duration of each deliverable',()=>{
  assert.deepEqual(Object.values(c.products).map(p=>[p.price,p.days,p.monitored]),
    [[0,null,false],[49,7,false],[490,30,true],[490,30,true],[2500,90,true]]);
  assert.deepEqual(Object.values(c.products).map(p=>p.plan),
    [null,'sheet7_v1','battery30_v1','torque30_v1','scout90_v1']);
  assert.equal(c.dollars(2500),'$2,500');
});
test('02 · localize every description and link without carrying arbitrary input',()=>{
  for(const lang of ['en','zh']){
    const catalog=c.describe(lang);
    for(const entry of Object.values(catalog)){
      for(const line of [entry.name,entry.task,...entry.features]) assert.equal(/[\u4E00-\u9FFF]/.test(line),lang==='zh');
    }
    for(const [key,v] of Object.entries(c.products)){
      assert.equal(c.route(key,lang),v.plan?'/research?lang='+lang+'&plan='+v.plan:'/lab/?lang='+lang);
    }
  }
  assert.equal(c.guides('zh'),'/guides/zh/');
  assert.equal(c.guides('en'),'/guides/');
  assert.equal(c.route('__proto__','zh'),null);
  assert.equal(c.route('sheet','zh&plan=forged'),'/research?lang=en&plan=sheet7_v1');
});

test('03 · exploration and out-of-scope research stay free',()=>{
  for(const need of ['discover','other'])assert.deepEqual(c.advise(need,'8000').codes,['free']);
  for(const need of ['constructor','__proto__',null,'','test?mail']) assert.equal(c.advise(need),null);
});
test('04 · sheet selection cannot be represented as reusable or monitored',()=>{
  assert.deepEqual(c.advise('sheet').codes,['sheet']);
  assert.match(c.advise('sheet').reason,/cannot be changed/);
  assert.match(c.describe('zh').sheet.features.join(''),/锁定.*不含监测/);
});
test('05 · match one-topic requests to the corresponding 30-day report only',()=>{
  for(const need of ['battery','torque']){
    assert.deepEqual(c.advise(need).codes,[need]);
    assert.equal(c.advise(need).total,490);
  }
});
test('06 · 30-day and 90-day needs have transparent two-topic alternatives',()=>{
  const pair=c.advise('pair'),bundle=c.advise('bundle');
  assert.deepEqual(pair.codes,['battery','torque']);
  assert.equal(pair.total,980);
  assert.equal(bundle.total-pair.total,1520);
  assert.match(pair.reason,/1,520/);
  assert.match(bundle.reason,/\$980/);
});
test('07 · caps at zero, threshold, malformed and empty never silently substitute a paid scope',()=>{
  for(const need of ['sheet','battery','torque','pair','bundle']){
    const total=c.advise(need).total;
    for(const cap of ['0',' ','1e5','NaN','-1000','1,000','5000.000',String(total-0.01)]){
      assert.deepEqual(c.advise(need,cap).codes,['free']);
      assert.ok(c.advise(need,cap).blocked);
    }
    for(const cap of ['',String(total),String(total+1)])assert.equal(c.advise(need,cap).total,total);
  }
});
test('08 · measured and rights needs receive a specific exit without a product',()=>{
  for(const lang of ['en','zh']){
    for(const need of ['test','rights'])assert.deepEqual(c.advise(need,'',lang).codes,[]);
    assert.match(c.advise('test','',lang).reason,/lab|实验室/);
    assert.match(c.advise('rights','',lang).reason,/rights holder|权利人/);
  }
});

test('09 · seven audience paths give distinct practical prompts in either language',()=>{
  for(const lang of ['zh','en']){
    const rows=c.audiences(lang);
    assert.equal(new Set(Object.values(rows).map(row=>row[1])).size,7);
    for(const id of Object.keys(rows))assert.equal(c.audience('#'+id),id);
    assert.match(rows.funded[1],/budget|预算/);
    assert.match(rows.consulting[1],/private|妥善保管/);
  }
});
test('10 · internal notes only for relevant, affordable products, with public review links',()=>{
  for(const lang of ['en','zh'])for(const need of Object.keys(c.needs(lang))){
    const s=c.advise(need),note=c.request(need,'12345','funded',lang);
    assert.equal(c.request(need,'0','funded',lang),'');
    if(!s.total){assert.equal(note,'');continue;}
    assert.ok(note.includes('US'+c.dollars(s.total)));
    assert.match(note,/budget|预算/);
    assert.doesNotMatch(note,/12345|#|access=|@|stripe/);
    assert.equal((note.match(/https:/g)||[]).length,s.codes.length);
    for(const code of s.codes)assert.ok(note.includes(c.route(code,lang)));
  }
});
test('11 · break-even threshold rounds up and guards zero and malformed rates',()=>{
  assert.equal(c.hours(490,'90'),5.5);
  assert.equal(c.hours(49,'24.50'),2);
  assert.equal(c.hours(2500,'100'),25);
  for(const rate of ['','0','0.00','-1','1e3','100000000','xx'])assert.equal(c.hours(49,rate),null);
  assert.equal(c.hours(0,'5'),null);
});
test('12 · count approved public actions only and honor GPC and DNT',()=>{
  const calls=[];
  const send=async (path,options)=>calls.push([path,options]);
  for(const key of ['plans_view','choose_free','choose_sheet','choose_topic','choose_bundle','user@acme.example','funded']){
    for(const nav of [{doNotTrack:'1'},{globalPrivacyControl:true},{}])c.record(nav,send,key);
  }
  assert.equal(calls.length,5);
  for(const [path,options] of calls){
    assert.equal(path,'/api/event');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.deepEqual(Object.keys(JSON.parse(options.body)),['event']);
  }
});
test('13 · share links include only a valid language and optional audience fragment',()=>{
  const root='https://ipagent.boardx.workers.dev/plans/?lang=zh';
  for(const x of ['__proto__','constructor','students&name=Me','access=secret','investors#access=private'])assert.equal(c.share('zh',x),root);
  assert.equal(c.share('zh','transfer'),root+'#transfer');
});

import {readFileSync} from 'node:fs';
import {plans} from '../src/plans.js';
import {kit} from '../public/partners/kits.js';
const read=relative=>readFileSync(new URL('../public/'+relative,import.meta.url),'utf8');
test('14 · reachable free audience exercises and a print view that omits the private inputs',()=>{
  for(const lang of ['en','zh']){
    const hrefs=new Set();
    for(const id of Object.keys(c.audiences(lang))){
      const [path,title]=c.exercise(id,lang);
      assert.ok(title.length>5);
      const url=new URL(path,'https://example.org');
      assert.equal(url.origin,'https://example.org');
      if(url.hash){
        assert.equal(url.pathname,'/partners/');
        assert.equal(url.searchParams.get('lang'),lang);
        assert.equal(kit(url.hash.slice(1),lang).id,url.hash.slice(1));
      }
      const html=read(url.pathname.slice(1)+'index.html');
      assert.match(html,/<main/);
      if(!url.hash)assert.ok(url.pathname.startsWith(c.guides(lang)));
      hrefs.add(path);
    }
    assert.equal(hrefs.size,7);
  }
  assert.equal(c.exercise('constructor','zh'),null);
  const view=read('plans/view.js');
  for(const id of ['role','task','cap','rate']){
    assert.ok(view.includes('for="'+id+'"')&&view.includes('id="'+id+'"'));
  }
  assert.match(view,/aria-live="polite"/);
  assert.match(read('plans/plans.css'),/@media print\{[\s\S]*?\.control[^{]*\{display:none/);
  for(const {plan,days,price} of Object.values(c.products)){
    if(!plan)continue;
    assert.equal(plans[plan].amount,price*100);
    assert.equal(plans[plan].days,days);
  }
});
