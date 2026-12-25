import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outreach} from '../scripts/outreach.mjs';

const domains=['fixture-01.example','fixture-02.example','fixture-03.example','fixture-04.example','fixture-05.example','fixture-06.example','fixture-07.example'];
const entry=(domain,cohort='new')=>({
  name:domain,domain,cohort,url:'https://www.'+domain+'/contact',
  segment:'battery',date:'2026-12-24',status:'ready',reply:'none',note:'fixture',
});
const originals=()=>domains.map(d=>entry(d,'original'));

test('a cloud-owned prospect cannot be contacted from the local list',()=>{
  const report=outreach([...originals(),{...entry('sample.example','us'),owner:'cloud'}],'2026-12-29');
  assert.equal(report.usEligible,0);
});

test('the original seven must appear once each in their own cohort',()=>{
  assert.throws(()=>outreach(originals().slice(1)),/缺少原有机构/);
  assert.throws(()=>outreach([...originals(),entry('fixture-03.example')]),/重复域名/);
  assert.throws(()=>outreach([...originals(),entry('sales.fixture-03.example')]),/重复域名/);
  assert.throws(()=>outreach([...originals(),entry('sample.example','original')]),/分组/);
  assert.throws(()=>outreach([entry(domains[0]),...originals().slice(1)]),/分组/);
});

test('HTTPS must use the exact stated host or a genuine subdomain',()=>{
  const verify=url=>outreach([...originals(),{...entry('sample.example'),url}]);
  for (const url of ['http://sample.example','https://notsample.example','https://sample.example.evil.test/',
    'https://user@sample.example','https://sample.example@other.example','https://sample.example:8443','not a URL']) {
    assert.throws(()=>verify(url),/HTTPS/);
  }
  assert.equal(verify('https://sample.example/contact').eligible.length,8);
  assert.equal(verify('https://forms.sample.example/contact').eligible.length,8);
});

test('submitted, uncertain, blocked, unsuitable and suppressed rows are never listed for contact',()=>{
  const rows=originals();
  const states=[['confirmed','human'],['unconfirmed','auto'],['blocked','none'],['unsuitable','none'],
    ['ready','declined'],['ready','opt_out'],['ready','none']];
  states.forEach(([status,reply],i)=>Object.assign(rows[i],{status,reply}));
  const result=outreach(rows,'2026-12-24');
  assert.deepEqual(result,{
    asOf:'2026-12-24',usSlots:6,usSubmitted:0,usQuota:6,usToday:0,usTodayQuota:2,usEligible:0,
    submitted:2,confirmed:1,unconfirmed:1,auto:1,human:1,declined:1,optOut:1,newSlots:5,newQuota:5,
    eligible:[{name:'fixture-07.example',cohort:'original',domain:'fixture-07.example',url:'https://www.fixture-07.example/contact'}],
  });
});

test('five new organizations maximum across dates, including failed and unsuitable routes',()=>{
  const added=['confirmed','unconfirmed','blocked','unsuitable','ready'].map((status,i)=>({
    ...entry('demo'+i+'.example'),status,date:i===0?'2026-12-24':'2026-12-25',
  }));
  const rows=[...originals(),...added];
  const result=outreach(rows);
  assert.equal(result.newSlots,0);
  assert.equal(result.newQuota,3);
  assert.deepEqual(result.eligible.filter(r=>r.cohort==='new').map(r=>r.domain),['demo4.example']);
  assert.throws(()=>outreach([...rows,entry('extra.example')]),/不得超过/);
});

test('invalid calendar days, misspelled consent states and malformed domains fail closed',()=>{
  for (const patch of [{date:'2026-02-29'},{date:'12/24/2026'},{status:'block'},{reply:'optout'},
    {domain:'www.sample.example'},{domain:'s_mple.example'},{name:''}]) {
    assert.throws(()=>outreach([...originals(),{...entry('sample.example'),...patch}]),/第 8 行/);
  }
});

const usRows=(n=6)=>Array.from({length:n},(_,i)=>entry('example'+i+'.example','us'));
const day='2026-12-24';
test('the US cohort has separate total, daily and actual eligibility limits',()=>{
  const us=usRows();
  const earlier=originals().map(row=>({...row,status:'confirmed'}));
  const rows=[...earlier,{...entry('extra.example'),status:'unconfirmed'},...us];
  let report=outreach(rows,day);
  assert.equal(report.usSlots,0);
  assert.equal(report.usQuota,6);
  assert.equal(report.usTodayQuota,2);
  assert.equal(report.usEligible,2);
  assert.deepEqual(report.eligible.map(r=>r.domain),[us[0].domain,us[1].domain]);
  us[0].status='unconfirmed';
  report=outreach(rows,day);
  assert.equal(report.usSubmitted,1);
  assert.equal(report.usToday,1);
  assert.equal(report.usTodayQuota,1);
  assert.deepEqual(report.eligible.map(r=>r.domain),[us[1].domain]);
  us[1].status='confirmed';
  report=outreach(rows,day);
  assert.equal(report.usTodayQuota,0);
  assert.equal(report.usEligible,0);
  assert.equal(report.eligible.length,0);
  const tomorrow=outreach(rows,'2026-12-25');
  assert.equal(tomorrow.usToday,0);
  assert.equal(tomorrow.usQuota,4);
  assert.deepEqual(tomorrow.eligible.map(r=>r.domain),[us[2].domain,us[3].domain]);
});

test('US limits reject excess entries, past overages, invalid dates and future submissions',()=>{
  const us=usRows();
  assert.throws(()=>outreach([...originals(),...usRows(7)],day),/不得超过 6/);
  for (const bad of [null,'2026-02-29','12/24/2026',new Date(NaN)]) {
    assert.throws(()=>outreach(originals(),bad),/核算日期/);
  }
  us[0].status='unconfirmed';
  assert.throws(()=>outreach([...originals(),...us],'2026-12-23'),/未来/);
  us[1].status='confirmed';
  us[2].status='unconfirmed';
  assert.throws(()=>outreach([...originals(),...us],'2026-12-26'),/每日不得超过 2/);
  us.forEach((r,i)=>Object.assign(r,{status:'confirmed',date:'2026-12-'+(24+Math.floor(i/2))}));
  const exhausted=outreach([...originals(),...us],'2026-12-27');
  assert.equal(exhausted.usSubmitted,6);
  assert.equal(exhausted.usQuota,0);
  assert.equal(exhausted.usTodayQuota,0);
});

test('US Eastern daily reset follows daylight saving and standard time',()=>{
  for (const [date,before,after] of [
    [day,'2026-12-25T04:59:59Z','2026-12-25T05:00:00Z'],
    ['2027-07-03','2027-07-04T03:59:59Z','2027-07-04T04:00:00Z'],
  ]) {
    const us=usRows().map(r=>({...r,date}));
    us[0].status='confirmed';
    const rows=[...originals(),...us];
    assert.equal(outreach(rows,new Date(before)).usToday,1);
    assert.equal(outreach(rows,new Date(after)).usToday,0);
  }
});

test('US suppression and scheduling apply before the daily cutoff',()=>{
  const us=usRows();
  us[0].status='blocked';
  us[1].status='unsuitable';
  us[2].reply='declined';
  us[3].reply='opt_out';
  us[4].date='2026-12-25';
  const result=outreach([...originals(),...us],day);
  assert.equal(result.usTodayQuota,2);
  assert.equal(result.usEligible,1);
  assert.deepEqual(result.eligible.filter(r=>r.cohort==='us').map(r=>r.domain),[us[5].domain]);
});

test('same organization cannot be added on a second domain or assigned a fresh cohort',()=>{
  const rows=originals();
  rows[0].name='Sample Company';
  for(const name of ['Sample Company',' SAMPLE   Company ']) {
    assert.throws(()=>outreach([...rows,{...usRows(1)[0],name}],day),/重复机构名称/);
  }
  assert.throws(()=>outreach([{...rows[0],cohort:'us'},...rows.slice(1)],day),/分组/);
});

import {readFileSync} from 'node:fs';
test('the additional allowance is restricted to the two named receipts on the approved date',()=>{
  const ledger=JSON.parse(readFileSync('docs/outreach.json','utf8'));
  const report=outreach(ledger,day);
  assert.equal(report.usToday,4);
  assert.equal(report.usTodayQuota,0);
  assert.equal(report.usQuota,2);
  assert.equal(report.eligible.length,0);
  const receipt=ledger.find(r=>r.domain==='fixture-16.example');
  receipt.domain='substitute.example';
  receipt.url='https://substitute.example/contact';
  assert.throws(()=>outreach(ledger,day),/每日不得超过/);
});
