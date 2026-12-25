import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCustom,customTopic} from '../src/research/custom.js';
import {buildReport} from '../src/research/engine.js';

// Synthetic publication IDs and excerpts deliberately have no external dependency.
const brief=()=>({
  topic:'custom',priority:'cost',secondary:'reliability',
  question:'How can we reduce vibration in a caster wheel?',
  records:[
    {id:'us 1,234,567 b2',title:'Elastomer spacer',locator:'Claim 1',excerpt:'A caster wheel uses an elastomer spacer to reduce vibration. The spacer fits into a protective sleeve.'},
    {id:'EP-123450-A1',title:'Spring carrier',locator:'[0043]',excerpt:'The caster wheel is mounted on a spring carrier. A curved slot in the spring carrier limits axle travel.'},
    {id:'WO 2025/123456 A1',title:'Seal assembly',locator:'Figure 2',excerpt:'The wheel assembly uses a seal to reduce dust penetration and wear in a housing with a replaceable bushing.'}
  ]
});
function invalid(change){
  const input=brief();
  change(input,input.records[0]);
  assert.throws(()=>normalizeCustom(input),{message:'invalid custom sources'});
}
test('custom intake keeps only normalized, typed public fields and a stable canonical link',()=>{
  const source=brief();
  source.ignore='no';
  source.records[0].title='\t Elastomer  \n spacer  ';
  source.records[0].privateNotes='omit';
  const result=normalizeCustom(source);
  assert.deepEqual(Object.keys(result),['question','records']);
  assert.deepEqual(result.records.map(r=>r.id),['US1234567B2','EP123450A1','WO2025123456A1']);
  assert.deepEqual(Object.keys(result.records[0]),['id','title','locator','excerpt']);
  assert.equal(result.records[0].title,'Elastomer spacer');
  assert.deepEqual(normalizeCustom(result),result);
  assert.equal(customTopic(source).records[0].url,'https://patents.google.com/patent/US1234567B2/en');
});
test('custom form enforces record bounds, kind codes, text bounds, active-content and secret screening',()=>{
  assert.throws(()=>normalizeCustom(null));
  for(const records of [null,{},[],new Array(3),brief().records.slice(0,2),new Array(9).fill(brief().records[1])]){
    invalid(b=>{b.records=records});
  }
  for(const id of ['1234567','USA1234567A1','US1234567','US1234567-B1.htm','US1234567/B2/../secret','US1234A/1@',String(24),'ＵＳ１２３４５６７Ｂ２'.repeat(8)]){
    invalid((b,r)=>{r.id=id});
  }
  for(const question of ['tiny','a'.repeat(9),'input '.repeat(31),null,[],{},'1111 22222222']){
    invalid(b=>{b.question=question});
  }
  for(const [key,value] of [['locator','?'],['locator','a'.repeat(101)],['title','one'],['title','b'.repeat(241)],['excerpt','bit too short'],['excerpt','sample '.repeat(215)],['excerpt','xyzz'.repeat(50)],['excerpt',42]]){
    invalid((b,r)=>{r[key]=value});
  }
  for(const unsafe of ['<IMG src=x>', '＜b＞', 'name@host.test', 'www.host.org', 'https://localhost/home','sk_live_demo_secret_12345','api_key=ab12','\u200Bhidden','\u202Eevil','SECRET=abc','密码：样本','&lt;b&gt;']){
    invalid((b,r)=>{r.excerpt+=' '+unsafe});
  }
});
test('duplicate IDs and near-identical source passages are rejected before checkout',()=>{
  invalid((b,r)=>{r.id='ep_123450_a1'});
  invalid((b,r)=>{r.excerpt=b.records[1].excerpt});
  invalid((b,r)=>{r.excerpt=b.records[1].excerpt.toUpperCase().replaceAll(' ',' - ')+'!'});
  invalid((b,r)=>{r.excerpt=b.records[1].excerpt.replace('curved','curvy')});
});
test('custom analysis is deterministic and identifies supplied wording without inventing family data',()=>{
  const input=brief(),original=structuredClone(input);
  const topic=customTopic(input);
  assert.deepEqual(customTopic(input),topic);
  assert.deepEqual(input,original);
  assert.equal(topic.origin,'customer');
  assert.deepEqual(topic.question,[input.question,input.question]);
  assert.match(topic.keywords[1],/caster wheel/);
  assert.match(topic.records[0].mechanism[1],/EP123450A1/);
  assert.match(topic.records[1].route[1],/spring carrier/);
  assert.match(topic.records[0].test[1],/peak acceleration/);
  assert.match(topic.records[2].test[1],/performance drift/);
  assert.equal(new Set(topic.records.map(r=>r.test[1])).size,3);
  assert.ok(topic.records[2].fit.includes('reliability'));
  for(const row of topic.records){
    for(const k of ['locator','route','mechanism','gap','test']){
      assert.equal(row[k].length,2);
      assert.ok(row[k].every(Boolean));
    }
    assert.equal(row.priority+row.published+row.family,'');
    assert.ok(row.fit.every(k=>Object.hasOwn(topic.priorities,k)));
    assert.match(row.mechanism[1],/unverified/);
  }
});
test('Chinese evidence and a mixed-language source can be compared without translating source passages',()=>{
  const b=brief();
  b.question='如何减少饮水杯的漏液？';
  b.records[0]={id:'CN101001A',title:'翻转杯盖密封装置',locator:'权利要求1',excerpt:'本装置包括翻转杯盖、硅胶阀和水杯主体，硅胶阀在外力解除时回到闭合位置以减少密封面漏液。'};
  const result=customTopic(b);
  assert.match(result.experiment[0],/泄漏量/);
  assert.match(result.records[0].test[0],/泄漏量/);
  assert.equal(result.records[0].excerpt,b.records[0].excerpt);
  assert.match(result.records[0].mechanism[0],/用户提供，未核实/);
});
test('custom reports retain exact numeric cues, disambiguate measurements and tolerate absent fit signals',()=>{
  const b={...brief(),stage:'review',market:'EP'};
  b.records[1].excerpt+=' A 2.75 mm stop is provided.';
  b.records[2].excerpt='A soft elastomer lining surrounds the entire wheel shaft above a pivoting arm and a roller bearing.';
  const report=buildReport(customTopic(b),b);
  assert.equal(report.families,0);
  assert.equal(report.topic.records[2].fit.length,0);
  assert.match(report.topic.records[2].mechanism[1],/No explicit priority cues/);
  assert.match(report.topic.records[1].gap[1],/2.75 mm/);
  assert.match(report.topic.records[1].gap[1],/input, target or measured/);
  assert.match(report.topic.records[1].mechanism[1],/mounted/);
  assert.equal(report.ranking.length,3);
  assert.deepEqual(JSON.parse(JSON.stringify(report)),report);
});
test('eight independent sources fit payload limits without truncation or invented metadata',()=>{
  const b={...brief(),stage:'review',market:'US'};
  b.records=Array.from({length:8},(_,i)=>({
    id:'CN10234'+i+'A',title:'Example component '+i,locator:'[000'+i+']',
    excerpt:Array.from({length:1500},(_,k)=>String.fromCharCode(0x4e00+i*1500+k)).join('')
  }));
  const result=buildReport(customTopic(b),b);
  assert.equal(result.ranking.length,8);
  assert.equal(result.topic.records[7].excerpt,b.records[7].excerpt);
  assert.ok(Buffer.byteLength(JSON.stringify(b))<65536);
  assert.ok(Buffer.byteLength(JSON.stringify(result))<350000);
});
