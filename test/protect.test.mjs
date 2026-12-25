import test from 'node:test'
import assert from 'node:assert/strict'
import {buildPlan, exportText, options, sources, record} from '../public/protect/plan.js'

test('filing checks follow work locations independently from sales', () => {
  const market = buildPlan({sales:['CN','US'], making:['JP'], rivals:['EP']})
  assert.ok(market.refs.includes('jp') && market.refs.includes('ep'))
  assert.ok(!market.refs.includes('cn') && !market.refs.includes('us'))
  const mixed = buildPlan({created:['CN','US'], sales:['JP'], disclosure:'public', team:'institution', filing:'filed'}, 'zh')
  for (const code of ['cn','rules','us','foreign','jp','patent']) assert.ok(mixed.refs.includes(code))
  const brief = exportText(mixed)
  for (const text of ['保密审查','境外申请许可','资助项目','优先权链','已公开','日本 · 销售','/experts/?lang=zh']) assert.ok(brief.includes(text))
  assert.ok(!mixed.refs.includes('ep'))
})

test('prior PCT, pending disclosure, hidden know-how and budget affect next questions', () => {
  const plan = buildPlan({filing:'pct', disclosure:'planned', team:'sme', visibility:'hidden', budget:'lean'})
  const text = exportText(plan)
  for (const phrase of ['national or regional entry', 'before release', 'staff, suppliers', 'one specific country', 'internal processes']) assert.ok(text.includes(phrase))
  assert.ok(!text.includes('12-month'))
  assert.ok(plan.refs.includes('time'))
  assert.equal(plan.sections[2][1][0].refs[0], 'secret')
})

test('unselected markets stay unresolved and arbitrary input is never exported', () => {
  const plan = buildPlan({created:['unsafe'], rivals:['unsafe'], filing:'toString', budget:'__proto__', notes:'unsafe'})
  const text = exportText(plan)
  assert.ok(!text.includes('unsafe'))
  assert.match(text, /Markets still open/)
  assert.match(text, /Needs checking/)
  assert.ok(text.includes('/experts/?lang=en'))
  assert.ok(!text.includes('undefined'))
})

test('both languages export complete and consistent official references', () => {
  for (const lang of ['zh', 'en']) {
    const {fields, regions} = options(lang)
    for (const [key,[, choices]] of Object.entries(fields)) {
      for (const value of Object.keys(choices)) {
        const plan = buildPlan({[key]:value, created:Object.keys(regions), sales:Object.keys(regions)},lang)
        const text = exportText(plan)
        assert.ok(!text.includes('undefined'))
        plan.refs.forEach((id, i) => {
          const [title, href] = sources[id]
          assert.ok(text.includes('[' + (i+1) + '] ' + title + ' ' + href))
          assert.match(href, /^https:\/\/www\.(wipo\.int|cnipa\.gov\.cn|uspto\.gov|jpo\.go\.jp|epo\.org)\//)
        })
      }
    }
  }
})

test('events are optional and contain no choices', () => {
  const sent=[]
  const send = async (path,init) => sent.push({path,init})
  record({globalPrivacyControl:true},send,'ip_plan')
  record({doNotTrack:'1'},send,'ip_plan_export')
  record({},send,'ip_plan:US')
  assert.equal(sent.length,0)
  for (const event of ['ip_plan','ip_plan_export']) {
    record({},send,event)
    const {path,init}=sent.at(-1)
    assert.equal(path, '/api/event')
    assert.deepEqual(JSON.parse(init.body), {event})
    assert.equal(init.credentials, 'omit')
    assert.equal(init.referrerPolicy, 'no-referrer')
  }
})
