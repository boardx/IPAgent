// The bundled ledger contains fictional organizations and reserved domains.
// Local ledger only. Check the stated HTTPS host offline, without visiting any URLs.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const original = new Set([
  'fixture-01.example', 'fixture-02.example', 'fixture-03.example', 'fixture-04.example',
  'fixture-05.example', 'fixture-06.example', 'fixture-07.example',
]);
const maxNew = 5;
const maxUS = 6, dailyUS = 2;
// Two once-only exceptions tied to simulated receipts. Never create new daily capacity.
const exception=row=>row.date==='2026-12-24' && row.status==='confirmed' &&
  ['fixture-16.example','fixture-19.example'].includes(row.domain);
const statuses = ['confirmed','unconfirmed','blocked','unsuitable','ready'];
const replies = ['none','auto','human','declined','opt_out'];
const hostMatches = (host, domain) => host===domain || host.endsWith('.'+domain);
const submitted = row => ['confirmed','unconfirmed'].includes(row.status);
const validDay = date => typeof date==='string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;

// A Date is an instant. A YYYY-MM-DD string is already an Eastern calendar day.
function easternDay(asOf) {
  if (validDay(asOf)) return asOf;
  if (!(asOf instanceof Date) || !Number.isFinite(asOf.valueOf())) throw Error('核算日期须为有效的 YYYY-MM-DD。');
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(asOf);
}

function validURL(url, domain) {
  if (!/^https:\/\//i.test(url) || /[\s\\]/.test(url) || !URL.canParse(url)) return false;
  const parsed = new URL(url);
  return !parsed.username && !parsed.password && !parsed.port && hostMatches(parsed.hostname,domain);
}

export function outreach(rows, asOf=new Date()) {
  if (!Array.isArray(rows)) throw Error('台账应为数组。');
  const today=easternDay(asOf);
  const seen=new Set(), names=new Set(), usDays=new Map();
  for (const [index,row] of rows.entries()) {
    const fail = field => { throw Error(`第 ${index+1} 行请核对${field}。`); };
    for (const field of ['domain','name','segment','url','note','date']) {
      if (typeof row?.[field]!=='string' || !row[field].trim()) fail(field);
    }
    const {domain, date} = row;
    if (domain.length>253 || domain.startsWith('www.') ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) fail('官网主域名');
    if ([...seen].some(other=>hostMatches(domain,other)||hostMatches(other,domain))) fail('重复域名');
    seen.add(domain);
    const name=row.name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
    if (names.has(name)) fail('重复机构名称');
    names.add(name);
    if (!validURL(row.url,domain)) fail('官网 HTTPS 地址');
    const excluded=domain==='fixture-17.example' && row.cohort==='excluded' && row.status==='unsuitable';
    if(domain==='fixture-17.example' && !excluded)fail('禁止商业招揽');
    if (!excluded && (original.has(domain) ? row.cohort!=='original' : !['new','us'].includes(row.cohort))) fail('机构分组');
    if (!statuses.includes(row.status) || !replies.includes(row.reply)) fail('提交和回复状态');
    if (!validDay(date)) fail('美国东部日期');
    if (row.cohort==='us' && submitted(row)) {
      if (date>today) fail('未来的提交日期');
      if(exception(row))continue;
      const count=(usDays.get(date)??0)+1;
      if (count>dailyUS) fail('美国组每日不得超过 2 家');
      usDays.set(date,count);
    }
  }
  const missing=[...original].filter(domain=>!seen.has(domain));
  if (missing.length) throw Error('缺少原有机构 '+missing.join(', '));
  const added=rows.filter(row=>row.cohort==='new');
  if (added.length>maxNew) throw Error('新增机构不得超过 5 家。');
  const us=rows.filter(row=>row.cohort==='us');
  if (us.length>maxUS) throw Error('美国组不得超过 6 家。');
  const usSubmitted=us.filter(submitted).length, usToday=us.filter(r=>submitted(r)&&r.date===today).length;
  const usQuota=maxUS-usSubmitted, usTodayQuota=Math.min(Math.max(0,dailyUS-usToday),usQuota);
  // Form snapshot only. The separate cloud task owns the two email slots.
  // Never make a second operator eligible to send a duplicate.
  const ready=row=>row.owner!=='cloud' && row.status==='ready' && row.reply==='none';
  const usEligible=us.filter(row=>ready(row) && row.date<=today).slice(0,usTodayQuota);
  const eligible=rows.filter(row=>row.cohort==='us'?usEligible.includes(row):ready(row));
  const count=(key,value)=>rows.filter(row=>row[key]===value).length;
  return {
    submitted:rows.filter(submitted).length,
    confirmed:count('status','confirmed'), unconfirmed:count('status','unconfirmed'),
    auto:count('reply','auto'), human:count('reply','human'),
    declined:count('reply','declined'), optOut:count('reply','opt_out'),
    newSlots:maxNew-added.length, newQuota:maxNew-added.filter(submitted).length,
    asOf:today, usSlots:maxUS-us.length, usSubmitted, usQuota, usToday, usTodayQuota,
    usEligible:usEligible.length,
    eligible:eligible.map(({name,domain,cohort,url})=>({name,domain,cohort,url})),
  };
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2);
    if (args.length && (args.length!==2 || args[0]!=='--as-of')) throw Error('用法 node scripts/outreach.mjs [--as-of YYYY-MM-DD]');
    const records=JSON.parse(readFileSync(new URL('../docs/outreach.json',import.meta.url),'utf8'));
    const report=outreach(records,args[1]);
    if(records.some(r=>r.owner==='cloud'))console.log('本地演示仅含虚构的表单记录，不能用作实际联系名单。');
    console.log(`已提交 ${report.submitted} 家，确认 ${report.confirmed} 家，待核 ${report.unconfirmed} 家。`);
    console.log(`自动回执 ${report.auto} 家，人工回复 ${report.human} 家，拒绝 ${report.declined} 家，退订 ${report.optOut} 家。`);
    console.log(`新增组尚余 ${report.newQuota} 个提交额度，可再列入 ${report.newSlots} 家。原有组名额不得转用。`);
    console.log(`美国组已提交 ${report.usSubmitted}/6 家，表单以外的 ${report.usQuota} 席由云端任务管理。本机没有投递权限。`);
    console.log(`美国东部 ${report.asOf}，美国组已提交 ${report.usToday} 家，当日余量 ${report.usTodayQuota} 家，按名单还可联系 ${report.usEligible} 家。`);
    console.log(`各组合计可联系 ${report.eligible.length} 家。仅读取台账，不联网或发送消息。`);
    if (report.eligible.length) console.table(report.eligible);
  } catch (error) {
    console.error('无法核验 docs/outreach.json。',error.message);
    process.exitCode=1;
  }
}
