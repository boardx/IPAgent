// Optional read-only audit. Scheduled screening and delivery do not call this file.
import {execFileSync} from 'node:child_process'
import {screeningDay} from '../src/project-screen.js'
const sql=`SELECT datetime(last_tick,'unixepoch') tickUTC,outreach,active_sessions FROM ops_guard WHERE id=1;
SELECT EXISTS(SELECT 1 FROM project_orders) priorOrder,EXISTS(SELECT 1 FROM project_limits WHERE kind='mismatch' AND used>0) unresolved;
SELECT slot,datetime(started,'unixepoch') startedUTC,datetime(finished,'unixepoch') finishedUTC,result
 FROM ops_runs WHERE job='project-watch' ORDER BY slot DESC LIMIT 3;
SELECT external_id,first_day,last_day,data FROM ops_signals
 WHERE kind='project-watch' AND ends>=date('now') ORDER BY last_day DESC,external_id LIMIT 30`
try{
 const output=execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','ipagent-data',
  '--config','wrangler.ops.jsonc','--remote','--json','--command',sql],{encoding:'utf8',timeout:35000,stdio:['ignore','pipe','ignore'],
  env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:'.local/project-watch.log'}})
 const data=JSON.parse(output)
 if(data.length!==4||!data.every(batch=>batch.success&&!batch.meta?.changed_db))throw Error()
 const [[cron],[state],runs,rows]=data.map(v=>v.results)
 const ordinal=screeningDay(Date.now())
 const latest=runs[0]
 const stage=state.priorOrder||state.unresolved?'held':ordinal<0?'closed':
   !latest||Number(latest.slot)!==ordinal?'awaiting run':!latest.finishedUTC?'unfinished':JSON.parse(latest.result).status
 console.log(JSON.stringify({cron,stage,runs:runs.map(r=>({...r,result:r.result&&JSON.parse(r.result)})),
   evidence:'Public award matches only. No verified buying intent, budget or permission to contact.',
   activeAwardSample:rows.map(({external_id:id,first_day,last_day,data})=>{
    if(!/^(ASST_NON_|CONT_AWD_)[A-Z0-9_-]{1,180}$/.test(id))throw Error()
    const {recipient,fit,reportedAwardUSD,from,end,subawardsNotPlanned}=JSON.parse(data)
    return {recipient,fit,reportedAwardUSD,from,end,subawardsNotPlanned,first_day,last_day,url:'https://www.usaspending.gov/award/'+id}
   })},null,2))
 if(['partial','unavailable','unfinished'].includes(stage))process.exitCode=2
}catch{
 console.error('Unable to verify Cloudflare research status. Do not infer a zero result.')
 process.exitCode=1
}
