import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {plans,paymentLink} from '../src/plans.js';
import {guidePaths,guides} from '../scripts/guides.mjs';
import {publish,decide,cardFor,audiences} from '../src/editions.js';
import {daily,renderEdition,rss} from '../src/daily.js';
import {journeyEvents} from '../src/campaigns.js';
import {tick,statistics,health} from '../src/operations.js';
const read=name=>readFileSync(name,'utf8');
const start=Date.parse('2026-12-25T02:00:00Z');
const at=n=>start+n*86400000;
function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 for(const name of readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())sql.exec(read('migrations/'+name));
 const prepare=(s,p=[])=>({bind:(...a)=>prepare(s,a),first:()=>sql.prepare(s).get(...p),
   all:()=>({results:sql.prepare(s).all(...p)})});
 const db={prepare};
 const request=(path,method='GET')=>daily(new Request('https://ipagent.boardx.workers.dev'+path,{method}),{DB:db},{});
 return {sql,db,request};
}
test('01 Four checkout routes are unique across the three one-time prices',()=>{
 const env=JSON.parse(read('wrangler.jsonc')).vars;
 const links=Object.keys(plans).map(id=>paymentLink(env,id));
 assert.ok(links.every(v=>v.configured));
 assert.equal(new Set(links.map(l=>l.link)).size,4);
 assert.deepEqual(Object.values(plans).map(p=>p.amount).sort((a,b)=>a-b),[4900,49000,49000,250000]);
});
test('02 Sales rollup separates lower tiers from the original first-sale target',async t=>{
 const {sql,db}=fixture(t);
 const add=sql.prepare(`INSERT INTO orders(id,session_hash,payment_hash,state,paid_at,expires_at,plan,amount_cents,mail_state)
   VALUES(?,?,?,'paid',unixepoch(),unixepoch()+3600,?,?,'sent')`);
 for(const name of ['sheet7_v1','battery30_v1','torque30_v1'])add.run(name,name,name,name,plans[name].amount);
 assert.equal((await tick(db)).first_paid,null);
 const s=await statistics(db);
 assert.deepEqual([s.paid,s.sheets,s.singleReports,s.bundles,s.paidCents],[3,1,2,0,102900]);
 add.run('4','4','4','scout90_v1',250000);
 assert.ok((await tick(db)).first_paid);
 assert.equal((await statistics(db)).paidCents,352900);
});
test('03 A mismatch on one offer degrades the overall automated check',async()=>{
 const config=Object.fromEntries(Object.entries(plans).map(([k,p])=>[k,{...p,available:true}]));
 const app={fetch:async req=>Response.json(req.url.endsWith('health')?{ok:true,recent:24}:
 req.url.endsWith('/project')?{available:true,amount:19900,days:30,topics:Array(5).fill({records:Array(5)}),sample:{topic:{records:Array(5)}}}:
 {available:true,emailDelivery:true,projectAvailable:true,plans:config,previews:{battery:{id:'LAR-TOPS-395'},torque:{id:'MSC-TOPS-81'}}})};
 assert.equal(await health(app),'ok');
 config.sheet7_v1.days=90;
 assert.equal(await health(app),'degraded');
});
test('04 The free catalog leads to localized guides, shortlist, exercises and pricing',()=>{
 const js=read('public/app.js');
 for(const path of ['/plans/','/daily/','/partners/','/workbook/','/guides/'])assert.ok(js.includes(path));
 assert.match(js,/picks\.length===3/);
 assert.match(js,/picks\.map\(encodeURIComponent\)/);
 assert.ok(journeyEvents.includes('saved_workbook'));
 assert.ok(!journeyEvents.includes('buy_sheet7_v1'));
});
test('05 All 77 canonical destinations are real pages or the two Worker editions',()=>{
 const paths=Array.from(read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g),m=>new URL(m[1]).pathname);
 assert.equal(paths.length,77);assert.equal(new Set(paths).size,77);
 assert.ok(guidePaths.every(p=>paths.includes(p)));
 for(const p of paths)if(!p.startsWith('/daily/'))assert.ok(existsSync('public'+p+(p==='/research'?'.html':'index.html')),p);
});
test('06 Overlapping trigger calls publish once per day, missed days are not fabricated',async t=>{
 const {sql,db}=fixture(t);
 await Promise.all([publish(db,at(0)),publish(db,at(0))]);
 await publish(db,at(3));await publish(db,at(1));
 assert.deepEqual(sql.prepare('SELECT number,day FROM editions ORDER BY number').all().map(r=>[r.number,r.day]),[[1,'2026-12-25'],[2,'2026-12-28']]);
});
test('07 The first archive survives the pivot and 99 bilingual patent exercises publish once',async t=>{
 const {db,sql}=fixture(t);
 sql.exec("INSERT INTO editions(number,day,slug,audience,route,basis) VALUES(1,'2026-12-25','rfid-audit','students','example','{}')");
 const first=sql.prepare('SELECT * FROM editions').get();
 assert.equal(decide([first],{daily_view:10,daily_plans:8}).route,'matrix');
 for(let i=0;i<102;i++)await publish(db,at(i));
 const rows=sql.prepare('SELECT * FROM editions ORDER BY number').all();
 assert.equal(rows.length,100);
 assert.deepEqual(rows[0],first);
 for(const g of guides){
   const card=cardFor(g.slug);
   assert.deepEqual(card.ids,g.rows.map(r=>r.id));assert.deepEqual(card.fields,g.fields);
   for(const zh of [false,true]){
     const html=renderEdition({...first,slug:g.slug},zh,true,100);
     assert.ok(html.includes('/guides/'+(zh?'zh/':'')+g.slug+'/'));
     assert.ok(html.includes(card.ids.join(',')));
   }
 }
 const patentRows=rows.slice(1);
 assert.equal(new Set(patentRows.map(r=>r.slug)).size,99);
 assert.deepEqual(new Set(patentRows.map(r=>r.audience)),new Set(audiences));
 const docs=new Set(patentRows.map(r=>r.slug.split('-').at(-1)));
 assert.equal(docs.size,9);
 for(const id of docs)assert.equal(patentRows.filter(r=>r.slug.endsWith('-'+id)).length,11);
 for(const zh of [false,true]){
   const titles=new Set();
   for(const r of patentRows){
     const html=renderEdition(r,zh,true,100),lang=zh?'zh':'en';
     assert.ok(html.includes('https://patents.google.com/patent/'+r.slug.split('-').at(-1)+'/'));
     for(const tool of ['protect','experts','evidence'])assert.ok(html.includes('/'+tool+'/?lang='+lang));
     assert.ok(html.includes('&amp;case='));
     assert.ok(!/undefined|NaN|#access=|#session=|NASA|daily_view|basis=/.test(html));
     titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
   }
   assert.equal(titles.size,99);
   const xml=rss(rows,zh);
   assert.equal((xml.match(/<item>/g)||[]).length,100);
   assert.ok(xml.includes('EP2590531A1'));
 }
});
test('08 Sparse samples, ties, fourth-round exploration and meaningful clicks follow separate rules',async t=>{
 const {db,sql}=fixture(t);
 await publish(db,at(0));
 const history=sql.prepare('select * from editions').all();
 assert.equal(decide(history,{daily_view:9,daily_plans:8}).route,'matrix');
 assert.equal(decide(history,{daily_view:10,daily_case:5,daily_plans:5}).route,'matrix');
 assert.equal(decide(history,{daily_view:10,daily_plans:15}).route,'matrix');
 sql.exec("insert into events values('2026-12-25','daily_view',10),('2026-12-25','daily_plans',5)");
 await publish(db,at(1));
 assert.equal(sql.prepare('select route from editions where number=2').get().route,'plans');
 for(let i=2;i<4;i++)await publish(db,at(i));
 assert.equal(decide(sql.prepare('select * from editions').all(),{daily_view:25,daily_case:9}).route,'matrix');
});
test('09 Archives cannot guess future issues or reveal private experiment metrics',async t=>{
 const {db,request}=fixture(t);
 assert.equal((await request('/daily/')).status,503);
 await publish(db,at(0));
 for(const path of ['/daily/2/','/daily/01/','/daily/0/','/daily/101/','/daily/private/'])assert.equal((await request(path)).status,404);
 assert.equal((await request('/daily/','POST')).status,405);
 assert.equal(await (await request('/daily/','HEAD')).text(),'');
 const html=await (await request('/daily/zh/1/')).text();
 assert.match(html,/data-current="no"/);assert.doesNotMatch(html,/prior_clicks|rotation|daily_view|basis/);
});
test('10 RSS publishes bilingual, durable URLs without disclosing event counts',async t=>{
 const {db,request}=fixture(t);
 await publish(db,at(0));await publish(db,at(1));
 for(const lang of ['','zh/']){
   const res=await request('/daily/'+lang+'feed.xml');
   assert.match(res.headers.get('content-type'),/rss/);
   const xml=await res.text();
   assert.equal((xml.match(/<item>/g)||[]).length,2);
   assert.ok(xml.includes('/daily/'+lang+'2/</guid>'));
   assert.doesNotMatch(xml,/prior_clicks|daily_view|orders|basis=/);
 }
});
