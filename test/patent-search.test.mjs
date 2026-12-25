import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepare, searchURL, industryMatch} from '../public/patents/search.js';
import {cases} from '../public/patents/cases.js';
import {journeyEvents} from '../src/campaigns.js';

test('public terms are reviewed first, and an expanded query keeps the original as an alternative',()=>{
  assert.equal(prepare(' '),null);
  const q='如何减少行李箱滚轮的噪音？';
  const p=prepare(q);
  assert.equal(p.example,'luggage');
  assert.match(p.term,/luggage.*AND.*wheel.*AND.*noise/);
  assert.match(p.narrow,/噪音/);
  for(const c of cases) for(const phrase of c.keywords){
    assert.equal(prepare(phrase,cases).example,c.id);
    assert.ok(prepare(phrase,cases).groups.length>=2,phrase);
  }
  for(const c of cases) for(const r of c.records){
    assert.equal(prepare(r.id,cases).example,c.id);
    assert.match(searchURL(prepare(r.id,cases).term),new RegExp('/patent/'+r.id+'/en$'));
  }
});
test('external destination is fixed, unknown subjects and imports never masquerade as local hits',()=>{
  assert.equal(prepare('US 11,201,358 B2').term,'US11201358B2');
  assert.equal(prepare('保持车窗清晰').example,undefined);
  assert.match(prepare('保持车窗清晰').term,/车窗/);
  assert.equal(prepare('hot cup in suitcase').example,undefined);
  assert.equal(prepare('photochromic coating').term,'photochromic coating');
  assert.equal(searchURL('  '),null);
  const q='https://example.org/<>?qq=x#query&a=b';
  const url=new URL(searchURL(q));
  assert.equal(url.origin,'https://patents.google.com');
  assert.equal(url.searchParams.get('q'),q);
  assert.equal(url.hash,'');
});
test('anonymous counters are separate from demos and records',()=>{
  for(const evt of ['query','source','matrix','import','plan','plan_export','directory','brief'])assert.ok(journeyEvents.includes('ip_'+evt));
  const script=readFileSync('public/patents/home.js','utf8');
  assert.doesNotMatch(script,/localStorage|sessionStorage|history\.|\.innerHTML\s*=\s*.*\.value/);
  assert.match(script,/if\(!example\)event\('ip_query'\)/);
  assert.match(script,/JSON.stringify\(\{event:name\}\)/);
  assert.match(script,/globalPrivacyControl/);
});

import {answers} from '../public/patents/feedback.js';
test('opt-in budget and action votes carry no text and cannot invoke checkout',()=>{
  const codes=answers.map(v=>v[0]);
  assert.equal(new Set(codes).size,7);
  for(const code of codes)assert.ok(journeyEvents.includes(code));
  const script=readFileSync('public/patents/feedback.js','utf8');
  assert.match(script,/globalPrivacyControl/);
  assert.match(script,/JSON.stringify\(\{event\}\)/);
  assert.doesNotMatch(script,/\/api\/buy|stripe|mailto:|localStorage|document\.cookie/);
});

test('unmatched constraints and identifiers survive the first query',()=>{
  for(const q of ['industrial water filtration','120 kHz ultrasonic battery cell inspection','电芯超声检测 35 微米','robot joint torque sensor IP68','cooling fan for a battery module']){
    assert.equal(prepare(q).term,q);
  }
  assert.deepEqual(prepare('industrial water filtration').groups.map(x=>x[0]),['filter']);
  assert.deepEqual(prepare('ultrasonic battery').groups.map(x=>x[0]),['battery','ultrasound']);
  const link='https://patents.google.com/patent/US12025586B2/en?q=PRIVATE#intro';
  assert.equal(prepare(link).term,'US12025586B2');
  assert.equal(searchURL(link),'https://patents.google.com/patent/US12025586B2/en');
});
test('exclusions, operators and mixed concepts cannot produce a positive recommendation',()=>{
  for(const q of ['robot torque feedback WITHOUT sensors','solar panel -cleaning','电芯检测 排除超声','robot joint torque excluding sensors','(luggage AND wheel) NOT noise','"cup lid" leak','光伏除尘 不使用静电']){
    assert.equal(prepare(q).term,q);
    assert.equal(prepare(q).narrow,q);
    assert.equal(prepare(q).example,undefined);
    assert.equal(industryMatch(q),null);
  }
  for(const q of ['battery ultrasonic welding','battery ultrasonic solvent recovery','robot torque control','电芯超声回收','robot joint torque sensing and ultrasonic battery inspection','luggage wheel noise and cup leaks']){
    assert.equal(prepare(q).example,undefined,q);
    assert.equal(industryMatch(q),null,q);
  }
});
