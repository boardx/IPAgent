import Stripe from 'stripe';
import {projectHook} from './project.js';
import {configured as projectReady} from './research/package.js';
import {campaigns} from './campaigns.js';
import {loadContent,contentReady} from './research/content.js';
import evidence from './evidence.json' with {type:'json'};
import references from './references.json' with {type:'json'};
import snapshot from './excerpts.json' with {type:'json'};
import {defaultPlan,plans,knownPlan,pricePoints,paymentLink,checkoutPlan} from './plans.js';

const website = 'https://ipagent.boardx.workers.dev';
const choices = {
  battery:['ultrasonic','defect','state of health','thermal runaway','calorimeter','charge','inspection'],
  torque:['torque','optical','position','velocity','actuator','force','robotic'],
};
const iso = seconds => new Date(seconds*1000).toISOString();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
export const hash = async text => hex(new Uint8Array(
  await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
const validKey = key => typeof key==='string' && /^[0-9a-f]{64}$/.test(key);
const canMail = env => !!env.EMAIL && env.MAIL_DISABLED!=='true';
const validSession = id => typeof id==='string' && /^cs_live_[A-Za-z0-9]{20,220}$/.test(id);
const ours = data => data.metadata?.service==='ipagent' && knownPlan(data.metadata.offer);
const paid = type => ['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(type);

export async function count(db,name) {
  await db.prepare(`INSERT INTO events(day,event,total) VALUES(date('now'),?,1)
    ON CONFLICT(day,event) DO UPDATE SET total=total+1`).bind(name).run();
}

function profile(row,priorities=[]) {
  const excerpt=snapshot.excerpts[row.id];
  const found = p => excerpt.toLowerCase().includes(p);
  return {patents:[],pending:false,...references[row.id],...row,excerpt,
    matched:priorities.filter(found),missing:priorities.filter(p=>!found(p))};
}

async function reportCards(env,topic) {
  if(env.RESEARCH_RELEASE==='demo')throw Error('Private edition required');
  const cards=await loadContent(env,'legacy:'+topic);
  if(cards.length!==evidence[topic].length || cards.some((r,i)=>r.id!==evidence[topic][i].id))
    throw Error('Report catalogue mismatch');
  return cards;
}

async function ready(env,url) {
  if(new URL(url).origin!==website || !env.STRIPE_WEBHOOK_SECRET || !env.EMAIL) return false;
  // Refuse fresh checkouts when storage or the daily monitoring service isn't ready.
  const status=await env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM syncs WHERE failure IS NULL AND checked>=datetime('now','-36 hours')) AS recent,
    (SELECT coalesce(source,plan,amount_cents,sheet_snapshot) FROM orders LIMIT 1) AS schema_probe`).first();
  return status.recent===24 && await contentReady(env);
}

export async function offer(env,url) {
  const open=await ready(env,url);
  const options=Object.fromEntries(Object.entries(plans).map(([id,{amount,days}])=>
    [id,{amount,days,available:open && paymentLink(env,id).configured}]));
  return {available:options[defaultPlan].available,plans:options,emailDelivery:canMail(env),
    ...(env.PROJECT_OPEN==='yes'?{projectAvailable:projectReady(env,url)&&await contentReady(env)}:{}),
    previews:Object.fromEntries(Object.entries(evidence).map(([topic,rows])=>[topic,profile(rows[0])])),
    checked:evidence.battery[0].checked};
}

const activeOrder="(key_hash=? OR mail_hash=?) AND state='paid' AND expires_at>unixepoch()";
const entitlement=order=>({plan:order.plan,expiresAt:iso(order.expires_at)});

async function worksheet(ids,digest,env,ctx,reply) {
  const fail=status=>reply({ok:false},status);
  const scope=activeOrder+" AND plan='sheet7_v1'";
  const fields='id,expires_at,sheet_snapshot';
  let order=await env.DB.prepare(`SELECT ${fields} FROM orders WHERE ${scope}`)
    .bind(digest,digest).first();
  if(!order)return fail(403);
  if(ids!==undefined && (!Array.isArray(ids) || ids.length!==3 || new Set(ids).size!==3 ||
    !ids.every(id=>typeof id==='string' && /^[A-Z0-9-]{3,64}$/.test(id))))return fail(400);
  if(ids!==undefined && !order.sheet_snapshot){
    // Resolve only the authenticated first selection against the matching
    // deployment's static snapshot. Reopening an order never depends on it.
    const asset=await env.ASSETS.fetch(new Request(website+'/catalog.json'));
    if(!asset.ok)return fail(503);
    const catalog=await asset.json();
    const publicCatalog=new Map(catalog.rows.map(r=>[r.id,r]));
    if(!ids.every(id=>publicCatalog.has(id)))return fail(400);
    const items=ids.map(code=>{
      const {id,title,summary,category,center}=publicCatalog.get(code);
      return {id,title,summary,category,center};
    });
    // An atomic first write locks one worksheet across both access methods.
    // Returning the saved snapshot lets a lost response be retried safely.
    order=await env.DB.prepare(`UPDATE orders SET sheet_snapshot=?,opened_at=unixepoch()
      WHERE ${scope} AND sheet_snapshot IS NULL RETURNING ${fields}`)
      .bind(JSON.stringify({items,checked:catalog.checked}),digest,digest).first();
  }
  if(!order)order=await env.DB.prepare(`SELECT ${fields} FROM orders WHERE ${scope}`)
    .bind(digest,digest).first();
  if(!order)return fail(403);
  if(!order.sheet_snapshot)return reply({unselected:true});
  const {items,checked}=JSON.parse(order.sheet_snapshot);
  if(ids && items.some((row,i)=>row.id!==ids[i]))return fail(409);
  ctx.waitUntil(count(env.DB,'sheet_open').catch(()=>{}));
  return reply({items,checked,orderId:order.id,expiresAt:iso(order.expires_at),
    generatedAt:new Date().toISOString()});
}

export async function action(path,body,env,ctx,url,reply) {
  const fail=status=>reply({ok:false},status);
  if(path==='/api/buy') {
    const id=body.plan===undefined?defaultPlan:body.plan;
    if(body.agreed!==true || !knownPlan(id)) return fail(400);
    const link=paymentLink(env,id);
    if(!link.configured || !await ready(env,url)) return fail(503);
    // Verify each purchased report before redirecting to checkout.
    await Promise.all(plans[id].topics.map(topic=>reportCards(env,topic)));
    await count(env.DB,'buy_start');
    ctx.waitUntil(count(env.DB,'buy_'+id).catch(()=>{}));
    const checkout=new URL(link.url);
    if(campaigns.includes(body.source)) checkout.searchParams.set('client_reference_id',body.source);
    return reply({url:checkout.href});
  }
  if(!validKey(body.key)) return fail(path==='/api/access'?403:400);
  const digest=await hash(body.key);
  if(path==='/api/unlock') {
    if(!validSession(body.session)) return fail(400);
    const session=await hash(body.session);
    const claimed=await env.DB.prepare(`UPDATE orders SET key_hash=? WHERE session_hash=?
      AND state='paid' AND expires_at>unixepoch() AND (key_hash IS NULL OR key_hash=?)
      AND NOT EXISTS(SELECT 1 FROM orders WHERE (key_hash=? OR mail_hash=?) AND session_hash<>?)
      RETURNING plan,expires_at`).bind(digest,session,digest,digest,digest,session).first();
    if(claimed) return reply({ok:true,...entitlement(claimed)});
    const known=await env.DB.prepare('SELECT id FROM orders WHERE session_hash=?').bind(session).first();
    return known ? fail(403) : reply({waiting:true},202);
  }
  if(path==='/api/access') {
    const order=await env.DB.prepare(`SELECT plan,expires_at FROM orders WHERE ${activeOrder}`)
      .bind(digest,digest).first();
    return order?reply(entitlement(order)):fail(403);
  }
  if(path==='/api/sheet')return worksheet(body.ids,digest,env,ctx,reply);
  if(path!=='/api/report')return fail(404);
  const {topic,priorities,focus}=body;
  if(typeof topic!=='string' || !Object.hasOwn(choices,topic) ||
    !['feasibility','validation','licensing'].includes(focus) ||
    !Array.isArray(priorities) || priorities.length<1 || priorities.length>7 ||
    new Set(priorities).size!==priorities.length || !priorities.every(p=>choices[topic].includes(p))) return fail(400);
  const order=await env.DB.prepare(`SELECT id,plan,paid_at,expires_at,opened_at FROM orders
    WHERE ${activeOrder}`)
    .bind(digest,digest).first();
  if(!order || !plans[order.plan].topics.includes(topic)) return fail(403);
  // Load private analysis only after verifying the order and its topic entitlement.
  const cards=await reportCards(env,topic);
  const items=cards.map(r=>profile(r,priorities));
  const rank={direct:0,adjacent:1,control:2};
  items.sort((a,b)=>rank[a.role]-rank[b.role] || b.matched.length-a.matched.length);
  const [monitor,changes]=await Promise.all([
    env.DB.prepare(`SELECT min(checked) AS oldest,
      count(CASE WHEN failure IS NULL AND checked>=datetime('now','-36 hours') THEN 1 END) AS recent FROM syncs`).first(),
    env.DB.prepare(`SELECT tech_id AS id,title,action,observed FROM observations
      WHERE observed>=datetime(?,'unixepoch') AND (tech_id IN (SELECT value FROM json_each(?))
        OR title LIKE ? OR title LIKE ? OR title LIKE ?)
      ORDER BY seq DESC LIMIT 100`).bind(order.paid_at,JSON.stringify(items.map(i=>i.id)),
        ...(topic==='battery'?['%batter%','%lithium%','%calorimet%']:['%torque%','%robot%','%actuator%'])).all()
  ]);
  if(!order.opened_at) await env.DB.prepare(`UPDATE orders SET opened_at=unixepoch()
    WHERE id=? AND opened_at IS NULL`).bind(order.id).run();
  ctx.waitUntil(count(env.DB,'report_open').catch(()=>{}));
  return reply({orderId:order.id,plan:order.plan,topic,priorities,focus,items,checked:snapshot.checked,
    generatedAt:new Date().toISOString(),expiresAt:iso(order.expires_at),changes:changes.results,
    monitorChecked:monitor.oldest,monitorStale:monitor.recent!==24});
}

// Claim one pending delivery atomically. The short lease permits recovery after a Worker crash.
// Keep browser access independent of delivery, and erase the destination after acceptance.
async function deliver(env,id) {
  if(!canMail(env)) return;
  const key=hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest=await hash(key);
  const row=await env.DB.prepare(`UPDATE orders SET mail_state='sending',mail_hash=?,
    attempts=attempts+1,retry_at=unixepoch()+300 WHERE id=? AND state='paid'
    AND mail_state IN ('pending','sending') AND buyer_email IS NOT NULL
    AND retry_at<=unixepoch() AND paid_at>unixepoch()-259200 AND expires_at>unixepoch()
    RETURNING id,expires_at,buyer_email,attempts,plan,amount_cents`).bind(digest,id).first();
  if(!row) return;
  const url=website+'/research#access='+key;
  const until=iso(row.expires_at).slice(0,16).replace('T',' ')+' UTC';
  const plan=plans[row.plan];
  const amount=(row.amount_cents/100).toLocaleString('en-US');
  const sheet=row.plan==='sheet7_v1';
  try {
    const result=await env.EMAIL.send({
      from:{email:'orders@mail.ipagent.boardx.us',name:'IPAgent by BoardX'},
      replyTo:'support@boardx.us',to:row.buyer_email,
      subject:sheet?'Your IPAgent worksheet is ready · 工作表已开通':'IPAgent research access · 调研报告已开通',
      text:`BoardX · IPAgent · USD ${amount} · ${row.id}

Payment confirmed. ${plan.en}. Access ends ${until}. ${sheet?'Choose three entries carefully. Your selection locks when you confirm it. ':''}Keep this link private. Anyone with it can access your purchase.

付款已确认。${plan.zh}，有效至 ${until}。${sheet?'三项技术确认后无法更换。':''}请妥善保存此专属链接，持有链接即可访问。

${url}

Help / 帮助  support@boardx.us`,
    });
    if(!result?.messageId) throw Error('not_accepted');
  } catch {
    const delay=Math.min(21600,300*2**Math.min(row.attempts-1,7));
    await env.DB.prepare(`UPDATE orders SET mail_state='pending',retry_at=unixepoch()+?
      WHERE id=? AND mail_hash=? AND mail_state='sending' AND state='paid'`).bind(delay,id,digest).run();
    return;
  }
  await env.DB.prepare(`UPDATE orders SET mail_state='sent',sent_at=unixepoch(),buyer_email=NULL
    WHERE id=? AND mail_hash=?`).bind(id,digest).run();
}

export async function retryDeliveries(env) {
  await env.DB.prepare(`UPDATE orders SET buyer_email=NULL,mail_state='failed'
    WHERE buyer_email IS NOT NULL AND paid_at<=unixepoch()-259200`).run();
  if(!canMail(env)) return;
  const due=await env.DB.prepare(`SELECT id FROM orders WHERE state='paid' AND
    mail_state IN ('pending','sending') AND retry_at<=unixepoch() ORDER BY retry_at LIMIT 5`).all();
  for(const row of due.results) await deliver(env,row.id);
}

// Full refunds dominate disputes. A dispute closure wins over an out-of-order opening.
// Only retain early refund holds for our product. Disputes need not carry charge metadata.
async function reversal(env,event,data,payment,created) {
  const refund=event.type==='charge.refunded' && data.object==='charge' && data.refunded===true;
  const closed=event.type==='charge.dispute.closed';
  if(!refund && (!(event.type==='charge.dispute.created'||closed) || data.object!=='dispute')) return;
  const state=refund?'refunded':closed && ['won','warning_closed'].includes(data.status)?'cleared':'disputed';
  const db=env.DB;
  if(!ours(data) && !(await db.prepare('SELECT id FROM orders WHERE payment_hash=?').bind(payment).first())) {
    if(refund || !pricePoints.has(data.amount) || data.currency!=='usd') return;
  }
  const hold='(SELECT state FROM payment_holds WHERE payment_hash=orders.payment_hash)';
  await db.batch([
    db.prepare(`INSERT INTO payment_holds(payment_hash,state,changed_at,terminal) VALUES(?,?,?,?)
      ON CONFLICT(payment_hash) DO UPDATE SET state=excluded.state, changed_at=excluded.changed_at,
      terminal=excluded.terminal WHERE payment_holds.state!='refunded' AND
      (excluded.state='refunded' OR excluded.changed_at>payment_holds.changed_at OR
       (excluded.changed_at=payment_holds.changed_at AND excluded.terminal>=payment_holds.terminal))`)
      .bind(payment,state,created,Number(refund||closed)),
    db.prepare(`UPDATE orders SET state=CASE ${hold} WHEN 'cleared' THEN 'paid' ELSE ${hold} END
      WHERE payment_hash=?`).bind(payment),
    db.prepare(`UPDATE orders SET buyer_email=NULL,sheet_snapshot=NULL,
      mail_state=CASE WHEN mail_state='sent' THEN 'sent' ELSE 'stopped' END
      WHERE payment_hash=? AND state='refunded'`).bind(payment),
  ]);
}

export async function webhook(request,env,ctx,reply) {
  const ok=()=>reply({received:true});
  const sig=request.headers.get('stripe-signature');
  if(!sig || Number(request.headers.get('content-length'))>256000) return reply({ok:false},400);
  if(!env.STRIPE_WEBHOOK_SECRET) return reply({ok:false},503);
  let event;
  try {
    const payload=await request.text();
    if(payload.length>256000) return reply({ok:false},413);
    event=await Stripe.webhooks.constructEventAsync(payload,sig,env.STRIPE_WEBHOOK_SECRET,
      300,Stripe.createSubtleCryptoProvider());
  } catch {return reply({ok:false},400);}
  const data=event?.data?.object;
  if(event?.object!=='event' || event.livemode!==true || data?.livemode!==true ||
      typeof data.payment_intent!=='string' || !/^pi_[A-Za-z0-9]+$/.test(data.payment_intent)) return ok();
  const payment=await hash(data.payment_intent);
  const now=Math.floor(Date.now()/1000);
  const created=Number.isSafeInteger(event.created)?Math.min(event.created,now):now;
  const project=await projectHook(event,data,payment,created,env,ctx,reply);
  if(project)return project;
  if(!paid(event.type)) {
    await reversal(env,event,data,payment,created);
    return ok();
  }
  if(data.object!=='checkout.session' || !validSession(data.id) || data.mode!=='payment' ||
      data.status!=='complete' || data.payment_status!=='paid' || !ours(data))
    return ok();
  // Missing link configuration is recoverable. Ask Stripe to retry a genuine
  // webhook for a known offer instead of silently dropping a paid order.
  if(!env[plans[data.metadata.offer].prefix+'LINK_ID']) return reply({ok:false},503);
  const idPlan=checkoutPlan(env,data);
  if(!idPlan)return ok();
  const plan=plans[idPlan];
  const address=data.customer_details?.email || data.customer_email;
  const email=canMail(env) && typeof address==='string' && address.length<=254 &&
    /^[^\s@<>,;]+@[^\s@<>,;]+$/.test(address) && created>now-259200 ? address : null;
  const id=crypto.randomUUID();
  const row=await env.DB.prepare(`INSERT INTO orders(id,session_hash,payment_hash,state,paid_at,
    expires_at,buyer_email,mail_state,source,plan,amount_cents)
    SELECT ?,?,?,coalesce((SELECT state FROM payment_holds WHERE payment_hash=? AND state='disputed'),'paid'),
    ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM payment_holds WHERE payment_hash=? AND state='refunded')
    ON CONFLICT DO NOTHING RETURNING id,state`)
    .bind(id,await hash(data.id),payment,payment,created,created+plan.days*86400,email,
      email?'pending':canMail(env)?'failed':'stopped',
      campaigns.includes(data.client_reference_id)?data.client_reference_id:null,idPlan,plan.amount,payment).first();
  if(row?.state==='paid' && email) ctx.waitUntil(deliver(env,row.id));
  return ok();
}
