import {scout, alternatives} from './match.js';
const $ = selector => document.querySelector(selector);
const panel = $('#panel');
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const icons = {
  search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  close:'<path d="m5 5 14 14M5 19 19 5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  book:'<path d="M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-4Z"/>',
  arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  out:'<path d="M5 19 19 5M5 5h14v14"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m4 13 5 5L20 6"/>',
  radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 8-8"/><circle cx="12" cy="12" r="1"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  file:'<path d="M4 15v6h16v-6M12 3v13m-5-5 5 5 5-5"/>',
  scan:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="4"/>',
  shield:'<path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z"/><path d="m8 12 3 3 5-6"/>',
};
const icon=(key,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
const t=(zh,en)=>lang==='zh'?zh:en;
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('ipa:'+key))??fallback;}catch{return fallback;}
}
function store(key,value){
  try{localStorage.setItem('ipa:'+key,JSON.stringify(value));return true;}
  catch{notify(t('浏览器存储不可用，刷新后记录会消失','Browser storage unavailable. Changes last only this session.'));return false;}
}
let lang = new URLSearchParams(location.search).get('lang') || read('lang',navigator.language.startsWith('zh')?'zh':'en');
if(lang!=='en') lang='zh';
let saved=read('saved',[]), watches=read('watches',[]), tokens=read('receipts',[]);
let page='discover', query='', category='', limit=9, catalog, rows=[], byId=new Map(), matches=new Map(), draft='', noticeTimer;
const source=id=>'https://technology.nasa.gov/patent/'+encodeURIComponent(id);
const external=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('out',15)}</a>`;
const button=(action,label,cl='',val='')=>`<button type="button" class="${cl}" data-do="${action}" data-val="${esc(val)}">${label}</button>`;
const names={
  'MSC-TOPS-40':'电池管理系统','MSC-TOPS-35':'电池充电均衡系统','LAR-TOPS-378':'电池指纹快速检测技术',
  'MSC-TOPS-136':'压痕式热失控触发装置','MFS-TOPS-75':'固态超级电容混合电池','MSC-TOPS-141':'锂离子电池包防护系统',
  'LAR-TOPS-395':'电池超声波无损检测','MSC-TOPS-119':'抑制热失控蔓延的碳纤维套筒','MSC-TOPS-75':'电池内部短路测试装置',
  'LEW-TOPS-187':'固态电池轻量化等压外壳','LEW-TOPS-167':'SABERS 固态锂硫电池','LEW-TOPS-188':'新一代固态锂硫电池组合',
  'LAR-TOPS-375':'固态电池碳双极膜','LEW-TOPS-186':'固态电池混合导电正极与致密电解质',
  'MSC-TOPS-77':'锂离子电芯量热仪','LAR-TOPS-302':'无溶剂多孔石墨烯网','GSC-TOPS-360':'柔性视觉巡检机器人',
  'MSC-TOPS-70':'基础设施勘察机器人','MSC-TOPS-81':'开口环式扭矩传感器','MSC-TOPS-104':'先进机器人感知技术',
  'KSC-TOPS-1':'腐蚀检测与防护智能涂层','MSC-TOPS-93':'支持优先数据转发的可穿戴 RFID 传感标签',
};
const featured=['MSC-TOPS-40','MSC-TOPS-81','GSC-TOPS-360','KSC-TOPS-1','LAR-TOPS-395','LEW-TOPS-167','MSC-TOPS-119','MSC-TOPS-93','MSC-TOPS-77'];
const short={
  'MSC-TOPS-40':['监控并均衡串联电芯的电量，检测并联电芯故障。','Monitor series cell charge, balance cells and detect faults in parallel packs.'],
  'MSC-TOPS-81':['通过光学感知测量旋转系统的位置、速度和扭矩。','Measure position, velocity and torque in rotating assemblies using optical sensing.'],
  'GSC-TOPS-360':['利用可调姿态的柔性探头，检查航天器内部的狭小空间。','Inspect hard-to-reach spacecraft components with a flexible camera probe.'],
  'KSC-TOPS-1':['检测基材早期腐蚀，并对局部损伤作出响应。','Detect early corrosion and respond to local damage in coated substrates.'],
  'LAR-TOPS-395':['利用高频声波识别电池内部缺陷和质量差异。','Use high-frequency sound waves to reveal internal cell defects and variation.'],
  'LEW-TOPS-167':['以固态材料替代易燃的液态电解质，探索更安全的电池结构。','Replace flammable liquid electrolytes with solid materials in rechargeable cells.'],
};
const groups={
  'Power Generation and Storage':['能源与储能','Energy storage','battery'],
  'Sensors':['传感器','Sensors','sensor'],
  'Robotics Automation and Control':['机器人与控制','Robotics','robotics'],
  'Materials and Coatings':['材料与涂层','Materials','materials'],
};
const group=r=>groups[r.category]?.[lang==='zh'?0:1]||r.category;
const name=r=>lang==='zh'&&names[r.id]||r.title;
const exampleList=()=>[t('锂电池热失控防护','Battery thermal runaway'),t('无线传感器','Wireless sensors'),t('耐高温涂层','High-temperature coatings')];
const examples=()=>exampleList().map(x=>button('example',esc(x),'example',x)).join('');
function notify(message){
  const n=$('#notice');
  n.textContent=message;n.hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>n.hidden=true,3200);
}
function send(path,data,method='POST'){
  return fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
}
function count(event){
  if (navigator.doNotTrack!=='1' && !navigator.globalPrivacyControl) send('event',{event}).catch(()=>{});
}
function changes(w){
  const ids=scout(rows,w.query,lang).results.map(x=>x.id);
  const added=ids.filter(x=>!w.baseline.includes(x));
  const gone=w.baseline.filter(x=>!ids.includes(x));
  return {ids,added,gone};
}
function header(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title='IPAgent · '+t('专利许可机会检索','Patent licensing scout');
  const nav=(id,title,badge)=>button('nav',title+(badge?`<small>${badge}</small>`:''),page===id?'active':'',id);
  const research='/plans/?lang='+lang;
  const notes=t('调研笔记','Field notes');
  $('#top nav').innerHTML=nav('discover',t('技术发现','Discover'))+nav('saved',t('收藏夹','Saved'),saved.length)+
    nav('watches',t('我的监测','Monitors'),watches.length)+
    `<a href="/field-notes/" hreflang="en">${notes}</a>`;
  $('.actions').innerHTML=button('language',icon('globe')+t('EN','中文'),'language')+
    `<a class="dark" href="${research}">${t('方案与价格','Plans & pricing')}${icon('arrow',16)}</a>`;
  $('#offer').hidden=page!=='discover'||!!query||!!category;
  $('#offer-title').textContent=t('从三项技术开始比较','Compare three technologies side by side');
  $('#offer p').textContent=t('先用免费算例验证思路。需要留档时，可选自选工作表、电芯或关节单课题报告、双课题研究包。',
    'Start with a free exercise. Choose a worksheet for your shortlist or a report on battery inspection, torque sensing or both.');
  $('.explore').innerHTML=`<a href="/guides/${t('zh/','')}">${t('20 个工程案例','20 engineering guides')}</a>
    <a href="/workbook/?lang=${lang}">${t('免费试用工作表','Try a worksheet')}</a>
    <a href="/daily/${t('zh/','')}">${t('每日评审练习','Daily exercise')}</a>`;
  $('.offer-actions span').textContent=t('一次付清','One-time purchase');
  const pack=$('.offer-actions a');
  pack.href=research;
  pack.innerHTML=t('比较方案','Compare plans')+icon('arrow',17);
  $('footer').innerHTML=`<div class="wrap"><span>IPAgent · ${t('独立调研工具，与 NASA 无隶属关系。仅供技术初筛。','Independent research tool. No NASA affiliation or endorsement.')}</span>
    <div class="links"><a href="/?lang=${lang}">${t('查专利','Patent research')}</a>${button('info',t('来源与隐私','Sources & privacy'))}
    <a href="/fit/" hreflang="en">${t('评审清单（英文）','Review checklist')}</a>
    <a href="/field-notes/" hreflang="en">${notes}</a><a href="/partners/?lang=${lang}">${t('教学与合作资料','Workshop kit')}</a>
    <a href="/daily/${t('zh/','')}feed.xml">RSS</a><a href="/research?lang=${lang}">${t('已购内容','My research')}</a>
    <a href="${research}">${t('比较方案','Compare plans')}</a></div></div>`;
}
function searchBox(){
  return `<form class="search" id="search">${icon('search',23)}
    <input name="q" type="search" required maxlength="180" spellcheck="false" autocomplete="off" aria-label="${t('技术需求','Technology brief')}" placeholder="${t('输入技术需求或专利号…','Technology or patent ID…')}" value="${esc(query)}">
    <button class="orange" ${rows.length?'':'disabled'}>${t('开始检索','Search')} ${icon('arrow',19)}</button></form>`;
}
function hero(){
  const el=$('#hero');
  el.className=page==='discover'?(query?'compact':'landing'):'';
  el.innerHTML=page!=='discover'?'':query?`<div class="wrap inline-search">${searchBox()}${button('nav',t('清空检索','Clear search'),'plain','discover')}</div>`:
  `<div class="wrap stage"><div class="intro">
   <div class="eyebrow"><i></i> ${t('专利技术侦察','PATENT SCOUT')} <span>/</span> NASA TECH TRANSFER</div>
   <h1>${t('发现专利许可机会','Discover patents<br>for licensing')}<b>.</b></h1>
   <p>${t('描述研发需求，筛选相关技术，获取原文依据和许可洽谈清单。','Match your R&D needs to public NASA technologies, check the evidence and prepare a licensing inquiry.')}</p>
   ${searchBox()}<div class="examples"><span>${t('试试','Try')}</span>${examples()}</div>
   </div><figure><img src="/art/cell.svg" alt=""><figcaption>FIG. 01 &nbsp; / &nbsp; LI-ION CELL</figcaption></figure></div>`;
}
function status(){
  if(!catalog) return '';
  const warning=catalog.fallback||catalog.failures||Date.now()-Date.parse(catalog.checked.replace(' ','T')+'Z')>36*3600000;
  return `<button data-do="info" class="source ${warning?'warning':''}"><i></i>${warning?t('使用历史快照','Using snapshot'):t('目录快照','Catalog as of')} ${esc(catalog.checked.slice(0,10))}</button>`;
}
function bookmark(id) {
  const on=saved.includes(id);
  const label=on?t('取消收藏','Remove from saved'):t('收藏技术','Save technology');
  return `<button class="bookmark ${on?'on':''}" data-do="save" data-val="${esc(id)}" aria-pressed="${on}" title="${label}" aria-label="${label}">${icon('book',20)}</button>`;
}
function card(r){
  const m=matches.get(r.id);
  const text= m?.evidence || (short[r.id] ? t(...short[r.id]) : r.summary);
  const art=groups[r.category]?.[2];
  const img=art && featured.includes(r.id) && !m ? `<img src="/art/${art}.svg" alt="">`:'';
  return `<article class="card ${img?'illustrated':''}">
    <div class="meta"><span>${esc(group(r))}</span>${bookmark(r.id)}</div>
    <div class="card-body">${img}<h3>${button('open',esc(name(r)),'title',r.id)}</h3>
     <p>${esc(text)}</p></div>
    ${m?`<div class="tags">${m.matches.map(x=>`<span>${esc(x)}</span>`).join('')}${m.missing.length?`<em>${t('待核实','Check')} · ${esc(m.missing.join(', '))}</em>`:''}</div>`:''}
    <div class="card-end"><code>${esc(r.id)}</code>${r.checked?`<span>${r.pending?t('申请中','Pending'):t('已列专利号','Patent ID listed')}</span>`:''}${icon('arrow',18)}</div>
  </article>`;
}
function render(){
  header();hero();results();
}
function results(){
  const el=$('#content');
  matches=new Map();
  if(!rows.length){el.innerHTML=`<div class="empty">${t('正在载入技术目录…','Loading technology catalog…')}</div>`;return;}
  if(page==='watches'){el.innerHTML=watchPage();return;}
  let list=[], title='', details='', actions='';
  if(page==='saved'){
    title=t('收藏夹','Saved technologies')+`<sup>${saved.length}</sup>`;
    list=saved.map(id=>byId.get(id)).filter(Boolean);
    const absent=saved.filter(id=>!byId.has(id));
    details=`<p class="sub">${t('收藏仅保存在本浏览器。导出简报可并排核对候选、证据和待确认问题。','Saved in this browser. Export a brief to compare sources, evidence and open questions.')}</p>
    ${absent.map(id=>button('save',esc(id)+t(' 已移出目录 · 取消收藏',' left the catalog · Remove'),'soft',id)).join('')}`;
    if(list.length) actions=button('export',icon('file')+t('导出简报','Export brief'),'dark');
    const picks=list.slice(0,3).map(r=>r.id);
    if(picks.length===3)actions=`<a class="outline" data-shortlist href="/workbook/?lang=${lang}&amp;ids=${picks.map(encodeURIComponent).join(',')}">${t('对比前 3 项','Compare first 3')}</a>`+actions;
  }else if(query){
    const record=scout(rows,query,lang);
    matches=new Map(record.results.map(r=>[r.id,r]));
    list=record.results.map(r=>byId.get(r.id));
    title=t('候选技术','Matches')+`<sup>${list.length}${list.length===100?'+':''}</sup>`;
    const watching=watches.some(w=>w.query===query);
    actions=button('watch',icon(watching?'check':'radar')+(watching?t('查看监测','View monitor'):t('监测此检索','Monitor search')),'outline')+
      (list.length?button('export',icon('file')+t('导出简报','Export brief'),'dark'):'');
    details=`<div class="sub">${record.terms.length?esc(t('识别条件 · ','Matched concepts · ')+record.terms.join(' / ')):''}
     ${record.unresolved.length?`<p class="warning">${t('未识别或未找到 · ','Unrecognized or absent · ')}${esc(record.unresolved.join(' / '))}</p>`:''}
     ${list.length===100?t(' · 仅展示前 100 项',' · Showing the top 100'):''}</div>`;
  }else {
    title=category?t('技术目录','Catalog'):t('精选技术','Featured technologies');
    actions=button('category',(category?t('返回精选','Back to featured'):t('查看全部 ','Browse all ')+rows.length)+icon('arrow',17),'browse',category?'':'all');
    const order=[...featured.map(id=>byId.get(id)).filter(Boolean),...rows.filter(r=>!featured.includes(r.id))];
    list=category?order.filter(r=>category==='all'||r.category===category):order.filter(r=>featured.includes(r.id)).slice(0,6);
    if(category)details=`<div class="filters"><select aria-label="${t('分类','Filter')}" id="filter">
      <option value="all">${t('全部领域','All fields')}</option>${[...new Set(rows.map(r=>r.category))].sort().map(c=>`<option ${c===category?'selected':''} value="${esc(c)}">${esc(group({category:c}))}</option>`).join('')}</select> ${list.length} ${t('项技术','technologies')}</div>`;
  }
  el.innerHTML=`<div class="section-head"><h2>${title}</h2><div class="tools">${actions}</div></div>${details}
    ${list.length?`<div class="grid">${list.slice(0,limit).map(card).join('')}</div>
    ${list.length>limit?button('more',t('加载更多','Show more')+icon('down'),'outline more'):''}`:empty()}
    <div class="endnotes">${status()}<span>${t('检索在本机运行 · 专利状态与许可条件需另行核实','Local matching · Verify patent status and licensing terms separately')}</span></div>`;
  el.querySelector('[data-shortlist]')?.addEventListener('click',()=>count('saved_workbook'));
}
function empty(){
  const savedPage=page==='saved';
  const options=savedPage?[]:alternatives(rows,scout(rows,query,lang),lang);
  const next=options.length?`<p>${t('以下为放宽一个条件后的独立检索，需重新核实原始需求。','These separate searches drop one requirement. Recheck the omitted condition.')}</p>
   <div class="examples">${options.map(o=>button('example',esc(t('暂去掉「'+o.omitted+'」','Drop “'+o.omitted+'”'))+' · '+o.count+(o.count===100?'+':''),'example',o.query)).join('')}</div>`:`<div class="examples">${examples()}</div>`;
  return `<div class="empty">${icon(savedPage?'book':'search',30)}
    <h3>${savedPage?t('还没有收藏技术','No saved technologies'):t('当前目录没有足够证据','No supported match in this catalog')}</h3>
    <p>${savedPage?t('点击技术卡片右上角的书签，建立复核清单。','Use the bookmark on a technology card to build your shortlist.'):t('可尝试缩短需求或改用英文关键词。查无结果不能排除其他专利。','Try fewer terms. No result does not rule out other patents.')}</p>
    ${savedPage?button('nav',t('浏览技术','Discover technologies'),'dark','discover'):next}</div>`;
}
function historyView(){
  const changes=catalog.changes||[];
  const label={added:t('新增','Added'),edited:t('修订','Edited'),removed:t('移出','Removed')};
  const rows=changes.map(event=>{
    const link=byId.has(event.id)?button('open',esc(event.title),'plain',event.id):esc(event.title);
    return `<li><code>${esc(event.observed.slice(0,16))} UTC · ${label[event.action]} · ${esc(event.id)}</code><br>${link}</li>`;
  });
  return `<section class="history"><h3>${t('最近 7 天的云端目录变化','Catalog activity · last 7 days')}</h3>
    <p>${t('按观察时间展示最近 100 条。移出仅表示不再出现在跟踪主题中，不代表专利失效。','Latest 100 observations. Leaving these feeds does not establish that patent rights have expired.')}</p>
    ${catalog.fallback||!catalog.changes?t('快照模式下无法查看变化记录。','Change history unavailable in this snapshot.'):
      rows.length?`<ol>${rows.join('')}</ol>`:t('暂未记录到目录变化。','No changes recorded yet.')}</section>`;
}
function watchPage(){
  return `<div class="section-head"><h2>${t('我的监测','Monitors')}<sup>${watches.length}</sup></h2></div>
    <p class="sub">${t('云端每小时轮换一个公开主题。每次打开页面，本机会把前 100 个匹配项与上次确认的清单比较，不发送邮件。','One public topic refreshes each hour. Reopening the page compares the top 100 matches on this device to your last acknowledged list. No email alerts.')}</p>
    ${watches.length?watches.map((w,i)=>{
      const {ids,added,gone}=changes(w);
      return `<article class="watch"><div><h3>${esc(w.query)}</h3><p>${ids.length} ${t('项匹配','matches')} · ${t('新增','Added')} ${added.length} · ${t('移出','Removed')} ${gone.length}</p>
        ${added.map(id=>button('open','+ '+esc(id),'example',id)).join('')}${gone.length?`<p>− ${esc(gone.join(', '))}</p>`:''}</div>
        <div class="tools">${button('example',t('查看结果','View results'),'dark',w.query)}
        ${added.length||gone.length?button('ack',t('已阅','Acknowledge'),'outline',i):''}
        ${button('unwatch',t('停止监测','Remove'),'plain',i)}</div></article>`;
    }).join(''):`<div class="empty">${icon('radar',32)}<h3>${t('从一次检索开始','Start with a search')}</h3>
      <p>${t('检索后点击「监测此检索」，仅在本机保存需求。','Choose Monitor search in the results to keep a brief on this device.')}</p>
      <div class="examples">${examples()}</div></div>`}
      ${historyView()}<div class="endnotes">${status()}</div>`;
}
function dialog(title,html) {
  panel.innerHTML=`<div class="modal-top"><h2 id="panel-title">${esc(title)}</h2><button type="button" class="x" data-do="close" aria-label="${t('关闭','Close')}">${icon('close',23)}</button></div><div class="modal-inner">${html}</div>`;
  if(!panel.open) panel.showModal();
  panel.scrollTop=0;
}
function patentLabel(r){
  if(!r.checked)return t('尚未人工核对专利号','Patent identifiers not yet reviewed');
  return (r.pending?t('来源标注申请中','Listed as patent pending'):r.patents.map(n=>'US '+n).join(' · '))+
    t('（目录核对于 ',' (catalog checked ')+r.checked+t('）',')');
}
function brief(r,locale=lang) {
  const t=(zh,en)=>locale==='zh'?zh:en;
  const context=r.title+' '+r.summary.slice(0,220);
  const question = /ultrasonic|battery inspection/i.test(r.title)?t('对不同电芯形式的检出率、误报率和产线节拍是多少？','What detection rates, false positives and line speeds have been demonstrated for each cell format?'):
    /thermal runaway|shielding system/i.test(r.title)?t('试验用了哪些电芯与间距？是否有未加防护的对照组和相邻电芯温升记录？','Which cells and spacing were tested? Are unprotected controls and adjacent cell temperature traces available?'):
    /torque/i.test(r.title)?t('有效角度范围、安装厚度和扭矩标定曲线分别是多少？跨零点测量是否经过验证？','What travel, installed thickness and torque calibration have been demonstrated? Has zero-crossing accuracy been tested?'):
    /batter|li-ion/i.test(context)?t('适用哪些电芯化学体系、尺寸和工作温度？能提供滥用测试数据吗？','Which cell chemistries, dimensions and temperatures were tested? Are abuse test data available?'):
    /sensor|inspect/i.test(context)?t('测量误差、采样频率和现场测试条件分别是什么？','What are the error limits, sampling rates and field test conditions?'):
    /material|coating/i.test(context)?t('兼容哪些基材？有循环寿命或规模化制造数据吗？','Which substrates were tested? Are cycle-life and manufacturing scale data available?'):
    t('是否有可用的样机、对照试验数据和规模化验证记录？','Are prototypes, benchmarks and scale-up validation data available?');
  return [question,
   t('对应哪些专利或申请？请确认当前权利状态及可谈的使用领域和地域。','Which patents or applications apply? Please confirm their status, fields of use and territories open for discussion.'),
   t('能否先评估再商用？请说明申请主体、制造地、费用和里程碑要求。','Can we evaluate before commercial use? Please clarify eligibility, manufacturing location, fees and milestones.')];
}
function inquiry(r) {
  return `Subject: Licensing inquiry — ${r.id}

Dear Technology Transfer team,

We are evaluating “${r.title}” (${r.id}) for [non-confidential use case] in [market]. Our proposed manufacturing location is [location].

${brief(r,'en').map((q,i)=>(i+1)+'. '+q).join('\n')}

Please let us know the appropriate next step and point of contact.

Best regards,
[Name and organization]`;
}

function detail(id){
  const r=byId.get(id), m=matches.get(id);
  if(!r)return;
  draft=inquiry(r);
  dialog(name(r),`<div class="line"><code>${esc(id)} · ${esc(r.center)}</code>${bookmark(id)}</div>
   ${name(r)!==r.title?`<p lang="en">${esc(r.title)}</p>`:''}
   ${m?`<h3>${t('匹配依据','Evidence')} · ${esc(m.matches.join(' / '))}</h3><blockquote>${esc(m.evidence)}</blockquote>
      ${m.missing.length?`<p class="warning">${t('原文未覆盖','Missing from source')} · ${esc(m.missing.join(', '))}</p>`:''}`:''}
   <h3>${t('专利信息','Patent references')}</h3><p>${esc(patentLabel(r))}</p>
   <div class="links">${external(source(r.id),t('NASA 技术原文','NASA source'))}
     ${(r.patents||[]).map(n=>external('https://ppubs.uspto.gov/pubwebapp/external.html?db=USPAT%2CUSOCR%2CUS-PGPUB&q=%28'+n+'%29.pn.&type=ids','US '+n)).join('')}</div>
   <details ${m?'':'open'}><summary>${t('英文技术摘要','Source abstract')}</summary><p lang="en">${esc(r.summary)}</p></details>
   <h3>${t('许可洽谈清单','Questions for the licensor')}</h3><ol>${brief(r).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
   <details><summary>${t('查看英文询问信草稿','Preview inquiry draft')}</summary><pre>${esc(draft)}</pre></details>
   <div class="tools">${button('copy',icon('copy')+t('复制询问信','Copy inquiry'),'dark')}${button('single',icon('file')+t('导出简报','Export brief'),'outline',id)}</div>
   <p class="fine">${t('请先补全方括号内容。此处不会发信。技术匹配无法证明自由实施或许可资格。','Fill in the brackets before use. No email is sent. Matching cannot establish freedom to operate or licensing eligibility.')}</p>`);
}
function download(records){
  const note=`IPAgent · ${t('技术初筛简报','Scouting brief')} · ${new Date().toISOString().slice(0,10)}
${t('目录快照','Catalog as of')} ${catalog.checked} UTC
${query?t('技术需求','Brief')+' — '+query:''}
${t('仅供初筛。未核实当前专利效力、实施自由或许可资格。','Screening only. No opinion on validity, freedom to operate or eligibility.')}
${query?t('未识别或未找到','Unrecognized or absent')+' — '+(scout(rows,query,lang).unresolved.join(', ')||t('无','None')):''}

`+records.map((r,i)=>{
    const m=matches.get(r.id);
    return `${i+1}. ${name(r)}
${name(r)!==r.title?r.title+'\n':''}${r.id} · ${r.center}
${source(r.id)}
${patentLabel(r)}
${m?t('匹配','Matched')+' — '+m.matches.join(' / ')+'\n'+t('未覆盖','Missing')+' — '+(m.missing.join(' / ')||t('无','None')):''}

${m?.evidence||r.summary}

${brief(r).map((q,j)=>(j+1)+'. '+q).join('\n')}

${inquiry(r)}`;
  }).join('\n\n──────────────────────\n\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+note],{type:'text/plain;charset=utf-8'}));
  link.download='IPAgent-'+new Date().toISOString().slice(0,10)+'.txt';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000);count('export');
}
function info(message=''){
  dialog(t('数据来源与隐私','Sources & privacy'),`
   <h3>${t('覆盖范围','Coverage')}</h3>
   <p>${t('从 NASA 专利技术 API 的 24 个关键词中去重，覆盖电池、传感器、材料等方向。','A deduplicated subset of the NASA patent API across 24 keywords, including batteries, sensors and materials.')} ${rows.length} ${t('项技术。目录最早同步时间','technologies. Oldest topic sync')} ${esc(catalog?.checked)} UTC.</p>
   <p>${t('本机用中英词典、标题和摘要匹配排序。中文标题与要点为辅助解读，英文原文为准。技术编号与专利号不同，只有部分记录核对过专利号。目录无法替代完整专利检索或法律意见。插图仅为示意。','A bilingual dictionary ranks titles and abstracts locally. The English source controls. Technology IDs differ from patent numbers. Only some patent references have been reviewed. This is a partial catalog for research, not legal advice. Drawings are illustrative.')}</p>
   <div class="links">${external('https://technology.nasa.gov/api/','NASA API')}${external('https://technology.nasa.gov/license/',t('许可流程','Licensing'))}${external('https://www.uspto.gov/patents/search','USPTO')}</div>
   <h3>${t('数据与删除','Your data')}</h3><p>${t('检索文本仅在本机处理，收藏与监测仅保存在本浏览器，可逐项删除。我们在 Cloudflare 汇总检索、收藏、监测、导出等次数，不收集检索内容。请勿输入商业秘密。','Searches run locally. Remove saved items and monitors in this browser. We count searches, saves, monitors and exports on Cloudflare without query text. Avoid confidential information.')}</p>
   ${tokens.length||message?`<h3 id="legacy-requests">${t('历史申请','Previous requests')}</h3>
    ${message?`<p class="success" role="status">${esc(message)}</p>`:''}
    ${tokens.length?`<p>${t('旧版申请的邮箱、意向方案、语言和提交时间存入 Cloudflare D1。满 30 天由定时任务清理。也可在此提前撤回。','Previous requests stored email, plan, language and submission time in Cloudflare D1. A scheduled task deletes them after 30 days. You can withdraw them here sooner.')}</p>`:''}
    ${tokens.map((a,i)=>`<div class="line"><span>${esc(a.date)} · ${esc(a.plan)}</span>${button('revoke',t('撤回并删除','Withdraw and delete'),'plain',i)}</div>`).join('')}`:''}`);
  if(message)panel.querySelector('.success').scrollIntoView({block:'center'});
}
function search(text){
  query=text.trim().slice(0,180);
  if(!query){$('#search input')?.focus();return;}
  page='discover';category='';limit=9;render();
  window.scrollTo(0,0);
  count('search');if(!matches.size)count('no_result');
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='search')return;
  e.preventDefault();
  search(new FormData(e.target).get('q'));
});
document.addEventListener('change', e=>{
  if(e.target.id==='filter'){category=e.target.value;limit=9;results();}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');
  if(!b)return;
  const {do:action,val}=b.dataset;
  switch(action){
    case 'nav': page=val;query='';category='';limit=9;render();window.scrollTo(0,0);break;
    case 'example': search(val);break;
    case 'language': {
      const input=$('#search input')?.value;
      lang=lang==='zh'?'en':'zh';store('lang',lang);
      history.replaceState(null,'','?lang='+lang);
      render();if(input)$('#search input').value=input;break;
    }
    case 'category':category=val;limit=9;results();$('#content').scrollIntoView();break;
    case 'more':limit+=12;results();break;
    case 'save': {
      if(saved.includes(val)){saved=saved.filter(x=>x!==val);notify(t('已取消收藏','Removed from saved'));}
      else{saved.unshift(val);count('save');notify(t('已存至本机收藏夹','Saved on this device'));}
      store('saved',saved);header();results();if(panel.open)panel.querySelector('.bookmark').outerHTML=bookmark(val);break;
    }
    case 'watch':
      if(!watches.some(w=>w.query===query)){
        watches.unshift({query,baseline:[...matches.keys()]});store('watches',watches);count('watch');
        notify(t('已在本机开启监测','Monitor added on this device'));
      }
      page='watches';query='';render();break;
    case 'ack':watches[val].baseline=changes(watches[val]).ids;store('watches',watches);results();break;
    case 'unwatch':watches.splice(Number(val),1);store('watches',watches);header();results();break;
    case 'open':detail(val);break;
    case 'close':panel.close();break;
    case 'info':info();break;
    case 'copy':
      try{await navigator.clipboard.writeText(draft);b.textContent=t('已复制','Copied');}
      catch{panel.querySelector('pre').parentElement.open=true;b.textContent=t('请手动复制草稿','Copy the draft manually');}
      break;
    case 'single':download([byId.get(val)]);break;
    case 'export':download((query?[...matches.keys()]:saved).map(id=>byId.get(id)).filter(Boolean));break;
    case 'revoke':{
      const token=tokens[val].token;
      b.disabled=true;
      try{
        if(!(await send('pilot',{token},'DELETE')).ok)throw Error();
        tokens=tokens.filter(x=>x.token!==token);store('receipts',tokens);
        if(panel.open&&b.isConnected)info(t('已撤回并删除申请。','Request withdrawn and deleted.'));
      }catch{b.disabled=false;b.textContent=t('删除失败，请重试','Failed, retry');}
      break;
    }
  }
});
async function load(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Unavailable');
  return res.json();
}
render();
try{
  const [data,refs]=await Promise.all([
    load('/api/catalog').catch(async()=>({...await load('/catalog.json'),fallback:true})),
    load('/references.json').catch(()=>({}))
  ]);
  catalog=data;
  rows=data.rows.map(r=>({...r,...refs[r.id]}));
  byId=new Map(rows.map(r=>[r.id,r]));
  $('#search button')?.removeAttribute('disabled');
  results();
}catch{
  $('#content').innerHTML=`<div class="empty">${t('暂时无法加载目录，请刷新重试。','Catalog unavailable. Please refresh and retry.')}</div>`;
}
