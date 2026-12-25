import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cases } from '../public/patents/cases.js'
import { renderCase } from '../scripts/patent-cases.mjs'

for(const item of cases) for(const lang of ['en','zh']) {
  const url = '/cases/' + (lang === 'zh' ? 'zh/' : '') + item.id + '/'
  test('Static patent case and local handoffs ' + url, () => {
    const html = readFileSync(new URL('../public' + url + 'index.html', import.meta.url),'utf8')
    const index = lang === 'zh' ? 0 : 1
    assert.equal(html,renderCase(item,lang),'Regenerate using node scripts/patent-cases.mjs')
    assert.ok(html.includes('rel="canonical" href="https://ipagent.boardx.workers.dev' + url + '"'))
    assert.equal((html.match(/hreflang=/g) || []).length,2)
    assert.ok(html.includes(item.question[index]))
    assert.ok(html.includes(item.experiment[index]))
    for(const record of item.records){
      assert.ok(html.includes(record.url))
      assert.ok(html.includes(record.family))
      assert.ok(html.includes(record.locator[index]))
    }
    for(const dest of ['/','/evidence/']) assert.ok(html.includes('href="' + dest + '?lang=' + lang + '&amp;case=' + item.id + '"'))
    assert.doesNotMatch(html,/<script|<form|stripe|undefined|noindex/i)
  })
}
