// Read-only cloud state. Do not fetch buyer data, browser logs or raw messages.
import {execFileSync} from 'node:child_process';
const sql=`SELECT datetime(last_tick,'unixepoch') AS tick_utc,datetime(first_paid,'unixepoch') AS stopped_utc,
  outreach,datetime(quota_checked,'unixepoch') AS last_quota_check_utc,quota_state,used_seconds,active_sessions FROM ops_guard;
SELECT domain,status,day,reason FROM ops_prospects WHERE cohort='us' ORDER BY day,domain;
SELECT domain,phase,result,ended-started AS seconds FROM ops_sessions;
SELECT status,COUNT(*) AS alerts FROM ops_alerts GROUP BY status;
SELECT day,data FROM ops_observations ORDER BY day DESC LIMIT 2;
SELECT job,slot,datetime(finished,'unixepoch') AS finished_utc,result FROM ops_runs
  WHERE job IN ('metrics','review','discovery') ORDER BY started DESC LIMIT 5;`;
try{
  const rows=JSON.parse(execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute',
    'ipagent-data','--config','wrangler.ops.jsonc','--remote','--json','--command',sql],
    {encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore'],
      env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:'.local/ops.log'}}));
  if(rows.length!==6||!rows.every(r=>r.success))throw Error();
  for(const r of rows)console.table(r.results);
  const tick=Date.parse((rows[0].results[0]?.tick_utc||'').replace(' ','T')+'Z');
  if(!(tick>Date.now()-20*60000))throw Error();
}catch{console.error('读取失败，或上次云端执行已超过 20 分钟。');process.exitCode=1}
