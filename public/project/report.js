const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={performance:['性能','Performance'],retrofit:['改装兼容','Retrofit'],reliability:['可靠性','Reliability'],cost:['成本','Cost']};
function source(r) {
  if(!/^[A-Z]{2}(?:RE|PP|D|H|S|T|X)?\d{3,15}[A-Z]\d{0,2}$/.test(r.id))return '';
  const prefix='https://patents.google.com/patent/'+r.id+'/';
  return typeof r.url==='string'&&r.url.startsWith(prefix)&&/^[a-z]{2}$/.test(r.url.slice(prefix.length))?r.url:prefix+'en';
}
function setup(report,lang){
  const zh=lang==='zh',t=(cn,en)=>zh?cn:en,v=x=>Array.isArray(x)?x[zh?0:1]:x;
  const labels=fit=>fit.map(k=>v(names[k])).join(t('、',', '))||t('未标注','Unclassified');
  const data=report.topic.records;
  return {t,v,labels,data,custom:report.topic.id==='custom'||report.topic.origin==='customer'};
}
export function renderReport(r,lang='en'){
  const {t,v,labels,data,custom}=setup(r,lang);
  const w=x=>esc(v(x)),{topic,brief,ranking,alternate,signals}=r;
  const p=brief.priority,s=brief.secondary,A=data[r.first],B=data[r.second];
  const link=(row,value=row.id)=>source(row)?`<a href="${esc(source(row))}" target="_blank" rel="noopener noreferrer">${esc(value)} ↗</a>`:esc(value);
  const section=(n,title,body)=>`<section class="pr-section"><h3><span>${n}</span>${title}</h3>${body}</section>`;
  const field=(title,text)=>`<div class="pr-field"><b>${title}</b><p>${text}</p></div>`;
  const grid=(...parts)=>`<div class="pr-grid">${parts.join('')}</div>`;
  const pair=(x,row)=>field(x+' · '+w(row.route),link(row)+' · '+esc(labels(row.fit))+'<br>'+w(row.gap));
  const unset=t('待核','Unknown');
  const title=custom?t('客户提供的公开文献摘录，未核实来源、内容或同族。先对照完整原文。','Customer-supplied excerpts. Sources, content and families are unverified. Compare with the original texts first.'):
    t('采用固定文献集与预编技术注释。下列选择用于安排核查顺序，不能说明性能或授权概率。','Fixed publications with prepared technical annotations. The order guides investigation and does not estimate performance or grant prospects.');
  const legend=t('优先阅读同时匹配两项的文献，再看只匹配首要目标、只匹配次要约束和未匹配的文献。同档按原顺序。B 从交换优先级后的列表中选另一篇，尽量选不同的已知同族。','Review both matches first, then primary-only, secondary-only and untagged matches. Ties keep input order. B is a different publication from the reversed ranking, preferably from a different known family.');
  const sensitivity=r.first===alternate[0]?t('交换两项优先级后，首篇仍为 ','Reversing the two priorities keeps the same first publication, '):t('交换两项优先级后，首篇改为 ','Reversing the two priorities changes the first publication to ');
  const refs=indices=>indices.map(i=>link(data[i])).join(' · ');
  const overlap=r.coverage?.length?
    refs(r.coverage)+'<br>'+t('两项目标在这些文献中都有线索。逐一检查这些特征是否出现在同一实施方式中。若只是不同实施方式各支持一项，先分开验证。','Both priorities have cues in these publications. Check that the features occur together in the same embodiment. If they appear only in separate variants, evaluate them independently.'):
    t('没有文献同时被标注为两项目标。先确认最不能接受的副作用。若 A 或 B 超出该限制，暂不投入组合开发。','No publication carries both tags. Identify the least acceptable side effect first. Defer a combined design if either A or B breaches that limit.');
  const territory=r.local?.length?refs(r.local):
    t('所选资料没有可对应的地区前缀。','No matching publication prefix in this set.');
  const queries=(r.questions||[]).length?field(t('建议试查式 · 尚未执行','Suggested queries · not executed'),
    r.questions.map(q=>'<code>'+esc(q)+'</code>').join('<br>')+'<br>'+t('按所用数据库的布尔查询语法调整。','Adapt operators to the chosen database.')):'';
  const tags=custom?t('按摘录中出现的词语分组，未出现某词不能排除相关特征。','Tags use wording in excerpts. Missing terms cannot rule out a feature.'):t('按预先标注的技术问题分组。','Tags identify engineering questions assigned during curation.');
  const selected=[p,s,...Object.keys(names).filter(k=>k!==p&&k!==s)];
  const list=ranking.map((i,k)=>{
    const row=data[i];
    return `<article class="pr-card">
      <h4>${k+1} · ${w(row.route)} <small>${esc(labels(row.fit))}</small></h4>
      <p>${link(row)} · ${esc(row.title)}</p>
      <p class="pr-meta">${t('公开日','Published')} ${esc(row.published||unset)} · ${t('优先权日期','Priority date')} ${esc(row.priority||unset)} · ${t('专利族','Family')} ${esc(row.family||unset)}</p>
      ${field(t('原文定位','Where to check'),link(row,v(row.locator)))}
      ${custom?field(t('原始摘录 · 未核实','Supplied text · unverified'),esc(row.excerpt)):''}
      ${field(t('技术特征与原理解读','Feature and mechanism'),w(row.mechanism))}
      ${field(t('证据缺口','Open question'),w(row.gap))}
      ${field(t('建议的单因素验证','Proposed isolating test'),w(row.test))}
    </article>`;
  }).join('');
  const search=t('分别以 A 和 B 的公开号为起点，核对优先权及其同族成员。记录拟进入市场的申请号、文献种类、最新文本、登记簿状态与查询日。缺失的信息写待核。','Start from A and B independently. Trace priority links and family members. Record local application numbers, kind codes, current texts, register status and review date. Mark missing items unknown.');
  return `<div class="project-report" lang="${lang==='zh'?'zh-CN':'en'}">
    <div class="pr-head">
      <p class="pr-mark">IPAgent / BoardX · ${t('单项目专利研究','Single-project patent research')} · V1</p>
      <h2>${w(topic.title)}</h2><p>${w(topic.question)}</p>
      <p class="pr-meta">${w(r.stagePlan[0])} · ${w(r.marketPlan[0])} · ${data.length} ${t('篇文献','publications')} · ${r.families?esc(r.families)+' '+t('个已标记专利族','tagged families'):t('专利族待核','Families unknown')}${r.generatedAt?' · '+esc(r.generatedAt.slice(0,10))+' UTC':''}</p>
    </div>
    <p class="pr-note">${title} ${t('本报告未实时检索全球专利、核验法律状态或开展实测。','No live worldwide search, legal status verification or physical tests were performed.')}</p>
    ${section('01',t('先核查哪两条线索','First comparison'),
      grid(pair('A',A),pair('B',B))+
      field(t('首要目标','Primary objective')+' · '+w(names[p]),w(topic.priorities[p]))+
      field(t('次要约束','Secondary constraint')+' · '+w(names[s]),w(topic.priorities[s]))+
      field(t('双目标证据','Evidence for both objectives'),overlap)+
      field(t('敏感性','Sensitivity'),sensitivity+link(data[alternate[0]])+t('。','. ')+tags+' '+legend)+
      (!signals[p].length||!signals[s].length?`<p class="pr-note">${t('至少一个目标没有对应标签。只能确定阅读顺序，需补充证据后再作技术取舍。','At least one priority has no tagged source. Gather evidence before comparing technical merits.')}</p>`:''))}
    ${section('02',t('目标与文献对照','Objectives and evidence'),grid(...selected.map(k=>field(w(names[k]),refs(signals[k])||unset))))}
    ${section('03',t('逐篇核对特征与验证方法','Feature crosswalk and falsification tests'),list)}
    ${section('04',t('可单独验证的设计变化','Alternative design hypotheses'),grid(...r.pivot.map((x,i)=>field(t('假设 ','Hypothesis ')+(i+1),w(x))))+
      `<p>${t('先用已有数据或模型比较现状、单改 A、单改 B。只有两项可独立控制时，才加入 A 与 B 组合。组合效应减去两项单独效应即为交互项。偏差大于基线波动时，先解释冲突或协同再考虑组合。','Model the baseline, A alone and B alone using existing data. Add A+B only if independently controllable. Subtract the two individual changes from the combined change versus baseline. If that interaction exceeds baseline variation, investigate before combining.')}</p>`)}
    ${section('05',t('试验与停止条件','Experiment and decision gates'),
      field(t('准备','Prepare'),w(r.stagePlan[1]))+
      field(t('建议对照 · 目标值待确认','Proposed control · confirm thresholds'),w(topic.experiment))+
      field(t('记录','Log'),t('每次保留版本、固定条件、唯一变化、单位、主指标、次要指标和异常。按同一量纲比较最差值和中位数。先锁定改善门槛与可接受的副作用。两组工况不一致或差异小于测量波动时重测。','Record revision, controlled conditions, one change, units, both metrics and exceptions per run. Compare worst and median readings in the same units. Set gains and side-effect limits in advance. Repeat if conditions differ or effects fall within measurement noise.'))+
      field(t('取舍规则','Decision rule'),w(r.stagePlan[2]))+
      `<p class="pr-meta">${t('记录模板 · 日期 / 样件 / 对照 / 变量 / 主指标 / 次指标 / 偏差 / 继续或暂停 / 负责人','Log template · Date / Build / Control / Change / Primary / Secondary / Deviation / Proceed or hold / Owner')}</p>`)}
    ${section('06',t('下一轮检索','Next searches'),
      field(t('检索词起点','Seed terms'),w(topic.keywords))+queries+
      field(t('先扩大，再收窄','Widen, then narrow'),t('先逐个检索功能词与近义词，再去掉产品名称，用 A 和 B 对应部件名称分别交叉检索。沿两篇的分类号、引证与被引文献扩展到相邻行业。记录数据库、检索式、日期和排除原因。另查非专利资料。','Search each function and synonym. Remove product names and cross-search parts in A and B separately. Follow classifications and citations in both directions into adjacent industries. Record databases, queries, dates and exclusions. Search non-patent literature too.'))+
      field(t('同族与版本','Families and versions'),search))}
    ${section('07',t('交给专业人士核实','Professional review')+' · '+w(r.marketPlan[0]),
      (brief.market==='other'?'':field(t('同前缀文献','Matching publication prefixes'),territory+'<br>'+t('仅按公开号前缀分组。不能由此判断同族覆盖、权利状态或实施风险。','This groups identifiers by prefix only. Family coverage, rights and implementation risks remain open.')))+
      field(t('地区范围','Territory'),w(r.marketPlan[1]))+
      field(t('自由实施分析','Freedom to operate'),t('请按实际产品版本、行为、地区和日期，将每个必要特征对应到当地有效权利要求，另列在审申请、未知项和需要补查的同族。哪些结论需要书面意见？','For the actual product revision, activities, jurisdictions and dates, map each required element against current local claims. Separate pending applications, unknowns and missing family members. Where is a written opinion needed?'))+
      field(t('许可与申请','Licensing and filing'),t('若需要许可，谁能证明授权资格？地域、用途、改进归属和费用如何界定？若另有自己的改进，请在披露前核实贡献、归属、首次申请安排与期限。','If a license is needed, who can prove licensing authority? Clarify territory, field, improvements and fees. For your own changes, ask about contributors, ownership, first filing and deadlines before disclosure.'))+
      `<p class="pr-note">${t('本报告仅作研发初筛，不提供法律意见、权利要求解释、可专利性或自由实施结论。公开不代表获得许可。','Engineering triage only. No legal advice, claim construction, patentability finding or freedom-to-operate opinion. Publication does not confer permission.')}</p>`)}
  </div>`;
}

const offline='body{color:#192d28;background:white;font:16px/1.58 system-ui;margin:2rem auto;max-width:54rem;padding:0 5%;overflow-wrap:anywhere}h2{font-size:1.8em;line-height:1.2}h3{margin:2em 0 .6em;border-top:1px solid #abc6bb;padding-top:1em;color:#125448}h3 span{font:.85em monospace;margin-right:1em;color:#ad471f}h4{font-size:1.1em}a{color:#105d51}.pr-field,.pr-card{margin:1em 0}.pr-field p{margin:0}.pr-meta,small,.pr-mark{color:#4e665d;font-size:.87em}small{display:block}.pr-card{padding:0 1em;border-left:2px solid #c5d6cb}.pr-note{padding:.8em;background:#f0f3eb}.pr-mark{font-weight:700}@media print{body{font-size:10pt;margin:0;padding:0}h2,h3,h4,b{break-after:avoid}.pr-card,.pr-field{break-inside:avoid}}';
export function reportHTML(r,lang='en'){
  return `<!doctype html><html lang="${lang==='zh'?'zh-CN':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><title>IPAgent · ${esc(r.topic.title[lang==='zh'?0:1])}</title><style>${offline}</style></head><body>${renderReport(r,lang)}</body></html>`;
}
function cell(x){
  let value=String(x??'');
  if(/^[\s\p{Cf}\p{Cc}]*[=+\-@]|^[\t\r\n]/u.test(value.normalize('NFKC')))value="'"+value;
  return '"'+value.replaceAll('"','""')+'"';
}
export function reportCSV(r,lang='en'){
  const {t,v,labels,data,custom}=setup(r,lang);
  const {priority,secondary}=r.brief;
  const rows=[t(['顺序','对照','公开号','文献标题','核对链接','公开日','优先权日期','专利族','出处','技术线索','对应目标','特征解读','证据缺口','单因素验证建议','自带摘录（未核实）','研究问题','首要目标','次要约束','阶段','市场','记录日期','样件','固定条件','单一改动','主指标与单位','次指标与单位','异常','继续或暂停','负责人'],
    ['Reading order','Pair','Publication number','Title','Source','Published','Priority date','Family','Locator','Route','Relevance','Mechanism','Gap','Test proposal','Unverified supplied text','Question','Primary','Constraint','Stage','Market','Run date','Build','Controls','Single change','Primary and unit','Secondary and unit','Exception','Proceed or hold','Owner'])];
  for(const [rank,i] of r.ranking.entries()){
    const d=data[i];
    rows.push([rank+1,i===r.first?'A':i===r.second?'B':'',d.id,d.title,source(d),d.published,d.priority,d.family,v(d.locator),v(d.route),labels(d.fit),v(d.mechanism),v(d.gap),v(d.test),custom?d.excerpt:'',v(r.topic.question),v(names[priority]),v(names[secondary]),v(r.stagePlan[0]),v(r.marketPlan[0]),...Array(9).fill('')]);
  }
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
