// Run the real storefront with a tiny DOM and a local API fixture. Never open a
// browser, submit a live request, read buyer credentials or create checkout.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {renderReport} from '../public/report.js';
import {plans} from '../src/plans.js';
import evidence from '../src/evidence.json' with {type:'json'};

const source=readFileSync(new URL('../public/research.js',import.meta.url),'utf8')
  .replaceAll('import(','loadModule(');
const key='a'.repeat(64),saved='ipa:research:access';
const expiresAt='2027-01-12T07:45:00.000Z';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function storage(){
  const values=new Map();
  return {getItem:name=>values.get(name)??null,setItem:(n,v)=>values.set(n,v),removeItem:n=>values.delete(n)};
}
async function page(path='',options={}){
  const request=[],redirects=[],rendered=[],copies=[];
  const location=new URL('/research'+path,'https://example.invalid');
  location.assign=href=>redirects.push(href);
  const handlers={},nodes={},localStorage=storage(),sessionStorage=storage();
  if(options.stored)localStorage.setItem(saved,options.stored);
  const el=()=>({
    innerHTML:'',textContent:'',focus(){},scrollIntoView(){},setAttribute(){},
    replaceChildren(child){this.child=child;this.innerHTML='';}
  });
  const get=id=>nodes[id]??=el();
  const available=Object.fromEntries(Object.entries(plans).map(([id,{days,amount}])=>[id,{days,amount,available:true}]));
  if(options.patch)options.patch(available);
  const offer={available:true,emailDelivery:true,plans:available,
    previews:{battery:evidence.battery[0],torque:evidence.torque[0]}};
  if(options.legacy)delete offer.plans;
  const fetch=async(name,init)=>{
    const body=JSON.parse(init.body??'null');
    request.push([name,body]);
    const response=(value,status=200)=>({value,status,ok:status<300,json:async()=>value});
    switch(name){
      case '/api/offer':return response(offer);
      case '/api/buy':return response({url:options.checkout??'https://buy.stripe.com/fixture'});
      case '/api/event':return response({ok:true});
      case '/api/access':return response({plan:options.plan,expiresAt},options.status);
      case '/api/unlock':return response({ok:true});
      case '/api/report':return response({plan:options.plan,topic:body.topic,focus:body.focus,priorities:body.priorities,
        items:evidence[body.topic],expiresAt});
      default:throw Error(name);
    }
  };
  const context={
    document:{documentElement:{},querySelector:get,createElement:el,addEventListener:(n,h)=>handlers[n]=h},
    navigator:{language:'en',globalPrivacyControl:options.gpc??true,clipboard:{writeText:v=>copies.push(v)}},
    window:{localStorage,sessionStorage,confirm:()=>true,addEventListener:(n,h)=>handlers[n]=h},
    history:{replaceState:(_,__,url)=>location.href=new URL(url,location)},
    location,fetch,URL,URLSearchParams,crypto,AbortSignal,
    loadModule:async name=>{
      if(name==='/report.js')return {renderReport:(_,data,lang)=>rendered.push({data,lang})};
      if(name==='/workbook/editor.js'&&!options.editorOffline)return {mountSheet:(_,data)=>rendered.push(data)};
      throw Error('unavailable');
    }
  };
  runInNewContext(source,context);
  handlers.DOMContentLoaded();
  await tick();
  return {
    request,redirects,location,rendered,copies,localStorage,sessionStorage,
    main:()=>get('#r-main').innerHTML,terms:()=>get('#terms').innerHTML,
    order:()=>get('#r-main').innerHTML.split('<aside class="r-price"')[1],
    sheet:()=>get('#r-report').child?.innerHTML,
    restore:async()=>{handlers.pageshow({persisted:true});await tick();},
    click:async(r,d={})=>{await handlers.click({target:{closest:()=>({dataset:{r,...d}})}});await tick();},
    submit:async(checked=true)=>{
      get('#r-agreed').checked=checked;
      handlers.submit({preventDefault(){},target:{id:'r-buy',querySelector:get}});
      await tick();
    }
  };
}

test('01 · legacy no-plan links lead to both reports with explicit 90-day terms',async()=>{
  const p=await page('?topic=torque',{legacy:true});
  assert.match(p.order(),/\$2,500 /);
  assert.match(p.order(),/id="r-agreed"/);
  assert.match(p.main(),/MSC-TOPS-81/);
  assert.match(p.terms(),/90 days/);
  assert.match(p.order(),/href="\/brief\/"/);
  assert.match(p.order(),/\$980 total/);
  const terms=await page('?lang=zh#terms',{stored:key});
  assert.match(terms.terms(),/2,500 美元/);
  assert.deepEqual(terms.request,[['/api/offer',null]]);
});
test('02 · free and paid comparison paths include each approved price and language',async()=>{
  for(const lang of ['zh','en']){
    const p=await page('?lang='+lang);
    assert.ok(p.main().includes('/plans/?lang='+lang));
    assert.deepEqual([...p.main().matchAll(/<b>(\$[\d,]+)<\/b>/g)].map(m=>m[1]),['$49','$490','$2,500']);
  }
});
test('03 · worksheet has its own demo, one locked set, private scoring and expiry',async()=>{
  const p=await page('?plan=sheet7_v1');
  assert.match(p.main(),/\/workbook\/\?lang=en/);
  assert.match(p.order(),/\$49 /);
  assert.doesNotMatch(p.main(),/LAR-TOPS-395|\/brief\//);
  assert.match(p.terms(),/locks on confirmation/);
  assert.match(p.terms(),/stay in the browser/);
  assert.match(p.terms(),/7 days/);
  await p.click('language');
  assert.match(p.terms(),/不可更换/);
  assert.match(p.main(),/\/workbook\/\?lang=zh/);
  assert.equal(p.location.searchParams.get('plan'),'sheet7_v1');
});
test('04 · a single-report link overrides a conflicting preview topic',async()=>{
  const p=await page('?plan=torque30_v1&topic=battery');
  assert.match(p.main(),/MSC-TOPS-81/);
  assert.match(p.order(),/Joint torque only/);
  assert.match(p.order(),/\$490 /);
  assert.match(p.terms(),/30 days/);
  assert.doesNotMatch(p.order(),/\/brief\/|\$2,500|90 days/);
});
test('05 · selecting a different report changes sample, price details and purchase scope',async()=>{
  const p=await page('?plan=torque30_v1&lang=zh');
  await p.click('topic',{topic:'battery'});
  assert.match(p.main(),/LAR-TOPS-395/);
  assert.match(p.terms(),/490 美元购买「电芯检测」/);
  assert.match(p.order(),/disabled/);
  assert.equal(p.location.searchParams.get('plan'),'battery30_v1');
  await p.submit();
  assert.equal(p.request.at(-1)[1].plan,'battery30_v1');
});
test('06 · switching price points rebuilds an unchecked form and preserves the prior topic',async()=>{
  const p=await page('?topic=torque');
  await p.click('level',{plan:'sheet7_v1'});
  assert.match(p.order(),/\$49 /);
  assert.match(p.main(),/data-plan="torque30_v1"/);
  assert.doesNotMatch(p.order(),/checked/);
  await p.submit(false);
  assert.deepEqual(p.request.map(r=>r[0]),['/api/offer']);
  await p.click('level',{plan:'scout90_v1'});
  assert.match(p.main(),/MSC-TOPS-81/);
  assert.match(p.order(),/\$2,500 /);
});
test('07 · unknown plans never silently fall back to the highest price',async()=>{
  for(const id of ['','__proto__','other','constructor']){
    const p=await page('?plan='+id);
    assert.match(p.main(),/Unknown product/);
    assert.doesNotMatch(p.main(),/id="r-buy"/);
    assert.match(p.main(),/\/plans\//);
    await p.submit();
    assert.equal(p.request.length,0);
  }
});
test('08 · inconsistent or missing product configuration blocks checkout only for the affected tier',async()=>{
  for(const props of [{available:false},{amount:250000},{days:90}]){
    const p=await page('?plan=sheet7_v1',{patch:plans=>Object.assign(plans.sheet7_v1,props)});
    assert.match(p.order(),/Checkout unavailable/);
    await p.submit();
    assert.deepEqual(p.redirects,[]);
    await p.click('level',{plan:'battery30_v1'});
    assert.match(p.order(),/id="r-agreed"/);
  }
  assert.match((await page('?plan=sheet7_v1',{legacy:true})).order(),/Checkout unavailable/);
});
test('09 · checkout sends the chosen plan once and suppresses attribution under privacy controls',async()=>{
  for(const plan of Object.keys(plans)){
    const p=await page('?case=optical-travel&plan='+plan);
    await p.submit();await p.submit();
    assert.deepEqual(p.request,[['/api/offer',null],['/api/buy',{agreed:true,plan}]]);
    assert.deepEqual(p.redirects,['https://buy.stripe.com/fixture']);
    await p.restore();
    assert.deepEqual(p.request.at(-1),['/api/offer',null]);
    assert.match(p.order(),/disabled/);
  }
  const p=await page('?plan=torque30_v1&case=optical-travel',{gpc:false,checkout:'https://buy.stripe.com.example.invalid'});
  await p.submit();
  assert.equal(p.request.at(-1)[1].source,'optical-travel');
  assert.deepEqual(p.redirects,[]);
});
test('10 · a saved order can coexist with a new public product preview',async()=>{
  const p=await page('?plan=sheet7_v1',{stored:key});
  assert.match(p.main(),/Open your previous order/);
  assert.doesNotMatch(p.main(),new RegExp(key));
  assert.equal(p.localStorage.getItem(saved),key);
  assert.deepEqual(p.request,[['/api/offer',null]]);
});
test('11 · private access overrides the query and exposes only the paid report topic',async()=>{
  const p=await page('?plan=scout90_v1&topic=torque#access='+key,{plan:'battery30_v1'});
  assert.equal(p.location.hash,'');
  assert.equal(p.location.searchParams.has('plan'),false);
  assert.match(p.main(),/Cell inspection · Single report/);
  assert.doesNotMatch(p.main(),/data-topic=/);
  assert.equal(p.rendered[0].data.days,30);
  assert.equal(p.rendered[0].data.topic,'battery');
  await p.click('topic',{topic:'torque'});
  assert.deepEqual(p.request.map(r=>r[0]),['/api/access','/api/report']);
});
test('12 · paid workbook opens the editor, supports link recovery, language switching and device reset',async()=>{
  const session='cs_live_'+'9'.repeat(30);
  const p=await page('#session='+session,{plan:'sheet7_v1'});
  const credential=p.localStorage.getItem(saved);
  assert.equal(credential,p.rendered[0].key);
  assert.match(p.main(),/2027-01-12 07:45 UTC/);
  assert.ok(!p.main().includes(credential));
  assert.ok(!p.location.href.includes(session));
  assert.deepEqual(p.request.map(r=>r[0]),['/api/unlock','/api/access']);
  await p.click('copy');
  assert.equal(p.copies[0],'https://example.invalid/research#access='+credential);
  await p.click('language');
  assert.equal(p.rendered[1].lang,'zh');
  await p.click('forget');
  assert.equal(p.localStorage.getItem(saved),null);
  assert.match(p.order(),/\$49 /);
});
test('13 · expiry and failed editor loads keep recovery paths separate from repurchase',async()=>{
  const expired=await page('#access='+key,{status:403,stored:'b'.repeat(64)});
  assert.match(expired.main(),/unavailable/);
  assert.equal(expired.rendered.length,0);
  await expired.click('forget');
  assert.equal(expired.localStorage.getItem(saved),'b'.repeat(64));
  const offline=await page('#access='+key,{plan:'sheet7_v1',editorOffline:true});
  assert.match(offline.main(),/Copy private link/);
  assert.match(offline.sheet(),/No new payment/);
  assert.doesNotMatch(offline.main(),/id="r-buy"/);
});
test('14 · saved bundle keys can switch topics and the report heading follows purchased monitoring time',async()=>{
  const p=await page('?topic=battery',{stored:key,plan:'scout90_v1'});
  assert.match(p.main(),/data-topic="torque"/);
  await p.click('topic',{topic:'torque'});
  assert.deepEqual(p.rendered.map(r=>r.data.topic),['battery','torque']);
  const el={querySelector:()=>null,querySelectorAll:()=>[]};
  renderReport(el,p.rendered[1].data,'en');
  assert.match(el.innerHTML,/90-day catalog monitoring/);
  renderReport(el,{...p.rendered[0].data,days:30},'zh');
  assert.match(el.innerHTML,/30 天目录监测/);
  assert.doesNotMatch(el.innerHTML,/90 天目录监测/);
});
