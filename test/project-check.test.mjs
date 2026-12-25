import test from 'node:test'
import assert from 'node:assert/strict'
import {checkProject,normalizeCustom} from '../public/project/check.js'
import {asBrief} from '../public/project/utils.js'
import {validated} from '../src/research/package.js'

// Synthetic input, no network or browser storage.
const form=()=>({
  topic:'custom',priority:'performance',secondary:'reliability',market:'US',stage:'prototype',
  question:'How can we reduce mechanical vibration?',
  records:[
    {id:'us-111222-B2',title:'Wheel assembly',locator:'Claim 4',excerpt:'A wheel is coupled to an axle through a compliant polymer spacer that absorbs road vibration.'},
    {id:'EP 456123 A1',title:'Coil spring',locator:'[0028]',excerpt:'A compression spring sits between two bearing housings. The spring carrier limits vertical displacement under load.'},
    {id:'ＣＮ２０３４５６Ｕ',title:'减振结构',locator:'附图 2',excerpt:'本装置使用双层橡胶圈和隔振垫将金属支架与外壳连接，隔振垫通过定位孔固定在金属支架内。'}
  ]
})

function compare(b,expected){
  const issues=checkProject(b,'en')
  assert.deepEqual(issues.map(v=>v.field),expected)
  if(expected.length){
    assert.throws(()=>validated(b),/invalid custom sources/)
    assert.throws(()=>normalizeCustom(b),/invalid custom sources/)
  }else{
    const {question,records}=validated(b)
    assert.deepEqual(normalizeCustom(b),{question,records})
  }
}

test('preflight skips fixed topics and preserves a valid bilingual brief without changing the form',()=>{
  assert.deepEqual(checkProject({topic:'solar',records:[]},'zh'),[])
  const original=form(),copy=structuredClone(original)
  compare(original,[])
  compare(asBrief(original),[])
  assert.deepEqual(original,copy)
  assert.deepEqual(normalizeCustom(original).records.map(r=>r.id),['US111222B2','EP456123A1','CN203456U'])
})

test('issues point to the correct fields in form order in both languages, omitting submitted text',()=>{
  const b=form()
  b.question='https://PRIVATE.invalid'
  Object.assign(b.records[1],{id:'PRIVATE',title:'PRIVATE@example.invalid',locator:'-',excerpt:'PRIVATE'})
  b.records[2].excerpt+='PRIVATE\u202E'
  const expected=['question','records.1.id','records.1.locator','records.1.title','records.1.excerpt','records.2.excerpt']
  compare(b,expected)
  for(const lang of ['zh','en']){
    const issues=checkProject(b,lang)
    assert.deepEqual(issues.map(x=>x.field),expected)
    for(const {message} of issues){
      assert.match(message,lang==='zh'?/\p{Script=Han}/u:/[a-z]/)
      assert.doesNotMatch(message,/PRIVATE|example\.invalid|\u202E/)
    }
  }
})

test('repeated normalized IDs and near-identical passages name the earlier publication and current row',()=>{
  const b=form()
  b.records[2].id='ＵＳ１１１２２２Ｂ２'
  b.records[2].excerpt=b.records[1].excerpt.toUpperCase().replace('CARRIER','CARRIERS')
  compare(b,['records.2.id','records.2.excerpt'])
  for(const lang of ['zh','en']){
    const [id,excerpt]=checkProject(b,lang)
    assert.match(id.message,/3.*1/)
    assert.match(excerpt.message,/3.*2/)
  }
  b.records[2]=form().records[2]
  compare(b,[])
})

test('preflight and quote validation reject unsafe and malformed input, including Unicode variants',()=>{
  for(const [key,values] of Object.entries({
    question:['short','A'.repeat(181),'1111 2222','你好你好你好你好','How to measure? ＜tag＞'],
    id:['US123456','WO12345A123','1','Ａ'.repeat(45),null],
    locator:['1','.....','p'.repeat(101),'&lt;Fig. 1&gt;'],
    title:['abc','\x00Text','name@host.invalid','\u200Bhidden','X'.repeat(241),'ﷺ'.repeat(50)],
    excerpt:['word '.repeat(30), 'A'.repeat(1501),null,...['api_key=private','\uD800','host.test','\u200D','密码：私人'].map(s=>form().records[0].excerpt+s)]
  })){
    for(const value of values){
      const b=form()
      if(key==='question')b.question=value
      else b.records[0][key]=value
      compare(b,[key==='question'?key:'records.0.'+key])
    }
  }
})

test('preflight accepts minimum text lengths and handles missing or out-of-bounds record sets',()=>{
  const b=form()
  b.question='Drag rpm'
  Object.assign(b.records[0],{title:'Axle',locator:'p1',excerpt:b.records[0].excerpt.slice(0,39)+'.'})
  compare(b,[])
  for(const records of [null,{},[],b.records.slice(0,2),new Array(9)]){
    compare({...b,records},['records.0.id'])
    assert.match(checkProject({...b,records},'zh')[0].message,/3–8/)
  }
  compare({...b,records:[b.records[0],null,b.records[2]]},['records.1.id'])
})
