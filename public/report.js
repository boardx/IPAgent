// Buyer-only data enters through renderReport. Exports use this snapshot only.
// No payment details, page URL, access token or browser storage are copied.
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const list = value => Array.isArray(value) ? value : [];
const labels = {
  ultrasonic:'超声', defect:'缺陷', 'state of health':'健康状态', 'thermal runaway':'热失控',
  calorimeter:'量热仪', charge:'电荷与充电', inspection:'检测', torque:'扭矩', optical:'光学',
  position:'位置', velocity:'速度', actuator:'执行器', force:'力', robotic:'机器人'
};
const term = (s, lang) => lang === 'zh' ? labels[String(s).toLowerCase()] || s : s;
const roleName = (role, lang) => ({
  direct:['直接相关','Direct'], adjacent:['相邻技术','Adjacent'], control:['对照技术','Control']
})[role]?.[lang === 'zh' ? 0 : 1] || role;
const topicName = (topic, lang) => topic === 'battery'
  ? lang === 'zh' ? '电芯检测与热安全' : 'Cell inspection and thermal safety'
  : lang === 'zh' ? '机器人关节扭矩传感' : 'Torque sensing for robotic joints';
const focusName = (focus, lang) => ({
  feasibility:['技术可行性','Feasibility'], validation:['工程验证','Validation'], licensing:['许可调研','Licensing']
})[focus]?.[lang === 'zh' ? 0 : 1] || focus;
function dateTime(value) {
  if (!value) return '—';
  const str = String(value);
  if (/^\d{4}-\d\d-\d\d$/.test(str)) return str;
  const d = new Date(/(?:Z|[+-]\d\d:?\d\d)$/i.test(str) ? str : str.replace(' ','T')+'Z');
  return Number.isNaN(d.valueOf()) ? '—' : d.toISOString().slice(0,16).replace('T',' ')+' UTC';
}
function safeHref(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Render an unlinked label if a public URL is unavailable. */ }
  return '';
}
function refs(item) {
  const records = list(item.sources).map(s => ({label:s.label,url:safeHref(s.url)}));
  const primary = 'https://technology.nasa.gov/patent/'+encodeURIComponent(item.id);
  if (!records.some(r => r.url.replace(/\/$/,'')===primary)) {
    records.unshift({url:primary,label:'NASA Technology Transfer · '+item.id});
  }
  return records;
}
function patent(item, lang) {
  const ids = list(item.patents).filter(id=>/^\d{6,9}$/.test(id)).map(id=>'US '+id);
  if (item.pending) ids.push(lang==='zh'?'目录标记为申请中':'Pending per source');
  return ids.join(' · ') || (lang==='zh'?'未核对专利编号':'Patent ID unverified');
}
const numbering = n => String(n+1).padStart(2,'0');
const icon = name => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
  download:'<path d="M3 15v6h18v-6M12 3v13m-5-5 5 5 5-5"/>',
  print:'<path d="M6 9V3h12v6m0 8h3V9H3v8h3m0-3h12v7H6zM17 12h1"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  external:'<path d="M5 19 19 5M6 5h13v13"/>',
  copy:'<path d="M5 15H3V3h12v2M8 8h13v13H8z"/>'
}[name]}</svg>`;
const read = (v,lang) => v?.[lang] ?? v?.en ?? '';
function inquiry(data, item, lang) {
  const focus = {
    feasibility:['能否提供原型当前阶段、安装要求及适用范围？','Could you share prototype maturity, installation requirements and operating limits?'],
    validation:['能否分享测试条件、对照数据、测量不确定度和已知局限？','Could you share test conditions, control data, measurement uncertainty and known limitations?'],
    licensing:['可否说明评估和商业许可各自的适用领域、地域、制造地要求、费用与申请步骤？','What fields of use, territories, manufacturing requirements, fees and application steps apply to evaluation and commercial licenses?']
  }[data.focus];
  const terms = list(data.priorities).map(k=>term(k,lang)).join(lang==='zh'?'、':', ');
  if(lang==='zh') return `主题  ${item.id} · ${read(item.title,lang)} 技术评估咨询

技术转移团队，您好！

我们正为 [非保密应用场景] 评估 NASA 技术 ${item.id}。目标市场为 [市场]，拟在 [制造地] 制造。${terms?`我们关注的技术条件包括${terms}。`:''}

目前需要进一步核实的事项如下。
${read(item.gap,lang)}

请问有哪些公开资料可帮助我们核实？${focus[0]}
也请确认涉及的专利或申请、当前可洽谈的许可范围以及下一步应联系的团队。

谢谢！
[姓名与单位]`;
  return `Subject — Technology evaluation inquiry for ${item.id}

Dear Technology Transfer team,

We are assessing NASA technology ${item.id} for [non-confidential use case] in [market]. We expect to manufacture in [location].${terms?` Our priorities include ${terms}.`:''}

We would like to clarify the following point.
${read(item.gap,lang)}

What public documentation could help resolve this question? ${focus[1]}
Please also confirm the relevant patents or applications, the licensing scope currently open for discussion and the appropriate contact for next steps.

Best regards,
[Name and organization]`;
}
function role(item,lang) {
  const kind = ['direct','adjacent','control'].includes(item.role)?item.role:'control';
  return `<span class="ipr-kind ipr-${kind}">${escape(roleName(kind,lang))}</span>`;
}
function termsView(item,lang) {
  const t=(zh,en)=>lang==='zh'?zh:en;
  const group=(items,label,cl)=>list(items).length ?
    `<div class="ipr-cue ${cl}"><strong>${label}</strong>${escape(items.map(x=>term(x,lang)).join(' · '))}</div>`:'';
  return group(item.matched,t('命中','Found'),'ipr-match')+
    group(item.missing,t('待核实','Unverified'),'ipr-unverified') || '—';
}
function reportContent(data,lang,offline=false) {
  const t=(zh,en)=>lang==='zh'?zh:en;
  const value=v=>escape(read(v,lang));
  const priorities=list(data.priorities).map(k=>term(k,lang)).join(' · ');
  const items=data.items;
  const lead=items.find(x=>x.role==='direct');
  const purpose={
    validation:t('先取得可复现的对照数据，再设计验证试验。优先检查各方法的测试条件与误差范围。','Request reproducible control data before designing a validation trial. Compare test conditions and uncertainty across methods.'),
    feasibility:t('先判断工作原理与目标工况是否一致，再核对尺寸、接口和样机成熟度。','Compare the operating principle with the intended use, then verify dimensions, interfaces and prototype maturity.'),
    licensing:t('先选出有技术依据的候选，向技术转移方核实权利范围、地域与试用条件。','Shortlist technically relevant candidates. Ask the technology transfer office about rights, geography and evaluation terms.')
  }[data.focus];
  const matrix=items.map((item,i)=>{
    const name=`<span class="ipr-index">${numbering(i)}</span><span>${value(item.title)}<small>${escape(item.id)}</small></span>`;
    const open=offline ? `<a href="#ipr-${lang}-${i}" class="ipr-pick">${name}</a>` :
      `<button type="button" data-item="${i}" class="ipr-pick" aria-label="${t('查看证据','Inspect evidence')} ${value(item.title)}">${name}${icon('arrow')}</button>`;
    return `<tr><th scope="row">${open}${role(item,lang)}</th><td>${termsView(item,lang)}</td>
      <td><span class="ipr-mini">${t('待补证据','Evidence gap')}</span>${value(item.gap)}</td></tr>`;
  }).join('');
  const detail=items.map((item,i)=>`<article id="ipr-${lang}-${i}" class="ipr-record" tabindex="-1">
    <div class="ipr-line"><span class="ipr-id">${numbering(i)} / ${escape(item.id)}</span>${role(item,lang)}</div>
    <h4>${value(item.title)}</h4>
    <p class="ipr-small">${escape(patent(item,lang))} · ${t('资料日期','Source review')} ${escape(dateTime(item.checked))}</p>
    <div class="ipr-pair"><div><h5>${t('资料依据','What the sources show')}</h5><p>${value(item.fact)}</p></div>
      <div><h5>${t('待补证据','Evidence gap')}</h5><p>${value(item.gap)}</p></div></div>
    <div class="ipr-test"><h5>${t('建议验证步骤','Proposed verification')}</h5><p>${value(item.test)}</p></div>
    ${item.excerpt?`<h5>${t('目录原文摘录','Catalog excerpt')}</h5><blockquote lang="en">${escape(item.excerpt)}</blockquote>`:''}
    <h5>${t('原始来源','Primary sources')}</h5>
    <ul class="ipr-refs">${refs(item).map(ref=>`<li>${ref.url?
      `<a href="${escape(ref.url)}" rel="noopener noreferrer" target="_blank">${escape(ref.label)} ${icon('external')}</a><span class="ipr-url">${escape(ref.url)}</span>`:escape(ref.label)}</li>`).join('')}</ul>
  </article>`).join('');
  const activity=list(data.changes).map(c=>{
    const action={edited:t('修订','Edited'),added:t('新增','Added'),removed:t('移出','Removed')}[c.action]||c.action;
    return `<li><span>${escape(dateTime(c.observed))}</span><strong>${escape(action)} · ${escape(c.id)}</strong><span>${escape(c.title)}</span></li>`;
  }).join('');
  return `<div class="ipr" lang="${lang==='zh'?'zh-CN':'en'}">
    <section class="ipr-banner"><div class="ipr-line">
      <span class="ipr-id">IPAGENT &nbsp; / &nbsp; ${t('专利技术调研','TECHNOLOGY SCOUTING')}</span>
      <span class="ipr-number">${t('订单','Order')} ${escape(data.orderId)}</span></div>
      <h2>${topicName(data.topic,lang)}</h2>
      <p class="ipr-lede"><strong>${escape(focusName(data.focus,lang))}</strong> &nbsp;·&nbsp; ${escape(purpose)}</p>
      ${priorities?`<p class="ipr-priorities">${t('优先条件','Priorities')} &nbsp; / &nbsp; ${escape(priorities)}</p>`:''}
      <div class="ipr-facts">
        <div><span>${t('报告生成','Prepared')}</span>${escape(dateTime(data.generatedAt))}</div>
        <div><span>${t('目录快照','Catalog snapshot')}</span>${escape(dateTime(data.checked))}</div>
        <div><span>${t('监测截止','Monitoring until')}</span>${escape(dateTime(data.expiresAt))}</div>
      </div>
    </section>
    ${offline?'':`<div class="ipr-tools">
      <button type="button" data-export="html">${icon('download')} ${t('双语离线报告','Bilingual HTML')}</button>
      <button type="button" data-export="csv">${icon('download')} ${t('双语矩阵 CSV','Bilingual CSV')}</button>
      <button type="button" data-export="print">${icon('print')} ${t('打印或存为 PDF','Print or save PDF')}</button>
      <span role="status"></span></div>`}
    <section class="ipr-block"><h3>${t('技术对照矩阵','Technology comparison')}</h3>
      <p class="ipr-small">${t('点击名称查看证据。直接相关项回应核心用途，相邻项可供借鉴，对照项帮助判断边界。关键词命中不能证明性能。','Select a technology to inspect its evidence. Direct entries address the target use, adjacent entries inform it and controls show boundaries. Term matches do not establish performance.')}</p>
      <table class="ipr-matrix"><thead><tr><th scope="col">${t('技术与定位','Technology and role')}</th>
        <th scope="col">${t('条件覆盖','Priority coverage')}</th><th scope="col">${t('待补证据','Evidence gap')}</th></tr></thead>
        <tbody>${matrix}</tbody></table>
    </section>
    <section class="ipr-block"><h3>${t('证据与验证方案','Evidence and proposed tests')}</h3>${detail}</section>
    ${lead?`<section class="ipr-block ipr-letter"><div class="ipr-line"><h3>${t('许可询问草稿','Licensing inquiry draft')}</h3>
      ${offline?'':`<button type="button" data-copy>${icon('copy')} ${t('复制草稿','Copy draft')}</button>`}</div>
      <p class="ipr-small">${escape(lead.id)} · ${t('请补全方括号内容，核对收件人并删除保密信息。系统不会发送邮件。','Complete the brackets, verify the recipient and remove confidential information. Nothing is sent automatically.')}</p>
      <pre>${escape(inquiry(data,lead,lang))}</pre></section>`:''}
    <section class="ipr-block"><h3>${data.days===30?t('30 天目录监测','30-day catalog monitoring'):t('90 天目录监测','90-day catalog monitoring')}</h3>
      <p class="ipr-small">${t('最近核对','Last check')} ${escape(dateTime(data.monitorChecked))} · ${t('记录仅反映目录变化。移出目录不代表专利失效。','Observations describe catalog changes only. Removal does not establish patent expiry.')}</p>
      ${data.monitorStale?`<p class="ipr-warn">${t('同步延迟，近期变化可能尚未显示。','Sync delayed. Recent changes may be missing.')}</p>`:''}
      ${activity?`<ul class="ipr-observations">${activity}</ul>`:`<p class="ipr-none">${t('本次快照未记录到相关变化。','No relevant changes recorded in this snapshot.')}</p>`}
      <p class="ipr-small">${offline?t('此离线副本不会自动更新。请在服务期内回到原订单查看新变化。','This offline copy is fixed. Return to the original order during the service period to see new observations.'):t('在服务期内重新打开订单可查看新变化。导出的副本保留当前快照。','Reopen your order during the monitoring period to see new observations. Downloads preserve the current snapshot.')}</p>
    </section>
    <p class="ipr-note">${t('IPAgent 依据公开资料自动生成本报告。NASA 技术编号和专利号分别列示。许可资格、权利有效性、实施自由及工程性能均需独立核实。','IPAgent generated this report from public materials. NASA technology references and patent numbers are separate identifiers. Verify eligibility, validity, freedom to operate and engineering performance independently.')}</p>
  </div>`;
}

function csvField(field) {
  const value=String(field??'').replaceAll('\u0000','');
  // Protect cells when opened in spreadsheet software, including leading
  // whitespace, zero-width controls and full-width operator variants.
  const risky=/^[\s\p{Cf}\p{Cc}]*[=+@-]|^[\r\n\t]/u.test(value.normalize('NFKC'));
  return '"'+(risky?"'":'')+value.replaceAll('"','""')+'"';
}
function matrixCSV(data) {
  const heading=['Order','Topic','Focus','Prepared UTC','Catalog UTC','Monitoring until UTC','Priorities',
    'NASA reference','Role','定位','Technology','技术','Matched keywords','Unverified keywords','Evidence',
    '资料依据','Gap','待补证据','Proposed test','建议验证步骤','Catalog excerpt','Patent references',
    'Source review date','Public sources'];
  const records=data.items.map(r=>[
    data.orderId,topicName(data.topic,'en'),focusName(data.focus,'en'),dateTime(data.generatedAt),dateTime(data.checked),
    dateTime(data.expiresAt),list(data.priorities).join(' | '),r.id,roleName(r.role,'en'),roleName(r.role,'zh'),
    read(r.title,'en'),read(r.title,'zh'),list(r.matched).join(' | '),list(r.missing).join(' | '),
    read(r.fact,'en'),read(r.fact,'zh'),read(r.gap,'en'),read(r.gap,'zh'),read(r.test,'en'),read(r.test,'zh'),
    r.excerpt,patent(r,'en'),dateTime(r.checked),refs(r).map(ref=>ref.label+' '+ref.url).join(' | ')
  ]);
  return '\ufeff'+[heading,...records].map(row=>row.map(csvField).join(',')).join('\r\n')+'\r\n';
}
function offlineHTML(data,lang) {
  const other=lang==='zh'?'en':'zh';
  // Copy just our local stylesheet. Nothing is fetched by the offline file.
  const cssSheet=[...document.styleSheets].find(s=>s.href && new URL(s.href).pathname==='/report.css' &&
    new URL(s.href).origin===location.origin);
  const css=cssSheet?[...cssSheet.cssRules].map(x=>x.cssText).join('\n'):
    '.ipr{font:15px/1.6 system-ui}.ipr table{border-collapse:collapse}.ipr th,.ipr td{border:1px solid #ccc;padding:10px;text-align:left}.ipr pre{white-space:pre-wrap}.ipr svg{display:none}.ipr-url{display:block}.ipr-record{break-inside:avoid}';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>IPAgent · ${escape(topicName(data.topic,lang))}</title>
    <style>body{width:min(92%,1140px);margin:30px auto}.ipr-lang a{font:600 15px system-ui;color:#a43916;margin-right:20px}
    .ipr-lang{padding-bottom:20px} .ipr-edition+.ipr-edition{margin-top:60px;break-before:page}
    @media print{.ipr-lang{display:none}} ${css}</style></head><body>
    <div class="ipr-lang"><a href="#edition-en">English</a><a href="#edition-zh">中文</a></div>
    ${[lang,other].map(l=>`<div class="ipr-edition" id="edition-${l}">${reportContent(data,l,true)}</div>`).join('')}
    </body></html>`;
}
function saveFile(content,type,name) {
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  anchor.download=name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),20000);
}

export function renderReport(element,data,lang='en') {
  lang=lang==='zh'?'zh':'en';
  const t=(zh,en)=>lang==='zh'?zh:en;
  const name='IPAgent-'+(data.topic==='battery'?'battery':'torque')+'-'+dateTime(data.generatedAt).slice(0,10);
  element.innerHTML=reportContent(data,lang);
  const status=element.querySelector('[role=status]');
  for(const button of element.querySelectorAll('[data-item]')){
    button.addEventListener('click',()=>{
      const item=element.querySelectorAll('.ipr-record')[Number(button.dataset.item)];
      item.focus({preventScroll:true});
      item.scrollIntoView({block:'start'});
    });
  }
  for(const button of element.querySelectorAll('[data-export]')){
    button.addEventListener('click',()=>{
      try {
        if(button.dataset.export==='print'){
          // Isolate the report from checkout UI and the buyer's recovery code.
          const report=element.querySelector('.ipr');
          report.classList.add('ipr-printing');
          const restore=()=>report.classList.remove('ipr-printing');
          window.addEventListener('afterprint',restore,{once:true});
          try {window.print();} catch (error) {restore();throw error;}
          return;
        }
        if(button.dataset.export==='csv')saveFile(matrixCSV(data),'text/csv',name+'.csv');
        else saveFile(offlineHTML(data,lang),'text/html',name+'.html');
        status.textContent=t('已生成文件','File prepared');
      }catch{
        status.textContent=t('导出失败，请使用浏览器打印。','Export failed. Please print from your browser.');
      }
    });
  }
  const copy=element.querySelector('[data-copy]');
  if(copy)copy.addEventListener('click',async()=>{
    const draft=element.querySelector('.ipr-letter pre');
    try{
      await navigator.clipboard.writeText(draft.textContent);
      copy.textContent=t('已复制','Copied');
    }catch{
      const selection=window.getSelection();
      selection?.selectAllChildren(draft);
      copy.textContent=t('请手动复制选中文字','Copy the selection manually');
    }
  });
}
