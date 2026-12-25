// Compile public decision exercises from verified source pointers, without exporting
// report ranks, private projects or paid test plans. Each pair is [zh, en].
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {industry} from '../src/research/industry.js'

const host='https://ipagent.boardx.workers.dev'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const path=(id,lang)=>'/decisions/'+(lang==='zh'?'zh/':'')+id+'/'
const goals={
 performance:['性能','Performance'],retrofit:['改装兼容','Retrofit compatibility'],
 reliability:['可靠性','Reliability'],cost:['成本','Cost']
}
const problems={
 battery:{
  title:['电芯超声检测的产线改造决策','Ultrasonic battery inspection on an existing line'],
  hero:['电芯复测太多，该换探头吗？','Too many battery retests. Do you need new probes?'],
  lead:['先查分流、对准和参照数据。为下次研发评审选一项制约条件，看看哪个环节值得花钱验证。','Before you quote a new ultrasonic station, check the sorting queue, sensor alignment and reference data. Pick one constraint for your next design review.'],
  caption:['电芯经过对置超声收发器，再按读数分流。','A cell passes between a transmitter and receiver before sorting.'],
  variants:[
   {
    id:'US12025586B2',stage:'production',
    label:['复测队列堆积','Retest queue backs up'],
    decision:['加快读数，还是增加缓存位？','Faster readings or more buffer space?'],
    angle:['即使采集更快，复测集中到达时也可能堵在分流处。先固定一个时间段，按时间戳回放进出队列的记录。','Faster acquisition can still leave the sorting buffer full when retests arrive in bursts. Replay the arrivals and departures in one shift, in timestamp order.'],
    next:['记录所需缓存位的峰值和溢出次数。若只在复测成批到达时溢出，先比较增加缓存位与缩短读数时间的成本。','Count overflows and peak slots needed. If overflow coincides with bursts, compare the cost of extra slots with the cost of faster acquisition.'],
    inputs:[['峰值所需位数','Peak slots needed'],['现有位数','Available slots']],
    values:[8,5],limit:100000,metric:['缺少的缓存位','Additional slots needed'],unit:[' 个',''],whole:true,positiveOnly:true
   },
   {
    id:'WO2025052491A1',stage:'prototype',
    label:['夹具定位有偏差','Fixture alignment varies'],
    decision:['低信号区会随夹具移动吗？','Does the weak patch move with the fixture?'],
    angle:['非接触布置减少接触工装，却要求两组阵列对准。用同一块惰性参考板的模拟数据，对照居中与偏移时的有效像素比例。','A noncontact layout avoids contact fixtures but requires two arrays to align. Compare valid pixel coverage on the same simulated inert panel at centered and offset positions.'],
    next:['用相同的像素判定规则。若低信号区随偏移而移动，先排查夹具公差，再讨论电芯异常。','Hold the pixel acceptance rule constant. If weak patches move with the offset, review fixture tolerances before attributing them to the cell.'],
    inputs:[['居中覆盖率 (%)','Centered (%)'],['偏移覆盖率 (%)','Offset (%)']],
    values:[98,91],limit:100,metric:['覆盖率下降幅度','Loss in coverage'],unit:[' 个百分点',' percentage points']
   },
   {
    id:'US10132781B2',stage:'review',
    label:['换批后误报增加','False alarms vary by lot'],
    decision:['改参照数据，还是改设备？','Change the reference set or the hardware?'],
    angle:['声波时延会被拿来与参照数据比较。用同一留出批次和独立标注，比较统一参照与按荷电状态分组的参照。','The timing comparison depends on its reference data. Replay one held-out lot with independent labels against a pooled reference and then one split by state of charge.'],
    next:['分别记下每千件误报、漏检和缺少参照的件数。假如误报减少却漏检增加，先保留原方案。没有独立标注时不能评估误报。','Count false alarms, misses and uncovered cases separately per thousand. Keep the baseline if misses rise. Without independent labels you cannot establish false alarms.'],
    inputs:[['统一参照 · 误报/千件','Pooled per 1,000'],['分组参照 · 误报/千件','Grouped per 1,000']],
    values:[23,15],limit:1000,metric:['每千件减少的误报','Fewer false alarms per 1,000'],unit:[' 件','']
   }
  ]
 },
 torque:{
  title:['机器人关节扭矩传感器的设计评审','Robot joint torque sensor design review'],
  hero:['关节扭矩读数，哪一步最值得复核？','Can you trust a robot joint’s torque reading?'],
  lead:['两路读数一致也可能同时漂移。选一项评审难点，用现有台架记录或成本数据，决定下一笔样机经费花在哪里。','Even matching readings can drift together. Use bench records or assembly costs to decide what to test before funding another prototype.'],
  caption:['四根辐条上的应变片提供多路桥压读数。','Strain gauges on four spokes provide multiple bridge readings.'],
  variants:[
   {
    id:'US10352793B2',stage:'review',
    label:['两路读数同时漂移','Both readings drift'],
    decision:['两路读数一致，能证明测得准吗？','Do matching channels prove accuracy?'],
    angle:['交叉比较能帮助发现两路差异，但共同零漂可能不改变这个差值。将同一时刻的平均读数与独立参考扭矩对照。','Comparing bridges can reveal disagreement. A shared offset can leave that difference unchanged. Compare the average reading with an independent reference at the same instant.'],
    next:['分开记录桥间差值和相对参考的误差。若桥间差值小但参考误差超限，将共同漂移列为待验证风险。缺少参考时只评重复性。','Record both the channel difference and reference error. If readings agree but reference error exceeds budget, investigate shared drift. Without a reference, report repeatability only.'],
    inputs:[['两路均值 (N·m)','Mean reading (N·m)'],['参考值 (N·m)','Reference (N·m)']],
    values:[12.4,12],limit:100000,allowNegative:true,metric:['带符号的参考误差','Signed error vs reference'],unit:[' N·m',' N·m']
   },
   {
    id:'EP4043164A1',stage:'prototype',
    label:['只能保留一根线缆','Only one cable fits'],
    decision:['省下的布线空间，值得增加同步成本吗？','Is simpler wiring worth tighter timing?'],
    angle:['两组编码器共用接口可以简化布线。若用位置差估算扭矩，两个通道的时间偏差也可能看起来像轴的扭转。','Two encoders can share a cable. When estimating torque from angle differences, time skew between the channels can look like actual shaft twist.'],
    next:['在离线日志中对比同步与错开一帧的换向峰值绝对误差。若达不到误差要求，先给同步硬件询价。','Replay a reversal with synchronized logs and again with a one-frame offset. Compare peak absolute errors. Price synchronization hardware if the shifted trace exceeds the error budget.'],
    inputs:[['错帧峰值误差 (N·m)','Offset peak (N·m)'],['同步峰值误差 (N·m)','Aligned peak (N·m)']],
    values:[0.64,0.21],limit:100000,metric:['换向峰值误差增量','Increase in peak error'],unit:[' N·m',' N·m']
   },
   {
    id:'US11892364B2',stage:'production',
    label:['应变片贴装成本高','Gauge bonding costs too much'],
    decision:['减少贴片，能降低每个合格件的成本吗？','Does using fewer gauges cut unit cost?'],
    angle:['开槽测量梁可能减少贴片工序，也可能对加工精度和标定提出更高要求。用同一验收误差限核算每个合格件。','A slotted beam may reduce bonding work while demanding more machining or calibration. Compare costs per accepted joint under the same error limit.'],
    next:['把新增加工、标定和返工费用合计，与省下的贴片费用对照。节省不足以覆盖新增费用时，保留原设计。','Add the extra machining, calibration and rework costs. Keep the current design if they consume the bonding savings.'],
    inputs:[['贴片节省 (US$)','Bonding saved (US$)'],['新增成本 (US$)','Extra cost (US$)']],
    values:[8.5,6.25],limit:1000000,metric:['每个合格件净节省','Net savings per accepted joint'],unit:[' 美元',' USD']
   }
  ]
 }
}


import {outcome} from '../public/decisions/calc.js'

export function renderDecision(id,lang){
 const topic=industry.find(t=>t.id===id)
 const page=problems[id]
 const zh=lang==='zh'
 const i=zh?0:1
 const t=(cn,en)=>zh?cn:en
 const other=industry.find(item=>item.id!==id)
 const options=page.variants.map(spec=>{
  const record=topic.records.find(r=>r.id===spec.id)
  const [priority,secondary]=record.fit
  const url='/project/?'+new URLSearchParams({lang,src:'decision',topic:id,priority,secondary,stage:spec.stage,market:'US'})
  return {...spec,record,url,priority,secondary}
 })
 const tags={review:['技术评审','Technical review'],production:['生产准备','Production'],prototype:['原型验证','Prototyping']}
 const price=t('查看范围与免费报价 →','Review scope &amp; get a free quote →')
 const pick=(v,j)=>`<input type="radio" name="constraint" id="c${j}" value="${v.id}" aria-controls="r${j}"${j===0?' checked':''}>
<label for="c${j}"><span>0${j+1}</span>${esc(v.label[i])}</label>`
 const show=(v,j)=>{
  const {record:r}=v
  const unit=v.unit[i]
  const min=v.allowNegative?-v.limit:0
  const limits=`${min}–${v.limit} · ${v.whole?t('整数','integers'):t('最多两位小数','up to 2 decimals')}`
  const inputs=v.inputs.map((label,k)=>`<label>${esc(label[i])}<input type="number" id="x${j}${k}" required disabled min="${min}" max="${v.limit}" step="${v.whole?1:0.01}" value="${v.values[k]}" autocomplete="off" aria-describedby="limits${j}"></label>`).join('')
  const formula=v.positiveOnly?t('峰值所需位数减去现有位数，足够时显示 0。','Peak demand minus available slots, floored at zero.'):t('第一项减第二项。负值表示方向相反。','First value minus second. A negative result reverses the direction.')
  return `<article class="result" id="r${j}" aria-labelledby="title${j}">
<div class="split">
 <div class="source">
  <h2 id="title${j}">${esc(v.decision[i])}</h2>
  <p>${esc(v.angle[i])}</p>
  <div class="citation">
   <strong>${t('公开依据','Patent evidence')}</strong>
   <a href="${esc(r.url)}" rel="noopener noreferrer" target="_blank">${r.id} ↗</a>
   <p>${esc(r.locator[i])}</p>
   <p>${esc(r.mechanism[i])}</p>
  </div>
 </div>
 <div class="math" data-floor="${v.positiveOnly?'zero':'none'}" data-unit="${esc(unit)}">
  <div class="top"><strong>${t('假设算例','Illustrative calculation')}</strong><button type="button" hidden>${t('还原','Reset')}</button></div>
  <p class="fine">${t('数值仅供演示，不来自专利或实测。改动仅在本页计算。','Illustrative values only. No patent or lab measurements. Edits stay on this page.')}</p>
  <div class="fields">${inputs}</div>
  <small id="limits${j}">${limits}</small>
  <div class="delta"><span>${esc(v.metric[i])}</span><output for="x${j}0 x${j}1">${outcome(...v.values,v.positiveOnly)}${esc(unit)}</output></div>
  <small>${formula}</small>
 </div>
</div>
<p class="step"><b>${t('下次评审前','Before the next review')}</b>${esc(v.next[i])}</p>
<div class="offer">
 <div><span class="tag">${t('单项目研究包','One project')} · US$199 · ${t('一次性','one time')}</span>
 <h3>${t('横向比较五条技术路线','Compare five approaches side by side')}</h3>
 <p>${t('对比五个专利族各一篇预选文献，获取双语排序、原文定位、试验计划与咨询清单。支付后可访问 30 天。','Get a ranked bilingual comparison of five preselected publications from distinct families, with claim references, a test plan and questions for an adviser. Access for 30 days after payment.')}</p></div>
 <div><a class="choose" href="${esc(v.url)}">${price}</a>
 <p>${t('可调整的预设','Editable starting point')} · ${[goals[v.priority][i],goals[v.secondary][i],tags[v.stage][i],t('美国','US')].join(' / ')}</p></div>
</div>
</article>`
 }
 return `<!doctype html>
<html lang="${t('zh-CN','en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${esc(page.title[i])} · IPAgent</title>
<meta name="description" content="${esc(page.lead[i])}">
<link rel="canonical" href="${host+path(id,lang)}">
<link rel="alternate" hreflang="en" href="${host+path(id,'en')}">
<link rel="alternate" hreflang="zh-CN" href="${host+path(id,'zh')}">
<link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="/decisions/style.css">
<script type="module" src="/decisions/calc.js"></script>
</head>
<body>
<header><div class="wrap">
<a class="brand" href="/?lang=${lang}"><img src="/mark.svg" width="31" height="31" alt="">IPAgent</a>
<nav><a href="/project/?lang=${lang}&amp;src=decision&amp;topic=${id}">${t('研究包','Research pack')}</a>
<a id="language" lang="${t('en','zh-CN')}" href="${path(id,t('en','zh'))}">${t('English','中文')}</a></nav></div></header>
<main class="wrap">
<div class="hero">
 <div><span class="tag">${esc(topic.title[i])}</span>
 <h1>${esc(page.hero[i])}</h1><p>${esc(page.lead[i])}</p></div>
 <figure><img alt="${esc(page.caption[i])}" src="/decisions/${id}.svg" width="420" height="240">
 <figcaption>${t('原理示意','Concept sketch')} · ${options[0].id} · ${esc(page.caption[i])}</figcaption></figure>
</div>
<fieldset>
 <legend>${t('哪项制约最影响你的决策？','What is holding up your decision?')}</legend>
 ${options.map(pick).join('\n')}
 ${options.map(show).join('\n')}
</fieldset>
<p class="fine note">${t('技术取舍与验证建议来自 IPAgent 的解读。公开文献不代表实施许可。本工具不进行实时全球检索，也不提供法律意见。','IPAgent proposes the trade-offs and checks. Publication does not grant permission to use an invention. No live global search or legal advice.')}</p>
</main>
<footer><div class="wrap"><strong>BoardX · IPAgent</strong>
<a href="/evidence/?lang=${lang}">${t('免费对比工具','Free comparison tool')}</a>
<a href="${path(other.id,lang)}">${esc(other.title[i])} →</a></div></footer>
</body>
</html>\n`
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const topic of industry)for(const lang of ['en','zh']){
  const dir='public'+path(topic.id,lang)
  mkdirSync(dir,{recursive:true})
  writeFileSync(dir+'index.html',renderDecision(topic.id,lang))
 }
}
