import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kit,battery} from '../public/partners/kits.js';
const sourceRows=JSON.parse(readFileSync(new URL('../public/catalog.json',import.meta.url))).rows;
const langs=['en','zh'];
const bilingual=(name,patterns)=>langs.forEach((lang,index)=>{
  const {id,body}=kit(name,lang);
  assert.equal(id,name);
  assert.match(body,patterns[index]);
  assert.equal(/[\u4e00-\u9fff]/.test(body),lang==='zh');
});
test('class assignment includes two existing sources and a measurable scoring rubric',()=>{
  bilingual('class',[/Three points/,/共三分/]);
  for (const link of kit('class').refs.slice(0,2))
    assert.ok(sourceRows.some(row=>link.endsWith('/'+row.id)));
});
test('facilitator can account for every minute and all three readings',()=>{
  bilingual('workshop',[/defer all three/,/全部暂缓/]);
  for(const lang of langs){
    const {card,refs}=kit('workshop',lang);
    let minute=0;
    for(const text of card.steps){
      const [,start,end]=text.match(/^(\d+)–(\d+)/);
      assert.equal(+start,minute);
      minute=+end;
    }
    assert.equal(minute,25);
    assert.deepEqual(refs.slice(0,3).map(link=>link.split('/').pop()),battery);
  }
});
test('accelerator exercise covers ownership, stop rule and original sensor reference',()=>{
  bilingual('venture',[/owner and a stop condition/,/负责人和停止条件/]);
  assert.ok(kit('venture').refs[0].endsWith('/MSC-TOPS-81'));
  assert.ok(kit('venture').refs[1].endsWith('/optical-travel/'));
});
test('short newsletter item retains provider disclosure and a public source in both languages',()=>{
  bilingual('bulletin',[/also sells research tools/,/销售付费调研工具/]);
  for(const lang of langs){
    const {body}=kit('bulletin',lang);
    assert.ok(body.length<560);
    assert.match(body,/LAR-TOPS-378/);
    assert.match(body,/BoardX IPAgent/);
  }
});
test('hardware meetup worked example balances end clearances and computes maximum offset',()=>{
  const half=(180-150)/2;
  for (const lang of langs){
    const {body}=kit('community',lang);
    for(const value of [half-8,half+8,10-(half-8),half-10])
      assert.ok(body.includes(value+'°'));
  }
});
test('consulting prompt points real-cell test needs away from a purchase',()=>{
  bilingual('consulting',[/seek test results first/,/先索取测试数据/]);
  for (const lang of langs){
    const {body}=kit('consulting',lang);
    assert.ok(body.includes('/plans/?lang='+lang));
  }
});
import {pack,formatPrice} from '../public/partners/kits.js';
test('six printable handouts match downloadable packs and contain only public links',()=>{
  for(const lang of langs){
    const body=readFileSync(new URL('../public/partners/activities-'+lang+'.txt',import.meta.url),'utf8');
    assert.equal(body,pack(lang));
    assert.equal(kit('class',lang).menu.length,6);
    assert.doesNotMatch(body,/(?:access|session|token)=|stripe|mailto:|@/i);
    for(const [id] of kit('class',lang).menu){
      const card=kit(id,lang);
      assert.ok(body.includes(card.body));
      for(const raw of card.refs){
        const link=new URL(raw);
        assert.equal(link.protocol,'https:');
        if(link.host==='technology.nasa.gov')assert.ok(sourceRows.some(r=>link.pathname==='/patent/'+r.id));
        else {
          assert.equal(link.host,'ipagent.boardx.workers.dev');
          assert.ok([lang==='zh'?'/guides/zh/':'/guides/','/plans/','/workbook/','/field-notes/optical-travel/'].includes(link.pathname));
        }
      }
    }
  }
  assert.equal(kit('invalid','en').id,'class');
  assert.equal(kit('__proto__','zh').id,'class');
});
test('optional pricing separates a locked trio from the curated reports, with matching terms',()=>{
  for (const lang of langs){
    const body=formatPrice(lang);
    assert.match(body,/49.*(seven|七).*490.*30.*2,500.*90/);
    assert.match(body,/one-time purchase|一次付款/);
    assert.match(body,/No technology licenses or resale rights|不含技术许可或转售权/);
    assert.doesNotMatch(kit('workshop',lang).body,/\$49/);
  }
});
import {reconcile,unit} from '../scripts/mix.mjs';
test('four distinct paid SKUs reconcile to three prices, with rounded fees and separate loss assumptions',()=>{
  const rows=['sheet7_v1','battery30_v1','torque30_v1','scout90_v1'].map((plan,i)=>({plan,count:1,amount_cents:[4900,49000,49000,250000][i]}));
  assert.deepEqual(reconcile(rows),{orders:4,gross:352900,gap:99647100});
  assert.deepEqual(reconcile([]),{orders:0,gross:0,gap:100000000});
  assert.throws(()=>reconcile([...rows,rows[0]]));
  assert.throws(()=>reconcile([{...rows[0],amount_cents:250000}]));
  assert.throws(()=>reconcile([{...rows[0],count:-1}]));
  assert.throws(()=>reconcile([{...rows[0],count:Number.MAX_SAFE_INTEGER}]));
  assert.deepEqual(unit('sheet7_v1'),{price:4900,fees:157,loss:196,delivery:100,margin:4447});
  assert.equal(unit('scout90_v1').margin,230000);
  assert.deepEqual(unit('battery30_v1'),unit('torque30_v1'));
  assert.throws(()=>unit('sheet7_v1',{refunds:10001}));
});
import {basket} from '../scripts/mix.mjs';
test('whole-basket traffic ceiling is a conservative cent amount before fixed costs',()=>{
  const b=basket([70,20,10]);
  assert.deepEqual(b.mix,[7,2,1]);
  assert.equal(b.gross,382300);
  assert.equal(b.visits,1000);
  assert.equal(b.contribution,b.gross-b.fees-b.loss-b.delivery);
  assert.ok(basket(b.mix,{perVisit:b.maxVisitCents}).contribution>=0);
  assert.ok(basket(b.mix,{perVisit:b.maxVisitCents+1}).contribution<0);
  assert.equal(basket([1,0,0]).maxVisitCents,44);
  assert.equal(basket([0,0,1],{visitsPerOrder:20}).maxVisitCents,11500);
  for(const mix of [[0,0,0],[0,-1,0],[10,0],[1,2.5,3],Array(3)])assert.throws(()=>basket(mix));
  assert.throws(()=>basket([7,2,1],{visitsPerOrder:0}));
  assert.throws(()=>basket([7,2,1],{perVisit:-1}));
});
import {thresholds} from '../scripts/mix.mjs';
test('sales, break-even and operating profit goals use separate whole baskets, including negative contribution',()=>{
  for(const ratio of [[7,2,1],[1,0,0],[0,1,0],[0,0,1],[90,9,1],[2,2,1]]){
    const {basis,grossGoal,breakEven,profitGoal}=thresholds(ratio);
    assert.ok(grossGoal.gross>=1e8 && grossGoal.gross-basis.gross<1e8);
    assert.ok(breakEven.profit>=0 && breakEven.profit-basis.contribution<0);
    assert.ok(profitGoal.profit>=1e8 && profitGoal.profit-basis.contribution<1e8);
    for(const result of [grossGoal,breakEven,profitGoal]){
      assert.equal(result.counts.reduce((n,i)=>n+i),result.orders);
      assert.equal(result.profit,result.blocks*basis.contribution-2400000);
    }
  }
  const loss=thresholds([1,0,0],{perVisit:50});
  assert.equal(loss.profitGoal,null);
  assert.equal(loss.breakEven,null);
  assert.ok(loss.grossGoal.profit<0);
  const previous=thresholds([0,0,1],{visitsPerOrder:20,perVisit:2000});
  assert.equal(previous.grossGoal.orders,400);
  assert.equal(previous.profitGoal.orders,539);
  assert.equal(previous.breakEven.orders,13);
});
import {scenarioTable,cents} from '../scripts/mix.mjs';
import {plans} from '../src/plans.js';
test('published sensitivities and per-plan cents remain in sync with the signed checkout configuration',()=>{
  assert.deepEqual(cents,Object.fromEntries(Object.entries(plans).map(([id,plan])=>[id,plan.amount])));
  const doc=readFileSync(new URL('../docs/mix.md',import.meta.url),'utf8');
  assert.ok(doc.includes(scenarioTable()));
  const base=thresholds([7,2,1]);
  assert.deepEqual(base.profitGoal.counts,[2044,584,292]);
  assert.equal(base.profitGoal.profit,100113316);
  assert.equal(base.grossGoal.profit,89581126);
  assert.ok(thresholds([7,2,1],{refunds:800}).profitGoal.orders>base.profitGoal.orders);
  assert.equal(thresholds([7,2,1],{perVisit:400}).profitGoal,null);
});

test('activity navigation preserves language and copies canonical links even from untrusted URLs',async t=>{
  const page=readFileSync(new URL('../public/partners/index.html',import.meta.url),'utf8');
  class Element{
    children=[];
    attributes={};
    replaceChildren(...children){this.children=children}
    setAttribute(name,value){this.attributes[name]=value}
    removeAttribute(name){delete this.attributes[name]}
    prepend(node){this.children.unshift(node)}
    select(){this.selected=true}
    get hash(){return new URL(this.href,'https://example.org/partners/').hash}
  }
  const nodes=Object.fromEntries([...page.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
  const handlers={};
  const clipboard=[];
  const env={
    document:{getElementById:id=>nodes[id],documentElement:new Element(),createElement:()=>new Element()},
    window:{addEventListener:(event,handler)=>handlers[event]=handler},
    navigator:{clipboard:{writeText:async text=>clipboard.push(text)}},
    location:{search:'?lang=zh&token=private',hash:'#workshop'}
  };
  for(const [key,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
  }
  await import('../public/partners/hub.js');
  assert.equal(nodes.tool.hidden,false);
  assert.equal(nodes.language.href,'?lang=en#workshop');
  assert.equal(nodes.instructions.children.length,4);
  await nodes.copyLink.onclick();
  assert.deepEqual(clipboard,['https://ipagent.boardx.workers.dev/partners/?lang=zh#workshop']);
  env.location.hash='#bulletin';
  handlers.hashchange();
  assert.equal(nodes.instructions.children.length,0);
  assert.equal(nodes.menu.children.filter(a=>a.attributes['aria-current']==='true').length,1);
  env.navigator.clipboard=undefined;
  await nodes.copyText.onclick();
  assert.equal(nodes.manual.hidden,false);
  assert.equal(nodes.manual.selected,true);
  assert.equal(nodes.manual.value,kit('bulletin','zh').body);
});
