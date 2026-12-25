// Local workerd + real D1 engine, isolated disposable database. Fake mail binding,
// signed Stripe fixtures. No external network or real service credentials.
import {demoRows,insertSQL} from './research-content.mjs';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import Stripe from 'stripe';
const random=()=>randomBytes(32).toString('hex');
export const origin='https://ipagent.boardx.workers.dev';

export async function localShop(){
 const secret='whsec_'+random(),stripe=new Stripe(random());
 const bundled=await build({bundle:true,platform:'browser',format:'esm',target:'es2022',conditions:['workerd','worker','browser'],
  stdin:{contents:`import app from './src/worker.js';
   export default {async fetch(req,env,ctx){
     const pending=[];
     const ok={limit:async()=>({success:true})};
     const response=await app.fetch(req,{...env,FORM_LIMIT:ok,METRIC_LIMIT:ok,EMAIL:{send:async m=>{
       if(m.to!=='local@example.invalid')throw Error('invalid fixture');
       await env.DB.prepare('INSERT INTO fixture_mail(content) VALUES(?)').bind(m.text).run();
       return {messageId:'local'}
     }}},{waitUntil:p=>pending.push(p)})
     await Promise.all(pending);
     return response
   }}`,resolveDir:process.cwd()},write:false});
 const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',cf:false,modules:true,script:bundled.outputFiles[0].text,d1Databases:['DB'],compatibilityDate:'2026-12-24',
  outboundService:()=>new Response(null,{status:403}),bindings:{RESEARCH_RELEASE:'fixture',PROJECT_OPEN:'yes',PROJECT_LINK_ID:'plink_local',
  PROJECT_PAY_URL:'https://buy.stripe.com/local',STRIPE_WEBHOOK_SECRET:secret}}));
 const db=await mf.getD1Database('DB');
 const sql=['0010_project','0011_research_content'].map(n=>readFileSync('migrations/'+n+'.sql','utf8')).join('\n').replace(/^--.*$/gm,'');
 await db.batch([...sql.split(';').map(s=>s.trim()).filter(Boolean),
  'CREATE TABLE fixture_mail(content TEXT)','CREATE TABLE orders(id TEXT,payment_hash TEXT)',
  'CREATE TABLE events(day TEXT,event TEXT,total INTEGER,PRIMARY KEY(day,event))'].map(q=>db.prepare(q)));
 await db.batch(demoRows().map(r=>db.prepare(insertSQL).bind('fixture',r.name,r.body,r.sha256)));
 async function request(path,data,headers={}){
   assert.ok(path.startsWith('/api/'));
   return mf.dispatchFetch(origin+path,{method:data?'POST':'GET',headers:{origin,'content-type':'application/json',...headers},body:data?JSON.stringify(data):undefined});
 }
 async function get(path,data,expected=200){
   const res=await request('/api/project'+(path?'/'+path:''),data);
   assert.equal(res.status,expected,path+' status '+res.status);
   return res.json();
 }
 async function sign(object,type='checkout.session.completed'){
   const event={livemode:true,created:Math.floor(Date.now()/1000),object:'event',id:'evt_'+random(),type,data:{object}};
   const signature=stripe.webhooks.generateTestHeaderString({payload:JSON.stringify(event),secret});
   const resp=await request('/api/stripe/webhook',event,{'stripe-signature':signature});
   assert.equal(resp.status,200,'signed fixture');
   await resp.text();
 }
 async function purchase(q){
   const session={object:'checkout.session',mode:'payment',id:'cs_live_'+random(),payment_intent:'pi_'+random(),
     payment_link:'plink_local',client_reference_id:q,metadata:{service:'ipagent',offer:'project_v1'},
     amount_total:19900,amount_subtotal:19900,payment_status:'paid',currency:'usd',status:'complete',livemode:true,
     customer_details:{email:'local@example.invalid'}};
   await sign(session);return session;
 }
 return {db,get,sign,purchase,request,close:()=>mf.dispose()};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {db,get,sign,purchase,close}=await localShop();
 try{
  const shop=await get('');
  assert.ok(shop.available&&shop.topics.length===5);
  for(const topic of shop.topics){
   const brief={topic:topic.id,priority:'cost',secondary:'performance',stage:'production',market:'US'};
   const q=await get('quote',{brief,consent:true,source:'invite'});
   assert.equal(q.amount,19900);assert.equal(q.days,30);
   const {url}=await get('buy',{quote:q.quote,agreed:true});
   assert.equal(new URL(url).searchParams.get('client_reference_id'),q.quote);
   const s=await purchase(q.quote);await sign(s);
   const key=random();await get('unlock',{session:s.id,key});
   const delivery=await get('access',{key});
   assert.equal(delivery.report.topic.id,topic.id);
   const result=await db.prepare('SELECT content FROM fixture_mail WHERE content LIKE ?').bind('%'+delivery.orderId+'%').all();
   assert.equal(result.results.length,1);
   const mailKey=result.results[0].content.match(/#access=([0-9a-f]{64})/)[1];
   assert.deepEqual((await get('access',{key:mailKey})).report,delivery.report);
   await sign({object:'charge',amount:19900,amount_refunded:19900,refunded:true,currency:'usd',livemode:true,
     metadata:s.metadata,payment_intent:s.payment_intent},'charge.refunded');
   await get('access',{key:mailKey},403);await get('access',{key},403);
   console.log(topic.id,'quoted, signed mock paid, duplicate ignored, two access paths and refund passed');
  }
 }finally{await close()}
}
