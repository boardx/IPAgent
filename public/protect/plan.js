// Only these fixed choices enter a brief. No names, descriptions or dates.
export const sources = {
  patent: ['WIPO · Patent FAQ', 'https://www.wipo.int/en/web/patents/faq_patents'],
  pct: ['WIPO · PCT FAQ', 'https://www.wipo.int/en/web/pct-system/faqs/faqs'],
  time: ['WIPO · PCT time limits', 'https://www.wipo.int/en/web/pct-system/texts/time_limits'],
  foreign: ['WIPO · National security', 'https://www.wipo.int/en/web/pct-system/texts/nat_sec'],
  cn: ['CNIPA · 专利法 第19条', 'https://www.cnipa.gov.cn/art/2020/11/23/art_524_171347.html'],
  rules: ['CNIPA · 实施细则 第8条', 'https://www.cnipa.gov.cn/art/2023/12/21/art_3317_189352.html'],
  us: ['USPTO · Licensing and review', 'https://www.uspto.gov/patents/invention-secrecy'],
  ep: ['EPO · European applications', 'https://www.epo.org/en/new-to-patents/how-to-apply-for-a-patent'],
  jp: ['JPO · Applications', 'https://www.jpo.go.jp/e/faq/yokuaru/apply.html'],
  secret: ['WIPO · Trade secrets', 'https://www.wipo.int/en/web/trade-secrets'],
}

export function options(lang) {
  const t = (en, zh) => lang === 'zh' ? zh : en
  const fields = {
    team: [t('Who is preparing this?', '谁在做准备？'), {
      founder: t('Inventor or founder', '发明人或创业者'),
      sme: t('Small or midsize business', '中小企业'),
      institution: t('Enterprise or institution', '大型企业或研究机构'),
    }],
    filing: [t('Existing applications', '已有申请'), {
      unknown: t('Needs checking', '待核实'),
      none: t('No filing yet', '尚未申请'),
      filed: t('National or regional filing', '已有国家或地区申请'),
      pct: t('PCT application on file', '已提交 PCT 国际申请'),
    }],
    disclosure: [t('Public disclosure', '公开情况'), {
      unknown: t('Unsure who had access', '不确定谁可以看到'),
      private: t('Kept confidential', '一直保密'),
      planned: t('Demo, paper or launch planned', '准备演示、发表或上市'),
      public: t('Already shared publicly', '已公开'),
    }],
    visibility: [t('Can a buyer see how it works?', '买家能看出实现方式吗？'), {
      unknown: t('Needs testing', '待评估'),
      visible: t('Yes, from the product', '能从产品中看出'),
      hidden: t('Mostly internal know-how', '主要是内部工艺或诀窍'),
    }],
    budget: [t('Available budget', '预算范围'), {
      unknown: t('Need a cost breakdown', '需要先了解费用'),
      lean: t('One market to start', '起步只考虑一个市场'),
      broad: t('Can compare several markets', '有预算比较多个市场'),
    }],
  }
  const regions = {
    US: t('United States', '美国'), CN: t('China (mainland)', '中国大陆'),
    EP: t('Europe', '欧洲'), JP: t('Japan', '日本'), KR: t('South Korea', '韩国'), other: t('Other', '其他地区'),
  }
  const signals = {sales: t('Sales', '销售'), making: t('Production', '制造'), rivals: t('Competitors', '竞争对手')}
  return {fields, regions, signals}
}

export function buildPlan(input = {}, lang = 'en') {
  const t = (en, zh) => lang === 'zh' ? zh : en
  const {fields, regions, signals} = options(lang)
  const choice = {}
  const context = Object.entries(fields).map(([key, [label, values]]) => {
    choice[key] = Object.hasOwn(values, input[key]) && typeof input[key] === 'string' ? input[key] : Object.keys(values)[0]
    return [label, values[choice[key]]]
  })
  const selected = key => Object.keys(regions).filter(id => Array.isArray(input[key]) && input[key].includes(id))
  const locations = selected('created')
  const join = items => items.join(t(', ', '、'))
  context.push([t('Where inventive work happened', '发明工作地点'), join(locations.map(id => regions[id])) || t('To confirm', '待核实')])
  const checks = [], markets = [], routes = [], questions = []
  const card = (title, text, ...refs) => ({title, text, refs})
  const caution = t('For discussion with a qualified patent professional. No legal opinion, calculated deadline, filing or guarantee of protection. Keep the exported file private.',
    '供与有资质的专利专业人士讨论。未提供法律意见、计算期限、提交申请或保证获得保护。请妥善保管导出文件。')
  const exposure = {
    public: t('Promptly reconstruct each public demo, sale, post or paper. Keep the exact version, date and audience. Disclosure can affect novelty and exceptions differ by country. Ask counsel to check each market before sharing more.', '请尽快还原每次演示、销售、发帖或论文发表的日期、受众和版本。公开可能影响新颖性，各地例外不同。继续公开前请专业人士逐地核查。'),
    planned: t('Flag the next demo, paper or launch for review before release. Ask what to withhold, whether confidentiality terms are needed and whether to file first.', '发布前请将演示、论文或上市安排交给专业人士审核。确认哪些内容应保密、是否需要保密协议、是否应先申请。'),
    private: t('Maintain access controls and a private record of who has seen each version. Confirm confidentiality terms before outside discussions.', '保留访问权限记录，私下整理各版本的知情人。对外交流前核实保密约定。'),
    unknown: t('Check talks, pitches, customer trials and repositories. Record who could access each version, when, and under which confidentiality terms. Ask about disclosure risk before sharing more.', '检查演讲、路演、客户试用和代码库。记录各版本的可见范围、日期及保密约定。进一步分享前确认公开风险。'),
  }
  checks.push(card(t('Disclosure history', '公开记录'), exposure[choice.disclosure], 'patent'))
  const stage = {
    unknown: t('Ask collaborators and past advisers for filing receipts, reference numbers, priority claims and notices. Have counsel verify any open dates promptly.', '尽快向合作者和原代理人索取受理回执、申请号、优先权记录和通知书，请专业人士核实是否有待办期限。'),
    none: t('Privately list contributors and when each feature arose. Ask which office can receive the first filing and what evidence would support each feature.', '私下记录贡献人及每项改进形成的时间。核实首次申请可向哪个专利局提出、每个特征需要哪些支持材料。'),
    filed: t('Bring the earliest filing, receipts, amendments and later improvements. Have counsel promptly verify the priority chain, covered subject matter and dates for each next step.', '带上最早申请文本、回执、修改和后续改进记录。请专业人士尽快核实优先权链、支持范围和各项后续期限。'),
    pct: t('Prioritize national or regional entry review now. Gather the PCT receipt, priority documents, search opinion and all notices. Have counsel check each office’s requirements and dates separately.', '优先核对进入各国家或地区阶段的要求。整理 PCT 回执、优先权文件、检索意见和所有通知，尽快请专业人士逐局核实要求和期限。'),
  }
  checks.push(card(t('Filing record', '申请记录'), stage[choice.filing], 'pct', ...(choice.filing === 'pct' ? ['time'] : [])))
  checks.push(card(t('Where the work happened', '研发地点和境外申请'),
    t('Map each contributor’s location, residence and nationality privately. Before sending technical material abroad, ask which national security or first-filing rules apply to every location and applicant.', '私下整理每位贡献人的工作地点、居住地和国籍。跨境发送技术材料前，核实各地及各申请人涉及的安全审查和首次申请要求。'), 'foreign'))
  if (locations.includes('CN')) checks.push(card(t('China · confidentiality review', '中国 · 保密审查'),
    t('For inventions or utility models whose substantive technical content was completed in mainland China, verify the required confidentiality review procedure before filing abroad, including the PCT route.', '发明或实用新型的技术方案实质性内容在中国境内完成时，向外国申请专利前须核实并办理相应保密审查手续。请分别确认直接申请和 PCT 途径的程序。'), 'cn', 'rules'))
  if (locations.includes('US')) checks.push(card(t('United States · foreign filing', '美国 · 境外申请许可'),
    t('For an invention made in the US, ask whether a foreign filing license is required and whether any license covers the current material. Check export controls separately.', '对于在美国完成的发明，确认是否需要境外申请许可、已有许可是否覆盖当前版本，另行核查出口管制要求。'), 'us'))
  const owner = {
    founder: t('Who contributed before incorporation? Collect employment, cofounder and assignment agreements. Ask who may apply.', '公司成立前谁作出了贡献？整理雇佣、创始人和权利转让协议，核实谁有权申请。'),
    sme: t('Do contracts with staff, suppliers and customers address improvements? Bring current agreements and ask who can authorize filing and licensing.', '员工、供应商和客户合同如何约定改进成果？带上现有协议，确认谁有权决定申请和许可。'),
    institution: t('Who controls background IP and project results? Check grant reporting, joint research agreements, internal approvals and publication reviews with the IP office.', '既有知识产权和项目成果分别由谁控制？与知识产权部门核查资助项目报告、联合研发约定、内部批准及发表审查流程。'),
  }
  checks.push(card(t('Ownership and approvals', '权属与审批'), owner[choice.team]))

  const prompts = {
    sales: t('Gather customer demand and launch timing.', '整理需求证据和上市时间。'),
    making: t('Map factories, suppliers and contract restrictions.', '列出工厂、供应商和合同限制。'),
    rivals: t('Identify competing products and observable features.', '列出竞品和可从外部观察的特征。'),
  }
  for (const [id, label] of Object.entries(regions)) {
    const reasons = Object.keys(signals).filter(key => selected(key).includes(id))
    if (!reasons.length) continue
    const notes = reasons.map(key => prompts[key])
    if (id === 'EP') notes.push(t('Name the actual countries before comparing costs.', '比较费用前细分到具体国家。'))
    if (id === 'other') notes.push(t('Name each country privately and verify available routes.', '私下列出具体国家并确认可用途径。'))
    if (id === 'JP') notes.push(t('If based abroad, ask when a local patent administrator is needed.', '境外申请人请确认何时需委任当地专利管理人。'))
    markets.push(card(label + ' · ' + join(reasons.map(key => signals[key])), notes.join(t(' ', '')), ...(id === 'JP' ? ['jp'] : [])))
  }
  if (!markets.length) markets.push(card(t('Markets still open', '目标市场待定'),
    t('Start with the first paying customer, the main factory and the closest competitor. Identify the countries for each and mark uncertain assumptions.', '从首个付费客户、主要工厂和最接近的竞品入手。逐项标注所在国家及仍待验证的假设。')))
  const budget = {
    lean: t('Request a quote for one specific country first. Ask what would be lost by deferring others and when to revisit them.', '先索取一个具体国家的报价。询问推迟其他市场可能失去什么机会，以及何时需要复核。'),
    broad: t('Request side-by-side quotes for the same markets under separate filings and coordinated routes. Include translation, prosecution, validation and renewal costs.', '按相同市场组合分别索取单独申请与统一协调途径的报价。列入翻译、审查答复、生效和维持费用。'),
    unknown: t('Ask for a staged estimate of official charges, professional fees, translations and future renewal costs. Identify who can approve each stage.', '请对方分阶段估算官方费用、专业服务费、翻译和后续维持费用，并确认每一阶段由谁批准。'),
  }
  const pct = card(t('PCT · international phase', 'PCT · 国际阶段'),
    t('For eligible applicants, one international filing can provide a search and more time to choose participating markets. Budget for international fees, publication and later national or regional phases. Individual offices decide on grants.', '符合条件的申请人可通过一次国际申请获得检索结果，并有更多时间选择参与市场。需考虑国际阶段费用、申请公开及后续国家或地区阶段成本。授权由各国家或地区专利局决定。'), 'pct', 'time')
  const direct = card(t('Direct national applications', '直接向各国申请'),
    t('Compare separate applications when markets are known. Ask about local language, representation and examination costs for each country. Confirm any first-filing restrictions before choosing an office.', '目标明确时，可比较逐国直接申请。分别核实语言、当地代理及审查费用。选择受理局前先核查首次申请限制。'), 'pct', 'foreign')
  const paris = card(t('Paris priority · a link between filings', '巴黎公约优先权 · 衔接先后申请'),
    t('For patents, a qualifying first filing generally opens a 12-month priority period for the same invention. Ask whether a later direct, regional or PCT filing can claim that priority and which features it supports. Have the exact date checked.', '符合条件的首次发明专利申请通常涉及同一发明的 12 个月优先权期。确认后续直接、地区或 PCT 申请能否主张该优先权、支持哪些特征。具体期限请单独核实。'), 'pct')
  const entry = card(t('PCT · national or regional entry', 'PCT · 国家或地区阶段'),
    t('For each desired office, check entry status, translation, local representation and fees against the official record. Ask whether any later improvements need a separate assessment.', '逐局对照官方记录确认进入情况、翻译、当地代理和费用。询问后续改进是否需要单独评估。'), 'time', 'pct')
  const europe = card(t('Europe · national or EPO route', '欧洲 · 逐国或欧洲专利局途径'),
    t('Compare national filings with a European application examined centrally by the EPO. Specify countries and ask about validation, translations and possible unitary effect after grant.', '逐国申请可与欧洲专利局集中审查的欧洲申请比较。先确定具体国家，再核实授权后的生效、翻译及是否适合请求单一效力。'), 'ep')
  const secrecy = {
    hidden: t('For internal processes, compare patent publication with keeping know-how confidential. Document access limits, contracts and how independent development could change the decision.', '针对内部工艺，比较专利公开与保守技术秘密的取舍。记录访问限制、合同安排及他人独立开发的影响。'),
    visible: t('If buyers can reverse engineer the product, ask what could still remain secret. Separate observable features from internal process details and review confidentiality controls.', '若买家可能逆向分析产品，哪些内容仍可保密？区分外部可见特征与内部工艺，核查保密措施。'),
    unknown: t('Could a competitor independently develop or reverse engineer it? Compare what a patent application may publish with what you can realistically keep confidential.', '竞争对手能否独立开发或逆向分析？对照专利申请可能公开的内容，评估能够切实保密的部分。'),
  }
  const secret = card(t('Trade secret protection', '商业秘密保护'), secrecy[choice.visibility], 'secret', 'pct')
  if (choice.visibility === 'hidden') routes.push(secret)
  if (choice.filing === 'pct') routes.push(entry)
  else {
    if (choice.filing === 'filed') routes.push(paris)
    routes.push(direct)
    if (choice.filing !== 'filed') routes.push(paris)
    routes.push(pct)
  }
  if (!Object.keys(signals).some(key => selected(key).length) ||
      Object.keys(signals).some(key => selected(key).includes('EP'))) routes.push(europe)
  if (choice.visibility !== 'hidden') routes.push(secret)
  questions.push(card(t('Costs and decision points', '费用与决策节点'), budget[choice.budget]))
  questions.push(card(t('Evidence for a technical difference', '技术差异与依据'),
    t('Which features differ from the closest publications? Bring document numbers, relevant passages and a private comparison table. Ask separately about patentability and the risk of using third-party rights in each market.', '哪些特征有别于最接近的公开文献？准备文献号、相关段落和内部对照表。分别询问可专利性和在各市场实施技术涉及他人权利的风险。'), 'patent'))
  questions.push(card(t('Written next steps', '书面下一步'),
    t('Which jurisdictions can you personally handle, and where will local counsel be involved? Please list the responsible person, verified date, source and fee for each next action. Confirm conflicts and secure transfer arrangements before sharing details.', '您能直接处理哪些地区，哪些需要当地代理？请为每项后续行动列明负责人、经核实的日期、依据和费用。分享具体内容前先确认利益冲突及安全传输方式。')))
  const sections = [
    [t('Before you share or file', '公开或申请前先核实'), checks],
    [t('Evidence to gather by market', '逐个市场准备证据'), markets],
    [t('Options to compare', '可讨论的保护途径'), routes],
    [t('Questions for a professional', '与专业人士确认的问题'), questions],
  ]
  const refs = [...new Set(sections.flatMap(([, rows]) => rows.flatMap(row => row.refs)))]
  return {
    lang: t('en', 'zh'), title: t('Patent consultation brief', '专利咨询准备清单'),
    context, sections, refs, caution, referenceTitle: t('Official sources', '官方资料'),
  }
}

export function exportText(plan) {
  const lines = ['IPAgent · ' + plan.title, '', plan.caution, '', ...plan.context.map(pair => pair.join(' · '))]
  for (const [title, rows] of plan.sections) {
    lines.push('', '## ' + title)
    for (const item of rows) {
      const refs = item.refs.map(id => '[' + (plan.refs.indexOf(id) + 1) + ']').join(' ')
      lines.push('', '[ ] ' + item.title, item.text + (refs ? ' ' + refs : ''))
    }
  }
  lines.push('', '## ' + plan.referenceTitle)
  plan.refs.forEach((id, i) => lines.push('[' + (i + 1) + '] ' + sources[id].join(' ')))
  lines.push('', 'https://ipagent.boardx.workers.dev/experts/?lang=' + plan.lang)
  return lines.join('\n')
}


export function record(nav, send, event) {
  if (nav.globalPrivacyControl || nav.doNotTrack === '1' || !['ip_plan', 'ip_plan_export'].includes(event)) return
  send('/api/event', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({event}), referrerPolicy: 'no-referrer', credentials: 'omit',
    redirect: 'error', keepalive: true}).catch(() => {})
}
