import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {sample,catalogue,price,website} from '../src/research/package.js'
import {reportCSV,renderReport} from '../public/project/report.js'
import {esc} from '../public/project/utils.js'
import {trialMarkup} from '../public/project/sample/trial.js'

// Only this project's existing, free, deterministic example is publishable.
// No command line paths, report IDs, user input, orders, or database access.
export const pathForSample=lang=>lang==='zh'?'/project/sample/zh/':'/project/sample/'
export function samplePage(lang){
 const zh=lang==='zh',t=(cn,en)=>zh?cn:en
 const report=sample()
 if(report.brief.topic!=='luggage'||report.topic.records.length!==5||price.amount!==19900||price.days!==30)throw Error('Review published scope')
 const path=pathForSample(lang),url=website+path
 const title=t('专利对比报告样例 · 行李箱滚轮降噪','Patent comparison report example · Quieter suitcase wheels')
 const description=t('免费读完五篇专利的路线对比，核对原文位置，用十组示例读数判断滚轮降噪方案是否值得继续。附 CSV 工作表。','Read a free engineering report comparing five patent publications. Check citations, test a noise and drag decision with ten paired runs and download the CSV.')
 const quote=id=>'/project/?lang='+lang+'&amp;src=sample&amp;topic='+id
 const topics=catalogue().filter(x=>x.id!=='luggage')
 const tags=t(['线索对比','目标对照','五篇文献','设计假设','试验条件','扩展检索','咨询清单'],['First comparison','Evidence map','Five sources','Hypotheses','Test plan','Next searches','Adviser checklist'])
 const body=renderReport(report,lang).replace(/<section class="pr-section"><h3><span>(\d\d)<\/span>/g,'<section class="pr-section" id="part-$1"><h3><span>$1</span>')
 return `<!doctype html>
<html lang="${t('zh-CN','en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${title} | IPAgent</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${website+pathForSample('en')}">
<link rel="alternate" hreflang="zh-CN" href="${website+pathForSample('zh')}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="/project/sample/page.css">
<link rel="stylesheet" href="/project/report.css">
<link rel="stylesheet" href="/project/sample/trial.css">
<script type="module" src="/project/sample/page.js"></script>
</head>
<body>
<header><div class="wrap top">
 <a class="brand" href="/?lang=${lang}"><img src="/mark.svg" alt="" width="31" height="31">IPAgent</a>
 <nav><a href="#projects">${t('定制研究包','Project options')}</a>
 <a id="language" href="${pathForSample(t('en','zh'))}" lang="${t('en','zh-CN')}">${t('English','中文')}</a></nav>
</div></header>
<main class="wrap" id="top">
<section class="intro">
 <div><div class="stamp">${t('专利对比报告样例 · 免费全文','Patent comparison report · Free sample')}</div>
 <h1>${t('行李箱静音了，拉起来更费力吗？','Quieter wheels. Harder to pull?')}</h1>
 <p>${t('五篇专利给出了不同的减振思路。先分清声音从哪里传来，再用一组对照试验判断是否值得改轮架。','Five patent publications suggest different ways to damp vibration. Start by isolating the source of the sound before redesigning the wheel mount.')}</p>
 <div class="actions"><a class="primary" href="#full-report">${t('阅读完整报告 ↓','Read the report ↓')}</a>
 <a href="#trial">${t('试算 10 组读数','Try 10 paired runs')}</a></div></div>
 <figure><img src="/project/sample/rig.svg" width="460" height="300" alt="${t('以每秒一米牵引 15 千克拉杆箱过砖缝，在一米处记录声级。','A 15 kg case crosses tile joints at 1 m/s with sound measured at one metre.')}">
 <figcaption>${t('图 01　试验构想，橙色区域为箱壳内侧贴片。未按比例绘制。','Fig. 01　Proposed test. Orange marks the inner shell patch. Not to scale.')}</figcaption></figure>
</section>
<div class="filebar" aria-label="${t('样例工具','Sample tools')}">
 <a id="worksheet" download="ipagent-sample-${lang}.csv" href="${path}wheel-comparison.csv">${t('下载文献与试验表 · CSV','Download evidence and test log · CSV')} ↓</a>
 <button type="button" hidden id="print-sample">${t('打印报告','Print report')}</button>
 <button type="button" hidden id="copy-sample">${t('复制公开样例链接','Copy public sample link')}</button>
 <span role="status" id="copy-result"></span>
</div>
<div class="reading">
 <nav class="contents" aria-label="${t('报告目录','Report contents')}">
 <b>${t('报告目录','In this report')}</b>
 ${tags.map((name,i)=>`<a href="#part-0${i+1}"><span>0${i+1}</span> ${name}</a>`).join('\n ')}
 <a class="lab" href="#trial">${t('用示例数据试算 ↓','Test the decision ↓')}</a>
 <a href="#projects">${t('研究包适合我吗？','Is a pack a fit?')}</a>
 </nav>
 <article id="full-report">${body}</article>
</div>
<p class="try-lead">${t('以下是针对第 05 节的免费练习。保留原轮组，只在箱壳贴片，测试箱壳振动是否值得继续研究。这项试验不比较两项专利的实测表现。','Free exercise for section 05. Leave the wheels unchanged and add a patch to the shell to isolate a possible source of noise. This exercise does not measure either patented design.')}</p>
${trialMarkup(lang)}
<section id="projects">
 <div class="stamp">${t('下一个项目 · BoardX','Your next project · BoardX')}</div>
 <h2>${t('决定下一笔打样费花在哪里','Decide what to prototype next')}</h2>
 <p>${t('如果本页能回答你的问题，直接使用免费报告和表格即可。换一个工程问题时，可以选用下列固定文献集，或自带 3–8 篇可分享的公开文献摘录。','If this example answers your question, keep the free report and worksheet. For a different decision, select a fixed set below or bring 3–8 public passages you have permission to share.')}</p>
 <div class="options">${topics.map(x=>`<a id="${x.id}-project" href="${quote(x.id)}"><span>${esc(x.title[zh?0:1])}</span><small>${t('5 篇预选文献','5 preselected publications')} →</small></a>`).join('\n ')}</div>
 <div class="buy"><div>
 <h3>${t('单项目研究包 · US$199 一次性','One project · US$199 once')}</h3>
 <p>${t('双语报告含路线对照、试验方案和咨询清单。先免费报价，经 Stripe 确认付款后交付，可在 30 天内下载 HTML 和 CSV。','Bilingual comparison, test plan and adviser checklist. Get a free quote first. After Stripe confirms payment, access HTML and CSV downloads for 30 days.')}</p>
 </div><a id="own-project" class="primary" href="${quote('custom')}">${t('自带文献，准备报价 →','Quote my publications →')}</a></div>
 <p class="scope">${t('固定课题按选项调整核查顺序和咨询问题，文献集不变。自带摘录按用词归类，原文须自行核对。无实时全球检索、专利申请、法律意见或实测。','Fixed topics use the same sources across settings. Priorities guide review order and the market guides questions. Supplied text is grouped by wording. Verify source materials yourself. No live global search, filing, legal advice or lab work.')}</p>
</section>
</main>
<footer><div class="wrap"><b>BoardX · IPAgent</b>
 <a href="/evidence/?lang=${lang}">${t('免费文献工作台','Free comparison workspace')}</a>
 <a href="/project/help/${t('#zh','')}">${t('交付与售后','Delivery and help')}</a>
 <a href="#top">${t('回到顶部','Back to top')} ↑</a>
</div></footer>
</body></html>`.replace(/[ \t]+$/gm,'')
}
export function worksheet(lang){return reportCSV(sample(),lang).replaceAll('\r\n','\n')+'\n'}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const lang of ['en','zh']){
   const folder=new URL('../public'+pathForSample(lang),import.meta.url)
   mkdirSync(folder,{recursive:true})
   writeFileSync(new URL('index.html',folder),samplePage(lang)+'\n')
   writeFileSync(new URL('wheel-comparison.csv',folder),worksheet(lang))
 }
}
