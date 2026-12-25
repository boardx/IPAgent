import {esc,isDemo} from './utils.js'
import {renderReport} from './report.js'
import {renderImport} from './import.js'

export function views(lang,catalog,form){
 const zh=lang==='zh', t=(a,b)=>zh?a:b, v=a=>Array.isArray(a)?a[zh?0:1]:a
 const priorities={performance:t('性能','Performance'),retrofit:t('改装兼容','Retrofit compatibility'),reliability:t('可靠性','Reliability'),cost:t('成本','Cost')}
 const stages={prototype:t('原型验证','Prototyping'),production:t('生产准备','Production'),review:t('技术评审','Technical review')}
 const markets={US:t('美国','United States'),CN:t('中国大陆','Mainland China'),EP:t('欧洲','Europe'),JP:t('日本','Japan'),KR:t('韩国','South Korea'),other:t('其他地区','Other')}
 const pick=(key,name,set)=>`<label class="field">${name}<select id="${key}" name="${key}">${Object.entries(set).map(([k,label])=>`<option value="${esc(k)}" ${k===form[key]?'selected':''} ${key==='secondary'&&k===form.priority?'disabled':''}>${esc(label)}</option>`).join('')}</select></label>`
 const date=s=>new Date(s).toLocaleString(zh?'zh-CN':'en-US',{dateStyle:'medium',timeStyle:'short'})
 const note=t('自动分析公开资料，不提供实时全球检索、法律意见、侵权或可专利性结论、申请代理或技术许可。','Automated analysis of public sources. No live global search, legal opinion, infringement or patentability determination, filing or license.')
 const scope=t('一个课题，一次付款。30 天内可重新打开和下载同一份报告。','One project, one payment. Reopen and download the same report for 30 days.')
 const button=(id,label,cls='')=>`<button type="button" id="${id}" class="${cls}">${label}</button>`
 const hero=()=>`<div class="hero"><div>
   <div class="eyebrow">${t('单项目专利研究包','Single-project patent research')}</div>
   <h1>${t('下一步，哪条技术路线值得验证？','Which approach should you test next?')}</h1>
   <p class="lead">${t('比较文献依据、取舍和风险。给研发团队一份可执行的试验计划和一份与专利专业人士讨论的清单。','Compare the evidence and trade-offs. Take a test plan to your engineering team and a checklist to your patent adviser.')}</p>
 </div><div class="price"><div><span>US$</span><strong>199</strong><span>${t('一次性','once')}</span></div><p>${scope}</p>
 ${button('sample',t('免费阅读完整样例 ↗','Read a full sample ↗'),'light')}
 <a class="public-sample" target="_blank" rel="noopener noreferrer" href="/project/sample/${t('zh/','')}">${t('打开公开样例与试算表 ↗','Open public sample and test log ↗')}</a></div></div>
 <section id="sampleView" hidden></section>`
 const custom=()=>`<div class="own">
 ${renderImport(lang)}
 <p>${t('提供 3–8 篇不同文献。系统按摘录中的用词比对和生成核查问题，不检索或验证全文、所属专利族或法律状态。请勿输入网址、个人信息、未公开发明或受限制资料。','Provide 3–8 distinct publications. Text cues in your excerpts guide comparisons and review questions. Full text, families and legal status are not fetched or verified. Exclude URLs, personal details, unpublished inventions and restricted material.')}</p>
 <label class="field">${t('公开问题 · 8–180 字符','Public technical question · 8–180 characters')}<input id="question" minlength="8" maxlength="180" required value="${esc(form.question)}"></label>
 ${form.records.map((r,i)=>`<fieldset data-row="${i}"><legend>${t('文献','Publication')} ${i+1}</legend>
 <div class="two"><label class="field">${t('公开号（含种类代码）','Publication ID with kind code')}<input required data-name="id" maxlength="44" placeholder="US7195322B2" value="${esc(r.id)}"></label>
 <label class="field">${t('原文定位','Source locator')}<input required data-name="locator" minlength="2" maxlength="100" placeholder="${t('例如，权利要求 1','e.g. Claim 1')}" value="${esc(r.locator)}"></label></div>
 <label class="field">${t('原文标题','Publication title')}<input required data-name="title" minlength="4" maxlength="240" value="${esc(r.title)}"></label>
 <label class="field">${t('可分享的原文摘录 · 40–1,500 字符','Permitted excerpt · 40–1,500 characters')}<textarea required rows="4" data-name="excerpt" minlength="40" maxlength="1500">${esc(r.excerpt)}</textarea></label>
 ${form.records.length>3?`<button type="button" data-remove="${i}">${t('移除','Remove')} ${i+1}</button>`:''}</fieldset>`).join('')}
 ${form.records.length<8?button('add',t('+ 增加文献','+ Add publication')):''}</div>`
 const builder=paid=>{
   const topics=Object.fromEntries(catalog.topics.map(x=>[x.id,v(x.title)]))
   topics.custom=t('自带 3–8 篇公开文献','Supply 3–8 public excerpts')
   const subject=catalog.topics.find(item=>item.id===form.topic)
   const demo=isDemo(form)
   return `<form id="builder" autocomplete="off" spellcheck="false">
    <section class="panel">
     <h2><em>01</em>${t('界定研究范围','Choose your sources')}</h2>
     ${pick('topic',t('研究课题','Research topic'),topics)}
     ${subject?`<p class="question">${esc(v(subject.question))}</p>
      <details><summary>${t('查看固定文献集','Inspect the fixed source set')} · ${subject.count}</summary>
       ${subject.records.map(r=>`<p class="ref"><a target="_blank" rel="noopener noreferrer" href="https://patents.google.com/patent/${encodeURIComponent(r.id)}/en">${esc(r.id)} ↗</a> ${esc(r.title)}</p>`).join('')}
      </details>
      <p class="fine">${t('使用这五篇文献及预编注释，按你的优先级排序。下拉菜单中也可选择自带文献。','Uses these five publications with prepared annotations. Your priorities change the review order. You can also supply your own excerpts above.')}</p>`:custom()}
    </section>
    <section class="panel">
     <h2><em>02</em>${t('设定决策条件','Set your priorities')}</h2>
     <div class="two">${pick('priority',t('首要目标','Primary goal'),priorities)}${pick('secondary',t('次要约束','Second priority'),priorities)}
       ${pick('stage',t('研发阶段','Project stage'),stages)}${pick('market',t('关注市场','Market to review'),markets)}</div>
     <p class="fine">${t('市场选项用于整理咨询问题，不会自动检索当地专利。','Your market guides the consultation checklist. It does not trigger a local patent search.')}</p>
    </section>
    <section class="panel finish">
     <h2><em>03</em>${paid?t('确认并生成','Confirm and generate'):t('核对范围与报价','Review the scope')}</h2>
     <p>${t('中英文报告含技术路线排序、原文定位、对照试验、后续检索和咨询问题。支持下载 HTML、CSV 或打印。','Receive a bilingual report with ranked approaches, source locators, a comparison test, follow-up searches and questions for counsel. Download HTML and CSV or print.')}</p>
     <p class="fine">${note}</p>
     ${demo?`<p class="warning">${t('该配置与免费样例相同。请直接看样例，或选择另一组条件。','This configuration is the free sample. Read it free or change your selection.')}</p>${button('freeDemo',t('查看样例','View sample'))}`:''}
     <label class="check"><input type="checkbox" id="consent" required><span>${t('我确认只提交获准使用的公开资料，并同意 BoardX 保存本次项目。报价有效期 7 天，发起付款后最多额外保留 3 天待确认。付款后项目保留 30 天。','I have permission to submit these public, non-sensitive materials. BoardX may store this project for a 7-day quote, up to 3 more days for payment confirmation, and 30 days after purchase.')}</span></label>
     <button class="primary" type="submit" id="${paid?'select':'quote'}" ${demo?'disabled':''}>${paid?t('锁定课题并生成报告 →','Lock project and generate →'):t('获取免费报价 →','Get a free quote →')}</button>
     <span class="fine">${paid?t('已付款。确认后不能换题。','Paid. Your selection is final.'):t('此步骤不扣款。','No charge at this step.')}</span>
     <p id="configMsg" role="alert"></p>
    </section></form>`
 }
 const quote=q=>{
   const spec=q.scope||form
   const ids=q.scope?.ids||(form.topic==='custom'?form.records:catalog.topics.find(x=>x.id===form.topic).records).map(r=>r.id)
   return `<section class="panel ticket" id="quoted" tabindex="-1">
   <div class="eyebrow">BoardX · IPAgent · ${t('报价单','Quote')}</div>
   <h2>${esc(v(q.summary))}</h2>
   <p class="number">${esc(q.quote)}</p>
   <p>${t('有效至','Valid until')} ${date(q.validUntil)} · ${t('本地时间','local time')}</p>
   <div class="total"><strong>US$199</strong>${scope}</div>
   <p>${esc([priorities[spec.priority],priorities[spec.secondary],stages[spec.stage],markets[spec.market]].join(' · '))}</p>
   <p>${spec.topic==='custom'?t('自带原文摘录','Supplied excerpts'):t('预先筛选的五篇文献','Five preselected publications')} · ${ids.map(esc).join(' · ')}</p>
   <p>${t('自动生成的双语技术对比、试验方案与咨询清单。支付确认后网页交付，另发私密访问邮件。请保存报价编号用于找回。','Automated bilingual comparison, test plan and consultation checklist. Access online after payment confirmation and receive a private email link. Save your quote ID for recovery.')}</p>
   <p class="fine">${note}</p>
   <p class="fine">${t('请指定一人付款。报告将发送至结账邮箱，原报价人不会另收副本。请勿重复支付。','Designate one payer. The report goes to the checkout email only. If your team has paid, do not pay again.')}</p>
   <div class="row no-print">${q.scope?'<a href="/project/?lang='+lang+'">'+t('另建项目','Start a different project')+'</a>':button('edit',t('修改项目','Edit project'))}${button('print',t('打印或保存报价','Print or save quote'))}</div>
   ${q.code?`<details class="handoff no-print"><summary>${t('稍后付款或交给采购同事','Pay later or share with a buyer')}</summary>
     <p>${t('请单独保存报价链接。持有人可查看文献号与选项，付款后可见全部提交材料。只交给有权查看材料的同事。链接随报价到期或成交失效。','Save this link separately from the printout. It shows document IDs and settings. Its holder can pay and receive the entire submission. Share only with an authorized buyer. The link expires on payment or at the quote deadline.')}</p>
     ${button('saveQuote',t('复制私密报价链接','Copy private quote link'))}
     <input id="manualQuote" readonly hidden aria-label="${t('私密报价链接','Private quote link')}"><p id="linkState" role="status"></p>
   </details>`:''}
   ${q.available?`<div class="no-print"><label class="check"><input type="checkbox" id="agreed"><span>${t('我确认选择和范围，同意一次性支付 US$199，付款后无法换题。Stripe 处理付款。BoardX 将使用结账邮箱交付报告，并保留邮箱摘要用于订单找回。退款或争议问题请联系支持。','I confirm this scope and a one-time US$199 payment. My selection locks at purchase. Stripe processes payment. BoardX uses my checkout email for delivery and keeps a digest for recovery. Contact support about refunds or disputes.')}</span></label>
   <button class="primary" id="buy" disabled>${t('前往 Stripe 支付 US$199 →','Pay US$199 via Stripe →')}</button><p id="buyMsg" role="alert"></p></div>`:`<p class="warning">${t('目前可报价，暂未开放结账。未扣款。','Quotes are available. Checkout is currently closed. No charge was made.')}</p>`}
   </section>`
 }
 const report=(item,example)=>`<section class="ticket panel" id="delivery">
 <div class="eyebrow">${example?t('完整免费样例','Full free sample'):t('已付款 · 报告已就绪','Paid · Report ready')}</div>
 ${example?'':`<p class="number">${t('订单','Order')} ${esc(item.orderId)}</p>
 <p>${t('访问截止','Access until')} ${date(item.expiresAt)} · ${t('本地时间','local time')}</p>`}
 <div class="row no-print">${button('html',t('下载 HTML','Download HTML'),'primary')}${button('csv',t('下载 CSV','Download CSV'))}${button('print',t('打印','Print'))}
 ${example?button('closeSample',t('关闭样例','Close sample')):button('copy',t('复制私密链接','Copy private link'))}</div>
 ${example?'':`<p class="fine no-print">${t('请保管好访问链接，任何持有人均可打开报告。','Keep the link private. Anyone with it can read this report.')}</p><p id="copied" role="status"></p>`}
 <div id="report">${renderReport(item.report,lang)}</div>
 <div class="row no-print">${example?button('back',t('定制自己的项目 →','Build your own project →'),'primary'):button('repeat',t('开始另一项研究 →','Start another project →'),'primary')}</div>
 </section>`
 return {builder,quote,hero,report,button,date}
}
