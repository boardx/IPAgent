import {demoRows,seedSQL} from '../scripts/research-content.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import Stripe from 'stripe';
import worker from '../src/worker.js';
import {maintainProjects} from '../src/project.js';
import {sampleBrief} from '../src/research/package.js';
const origin='https://ipagent.boardx.workers.dev';
const random=()=>randomBytes(32).toString('hex');
const now=()=>Math.floor(Date.now()/1000);
const stripe=new Stripe(random());
const customer='fixture@example.invalid',metadata={service:'ipagent',offer:'project_v1'};
function setup(t){
  const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('external network prohibited')});
  const sql=new DatabaseSync(':memory:');
  t.after(()=>{sql.close();assert.equal(network.mock.callCount(),0)});
  for(const f of readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+f,'utf8'));
  sql.exec(seedSQL(demoRows(),'fixture'));
  const prep=(s,args=[])=>({bind:(...p)=>prep(s,p),all:()=>({results:sql.prepare(s).all(...args)}),
    first:()=>sql.prepare(s).get(...args),run:()=>({meta:sql.prepare(s).run(...args)})});
  const db={prepare:prep,batch(ss){sql.exec('BEGIN');try{let r=ss.map(s=>s.all());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
  const mail=[],ok={limit:async()=>({success:true})};
  const env={RESEARCH_RELEASE:'fixture',PROJECT_OPEN:'yes',PROJECT_LINK_ID:'plink_test199',PROJECT_PAY_URL:'https://buy.stripe.com/fake199',
    STRIPE_WEBHOOK_SECRET:'whsec_'+random(),DB:db,METRIC_LIMIT:ok,FORM_LIMIT:ok,
    EMAIL:{send:async m=>{mail.push(m);return {messageId:'local'}}}};
  async function request(path,body,headers={}){
    const tasks=[],h={origin,'content-type':'application/json',...headers};
    if(body)h['content-length']=String(Buffer.byteLength(body));
    const res=await worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:h,body}),env,{waitUntil:p=>tasks.push(p)});
    await Promise.all(tasks);
    return {status:res.status,...await res.json()};
  }
  const api=(op,body={},h)=>request('/api/project/'+op,JSON.stringify(body),h);
  const hook=(object,type='checkout.session.completed',time=now(),secret=env.STRIPE_WEBHOOK_SECRET)=>{
    const payload=JSON.stringify({object:'event',id:'evt_'+random(),type,created:time,livemode:true,data:{object}});
    return request('/api/stripe/webhook',payload,{'stripe-signature':stripe.webhooks.generateTestHeaderString({payload,secret})});
  };
  const checkout=(q,changes={})=>({object:'checkout.session',id:'cs_live_'+random(),livemode:true,mode:'payment',status:'complete',
    payment_status:'paid',payment_link:'plink_test199',amount_total:19900,amount_subtotal:19900,currency:'usd',metadata,
    client_reference_id:q,payment_intent:'pi_'+random(),customer_details:{email:customer},...changes});
  const submit=async(brief={...sampleBrief,topic:'torque'})=>{
    const out=await api('quote',{brief,consent:true,source:'invite'});
    assert.equal(out.status,200);
    assert.equal(out.amount,19900);
    const buy=await api('buy',{quote:out.quote,agreed:true});
    assert.equal(buy.url,'https://buy.stripe.com/fake199?client_reference_id='+out.quote);
    return out.quote;
  };
  const orders=()=>sql.prepare('SELECT * FROM project_orders').all();
  return {sql,env,mail,orders,request,api,hook,checkout,submit};
}
const token=m=>m.text.match(/#access=([0-9a-f]{64})/)[1];
const reversal=(session,refunded=true)=>({object:'charge',payment_intent:session.payment_intent,livemode:true,metadata,
  currency:'usd',amount:19900,refunded,amount_refunded:refunded?19900:1000});
test('real server in memory: quote, checkout, signed notification, receipt, independent delivery and recovery',async t=>{
  const {api,request,env,hook,submit,orders,checkout,mail,sql}=setup(t);
  const info=await request('/api/project');
  assert.equal(info.available,true);assert.equal(info.topics.length,5);
  assert.ok(info.topics.every(g=>g.count>=5&&g.records.every(v=>v.url&&!v.test)));
  assert.equal((await api('quote',{brief:sampleBrief})).status,400);
  assert.equal((await api('quote',{brief:sampleBrief,consent:true})).status,400);
  assert.equal((await api('quote',{brief:{...sampleBrief,topic:'fake'},consent:true})).status,400);
  assert.equal((await api('quote',{brief:sampleBrief,consent:true},{origin:'https://example.com'})).status,403);
  const q=await submit(),s=checkout(q),key=random();
  const unlock={key,session:s.id};
  assert.equal((await api('unlock',unlock)).status,202);
  assert.equal((await api('access',{key})).status,403);
  assert.equal((await hook(s)).status,200);assert.equal((await hook(s)).status,200);
  assert.equal(orders().length,1);assert.equal(mail.length,1);
  assert.equal(orders()[0].source,'invite');
  assert.equal(orders()[0].destination,null);assert.equal(orders()[0].mail_state,'sent');
  assert.equal(mail[0].to,customer);
  assert.ok(!JSON.stringify(orders()).includes(customer));
  assert.equal(orders()[0].expires_at-orders()[0].paid_at,30*86400);
  assert.equal(sql.prepare('SELECT snapshot FROM project_quotes WHERE id=?').get(q).snapshot,null);
  assert.equal((await api('buy',{quote:q,agreed:true})).status,410);
  assert.equal((await api('unlock',unlock)).status,200);
  assert.equal((await api('unlock',{...unlock,key:random()})).status,403);
  const a=await api('access',{key}),b=await api('access',{key:token(mail[0])});
  assert.deepEqual(a.report,b.report);assert.equal(a.status,200);assert.equal(a.quote,q);
  assert.ok(orders()[0].opened_at);
  assert.ok(JSON.stringify(a.report).includes('torque'));
  assert.equal((await api('select',{key,brief:sampleBrief,consent:true})).status,409);
  assert.equal((await request('/api/access',JSON.stringify({key}))).status,403);
  const bad=await api('recover',{reference:q,email:'other@example.invalid'});
  assert.equal(mail.length,1);
  const good=await api('recover',{reference:a.orderId,email:customer});
  assert.deepEqual(bad,good);assert.equal(mail.length,2);
  await api('recover',{reference:q,email:customer});assert.equal(mail.length,2);
  assert.deepEqual((await api('access',{key:token(mail[1])})).report,a.report);
  env.PROJECT_OPEN='no';
  assert.equal((await request('/api/project')).available,false);
  assert.equal((await api('buy',{quote:q,agreed:true})).status,503);
  assert.equal((await api('access',{key})).status,200);
});
test('no fulfillment for signature or metadata mismatches and duplicate events',async t=>{
  const {submit,checkout,hook,orders,mail}=setup(t);
  const q=await submit(),s=checkout(q);
  assert.equal((await hook(s,undefined,now(),'wrong')).status,400);
  for(const patch of [{amount_total:199},{amount_subtotal:20000},{payment_status:'unpaid'},{currency:'eur'},
    {livemode:false},{metadata:{offer:'project_v1'}},{payment_link:'plink_wrong'},{status:'expired'},{mode:'subscription'}])
    await hook({...s,...patch});
  assert.equal(orders().length,0);
  await hook(s,'checkout.session.async_payment_succeeded');
  await hook({...s,id:'cs_live_'+random()});await hook({...s,payment_intent:'pi_'+random()});
  assert.equal(orders().length,1);assert.equal(mail.length,1);
});
test('expired quote and missing client reference grant exactly one fresh user selection for a signed purchase',async t=>{
  const {sql,api,hook,checkout,submit,mail,orders}=setup(t);
  const q=await submit();
  sql.exec('UPDATE project_quotes SET created=unixepoch()-604801');
  assert.equal((await api('buy',{quote:q,agreed:true})).status,410);
  await hook(checkout(q));await hook(checkout(q));await hook(checkout(null));
  assert.equal(orders().filter(o=>o.snapshot).length,1);
  const key=token(mail[1]);assert.equal((await api('access',{key})).unselected,true);
  assert.equal((await api('select',{key,brief:sampleBrief,consent:true})).status,200);
  assert.ok((await api('access',{key})).report);
  assert.equal((await api('select',{key,brief:sampleBrief,consent:true})).status,409);
});
test('full refund before or after event, partial refund, and out of order dispute closure',async t=>{
  const {submit,checkout,hook,orders,mail,api}=setup(t);
  const q=await submit(),s=checkout(q);
  await hook(reversal(s),'charge.refunded');await hook(s);assert.equal(orders().length,0);
  const later=checkout(q);await hook(later);const key=token(mail[0]);
  const dispute={object:'dispute',currency:'usd',amount:19900,payment_intent:later.payment_intent,livemode:true};
  await hook(dispute,'charge.dispute.created');
  assert.equal((await api('access',{key})).status,403);
  await hook({...dispute,status:'won'},'charge.dispute.closed');await hook(dispute,'charge.dispute.created',now()-12);
  await hook(reversal(later,false),'charge.refunded');
  assert.equal(orders()[0].refunded_cents,1000);
  assert.equal((await api('access',{key})).status,200);
  await hook(reversal(later),'charge.refunded');await hook({...dispute,status:'won'},'charge.dispute.closed');
  assert.equal((await api('access',{key})).status,403);
  assert.equal(orders()[0].snapshot,null);assert.equal(orders()[0].email_digest,null);
});
test('mail retry does not block paid access, expiration scrubs stored evidence',async t=>{
  const {env,sql,api,hook,checkout,submit,mail,orders}=setup(t);
  const send=env.EMAIL.send;env.EMAIL.send=async()=>{throw Error('unavailable')};
  const s=checkout(await submit());await hook(s);
  const key=random();await api('unlock',{session:s.id,key});
  assert.equal((await api('access',{key})).status,200);
  assert.equal(orders()[0].mail_state,'pending');env.EMAIL.send=send;
  sql.exec('UPDATE project_orders SET retry_at=unixepoch()-1');
  await maintainProjects(env);assert.equal(mail.length,1);
  sql.exec('UPDATE project_orders SET expires_at=unixepoch()-1');
  await maintainProjects(env,0);assert.equal(orders()[0].snapshot,null);
  assert.equal((await api('access',{key:token(mail[0])})).status,403);
});

test('recovery issue counters contain no identity and failed requests retain the order allowance and cooldown',async t=>{
 const {env,api,hook,checkout,submit,mail,orders,sql}=setup(t);
 const reference=await submit();
 await hook(checkout(reference));
 const send=env.EMAIL.send;
 env.EMAIL.send=async()=>{throw Error('fixture failure')};
 const post=()=>api('recover',{email:customer,reference});
 await post();await post();
 assert.equal(orders()[0].recoveries,0);
 assert.equal(sql.prepare("SELECT used FROM project_limits WHERE kind='recovery_failure'").get().used,1);
 assert.equal(mail.length,1);
 sql.exec("UPDATE project_orders SET recovered_at=unixepoch()-610; UPDATE project_limits SET used=10 WHERE kind='resends'");
 env.EMAIL.send=send;
 await post();
 assert.equal(orders()[0].recoveries,0);
 assert.equal(sql.prepare("SELECT used FROM project_limits WHERE kind='recovery_failure'").get().used,2);
 sql.exec("UPDATE project_orders SET recovered_at=unixepoch()-610; DELETE FROM project_limits WHERE kind='resends'");
 await post();
 assert.equal(orders()[0].recoveries,1);
 assert.equal(mail.length,2);
 assert.equal((await api('access',{key:token(mail[1])})).status,200);
});

test('internal buying link resumes the frozen scope without exposing custom inputs or minting another quote',async t=>{
 const {sql,api,hook,checkout,orders,mail}=setup(t);
 const brief={topic:'custom',market:'EP',priority:'cost',secondary:'retrofit',stage:'review',
   question:'Which damping concept suits a wheeled carrier?',
   records:[
    {id:'US1234567B2',title:'Resilient travel stop',locator:'Section 23',excerpt:'A sidewall guides the insert which makes contact only on large downward movements of the sleeve.'},
    {id:'EP123450A1',title:'Compliant frame',locator:'Section 99',excerpt:'The spindle is mounted to a curved spring arm which also limits the movement of the turning wheel.'},
    {id:'WO2025123456A1',title:'Stiffened carrier',locator:'Section 19',excerpt:'A flexible casing surrounds the axle and a hollow channel in the carrier accommodates a replaceable bearing.'}]};
 const sale=await api('quote',{brief,consent:true,source:'decision'});
 assert.equal(sale.status,200);
 assert.match(sale.code,/^[a-f0-9]{64}$/);
 assert.ok(!JSON.stringify(sql.prepare('SELECT * FROM project_quotes').all()).includes(sale.code));
 assert.equal((await api('resume',{code:sale.quote})).status,410);
 assert.equal((await api('resume',{code:random()})).status,410);
 assert.equal((await api('resume',{code:sale.code},{origin:'https://other.invalid'})).status,403);
 assert.equal((await api('access',{key:sale.code})).status,403);
 const resumed=await api('resume',{code:sale.code,brief:{market:'US'},price:1});
 assert.equal(resumed.status,200);
 assert.deepEqual(resumed.scope,{topic:'custom',market:'EP',stage:'review',priority:'cost',secondary:'retrofit',ids:brief.records.map(r=>r.id)});
 assert.equal(resumed.quote,sale.quote);
 assert.equal(resumed.validUntil,sale.validUntil);
 assert.equal(resumed.amount,19900);
 assert.doesNotMatch(JSON.stringify(resumed),/damping|insert|Section|spindle|bearing|Compliant|Stiffened|casing|ranking|code|snapshot/);
 assert.equal(mail.length,0);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM project_quotes WHERE started IS NULL').get().n,1);
 assert.equal((await api('buy',{quote:resumed.quote})).status,400);
 const accepted=await api('buy',{quote:resumed.quote,agreed:true});
 assert.ok(!accepted.url.includes(sale.code));
 await hook(checkout(sale.quote));
 assert.equal(orders()[0].source,'decision');
 assert.equal((await api('resume',{code:sale.code})).status,410);
 assert.equal((await api('access',{key:sale.code})).status,403);
 const access=await api('access',{key:token(mail[0])});
 assert.equal(access.report.topic.question[0],brief.question);
 const other=await api('quote',{brief:{...sampleBrief,topic:'solar'},consent:true});
 sql.exec('UPDATE project_quotes SET created=unixepoch()-604801');
 assert.equal((await api('resume',{code:other.code})).status,410);
});

test('D1 editorial content stays server-side through preview, quote and handoff, then freezes on the order',async t=>{
  const {sql,request,api,hook,checkout,mail,env}=setup(t);
  const marker='editorial-proof-'+random();
  const r=demoRows().find(x=>x.name==='project:torque');
  const topic=JSON.parse(r.body);
  topic.records[0].test[1]=marker;
  const body=JSON.stringify(topic);
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(body))).toString('hex');
  sql.prepare('UPDATE research_content SET body=?,sha256=? WHERE name=?').run(body,digest,r.name);
  const info=await request('/api/project');
  const q=await api('quote',{brief:{...sampleBrief,topic:'torque'},consent:true,release:'demo'});
  const resume=await api('resume',{code:q.code});
  assert.deepEqual([info.status,q.status,resume.status],[200,200,200]);
  assert.ok(!JSON.stringify([info,q,resume]).includes(marker));
  assert.equal((await api('access',{key:q.code})).status,403);
  assert.equal((await api('buy',{quote:q.quote,agreed:true})).status,200);
  await hook(checkout(q.quote));
  env.RESEARCH_RELEASE='next-edition';
  const out=await api('access',{key:token(mail[0])});
  assert.equal(out.report.topic.records[0].test[1],marker);
});

test('a missing or damaged D1 document never produces a demo quote for a paid edition',async t=>{
  const {sql,api,env,request}=setup(t);
  const submit=()=>api('quote',{consent:true,brief:{...sampleBrief,topic:'solar'}});
  sql.exec("UPDATE research_content SET body='{}' WHERE name='project:solar'");
  assert.equal((await submit()).status,503);
  sql.exec("DELETE FROM research_content WHERE name='guidance'");
  assert.equal((await submit()).status,503);
  assert.equal((await request('/api/project')).available,false);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM project_quotes').get().n,0);
  env.RESEARCH_RELEASE='demo';
  sql.exec(seedSQL(demoRows(),'demo'));
  assert.equal((await request('/api/project')).available,false);
  assert.equal((await api('buy',{quote:'P199_'+'a'.repeat(32),agreed:true})).status,503);
});

test('a demo quote remains ineligible after switching to a complete paid edition',async t=>{
  const {sql,env,api}=setup(t);
  env.RESEARCH_RELEASE='demo';
  sql.exec(seedSQL(demoRows(),'demo'));
  const q=await api('quote',{consent:true,brief:{...sampleBrief,topic:'cup'}});
  assert.equal(q.status,200);
  assert.equal(q.available,false);
  env.RESEARCH_RELEASE='fixture';
  assert.equal((await api('resume',{code:q.code})).available,false);
  assert.equal((await api('buy',{quote:q.quote,agreed:true})).status,410);
});
