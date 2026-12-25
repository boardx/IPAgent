import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sections=[['chooser','用户与选购',14],['sheet','自选工作表',16],['guides','内容与算例',20],
  ['model','渠道与经营模型',12],['research','选购与交付',14],['tiers','付款与权限',14],['live','发布与运营',10]];
const out=['# IPAgent 100 项改进与验证记录','',
'2026 年 12 月 25 日 · 同一次上线的 100 个改进项，按问题归类。每项都有变更与可复查的验证依据。这些检查无法证明真实市场转化。','',
'另有 [100 期线上练习](https://ipagent.boardx.workers.dev/daily/zh/)，首期在 12 月 25 日发布。后续按 UTC 日期逐期开放，在线期数以实际发布记录为准。','',
'[产品与价格](https://ipagent.boardx.workers.dev/plans/?lang=zh) · [分发手册](gtm-playbook.md) · [经营模型](mix.md) · [上线与复核](release/tiers.md)',''];
let n=0;
const unique=new Set();
const cell=v=>v.replaceAll('|','｜').replaceAll('\n',' ');
for(const [key,title,count] of sections){
 const rows=JSON.parse(readFileSync('docs/rounds/'+key+'.json','utf8'));
 assert.equal(rows.length,count);
 out.push('## '+title,'','| 编号 | 问题 | 已完成的改进 | 验证方法和依据 |','|---:|---|---|---|');
 for(const {problem,change,check,evidence} of rows){
   assert.ok(problem&&change&&check&&existsSync(evidence),evidence);
   assert.ok(!unique.has(change));unique.add(change);
   const href=evidence.startsWith('public/')?'https://ipagent.boardx.workers.dev/'+evidence.slice(7).replace(/index\.html$/,''):'../'+evidence;
   out.push(`| ${String(++n).padStart(3,'0')} | ${cell(problem)} | ${cell(change)} | ${cell(check)} [核对](${href}) |`);
 }
 out.push('');
}
assert.equal(n,100);
writeFileSync('docs/iterations.md',out.join('\n'));
console.log('100 changes verified against their evidence files.');
