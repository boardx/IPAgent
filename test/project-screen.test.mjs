import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {screeningDay,screenProjects,sector} from '../src/project-screen.js'
import ops from '../src/ops-worker.js'

const at=Date.parse('2026-12-25T12:00:00Z'),day=86400000
function setup(t){
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 for(const name of readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+name,'utf8'))
 const prep=(s,args=[])=>({bind:(...p)=>prep(s,p),first:()=>sql.prepare(s).get(...args),run:()=>sql.prepare(s).run(...args)})
 const db={prepare:prep,batch(stmts){return stmts.map(q=>q.run())}}
 const rows=()=>sql.prepare('SELECT * FROM ops_signals').all()
 const paid=()=>sql.exec(`INSERT INTO project_orders(id,session_hash,payment_hash,source,amount_cents,state,paid_at,expires_at,mail_state)
   VALUES('ord','session','payment','case',19900,'paid',unixepoch(),unixepoch()+86400,'sent')`)
 return {sql,db,rows,paid}
}
const award=(id,org,description)=>({
 generated_internal_id:id,'Recipient Name':org,Description:description,
 'Award Amount':200000,'Start Date':'2026-02-10','End Date':'2027-12-12',
 contact:'SHOULD NOT STORE',email:'private@example.invalid',url:'https://example.invalid'
})
const contract=award('CONT_AWD_ABC_123','Example Market Labs, LLC','Technology scouting for energy storage')
const grant=award('ASST_NON_123_400','Motor Example, Inc.','SBIR project. Improve robotic actuator torque feedback accuracy. Reduces maintenance costs. Subawards are not planned for this award.')
const json=results=>Response.json({results})
test('a single daily slot uses two predefined public award queries and keeps only non-contact facts',async t=>{
 const {sql,db,rows}=setup(t),requests=[]
 const fetcher=async(url,opts)=>{
   assert.equal(url,'https://api.usaspending.gov/api/v2/search/spending_by_award/')
   assert.equal(opts.redirect,'error')
   const body=JSON.parse(opts.body)
   assert.equal(body.limit,25)
   assert.deepEqual(body.filters.time_period,[{start_date:'2024-12-25',end_date:'2026-12-25'}])
   requests.push(body.filters.keywords[0])
   return body.filters.keywords[0]==='technology scouting'?json([contract,contract]):json([grant])
 }
 const states=await Promise.all([screenProjects(db,at,fetcher),screenProjects(db,at+300000,fetcher)])
 assert.deepEqual(states.sort(),['held','ok'])
 assert.deepEqual(requests,['technology scouting','torque feedback'])
 assert.equal(rows().length,2)
 assert.equal(JSON.parse(rows().find(x=>x.external_id===grant.generated_internal_id).data).subawardsNotPlanned,true)
 assert.doesNotMatch(JSON.stringify(rows()),/SHOULD NOT|private|example.invalid|actuator|scouting for|@|https:/)
 assert.ok(rows().every(r=>r.kind==='project-watch'&&JSON.parse(r.data).classification==='funding-only'))
 const count=table=>sql.prepare('SELECT count(*) n FROM '+table).get().n
 assert.equal(count('ops_alerts'),0)
 assert.equal(count('ops_sessions'),0)
 assert.equal(count('project_quotes'),0)
 assert.equal(count('project_orders'),0)
 assert.equal(count('ops_runs'),1)
})
test('window ends before 30 days, repeated runs cannot exceed 60 read queries',async t=>{
 const {db}=setup(t)
 let calls=0
 const fetcher=async()=>{calls++;return json([])}
 assert.equal(screeningDay(Date.parse('2026-12-25T11:48:59Z')),-1)
 assert.equal(screeningDay(Date.parse('2027-01-24T11:47:00Z')),-1)
 for(let i=0;i<30;i++) {
   assert.equal(await screenProjects(db,at+day*i,fetcher),'ok')
   assert.equal(await screenProjects(db,at+day*i+600000,fetcher),'held')
 }
 assert.equal(await screenProjects(db,at+day*30,fetcher),'closed')
 assert.equal(calls,60)
})
test('screening never reopens after an order and holds during unresolved payment mismatch',async t=>{
 const {db,sql,paid}=setup(t)
 const fail=()=>assert.fail('Unexpected external query')
 sql.exec("INSERT INTO project_limits VALUES(date('now'),'mismatch',1)")
 assert.equal(await screenProjects(db,at,fail),'held')
 sql.exec("DELETE FROM project_limits")
 paid()
 for(const state of ['paid','disputed','refunded']){
   sql.prepare('UPDATE project_orders SET state=?').run(state)
   assert.equal(await screenProjects(db,at,fail),'held')
 }
 assert.equal(sql.prepare('SELECT count(*) n FROM ops_runs').get().n,0)
})
test('does not insert if a purchase occurs in flight, partial or missing sources are explicit',async t=>{
 const {sql,db,rows,paid}=setup(t)
 const first=await screenProjects(db,at,async()=>new Response(null,{status:503}))
 assert.equal(first,'unavailable')
 const result=JSON.parse(sql.prepare('SELECT result FROM ops_runs').get().result)
 assert.deepEqual(result.sources.map(x=>x.error),['http_503','http_503'])
 assert.equal(result.matchedAwards,null)
 assert.equal(await screenProjects(db,at+day,async(url,opts)=>{
   if(opts.body.includes('battery inspection'))return new Response('untrusted')
   paid()
   return json([award('CONT_AWD_X','X Labs','patent search for manufacturing studies')])
 }),'partial')
 assert.equal(rows().length,0)
})
test('excludes already contacted firms, irrelevant contracts, lapsed grants and unsafe values',async t=>{
 const {db,rows}=setup(t)
 const bad=[{...grant,'Recipient Name':'FIXTURE LABS 16 INC.'},{...grant,'Recipient Name':'ACME@LAB.INC'},
  {...grant,'End Date':'2026-12-24'},{...grant,'Start Date':'2027-12-24'},
  {...grant,generated_internal_id:'https://example.invalid'}, {...grant,Description:'Quantum torque feedback with no relevant machine'},
  {...grant,'Recipient Name':'Someone Person'},{...grant,'Award Amount':0}]
 assert.equal(await screenProjects(db,at,async()=>json(bad)),'ok')
 assert.equal(rows().length,0)
 assert.equal(sector('Patent search artificial intelligence models and labor','Example LLC'),null)
 assert.equal(sector('Capture prior art and map citations','Example LLC'),null)
 assert.equal(sector('Battery inspection using acoustic testing','Example LLC'),'battery')
 assert.equal(sector('Solar panel cleaning and soiling losses','Example LLC'),'solar')
 assert.equal(sector('Patent landscape study','Example LLC'),'patent-review')
 assert.equal(sector('Technology scouting','Fixture Labs 01 Inc.'),null)
})
test('a scheduled production-style tick can populate a private watch without an email or browser binding',async t=>{
 const {db,sql,rows}=setup(t)
 const config=JSON.parse(readFileSync('wrangler.ops.jsonc','utf8'))
 assert.equal(config.browser,undefined)
 assert.equal(config.workers_dev,false)
 sql.exec("INSERT INTO ops_runs(job,slot,result) VALUES('review','2026-12-25-7','ok')")
 const fake=t.mock.method(globalThis,'fetch',async (url,req)=>json(req.body.includes('torque feedback')?[grant]:[]))
 await ops.scheduled({scheduledTime:at+300000},{DB:db,...config.vars})
 assert.equal(fake.mock.callCount(),2)
 assert.equal(rows().length,1)
 assert.equal(sql.prepare('SELECT outreach FROM ops_guard').get().outreach,0)
})
