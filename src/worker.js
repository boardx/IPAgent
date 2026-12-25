import {action, count, hash, offer, retryDeliveries, webhook} from './commerce.js';
import { refresh, terms } from './nasa.js';
import {daily} from './daily.js';
import {projectAction,projectInfo,maintainProjects} from './project.js';
import { campaigns,fitEvents,journeyEvents } from './campaigns.js';

const events = new Set(['search','no_result','save','watch','export','pilot_open','research_view','brief_click',
  ...fitEvents,...journeyEvents,...campaigns.flatMap(slug=>['case_'+slug,'note_'+slug])]);
const response = (data, status=200, seconds=0) => new Response(
  typeof data === 'string' ? data : JSON.stringify(data),
  {status, headers:{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control': seconds ? 'public, max-age='+seconds : 'no-store',
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
  }});
const bad = status => response({ok:false},status);
export async function readStatus(db) {
  return db.prepare(`SELECT (SELECT count(*) FROM catalog) AS records, COUNT(checked) AS feeds,
    sum(CASE WHEN failure IS NOT NULL THEN 1 ELSE 0 END) AS failures,
    min(checked) AS oldest, max(checked) AS latest, max(attempted) AS lastScheduled,
    count(CASE WHEN checked >= datetime('now','-36 hours') THEN 1 END) AS recent
    FROM syncs`).first();
}
async function directory(env,ctx,req) {
  const key=new Request(new URL('/api/catalog?schema=2',req.url));
  const cache=globalThis.caches?.default;
  const cached = await cache?.match(key);
  if (cached) return cached;
  const status = await readStatus(env.DB);
  if (!status.records || status.feeds !== terms.length) return bad(503);
  const {results}=await env.DB.prepare('SELECT doc FROM catalog ORDER BY id').all();
  const {results:changes}=await env.DB.prepare(`SELECT seq,tech_id AS id,title,action,observed FROM observations
    WHERE observed >= datetime('now','-7 days') ORDER BY seq DESC LIMIT 100`).all();
  const output=response(`{"changes":${JSON.stringify(changes)},"checked":${JSON.stringify(status.oldest)},"failures":${status.failures},"rows":[${results.map(r=>r.doc).join(',')}]}`,200,900);
  if (cache) ctx.waitUntil(cache.put(key, output.clone()));
  return output;
}
async function submit(request, env, path, ctx) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return bad(403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return bad(415);
  const project=path.startsWith('/api/project/');
  const max=['/api/project/quote','/api/project/select'].includes(path)?65536:1024;
  if (!request.headers.has('Content-Length') || !(Number(request.headers.get('Content-Length')) <= max)) return bad(413);
  const metric=path==='/api/event';
  const limiter=(metric || ['/api/unlock','/api/report','/api/access','/api/sheet','/api/project/unlock','/api/project/access'].includes(path)) ? env.METRIC_LIMIT : env.FORM_LIMIT;
  if (!(await limiter.limit({key:path+'|'+(request.headers.get('cf-connecting-ip') || 'unknown')})).success) return bad(429);
  const body=await request.json().catch(()=>null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad(400);
  if(project)return projectAction(path.slice('/api/project/'.length),body,env,ctx,request.url,response);
  if(metric) {
    if (!events.has(body.event)) return bad(400);
    await count(env.DB,body.event);
    return response({ok:true});
  }
  if (request.method==='DELETE') {
    if (typeof body.token!=='string'||!/^([a-f0-9-]{36})$/.test(body.token)) return bad(400);
    await env.DB.prepare('DELETE FROM pilots WHERE token_hash=?').bind(await hash(body.token)).run();
    return response({ok:true});
  }
  return action(path,body,env,ctx,request.url,response);
}

export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname;
    try {
      if(path==='/daily'||path.startsWith('/daily/'))return await daily(request,env,ctx);
      if (path==='/api/health' && request.method==='GET') {
        const status=await readStatus(env.DB);
        const ok=status.recent===terms.length && status.records>0 && status.failures===0;
        return response({ok,...status,expected:terms.length}, ok ? 200 : 503);
      }
      if (path==='/api/catalog' && request.method==='GET') return await directory(env,ctx,request);
      if (path==='/api/stripe/webhook') {
        if(request.method!=='POST') return bad(405);
        return await webhook(request,env,ctx,response);
      }
      if (path==='/api/offer' && request.method==='GET') return response(await offer(env,request.url));
      if(path==='/api/project' && request.method==='GET')return response(await projectInfo(env,request.url));
      if(/^\/api\/project\/(quote|resume|buy|select|access|unlock|recover)$/.test(path)){
        if(request.method!=='POST')return bad(405);
        return await submit(request,env,path,ctx);
      }
      if (path==='/api/pilot' && request.method==='POST') return bad(410);
      if (['/api/pilot','/api/event','/api/buy','/api/unlock','/api/report','/api/access','/api/sheet'].includes(path)) {
        if(request.method!=='POST' && !(path==='/api/pilot' && request.method==='DELETE')) return bad(405);
        return await submit(request,env,path,ctx);
      }
      return bad(404);
    } catch {return bad(503);}
  },
  async scheduled(controller,env,ctx) {
    // The catalog and the order queue must progress independently.
    if(env.STRIPE_WEBHOOK_SECRET) {
      const job=retryDeliveries(env);
      if(ctx?.waitUntil) ctx.waitUntil(job);
      else await job;
    }
    const maintenance=maintainProjects(env,controller.scheduledTime);
    if(ctx?.waitUntil)ctx.waitUntil(maintenance);
    else await maintenance;
    const term=terms[new Date(controller.scheduledTime).getUTCHours()];
    // A delayed trigger can still pick up this hour's job. Back off on errors.
    const done=await env.DB.prepare(`SELECT 1 FROM syncs WHERE term=?
      AND attempted >= datetime('now','start of day')
      AND (failure IS NULL OR attempted > datetime('now','-14 minutes'))`).bind(term).first();
    if (done) return;
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET key_hash=NULL,mail_hash=NULL,sheet_snapshot=NULL WHERE expires_at<=unixepoch() AND (key_hash IS NOT NULL OR mail_hash IS NOT NULL OR sheet_snapshot IS NOT NULL)"),
      env.DB.prepare("DELETE FROM payment_holds WHERE changed_at<unixepoch()-8640000 AND NOT EXISTS (SELECT 1 FROM orders WHERE orders.payment_hash=payment_holds.payment_hash)"),
      env.DB.prepare("DELETE FROM pilots WHERE created <= datetime('now','-30 days')"),
      env.DB.prepare("DELETE FROM observations WHERE observed < datetime('now','-90 days')"),
      env.DB.prepare("DELETE FROM events WHERE day < date('now','-400 days')")
    ]);
    await refresh(env.DB,term);
  }
};
