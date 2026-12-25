import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import {tick,eastern,observe,collect,statistics,health,runOnce,notify} from '../src/operations.js';
import {targets} from '../src/outreach-targets.js';
import {plans} from '../src/plans.js';
function demo(t,historical=false){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  for(const name of readdirSync('migrations').filter(n=>n.endsWith('.sql') && (!historical||n<'0007')).sort())sql.exec(readFileSync('migrations/'+name,'utf8'));
  const prepare=(s,p=[])=>({bind:(...v)=>prepare(s,v),run:()=>sql.prepare(s).run(...p),
    first:()=>sql.prepare(s).get(...p),all:()=>({results:sql.prepare(s).all(...p)})});
  const mail=[];
  const env={
    DB:{prepare,batch:s=>s.map(q=>q.run())},
    OPS_CONTACT:JSON.stringify({company:'BoardX',first:'Sample',last:'Test',email:'demo@boardx.us',phone:'5555559999'}),
    EMAIL:{send:async m=>{mail.push(m);return {messageId:'fixture'}}},
    APP:{fetch:async r=>Response.json(r.url.endsWith('/health')?{ok:true,recent:24}:
      r.url.endsWith('/project')?{available:true,amount:19900,days:30,topics:Array(5).fill({records:Array(5)}),sample:{topic:{records:Array(5)}}}:
      {available:true,emailDelivery:true,projectAvailable:true,plans:Object.fromEntries(Object.entries(plans).map(([k,p])=>[k,{...p,available:true}])),
        previews:{battery:{id:'LAR-TOPS-395'},torque:{id:'MSC-TOPS-81'}}})},
  };
  const pay=()=>sql.exec(`INSERT INTO orders(id,session_hash,payment_hash,state,paid_at,expires_at,buyer_email,mail_state)
    VALUES('ord','hidden-session','hidden-payment','paid',unixepoch(),unixepoch()+1000,'private@example.org','sent')`);
  return {sql,db:env.DB,env,mail,pay};
}
const day='2026-12-28',time={day,hour:17};
const fetcher=async url=>Response.json(url.includes('usaspending')?{results:[]}:[]);
test('scheduled acquisition and notifications use US Eastern calendar dates',()=>{
  assert.deepEqual(eastern(Date.parse('2026-12-28T15:05Z')),{day,hour:10,business:true});
  assert.equal(eastern(Date.parse('2027-06-06T14:05Z')).business,false);
  assert.equal(eastern(Date.parse('2027-06-07T14:05Z')).hour,10);
});
test('sample shortlist contains four sites before simulated receipts',t=>{
  const {db}=demo(t,true);
  assert.deepEqual(db.prepare("select domain from ops_prospects where status='ready'").all().results.map(x=>x.domain).sort(),
    targets.map(x=>x.domain).sort());
  assert.equal(db.prepare("select count(*) as n from ops_prospects where cohort='us'").first().n,6);
  for(const target of targets)assert.match(target.message,/one-time US\$2,500.*automatically/);
});
test('run once by slot, do not repeat daily mail or send customer or order information',async t=>{
  const {env,db,mail,sql,pay}=demo(t);
  const guard=await tick(db);
  await Promise.all([observe(env,time,guard,{fetcher,legacyDiscovery:true}),observe(env,time,guard,{fetcher,legacyDiscovery:true})]);
  assert.equal(mail.length,2);
  assert.equal(sql.prepare("select count(*) n from ops_runs where job='discovery'").get().n,1);
  assert.equal(sql.prepare("select count(*) n from ops_alerts where status='sent'").get().n,2);
  pay();
  const paid=await tick(db);
  assert.ok(paid.first_paid);assert.equal(paid.outreach,0);
  await observe(env,time,paid,{fetcher:()=>assert.fail()});
  await observe(env,time,await tick(db),{fetcher:()=>assert.fail()});
  assert.equal(mail.length,3);
  assert.match(mail[2].subject,/首笔/);
  assert.doesNotMatch(JSON.stringify(mail),/hidden-|private@|#access=|#session=/);
  assert.ok(mail.every(m=>m.to==='demo@boardx.us'));
  sql.exec("update orders set state='refunded'");
  assert.equal((await tick(db)).first_paid,paid.first_paid);
  assert.equal((await statistics(db)).paid,0);
});
test('unavailable sources and website cannot become zero-interest evidence or silent success',async t=>{
  const {env,db,mail}=demo(t);
  const errors=await collect(db,day,async()=>{throw Error('network')});
  assert.equal(errors.errors,7);
  env.APP.fetch=async()=>Response.json({},{status:503});
  assert.equal(await health(env.APP),'unreachable');
  await observe(env,{day,hour:15},await tick(db),{fetcher});
  assert.equal(mail.length,1);
  assert.match(mail[0].subject,/异常/);
});
test('an ambiguous notice is never replayed and an unknown destination fails closed',async t=>{
  const {env,mail}=demo(t);
  env.EMAIL.send=async m=>{mail.push(m);return {}};
  assert.equal(await notify(env,'one','subject','body'),'sending');
  assert.equal(await notify(env,'one','subject','body'),'existing');
  env.OPS_CONTACT='{}';
  assert.equal(await notify(env,'two','subject','body'),'disabled');
  assert.equal(mail.length,1);
});

import {reserve,claim,record,inWindow,capacity,dispatch} from '../src/dispatch.js';
const at=(date='2026-12-28',hour=10)=>({day:date,hour,business:true});
test('missing, invalid or occupied browser meter prevents any launch',async t=>{
  const {env,sql}=demo(t);
  const good={hardStopVerified:true,activeSessions:[],allowedBrowserAcquisitions:1,usedBrowserTimeSeconds:0};
  assert.equal(capacity(good),true);
  for(const diff of [{hardStopVerified:undefined},{usedBrowserTimeSeconds:null},{usedBrowserTimeSeconds:undefined},{activeSessions:[{}]},
    {usedBrowserTimeSeconds:590},{usedBrowserTimeSeconds:-1},{allowedBrowserAcquisitions:0}]){
    const q={...good,...diff};
    assert.equal(capacity(q),false);
    await dispatch(env,Date.parse(day+'T15:05Z'),q,()=>assert.fail('launch'));
  }
  assert.equal(sql.prepare('select count(*) n from ops_sessions').get().n,0);
});
test('a second cron cannot reserve the same session or resubmit an ambiguous result',async t=>{
  const {db,sql}=demo(t,true);
  const target=targets[0];
  assert.equal(await reserve(db,target,at(),'outreach'),false);
  sql.exec('UPDATE ops_guard SET outreach=1');
  assert.equal(await reserve(db,{...target},at(),'outreach'),false);
  assert.equal(await reserve(db,target,at(),'outreach'),true);
  assert.equal(await reserve(db,target,at(),'outreach'),false);
  assert.equal(await claim(db,target,at()),true);
  assert.equal(await claim(db,target,at()),false);
  await record(db,target,'outreach','timeout');
  assert.equal(sql.prepare('select status from ops_prospects where domain=?').get(target.domain).status,'unconfirmed');
  assert.equal(await reserve(db,target,at('2026-12-29'),'outreach'),false);
});
test('a payment between inspection and submit cancels outreach immediately, even before next cron',async t=>{
  const {db,sql,pay}=demo(t,true);
  sql.exec('UPDATE ops_guard SET outreach=1');
  assert.ok(await reserve(db,targets[0],at(),'outreach'));
  pay();
  assert.equal(await claim(db,targets[0],at()),false);
  sql.exec("update orders set state='refunded'");
  assert.equal(await claim(db,targets[0],at()),false);
});
test('regional quota includes the unconfirmed state, opt-outs override reservations and inspection never claims',async t=>{
  const {db,sql}=demo(t,true);
  sql.exec("UPDATE ops_guard SET outreach=1");
  assert.equal(inWindow(targets[0],at('2026-12-25')),false);
  assert.equal(inWindow(targets[0],at('2027-01-04')),false);
  assert.ok(await reserve(db,targets[0],at(),'inspect'));
  assert.equal(await claim(db,targets[0],at()),false);
  await record(db,targets[0],'inspect','verified');
  const later=at('2026-12-29');
  for(const i of [0,1]){
    const time=at(later.day,targets[i].hour);
    assert.ok(await reserve(db,targets[i],time,'outreach'));
    assert.ok(await claim(db,targets[i],time));
    await record(db,targets[i],'outreach',i?'unconfirmed':'confirmed');
  }
  assert.equal(await reserve(db,targets[2],later,'outreach'),false);
  const tomorrow=at('2026-12-30');
  assert.ok(await reserve(db,targets[2],tomorrow,'outreach'));
  sql.prepare("UPDATE ops_prospects SET reply='opt_out' WHERE domain=?").run(targets[2].domain);
  assert.equal(await claim(db,targets[2],tomorrow),false);
});

import scheduled from '../src/ops-worker.js';
import {nextCheck} from '../src/operations.js';
test('production has no browser or public handler and runs one review per ET hour until paid',async t=>{
  const {env,db,sql,pay,mail}=demo(t);
  assert.equal(scheduled.fetch,undefined);
  const config=JSON.parse(readFileSync('wrangler.ops.jsonc','utf8'));
  assert.equal(config.browser,undefined);
  assert.equal(config.workers_dev,false);
  sql.exec(`UPDATE ops_guard SET outreach=1;
    INSERT INTO ops_observations VALUES('2026-12-28','{"errors":0,"grants":3}',unixepoch())`);
  let requests=0;
  const read=env.APP.fetch;
  env.APP.fetch=r=>{requests++;return read(r)};
  const event={scheduledTime:Date.parse('2026-12-28T16:00:00Z')};
  await scheduled.scheduled(event,env);
  assert.equal(requests,3);
  assert.equal((await tick(db,event.scheduledTime)).outreach,0);
  event.scheduledTime+=300000;
  await scheduled.scheduled(event,env);
  assert.equal(requests,3);
  pay();
  event.scheduledTime+=300000;
  await scheduled.scheduled(event,env);
  assert.ok(mail.some(m=>m.subject.includes('首笔')));
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM ops_sessions').get().n,0);
});

test('digest separates evidence signals from a sale and does not infer buyer identity',async t=>{
  const {env,db,mail,sql}=demo(t);
  sql.exec(`INSERT INTO events VALUES(date('now'),'fit_portfolio',3),(date('now'),'fit_other',8),
    (date('now'),'fit_share',2)`);
  const s=await statistics(db);
  assert.equal(s.portfolio,3);
  assert.equal(s.shares,2);
  assert.match(nextCheck(s),/其他课题/);
  assert.match(nextCheck({...s,handoffs:1}),/没有确认预算/);
  assert.match(nextCheck({...s,checkout:1}),/结账请求/);
  await observe(env,time,await tick(db),{fetcher});
  const digest=mail.find(m=>m.subject.includes('日报'));
  assert.match(digest.text,/表单暂停/);
  assert.match(digest.text,/跨项目 3/);
  assert.equal(s.paid,0);
});

test('provider failures only retain recognized codes, never payload text or credentials',async t=>{
  const {db}=demo(t);
  const retry=await collect(db,day,async ()=>new Response('private',{status:503}));
  assert.deepEqual(retry.federalErrors,Array(6).fill('http_503'));
  const unknown=await collect(db,day,async ()=>{throw Error('private')});
  assert.doesNotMatch(JSON.stringify(unknown),/private/);
});

test('recorded receipts and reserved email capacity can never be dispatched through the form worker',async t=>{
  const {db,sql}=demo(t);
  const stats=await statistics(db);
  assert.equal(stats.confirmed,9);
  assert.equal(stats.uncertain,3);
  assert.equal(stats.pending,0);
  assert.equal(stats.blocked,2);
  assert.equal(sql.prepare("SELECT cohort FROM ops_prospects WHERE domain='fixture-17.example'").get().cohort,'excluded');
  sql.exec("UPDATE ops_guard SET outreach=1");
  for(const target of targets)assert.equal(await reserve(db,target,at(target.date,target.hour),'outreach'),false);
  sql.exec("UPDATE ops_prospects SET reply='opt_out' WHERE domain='fixture-16.example'");
  sql.exec(readFileSync('migrations/0007_outreach_receipts.sql','utf8'));
  assert.equal(sql.prepare("SELECT reply FROM ops_prospects WHERE domain='fixture-16.example'").get().reply,'opt_out');
});

import {patentCheck} from '../src/operations.js';
test('patent decision metrics exclude older events and default to zero procurement calls',async t=>{
  const {env,db,mail,sql}=demo(t);
  sql.exec(`INSERT INTO events VALUES(date('now'),'ip_query',23),(date('now'),'ip_source',12),
    (date('now'),'ip_plan',4),(date('now'),'ip_directory',1),(date('now','-7 days'),'ip_import',61)`);
  const s=await statistics(db);
  assert.deepEqual([s.queries,s.sources,s.imports,s.preparations,s.directories],[23,12,0,4,1]);
  assert.match(patentCheck(s),/下载与粘贴/);
  assert.match(patentCheck({...s,imports:6}),/同族/);
  await observe(env,time,await tick(db),{fetcher:()=>assert.fail()});
  const digest=mail.find(m=>m.subject.includes('日报'));
  assert.match(digest.text,/检索式生成 23/);
  assert.match(digest.text,/准备询价材料 0/);
  assert.equal(sql.prepare("select count(*) as n from ops_runs where job='discovery'").get().n,0);
});

test('project payments get their own first-order alert and cannot satisfy the legacy bundle goal',async t=>{
  const {env,db,mail,sql}=demo(t);
  sql.exec(`INSERT INTO project_orders(id,session_hash,payment_hash,source,amount_cents,state,paid_at,expires_at,generated_at,mail_state)
    VALUES('secret','session','payment','invite',19900,'paid',unixepoch(),unixepoch()+2600000,unixepoch(),'sent')`);
  const guard=await tick(db);
  assert.equal(guard.first_paid,null);assert.equal(guard.new_project,1);
  await observe(env,time,guard);
  assert.equal((await tick(db)).new_project,0);
  const check=await statistics(db);
  assert.deepEqual([check.pPaid,check.pReady,check.pAccess,check.pSent,check.pCents,check.paid],[1,1,0,1,19900,0]);
  const receipt=mail.filter(m=>m.subject.includes('$199'));
  assert.equal(receipt.length,1);
  assert.doesNotMatch(receipt[0].text,/secret|session|payment/);
});

test('a missing project store, partial release or changed price cannot pass the hourly sale check',async t=>{
 const {env}=demo(t);
 const read=env.APP.fetch;
 assert.equal(await health(env.APP),'ok');
 for(const change of [{available:false},{amount:4900},{days:7},{topics:[]},{sample:{}}]){
   env.APP.fetch=async req=>req.url.endsWith('/project')?
    Response.json({...await (await read(req)).json(),...change}):read(req);
   assert.equal(await health(env.APP),'degraded');
 }
});

test('site actions are separate from quoted, paid or opened orders',async t=>{
 const {sql,db}=demo(t);
 sql.exec(`INSERT INTO events VALUES(date('now'),'p199_import',1),(date('now'),'p199_decision',8),
  (date('now'),'p199_copy',2),(date('now'),'p199_resume',3),(date('now','-7 days'),'p199_copy',5)`);
 const s=await statistics(db);
 assert.deepEqual([s.pImports,s.pDecision,s.pCopies,s.pResumes],[1,8,2,3]);
 assert.deepEqual([s.pQuotes,s.pVisits,s.pPaid,s.pReady,s.pAccess],[0,0,0,0,0]);
});
