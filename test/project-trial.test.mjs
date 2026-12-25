import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sample} from '../src/research/package.js'
import {trialMarkup,trialRows,trialPaste,trialResult} from '../public/project/sample/trial.js'

test('sample trial and both teaching cases match the free report decision rule',()=>{
  const report=sample()
  assert.equal(report.topic.id,'luggage')
  assert.match(report.topic.experiment[1],/15 kg.*10 times.*1 m\/s.*3 dB\(A\).*1 m.*no rise in mean pulling force/)
  assert.deepEqual(trialResult(trialRows()),{state:'hold',means:[68.4,65.2,7.8,8],drop:3.2,rise:0.2})
  assert.deepEqual(trialResult(trialRows(true)),{state:'pass',means:[68.4,65.2,7.8,7.7],drop:3.2,rise:-0.1})
  const a=trialRows(),b=trialRows(true)
  assert.deepEqual(a.map(row=>row.slice(0,3)),b.map(row=>row.slice(0,3)))
})

test('exact limits pass, a 0.001 miss on either mean blocks and sign reversal is not a drop',()=>{
  const rows=Array.from({length:10},()=>['68.6','65.6','7.10','7.1'])
  assert.deepEqual(trialResult(rows),{state:'pass',means:[68.6,65.6,7.1,7.1],drop:3,rise:0})
  rows[3][1]='65.61'
  assert.equal(trialResult(rows).drop,2.999)
  assert.equal(trialResult(rows).state,'hold')
  rows[3][1]='65.59'
  rows[9][3]='7.11'
  assert.deepEqual(trialResult(rows),{state:'hold',means:[68.6,65.599,7.1,7.101],drop:3.001,rise:.001})
  rows[9][3]='7.09'
  assert.equal(trialResult(rows).state,'pass')
  assert.equal(trialResult(rows.map(([a,b,c,d])=>[b,a,c,d])).state,'hold')
})

test('missing or invalid cells invalidate the result without echoing user text or returning stale means',()=>{
  for(const bad of [null,undefined,NaN,Infinity,0,'NaN','-4','200.01','1e2','1,1','2.999','12 N','123dB(A)','1.1.2',' ','','+1','<svg>']){
    const data=trialRows(true)
    data[9][3]=bad
    assert.deepEqual(trialResult(data),{state:'invalid',row:10,column:4})
  }
  for(const invalid of [null,[],trialRows().slice(0,9),[...trialRows(),[]],Array(10),trialRows().map(r=>r.slice(0,3))]){
    assert.equal(trialResult(invalid).state,'invalid')
  }
})

test('spreadsheet paste accepts exactly ten complete rows and four tab-delimited columns',()=>{
  const rows=trialRows()
  const tsv=rows.map(row=>row.join('\t')).join('\r\n')+'\r\n'
  assert.deepEqual(trialPaste(tsv),rows)
  assert.deepEqual(trialPaste(tsv.replaceAll('\r','')),rows)
  for(const text of [null,'',tsv.replaceAll('\t',','),tsv.replace('68.8',''),tsv.replace('7.9','7.9N'),
    'Control\tPatch\tControl\tPatch\n'+tsv,tsv.slice(0,-5),tsv+'\t\t\t',tsv+'\n',tsv.repeat(30)]){
    assert.equal(trialPaste(text),null)
  }
})

test('bilingual static version includes the full readings and explanation without JS, forms or remote resources',()=>{
  for(const lang of ['zh','en']){
    const page=trialMarkup(lang)
    assert.equal((page.match(/<td>/g)||[]).length,40)
    assert.equal((page.match(/<th scope="row">/g)||[]).length,10)
    assert.match(page,/id="trial-result" data-state="hold"/)
    assert.match(page,/3\.2 dB\(A\)/)
    assert.match(page,/\+0\.2 N/)
    assert.match(page,/class="trial-controls" hidden/)
    assert.match(page,lang==='zh'?/教学假设.*算术平均.*声能平均.*重测/:/invented readings.*arithmetic mean.*sound energy averaging.*Repeat/)
    assert.doesNotMatch(page,/<(?:input|form|script|iframe)|href=|src=|NaN|undefined|Infinity/)
  }
  const src=readFileSync(new URL('../public/project/sample/trial.js',import.meta.url),'utf8')
  assert.doesNotMatch(src,/\b(?:fetch|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|WebSocket|indexedDB|postMessage|cookie|location)\b/)
})
