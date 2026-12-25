// Private, read-only market research. No addresses, browser, dispatch or queue.
import {projectAwardFeed} from './funding.js'

const start=Date.parse('2026-12-25T11:49:00Z')
const stop=Date.parse('2027-01-24T11:47:00Z')
const day=86400000
const kind='project-watch'
export function screeningDay(ms){
 if(!Number.isSafeInteger(ms)||ms<start||ms>=stop)return -1
 return Math.floor((ms-start)/day)
}

// Synthetic suppression list for the sample ledger and test award feed.
const excluded=/\b(fixture labs (?:0[1-9]|1[0-9])|sample users group|example department)\b/i
const candidate=/\b(?:inc|incorporated|llc|l l c|labs|laborator(?:y|ies)|corp|corporation|ltd|llp|company|technologies|university|institute|foundation)\b/i

export function sector(description,organization){
 const name=organization.replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 if(!candidate.test(name)||excluded.test(name)||/\d{7}|phone|contact|shipping|address/i.test(name))return null
 const value=description.replace(/[-\s]+/g,' ').toLowerCase()
 if(/\b(?:artificial intelligence models|map citations|capture prior art|patent prosecution|legal services|litigation|infringement|licen[sc]e subscription|maintenance (?:services?|of)|repair of|gun tubes?|weapons?|clinical trial)\b/.test(value))return null
 if(/\b(?:torque (?:feedback|sensing|sensor|measurement|transducer)|reaction torque)\b/.test(value)&&
    /\b(?:robot(?:ic)?s?|actuators?|manipulators?|joint)\b/.test(value))return 'torque'
 if(/\b(?:batter(?:y|ies)|lithium ion cells?)\b/.test(value)&&/\b(?:ultrasound|ultrasonic|acoustic)\b/.test(value)&&
    /\b(?:diagnostics?|inspection|screening|quality|testing|defect)\b/.test(value))return 'battery'
 if(/\b(?:solar panels?|solar modules?|photovoltaic)\b/.test(value)&&/\b(?:soiling|dust removal|cleaning)\b/.test(value))return 'solar'
 if(/\b(?:patent (?:landscap(?:e|ing)|search(?:es|ing)?|research)|prior art search(?:es|ing)?)\b/.test(value))return 'patent-review'
 if(/\btechnology scouting\b/.test(value))return 'scouting'
 return null
}
function errorLabel(error){
 const message=error?.message
 return /^(http_\d{3}|unavailable|oversize|bad_payload)$/.test(message)?message:
   error?.name==='TimeoutError'?'timeout':error instanceof SyntaxError?'format':'unknown'
}

// The slot reservation is written before network I/O. Replayed crons and two
// overlapping deployments cannot each spend the same day's two-request limit.
export async function screenProjects(db,ms,fetcher=fetch){
 const ordinal=screeningDay(ms)
 if(ordinal<0)return 'closed'
 const date=new Date(start+ordinal*day).toISOString().slice(0,10)
 const slot=String(ordinal).padStart(2,'0')
 const claim=await db.prepare(`INSERT INTO ops_runs(job,slot)
   SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM project_orders)
    AND NOT EXISTS(SELECT 1 FROM project_limits WHERE kind='mismatch' AND used>0)
   ON CONFLICT DO NOTHING RETURNING slot`).bind(kind,slot).first()
 if(!claim)return 'held'
 const results=await Promise.allSettled([0,1].map(i=>projectAwardFeed(date,ordinal,i,sector,fetcher)))
 const distinct=new Map()
 const sources=results.map((r,i)=>{
   const pool=i===0?'contracts':'grants'
   if(r.status!=='fulfilled')return {pool,error:errorLabel(r.reason)}
   for(const item of r.value.items)if(!distinct.has(item.id))distinct.set(item.id,{...item,pool})
   return {pool,term:r.value.term,matches:r.value.items.length}
 })
 const failed=sources.filter(r=>r.error).length
 // Only allow reportable organization/award facts into private D1. Never store
 // freeform descriptions, emails, websites, contact names or customer inputs.
 const records=Array.from(distinct.values()).slice(0,20)
 const writes=records.map(({id,...item})=>db.prepare(`INSERT INTO ops_signals(kind,external_id,first_day,last_day,ends,data)
   SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM project_orders)
   ON CONFLICT(kind,external_id) DO UPDATE SET last_day=excluded.last_day,
    ends=excluded.ends,data=excluded.data`)
   .bind(kind,id,date,date,item.end,JSON.stringify({...item,classification:'funding-only'})))
 const status=failed===0?'ok':failed===1?'partial':'unavailable'
 const summary=JSON.stringify({date,status,sources,matchedAwards:failed===2?null:distinct.size})
 writes.push(db.prepare('UPDATE ops_runs SET finished=unixepoch(),result=? WHERE job=? AND slot=?').bind(summary,kind,slot))
 await db.batch(writes)
 return status
}
