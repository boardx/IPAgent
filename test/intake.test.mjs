import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, publication, record, merge, stats, eligible, matrix, brief, url, MAX } from '../public/evidence/model.js'
import {cases} from '../public/patents/cases.js'

test('publication identity preserves kind codes and handles Google links and Lens identifiers',()=>{
  for(const item of ['EP 0227762 B1','EP_0227762_B1_19900411','EP0227762B1','ep-0227762-b1','https://patents.google.com/patent/EP0227762B1/de'])assert.equal(publication(item),'EP0227762B1')
  assert.equal(publication('US 7,195,322 B2'),'US7195322B2')
  assert.equal(publication('WO 2023/123456 A1'),'WO2023123456A1')
  for(const item of ['','US','12345','<script>','http://tracker.test/US7195322B2','javascript:alert(1)'])assert.equal(publication(item),'')
  const docs=parse('EP0227762B1\nEP-0227762-B1, WO2023123456A1 US123456A1\nEP0227762').docs
  assert.deepEqual(merge([],docs).docs.map(d=>d.id),['EP0227762B1','WO2023123456A1','US123456A1','EP0227762'])
  assert.equal(merge([],docs).duplicates,1)
})
test('Google-style BOM, query preamble, quotes, embedded linefeeds, invalid IDs and assignee',()=>{
  const raw='\uFEFFSearch URL,https://patents.google.com/?q=wheel\r\nid,title,assignee,priority date,publication date,abstract\r\nUS-7195322-B2,"Wheel, ""quiet""",A,2001-11-12,2005-04-04,"one\ntwo"\r\ninvalid,X,,,,'
  const {docs:[d],invalid}=parse(raw)
  assert.equal(invalid,1)
  assert.equal(d.title,'Wheel, "quiet"')
  assert.equal(d.abstract,'one\ntwo')
  assert.equal(d.published,'2005-04-04')
  assert.equal(d.priority,'2001-11-12')
  assert.equal(d.applicant,'A')
  assert.equal(url(d),'https://patents.google.com/patent/US7195322B2/en')
})
test('Lens style, component fields, localized headers and family counts by scheme',()=>{
  const rows=parse('Jurisdiction\tDoc Number\tKind\tEarliest Priority Claim Date\tSimple Family ID\nEP\t0227762\tB1\t1990-01-01\t12\nEP\t0227762\tA1\t1990-01-01\t12').docs
  assert.equal(rows[0].id,'EP0227762B1')
  assert.equal(rows[0].priority,'1990-01-01')
  const cn=parse('公开（公告）号;标题;申请人;专利族ID\nCN10001234A;脚轮;甲;12\nCN10001235A;脚轮;甲;').docs
  assert.equal(cn[1].applicant,'甲')
  assert.deepEqual(stats(rows.concat(cn)),{families:2,unknown:1,reviewed:0})
})
test('roundtrip worksheet retains evidence and rejects unsafe formulas and active HTML',()=>{
  const example=record({id:'US1234567A1',title:'</h2><script>alert(1)</script>',tag:'spring',locator:'claim 1',mechanism:'bend, then\nrestore',gap:'never "hot"',family:'001',scheme:'simple'})
  const [d]=parse(matrix([example],'public question','two tests')).docs
  assert.deepEqual(d,example)
  assert.deepEqual(parse(matrix([d],'q','e')),{docs:[example],invalid:0,problem:'q',experiment:'e'})
  const html=brief([example],'<script>','<img src=x>',false)
  assert.ok(!/<script|<img|<iframe/i.test(html))
  assert.match(html,/&lt;script&gt;/)
  assert.match(html,/default-src 'none'/)
  for(const attack of ['=1+1','\t+sum(A1)','-5','@run','\uFEFF=1','\u200B@foo','＋1','＝1',' \t-3']){
    const csv=matrix([{...d,title:attack}],'','')
    assert.ok(csv.includes('"'+ "'"+attack+'"'))
  }
})
test('two located mechanisms required, and case examples never count',()=>{
  const a=record({id:'US123444A',locator:'claim 1',mechanism:'hinge'})
  const b=record({id:'EP123444A',locator:'fig 1',mechanism:'latch'})
  assert.equal(eligible([a]),false)
  assert.equal(eligible([a,{...b,locator:' '}]),false)
  assert.equal(eligible([a,b]),true)
  for(const c of cases){
    const docs=c.records.map(item=>record({...item,demo:true}))
    assert.ok(docs.every(Boolean))
    assert.equal(eligible(parse(matrix(docs,'','')).docs),false)
  }
})
test('bounded input and malformed CSV give actionable failures without truncation',()=>{
  assert.throws(()=>parse('US12345A\n'.repeat(MAX+1)),/limit/)
  assert.throws(()=>parse('id,title\nUS12345A,"unterminated'),/quote/)
  assert.throws(()=>parse('\0'),/limit/)
  assert.equal(parse('bad title').invalid,1)
  assert.equal(parse('Lens ID,Title\n123-456-789,Hello\n').docs.length,0)
})

test('ambiguous worksheet columns cannot move a note into a selected abstract',()=>{
  for(const raw of [
    'id,title,abstract,gap\nUS1234567B2,Title,private note',
    'id,title,abstract,gap\nUS1234567B2,Title,public,note\nUS1234568B2,Title,private note,public,note',
    'Publication Number\tTitle\tAbstract\tGap\nUS1234567B2\tTitle\tprivate note',
    'id,title,abstract,ＡＢＳＴＲＡＣＴ\nUS1234567B2,Title,private note,public',
    'id;标题;摘要;Abstract\nUS1234567B2;Title;private note;public',
    'id,Publication ID,title\nUS1234567B2,US1234568B2,Title',
    'id,title,IPAgent source,IPAgent Source\nUS1234567B2,Title,user,demo',
    'id,title,other,Other\nUS1234567B2,Title,one,two'
  ])assert.throws(()=>parse(raw),{message:'columns'})
  assert.throws(()=>parse('id,title,abstract\nUS1234567B2,"Title"bad,note'),/quote/)
})

test('trailing empty fields, quoted cells, example markers and plain ID lists stay distinct',()=>{
  const raw='\uFEFF\r\nID\tTitle\tIPAgent source\tAbstract\r\n'+
    'US1234567B2\t"Wheel\t""guard"""\t DEMO \t\r\n'+
    'US1234568B2\tWheel\tＤｅｍｏ\t\r\n'+
    'US1234569B2\tWheel\tuser\t'
  const {docs}=parse(raw)
  assert.equal(docs[0].title,'Wheel\t"guard"')
  assert.deepEqual(docs.map(d=>d.demo),[true,true,false])
  assert.ok(docs.every(d=>d.abstract===''))
  assert.equal(parse('id,title,abstract\nUS1234567B2,Title,').docs[0].abstract,'')
  const list=parse('  US1234567B2,US1234567B2\tEP1234567A1\n  ')
  assert.deepEqual(list.docs.map(d=>d.id),['US1234567B2','US1234567B2','EP1234567A1'])
  assert.equal(list.invalid,0)
})

import {compareTerms, guidance, builder, appendPlan} from '../public/evidence/analysis.js'

test('local comparison links literal terms to publication and field while ignoring notes and stop words',()=>{
  const a=record({id:'EP100001B1',title:'A Solar Panel Cleaning System',abstract:'Flexible scraper',mechanism:'private text'})
  const b=record({id:'EP100002B1',title:'Compressed air nozzle apparatus',abstract:'A solar panel with an air nozzle'})
  const c=record({id:'EP100003B1',title:'A method and apparatus',mechanism:'Solar panel'})
  const result=compareTerms([a,b,c])
  assert.ok(result.ready)
  assert.deepEqual(result.shared.map(i=>i.word),['solar panel'])
  assert.deepEqual(result.shared[0].hits.map(h=>[h.doc.id,h.fields]),[[a.id,['title']],[b.id,['abstract']]])
  assert.ok(result.sources[0].distinct.some(v=>v.word==='flexible scraper'))
  assert.ok(result.sources[1].distinct.some(v=>v.word==='air nozzle'))
  assert.ok(!result.sources[2].readable)
  assert.ok(!guidance([a,b,c],false).includes('private text'))
  assert.ok(guidance([a,b,c],false).includes(url(b)))
  assert.match(guidance([a,b,c],false),/cannot establish novelty/)
  assert.ok(!compareTerms([a,c]).ready)
  assert.ok(!compareTerms([a,c]).sources[0].distinct.length)
})
test('Chinese title and abstract comparison, missing sources and unsafe markup',()=>{
  const a=record({id:'CN101001A',title:'一种太阳能电池板清洁装置',abstract:'旋转刷'})
  const b=record({id:'CN101002A',title:'一种太阳能电池板清洁方法'})
  assert.ok(compareTerms([a,b]).shared.some(v=>v.word.includes('电池')))
  assert.ok(!compareTerms([a,b]).shared.some(v=>v.word==='一种'))
  assert.match(guidance([a,b],true),/缺摘要/)
  const bad={id:'"><img src=x onerror=alert(1)>',title:'<script>hijack()</script>',abstract:'z'.repeat(13000)}
  const html=guidance([a,b,bad],false)
  assert.doesNotMatch(html,/<script|<img/i)
  assert.match(html,/12,000/)
  assert.match(guidance([record({id:'CN001A'})],false),/add the published titles/)
})
test('experiment builder appends explicitly without overwriting or duplicating notes',()=>{
  const prior='Preserve these notes.  \n'
  const values={control:'A',change:'Added pad',conditions:'same load',runs:'10',metric:'dB',threshold:'3 dB lower'}
  const en=appendPlan(values,prior,false)
  assert.ok(en.ok)
  assert.ok(en.text.startsWith(prior))
  for(const v of Object.values(values))assert.ok(en.text.includes(v))
  assert.match(appendPlan(values,prior,true).text,/各重复 10 次/)
  assert.equal(appendPlan(values,en.text,false).text,en.text)
  assert.equal(appendPlan({...values,runs:'-1'},prior,true).text,prior)
  assert.equal(appendPlan({...values,metric:'  '},prior,true).text,prior)
  assert.ok(!appendPlan(values,'x'.repeat(3990),false).ok)
  assert.doesNotMatch(builder({control:'"><img src=x onerror=alert(1)>'},false),/<img/)
})
