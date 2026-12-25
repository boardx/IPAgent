import {demoRows,seedSQL} from '../scripts/research-content.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import Stripe from 'stripe';
import catalog from '../public/catalog.json' with {type:'json'};
import { plans, paymentLink, checkoutPlan } from '../src/plans.js';
import worker from '../src/worker.js';

const random=()=>randomBytes(32).toString('hex');
const signer=new Stripe(random());
const origin='https://ipagent.boardx.workers.dev';
const product=[
  ['sheet7_v1','SHEET_',4900,7],
  ['battery30_v1','BATTERY_',49000,30],
  ['torque30_v1','TORQUE_',49000,30],
  ['scout90_v1','',250000,90],
];
const config=Object.fromEntries(product.flatMap(([id,prefix])=>[
  [prefix+'LINK_ID','plink_'+id.replaceAll('_','')],
  [prefix+'PAY_URL','https://buy.stripe.com/'+id.replaceAll('_','')],
]));
const session=(n=0)=>{
  const [offer,prefix,amount]=product[n];
  return {object:'checkout.session',id:'cs_live_'+random(),payment_intent:'pi_'+random(),
    status:'complete',mode:'payment',payment_status:'paid',livemode:true,
    currency:'usd',amount_total:amount,amount_subtotal:amount,payment_link:config[prefix+'LINK_ID'],
    metadata:{service:'ipagent',offer},customer_details:{email:'fixture@example.test'}};
};

function database(t,limit='zz') {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const dir=new URL('../migrations/',import.meta.url);
  for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql') && n<limit).sort()){
    db.exec(readFileSync(new URL(name,dir),'utf8'));
  }
  return db;
}

test('01 legacy orders keep their price, term and rights through migration',t=>{
  const db=database(t,'0008');
  db.exec("INSERT INTO orders(id,session_hash,payment_hash,state,paid_at,expires_at,mail_state) VALUES('one','hash','pi','paid',1,250,'sent')");
  db.exec(readFileSync(new URL('../migrations/0008_plans.sql',import.meta.url),'utf8'));
  const row=db.prepare('SELECT * FROM orders').get();
  assert.deepEqual([row.plan,row.amount_cents,row.expires_at,row.sheet_snapshot],['scout90_v1',250000,250,null]);
  assert.throws(()=>db.exec("UPDATE orders SET plan='sheet7_v1'"),/CHECK/);
  assert.throws(()=>db.exec("UPDATE orders SET plan='other'"),/CHECK/);
  assert.throws(()=>db.exec("UPDATE orders SET sheet_snapshot='{}'"),/CHECK/);
});
test('02 each checkout has a distinct configured Stripe URL and a controlled one-time term',()=>{
  for(const [id,prefix,amount,days] of product){
    assert.deepEqual([plans[id].amount,plans[id].days],[amount,days]);
    assert.deepEqual(paymentLink(config,id),{link:config[prefix+'LINK_ID'],url:config[prefix+'PAY_URL'],configured:true});
    for(const patch of [{[prefix+'PAY_URL']:'https://buy.stripe.com.evil.test/x'},{[prefix+'LINK_ID']:undefined}]){
      assert.equal(paymentLink({...config,...patch},id).configured,false);
    }
  }
  for(const name of ['LINK_ID','PAY_URL']){
    const collision={...config,['BATTERY_'+name]:config['TORQUE_'+name]};
    for(const id of ['battery30_v1','torque30_v1'])assert.equal(paymentLink(collision,id).configured,false);
    assert.equal(paymentLink(collision,'sheet7_v1').configured,true);
  }
});
test('03 webhook matching distinguishes two products at the same price',()=>{
  for(let i=0;i<product.length;i++){
    const info=session(i);
    assert.equal(checkoutPlan(config,info),product[i][0]);
    for(let j=0;j<product.length;j++)if(i!==j){
      assert.equal(checkoutPlan(config,{...info,payment_link:session(j).payment_link}),undefined);
      assert.equal(checkoutPlan(config,{...info,metadata:session(j).metadata}),undefined);
    }
    for(const patch of [{amount_total:1},{amount_subtotal:1},{currency:'eur'},{metadata:{service:'ipagent',offer:'constructor'}}]){
      assert.equal(checkoutPlan(config,{...info,...patch}),undefined);
    }
  }
});

function shop(t){
  const db=database(t);
  db.exec(seedSQL(demoRows(),'fixture'));
  for(let i=0;i<24;i++)db.prepare('INSERT INTO syncs(term,checked,count) VALUES(?,CURRENT_TIMESTAMP,1)').run('term'+i);
  const prepare=(sql,args=[])=>({
    bind:(...params)=>prepare(sql,params),
    first:()=>db.prepare(sql).get(...args)??null,
    all:()=>({results:db.prepare(sql).all(...args)}),
    run:()=>db.prepare(sql).run(...args),
  });
  const batch=rows=>{
    db.exec('BEGIN');
    try{
      const result=rows.map(r=>r.run());
      db.exec('COMMIT');
      return result;
    } catch(error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  const mail=[];
  const env={RESEARCH_RELEASE:'fixture',...config,DB:{prepare,batch},STRIPE_WEBHOOK_SECRET:'whsec_'+random(),
    ASSETS:{fetch:async req=>{
      assert.equal(req.url,'https://ipagent.boardx.workers.dev/catalog.json');
      return Response.json(catalog);
    }},
    EMAIL:{send:m=>{mail.push(m);return {messageId:random()}}},
    METRIC_LIMIT:{limit:()=>({success:true})},FORM_LIMIT:{limit:()=>({success:true})}};
  async function request(path,data,headers={}) {
    const body=JSON.stringify(data);
    const init=body?{method:'POST',body,headers:{'Content-Type':'application/json',
      'Content-Length':String(Buffer.byteLength(body)),origin,...headers}}:{};
    const tasks=[];
    const result=await worker.fetch(new Request(origin+'/api/'+path,init),env,{waitUntil:p=>tasks.push(p)});
    while(tasks.length)await Promise.all(tasks.splice(0));
    return {status:result.status,body:await result.json(),cache:result.headers.get('Cache-Control')};
  }
  async function event(data,type='checkout.session.completed',patch={}){
    const wrapper={object:'event',livemode:true,created:Math.floor(Date.now()/1000),type,data:{object:data},...patch};
    const signature=signer.webhooks.generateTestHeaderString({
      payload:JSON.stringify(wrapper),secret:env.STRIPE_WEBHOOK_SECRET});
    return request('stripe/webhook',wrapper,{'Stripe-Signature':signature});
  }
  async function purchase(index=0){
    const data=session(index);
    const key=random();
    assert.equal((await event(data)).status,200);
    const result=await request('unlock',{session:data.id,key});
    assert.equal(result.status,200);
    const mailKey=mail.at(-1).text.match(/#access=([0-9a-f]{64})/)[1];
    return {data,key,mailKey,entitlement:result.body};
  }
  return {env,request,event,db,mail,purchase};
}
const selected=[catalog.rows[0].id,catalog.rows[1].id,catalog.rows.find(r=>r.id.startsWith('TOP2-')).id];
const brief=(key,topic='battery')=>({key,topic,focus:'validation',priorities:[topic==='battery'?'defect':'torque']});
const reversal=data=>({object:'charge',payment_intent:data.payment_intent,livemode:true,
  currency:'usd',amount:data.amount_total,refunded:true,metadata:data.metadata});

test('04 the offer publishes only the available plans, independent of another missing payment link',async t=>{
  const {env,request,db}=shop(t);
  delete env.TORQUE_LINK_ID;
  const {body}=await request('offer');
  assert.ok(body.available);
  for(const [plan,,amount,days] of product)
    assert.deepEqual(body.plans[plan],{available:plan!=='torque30_v1',amount,days});
  for(const value of Object.values(config))assert.ok(!JSON.stringify(body).includes(value));
  assert.equal((await request('buy',{plan:'torque30_v1',agreed:true})).status,503);
  db.exec("UPDATE syncs SET failure='network' WHERE term='term0'");
  assert.equal((await request('offer')).body.available,false);
});
test('05 valid purchases resolve to the selected Stripe link and count per plan without client overrides',async t=>{
  const {request,db}=shop(t);
  for(const [plan,prefix] of product){
    const attempt={plan,agreed:true,price:0,url:'https://example.com',amount_total:0};
    assert.equal((await request('buy',attempt)).body.url,config[prefix+'PAY_URL']);
    assert.equal((await request('buy',{plan,agreed:false})).status,400);
    assert.equal(db.prepare('SELECT total FROM events WHERE event=?').get('buy_'+plan).total,1);
  }
  for(const plan of ['__proto__','constructor',null,false,['sheet7_v1'],'unknown']){
    assert.equal((await request('buy',{plan,agreed:true})).status,400);
  }
  assert.equal(db.prepare("SELECT total FROM events WHERE event='buy_start'").get().total,4);
});
test('06 only signed full payments produce the purchased plan, amount and access window, once',async t=>{
  const {event,db,env}=shop(t);
  const batch=product.map((_,i)=>session(i));
  for(const data of batch){
    for(const patch of [{amount_total:1},{amount_subtotal:1},{mode:'subscription'},
      {payment_link:'plink_unrelated'},{currency:'eur'},{metadata:{}},{payment_status:'unpaid'}]){
      assert.equal((await event({...data,...patch})).status,200);
    }
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders").get().n,0);
  delete env.SHEET_LINK_ID;
  assert.equal((await event(batch[0])).status,503);
  env.SHEET_LINK_ID=config.SHEET_LINK_ID;
  for(const [i,data] of batch.entries()){
    await event(data,'checkout.session.async_payment_succeeded');
    await event(data);
    const [plan,,amount,days]=product[i];
    const row=db.prepare('SELECT * FROM orders WHERE plan=?').get(plan);
    assert.equal(row.amount_cents,amount);
    assert.equal(row.expires_at-row.paid_at,days*86400);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n,4);
});
test('07 each bilingual fulfillment message identifies the paid scope, price and expiry',async t=>{
  const {event,mail,db}=shop(t);
  for(let i=0;i<product.length;i++){
    const data=session(i);
    await event(data);
    await event(data);
    const [plan,,amount]=product[i];
    assert.equal(mail.length,i+1);
    const {text}=mail.at(-1);
    const row=db.prepare('SELECT * FROM orders WHERE plan=?').get(plan);
    assert.match(text,/#access=[0-9a-f]{64}/);
    assert.ok(text.includes((amount/100).toLocaleString('en-US')));
    assert.ok(text.includes(plans[plan].en)&&text.includes(plans[plan].zh));
    assert.ok(text.includes(new Date(row.expires_at*1000).toISOString().slice(0,10)));
    if(i===0)assert.doesNotMatch(text,/monitoring|目录监测/);
    if(i<3)assert.doesNotMatch(text,/Both research reports|2,500/);
    assert.equal(row.buyer_email,null);
  }
});

test('08 entitlement lookup reveals the same plan for both access paths without counting a report open',async t=>{
  const {request,db,purchase,env}=shop(t);
  for(let i=0;i<product.length;i++){
    const {key,mailKey,entitlement}=await purchase(i);
    const plan=product[i][0];
    assert.equal(entitlement.plan,plan);
    for(const credential of [key,mailKey]){
      const res=await request('access',{key:credential});
      assert.equal(res.status,200);
      assert.deepEqual(res.body,{plan,expiresAt:entitlement.expiresAt});
      assert.equal(res.cache,'no-store');
    }
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders WHERE opened_at IS NOT NULL').get().n,0);
  assert.equal((await request('access',{key:random()})).status,403);
  for(const route of ['access','sheet']){
    assert.equal((await request(route,{key:random()},{origin:'https://another.example'})).status,403);
    assert.equal((await request(route,{key:random()},{'Content-Type':'text/plain'})).status,415);
    assert.equal((await request(route)).status,405);
  }
  env.METRIC_LIMIT.limit=()=>({success:false});
  for(const route of ['access','sheet'])assert.equal((await request(route,{key:random()})).status,429);
});
test('09 a client cannot attach one bearer key to two separate orders',async t=>{
  const {request,event,purchase}=shop(t);
  const first=await purchase(1);
  const second=session(0);
  await event(second);
  for(const key of [first.key,first.mailKey]){
    assert.equal((await request('unlock',{session:second.id,key})).status,403);
    assert.equal((await request('access',{key})).body.plan,'battery30_v1');
  }
  assert.equal((await request('unlock',{session:second.id,key:random()})).body.plan,'sheet7_v1');
});
test('10 single-topic and dual-topic purchases honor their own scopes, with no worksheet crossover',async t=>{
  const {request,purchase}=shop(t);
  for(let i=0;i<product.length;i++){
    const {key,mailKey}=await purchase(i);
    for(const credential of [key,mailKey]){
      for(const [topic,allowed] of [['battery',[1,3]],['torque',[2,3]]]){
        const report=await request('report',{...brief(credential,topic),plan:'scout90_v1'});
        assert.equal(report.status,allowed.includes(i)?200:403);
        if(report.status===200){
          assert.equal(report.body.items.length,5);
          assert.equal(report.body.topic,topic);
          assert.equal(report.body.plan,product[i][0]);
        }else assert.equal(report.body.items,undefined);
      }
      assert.equal((await request('sheet',{key:credential,ids:selected})).status,i===0?200:403);
    }
  }
});
test('11 worksheet creation accepts exactly three unique IDs from the published catalog',async t=>{
  const {request,purchase,db}=shop(t);
  const {key}=await purchase();
  assert.deepEqual((await request('sheet',{key})).body,{unselected:true});
  for(const ids of [null,[],{},selected[0],selected.slice(1),[...selected,'x'],[selected[0],selected[0],selected[1]],
    [selected[0],selected[1],'TOP2-9999999'],[selected[0],selected[1],{}]]){
    assert.equal((await request('sheet',{key,ids})).status,400);
  }
  const row=db.prepare('SELECT sheet_snapshot,opened_at FROM orders').get();
  assert.equal(row.sheet_snapshot,null);
  assert.equal(row.opened_at,null);
  const {status,body}=await request('sheet',{key,ids:selected,notes:'not for the server',items:[{summary:'fake'}]});
  assert.equal(status,200);
  assert.equal(body.checked,catalog.checked);
  assert.deepEqual(body.items,selected.map(id=>catalog.rows.find(row=>row.id===id)));
  const saved=db.prepare('SELECT sheet_snapshot,opened_at FROM orders').get();
  assert.ok(saved.opened_at);
  assert.deepEqual(JSON.parse(saved.sheet_snapshot),{checked:catalog.checked,items:body.items});
  assert.ok(!JSON.stringify(body).includes(key));
});
test('12 racing selections lock one immutable snapshot, safe to reopen after losing the response',async t=>{
  const {request,purchase,db}=shop(t);
  const {key,mailKey}=await purchase();
  const alternate=[...selected.slice(0,2),catalog.rows[2].id];
  const responses=await Promise.all([
    request('sheet',{key,ids:selected}),
    request('sheet',{key:mailKey,ids:alternate}),
  ]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
  const winner=responses.find(r=>r.status===200).body;
  const ids=winner.items.map(row=>row.id);
  for(const body of [{key,ids},{key:mailKey,ids},{key},{key:mailKey}]){
    const saved=await request('sheet',body);
    assert.equal(saved.status,200);
    assert.equal(saved.body.orderId,winner.orderId);
    assert.deepEqual(saved.body.items,winner.items);
  }
  assert.equal(db.prepare("SELECT total FROM events WHERE event='sheet_open'").get().total,5);
});
test('13 expiry and full refund revoke both access paths and refund clears the chosen technologies',async t=>{
  const {request,purchase,db,event}=shop(t);
  const {key,mailKey,data}=await purchase();
  await request('sheet',{key,ids:selected});
  const expired=await purchase(2);
  db.exec("UPDATE orders SET expires_at=unixepoch() WHERE plan='torque30_v1'");
  await event(reversal(data),'charge.refunded');
  await event(data);
  assert.equal(db.prepare("SELECT sheet_snapshot FROM orders WHERE plan='sheet7_v1'").get().sheet_snapshot,null);
  for(const credential of [key,mailKey,expired.key,expired.mailKey]){
    assert.equal((await request('access',{key:credential})).status,403);
    assert.equal((await request('sheet',{key:credential,ids:selected})).status,403);
    assert.equal((await request('report',brief(credential,'torque'))).status,403);
  }
});
test('14 disputes at newly supported amounts and earlier refunds stop delayed fulfillment',async t=>{
  const {request,event,mail}=shop(t);
  for(const i of [0,1,2]){
    const data=session(i);
    const dispute={...reversal(data),metadata:{},object:'dispute',status:'needs_response'};
    await event(dispute,'charge.dispute.created');
    await event(data);
    const key=random();
    assert.equal((await request('unlock',{session:data.id,key})).status,403);
    await event({...dispute,status:'won'},'charge.dispute.closed');
    assert.equal((await request('unlock',{session:data.id,key})).status,200);
    const other=session(i);
    await event(reversal(other),'charge.refunded');
    await event(other);
    assert.notEqual((await request('unlock',{session:other.id,key:random()})).status,200);
  }
  assert.equal(mail.length,0);
});

test('report checks the paid topic before reading private D1 cards and fails closed on corruption',async t=>{
  const {db,request,purchase}=shop(t);
  const {key}=await purchase(1);
  db.exec("UPDATE research_content SET body='[]' WHERE name LIKE 'legacy:%'");
  assert.equal((await request('report',brief(key,'torque'))).status,403);
  assert.equal((await request('report',brief(key,'battery'))).status,503);
  assert.equal((await request('buy',{plan:'battery30_v1',agreed:true})).status,503);
  assert.equal(db.prepare('SELECT opened_at FROM orders').get().opened_at,null);
  assert.equal((await request('offer')).status,200);
});
