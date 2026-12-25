// Aggregate production evidence only. No customer addresses, identifiers, searches or credentials.
import {execFileSync} from 'node:child_process';
const sql=`SELECT datetime(last_tick,'unixepoch') tick_utc,outreach,active_sessions FROM ops_guard;
SELECT source,count(*) quotes,sum(started IS NOT NULL) checkouts FROM project_quotes WHERE created>=unixepoch()-604800 GROUP BY source;
SELECT state,count(*) orders,sum(amount_cents-refunded_cents) cents_after_refunds,
  sum(generated_at IS NOT NULL) generated,sum(opened_at IS NOT NULL) report_requests,
  sum(mail_state='sent') emails_accepted,sum(mail_state='failed') as failures
  FROM project_orders GROUP BY state;
SELECT source,count(*) paid,sum(opened_at IS NOT NULL) requested FROM project_orders WHERE state='paid' GROUP BY source;
SELECT event,sum(total) actions FROM events WHERE event IN ('p199_view','p199_sample','p199_export','p199_import','p199_copy','p199_resume','p199_decision','p199_prefill','p199_public') AND day>=date('now','-6 days') GROUP BY event;
SELECT day,kind,used FROM project_limits WHERE day>=date('now','-6 days') ORDER BY day,kind;
SELECT count(*) registered_orders,coalesce(sum(state='paid'),0) active_paid FROM project_orders`;
try{
 const data=JSON.parse(execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','ipagent-data',
 '--remote','--config','wrangler.ops.jsonc','--json','--command',sql],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore'],
 env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:'.local/project-status.log'}}));
 if(data.length!==7||data.some(r=>!r.success||r.meta?.changed_db))throw Error('read failed');
 const keys=['operations','quotes7d','orders','channels','actions7d','limits','totals'];
 const status=Object.fromEntries(data.map((r,i)=>[keys[i],r.results]));
 console.log(JSON.stringify(status,null,2));
 if(Date.now()-Date.parse(status.operations[0].tick_utc.replace(' ','T')+'Z')>1200000)throw Error('stale');
}catch{console.error('Unverified D1 totals or stale operational tick. Check read access and scheduled Worker.');process.exitCode=1}
