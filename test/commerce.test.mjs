import {demoRows,seedSQL} from '../scripts/research-content.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import Stripe from 'stripe';
import catalog from '../public/catalog.json' with {type:'json'};
import evidence from '../src/evidence.json' with {type:'json'};
import { terms } from '../src/nasa.js';
import { retryDeliveries } from '../src/commerce.js';
import worker from '../src/worker.js';

// No Stripe API calls. Only the SDK's local webhook test signer is used.
const randomKey = () => randomBytes(32).toString('hex');
const stripe = new Stripe(randomKey());
// The sales gate also validates the hostname. This is an in-process Request only.
const origin = 'https://ipagent.boardx.workers.dev';
const now = () => Math.floor(Date.now()/1000);
const session = 'cs_live_' + 'a'.repeat(32);
const key = randomKey();
const claim = {session, key};
const brief = {key, topic:'battery', focus:'validation', priorities:['defect']};
const metadata = {service:'ipagent', offer:'scout90_v1'};
const checkout = {
  object:'checkout.session', id:session, livemode:true, mode:'payment',
  status:'complete', payment_status:'paid', payment_link:'plink_fixture',
  amount_total:250000, amount_subtotal:250000, currency:'usd', metadata,
  payment_intent:'pi_demo', customer_details:{email:'qa@example.com'},
};
function event(type, object) {
  return {id:'evt_'+randomKey().slice(0,24), object:'event', type, created:now(),
    livemode:true, data:{object}};
}
const paid = (patch={}) => event('checkout.session.completed', {...checkout,...patch});
const refund = () => event('charge.refunded', {
  object:'charge', id:'ch_demo', livemode:true, payment_intent:checkout.payment_intent,
  amount:250000, amount_refunded:250000, refunded:true, currency:'usd', metadata,
});

function setup(t) {
  const network = t.mock.method(globalThis, 'fetch', async () => { throw Error('network disabled'); });
  const db = new DatabaseSync(':memory:');
  t.after(() => {
    db.close();
    assert.equal(network.mock.callCount(),0);
  });
  const dir = new URL('../migrations/',import.meta.url);
  for (const file of readdirSync(dir).filter(name=>name.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(file, dir),'utf8'));
  }
  db.exec(seedSQL(demoRows(),'fixture'));
  const insert = db.prepare('INSERT INTO catalog(id,doc) VALUES(?,?)');
  for (const row of catalog.rows) insert.run(row.id,JSON.stringify(row));
  const seed = db.prepare('INSERT INTO syncs(term,checked,count) VALUES(?,CURRENT_TIMESTAMP,?)');
  for (const term of terms) seed.run(term,catalog.rows.length);

  function prepare(sql, params=[]) {
    const statement=db.prepare(sql);
    return {
      bind: (...args) => prepare(sql,args),
      async first(column) {
        const row = statement.get(...params);
        return (column ? row?.[column] : row) ?? null;
      },
      async all() { return {success:true,results:statement.all(...params)}; },
      async run() { return {success:true,meta:statement.run(...params)}; },
    };
  }
  async function batch(statements) {
    db.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      db.exec('COMMIT');
      return results;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  const mail = [];
  const env = {
    RESEARCH_RELEASE:'fixture',
    PAY_URL:'https://buy.stripe.com/fixture', DB:{prepare,batch}, LINK_ID:checkout.payment_link, STRIPE_WEBHOOK_SECRET:'whsec_'+randomKey(),
    EMAIL:{async send(message) { mail.push(message); return {messageId:'abc'}; }},
    FORM_LIMIT:{limit:async()=>({success:true})}, METRIC_LIMIT:{limit:async()=>({success:true})},
  };
  async function post(path,body,headers) {
    const req = new Request(origin+'/api/'+path,{method:'POST',body,headers:{
      'Content-Type':'application/json', 'Content-Length':String(Buffer.byteLength(body)), ...headers,
    }});
    const tasks = [];
    const response = await worker.fetch(req,env,{waitUntil:task=>tasks.push(task)});
    while (tasks.length) await Promise.all(tasks.splice(0));
    return response;
  }
  const api = (path,data,headers={}) => post(path,JSON.stringify(data),{origin,...headers});
  function webhook(data, {unsigned=false, secret=env.STRIPE_WEBHOOK_SECRET, timestamp=now(), suffix=''}={}) {
    const payload=JSON.stringify(data);
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret,timestamp});
    return post('stripe/webhook',payload+suffix,unsigned ? {} : {'Stripe-Signature':signature});
  }
  const orders = () => db.prepare('SELECT * FROM orders').all();
  return {db,env,mail,api,webhook,orders};
}

test('checkout requires explicit agreement and a fully configured, recently refreshed store', async t => {
  const {api,db,env}=setup(t);
  assert.equal((await api('buy',{agreed:false})).status,400);
  const result = await api('buy',{agreed:true});
  assert.equal(result.status,200);
  assert.equal((await result.json()).url,env.PAY_URL);
  const fromNote=await api('buy',{agreed:true,source:'ct-alignment'});
  assert.equal((await fromNote.json()).url,env.PAY_URL+'?client_reference_id=ct-alignment');
  const invalid=await api('buy',{agreed:true,source:'someone@example.com'});
  assert.equal((await invalid.json()).url,env.PAY_URL);
  for (const required of ['LINK_ID','EMAIL','STRIPE_WEBHOOK_SECRET','PAY_URL']) {
    const original=env[required];
    delete env[required];
    assert.equal((await api('buy',{agreed:true})).status,503);
    env[required]=original;
  }
  db.exec("UPDATE syncs SET checked=datetime('now','-2 days') WHERE term='battery'");
  assert.equal((await api('buy',{agreed:true})).status,503);
});

test('only a signed, live, paid checkout creates an order and releases a single email', async t => {
  const {api,webhook,orders,mail}=setup(t);
  assert.equal((await api('unlock',claim)).status,202);
  assert.equal((await api('report',brief)).status,403);
  const completed=paid();
  assert.ok((await webhook(completed)).ok);
  const [order]=orders();
  assert.equal(order.state,'paid');
  assert.equal(order.mail_state,'sent');
  assert.ok(!order.buyer_email);
  for (const value of [session,checkout.payment_intent,checkout.customer_details.email]) {
    assert.ok(!JSON.stringify(order).includes(value));
  }
  assert.ok(Math.abs(order.expires_at - now() - 90*86400)<60);
  assert.equal(mail[0].to,checkout.customer_details.email);
  const access=mail[0].text.match(/#access=([0-9a-f]{64})/)[1];
  assert.ok(!JSON.stringify(order).includes(access));
  assert.equal((await api('report',{...brief,key:access})).status,200);
  for (const duplicate of [completed,paid(),event('checkout.session.async_payment_succeeded',checkout)]) {
    assert.ok((await webhook(duplicate)).ok);
    assert.equal(orders().length,1);
    assert.equal(orders()[0].expires_at,order.expires_at);
    assert.ok(!orders()[0].buyer_email);
    assert.equal(mail.length,1);
  }
});

test('failed email delivery does not block access, resends only when due and then erases the address', async t => {
  const {api,db,env,webhook,mail,orders}=setup(t);
  const sender=env.EMAIL.send;
  env.EMAIL.send=async()=>{ throw Error('local delivery failure'); };
  assert.ok((await webhook(paid())).ok);
  assert.equal(orders()[0].mail_state,'pending');
  assert.equal(orders()[0].buyer_email,checkout.customer_details.email);
  assert.equal((await api('unlock',claim)).status,200);
  assert.equal((await api('report',brief)).status,200);
  env.EMAIL.send=sender;
  await retryDeliveries(env);
  assert.equal(mail.length,0);
  db.exec('UPDATE orders SET retry_at=unixepoch()-1');
  await retryDeliveries(env);
  await retryDeliveries(env);
  assert.equal(mail.length,1);
  assert.equal(orders()[0].mail_state,'sent');
  assert.equal(orders()[0].buyer_email,null);
});

test('webhook rejects unsigned, mismatched, stale and altered payloads', async t => {
  const {webhook,orders,mail}=setup(t);
  for (const opts of [{unsigned:true},{secret:'whsec_'+randomKey()},{timestamp:now()-3600},{suffix:' '}]) {
    const res=await webhook(paid(),opts);
    assert.ok(res.status>=400 && res.status<500, 'expected rejection, received '+res.status);
  }
  assert.equal(orders().length,0);
  assert.equal(mail.length,0);
});

test('signed events for unrelated products, amounts, modes and lifecycles grant no access', async t => {
  const {api,webhook,orders,mail}=setup(t);
  for (const data of [
    paid({payment_link:'plink_unrelated'}), paid({mode:'subscription'}),
    paid({currency:'eur'}), paid({amount_total:1}), paid({amount_subtotal:1}),
    paid({metadata:{}}), paid({metadata:{...metadata,offer:'another_offer'}}),
    paid({status:'open'}), paid({livemode:false}), {...paid(),livemode:false},
    event('checkout.session.expired', checkout),
    event('payment_intent.succeeded', {object:'payment_intent',id:'pi_elsewhere'}),
    event('checkout.session.async_payment_failed', {...checkout,payment_status:'unpaid'}),
  ]) {
    const res=await webhook(data);
    assert.ok(res.status<500);
    assert.equal(orders().length,0,JSON.stringify(data.data.object));
  }
  assert.equal(mail.length,0);
  assert.equal((await api('report',brief)).status,403);
});

test('an initially unpaid checkout is fulfilled on async success only', async t => {
  const {webhook,orders,mail}=setup(t);
  assert.ok((await webhook(paid({payment_status:'unpaid'}))).ok);
  assert.equal(orders().length,0);
  assert.equal(mail.length,0);
  assert.ok((await webhook(event('checkout.session.async_payment_succeeded',checkout))).ok);
  assert.equal(orders()[0].state,'paid');
  assert.equal(mail.length,1);
});

test('a session binds one client key, reports contain the selected five records, expiry ends access', async t => {
  const {api,webhook,orders,db}=setup(t);
  assert.ok((await webhook(paid())).ok);
  const other=randomKey();
  for (let attempt=0;attempt<2;attempt++) {
    const res=await api('unlock',claim);
    assert.equal(res.status,200);
    assert.equal((await res.json()).ok,true);
  }
  assert.ok(!(await api('unlock',{session,key:other})).ok);
  assert.equal((await api('report',{...brief,key:other})).status,403);
  assert.ok(!JSON.stringify(orders()).includes(key));
  for (const topic of ['battery','torque']) {
    const priorities=topic==='battery'?['defect']:['torque'];
    const res=await api('report',{...brief,topic,priorities});
    assert.equal(res.status,200);
    assert.match(res.headers.get('cache-control'),/no-store/);
    const report=await res.json();
    assert.equal(report.items.length,5);
    assert.deepEqual(report.items.map(r=>r.id).sort(),evidence[topic].map(r=>r.id).sort());
    for (const privateValue of [session,key,checkout.customer_details.email]) {
      assert.ok(!JSON.stringify(report).includes(privateValue));
    }
  }
  db.exec('UPDATE orders SET expires_at=unixepoch()-1');
  assert.equal((await api('report',brief)).status,403);
  await webhook(paid());
  assert.equal((await api('report',brief)).status,403);
});

test('unlock and report require same origin and JSON before accepting credentials', async t => {
  const {api,webhook}=setup(t);
  await webhook(paid());
  for (const [path,body] of [['unlock',claim],['report',brief]]) {
    assert.equal((await api(path,body,{origin:'https://other.example'})).status,403);
    assert.equal((await api(path,body,{'Content-Type':'text/plain'})).status,415);
    assert.equal((await api(path,body)).status,200);
  }
});

test('a refund arriving before checkout blocks fulfillment even on later checkout retries', async t => {
  const {api,webhook,orders,mail}=setup(t);
  assert.ok((await webhook(refund())).ok);
  assert.ok((await webhook(paid())).ok);
  assert.equal(orders().filter(o=>o.state==='paid').length,0);
  assert.equal(mail.length,0);
  await api('unlock',claim);
  assert.equal((await api('report',brief)).status,403);
});

for (const [state,reversal] of [
  ['refunded',refund],
  ['disputed',()=>event('charge.dispute.created',{
    object:'dispute',id:'dp_demo',livemode:true,payment_intent:checkout.payment_intent,
    charge:'ch_demo',amount:250000,currency:'usd',status:'needs_response',metadata:{},
  })],
]) {
  test(state+' payment immediately loses report access and duplicate payment cannot reactivate it', async t => {
    const {api,webhook,orders,mail}=setup(t);
    await webhook(paid());
    assert.equal((await api('unlock',claim)).status,200);
    assert.equal((await api('report',brief)).status,200);
    const change=reversal();
    for (const data of [change,change,paid()]) {
      assert.ok((await webhook(data)).ok);
      assert.equal(orders()[0].state,state);
      assert.equal((await api('report',brief)).status,403);
      assert.equal(mail.length,1);
    }
  });
}

test('public preview shows one entry per topic without checkout details, payment data or other evidence', async t => {
  const {env,webhook}=setup(t);
  assert.ok((await webhook(paid())).ok);
  const response=await worker.fetch(new Request(origin+'/api/offer'),env,{});
  assert.equal(response.status,200);
  const offer=await response.json();
  assert.equal(offer.available,true);
  assert.equal(offer.emailDelivery,true);
  assert.deepEqual(Object.keys(offer.previews).sort(),['battery','torque']);
  const body=JSON.stringify(offer);
  for(const [topic,entries] of Object.entries(evidence)) {
    const [first,...privateEntries]=entries;
    assert.equal(offer.previews[topic].id,first.id);
    for(const row of privateEntries) {
      for(const secret of [row.id,row.fact.zh,row.fact.en,row.gap.en,row.test.zh]) {
        assert.ok(!body.includes(secret),'private '+row.id+' leaked');
      }
    }
  }
  for(const secret of [session,key,env.LINK_ID,env.STRIPE_WEBHOOK_SECRET,env.PAY_URL,checkout.customer_details.email]) {
    assert.ok(!body.includes(secret));
  }
});

test('a won dispute restores both access methods, late openings are ignored, full refunds prevail', async t => {
  const {webhook,api,orders,mail}=setup(t);
  assert.ok((await webhook(paid())).ok);
  assert.equal((await api('unlock',claim)).status,200);
  const recovery=mail[0].text.match(/#access=([0-9a-f]{64})/)[1];
  const dispute={object:'dispute',id:'dp_won',livemode:true,payment_intent:checkout.payment_intent,
    charge:'ch_demo',amount:250000,currency:'usd',status:'needs_response',metadata:{}};
  const opened=event('charge.dispute.created',dispute);
  const won=event('charge.dispute.closed',{...dispute,status:'won'});
  const expires=orders()[0].expires_at;
  for(const [notice,state] of [[opened,'disputed'],[won,'paid'],[opened,'paid'],[refund(),'refunded'],[won,'refunded']]) {
    assert.ok((await webhook(notice)).ok);
    assert.equal(orders()[0].state,state);
    assert.equal(orders()[0].expires_at,expires);
    for(const access of [key,recovery]) {
      assert.equal((await api('report',{...brief,key:access})).status,state==='paid'?200:403);
    }
  }
  assert.equal(mail.length,1);
});

test('partial refunds and reversals on other payments do not cancel the purchased reports', async t => {
  const {api,webhook,orders,mail,db}=setup(t);
  assert.ok((await webhook(paid())).ok);
  assert.equal((await api('unlock',claim)).status,200);
  const partial=refund();
  Object.assign(partial.data.object,{amount_refunded:50000,refunded:false});
  const unrelated=refund();
  Object.assign(unrelated.data.object,{payment_intent:'pi_unrelated',metadata:{}});
  for (const notice of [partial,unrelated]) {
    assert.ok((await webhook(notice)).ok);
    assert.equal(orders().length,1);
    assert.equal(orders()[0].state,'paid');
    assert.equal((await api('report',brief)).status,200);
    assert.equal(db.prepare('SELECT count(*) AS n FROM payment_holds').get().n,0);
  }
  assert.equal(mail.length,1);
});

test('an undeliverable address expires after three days and a refund cancels pending retries', async t => {
  const {env,api,webhook,orders,db}=setup(t);
  env.EMAIL.send=async()=>{ throw Error('local delivery failure'); };
  assert.ok((await webhook(paid())).ok);
  db.exec("UPDATE orders SET paid_at=unixepoch()-259201, retry_at=0");
  await retryDeliveries(env);
  const [failed]=orders();
  assert.equal(failed.mail_state,'failed');
  assert.equal(failed.buyer_email,null);
  assert.equal(failed.attempts,1);
  assert.equal((await api('unlock',claim)).status,200);
  const second=paid({id:'cs_live_'+'b'.repeat(32),payment_intent:'pi_second'});
  assert.ok((await webhook(second)).ok);
  const reversal=refund();
  reversal.data.object.payment_intent=second.data.object.payment_intent;
  assert.ok((await webhook(reversal)).ok);
  db.exec('UPDATE orders SET retry_at=0');
  await retryDeliveries(env);
  const stopped=orders().find(row=>row.state==='refunded');
  assert.equal(stopped.mail_state,'stopped');
  assert.equal(stopped.buyer_email,null);
  assert.equal(stopped.attempts,1);
});

test('only public topic codes reach orders, and expired keys are pruned by cron', async t=>{
  const {api,webhook,env,db,orders}=setup(t);
  await webhook(paid({client_reference_id:'optical-travel'}));
  await api('unlock',claim);
  await webhook(paid({id:'cs_live_'+'e'.repeat(32),payment_intent:'pi_extra',
    client_reference_id:'private@example.com'}));
  assert.deepEqual(orders().map(row=>row.source),['optical-travel',null]);
  assert.ok(orders()[0].key_hash && orders()[0].mail_hash);
  db.exec('UPDATE orders SET expires_at=unixepoch()-1');
  // Skip the external catalog by emulating the fixed feed locally.
  const jobs=[];
  const fetchMock=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({total:1,results:[['','LAR-TOPS-395','Example','Excerpt','','Energy','','','','LAR']]});
  try {
    db.exec('UPDATE syncs SET count=1');
    await worker.scheduled({scheduledTime:Date.now()},env,{waitUntil:job=>jobs.push(job)});
    await Promise.all(jobs);
  }finally{globalThis.fetch=fetchMock;}
  assert.ok(orders().every(r=>r.key_hash===null && r.mail_hash===null));
  assert.equal((await api('report',brief)).status,403);
});
