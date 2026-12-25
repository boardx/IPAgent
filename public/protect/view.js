import {options, sources, buildPlan, exportText, record} from './plan.js'
import {offerFeedback} from '../patents/feedback.js'

const byId = id => document.getElementById(id)
const form = byId('builder')
const result = byId('result')
let lang = new URLSearchParams(location.search).get('lang') === 'zh' ? 'zh' : 'en'
const t = (en, zh) => lang === 'zh' ? zh : en
const experts = () => '/experts/?lang=' + lang
let plan
function read() {
  const data = new FormData(form)
  const {fields, signals} = options(lang)
  return {
    ...Object.fromEntries(Object.keys(fields).map(key => [key, data.get(key)])),
    ...Object.fromEntries(['created', ...Object.keys(signals)].map(key => [key, data.getAll(key)])),
  }
}
function render(state = {}) {
  const {fields, regions, signals} = options(lang)
  const list = Object.entries(regions)
  const check = (key, id, title) => `<input type="checkbox" name="${key}" value="${id}" aria-label="${title}" ${state[key]?.includes(id) ? 'checked' : ''}>`
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'
  byId('section').textContent = t('Patent strategy','专利策略')
  byId('title').textContent = t('Before you file','申请专利之前')
  document.title = byId('title').textContent + ' · IPAgent'
  byId('intro').textContent = t('Prepare a consultation brief. Compare markets, filing routes and what to keep confidential without describing your invention.', '无需描述发明细节。比较目标市场与申请途径，梳理保密事项，生成可带给专利专业人士的咨询清单。')
  byId('brand').href = byId('home').href = '/?lang=' + lang
  byId('home').textContent = t('Patent research','专利检索')
  byId('experts').href = experts()
  byId('experts').textContent = t('Find a professional','找专业人士')
  byId('language').textContent = t('中文','English')
  form.innerHTML = `<div class="grid">
    <section>
      <h2><span>01</span> ${t('Your situation','当前情况')}</h2>
      ${Object.entries(fields).map(([key, [label, values]]) => `<label class="field">${label}
        <select name="${key}">${Object.entries(values).map(([id, text]) => `<option value="${id}" ${state[key] === id ? 'selected' : ''}>${text}</option>`).join('')}</select>
      </label>`).join('')}
    </section>
    <section>
      <h2><span>02</span> ${t('Where the work took place','发明在哪里完成')}</h2>
      <p>${t('Select all development locations. Leave unknowns blank.', '可多选研发地点。尚未确认的项目留空即可。')}</p>
      <div class="locations">${list.map(([id, title]) => `<label>${check('created', id, t('Developed in ','研发地点 · ') + title)}${title}</label>`).join('')}</div>
      <h2><span>03</span> ${t('Markets to consider','希望评估的市场')}</h2>
      <p>${t('Mark why each market matters. Include planned activity.', '勾选每个市场值得考虑的原因，可包括计划中的业务。')}</p>
      <table>
        <thead><tr><th scope="col">${t('Market','市场')}</th>${Object.values(signals).map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
        <tbody>${list.map(([id, title]) => `<tr><th scope="row">${title}</th>${Object.entries(signals).map(([key,label]) => `<td><label>${check(key, id, title + ' · ' + label)}</label></td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </section></div>
    <div class="actions">
      <p>${t('Plan details stay here. We count generation, downloads and optional feedback. No legal advice or deadline calculation.', '规划选项仅在本页处理。统计生成和下载次数，可自愿反馈。此工具不提供法律意见或计算期限。')}</p>
      <button type="reset">${t('Clear','清空')}</button>
      <button class="primary" type="submit">${t('Build my brief','生成咨询清单')} →</button>
    </div>`
}

function show() {
  plan = buildPlan(read(), lang)
  result.innerHTML = `<div class="actions"><h2 id="brief" tabindex="-1">${plan.title}</h2>
    <button id="print">${t('Print','打印')}</button>
    <button id="download" class="primary">${t('Download .txt','下载 .txt')}</button></div>
    <p class="notice">${plan.caution}</p>
    <dl>${plan.context.map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${plan.sections.map(([title, rows]) => `<section class="block"><h3>${title}</h3><div>
      ${rows.map(row => `<article><h4>${row.title}</h4><p>${row.text}</p>
        ${row.refs.map(ref => `<a class="source" target="_blank" rel="noopener noreferrer" href="${sources[ref][1]}">${sources[ref][0]} ↗</a>`).join('')}
      </article>`).join('')}</div></section>`).join('')}
    <div class="actions">
      <a class="primary" href="${experts()}">${t('Find a professional','查找专业人士')} →</a>
      <a href="/project/?lang=${lang}&amp;src=protect" target="_blank" rel="noreferrer">${t('Patent comparison pack · US$199','专利对比研究包 · US$199')} →</a>
      <p>${t('You decide who sees your brief. Nothing is sent to a professional.', '由你决定与谁分享。清单不会自动发送给任何专业人士。')}</p>
      <a href="#builder">${t('Edit choices','修改选择')} ↑</a>
    </div>`
  result.hidden = false
  byId('print').onclick = () => window.print()
  byId('download').onclick = () => {
    const file = document.createElement('a')
    file.href = URL.createObjectURL(new Blob(['\ufeff', exportText(plan)], {type:'text/plain;charset=utf-8'}))
    file.download = 'ipagent-brief-' + lang + '.txt'
    file.click()
    setTimeout(() => URL.revokeObjectURL(file.href), 30000)
    record(navigator, fetch, 'ip_plan_export')
    offerFeedback(byId('download').closest('.actions'),lang==='zh')
  }
}
function clearPlan() {
  result.hidden = true
  result.replaceChildren()
  plan = undefined
}
form.addEventListener('input', clearPlan)
form.addEventListener('reset', event => {
  event.preventDefault()
  clearPlan()
  render()
})
form.addEventListener('submit', event => {
  event.preventDefault()
  show()
  byId('brief').focus({preventScroll: true})
  result.scrollIntoView({block:'start'})
  record(navigator, fetch, 'ip_plan')
})
byId('language').onclick = () => {
  const state = read()
  lang = t('zh','en')
  history.replaceState(null, '', '?lang=' + lang)
  render(state)
  if (plan) show()
}
render()
