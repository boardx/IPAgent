// Loaded synchronously before the other assets. Credentials stay out of URLs,
// analytics, outbound referrers, checkout metadata and the report DOM.
(()=>{
  'use strict';
  const url = new URL(location.href);
  const termsLink = url.hash === '#terms';
  const args = new URLSearchParams(url.hash.slice(1));
  const query = url.searchParams;
  let session = args.get('session');
  const incomingKey = args.get('access');
  const source = query.get('case');
  const campaigns = ['ultrasound-capacity','ct-alignment','paired-imaging','cycle-matching','heat-release','optical-travel','joint-deflection'];
  let topic = (query.get('topic')||read('localStorage','ipa:research:topic'))==='torque'?'torque':'battery';
  // This selection controls public previews only. Every private visit resolves
  // the actual entitlement using the server before opening the right editor.
  const bundle='scout90_v1', sheet='sheet7_v1';
  const plans={
    sheet7_v1:{amount:4900,days:7},
    battery30_v1:{amount:49000,days:30,topic:'battery'},
    torque30_v1:{amount:49000,days:30,topic:'torque'},
    scout90_v1:{amount:250000,days:90}
  };
  const known=id=>typeof id==='string'&&Object.hasOwn(plans,id);
  let plan=query.has('plan')?query.get('plan'):bundle;
  if(!known(plan))plan=null;
  const single=()=>plans[plan]?.topic;
  const oneTopic=()=>topic==='torque'?'torque30_v1':'battery30_v1';
  if(single())topic=single();
  let shopping=(query.has('plan')||termsLink)&&!session&&!args.has('access');
  const path=()=>'/research?lang='+lang+'&topic='+topic+(shopping?'&plan='+(plan||'unknown'):'');
  function read(storage,name){
    try{return window[storage].getItem(name);}catch{return null;}
  }
  function save(storage,name,value){
    try{
      if(!value) window[storage].removeItem(name);
      else window[storage].setItem(name,value);
      return true;
    }catch{return false;}
  }
  let lang=(query.get('lang')||read('localStorage','ipa:research:lang')||navigator.language).startsWith('zh')?'zh':'en';
  history.replaceState(null,'',path()+(termsLink?'#terms':''));
  const accessName='ipa:research:access',pendingName='ipa:research:pending';
  const validKey=key=>typeof key==='string' && /^[0-9a-f]{64}$/.test(key);
  const validSession=s=>typeof s==='string' && /^cs_(test|live)_[a-zA-Z0-9_]{1,320}$/.test(s);
  const makeKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const getPending=()=>{
    try{
      const p=JSON.parse(read('sessionStorage',pendingName));
      if(validSession(p?.session)&&validKey(p.key))return p;
    }catch{ /* Never trust old tab storage. */ }
    return null;
  };
  const pending=getPending();
  let key=read('localStorage',accessName);
  let invalid=false;
  if(args.has('access')){
    invalid=!validKey(incomingKey);
    session=null;
    key=invalid?null:incomingKey;
    save('sessionStorage',pendingName,null);
  } else if(args.has('session')){
    invalid=!validSession(session);
    key=invalid?null:pending?.session===session?pending.key:makeKey();
  } else if(pending){
    session=pending.session;
    key=pending.key;
    shopping=false;
    history.replaceState(null,'',path());
  } else if(shopping){
    // Explicit public plan links let a previous buyer compare another product.
    // Keep the prior access key on disk until payment has been confirmed.
    key=null;
  }
  if(validSession(session)&&key)save('sessionStorage',pendingName,JSON.stringify({session,key}));
  const $=selector=>document.querySelector(selector);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const t=(zh,en)=>lang==='zh'?zh:en;
  const text=item=>esc(item?.[lang]||item?.en||'');
  const sourceURL=href=>{
    try{const u=new URL(href);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}
    return null;
  };
  const icon=k=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
    back:'<path d="M21 12H3m7-7-7 7 7 7"/>',out:'<path d="M5 19 19 5M6 5h13v13"/>',
    check:'<path d="m4 12 5 5 11-11"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'
  }[k]}</svg>`;
  const terms={
    battery:['ultrasonic','defect','state of health','thermal runaway','calorimeter','charge','inspection'],
    torque:['torque','optical','position','velocity','actuator','force','robotic']
  };
  const translated={
    ultrasonic:'超声',defect:'缺陷','state of health':'健康状态','thermal runaway':'热失控',calorimeter:'量热仪',charge:'电荷与充电',inspection:'检测',
    torque:'扭矩',optical:'光学',position:'位置',velocity:'速度',actuator:'执行器',force:'力',robotic:'机器人'
  };
  const priorities={battery:['ultrasonic','defect','inspection'],torque:['torque','optical','position']};
  let focus='feasibility';
  let mode='loading',offer=null,report=null,renderReport=null,retry=null,expiresAt='';
  let run=0,stored=false,submitting=false;
  async function request(route,body){
    const res=await fetch('/api/'+route,{
      ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),
      redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)
    });
    const value=await res.json().catch(()=>null);
    return {ok:res.ok,status:res.status,value};
  }
  function event(name){
    if(navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl)request('event',{event:name}).catch(()=>{});
  }
  const ready=()=>{
    const entry=offer?.plans?.[plan];
    // A changed price, duration or unrecognized plan requires a fresh offer.
    if(!known(plan))return false;
    if(!offer?.plans)return plan===bundle && offer?.available===true;
    return entry?.available===true && entry.amount===plans[plan].amount && entry.days===plans[plan].days;
  };
  const price=id=>'$'+(plans[id].amount/100).toLocaleString('en-US');
  const topicLabel=k=>k==='battery'?t('电芯检测','Cell inspection'):t('关节扭矩','Joint torque');
  const planLabel=()=>plan===sheet?t('自选对比工作表','Comparison worksheet'):
    single()?topicLabel(single())+t(' · 单课题报告',' · Single report'):t('双课题调研包','Both research reports');
  const delivery=()=>offer&&!ready()?'':offer?.emailDelivery===true?
    t('Cloudflare 也会将私密链接发送到结账邮箱。','Cloudflare also sends a private link to your checkout email.'):
    offer?.emailDelivery===false?
      t('当前不提供邮件交付。请在付款后返回本页，复制并私下保存访问链接。','Email delivery is unavailable. Return after payment, then copy and save your private link.'):
      t('请复制并妥善保存私密链接。','Copy and securely save your private link.');
  function scope(){
    if(!plan)return t('请先选择产品，再核对价格和范围。','Choose a product to check its price and scope.');
    if(plan===sheet)return t('49 美元购买一张对比工作表。从 IPAgent 提供的 NASA 目录快照中自选 3 项技术，首次确认后不可更换。自行评分，可导出结果。无深度报告或目录监测。','US$49 buys one worksheet. Choose three technologies from the IPAgent NASA catalog snapshot. The set locks on confirmation. Score the entries and export the result. This product excludes research reports and monitoring.');
    const selection=single()
      ?t(`490 美元购买「${topicLabel(topic)}」单课题报告。`,`US$490 buys the ${topicLabel(topic).toLowerCase()} report only. `)
      :t('2,500 美元包含电芯检测与关节扭矩传感两份报告。','US$2,500 includes both reports, cell inspection and joint torque sensing. ');
    return selection+t('每份报告对比 5 项技术，涵盖直接相关、相邻及对照技术。所选条件会影响排序和证据匹配。','Each report compares five entries, including direct, adjacent and control technologies. Your selections guide ranking and evidence matching.');
  }
  function common(){
    document.documentElement.lang=t('zh-CN','en');
    document.title=(plan?planLabel():t('调研产品','Research products'))+' · IPAgent';
    $('#r-header').innerHTML=`<div class="r-wrap r-bar">
      <a class="logo" href="/?lang=${lang}"><img src="/mark.svg" width="31" height="31" alt="">IPAgent</a>
      <a class="r-catalog" href="/lab/?lang=${lang}">${icon('back')} ${t('免费技术目录','Free catalog')}</a>
      <button type="button" data-r="language" class="language">${icon('globe')} ${t('EN','中文')}</button>
    </div>`;
    $('#r-footer').innerHTML=`<div class="r-wrap r-footer"><span>IPAgent · BoardX</span>
      <a href="#terms">${t('条款与隐私','Terms & privacy')}</a>
      <a href="mailto:support@boardx.us">support@boardx.us</a></div>`;
    $('#terms').innerHTML=`<h2>${t('购买条款与隐私','Purchase terms and privacy')}</h2>
      <div class="r-terms-grid">
      <div><h3>${t('交付范围','Scope of service')}</h3>
      <p>${t('BoardX 提供 IPAgent 自动调研服务。','BoardX provides this automated IPAgent research service. ')}${scope()}</p>
      <p>${t('这是独立的公开资料初筛服务，与 NASA 无隶属关系。服务不含人工复核、法律或税务意见、性能验证、专利许可或许可费。许可可得性、实施自由及商业结果均无保证。','IPAgent independently screens public sources and has no NASA affiliation. The service excludes human review, legal and tax advice, engineering validation, patent licenses and license fees. Licensing, freedom to operate and commercial outcomes are unconfirmed.')}</p></div>
      <div><h3>${t('付款、交付与退款','Payment, delivery and refunds')}</h3>
      <p>${t('Stripe 托管一次性结账，不自动续费。','Stripe hosts a one-time checkout. There is no auto-renewal. ')}${plan?t(`付款确认后可在线访问 ${plans[plan].days} 天。请在到期前下载副本。`,`Online access lasts ${plans[plan].days} days from payment confirmation. Download a copy before expiry.`):''} ${delivery()}</p>
      <p>${plan===sheet?t('服务器保存锁定的三个编号和对应的公开目录快照，退款或到期后清理。评分、评审条件和笔记留在浏览器，请在关闭标签页前导出。','We store the three locked identifiers and their public entries until cleanup after expiry or a full refund. Scores, criteria and notes stay in the browser. Export before closing this tab.'):t('报告含服务期内的站内监测。系统每天轮查 NASA 技术目录的 24 个公开关键词，更新可能延迟。目录变化不等同于专利法律状态变化。','Reports include in-app monitoring during access. We check 24 public NASA catalog terms daily. Updates may be delayed. Catalog changes do not establish patent status.')}</p>
      <p>${t('结账完成前可以退出。重复扣款、无法访问或其他退款申请请附上订单编号联系 ','Leave checkout before payment to cancel. For duplicate charges, access problems or refund requests, send the order reference to ')}<a href="mailto:support@boardx.us">support@boardx.us</a>${t('。退款按具体情况和适用法律处理，不保证批准。',' without including card details. Refunds depend on the circumstances and applicable law. Approval is not guaranteed.')}</p></div>
      <div><h3>${t('私密访问与数据','Access and data')}</h3>
      <p>${t('持有私密链接即可访问该订单。此标签页暂存结账标识，本机只保存最近验证的访问凭证。请在打开新订单或清除凭证前分别保管好每笔订单的链接。','Anyone with the private link can open that order. This tab temporarily holds a checkout identifier. This browser saves only the latest verified key. Save each private link separately before opening another order or clearing access.')}</p>
      <p>${t('Stripe 处理银行卡信息，并按自身政策保留支付记录。Cloudflare D1 记录履约所需的订单信息，启用邮件交付时，系统会在发信成功后或 72 小时后的首次清理时清除交付邮箱。服务仅发送履约邮件。','Stripe handles card information and retains payment records under its policies. Cloudflare D1 holds order data for fulfillment. When email delivery is enabled, the delivery email is cleared from D1 after sending or on the first cleanup after 72 hours. This service sends fulfillment emails only.')}</p>
      <p>${t('系统接收报告所选课题与条件，汇总页面浏览次数。通过技术笔记结账时，Stripe 和订单记录可能包含公开笔记的主题标识。请勿提交商业秘密。','We receive your chosen topic and criteria when you open a report. We count page views. When a field note leads to checkout, its public topic code may accompany the Stripe payment and order record. Keep trade secrets private.')}</p></div></div>`;
  }
  function tabs(){
    if(mode==='report'&&single())return `<strong>${planLabel()}</strong>`;
    return `<div class="r-tabs" role="group" aria-label="${t('技术方向','Technology topic')}">
      ${['battery','torque'].map(k=>`<button type="button" data-r="topic" data-topic="${k}" aria-pressed="${k===topic}">${topicLabel(k)}</button>`).join('')}</div>`;
  }
  function chooser(){
    const levels=[
      [sheet,t('自选工作表','Worksheet'),t('自选 3 项','Pick 3 entries')],
      [oneTopic(),t('单课题报告','One report'),t('固定 5 项','5 fixed entries')],
      [bundle,t('双课题调研包','Both reports'),t('固定 10 项','10 fixed entries')]
    ];
    return `<div class="r-levels" role="group" aria-label="${t('选择购买范围','Select a product')}">
      ${levels.map(([id,title,scope])=>`<button type="button" data-r="level" data-plan="${id}" aria-pressed="${id===plan}">
        <span>${title}</span><b>${price(id)}</b>
        <small>${scope} · ${plans[id].days} ${t('天','days')}</small>
      </button>`).join('')}
    </div>
    <div class="r-compare">
      <a href="/plans/?lang=${lang}">${t('对比免费及付费方案','Compare free and paid options')} ${icon('out')}</a>
      <a href="#order">${t('查看所选订单','Review selection')}</a>
    </div>`;
  }
  function worksheetSample(){
    const steps=[
      [t('选 3 项','Choose three'),t('先在免费示例页搜索目录。付款后可锁定一组三项技术，确认后即不可替换。','Check the catalog in the free demo first. After purchase you can lock one set of three technologies. Confirmed choices are final.')],
      [t('证据评分','Rate evidence'),t('按应用场景、实测结果和集成条件评分。调整权重，看看优先顺序会不会改变。','Rate application fit, measured results and integration. Change the weights to see whether your priorities shift.')],
      [t('保留依据','Save results'),t('记录待验证的问题。请在关闭标签页前导出 CSV 或可打印的离线 HTML。','Record follow-up questions. Before closing the tab, export CSV or printable offline HTML.')]
    ];
    return `<div class="r-sample-top"><h2>${t('先试用免费示例','Try the free example')}</h2></div>
    <article class="r-example"><div class="r-sample-title">
      <div><span class="r-eyebrow">IPAGENT &nbsp; / &nbsp; ${t('证据对比','EVIDENCE REVIEW')}</span>
      <h3>${t('哪个方案值得先验证？','Which option should you test first?')}</h3>
      <small>${t('免费示例对比三项光纤结构监测技术。','The demo compares three fiber-optic sensing technologies.')}</small></div>
      <img src="/art/materials.svg" width="140" height="114" alt=""></div>
      <dl>${steps.map(([title,body],i)=>`<div><dt><span>0${i+1}</span> ${title}</dt><dd>${body}</dd></div>`).join('')}</dl>
      <div class="r-links"><a href="/workbook/?lang=${lang}">${t('打开交互示例并查看可选技术','Open the interactive demo and browse eligible technologies')} ${icon('out')}</a></div>
    </article>`;
  }
  function sample(){
    if(plan===sheet)return worksheetSample();
    const row=offer.previews[topic], art=topic==='battery'?'battery':'sensor';
    const refs=(row.sources||[]).map(s=>sourceURL(s.url)?`<a href="${esc(sourceURL(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ${icon('out')}</a>`:'').join('');
    return `<div class="r-sample-top"><h2>${single()?t('选择购买课题','Select your report'):t('查看一项样例','Sample entry')}</h2>${tabs()}</div>
    <article class="r-example"><div class="r-sample-title">
      <div><span class="r-eyebrow">NASA &nbsp; / &nbsp; ${esc(row.id)}</span><h3>${text(row.title)}</h3>
        <small>${t('来源核对日期','Source review')} &nbsp; ${esc(row.checked||offer.checked)}</small></div>
        <img src="/art/${art}.svg" alt="" width="140" height="114"></div>
      <dl>${[['fact',t('公开依据','Evidence')],['gap',t('证据缺口','Gap')],['test',t('下一步验证','Next test')]].map(([k,l],i)=>`<div><dt><span>0${i+1}</span> ${l}</dt><dd>${text(row[k])}</dd></div>`).join('')}</dl>
      <div class="r-links">${refs}</div>
      <div class="r-links">
        <a href="/fit/?track=${topic==='battery'?'cell':'joint'}" hreflang="en">${t('还在筛选？生成免费评审清单（英文）','Still comparing? Build a free review checklist')} ${icon('out')}</a>
        <a href="https://technology.nasa.gov/license" target="_blank" rel="noopener noreferrer">${t('已选定技术？查看 NASA 许可流程','Already chose a technology? See NASA licensing')} ${icon('out')}</a>
      </div>
    </article>`;
  }
  function benefits(){
    if(plan===sheet)return [
      t('从目录快照中锁定 3 项技术','Lock three catalog entries once'),
      t('按三项标准评分、调整权重','Score and weight three criteria'),
      t('导出 CSV 和可打印的 HTML','Export CSV and printable HTML'),
      t('在线访问 7 天，笔记仅保存在本机','7 days of access, notes stay local'),
      t('不含深度报告或监测','Research reports and monitoring excluded')
    ];
    return [
      single()?t(`仅${topicLabel(topic)}，对比 5 项技术`,`${topicLabel(topic)} only, five technologies`):t('2 份报告，每份 5 项技术对照','Two reports with five technologies each'),
      t('按技术条件排序，标注证据缺口','Priority ranking and evidence gaps'),
      t('双语 HTML、CSV 及可打印报告','Bilingual HTML and CSV, plus print view'),
      t('许可询问信草稿与建议验证步骤','Inquiry drafts and proposed tests'),
      t(`${plans[plan].days} 天在线访问与目录变化监测`,`${plans[plan].days} days of access and in-app monitoring`)
    ];
  }
  function sales(){
    const workbook=plan===sheet;
    const heading=workbook?t('从三项技术中选出验证重点','Compare three technologies'):
      single()?t('为下次技术评审选一份报告','Choose a report for your next review'):
      t('许可洽谈前，先核对证据','Check the evidence before licensing');
    const subtitle=workbook?t('为项目选型、课堂练习或初创团队评审准备一张可带走的工作表。','Build a weighted decision sheet for a prototype, classroom exercise or startup review.'):
      single()?t('选择电芯检测或关节扭矩传感。下方的样例和订单将随课题切换。','Pick cell inspection or joint torque sensing. The sample and order update together.'):
      t('对比电芯检测和关节扭矩传感两类技术，查看哪些结论有公开依据，还有哪些问题需要核实。','Review the evidence for cell inspection and joint torque sensing. See what the sources cover and what to verify next.');
    $('#r-main').innerHTML=`<div class="r-intro"><div class="r-eyebrow"><i></i> IPAGENT &nbsp; / &nbsp; ${t('自动技术调研','AUTOMATED RESEARCH')}</div>
      <h1>${heading}<span>.</span></h1>
      <p>${subtitle}</p>
    </div>
    ${chooser()}
    <div class="r-offer"><div id="r-sample">${sample()}</div>
      <aside class="r-price" id="order" tabindex="-1">
        <div class="r-eyebrow" role="status">${planLabel()}</div>
        <h2>${price(plan)} <span>USD · ${t('一次性','one time')}</span></h2>
        <ul>${benefits().map(x=>`<li>${icon('check')}<span>${x}</span></li>`).join('')}</ul>
        ${plan===bundle?`<p class="r-fine r-choice">${t('只需监测 30 天？可分别购买两份单课题报告，共 980 美元。','Need only 30 days of monitoring? Buy the reports separately for $980 total.')}</p>`:''}
        ${plan===bundle?`<a class="r-brief" data-r="brief" href="${t('/brief/zh/','/brief/')}" target="_blank" rel="noopener noreferrer">${t('查看可转发的一页采购摘要','Open the one-page purchasing brief')} ${icon('out')}</a>`:''}
        <p class="r-fine">${t('付款确认后在线交付。无自动续费，不含专利许可或人工咨询。','Access online after payment confirmation. No auto-renewal, patent license or human consultation.')} ${delivery()}</p>
        ${validKey(read('localStorage',accessName))?`<p class="r-warning"><a href="/research?lang=${lang}">${t('打开之前的订单','Open your previous order')}</a> · ${t('请在购买前保存原私密链接。','Save its private link before purchasing again.')}</p>`:''}
        ${ready()?`<form id="r-buy"><label><input type="checkbox" required id="r-agreed" autocomplete="off"><span>${t('我已阅读并同意','I agree to the')} <a href="#terms">${t('购买条款与隐私说明','purchase terms and privacy notice')}</a>${t('，并知悉本产品为自动化服务。',' and understand that this product is automated.')}</span></label>
          <button type="submit" class="orange" disabled>${icon('lock')} ${t('前往 Stripe 结账','Continue to Stripe')} ${icon('out')}</button>
          <p role="alert"></p></form>`:
          `<div class="r-unavailable"><strong>${t('暂未开放收款','Checkout unavailable')}</strong><p>${t('可以免费查看样例。当前选项暂不可购买。','Explore the free sample while this option is unavailable.')}</p>
          <button data-r="retry" type="button">${t('重新检查','Check again')}</button></div>`}
        <div class="r-support">${t('已购买？请打开保存的私密链接。','Already paid? Open your saved private link.')} <a href="mailto:support@boardx.us">${t('联系支持','Contact support')}</a></div>
      </aside></div>`;
    $('#r-main').setAttribute('aria-busy','false');
  }
  function accessPanel(){
    const expiry=Number.isFinite(Date.parse(expiresAt))?new Date(expiresAt).toISOString().slice(0,16).replace('T',' ')+' UTC':'';
    return `<div class="r-sample-top">${plan===sheet?`<strong>${planLabel()}</strong>`:tabs()}
      <a href="/plans/?lang=${lang}" class="r-forget">${t('其他方案','Other options')}</a>
      <button class="r-forget" data-r="forget" type="button">${t('清除此设备的访问凭证','Forget this device')}</button></div>
      <div class="r-access"><div><strong>${t('请保存访问链接','Save your access link')}</strong>
      <p>${t('普通书签不包含访问凭证。任何持有此链接的人都可以访问本订单。请分别保存每笔订单的私密链接。','A bookmark omits the key. Anyone with this link can access this order. Keep a private link for each purchase.')}</p>
      ${expiry?`<p>${t('有效期至','Access until')} ${expiry}</p>`:''}</div>
      <button type="button" class="outline" data-r="copy">${t('复制私密链接','Copy private link')}</button></div>
      ${stored?'':`<p class="r-warning">${t('本机无法保存访问凭证，请复制并私下保存访问链接。','Storage is unavailable. Copy and save your access link for future use.')}</p>`}`;
  }
  function settings(){
    $('#r-main').innerHTML=`<div class="r-settings">${accessPanel()}
      <form id="r-settings"><div class="r-focus"><label for="r-focus">${t('调研目标','Research focus')}</label>
        <select id="r-focus">${[['feasibility',t('技术可行性','Feasibility')],['validation',t('工程验证','Validation')],['licensing',t('许可调研','Licensing')]].map(([k,v])=>`<option value="${k}" ${focus===k?'selected':''}>${v}</option>`).join('')}</select></div>
        <fieldset><legend>${t('优先条件，至少选一项','Priorities · select at least one')}</legend>
          ${terms[topic].map(v=>`<label><input type="checkbox" name="priorities" value="${v}" ${priorities[topic].includes(v)?'checked':''}>${t(translated[v],v)}</label>`).join('')}
        </fieldset>
        <button type="submit" class="dark">${t('更新报告','Update report')}</button></form>
      </div>`;
    $('#r-main').setAttribute('aria-busy','false');
    renderReport($('#r-report'),report,lang);
  }
  async function openSheet(){
    const call=++run;
    retry=openSheet;
    $('#r-main').innerHTML=`<div class="r-settings">${accessPanel()}</div>`;
    $('#r-main').setAttribute('aria-busy','false');
    const container=document.createElement('div');
    container.textContent=t('正在打开工作表…','Opening your worksheet…');
    // Detach earlier renders before a language switch or a device reset.
    $('#r-report').replaceChildren(container);
    try{
      const module=await import('/workbook/editor.js');
      if(call!==run)return;
      await module.mountSheet(container,{key,lang});
    }catch{
      if(call===run)container.innerHTML=`<p class="r-warning" role="alert">${t('工作表暂时无法加载，请保存私密链接后重试。无需再次付款。','Could not load your worksheet. Save the private link and retry. No new payment is needed.')}</p>
        <button type="button" class="outline" data-r="retry">${t('重试','Retry')}</button>`;
    }
  }
  function message(){
    const states={
      loading:[t('正在加载…','Loading…'),''],
      verifying:[t('正在确认付款','Confirming payment'),t('付款核实后将自动打开订单，请勿重复支付。','Your order will open once payment is verified. Please avoid paying twice.')],
      preparing:[t('正在打开订单','Opening your order'),t('正在核对访问凭证。','Verifying access.')],
      unknown:[t('未找到该选项','Unknown product'),t('请选择有效方案后再核对价格和交付范围。','Choose an available option to review its price and scope.')],
      waiting:[t('尚未收到付款确认','Still awaiting confirmation'),t('请保留此标签页并稍后重试。请勿重复支付。','Keep this tab open and retry shortly. Please avoid paying twice.')],
      expired:[t('无法使用此访问凭证','This access key is unavailable'),t('链接可能已过期或失效。请打开保存的完整链接，或联系支持。','The link may have expired or become invalid. Open the full saved link or contact support.')],
      error:[t('暂时无法加载','Temporarily unavailable'),t('请重新尝试。如已付款，不必再次购买。','Please try again. If you have paid, you do not need to buy again.')]
    };
    const [title,desc]=states[mode];
    const busy=['loading','verifying','preparing'].includes(mode);
    $('#r-main').setAttribute('aria-busy',String(busy));
    $('#r-main').innerHTML=`<div class="r-message"><span class="r-eyebrow"><i></i> IPAGENT</span><h2 role="status">${title}</h2><p>${desc}</p>
      ${busy?'':`<div class="r-resume">${mode==='unknown'?`<a href="/plans/?lang=${lang}">${t('查看全部方案','Compare products')}</a>`:mode!=='expired'?`<button type="button" class="dark" data-r="retry">${t('重试','Retry')}</button>`:''}
        ${key||invalid?`<button class="outline" type="button" data-r="forget">${t('清除本机凭证','Forget this device')}</button>`:''}
        <a href="mailto:support@boardx.us">support@boardx.us</a></div>`}</div>`;
  }
  function draw(){
    if(mode==='sales')sales();
    else if(mode==='report')settings();
    else if(mode==='sheet')openSheet();
    else message();
  }
  function show(state){
    mode=state;
    $('#r-report').replaceChildren();
    draw();
  }
  async function getOffer(){
    if(!plan){show('unknown');return;}
    const call=++run;
    show('loading');retry=getOffer;
    try{
      const {ok,value}=await request('offer');
      if(call!==run)return;
      if(!ok||!value?.previews?.battery||!value?.previews?.torque)throw Error();
      offer=value;common();show('sales');
      if(location.hash==='#terms')$('#terms').scrollIntoView();
    }catch{if(call===run)show('error');}
  }
  async function access(){
    const call=++run;
    show('preparing');retry=access;
    try{
      const res=await request('access',{key});
      if(call!==run)return;
      if(res.status===403||res.status===401){show('expired');return;}
      if(!res.ok||!known(res.value?.plan))throw Error();
      plan=res.value.plan;
      expiresAt=res.value.expiresAt;
      if(single())topic=single();
      shopping=false;
      history.replaceState(null,'',path()+(termsLink?'#terms':''));
      stored=save('localStorage',accessName,key);
      common();
      if(plan===sheet){show('sheet');return;}
      return getReport();
    }catch{if(call===run)show('error');}
  }
  async function getReport(){
    const call=++run;
    show('preparing');retry=getReport;
    try{
      const [res,module]=await Promise.all([
        request('report',{key,topic,focus,priorities:priorities[topic]}),
        import('/report.js')
      ]);
      if(call!==run)return;
      if(res.status===403||res.status===401){show('expired');return;}
      const data=res.value?.report||res.value;
      if(!res.ok||data?.topic!==topic||data.plan!==plan||!Array.isArray(data.items)||!data.items.length)throw Error();
      report={...data,days:plans[plan].days};
      renderReport=module.renderReport;
      show('report');
      if(location.hash==='#terms')$('#terms').scrollIntoView();
    }catch{if(call===run)show('error');}
  }
  async function unlock(){
    const call=++run;
    show('verifying');retry=unlock;
    const until=Date.now()+60000;
    while(call===run){
      try{
        const res=await request('unlock',{session,key});
        if(call!==run)return;
        if(res.status===200&&res.value?.ok===true){
          session=null;
          save('localStorage',accessName,key);
          save('sessionStorage',pendingName,null);
          return access();
        }
        if(res.status===403||res.status===400){show('expired');return;}
        if(res.status!==202){show('waiting');return;}
      }catch{show('waiting');return;}
      if(Date.now()+3000>until){show('waiting');return;}
      await new Promise(resolve=>setTimeout(resolve,3000));
    }
  }
  async function buy(form){
    if(submitting||mode!=='sales'||!$('#r-agreed')?.checked||!ready())return;
    submitting=true;
    const b=form.querySelector('button');
    b.disabled=true;
    form.querySelector('[role=alert]').textContent='';
    try{
      const attribution=campaigns.includes(source)&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl;
      const {ok,value}=await request('buy',{agreed:true,plan,source:attribution?source:undefined});
      if(!ok||!value?.url)throw Error();
      const redirect=new URL(value.url);
      if(!['https://checkout.stripe.com','https://buy.stripe.com'].includes(redirect.origin)||redirect.username||redirect.password)throw Error();
      save('localStorage','ipa:research:lang',lang);
      save('localStorage','ipa:research:topic',topic);
      location.assign(redirect.href);
    }catch{
      submitting=false;
      b.disabled=!$('#r-agreed')?.checked;
      form.querySelector('[role=alert]').textContent=t('结账暂时不可用，请稍后重试。','Checkout is unavailable. Please try again later.');
    }
  }
  function select(id,selector){
    if(mode!=='sales'||!known(id))return;
    plan=id;
    if(single())topic=single();
    shopping=true;
    history.replaceState(null,'',path());
    // Recreate the form for every change in scope, including a different
    // single-report topic. Consent never carries from one purchase to another.
    common();sales();$(selector)?.focus({preventScroll:true});
  }
  function init(){
    common();
    // A buyer returning from hosted Checkout may get a frozen copy of the
    // submitting page. Recheck availability and require fresh confirmation.
    window.addEventListener('pageshow',e=>{
      if(e.persisted && submitting && mode==='sales'){
        submitting=false;
        getOffer();
      }
    });
    document.addEventListener('click',async e=>{
      const b=e.target.closest('[data-r]');
      if(!b||submitting)return;
      switch(b.dataset.r){
        case 'level':
          if(plan!==b.dataset.plan)select(b.dataset.plan,'[data-r=level][aria-pressed=true]');
          break;
        case 'brief':event('brief_click');break;
        case 'language':
          lang=t('en','zh');
          save('localStorage','ipa:research:lang',lang);
          history.replaceState(null,'',path()+(location.hash==='#terms'?'#terms':''));
          common();draw();break;
        case 'copy':{
          if(!['report','sheet'].includes(mode)||!validKey(key))return;
          const link=location.origin+'/research#access='+key;
          try{
            await navigator.clipboard.writeText(link);
            b.textContent=t('私密链接已复制','Private link copied');
          }catch{window.prompt(t('请复制下方私密链接并妥善保存。','Copy this private link and store it securely.'),link);}
          break;
        }
        case 'forget':
          if(['report','sheet','waiting'].includes(mode)&&!window.confirm(t('请先复制私密访问链接，清除后需通过保存的链接重新访问。是否继续？','Save your private link before clearing access. You will need it to return. Forget this device?')))return;
          if(read('localStorage',accessName)===key)save('localStorage',accessName,null);
          save('sessionStorage',pendingName,null);
          key=null;session=null;report=null;invalid=false;shopping=true;
          history.replaceState(null,'',path());
          getOffer();break;
        case 'topic':
          if(!['torque','battery'].includes(b.dataset.topic)||topic===b.dataset.topic||
            plan===sheet||(mode!=='sales'&&(mode!=='report'||single())))return;
          topic=b.dataset.topic;
          save('localStorage','ipa:research:topic',topic);
          if(single()){select(oneTopic(),'[data-r=topic][aria-pressed=true]');break;}
          history.replaceState(null,'',path());
          if(mode==='sales')$('#r-sample').innerHTML=sample();
          else getReport();
          break;
        case 'retry':retry?.();break;
      }
    });
    document.addEventListener('change',e=>{
      if(e.target.id==='r-agreed')$('#r-buy button').disabled=!e.target.checked||submitting;
      if(e.target.name==='priorities')$('#r-settings button').disabled=!$('#r-settings input:checked');
    });
    document.addEventListener('submit',e=>{
      if(!['r-buy','r-settings'].includes(e.target.id))return;
      e.preventDefault();
      if(e.target.id==='r-buy')buy(e.target);
      if(e.target.id==='r-settings'){
        const selection=new FormData(e.target).getAll('priorities');
        if(!selection.length||selection.some(x=>!terms[topic].includes(x)))return;
        priorities[topic]=selection;focus=$('#r-focus').value;getReport();
      }
    });
    if(invalid){show('expired');return;}
    if(validSession(session)){unlock();return;}
    if(validKey(key)){access();return;}
    event('research_view');
    if(campaigns.includes(source))event('case_'+source);
    getOffer();
  }
  document.addEventListener('DOMContentLoaded',init,{once:true});
})();
