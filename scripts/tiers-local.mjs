// Only exercise the isolated Wrangler dev Worker. The Stripe SDK signs
// simulated events locally. No payment page, API client or email is used.
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import Stripe from 'stripe';
import catalog from '../public/catalog.json' with {type:'json'};

const origin='http://127.0.0.1:8899';
const vars=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8')).vars;
const cases=[
  ['sheet7_v1','SHEET_',4900,7,[]],
  ['battery30_v1','BATTERY_',49000,30,['battery']],
  ['torque30_v1','TORQUE_',49000,30,['torque']],
  ['scout90_v1','',250000,90,['battery','torque']],
];
const random=()=>randomBytes(32).toString('hex');
const stripe=new Stripe(random());
const ids=catalog.rows.slice(0,3).map(r=>r.id);
let stage='local server';

function verify(value,step) {
  if(!value)throw Error(step);
}
async function api(path,body,expected=200,headers={}){
  const url=new URL('/api/'+path,origin);
  verify(url.origin===origin,'nonlocal target rejected');
  const response=await fetch(url,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{origin,'Content-Type':'application/json',...headers},
    body:body?JSON.stringify(body):undefined,
  });
  verify(response.status===expected,path+' returned HTTP '+response.status+' (expected '+expected+')');
  verify(response.headers.get('cache-control')==='no-store',path+' cache policy');
  return response.json().catch(()=>{throw Error('invalid local JSON')});
}
function emit(type,data,created){
  const event={object:'event',id:'evt_'+random(),type,livemode:true,created,data:{object:data}};
  const signature=stripe.webhooks.generateTestHeaderString({
    payload:JSON.stringify(event),secret:'whsec_localfixtureonly',
  });
  return api('stripe/webhook',event,200,{'Stripe-Signature':signature});
}
async function check([plan,prefix,amount,days,topics],offer){
  stage=plan;
  const entry=offer.plans?.[plan];
  verify(entry?.amount===amount && entry.days===days && !entry.available,'local offer mismatch');
  verify(vars[prefix+'LINK_ID'],'missing configured link');
  const key=random(), session='cs_live_'+random();
  const created=Math.floor(Date.now()/1000);
  const common={currency:'usd',livemode:true,payment_intent:'pi_'+random(),
    metadata:{service:'ipagent',offer:plan}};
  const paid={...common,object:'checkout.session',id:session,mode:'payment',
    status:'complete',payment_status:'paid',amount_total:amount,amount_subtotal:amount,
    payment_link:vars[prefix+'LINK_ID']};
  const refund={...common,object:'charge',id:'ch_'+random(),refunded:true,
    amount,amount_refunded:amount};
  const report=topic=>({key,topic,focus:'validation',priorities:[topic==='battery'?'defect':'torque']});
  // Verify a wrong amount cannot unlock a genuine session.
  await emit('checkout.session.completed',{...paid,amount_total:amount-1},created);
  await api('unlock',{key,session},202);
  await emit('checkout.session.completed',paid,created);
  try{
    const unlocked=await api('unlock',{key,session});
    verify(unlocked.ok && unlocked.plan===plan,'plan mismatch');
    await emit('checkout.session.async_payment_succeeded',paid,created+1);
    const access=await api('access',{key});
    verify(access.plan===plan && unlocked.expiresAt===access.expiresAt &&
      Date.parse(access.expiresAt)===(created+days*86400)*1000,'access term changed');
    await api('unlock',{key:random(),session},403);
    for(const topic of ['battery','torque']){
      const permitted=topics.includes(topic);
      const result=await api('report',report(topic),permitted?200:403);
      verify(permitted?result.topic===topic && result.items.length===5 && result.plan===plan:
        !result.items,'report scope mismatch');
    }
    if(topics.length)await api('sheet',{key,ids},403);
    else{
      verify((await api('sheet',{key})).unselected,'sheet was already locked');
      await api('sheet',{key,ids:[ids[0],ids[0],ids[1]]},400);
      const locked=await api('sheet',{key,ids});
      await api('sheet',{key,ids:[ids[0],ids[1],catalog.rows[3].id]},409);
      const same=await api('sheet',{key});
      verify(locked.orderId===same.orderId && same.items.length===3 &&
        same.items.every((r,i)=>r.id===ids[i]),'worksheet selection changed');
    }
  }finally{
    await emit('charge.refunded',refund,created);
  }
  await emit('checkout.session.completed',paid,created);
  await api('access',{key},403);
  if(topics.length)await api('report',report(topics[0]),403);
  else await api('sheet',{key},403);
  console.log(plan+' local HTTP checks passed.');
}
try{
  const offer=await api('offer');
  for(const row of cases)await check(row,offer);
  console.log('All four entitlements passed local signed payment, duplicate, scope and refund checks.');
}catch(error){
  // Never log a response body, session, key, payment ID or original stack.
  console.error('Local tier test failed at '+stage+'. '+(
    error.constructor===Error && /^[A-Za-z0-9 .()_-]{1,80}$/.test(error.message)?error.message:'Check local server.'));
  process.exitCode=1;
}
