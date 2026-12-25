// All inquiry content comes from closed presets. Directory URLs never contain user selections.
export function guide(zh = false) {
  const t = (en, cn) => zh ? cn : en
  const regions = {
    us: [t('United States', '美国'), 'USPTO · OED', 'https://oedci.uspto.gov/OEDCI/practitionerSearchList',
      t('Check the registration type, number and status. For legal work, verify the lawyer with the relevant state bar.', '核对注册类别、编号及状态。委托法律服务时，另向相关州律师监管机构核验律师执业资格。')],
    cn: [t('Mainland China', '中国大陆'), 'CNIPA · 专利代理管理系统', 'https://dlgl.cnipa.gov.cn/',
      t('Look for 专利代理机构公示 and 专利代理师公示. Cross-check the agency and the practitioner. The portal is in Chinese.', '查找专利代理机构公示及专利代理师公示，交叉核对机构和经办人的执业信息。')],
    ep: [t('Europe · EPO', '欧洲 · 欧洲专利局'), 'EPO', 'https://www.epo.org/en/service-support/useful-links/attorneys',
      t('Use the EPO representative database for EPO proceedings. Check the relevant national directory separately for each country of interest.', '办理欧洲专利局事务可查 EPO 代理人名录。涉及具体国家的工作，另查各国名录。')],
    jp: [t('Japan', '日本'), 'JPAA · Benrishi Navi', 'https://www.benrishi-navi.com/english/english1.php',
      t('The English search lists participating practitioners and firms only. Confirm current registration directly with JPAA.', '英文目录仅收录自愿公开信息的个人和事务所。向日本弁理士会核实当前登记。')],
    kr: [t('South Korea', '韩国'), 'KPAA · 변리사 정보 조회', 'https://reg.kpaa.or.kr/kpaa/ptatnInfoSearchHeader.do',
      t('Search the Korean directory by name, office or specialty. Confirm current status and who handles translations.', '可按姓名、事务所或专业领域查询韩文名录。核实执业状态并确认由谁负责翻译。')],
    gb: [t('United Kingdom', '英国'), 'IPReg', 'https://ipreg.org.uk/register',
      t('Select the patent attorney register and verify the individual responsible for your work.', '选择专利代理师名录，核验负责本项目的具体个人。')],
    ca: [t('Canada', '加拿大'), 'CPATA', 'https://cpata-cabamc.ca/en/public-resources/find-an-agent/',
      t('Follow the public register link, choose patent agents and check licence status and conditions.', '进入公开名录，选择专利代理人，核对执照状态及限制。')],
    au: [t('Australia or New Zealand', '澳大利亚或新西兰'), 'Trans-Tasman IP Attorneys Board', 'https://www.ttipattorney.gov.au/for-clients/how-to-engage-an-attorney/find-an-ip-attorney-or-firm',
      t('Check patent attorney registration, then confirm the countries and work included in the quote.', '核查专利代理师登记，再确认报价所含国家及具体事项。')]
  }
  const services = {
    search: [t('Prior art search', '现有技术检索'), t('Patent search specialist', '专利检索专家'),
      t('Which databases, languages and non-patent sources will you cover? Can you provide a reproducible search log and a feature comparison?', '将检索哪些数据库、语种和非专利文献？可以交付可复核的检索记录和技术特征对照表吗？')],
    draft: [t('Draft a patent application', '撰写专利申请'), t('Patent drafting practitioner', '专利撰写代理师'),
      t('Who will draft and review the claims? How many revisions are included, and are drawings, filing and office actions separate?', '谁负责起草和复核权利要求？包含几轮修改，附图、提交和审查意见答复是否另计？')],
    abroad: [t('International filing plan', '跨境申请规划'), t('Cross-border patent team', '跨境专利代理团队'),
      t('How will you compare national, regional and PCT options, check first-filing requirements and dates, and allocate responsibility to local representatives?', '将如何比较各国、区域和 PCT 路径，复核首次申请要求与日期，并明确各地代理人的分工？')],
    fto: [t('Freedom to operate (FTO)', '自由实施分析（FTO）'), t('Local patent counsel for FTO', '处理自由实施分析的当地律师'),
      t('Which markets, acts and dates will your review cover? Will you check live claims, pending applications and legal status? Who signs the written opinion?', '分析覆盖哪些市场、实施行为和日期？是否核查有效权利要求、在审申请和法律状态？谁在书面意见上签字？')],
    license: [t('Patent licensing', '专利许可'), t('Local IP licensing counsel', '当地知识产权许可律师'),
      t('How will you check ownership and licensing authority? Will you review territory, exclusivity, improvements, royalties and termination? Is negotiation included?', '将如何核查权属和许可权限？是否审查地域、独占性、改进成果、许可费与终止条款？是否包括谈判？')]
  }
  const fields = {
    mechanical: t('Mechanical engineering', '机械工程'), electrical: t('Electronics', '电子工程'),
    software: t('Software and AI', '软件和人工智能'), materials: t('Materials and energy', '材料和能源'),
    medical: t('Medical devices', '医疗器械'), other: t('Other or multidisciplinary', '其他或跨学科')
  }
  const stages = {
    early: t('Exploring options', '调研阶段'), planned: t('Disclosure planned', '计划对外披露'),
    public: t('Already disclosed', '已有公开披露'), filed: t('Application already filed', '已提交申请'),
    launch: t('Preparing for market entry', '准备进入市场')
  }
  const costs = [t('Professional fees', '专业服务费'), t('Official fees', '官方费用'), t('Local counsel', '当地代理费'), t('Translation', '翻译费'), t('Other costs and taxes', '其他费用与税费')]
  const presets = {regions, services, fields, stages}
  function match(selection = {}) {
    const [region, service, field, stage] = Object.entries(presets).map(([key, group]) => {
      const value = selection[key]
      return group[Object.hasOwn(group, value) ? value : Object.keys(group)[0]]
    })
    const legal = [services.fto, services.license].includes(service)
    const role = service[1]
    const question = service[2]
    const timing = stage === stages.early ? t('When could you start?', '预计何时可以开始？') :
      t('Could you flag any urgent dates for professional review before we proceed?', '能否先确认是否有需立即专业复核的日期？')
    const text = [
      t(`Non-confidential enquiry · ${region[0]} · ${service[0]}`, `非保密初询 · ${region[0]} · ${service[0]}`),
      t('Hello,', '您好，'),
      t(`I am looking for assistance with the following project.\n${field} · ${stage}\n${role} · ${region[0]}`, `我正为以下项目寻找专业支持。\n${field} · ${stage}\n${role} · ${region[0]}`),
      t('Before we discuss the technology, please describe your conflict check, the minimum party information needed, confidentiality terms and secure channel for further details.', '讨论技术前，请先说明利益冲突审查流程、核查所需的最少当事方信息、保密安排和后续安全沟通渠道。'),
      t('Who would lead this work? Please share relevant experience, working languages, the applicable regulator, registration details and the scope you are authorised to handle.', '请提供负责人、相关经验、工作语言、适用的监管机构、注册信息与可执业范围。'),
      question + (zh ? '' : ' ') + timing,
      t('Please provide a written scope, timeline and estimate in one currency, separating professional, official, local counsel, translation, tax and other fees. Identify exclusions, optional follow-up costs and the spending cap requiring prior approval.', '请提供书面范围、时间表和单一币种的估价，分列服务费、官费、当地代理、翻译、税费和其他费用。请注明除外项、可选后续费用及须事先审批的金额上限。'),
      t('This enquiry does not instruct you to begin work, incur fees, file anything or monitor deadlines. Thank you.', '本次仅为询价，未委托开展工作、产生费用、提交申请或监控期限。谢谢。')
    ].join('\n\n')
    return {region, question, legal, role, text}
  }
  return {regions, services, fields, stages, costs, match}
}

export function quoteTotal(values, currency) {
  if (values.length !== 5) return null
  const digits = ['JPY','KRW'].includes(currency) ? 0 : 2
  const valid = digits ? /^\d{1,11}(?:\.\d{1,2})?$/ : /^\d{1,11}$/
  if (!values.every(value => typeof value === 'string' && valid.test(value.trim()))) return null
  return values.reduce((sum, value) => sum + Math.round(Number(value) * 10 ** digits), 0) / 10 ** digits
}

export function track(event, browser = navigator, send = fetch) {
  if (!['ip_directory','ip_brief'].includes(event) || browser.globalPrivacyControl || ['1','yes'].includes(browser.doNotTrack) || globalThis.doNotTrack === '1') return
  try {
    send('/api/event', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({event}),
      credentials:'omit', redirect:'error', keepalive:true, referrerPolicy:'no-referrer'}).catch(() => {})
  } catch { /* Analytics never block the handoff. */ }
}
