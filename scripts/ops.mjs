import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { terms } from '../src/nasa.js';
import { campaigns,fitEvents,journeyEvents } from '../src/campaigns.js';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--remote')) {
  console.error('Usage: node scripts/ops.mjs [--remote]');
  process.exit(2);
}
const remote = args[0] === '--remote';
const events = ['search', 'no_result', 'save', 'watch', 'export', 'research_view', 'brief_click', 'buy_start', 'report_open',
  ...fitEvents,...journeyEvents,'sheet_open','buy_sheet7_v1','buy_battery30_v1','buy_torque30_v1','buy_scout90_v1',
  ...campaigns.flatMap(c=>['case_'+c,'note_'+c])];
const values = names => names.map(name => "('" + name.replaceAll("'", "''") + "')").join(',');

// Use fixed labels so even malformed rows cannot leak form contents into a report.
const sql = `
WITH periods(days) AS (VALUES (7),(30)),
     actions(name) AS (VALUES ${values(events)}),
     expected(term) AS (VALUES ${values(terms)}),
     checks AS (SELECT checked,failure FROM expected LEFT JOIN syncs USING(term)),
     sources(name) AS (VALUES ${values(campaigns)},('other')),
     stats(label,total) AS (VALUES
       ('technologies',(SELECT COUNT(*) FROM catalog)),
       ('topics',(SELECT COUNT(*) FROM checks)),
       ('failed',(SELECT COUNT(*) FROM checks WHERE failure IS NOT NULL)),
       ('stale_or_missing',(SELECT COUNT(*) FROM checks
         WHERE datetime(checked) IS NULL OR datetime(checked)<datetime('now','-36 hours'))),
       ('past_retention',(SELECT COUNT(*) FROM pilots WHERE created<datetime('now','-30 days'))),
       ('paid',(SELECT COUNT(*) FROM orders WHERE state='paid')),
       ('paid_cents',(SELECT COALESCE(SUM(amount_cents),0) FROM orders WHERE state='paid')),
       ('sheets',(SELECT COUNT(*) FROM orders WHERE state='paid' AND plan='sheet7_v1')),
       ('single_reports',(SELECT COUNT(*) FROM orders WHERE state='paid' AND amount_cents=49000)),
       ('bundles',(SELECT COUNT(*) FROM orders WHERE state='paid' AND plan='scout90_v1')),
       ('refunded',(SELECT COUNT(*) FROM orders WHERE state='refunded')),
       ('disputed',(SELECT COUNT(*) FROM orders WHERE state='disputed')),
       ('opened',(SELECT COUNT(*) FROM orders WHERE state='paid' AND opened_at IS NOT NULL)),
       ('active',(SELECT COUNT(*) FROM orders WHERE state='paid' AND expires_at>unixepoch())),
       ('mail_accepted',(SELECT COUNT(*) FROM orders WHERE state='paid' AND mail_state='sent')),
       ('mail_pending',(SELECT COUNT(*) FROM orders WHERE state='paid' AND mail_state IN ('sending','pending'))),
       ('mail_failed',(SELECT COUNT(*) FROM orders WHERE state='paid' AND mail_state IN ('failed','stopped'))),
       ('delayed_access',(SELECT COUNT(*) FROM orders WHERE state='paid' AND opened_at IS NULL
           AND mail_state<>'sent' AND paid_at<unixepoch()-900)),
       ('mail_past_retention',(SELECT COUNT(*) FROM orders WHERE buyer_email IS NOT NULL AND paid_at<unixepoch()-259500))
     )
SELECT 'events' AS metric, a.name AS label, p.days, COALESCE(SUM(e.total),0) AS total
  FROM periods p CROSS JOIN actions a LEFT JOIN events e ON e.event=a.name
    AND e.day BETWEEN date('now', (1-p.days)||' days') AND date('now')
  GROUP BY p.days,a.name
UNION ALL
SELECT 'paid_by_source', s.name, p.days, COUNT(o.id)
  FROM periods p CROSS JOIN sources s LEFT JOIN orders o ON COALESCE(o.source,'other')=s.name
    AND o.state='paid' AND o.paid_at BETWEEN unixepoch(date('now',(1-p.days)||' days')) AND unixepoch()
  GROUP BY p.days,s.name
UNION ALL SELECT 'current',label,0,total FROM stats
ORDER BY 1,3,2`;

try {
  const out = execFileSync(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'ipagent-data',
    remote ? '--remote' : '--local', '--json', '--command', sql
  ], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 45000,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true',
      WRANGLER_LOG_SANITIZE: 'true', WRANGLER_LOG_PATH: '.local/ops.log' }
  });
  const [response] = JSON.parse(out);
  if (!response?.success || !Array.isArray(response.results)) throw Error();
  const report = { database: remote ? 'remote' : 'local', current: {}, events: {}, paid_by_source: {} };
  for (const { metric, label, days, total } of response.results) {
    if (!Number.isSafeInteger(total)) throw Error();
    const group = report[metric];
    if (days) (group[days + 'd'] ??= {})[label] = total;
    else group[label] = total;
  }
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('无法读取汇总。请检查 Wrangler 安装、D1 迁移' +
    (remote ? '、网络和该账户的读取权限。' : '和本地数据库路径。'));
  process.exitCode = 1;
}
