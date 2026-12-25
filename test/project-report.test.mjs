import {test} from 'node:test';
import assert from 'node:assert/strict';
import {house} from '../src/research/house.js';
import {industry} from '../src/research/industry.js';
import {buildReport} from '../src/research/engine.js';
import {renderReport,reportCSV,reportHTML} from '../public/project/report.js';

const q={priority:'performance',secondary:'cost',stage:'review',market:'US'};
function make(topic,fields={}){
  return buildReport(topic,{...q,topic:topic.id,...fields});
}
test('project research preserves raw sources, prioritizes overlapping tags, stable ties and tests sensitivity',()=>{
  const topic=structuredClone(house[0]);
  const [a,b,c,d,e]=topic.records;
  a.fit=['cost'];b.fit=['performance'];c.fit=['cost','performance'];d.fit=[];e.fit=['cost'];
  const original=structuredClone(topic);
  const report=make(topic);
  assert.deepEqual(topic,original);
  assert.deepEqual(report.ranking,[2,1,0,4,3]);
  assert.deepEqual(report.alternate,[2,0,4,1,3]);
  assert.deepEqual(report.coverage,[2]);
  assert.equal(report.first,2);assert.equal(report.second,0);
  assert.deepEqual(report,JSON.parse(JSON.stringify(report)));
  assert.deepEqual(report,make(topic));
  assert.deepEqual(report.local,report.ranking.filter(i=>topic.records[i].id.startsWith('US')));
  a.family=c.family;
  assert.equal(make(topic).second,4);
  c.fit=[];
  const distinct=make(topic);
  assert.deepEqual(distinct.coverage,[]);
  assert.equal(distinct.first,1);
  assert.equal(distinct.alternate[0],0);
  assert.match(renderReport(distinct,'en'),/No publication carries both tags/);
  for(const change of [{priority:'cost'},{stage:'unsafe'},{topic:'__proto__'},{market:'invalid'}]){
    assert.throws(()=>make(topic,change));
  }
  c.id=d.id;
  assert.throws(()=>make(topic));
});

test('published research contains full source annotations and no data scaffolds',()=>{
  assert.deepEqual([...house,...industry].map(t=>t.id).sort(),['battery','cup','luggage','solar','torque']);
  for(const t of [...house,...industry]){
    assert.doesNotMatch(JSON.stringify(t),/\b(?:DRAFT|TODO|PLACEHOLDER)\b/);
    assert.equal(t.records.length,new Set(t.records.map(d=>d.family)).size);
    for(const f of ['question','experiment','title','keywords'])assert.ok(t[f].length===2&&t[f].every(Boolean));
    for(const d of t.records){
      assert.ok(d.title&&d.family&&d.fit.length);
      assert.ok(d.url.startsWith('https://patents.google.com/patent/'+d.id+'/'));
      assert.ok(Date.parse(d.priority)<=Date.parse(d.published),d.id);
      for(const f of ['locator','mechanism','route','test','gap'])assert.ok(d[f].length===2&&d[f].every(Boolean),d.id);
      assert.notDeepEqual(d.mechanism,d.test,d.id);
      assert.notDeepEqual(d.test,d.gap,d.id);
    }
  }
});

test('every stage, market and priority combination generates two localized, complete, static reports',()=>{
  for(const topic of [...house,...industry]){
    const original=JSON.stringify(topic);
    for(const priority of Object.keys(topic.priorities))for(const secondary of Object.keys(topic.priorities)){
      if(priority===secondary)continue;
      for(const stage of ['review','production','prototype'])for(const market of ['US','CN','EP','KR','JP','other']){
        const r=make(topic,{priority,secondary,market,stage});
        assert.ok(r.signals[priority].length&&r.signals[secondary].length);
        assert.notEqual(r.first,r.second);
        assert.equal(r.ranking.length,topic.records.length);
        assert.ok(r.families>=5);
        for(const lang of ['zh','en']){
          const ix=lang==='zh'?0:1;
          const fragment=renderReport(r,lang);
          assert.match(fragment,/^<div class="project-report"/);
          const text=fragment.replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"');
          assert.ok(text.includes(r.marketPlan[0][ix]));
          assert.ok(text.includes(r.stagePlan[0][ix]));
          assert.ok(text.includes(topic.priorities[priority][ix]));
          assert.ok(text.includes(topic.priorities[secondary][ix]));
          assert.ok(text.includes(r.pivot[0][ix]));
          assert.doesNotMatch(fragment,/undefined|\[object Object\]|<script|<style|style=/);
          for(const row of topic.records){
            assert.ok(fragment.includes(row.id));
            assert.ok(fragment.includes(row.url));
            assert.ok(text.includes(row.locator[ix]));
          }
        }
      }
    }
    assert.equal(JSON.stringify(topic),original);
  }
});

test('exports exclude buyer data, access tokens and active markup, preserving CSV columns and formula defenses',()=>{
  const t=structuredClone(house[0]);
  t.id='custom';t.origin='customer';
  const hostile='</title><script>alert(1)</script>';
  t.title=[hostile,hostile];
  for(const row of t.records){
    row.fit=[];row.family='';
    row.url='javascript:alert(1)';
    row.title='=HYPERLINK("bad")';
    row.excerpt='　＠SUM(A1)';
    row.locator=[hostile,hostile];
  }
  const r={...make(t),orderId:'sensitive-order',quote:'sensitive-quote',key:'sensitive-key',email:'private@example.invalid'};
  assert.equal(r.families,0);
  assert.deepEqual(r.questions,[]);
  for(const lang of ['en','zh']){
    const html=reportHTML(r,lang),csv=reportCSV(r,lang);
    assert.match(html,/default-src 'none'/);
    assert.match(html,/&lt;script&gt;/);
    assert.match(html,/unverified|未核实/);
    assert.match(html,/Families unknown|专利族待核/);
    assert.match(html,/no tagged source|没有对应标签/);
    assert.doesNotMatch(html,/<script|<img|<iframe|javascript:|onclick=|<form/);
    assert.doesNotMatch(html+csv,/sensitive-|private@example/);
    assert.match(csv,/"'=HYPERLINK/);assert.match(csv,/"'　＠SUM/);
    assert.equal(csv.charCodeAt(0),0xFEFF);
    const lines=csv.split('\r\n');
    assert.equal(lines.length,t.records.length+1);
    for(const line of lines)assert.equal(line.split('","').length,29);
  }
});
