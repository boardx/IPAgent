import {guide, quoteTotal, track} from './model.js'

const lang = new URLSearchParams(location.search).get('lang')
const zh = lang === 'zh' || (lang !== 'en' && navigator.language.startsWith('zh'))
const t = (en, cn) => zh ? cn : en
const locale = t('en', 'zh')
const data = guide(zh)
const $ = id => document.getElementById(id)
const controls = {
  regions:t('Where do you need support?', '需要哪个地区的服务？'),
  services:t('What do you need?', '需要办理什么事项？'),
  fields:t('Technical field', '技术领域'),
  stages:t('Project stage', '项目阶段')
}
const select = key => `<label>${controls[key]}<select id="${key}" autocomplete="off">${
  Object.entries(data[key]).map(([value, label]) => `<option value="${value}">${Array.isArray(label) ? label[0] : label}</option>`).join('')
}</select></label>`
const quote = (i, column) => `<input id="${column}${i}" aria-label="${column} · ${data.costs[i]}" autocomplete="off" inputmode="decimal" maxlength="14" placeholder="—">`

document.documentElement.lang = t('en', 'zh-CN')
document.title = t('Find a patent professional', '寻找专利专业人士') + ' · IPAgent'
$('app').innerHTML = `
<header><nav class="wrap">
  <a class="brand" href="/?lang=${locale}"><img src="/mark.svg" width="30" height="30" alt="">IPAgent</a>
  <a href="/?lang=${locale}">${t('Search', '专利检索')}</a>
  <a href="/protect/?lang=${locale}">${t('Filing plan', '申请规划')}</a>
  <a id="lang" href="?lang=${t('zh','en')}" lang="${t('zh','en')}">${t('中文','EN')}</a>
</nav></header>
<main class="wrap">
  <div class="intro"><div>
    <p class="eyebrow">${t('IPAgent / Professional directories', 'IPAgent / 专业名录')}</p>
    <h1>${t('Find a patent professional', '寻找专利专业人士')}<span>.</span></h1>
    <p>${t('Choose a market and task. Check credentials, draft your first enquiry and compare written quotes without uploading your invention.', '选定市场与任务，找到资质核验入口、起草首次询价信并比较书面报价。无需上传发明内容。')}</p>
  </div><img src="/art/sensor.svg" alt="" width="168" height="120"></div>
  <div class="finder">
    <section class="options">
      <h2>${t('Your project', '你的项目')}</h2>
      <div class="pairs">${Object.keys(controls).map(select).join('')}</div>
      <p>${t('Use broad categories only. If a disclosure or filing date is approaching, seek qualified advice promptly. This tool does not calculate deadlines.', '只选择大致类别。若临近公开或申请日期，请尽快寻求合资格人士的意见。此工具不计算期限。')}</p>
    </section>
    <section class="result" aria-live="polite">
      <p class="eyebrow">01 / ${t('Who to look for', '适合联系的专业角色')}</p>
      <h2 id="role"></h2>
      <p id="directoryHint"></p>
      <a id="directory" target="_blank" rel="noopener noreferrer"></a>
      <p id="legal" hidden>${t('Start with a lawyer authorised in the specific market. A patent directory alone cannot verify authority for legal opinions or contract work.', '优先联系在具体市场有相应执业资格的律师。仅凭专利名录无法核实出具法律意见或处理合同的权限。')}</p>
      <div class="question"><strong>${t('Ask before hiring', '委托前先问')}</strong><p id="question"></p></div>
    </section>
  </div>
  <p class="limits">${t('Use these external directories to identify candidates. Confirm current status, scope and conflicts independently. IPAgent provides no rankings, referrals or legal advice.', '外部名录用于寻找候选人，请独立核实当前执业状态、业务权限与利益冲突。IPAgent 不做排名、转介或提供法律意见。')}</p>
  <div class="tools">
    <section>
      <p class="eyebrow">02 / ${t('First contact', '首次联系')}</p>
      <h2>${t('Non-confidential enquiry', '非保密询价信')}</h2>
      <p>${t('Check the recipient’s identity first. Wait for conflict clearance, confidentiality arrangements and a secure channel before sharing sensitive details.', '先核实收件人身份。完成利益冲突审查，确认保密安排及安全渠道后，再考虑提供敏感信息。')}</p>
      <div class="actions"><button id="copy">${t('Copy enquiry', '复制询价信')}</button><button id="download">${t('Download .txt','下载 .txt')}</button></div>
      <div id="status" role="status"></div>
      <div id="draft" tabindex="0" role="region" aria-label="${t('Enquiry preview','询价信预览')}"></div>
      <p class="note">${t('Generated from the four choices above. Review before sending. Nothing is sent automatically.', '根据上方四项选择生成。发送前请自行检查，系统不会自动联系任何人。')}</p>
    </section>
    <section>
      <p class="eyebrow">03 / ${t('Cost check', '成本核对')}</p>
      <h2>${t('Compare two quotes', '比较两份报价')}</h2>
      <p>${t('Use one currency. Enter 0 for a confirmed zero or a cost already included elsewhere. Leave unknowns blank and ask for clarification.', '请使用同一币种。确认免费或已计入其他项目时填 0。缺项请留空并请对方补充。')}</p>
      <div class="currency"><label for="currency">${t('Currency', '计价币种')}</label>
        <select id="currency" autocomplete="off">${['USD','CNY','EUR','GBP','JPY','KRW','CAD','AUD','NZD'].map(code => `<option>${code}</option>`).join('')}</select>
        <button id="reset">${t('Clear amounts','清空金额')}</button>
      </div>
      <table><thead><tr><th scope="col">${t('Cost','费用')}</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
      <tbody>${data.costs.map((name,i)=>`<tr><th scope="row">${name}</th><td>${quote(i,'A')}</td><td>${quote(i,'B')}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">${t('Total','合计')}</th><td id="totalA">—</td><td id="totalB">—</td></tr></tfoot></table>
      <label class="check"><input type="checkbox" id="same" autocomplete="off">${t('Both quotes cover the same work, time period and currency.', '两份报价的工作范围、时间跨度和币种一致。')}</label>
      <div id="difference" role="status"></div>
    </section>
  </div>
  <footer>${t('Your selections, enquiry and amounts stay in this tab unless you copy or download. Directory opens and enquiry exports can be counted without that content. No auto-save.', '选项、询价信和金额仅在当前页面处理，不自动保存。仅统计名录点击和询价信导出事件，不包含这些内容。')} <a href="/protect/?lang=${locale}">${t('Review your filing plan', '复核申请规划')} →</a></footer>
</main>`

function refresh() {
  const {region, question, legal, role, text} = data.match(Object.fromEntries(Object.keys(controls).map(key => [key,$(key).value])))
  $('role').textContent = role
  $('directoryHint').textContent = region[3]
  $('directory').href = region[2]
  $('directory').textContent = t('Open directory','打开名录') + ' · ' + region[1] + ' ↗'
  $('question').textContent = question
  $('legal').hidden = !legal
  $('draft').textContent = text
  $('draft').scrollTop = 0
  $('status').textContent = ''
}
const regionKey = location.hash.slice(1)
$('regions').value = Object.hasOwn(data.regions, regionKey) ? regionKey : t('us','cn')
for (const key of Object.keys(controls)) $(key).addEventListener('change', refresh)
refresh()

$('directory').addEventListener('click', () => track('ip_directory'))
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('draft').textContent)
    $('status').textContent = t('Copied. No message sent.', '已复制。尚未发送。')
    track('ip_brief')
  } catch {
    $('status').textContent = t('Select the text below to copy manually.', '请选中下方正文手动复制。')
    $('draft').focus()
  }
})
$('download').addEventListener('click', () => {
  try {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff', $('draft').textContent], {type:'text/plain;charset=utf-8'}))
    link.download = 'IPAgent-enquiry-' + locale + '.txt'
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    link.click()
    $('status').textContent = t('Download requested. Check your downloads.', '已请求下载，请查看下载列表。')
    track('ip_brief')
  } catch {
    $('status').textContent = t('Download unavailable. Copy the text below.', '下载不可用，请复制下方正文。')
  }
})

const inputs = document.querySelectorAll('td input')
function compare() {
  const currency = $('currency').value
  const money = new Intl.NumberFormat(locale, {style:'currency',currency})
  const [a,b] = ['A','B'].map(col => {
    const total = quoteTotal(data.costs.map((_,i) => $(col+i).value),currency)
    $('total'+col).textContent = total === null ? '—' : money.format(total)
    return total
  })
  $('difference').textContent = [a,b].includes(null)
    ? t('Fill both columns with non-negative amounts. Use digits without grouping. JPY and KRW take whole units.', '两栏均须填入非负金额，不加千位分隔符。日元、韩元使用整数。')
    : !$('same').checked ? t('Confirm the scope and currency to see the difference.', '请确认范围和币种后查看差额。')
    : t('Difference','差额') + ' · ' + money.format(Math.abs(a-b))
}
for (const input of inputs) input.addEventListener('input', compare)
$('same').addEventListener('change', compare)
$('currency').addEventListener('change', () => { $('same').checked = false; compare() })
$('reset').addEventListener('click', () => {
  for (const input of inputs) input.value = ''
  $('same').checked = false
  compare()
})
compare()
