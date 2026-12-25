import {test} from 'node:test';
import assert from 'node:assert/strict';
import evidence from '../src/evidence.json' with {type:'json'};
import catalog from '../public/catalog.json' with {type:'json'};
import references from '../public/references.json' with {type:'json'};

const items = Object.values(evidence).flat();
const byId = id => items.find(row => row.id === id);
const numbers = text => text.replace(/,(?=\d{3}\b)/g,'').match(/\d+(?:\.\d+)?/g) || [];

test('both evidence packages contain five distinct entries with a direct lead and explicit controls', () => {
  assert.deepEqual(Object.keys(evidence).sort(), ['battery','torque']);
  assert.equal(new Set(items.map(row => row.id)).size, items.length);
  const known = new Set(catalog.rows.map(row=>row.id));
  for (const rows of Object.values(evidence)) {
    assert.deepEqual(rows.map(row=>row.role).sort(), ['adjacent','adjacent','control','direct','direct']);
    assert.equal(rows[0].role, 'direct');
    for (const {id} of rows) assert.ok(known.has(id), id);
  }
});

test('every evidence card separates source facts, gaps and decisions in both languages', () => {
  for (const row of items) {
    for (const key of ['title','fact','gap','test']) {
      const {en,zh}=row[key];
      const field=row.id+' '+key;
      assert.ok(en.length>=15 && zh.length>=6, field);
      assert.match(zh,/\p{Script=Han}/u,field);
      assert.match(en,/[A-Za-z]+/,field);
      assert.doesNotMatch(en+zh,/[<>]|\b(?:TBD|TODO|placeholder)\b/i,field);
      assert.deepEqual(numbers(en),numbers(zh),field+' numeric claims must match');
    }
    for (const lang of ['en','zh']){
      assert.equal(new Set([row.fact[lang], row.gap[lang], row.test[lang]]).size,3);
    }
  }
});

test('primary sources resolve by exact technology ID and supporting studies use official NTRS identifiers', () => {
  for (const records of Object.values(evidence)) {
    const supporting=new Set();
    for (const {id,sources,checked} of records) {
      assert.match(checked,/^\d{4}-\d{2}-\d{2}$/);
      assert.equal(new Date(checked).toISOString().slice(0,10),checked);
      assert.equal(sources[0].url,'https://technology.nasa.gov/patent/'+id);
      assert.ok(sources[0].label.startsWith('NASA T2'));
      assert.equal(sources.length, new Set(sources.map(r=>r.url)).size);
      for (const {url,label} of sources.slice(1)) {
        assert.match(url,/^https:\/\/ntrs\.nasa\.gov\/citations\/\d{11}$/);
        assert.ok(label.includes(url.split('/').at(-1)));
        supporting.add(url);
      }
      if(references[id]?.pending)assert.doesNotMatch(sources[0].label,/\bUS\s*\d/);
      if(references[id]?.patents.length && sources[0].label.includes('US ')){
        for(const n of numbers(sources[0].label))if(n.length>=7)assert.ok(references[id].patents.includes(n));
      }
    }
    assert.ok(supporting.size>=2);
  }
});

test('boundary cases remain visible when cards are rendered independently', () => {
  assert.match(byId('LAR-TOPS-378').gap.en,/image assembly only/);
  assert.match(byId('LAR-TOPS-378').gap.zh,/仅指图像拼接/);
  assert.match(byId('MSC-TOPS-140').gap.en,/predecessor/);
  assert.match(byId('MSC-TOPS-140').gap.zh,/旧方案/);
  assert.match(byId('MSC-TOPS-81').fact.zh,/180°.*360°/);
  assert.match(byId('MSC-TOPS-81').test.en,/three-reader prototype/);
  assert.match(byId('MSC-TOPS-101').gap.en,/10 kHz.*control loop/);
  assert.match(byId('MSC-TOPS-104').gap.zh,/重叠/);
  assert.equal(byId('MSC-TOPS-77').role,'control');
  assert.equal(byId('GSC-TOPS-351').role,'control');
});
