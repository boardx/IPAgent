import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { cases } from '../public/patents/cases.js'

const site = 'https://ipagent.boardx.workers.dev'
const editorial = {
  luggage: {
    title: ['行李箱脚轮减振专利对比', 'Suitcase wheel damping patents'],
    audience: ['箱包制造商 · 结构工程', 'Luggage manufacturers · Mechanical design'],
    lead: [
      '小批量改款时，先判断声音来自轮子撞击地面，还是冲击传进箱壳后被放大。两者都能听见咔嗒声，改模位置却不同。',
      'Before paying for a new mold, separate wheel impact from the sound radiated by the case. The same clack can send a small production team to two different suppliers.'
    ],
    routes: [['转向轴隔振', 'Isolate the swivel shaft'], ['弹簧导向', 'Guide spring travel'], ['轮轴限位', 'Limit axle travel']],
    diagram: `<rect x="78" y="19" width="130" height="123" rx="19" class="fill"/><path d="M95 20v120m80-118v118M143 37v84M113 37v84M64 178h91l4 4h7l4-4h90M175 19l36-9h23v4h-16l-10 20"/><g class="fill"><circle cx="102" cy="160" r="17"/><circle cx="184" cy="160" r="17"/></g><circle cx="102" cy="160" r="6"/><circle cx="184" cy="160" r="6"/><path class="mark" d="M157 54v53M141 157l-5-5 5-5M131 158l-8-8 8-8M166 165l-3-4"/>`,
    caption: ['试验示意 · 橙色贴片改变箱壳响应，轮架保持不变。', 'Test sketch · The orange patch changes shell response while the wheel assembly stays fixed.'],
    heading: ['给轮厂还是箱体厂？', 'Which supplier gets the next drawing?'],
    decision: [
      '把箱壳振动和声压放在同一时间轴上。贴片让振动变小但声音没有下降时，先检查轮面和轴承间隙。若两者一起下降，再让箱体厂估算贴片的重量与工时。',
      'Time-align the shell vibration and sound traces. If the patch reduces vibration but the clack persists, inspect tread and bearing play. If both fall, ask the shell supplier for added mass and assembly time per case.'
    ],
    terms: 'wheel tread · shell damping · panel resonance'
  },
  cup: {
    title: ['随行杯防漏杯盖专利对比', 'Spill-resistant travel cup lid patents'],
    audience: ['消费品创业者 · 样机验证', 'Consumer product founders · Prototype testing'],
    lead: [
      '第一批样机侧翻漏水，先确定水从哪里出来。饮口、通气孔和杯盖接缝都可能漏水。只称整杯失重，很容易改错零件。',
      'When the first prototypes leak, trace the water to the spout, vent or lid seam. Weighing the whole cup tells a founder how much escaped but leaves the tooling decision open.'
    ],
    routes: [['夹紧杯盖', 'Clamp the lid'], ['预压翻片', 'Preload a flap'], ['吸力开缝', 'Open slits with suction']],
    diagram: `<circle class="fill" cx="160" cy="98" r="82"/><circle cx="160" cy="98" r="74"/><circle cx="160" cy="98" r="9"/><rect x="94" y="91" width="26" height="14" rx="7"/><circle cx="212" cy="98" r="5"/><path stroke-dasharray="5 6" d="M160 28v140M90 98h140"/><g class="mark"><path d="M88 81h142M88 115h142M172 48q29 8 34 25l-2-14m2 14-15-5"/></g>`,
    caption: ['试验示意 · 从上方看，旋片同时覆盖饮口与通气孔。', 'Test sketch · A rotating cover spans both the drinking slot and the air vent in this top view.'],
    heading: ['第一批样机要留什么记录？', 'What should the prototype log capture?'],
    decision: [
      '给三个出口分别放上预先称重的吸水纸，确保纸张不会互相导水。每次拍下旋片角度。若漏点集中在杯盖接缝，先对比不同杯口尺寸，再决定是否改饮口。',
      'Use separate preweighed paper strips at the three leak paths, with a gap to prevent wicking. Photograph disk position in each run. If the seam accounts for most of the loss, compare cup rim dimensions before changing the spout.'
    ],
    terms: 'rotating disk · vent closure · rim seal'
  },
  solar: {
    title: ['光伏板节水除尘专利对比', 'Water-saving solar panel cleaning patents'],
    audience: ['光伏运维团队 · 采购评估', 'Solar asset operators · Procurement'],
    lead: [
      '固定支架和有限水源是两道筛选条件。先区分能装到现有阵列上的设备和需要改动支架的方案，再用相同的积灰量比较清洁效果。',
      'A fixed rack and a limited water supply narrow the options. Sort retrofits from designs that require structural changes, then compare cleaning performance at the same dust loading.'
    ],
    routes: [['回收洗涤水', 'Recover wash water'], ['消除静电', 'Neutralize static'], ['翻转阵列吹扫', 'Tilt and blow off dust']],
    diagram: `<path class="fill" d="M18 155l61-112h223l-61 112z"/><path d="M38 118h222M59 80h222M74 155l61-112M130 155l61-112M186 155l61-112M48 155v21h17v-21m131 0v21h17v-21"/><g class="mark"><path d="M168 23h53v10h-53zM182 42l-14 19m27-19-6 19m18-19 5 19"/><circle cx="98" cy="100" r="3"/><circle cx="145" cy="126" r="2"/><circle cx="140" cy="138" r="4"/></g>`,
    caption: ['试验示意 · 固定倾角，仅向仍有积灰的区域点喷。', 'Test sketch · Keep the rack fixed and spot mist only the patches with residual dust.'],
    heading: ['把试片数据写进采购条件', 'Translate the bench test into a site trial'],
    decision: [
      '用相邻两排组件做对照，记录补水、清洁用电、停机时间和按辐照量归一化的发电量。若透光率达标但净发电量没有提高，先检查清洁频率和辅助设备用电。',
      'Pair adjacent rows and log makeup water, auxiliary energy, downtime and generation normalized by irradiance. If glass transmission recovers but net energy does not, revisit cleaning frequency and auxiliary loads.'
    ],
    terms: 'localized spray · soiling detection · fixed tilt'
  }
}

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const path = (id, lang) => '/cases/' + (lang === 'zh' ? 'zh/' : '') + id + '/'

export function renderCase(item, lang) {
  const { id, records } = item
  const copy = editorial[id]
  const zh = lang === 'zh'
  const t = pair => escape(pair[zh ? 0 : 1])
  const pick = (cn, en) => zh ? cn : en
  const context = '?lang=' + lang + '&amp;case=' + id
  const evidence = '/evidence/' + context
  const page = site + path(id, lang)
  const cards = records.map((r,i) => `<article>
<div class="citation"><a href="${escape(r.url)}" rel="noreferrer">${r.id} ↗</a><span>0${i+1}</span></div>
<h3>${t(copy.routes[i])}</h3>
<p class="locator">${t(r.locator)}</p>
<p class="mechanism">${t(r.mechanism)}</p>
<p class="gap"><b>${pick('待核验','Check')}</b> · ${t(r.gap)}</p>
<details><summary>${pick('文献与同族信息','Publication and family')}</summary>
<p lang="${({CN:'zh',EP:'de'})[r.id.slice(0,2)] || 'en'}">${escape(r.title)}</p>
${r.applicant ? '<p>' + pick('申请人','Filed by') + ' · ' + escape(r.applicant) + '</p>' : ''}
<p>${pick('所列优先权日','Listed priority')} · ${r.priority}<br>${pick('公开日','Published')} · ${r.published}<br>Google Patents Family ID · ${r.family}</p>
</details></article>`).join('\n')
  const others = cases.filter(c=>c.id!==id).map(c=>`<a href="${path(c.id,lang)}">${t(editorial[c.id].title)} →</a>`).join('\n')
  return `<!doctype html>
<html lang="${pick('zh-CN','en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${t(copy.title)} · IPAgent</title>
<meta name="description" content="${t(copy.lead)}">
<link rel="canonical" href="${page}">
<link rel="alternate" hreflang="zh-CN" href="${site + path(id,'zh')}">
<link rel="alternate" hreflang="en" href="${site + path(id,'en')}">
<link rel="icon" type="image/svg+xml" href="/mark.svg">
<link rel="stylesheet" href="/patents/home.css">
<link rel="stylesheet" href="/cases/read.css">
</head>
<body>
<header><div class="wrap bar">
<a href="/?lang=${lang}" class="brand"><img src="/mark.svg" width="32" height="32" alt="">IPAgent</a>
<nav><a href="${evidence}">${pick('对比专利','Compare patents')}</a><a href="/protect/?lang=${lang}">${pick('规划保护','Plan protection')}</a><a href="/experts/?lang=${lang}">${pick('找专业人士','Find a professional')}</a></nav>
<a id="language" href="${path(id,pick('en','zh'))}" lang="${pick('en','zh')}">${pick('EN','中文')}</a>
</div></header>
<main class="wrap">
<section class="hero">
<div><div class="label">${t(copy.audience)}</div>
<h1>${t(item.question)}</h1>
<p class="lead">${t(copy.lead)}</p>
<div class="actions"><a class="primary" href="${evidence}">${pick('打开三篇文献对比','Compare these publications')} →</a>
<a class="link" href="/${context}">${pick('调整检索词','Edit search terms')} →</a></div></div>
<figure><svg viewBox="0 0 320 200" aria-hidden="true">${copy.diagram}</svg><figcaption>${t(copy.caption)}</figcaption></figure>
</section>
<section id="library">
<h2>${t(copy.title)}</h2>
<p class="hint">${pick('每个同族选一份文献。点击文献号可在 Google Patents 查看所列权利要求。','One publication per family. Follow the publication numbers to check each cited claim on Google Patents.')}</p>
<div class="cards">${cards}</div>
<div id="trial"><div><h2>${pick('下一步实验 · 尚未实测','Proposed experiment · Untested')}</h2><p>${t(item.experiment)}</p></div></div>
<div class="follow">
<div><h2>${t(copy.heading)}</h2><p>${t(copy.decision)}</p></div>
<div><h2>${pick('扩展检索','Extend the search')}</h2>
<p>${t(item.keywords)}</p><p lang="en">${copy.terms}</p>
<a class="link" href="/${context}">${pick('从原关键词开始','Start with the original terms')} →</a></div>
</div></section>
<section class="research-cta"><div><b>${pick('想按自己的约束比较五篇专利？','Compare five publications against your constraints')}</b>
<p>${pick('按你的优先级、项目阶段和目标市场定制，附验证方案与咨询材料。一次性 US$199，可访问 30 天。','Set priorities, project stage and target market. Includes verification steps and a consultation brief. US$199 once for 30 days of access.')}</p></div>
<div class="project-links"><a href="/project/?lang=${lang}&amp;topic=${item.id}&amp;src=case">${pick('查看研究包 →','See project pack →')}</a>
<a id="public-report" href="/project/sample/${pick('zh/','')}">${pick('免费读行李箱完整样例 →','Free suitcase report →')}</a></div></section></main>
<footer><div class="wrap"><strong>${pick('更多专利案例','More patent cases')}</strong>${others}
<p>${pick('精选公开文献仅作研发参考。样本有限，不能据此判断可专利性或实施许可。','Selected public documents for engineering research. This sample does not establish patentability or freedom to operate.')}</p></div></footer>
</body>
</html>
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const item of cases) for (const lang of ['en','zh']) {
    const dir = new URL('../public' + path(item.id,lang), import.meta.url)
    mkdirSync(dir,{recursive:true})
    writeFileSync(new URL('index.html',dir), renderCase(item,lang))
  }
}
