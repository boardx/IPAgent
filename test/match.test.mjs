import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scout } from '../public/match.js';

const rows = [
  { id:'MSC-TOPS-141', title:'Li-Ion Battery Pack Shielding System', pending:true,
    summary:'This is a technology description. This system shields a lithium-ion battery pack from thermal runaway by shielding adjacent cells.' },
  { id:'TEST-TOPS-1', title:'Experimental battery study',
    summary:'This study examined lithium battery cells during a thermal runaway event.' },
  { id:'LAR-TOPS-395', title:'Ultrasonic Inspection Method for Batteries',
    summary:'Ultrasonic inspection is a nondestructive evaluation technique for detecting battery defects.' },
  { id:'MSC-TOPS-77', title:'Li-ion Cell Calorimeter', patents:['11201358'],
    summary:'The instrument measures energy during thermal runaway.' },
  { id:'TOP2-346', title:'Solid-State Battery', summary:'Testing of solid state batteries.' },
  { id:'KSC-TOPS-42', title:'Ceramic Coating',
    summary:'This coating resists corrosion. It is used in high-temperature environments.' },
  { id:'DRC-TOPS-42', title:'Wireless Sensors', summary:'Wireless sensors monitor water pressure.' },
  { id:'LEW-TOPS-50', title:'Solar Cell', summary:'Next-generation photovoltaic cells.' },
  { id:'LAR-TOPS-406', title:'Predicting Defects in Additive Manufacturing',
    summary:'Detection of flaws in 3D printed parts.' },
  { id:'MSC-TOPS-101', title:'Robotic arm', summary:'This manipulator improves reach.' },
];

const ids = (query, input = rows) => scout(input, query).results.map(r => r.id);

test('bilingual product briefs rank explicit support first and expose missing cues', () => {
  const chinese = scout(rows, '请帮我寻找锂电池热失控防护技术');
  const english = scout(rows, 'lithium-ion battery thermal runaway protection', 'en');
  assert.deepEqual(chinese.results.map(r=>r.id), ['MSC-TOPS-141', 'TEST-TOPS-1']);
  assert.deepEqual(chinese.results.map(r=>r.id), english.results.map(r=>r.id));
  assert.deepEqual(chinese.unresolved, []);
  assert.deepEqual(chinese.results[0].matches, ['锂', '电池', '热失控', '防护']);
  assert.deepEqual(chinese.results[1].missing, ['防护']);
  assert.deepEqual(english.results[1].missing, ['protection']);
  assert.ok(chinese.results[0].score > chinese.results[1].score);
  assert.ok(chinese.results[0].evidence.startsWith('This system shields'));
});

test('major concepts are required together; partial matches do not substitute other domains', () => {
  for (const [query, id] of [
    ['电池无损检测', 'LAR-TOPS-395'], ['NDE battery inspection', 'LAR-TOPS-395'],
    ['无线传感器', 'DRC-TOPS-42'], ['固态电池', 'TOP2-346'], ['太阳能电池', 'LEW-TOPS-50'],
    ['耐高温涂层', 'KSC-TOPS-42'], ['3D 打印缺陷', 'LAR-TOPS-406'], ['机械臂', 'MSC-TOPS-101'],
  ]) assert.deepEqual(ids(query), [id], query);
  assert.deepEqual(ids('无线电池'), []);
  assert.deepEqual(ids('无线耐高温'), []);
});

test('NASA references and issued US patents are distinct; an unknown ID never falls back to keywords', () => {
  for (const query of ['MSC-TOPS-77', 'msc tops 77', 'US11201358B2', 'U.S. Patent No. 11,201,358', '11201358']) {
    assert.deepEqual(ids(query), ['MSC-TOPS-77'], query);
  }
  assert.deepEqual(ids('TOP2-346'), ['TOP2-346']);
  assert.deepEqual(ids('LAR-TOPS-395'), ['LAR-TOPS-395']);
  assert.deepEqual(ids('EP 11201358'), []);
  assert.deepEqual(ids('US99999999 battery'), []);
  assert.deepEqual(ids('LAR-TOPS-777 battery'), []);
});

test('unsupported text is visible and harmless; source words match boundaries', () => {
  assert.deepEqual(scout(rows, '古典乐器').unresolved, ['古典乐器']);
  assert.deepEqual(scout(rows, '电池魔法').unresolved, ['魔法']);
  assert.deepEqual(scout(rows, 'nonsenseword').unresolved, ['nonsenseword']);
  assert.deepEqual(ids('shield'), ['MSC-TOPS-141']);
  for (const q of ['', ' ', null, '古典乐器', '(a+)+$'.repeat(300), 'enso', 'wire', '低成本魔法']) {
    assert.deepEqual(ids(q), []);
  }
  assert.deepEqual(ids('adjacent'), ['MSC-TOPS-141']);
});

test('verbatim excerpts favor information absent from the title and remain bounded for long input', () => {
  const item = scout(rows, '耐高温涂层').results[0];
  assert.equal(item.evidence, 'It is used in high-temperature environments.');
  const long = {id:'S', title:'Inspection', summary:'A long example '.repeat(55) + 'uses ultrasonic waves to inspect batteries.'};
  const [result] = scout([long], '超声电池').results;
  assert.ok(result.evidence.length <= 320 && long.summary.includes(result.evidence));
  assert.match(result.evidence, /ultrasonic/);
  const boilerplate = {id:'N', title:'Antenna', summary:'NASA does not manufacture products for commercial sale.'};
  assert.deepEqual(ids('制造', [boilerplate]), []);
  const distant = {id:'P', title:'Printed circuit board', summary:'Cooling a circuit. ' + 'A description. '.repeat(40) + 'It needs no battery.'};
  assert.deepEqual(ids('电池冷却', [distant]), []);
});

test('stable order, bounded results, no mutation and no stale data after an update', () => {
  const data = Array.from({length:1200}, (_,i) => ({...rows[6], id:'A' + i}));
  const first = ids('无线传感器', data);
  assert.equal(first.length, 100);
  assert.deepEqual(first, ids('wireless sensor', [...data].reverse()));
  assert.deepEqual(data[0], {...rows[6], id:'A0'});
  Object.assign(data[0], {title:'Different invention', summary:'No match.'});
  assert.deepEqual(ids('无线传感器', [data[0]]), []);
});
