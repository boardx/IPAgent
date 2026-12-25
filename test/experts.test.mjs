import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {guide, quoteTotal, track} from '../public/experts/model.js'

const authorities = {
  us:'oedci.uspto.gov', cn:'dlgl.cnipa.gov.cn', jp:'www.benrishi-navi.com', ep:'www.epo.org',
  kr:'reg.kpaa.or.kr', gb:'ipreg.org.uk', ca:'cpata-cabamc.ca', au:'www.ttipattorney.gov.au'
}
test('every jurisdiction and task uses the right directory and a non-confidential enquiry in both languages', () => {
  for (const zh of [true, false]) {
    const g = guide(zh)
    for (const [regions, host] of Object.entries(authorities)) {
      for (const services of ['search','draft','abroad','fto','license']) {
        const result = g.match({regions, services, fields:'medical', stages:'launch'})
        const url = new URL(result.region[2])
        assert.equal(url.hostname,host)
        assert.equal(url.protocol,'https:')
        assert.equal(url.search,'')
        assert.equal(result.legal, ['fto','license'].includes(services))
        for (const item of [g.regions[regions][0],g.services[services][0],g.fields.medical,g.stages.launch,result.question,result.role]) {
          assert.ok(result.text.includes(item))
        }
        assert.match(result.text,zh ? /利益冲突/ : /conflict check/)
        assert.match(result.text,zh ? /未委托/ : /does not instruct/)
        assert.match(result.text,zh ? /书面范围/ : /written scope/)
      }
    }
    assert.equal(g.match({regions:'__proto__',fields:'private',services:'toString'}).text,g.match().text)
  }
})
test('quotes distinguish missing values from free costs and respect currency precision',() => {
  assert.equal(quoteTotal(['0','12.09','0','100','0.01'],'USD'),112.10)
  assert.equal(quoteTotal(Array(5).fill('0'),'EUR'),0)
  assert.equal(quoteTotal(Array(4).fill('1'),'CNY'),null)
  for (const invalid of ['',' ','-1','1.005','NA','1e2','1,000','123456789012']) {
    assert.equal(quoteTotal(['12',invalid,'0','0','0'],'USD'),null)
  }
  for (const code of ['JPY','KRW']) {
    assert.equal(quoteTotal(Array(5).fill('28000'),code),140000)
    assert.equal(quoteTotal(Array(5).fill('1.20'),code),null)
  }
})
test('only two content-free counters and no client storage', async () => {
  const calls = []
  const send = async (...args) => calls.push(args)
  for (const event of ['ip_directory','ip_brief']) {
    track(event,{doNotTrack:'1'},send)
    track(event,{globalPrivacyControl:true},send)
    track(event,{},send)
  }
  track('disclosure',{},send)
  assert.equal(calls.length,2)
  assert.deepEqual(calls.map(([,init])=>JSON.parse(init.body)), [{event:'ip_directory'},{event:'ip_brief'}])
  for (const [url,init] of calls) {
    assert.equal(url,'/api/event')
    assert.equal(init.method,'POST')
    assert.equal(init.credentials,'omit')
    assert.equal(init.referrerPolicy,'no-referrer')
  }
  const code = await readFile(new URL('../public/experts/view.js',import.meta.url),'utf8')
  assert.doesNotMatch(code,/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|mailto:/)
  assert.match(code,/rel="noopener noreferrer"/)
})
