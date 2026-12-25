import {test} from 'node:test';
import assert from 'node:assert/strict';
import directory from '../public/catalog.json' with {type:'json'};
import references from '../public/references.json' with {type:'json'};
import master from '../src/references.json' with {type:'json'};
import {scout,alternatives} from '../public/match.js';
const rows=directory.rows.map(r=>({...r,...references[r.id]}));
test('seed IDs are unique and public references trace back to known technologies',()=>{
  assert.deepEqual(references,master);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  for(const [id,ref] of Object.entries(references)){
    assert.ok(rows.some(r=>r.id===id));
    assert.ok(ref.patents.length||ref.pending);
    for(const n of ref.patents)assert.ok(scout(rows,'US '+n).results.some(x=>x.id===id));
  }
});
test('both pilot use cases return direct evidence without overstating support',()=>{
  const measurement=scout(rows,'机器人关节扭矩测量').results[0];
  assert.equal(measurement.id,'MSC-TOPS-81');
  assert.deepEqual(measurement.missing,['关节']);
  assert.equal(scout(rows,'电池无损检测').results[0].id,'LAR-TOPS-395');
  for(const q of ['锂电池热失控防护','无线传感器','耐高温涂层','扭矩传感器','Battery thermal runaway','Wireless sensors','High-temperature coatings']){
    const record=scout(rows,q);
    assert.ok(record.results.length,q);
    for(const r of record.results)assert.ok(rows.find(row=>row.id===r.id).summary.includes(r.evidence));
  }
});
test('one-step refinements keep the original result empty and report accurate alternative counts',()=>{
  const record=scout(rows,'电池回收');
  const options=alternatives(rows,record);
  assert.equal(record.results.length,0);
  assert.ok(options.some(o=>o.omitted==='回收'));
  for(const trial of options)assert.equal(scout(rows,trial.query).results.length,trial.count);
  assert.deepEqual(alternatives(rows,scout(rows,'US 99999999')),[]);
  assert.deepEqual(alternatives(rows,scout(rows,'魔法电池回收')),[]);
});
