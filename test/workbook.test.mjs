import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../public/catalog.json' with {type:'json'};
import {example,translate,source,clean,search,validIds,toggle,rubric,clue,fresh,restore,
  labels,assess,outcome,sensitivity,verdict,csv,csvCell} from '../public/workbook/model.js';
import {offline} from '../public/workbook/export.js';
import {sheetRequest} from '../public/workbook/editor.js';

const {rows,checked}=catalog;
const items=example.map(id=>rows.find(r=>r.id===id));
const data={items,checked,orderId:'private-order-id',key:'private-access-key'};
const code=readFileSync('public/workbook/editor.js','utf8');

test('01 published fiber-optics example is an actual three-record source set',()=>{
  assert.ok(validIds(example,rows,true));
  for(const item of items){
    assert.match(item.title,/fiber optic/i);
    assert.match(source(item.id),/^https:\/\/technology\.nasa\.gov\/patent\/[A-Z0-9-]+$/);
  }
  assert.equal(clean('Fast&#8212;twice &amp; low power'),'Fast—twice & low power');
});
test('02 find exact NASA identifiers and topics in both languages',()=>{
  for(const id of ['TOP2-197','TOP8-95','LAR-TOPS-79'])assert.equal(search(rows,id.toLowerCase(),'en')[0].id,id);
  assert.ok(search(rows,'电池','zh').some(r=>/battery/i.test(r.title)));
  assert.ok(search(rows,'fiber optic','en').length>1);
  assert.deepEqual(search(rows,'never-ever-match-97376346','zh'),[]);
  assert.equal(search(rows,'','en').length,rows.length);
});
test('03 guide deep links must contain exactly three distinct catalog IDs',()=>{
  const ids='LAR-TOPS-395,LAR-TOPS-378,MSC-TOPS-40'.split(',');
  assert.equal(validIds(ids,rows,true),true);
  for(const bad of [[],ids.slice(0,2),[...ids,'x'],[ids[0],ids[1],ids[0]],[ids[0],ids[1],'foreign'],null,{}])
    assert.equal(validIds(bad,rows,true),false);
});
test('04 local shortlist preserves order, caps at three and allows swaps',()=>{
  const ids=example.reduce((acc,id)=>toggle(acc,id,rows),[]);
  assert.deepEqual(ids,example);
  assert.deepEqual(toggle(ids,'TOP2-197',rows),example);
  assert.deepEqual(toggle(toggle(ids,ids[0],rows),'TOP2-197',rows),[ids[1],ids[2],'TOP2-197']);
  assert.deepEqual(toggle([],null,rows),[]);
  assert.match(code,/read\('localStorage','ipa:saved'\)/);
  assert.match(code,/save\('localStorage',selection,ids\)/);
});
test('05 changing a candidate resets order consent and cannot silently lock the set',()=>{
  assert.match(code,/agree\.checked=false;[\s\S]+agree\.disabled=ids\.length!==3;[\s\S]+confirm\.disabled=true/);
  assert.match(code,/if\(busy\|\|!agree\.checked\|\|!validIds\(ids,rows,true\)\)return/);
  assert.match(code,/ids=toggle\(ids,id,rows\);\s*refresh\(\)/);
  assert.match(code,/await lock\(\[\.\.\.ids\]\)/);
});
test('06 only credentials and selected IDs go to the private route, never query or edits',async()=>{
  const calls=[];
  const send=async(...args)=>{calls.push(args);return {ok:true,json:()=>({unselected:true})}};
  assert.deepEqual(await sheetRequest('secret',undefined,send),{unselected:true});
  await sheetRequest('secret',example,send);
  assert.deepEqual(calls.map(c=>JSON.parse(c[1].body)),[{key:'secret'},{key:'secret',ids:example}]);
  for(const [url,init] of calls){
    assert.equal(url,'/api/sheet');
    assert.equal(init.method,'POST');
    assert.equal(init.redirect,'error');
    assert.equal(init.referrerPolicy,'no-referrer');
    assert.equal(init.cache,'no-store');
  }
});
test('07 loss of a lock response requires reading the order before another attempt',async()=>{
  for(const status of [400,403,409,500]){
    let calls=0;
    await assert.rejects(sheetRequest('secret',example,async()=>{calls++;return {ok:false,status}}));
    assert.equal(calls,1);
  }
  assert.match(code,/failure\(root,t,\(\)=>load\(\)\)/);
});
test('08 each cue is a catalog sentence with no fabricated gaps or ratings',()=>{
  for(const item of rows)for(const rule of rubric('zh')){
    const text=clue(item.summary,rule.cues);
    if(text)assert.ok(clean(item.summary).includes(text));
  }
  assert.equal(clue('No markers here.',rubric('en')[1].cues),'');
  assert.match(clue(items[0].summary,rubric('en')[1].cues),/100 times/);
  assert.ok(fresh().scores.flat().every(s=>s===null));
});
test('09 weights change only the importance of a dimension and normalize to 100',()=>{
  assert.equal(assess([2,0,0],[3,5,2]).min,30);
  assert.equal(assess([2,0,0],[5,3,2]).min,50);
  for(let x=1;x<=5;x++)for(let y=1;y<=5;y++)for(let z=1;z<=5;z++){
    assert.equal(assess([2,2,2],[x,y,z]).min,100);
  }
});
test('10 pending reviews have explicit score intervals, including a real zero',()=>{
  assert.equal(outcome(items[0],0,fresh(),'en').score,'0–100%');
  const state=fresh();
  state.scores[0]=[2,null,0];
  assert.equal(outcome(items[0],0,state,'en').score,'30–80%');
  state.scores[0]=[0,0,0];
  assert.equal(outcome(items[0],0,state,'en').score,'0%');
  assert.equal(sensitivity(state),null);
  assert.match(verdict(items,state,'zh'),/6 项未评估/);
});
test('11 highest weighted gap suggests a question using the local target',()=>{
  const state=fresh();
  state.targets[1]='±2 mm';
  assert.match(outcome(items[0],0,state,'en').ask,/±2 mm.*baseline/);
  state.scores[0]=[0,1,1];
  assert.equal(assess(state.scores[0],state.weights).next,0);
  assert.match(outcome(items[0],0,state,'zh').ask,/工况/);
  state.scores[0]=[2,2,2];
  assert.match(outcome(items[0],0,state,'en').ask,/independent/);
});
test('12 compare equal and user weights without selecting an arbitrary winner on ties',()=>{
  const state=fresh();
  state.weights=[5,1,1];
  state.scores=[[2,0,0],[0,2,2],[0,2,2]];
  assert.deepEqual(sensitivity(state),{primary:[0],equal:[1,2],changed:true});
  assert.ok(verdict(items,state,'en').includes(example[1]+' / '+example[2]));
  state.weights=[1,1,1];
  assert.equal(sensitivity(state).changed,false);
});
test('13 draft validation permits local hand edits and rejects corrupt/out-of-range state',()=>{
  const state=fresh();
  state.notes[0]='访谈问题';
  assert.deepEqual(restore(JSON.parse(JSON.stringify(state))),state);
  for(const bad of [null,{...state,weights:[0,1,2]},{...state,scores:[[8,0,1]]},{...state,targets:[1,2,3]},
    {...state,notes:['','', 'z'.repeat(601)]}])assert.deepEqual(restore(bad),fresh());
  assert.match(code,/save\('sessionStorage',draft,state\)/);
  assert.doesNotMatch(code,/save\('localStorage',draft/);
});
test('14 spreadsheet export keeps nine review rows, source references and inert notes',()=>{
  const state=fresh();
  for(const formula of ['+1',' @X','-5','\t1','\n=1','＝1'])assert.ok(csvCell(formula).startsWith('"\''));
  state.notes[0]='=2+"3"';
  const doc=csv(data,state,'zh');
  assert.equal(doc.split('\r\n').length,10);
  assert.equal(doc[0],'\uFEFF');
  assert.ok(doc.includes('"\'=2+""3"""'));
  assert.ok(doc.includes(source(example[2])));
  assert.ok(!doc.includes(data.key)&&!doc.includes(data.orderId));
});
test('15 offline report escapes notes and criteria, contains no access token or order ID',()=>{
  const state=fresh();
  state.notes[0]='</p><script>alert(1)</script>';
  state.targets[0]='<img src=x>';
  const doc=offline(data,state,'en',false);
  assert.doesNotMatch(doc,/<script|<img|private-order-id|private-access-key|\/api\//i);
  assert.match(doc,/&lt;script&gt;/);
  assert.match(doc,/&lt;img src=x&gt;/);
  assert.match(doc,/default-src 'none'/);
  assert.equal((doc.match(/<article>/g)||[]).length,3);
  assert.match(code,/field.selectedOptions\?\.\[0\]\?\.textContent\?\?field\.value/);
});
test('16 bilingual exports use matching values and distinguish the public example',()=>{
  const state=fresh();
  assert.notEqual(labels('en')[0],labels('zh')[0]);
  assert.equal(translate('zh')('EN','中文'),'中文');
  for(const lang of ['en','zh']){
    const demo=offline(data,state,lang,true),paid=offline(data,state,lang,false);
    const marker=lang==='en'?'Free example':'免费示例';
    assert.ok(demo.includes(marker)&&!paid.includes(marker));
    assert.ok(paid.includes(labels(lang)[3])&&csv(data,state,lang).includes(labels(lang)[3]));
    assert.ok(demo.includes('0–100%')&&paid.includes('0–100%'));
  }
});
