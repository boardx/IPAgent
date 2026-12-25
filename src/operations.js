import {discover,signalType} from './funding.js';
import {opportunities} from './solicitations.js';
import {plans} from './plans.js';

export function eastern(now){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23',weekday:'short'})
    .formatToParts(now).map(p=>[p.type,p.value]));
  return {day:[parts.year,parts.month,parts.day].join('-'),hour:Number(parts.hour),
    business:!['Sat','Sun'].includes(parts.weekday)};
}

export async function runOnce(db,job,slot,action){
  const row=await db.prepare(`INSERT INTO ops_runs(job,slot) VALUES(?,?)
    ON CONFLICT DO NOTHING RETURNING job`).bind(job,slot).first();
  if(!row)return;
  let result='error';
  try {result=await action()||'ok'}
  finally {await db.prepare('UPDATE ops_runs SET finished=unixepoch(),result=? WHERE job=? AND slot=?')
    .bind(result,job,slot).run()}
}

// The existence of any verified order is a permanent acquisition stop. A refund,
// dispute or expiry never silently authorizes new outreach.
export async function tick(db,now=Date.now()){
  const time=eastern(now);
  return db.prepare(`UPDATE ops_guard SET last_tick=unixepoch(),
    first_paid=coalesce(first_paid,(SELECT min(paid_at) FROM orders WHERE plan='scout90_v1')),
    outreach=0
    WHERE id=1 RETURNING first_paid,outreach,quota_state,
      EXISTS(SELECT 1 FROM project_orders WHERE state='paid') AND
      NOT EXISTS(SELECT 1 FROM ops_alerts WHERE id='first-project') AS new_project,
      EXISTS(SELECT 1 FROM ops_runs WHERE job='review' AND slot=? AND result='ok') AS reviewed`)
    .bind(time.day+'-'+time.hour).first();
}

export async function statistics(db){
  return db.prepare(`SELECT
    (SELECT count(*) FROM project_quotes WHERE created>=unixepoch()-604800) AS pQuotes,
    (SELECT count(*) FROM project_quotes WHERE started>=unixepoch()-604800) AS pVisits,
    (SELECT count(*) FROM project_orders WHERE state='paid') AS pPaid,
    (SELECT count(*) FROM project_orders WHERE state='paid' AND generated_at IS NOT NULL) AS pReady,
    (SELECT count(*) FROM project_orders WHERE state='paid' AND opened_at IS NOT NULL) AS pAccess,
    (SELECT coalesce(sum(amount_cents-refunded_cents),0) FROM project_orders WHERE state='paid') AS pCents,
    (SELECT count(*) FROM project_orders WHERE state='paid' AND mail_state='sent') AS pSent,
    (SELECT count(*) FROM project_orders WHERE state='refunded') AS pRefunded,
    (SELECT count(*) FROM project_orders WHERE state='disputed' OR (state='paid' AND
      (mail_state='failed' OR (paid_at<unixepoch()-900 AND mail_state<>'sent' AND opened_at IS NULL)))) AS pFailures,
    (SELECT coalesce(sum(used),0) FROM project_limits WHERE kind='mismatch' AND day=date('now')) AS pMismatch,
    (SELECT coalesce(sum(used),0) FROM project_limits WHERE kind='recovery_failure' AND day>=date('now','-1 day')) AS pResendIssues,
    coalesce(sum(CASE WHEN event='p199_view' THEN total END),0) AS pViews,
    coalesce(sum(CASE WHEN event='p199_sample' THEN total END),0) AS pSamples,
    coalesce(sum(CASE WHEN event='p199_export' THEN total END),0) AS pExports,
    coalesce(sum(CASE WHEN event='p199_import' THEN total END),0) AS pImports,
    coalesce(sum(CASE WHEN event='p199_copy' THEN total END),0) AS pCopies,
    coalesce(sum(CASE WHEN event='p199_resume' THEN total END),0) AS pResumes,
    coalesce(sum(CASE WHEN event='p199_decision' THEN total END),0) AS pDecision,
    (SELECT COUNT(*) FROM orders WHERE state='paid') AS paid,
    (SELECT COALESCE(SUM(amount_cents),0) FROM orders WHERE state='paid') AS paidCents,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND plan='sheet7_v1') AS sheets,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND amount_cents=49000) AS singleReports,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND plan='scout90_v1') AS bundles,
    coalesce(sum(CASE WHEN event='ip_query' THEN total END),0) AS queries,
    coalesce(sum(CASE WHEN event='ip_source' THEN total END),0) AS sources,
    coalesce(sum(CASE WHEN event='ip_import' THEN total END),0) AS imports,
    coalesce(sum(CASE WHEN event='ip_matrix' THEN total END),0) AS matrices,
    coalesce(sum(CASE WHEN event='ip_plan' THEN total END),0) AS preparations,
    coalesce(sum(CASE WHEN event='ip_plan_export' THEN total END),0) AS plansSaved,
    coalesce(sum(CASE WHEN event='ip_directory' THEN total END),0) AS directories,
    coalesce(sum(CASE WHEN event='ip_brief' THEN total END),0) AS requestsPrepared,
    coalesce(sum(CASE WHEN event='ip_changed' THEN total END),0) AS changed,
    coalesce(sum(CASE WHEN event='ip_review' THEN total END),0) AS reviewedIP,
    coalesce(sum(CASE WHEN event='ip_pending' THEN total END),0) AS undecided,
    coalesce(sum(CASE WHEN event='ip_free' THEN total END),0) AS freeOnly,
    coalesce(sum(CASE WHEN event='ip_project' THEN total END),0) AS perProject,
    coalesce(sum(CASE WHEN event='ip_team' THEN total END),0) AS perTeam,
    coalesce(sum(CASE WHEN event='ip_trial' THEN total END),0) AS perTrial,
    coalesce(sum(CASE WHEN event='plans_view' THEN total END),0) AS planViews,
    coalesce(sum(CASE WHEN event='choose_free' THEN total END),0) AS free,
    coalesce(sum(CASE WHEN event='choose_sheet' THEN total END),0) AS sheetClicks,
    coalesce(sum(CASE WHEN event='choose_topic' THEN total END),0) AS topicClicks,
    coalesce(sum(CASE WHEN event='choose_bundle' THEN total END),0) AS bundleClicks,
    coalesce(sum(CASE WHEN event='guide_calc' THEN total END),0) AS calculations,
    coalesce(sum(CASE WHEN event='guide_workbook' THEN total END),0) AS guideSheets,
    coalesce(sum(CASE WHEN event='guide_share' THEN total END),0) AS guideShares,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND opened_at IS NOT NULL) AS opened,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND mail_state='sent') AS accepted,
    (SELECT COUNT(*) FROM orders WHERE state='paid' AND (mail_state='failed' OR
      (paid_at<unixepoch()-900 AND opened_at IS NULL AND mail_state<>'sent'))) AS incidents,
    (SELECT COUNT(*) FROM orders WHERE state='disputed') AS disputes,
    (SELECT COUNT(*) FROM orders WHERE state='refunded') AS refunds,
    (SELECT COUNT(*) FROM ops_prospects WHERE status='confirmed') AS confirmed,
    (SELECT COUNT(*) FROM ops_prospects WHERE status='unconfirmed') AS uncertain,
    (SELECT COUNT(*) FROM ops_prospects WHERE cohort='us' AND status='ready') AS pending,
    (SELECT COUNT(*) FROM ops_prospects WHERE cohort='us' AND status='blocked') AS blocked,
    coalesce(sum(CASE WHEN event='fit_cell' THEN total END),0) AS cell,
    coalesce(sum(CASE WHEN event='fit_joint' THEN total END),0) AS joint,
    coalesce(sum(CASE WHEN event='fit_portfolio' THEN total END),0) AS portfolio,
    coalesce(sum(CASE WHEN event='fit_other' THEN total END),0) AS other,
    coalesce(sum(CASE WHEN event='fit_review' THEN total END),0) AS reviews,
    coalesce(sum(CASE WHEN event='fit_share' THEN total END),0) AS shares,
    coalesce(sum(CASE WHEN event='fit_handoff' THEN total END),0) AS handoffs,
    coalesce(sum(CASE WHEN event='research_view' THEN total END),0) AS viewed,
    coalesce(sum(CASE WHEN event='brief_click' THEN total END),0) AS briefs,
    coalesce(sum(CASE WHEN event='buy_start' THEN total END),0) AS checkout
    FROM events WHERE day BETWEEN date('now','-6 days') AND date('now')`).first();
}

export async function health(app){
  try {
    const read=async path=>{
      const res=await app.fetch(new Request('https://ipagent.boardx.workers.dev'+path,{redirect:'error'}));
      if(!res.ok)throw Error('unavailable');
      return res.json();
    };
    const [status,offer,project]=await Promise.all([read('/api/health'),read('/api/offer'),read('/api/project')]);
    const ready=offer.projectAvailable===true && project.available===true && project.amount===19900 &&
      project.days===30 && project.topics?.length===5 && project.topics.every(t=>t.records?.length===5) &&
      project.sample?.topic?.records?.length===5;
    const configured=Object.entries(plans).every(([id,p])=>offer.plans?.[id]?.available &&
      offer.plans[id].amount===p.amount && offer.plans[id].days===p.days);
    return configured && status.ok && status.recent===24 && offer.available && offer.emailDelivery && ready &&
      offer.previews?.battery?.id==='LAR-TOPS-395' && offer.previews?.torque?.id==='MSC-TOPS-81' ? 'ok':'degraded';
  }catch{return 'unreachable'}
}

export async function collect(db,day,fetcher=fetch){
  const codes=[];
  const diagnostic=code=>codes.push(code);
  const results=await Promise.all([discover(day,fetcher,diagnostic),opportunities(day,fetcher)]);
  // Keep simultaneous external connections below the limit even during a mail retry.
  results.push(await discover(day,fetcher,diagnostic,true));
  const writes=[];
  for(const [index,result] of results.entries()){
    for(const item of result.items){
      writes.push(db.prepare(`INSERT INTO ops_signals(kind,external_id,first_day,last_day,ends,data)
        VALUES(?,?,?,?,?,?) ON CONFLICT(kind,external_id) DO UPDATE SET
        last_day=excluded.last_day,ends=excluded.ends,data=excluded.data`)
        .bind(['award','notice','grant'][index],item.id,day,day,item.end,JSON.stringify(item)));
    }
  }
  if(writes.length)await db.batch(writes);
  return {federal:results[0].sources,federalErrors:codes,nyc:results[1].sources,awards:results[0].items.length,
    grants:results[2].sources,projects:results[2].items.length,
    notices:results[1].items.length,errors:results.reduce((sum,r)=>sum+r.failures,0)};
}

// Never automatically repeat a notice with an uncertain provider response.
export async function notify(env,id,subject,body){
  const contact=identity(env);
  if(!env.EMAIL||!contact)return 'disabled';
  const row=await env.DB.prepare(`INSERT INTO ops_alerts VALUES(?,'sending',1,unixepoch())
    ON CONFLICT(id) DO NOTHING RETURNING id`).bind(id).first();
  if(!row)return 'existing';
  let status='sending';
  try{
    const r=await env.EMAIL.send({to:contact.email,from:{email:'orders@mail.ipagent.boardx.us',name:'IPAgent · BoardX'},
      subject:'IPAgent · '+subject,text:body});
    if(r?.messageId)status='sent';
  }catch{ /* Delivery outcome unknown. Do not resend. */ }
  await env.DB.prepare('UPDATE ops_alerts SET status=?,updated=unixepoch() WHERE id=?')
    .bind(status,id).run();
  return status;
}

export function identity(env){
  try{
    const c=JSON.parse(env.OPS_CONTACT);
    return c.company==='BoardX' && /^[A-Za-z -]{1,60}$/.test(c.first) && /^[A-Za-z -]{1,60}$/.test(c.last) &&
      /^[a-z0-9._-]+@boardx\.us$/.test(c.email) && /^\d{10}$/.test(c.phone)?c:null;
  }catch{return null}
}

export function metricsText(s,day,site){
  return [day+'（美东） · '+(site==='ok'?'站内结账配置与目录正常':'需核查站点或结账配置'),
    '单项目 $199 · 近七日浏览 '+s.pViews+'，样例 '+s.pSamples+'，报价 '+s.pQuotes+'，发起结账 '+s.pVisits+'，导出操作 '+s.pExports+'。次数未按人去重。',
    '累计有效付款 '+s.pPaid+' 笔，扣退款后 '+s.pCents/100+' 美元，生成 '+s.pReady+'，请求报告 '+s.pAccess+'，邮件受理 '+s.pSent+'，全额退款 '+s.pRefunded+'，异常 '+s.pFailures+'，当日支付配置不符事件 '+s.pMismatch+'。客户独立性、交付质量和净入账另核。',
    '专利研究 · 近七个 UTC 日期。检索式生成 '+s.queries+'，打开外部检索 '+s.sources+'，导入 '+s.imports+'，有出处和原理的对比表导出 '+s.matrices+'。',
    '保护准备 · 生成清单 '+s.preparations+'，下载 '+s.plansSaved+'，名录点击 '+s.directories+'，准备询价材料 '+s.requestsPrepared+'。均为操作次数，不能推算人数、委托或授权。',
    '自愿反馈 · 已调整研发 '+s.changed+'，启动评估 '+s.reviewedIP+'，尚无行动 '+s.undecided+'。考虑免费 '+s.freeOnly+'，单项目 '+s.perProject+'，团队 '+s.perTeam+'，部门试点 '+s.perTrial+'。意愿非订单，未按人或项目去重。',
    '本 UTC 日和上个 UTC 日未获受理的找回邮件请求 '+s.pResendIssues+' 次。包括达到系统发送上限的请求。',
    '近七日工业案例进入项目页 '+s.pDecision+'，使用表格后获取报价 '+s.pImports+'，复制报价链接 '+s.pCopies+'，重开报价 '+s.pResumes+'。不推断内部审批或采购承诺。',
    'NASA 目录独立核算',
    '累计有效付款 '+s.paid+' 笔，已打开 '+s.opened+'，交付邮件受理 '+s.accepted+'，异常 '+s.incidents+'，退款 '+s.refunds+'，争议 '+s.disputes+'。',
    '按订单面额共 '+s.paidCents/100+' 美元，工作表 '+s.sheets+'，单课题 '+s.singleReports+'，双课题 '+s.bundles+'。净回款另核。',
    '近七个 UTC 日期方案页浏览 '+s.planViews+'，免费入口 '+s.free+'，工作表 '+s.sheetClicks+'，单课题 '+s.topicClicks+'，双课题 '+s.bundleClicks+'。案例计算 '+s.calculations+'，分享操作 '+s.guideShares+'，转至工作表 '+s.guideSheets+'。',
    '官网表单确认收件 '+s.confirmed+' 家，待核 '+s.uncertain+' 家。美国组暂停表单 '+s.blocked+' 家。仅统计表单，不包含征集邮件。',
    '近七个 UTC 日期匿名事件包括研究包预览 '+s.viewed+'，预览页采购摘要点击 '+s.briefs+'，前往结账 '+s.checkout+'。',
    '清单评审选择为电芯 '+s.cell+'，关节 '+s.joint+'，跨项目 '+s.portfolio+'，其他 '+s.other+'。复制入口 '+s.shares+'，复制内部采购说明 '+s.handoffs+'，从清单查看预览 '+s.reviews+'。复制不代表已转发，事件不代表独立买家。',
  ].join('\n');
}

export function nextCheck(s){
  if(s.bundles)return '已记录双课题正式订单，停止新增外联，核对交付。';
  if(s.paid)return '已售出入门产品，核对实际交付。不得将低价订单计为 2,500 美元首单。';
  if(s.checkout)return '已有结账请求，先核对正式支付、付款页和条款，暂不扩大渠道。';
  if(s.handoffs)return '内部采购材料已被复制，关注结账是否开始。没有确认预算或采购批准。';
  if(s.briefs||s.reviews)return '已经有人进一步查看材料。观察下一步是否进入结账，暂不增加投放。';
  if(s.cell+s.joint+s.portfolio+s.other<10)return '清单选择不足 10 次，暂不判定客群优劣。';
  if(s.other>s.cell+s.joint+s.portfolio)return '其他课题占多数。核查分发渠道的技术范围，不扩大销售承诺。';
  return '清单有人使用，尚无从清单进入预览的记录。优先核对样例与清单问题的一致性。';
}

export function patentCheck(s){
  if(s.pMismatch||s.pFailures||s.pResendIssues)return '核对 $199 商品的签名通知、邮件重试和争议状态。';
  if(s.pPaid)return '已有 $199 付款记录。暂停该产品新客提案，另核实客户独立性及实际取件。';
  if(s.pVisits)return '报价已进入结账环节，检查订单、价格和自动交付。';
  if(s.pQuotes)return '有报价尚未发起结账。检查报价是否列出研究范围、来源和交付边界。';
  if(s.incidents || s.disputes || s.paid || s.checkout)return nextCheck(s);
  if(s.imports>=5 && !s.matrices)return '已有五次以上导入但未见合格导出，优先排查同族标注和原文定位流程。';
  if(s.sources>=10 && !s.imports)return '已有十次以上检索跳转但未见导入，先复测下载与粘贴路径。';
  if(s.preparations>=5 && !s.plansSaved)return '先检查保护清单是否列明地区、风险和下一步核实人。';
  if(s.matrices>=5)return '检查导出是否帮助改变实验选择。有复用证据后再测试项目定价。';
  return '先验证三个专利案例能否带来有出处的比较或申请准备。暂不推断付费意愿。';
}

async function notes(db,day){
  const record=await db.prepare('SELECT data FROM ops_observations WHERE day=?').bind(day).first();
  const result=record?JSON.parse(record.data):null;
  const lines=[];
  if(!result)lines.push('当日采购信号未核实。');
  else {
    lines.push(`美国已授予合同检索 ${result.federal}/3 成功，关键词命中 ${result.awards} 条。联邦资助检索 ${result.grants??0}/3 成功，命中 ${result.projects??0} 个在研项目。纽约市服务招标查询 ${result.nyc}/1 成功，标题匹配 ${result.notices} 条。`);
    if(result.errors)lines.push('有数据源不可用，匹配量可能不完整。');
  }
  const {results}=await db.prepare(`SELECT kind,data FROM ops_signals WHERE kind IN ('award','grant','notice') AND last_day=? AND first_day=?
    ORDER BY kind DESC,ends ASC LIMIT 25`).bind(day,day).all();
  let included=0,excluded=0;
  for(const row of results){
    const s=JSON.parse(row.data);
    const type=signalType(row.kind,s.title);
    if(!type){excluded++;continue}
    if(included++<4)lines.push(type+' · '+(s.agency||s.recipient)+' · '+s.end+'\n'+s.title+'\n'+s.url);
  }
  if(excluded)lines.push('已从新增摘要中排除 '+excluded+' 条设备类或缺少研究依据的合同。');
  lines.push('这些公开信号不代表本产品采购预算，不会加入外联名单。');
  const recent=await db.prepare(`SELECT domain,status,reason FROM ops_prospects WHERE cohort='us'
    ORDER BY day DESC,domain LIMIT 4`).all();
  for(const r of recent.results)lines.push(r.domain+' · '+r.status+(r.reason?' ('+r.reason+')':''));
  return lines.join('\n');
}

export async function observe(env,time,guard,opts={}){
  const db=env.DB;
  const {day,hour}=time;
  const slot=day+'-'+hour;
  const summary=await statistics(db);
  const site=await health(env.APP);
  const body=metricsText(summary,day,site);
  if(guard.new_project&&summary.pPaid)
    await notify(env,'first-project','已收到首笔 $199 专利研究包正式付款',body);
  if(!guard.first_paid && summary.paid)
    await notify(env,'first-entry','已记录首笔工作表或单课题付款',body);
  if(guard.first_paid){
    await notify(env,'first-sale','已记录首笔 2,500 美元正式付款',
      'Stripe 验签通过。新客外联已停止。以下为当前交付状态，银行到账另计。\n'+body);
  }
  if(summary.incidents||summary.disputes||summary.pMismatch||summary.pFailures||summary.pResendIssues||site!=='ok'){
    await notify(env,'issue:'+day,'运营检查发现异常',body+'\n请核对交付、争议或站点健康状态。');
  }
  if(guard.first_paid)return;
  // Historical funding scans are opt-in. The patent workflow uses no procurement APIs.
  if(opts.legacyDiscovery){
    const observed=await db.prepare('SELECT data FROM ops_observations WHERE day=?').bind(day).first();
    const previous=observed && JSON.parse(observed.data);
    if(previous?.grants==null||previous.errors>0)await runOnce(db,'discovery',day+'-funding-'+Math.floor(hour/6),async()=>{
      const data=await collect(db,day,opts.fetcher);
      await db.prepare(`INSERT INTO ops_observations(day,data,updated) VALUES(?,?,unixepoch())
        ON CONFLICT(day) DO UPDATE SET data=excluded.data,updated=excluded.updated`)
        .bind(day,JSON.stringify(data)).run();
      return data.errors?'partial':'ok';
    });
  }
  await runOnce(db,'metrics',slot,async()=>JSON.stringify({site,...summary}));
  if(site==='ok' && !await db.prepare("SELECT id FROM ops_alerts WHERE id='launch-v1'").first())
    await notify(env,'launch-v1','Cloudflare 运营已启动',
    '云端已执行订单和交付状态检查，汇总专利研究与保护准备事件。\n'+body);
  if(hour===17){
    const status='云端浏览器表单暂停。原 NASA 外联暂停。Cloudflare 仅发交易和运营通知。专利资源征集与邮件退信单独核对。';
    await notify(env,'digest:'+day,'运营日报 '+day,
      [body,status,patentCheck(summary),opts.legacyDiscovery?await notes(db,day):''].filter(Boolean).join('\n'));
  }
  await runOnce(db,'retention',day,async()=>{
    await db.batch([db.prepare("DELETE FROM ops_runs WHERE started<unixepoch()-86400*45"),
      db.prepare("DELETE FROM ops_observations WHERE updated<unixepoch()-86400*45"),
      db.prepare("DELETE FROM ops_signals WHERE ends<date('now','-30 days') OR (kind='project-watch' AND last_day<date('now','-45 days'))")]);
  });
  await runOnce(db,'review',slot,async()=>'ok');
}
