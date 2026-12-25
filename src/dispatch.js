import {targets} from './outreach-targets.js';
import {handleForm} from './approved-forms.js';
import {eastern,health,identity} from './operations.js';

const guardSQL=`(SELECT outreach=1 AND first_paid IS NULL FROM ops_guard WHERE id=1)
  AND NOT EXISTS(SELECT 1 FROM orders)
  AND (SELECT COUNT(*) FROM ops_prospects WHERE cohort='us' AND status IN ('confirmed','unconfirmed'))<6
  AND (SELECT COUNT(*) FROM ops_prospects WHERE cohort='us' AND status IN ('confirmed','unconfirmed') AND day=?)<2`;
const trailingDay='2026-12-30';
export function inWindow(target,time){
  return targets.includes(target) && time.business && time.day>=target.date &&
    time.day<=trailingDay && time.hour===target.hour;
}

// Offline harness only. A bare numeric usage value says nothing about billing scope.
export function capacity(limits){
  const used=limits?.usedBrowserTimeSeconds;
  return limits?.hardStopVerified===true && Number.isFinite(used) && used>=0 && used<=480 &&
    limits.allowedBrowserAcquisitions>0 && limits.activeSessions?.length===0;
}

export async function reserve(db,target,time,phase){
  if(!targets.includes(target)||!['inspect','outreach'].includes(phase))return false;
  if(phase==='outreach' && !inWindow(target,time))return false;
  const result=await db.prepare(`INSERT INTO ops_sessions(domain,phase)
    SELECT domain,? FROM ops_prospects WHERE domain=? AND cohort='us' AND status='ready' AND reply='none'
    AND (SELECT count(*) FROM ops_sessions)<8
    AND NOT EXISTS(SELECT 1 FROM ops_sessions WHERE ended IS NULL AND started>=unixepoch()-90)
    AND ${guardSQL} ON CONFLICT DO NOTHING RETURNING domain`)
    .bind(phase,target.domain,time.day).first();
  return !!result;
}

export async function claim(db,target,time){
  if(!inWindow(target,time))return false;
  const row=await db.prepare(`UPDATE ops_prospects SET day=?,status='unconfirmed',reason='claimed',updated=unixepoch()
    WHERE domain=? AND cohort='us' AND status='ready' AND reply='none'
      AND EXISTS(SELECT 1 FROM ops_sessions WHERE domain=? AND phase='outreach' AND ended IS NULL
        AND started>=unixepoch()-50)
      AND ${guardSQL} RETURNING domain`).bind(time.day,target.domain,target.domain,time.day).first();
  return !!row;
}

export async function record(db,target,phase,result){
  const stmts=[db.prepare(`UPDATE ops_sessions SET ended=unixepoch(),result=?
    WHERE domain=? AND phase=? AND ended IS NULL`).bind(result,target.domain,phase)];
  if(phase==='outreach' || result==='blocked'){
    // No fallback to another address, form or additional organization.
    stmts.push(db.prepare(`UPDATE ops_prospects SET status=CASE
      WHEN status='unconfirmed' AND ?='confirmed' THEN 'confirmed'
      WHEN status='unconfirmed' THEN 'unconfirmed' ELSE 'blocked' END,
      reason=?,updated=unixepoch() WHERE domain=? AND reply='none' AND
      (status='ready' OR (status='unconfirmed' AND reason='claimed'))`).bind(result,result,target.domain));
  }
  await db.batch(stmts);
}

export async function dispatch(env,now,quota,launch){
  const time=eastern(now);
  const phase='outreach';
  if(!targets.some(t=>inWindow(t,time)))return;
  const contact=identity(env);
  if(!contact || !capacity(quota) || await health(env.APP)!=='ok')return;
  const db=env.DB;
  const list=await db.prepare(`SELECT domain FROM ops_prospects WHERE cohort='us' AND status='ready' AND reply='none'
    AND domain NOT IN (SELECT domain FROM ops_sessions WHERE phase=?)`).bind(phase).all();
  const target=targets.find(t=>inWindow(t,time)&&list.results.some(r=>r.domain===t.domain));
  if(!target || !await reserve(db,target,time,phase))return;
  let browser, timer, result='failed',cancelled=false;
  try{
    const task=async()=>{
      browser=await launch(env.BROWSER,{keep_alive:10000,recording:false});
      if(cancelled){await browser.close();return 'timeout'}
      const context=await browser.newContext({serviceWorkers:'block'});
      const page=await context.newPage();
      await page.goto(target.url,{waitUntil:'domcontentloaded',timeout:18000});
      const authorize=async()=>!cancelled && await health(env.APP)==='ok' &&
        !cancelled && claim(db,target,eastern(Date.now()));
      return handleForm(page,target,contact,authorize,false);
    };
    const deadline=new Promise(resolve=>{
      timer=setTimeout(()=>{cancelled=true;resolve('timeout')},42000);
    });
    result=await Promise.race([task(),deadline]);
  }catch{result='failed'}
  finally{
    clearTimeout(timer);
    cancelled=true;
    if(browser)await browser.close().catch(()=>{});
    await record(db,target,phase,result);
  }
}
