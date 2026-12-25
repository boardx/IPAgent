import {contentReady} from './research/content.js';
import {sample,sampleBrief,catalogue,paidPack,sourceFor,website,price,product,configured} from './research/package.js';
const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const validKey=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const validSession=v=>typeof v==='string'&&/^cs_live_[a-zA-Z0-9]{20,220}$/.test(v);
const quoteId=v=>typeof v==='string'&&/^P199_[0-9a-f]{32}$/.test(v);
// The handoff token is neither a Stripe reference nor an order access key.
const quoteRef=async code=>'P199_'+(await digest('project-quote-v1|'+code)).slice(0,32);
const address=s=>typeof s==='string'&&s.length<=254&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s.trim())?s.trim():null;
const canSend=env=>!!env.EMAIL&&env.MAIL_DISABLED!=='true';
const iso=n=>new Date(n*1000).toISOString();
const now=()=>Math.floor(Date.now()/1000);
const active="state='paid' AND expires_at>unixepoch()";
const accessSQL=active+' AND (browser_hash=? OR id=(SELECT order_id FROM project_keys WHERE digest=?))';
const emailCode=(id,email)=>digest(id+'|'+email.trim().toLowerCase());

async function budget(db,kind,limit){
  return !!await db.prepare(`INSERT INTO project_limits(day,kind,used) VALUES(date('now'),?,1)
    ON CONFLICT(day,kind) DO UPDATE SET used=used+1 WHERE used<? RETURNING used`).bind(kind,limit).first();
}
export async function projectInfo(env,url){
  const db=env.DB;
  const probe=await db.prepare(`SELECT (SELECT count(*) FROM project_orders WHERE state='paid' AND generated_at IS NOT NULL) AS ready,
    (SELECT count(*) FROM project_quotes WHERE created>unixepoch()-86400) AS quotes`).first();
  if(!probe)throw Error('storage');
  return {...price,available:configured(env,url)&&await contentReady(env),topics:catalogue(),sample:sample()};
}

export async function projectAction(op,body,env,ctx,url,reply){
  const fail=status=>reply({ok:false},status);
  const db=env.DB;
  if(op==='quote'){
    if(body.consent!==true)return fail(400);
    // Never offer the identical published example for sale, even via a direct API request.
    if(Object.entries(sampleBrief).every(([k,v])=>body.brief?.[k]===v))return fail(400);
    const bundle=await paidPack(env,body.brief);
    if(!bundle)return fail(400);
    // A saved local demonstration cannot be sold after changing the release.
    if(env.RESEARCH_RELEASE==='demo')bundle.snapshot=JSON.stringify({...JSON.parse(bundle.snapshot),demo:true});
    if(!await budget(db,'quotes',150))return fail(429);
    const code=hex(crypto.getRandomValues(new Uint8Array(32)));
    const id=await quoteRef(code);
    const saved=await db.prepare('INSERT INTO project_quotes(id,source,snapshot) VALUES(?,?,?) RETURNING created')
      .bind(id,sourceFor(body.source),bundle.snapshot).first();
    return reply({quote:id,code,...price,available:configured(env,url)&&await contentReady(env),summary:bundle.summary,validUntil:iso(saved.created+7*86400)});
  }
  if(op==='resume'){
    if(!validKey(body.code))return fail(410);
    const id=await quoteRef(body.code);
    const row=await db.prepare(`SELECT created,snapshot FROM project_quotes
      WHERE id=? AND created>unixepoch()-604800 AND snapshot IS NOT NULL`).bind(id).first();
    if(!row)return fail(410);
    // Never send the question, excerpts or analysis to an unpaid visitor.
    const {brief,topic,demo}=JSON.parse(row.snapshot);
    const {priority,secondary,stage,market}=brief;
    return reply({quote:id,...price,available:!demo&&configured(env,url)&&await contentReady(env),summary:topic.title,
      validUntil:iso(row.created+7*86400),scope:{topic:topic.id,priority,secondary,stage,market,
        ids:topic.records.map(r=>r.id)}});
  }
  if(op==='buy'){
    if(!quoteId(body.quote)||body.agreed!==true)return fail(400);
    if(!configured(env,url)||!await contentReady(env))return fail(503);
    const open=await db.prepare(`UPDATE project_quotes SET started=coalesce(started,unixepoch())
      WHERE id=? AND created>unixepoch()-604800 AND snapshot IS NOT NULL
        AND coalesce(json_extract(snapshot,'$.demo'),0)=0 RETURNING id`).bind(body.quote).first();
    if(!open)return fail(410);
    const checkout=new URL(env.PROJECT_PAY_URL);
    checkout.searchParams.set('client_reference_id',open.id);
    return reply({url:checkout.href});
  }
  if(op==='recover'){
    // Generic response even for unknown or expired orders. Never disclose the
    // matching address or replace a working credential during a resend.
    if(typeof body.reference==='string'&&body.reference.length<60&&address(body.email))
      ctx.waitUntil(recover(env,body.reference.trim(),address(body.email)).catch(()=>{}));
    return reply({ok:true});
  }
  if(!validKey(body.key))return fail(403);
  const key=await digest(body.key);
  if(op==='unlock'){
    if(!validSession(body.session))return fail(400);
    const sid=await digest(body.session);
    const match=await db.prepare(`UPDATE project_orders SET browser_hash=? WHERE session_hash=? AND ${active}
      AND (browser_hash IS NULL OR browser_hash=?)
      AND NOT EXISTS(SELECT 1 FROM project_keys WHERE digest=?)
      AND NOT EXISTS(SELECT 1 FROM project_orders WHERE browser_hash=? AND session_hash<>?) RETURNING id`)
      .bind(key,sid,key,key,key,sid).first();
    if(match)return reply({ok:true});
    const saved=await db.prepare('SELECT id FROM project_orders WHERE session_hash=?').bind(sid).first();
    return saved?fail(403):reply({waiting:true},202);
  }
  if(op==='select'){
    if(body.consent!==true)return fail(400);
    const order=await db.prepare(`SELECT id,generated_at FROM project_orders WHERE ${accessSQL}`).bind(key,key).first();
    if(!order)return fail(403);
    if(order.generated_at)return fail(409);
    if(env.RESEARCH_RELEASE==='demo')return fail(503);
    const bundle=await paidPack(env,body.brief);
    if(!bundle)return fail(400);
    const saved=await db.prepare(`UPDATE project_orders SET snapshot=?,generated_at=unixepoch()
      WHERE id=? AND snapshot IS NULL AND generated_at IS NULL AND ${active} RETURNING id`)
      .bind(bundle.snapshot,order.id).first();
    return saved?reply({ok:true}):fail(409);
  }
  if(op!=='access')return fail(404);
  const row=await db.prepare(`SELECT id,quote_id,expires_at,generated_at,opened_at,snapshot FROM project_orders WHERE ${accessSQL}`)
    .bind(key,key).first();
  if(!row)return fail(403);
  const result={orderId:row.id,expiresAt:iso(row.expires_at),quote:row.quote_id};
  if(!row.snapshot)return reply({...result,unselected:true});
  const report=JSON.parse(row.snapshot);
  if(!row.opened_at)await db.prepare(`UPDATE project_orders SET opened_at=unixepoch() WHERE id=? AND opened_at IS NULL AND ${active}`).bind(row.id).run();
  return reply({...result,generatedAt:iso(row.generated_at),report:{...report,...result,generatedAt:iso(row.generated_at)}});
}

async function sendAccess(env,row,to,recovery=false){
  const raw=hex(crypto.getRandomValues(new Uint8Array(32)));
  const token=await digest(raw);
  const inserted=await env.DB.prepare(`INSERT INTO project_keys(digest,order_id)
    SELECT ?,id FROM project_orders WHERE id=? AND ${active} RETURNING order_id`).bind(token,row.id).first();
  if(!inserted)return false;
  const link=website+'/project/#access='+raw;
  const expires=iso(row.expires_at).slice(0,16).replace('T',' ')+' UTC';
  const heading=row.generated_at?'Your research pack is ready. / 研究包已生成。':'Choose your project to generate your pack. / 请选择一个项目生成报告。';
  const text=`BoardX · IPAgent · USD 199
Order / 订单 ${row.id}
${heading}
${link}

Private access until / 专属访问有效至 ${expires}
Anyone with this link can access your purchase. Keep it private and download your copy before expiry.
请勿分享此访问链接。请在到期前下载副本。

For self-service recovery use your order number and checkout email.
自助找回请使用订单号与付款邮箱。
${website}/project/#recover

Help / 帮助  support@boardx.us`;
  try{
    const receipt=await env.EMAIL.send({to,from:{name:'IPAgent by BoardX',email:'orders@mail.ipagent.boardx.us'},
      replyTo:'support@boardx.us',subject:recovery?'IPAgent · Your requested access link / 自助找回':'IPAgent · Patent research pack / 单项目专利研究包',text});
    return !!receipt?.messageId;
  }catch{return false}
}

async function recover(env,reference,to){
  if(!canSend(env)||!(quoteId(reference)||/^[a-f0-9-]{36}$/.test(reference)))return;
  const db=env.DB;
  const order=await db.prepare(`SELECT id FROM project_orders WHERE (id=? OR quote_id=?) AND ${active}`)
    .bind(reference,reference).first();
  if(!order)return;
  const row=await db.prepare(`UPDATE project_orders SET recovered_at=unixepoch(),recovery_day=date('now'),
      recoveries=CASE WHEN recovery_day=date('now') THEN recoveries+1 ELSE 1 END
    WHERE id=? AND email_digest=? AND ${active}
      AND (recovered_at IS NULL OR recovered_at<=unixepoch()-600)
      AND (recovery_day IS NULL OR recovery_day<>date('now') OR recoveries<3)
    RETURNING id,expires_at,generated_at,recovered_at`).bind(order.id,await emailCode(order.id,to)).first();
  if(!row)return;
  let accepted=false;
  try{
    if(await budget(db,'resends',10))accepted=await sendAccess(env,row,to,true);
  }finally{
    if(!accepted){
      // Keep the cooldown and global attempt bound, but restore the buyer's
      // per-order allowance and surface the failure without recording an address.
      await db.batch([
        db.prepare('UPDATE project_orders SET recoveries=max(0,recoveries-1) WHERE id=? AND recovered_at=?')
          .bind(row.id,row.recovered_at),
        db.prepare(`INSERT INTO project_limits(day,kind,used) VALUES(date('now'),'recovery_failure',1)
          ON CONFLICT(day,kind) DO UPDATE SET used=used+1`)
      ]);
    }
  }
}

async function deliver(env,id){
  if(!canSend(env))return;
  const db=env.DB;
  const row=await db.prepare(`UPDATE project_orders SET mail_state='sending',attempts=attempts+1,retry_at=unixepoch()+300
    WHERE id=? AND ${active} AND destination IS NOT NULL AND mail_state IN ('pending','sending')
    AND retry_at<=unixepoch() AND paid_at>unixepoch()-259200 RETURNING id,destination,expires_at,generated_at,attempts`).bind(id).first();
  if(!row)return;
  const accepted=await budget(db,'transactional',40)&&await sendAccess(env,row,row.destination);
  if(accepted)await db.prepare(`UPDATE project_orders SET mail_state='sent',sent_at=unixepoch(),destination=NULL
    WHERE id=? AND attempts=? AND mail_state='sending'`).bind(row.id,row.attempts).run();
  else await db.prepare(`UPDATE project_orders SET mail_state='pending',retry_at=unixepoch()+?
    WHERE id=? AND attempts=? AND mail_state='sending'`).bind(Math.min(21600,300*2**Math.min(row.attempts,6)),row.id,row.attempts).run();
}

export async function maintainProjects(env,ms=Date.now()){
  const db=env.DB;
  const due=await db.prepare(`SELECT id FROM project_orders WHERE state='paid' AND mail_state IN ('pending','sending')
    AND retry_at<=unixepoch() AND destination IS NOT NULL AND paid_at>unixepoch()-259200
    AND expires_at>unixepoch() ORDER BY retry_at LIMIT 4`).all();
  for(const {id} of due.results)await deliver(env,id);
  if(new Date(ms).getUTCMinutes()>=5)return;
  await db.batch([
    db.prepare("UPDATE project_orders SET destination=NULL,mail_state='failed' WHERE destination IS NOT NULL AND paid_at<=unixepoch()-259200"),
    db.prepare("DELETE FROM project_keys WHERE order_id IN (SELECT id FROM project_orders WHERE expires_at<=unixepoch() OR state='refunded')"),
    db.prepare(`UPDATE project_orders SET snapshot=NULL,browser_hash=NULL,email_digest=NULL,destination=NULL
      WHERE expires_at<=unixepoch() AND (snapshot IS NOT NULL OR browser_hash IS NOT NULL OR email_digest IS NOT NULL OR destination IS NOT NULL)`),
    db.prepare(`DELETE FROM project_quotes WHERE created<=unixepoch()-864000 OR (started IS NULL AND created<=unixepoch()-604800)`),
    db.prepare("DELETE FROM project_holds WHERE changed>0 AND changed<unixepoch()-10368000 AND payment_hash NOT IN (SELECT payment_hash FROM project_orders)"),
    db.prepare("DELETE FROM project_limits WHERE day<date('now','-35 days')"),
  ]);
}

// Called only after signature, livemode and payment-intent validation in commerce.js.
// Returns null for unrelated events so the original four offers continue independently.
export async function projectHook(event,d,payment,created,env,ctx,reply){
  const paid=['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type);
  const refund=event.type==='charge.refunded'&&d.object==='charge';
  const closed=event.type==='charge.dispute.closed';
  const dispute=(event.type==='charge.dispute.created'||closed)&&d.object==='dispute';
  const ours=d.metadata?.service==='ipagent'&&d.metadata?.offer===product;
  const ok=()=>reply({received:true});
  const db=env.DB;
  if(paid){
    if(!ours&&(!env.PROJECT_LINK_ID||d.payment_link!==env.PROJECT_LINK_ID))return null;
    if(d.object!=='checkout.session'||d.mode!=='payment'||!validSession(d.id)||d.status!=='complete'||
      d.payment_status!=='paid')return ok();
    if(!ours||!env.PROJECT_LINK_ID||d.payment_link!==env.PROJECT_LINK_ID||d.currency!=='usd'||
      d.amount_total!==price.amount||d.amount_subtotal!==price.amount){
      await budget(db,'mismatch',1000);
      return reply({ok:false},503);
    }
    const reference=quoteId(d.client_reference_id)?d.client_reference_id:null;
    const id=crypto.randomUUID(),sid=await digest(d.id);
    const to=address(d.customer_details?.email||d.customer_email);
    const target=canSend(env)&&created>now()-259200?to:null;
    // Bind one immutable quote to the first paid order only. A second genuine
    // payment or a missing client reference receives a fresh unallocated project.
    const [insert]=await db.batch([
      db.prepare(`INSERT INTO project_orders(id,session_hash,payment_hash,quote_id,source,amount_cents,state,paid_at,expires_at,
        generated_at,snapshot,email_digest,destination,mail_state,refunded_cents)
        SELECT ?,?,?,q.id,coalesce(q.source,'direct'),19900,CASE WHEN h.disputed=1 THEN 'disputed' ELSE 'paid' END,?,?,
          CASE WHEN q.snapshot IS NOT NULL THEN ? ELSE NULL END,q.snapshot,?,?,?,coalesce(h.refunded,0)
        FROM (SELECT 1) AS seed
        LEFT JOIN project_holds h ON h.payment_hash=?
        LEFT JOIN project_quotes q ON q.id=? AND q.started IS NOT NULL AND q.snapshot IS NOT NULL
        WHERE coalesce(h.refunded,0)<19900
        ON CONFLICT DO NOTHING RETURNING id,state`)
        .bind(id,sid,payment,created,created+30*86400,created,to?await emailCode(id,to):null,target,
          target?'pending':'failed',payment,reference),
      db.prepare(`UPDATE project_quotes SET snapshot=NULL WHERE id=? AND EXISTS
        (SELECT 1 FROM project_orders WHERE id=? AND quote_id=project_quotes.id)`).bind(reference,id)
    ]);
    if(insert.results?.[0]?.state==='paid'&&target)ctx.waitUntil(deliver(env,id));
    return ok();
  }
  if(!refund&&!dispute)return null;
  // An early dispute can lack metadata. Hold a matching amount without claiming
  // unrelated Stripe events or exposing another product's order.
  if(!ours){
    if(d.currency!=='usd'||(d.metadata?.service==='ipagent'&&d.metadata?.offer))return null;
    if(await db.prepare('SELECT id FROM orders WHERE payment_hash=?').bind(payment).first())return null;
    if(d.amount!==price.amount&&!await db.prepare('SELECT id FROM project_orders WHERE payment_hash=?').bind(payment).first())return null;
  }
  const partial=Number.isInteger(d.amount_refunded)?Math.min(price.amount,Math.max(0,d.amount_refunded)):0;
  const amount=refund?(d.refunded===true?price.amount:partial):0;
  const frozen=dispute&&!(closed&&['won','warning_closed'].includes(d.status));
  const hold=refund?db.prepare(`INSERT INTO project_holds(payment_hash,refunded,changed) VALUES(?,?,?)
      ON CONFLICT(payment_hash) DO UPDATE SET refunded=max(refunded,excluded.refunded)`).bind(payment,amount,amount===19900?created:0)
    :db.prepare(`INSERT INTO project_holds(payment_hash,disputed,changed,terminal) VALUES(?,?,?,?)
      ON CONFLICT(payment_hash) DO UPDATE SET disputed=excluded.disputed,changed=excluded.changed,terminal=excluded.terminal
      WHERE excluded.changed>changed OR (excluded.changed=changed AND excluded.terminal>=terminal)`)
      .bind(payment,Number(frozen),created,Number(closed));
  await db.batch([
    hold,
    db.prepare(`UPDATE project_orders SET state=(SELECT CASE WHEN refunded>=19900 THEN 'refunded'
      WHEN disputed=1 THEN 'disputed' ELSE 'paid' END FROM project_holds WHERE payment_hash=?),
      refunded_cents=(SELECT refunded FROM project_holds WHERE payment_hash=?) WHERE payment_hash=?`).bind(payment,payment,payment),
    db.prepare(`UPDATE project_orders SET destination=NULL,browser_hash=NULL,email_digest=NULL,snapshot=NULL,mail_state='stopped'
      WHERE payment_hash=? AND state='refunded'`).bind(payment),
    db.prepare(`DELETE FROM project_keys WHERE order_id IN(SELECT id FROM project_orders WHERE payment_hash=? AND state='refunded')`).bind(payment)
  ]);
  return ok();
}
