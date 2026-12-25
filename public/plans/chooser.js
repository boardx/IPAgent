// The recommendation is advisory. Only the server and signed Stripe events grant access.
const home='https://ipagent.boardx.workers.dev';
export const products={
  free:{price:0,plan:null,days:null,monitored:false},
  sheet:{price:49,plan:'sheet7_v1',days:7,monitored:false},
  battery:{price:490,plan:'battery30_v1',days:30,monitored:true},
  torque:{price:490,plan:'torque30_v1',days:30,monitored:true},
  bundle:{price:2500,plan:'scout90_v1',days:90,monitored:true}
};
export const locale=lang=>lang==='zh'?'zh':'en';
export const words=lang=>(en,zh)=>locale(lang)==='zh'?zh:en;
export const dollars=price=>'$'+Number(price).toLocaleString('en-US');
export function route(code,lang){
  if(!Object.hasOwn(products,code))return null;
  const p=products[code];
  return p.plan?'/research?lang='+locale(lang)+'&plan='+p.plan:'/lab/?lang='+locale(lang);
}
export function guides(lang){return locale(lang)==='zh'?'/guides/zh/':'/guides/'}

export function describe(lang){
  const t=words(lang);
  const reports=t('Bilingual evidence, gaps and next tests','双语报告含公开依据、证据缺口及验证建议');
  return {
    free:{name:t('Explore','免费探索'),
      task:t('Find candidates and check the original sources.','发现备选技术，核对公开资料的原文。'),
      features:[t('Search NASA technology records','检索 NASA 技术目录'),t('Try practical guides and a sample worksheet','试用案例指南和工作表示例'),t('No account required','无需注册')]},
    sheet:{name:t('Worksheet','自选对比工作表'),
      task:t('Score a shortlist against your own priorities.','按自己的评审重点，对入围技术评分。'),
      features:[t('Choose 3 records once. Selection locks.','自选 3 项，确认后锁定'),t('Set criteria, score and export','设置标准、评分并导出'),t('7 days of access, no monitoring','7 天访问，不含监测')]},
    topic:{name:t('One report','单课题报告'),
      task:t('Review five technologies for one engineering decision.','围绕一个工程决策，对比 5 项技术。'),
      features:[t('Cell inspection or joint torque','电芯检测或关节扭矩，二选一'),reports,t('30 days of access and catalog monitoring','30 天访问及站内目录监测')]},
    bundle:{name:t('Both reports','双课题研究包'),
      task:t('Follow two engineering topics over a 90-day review.','在 90 天的评审周期内持续跟踪两个课题。'),
      features:[t('Both topics, 10 technologies in all','两个课题，共 10 项技术'),reports,t('90 days of access and catalog monitoring','90 天访问及站内目录监测')]}
  };
}

export function needs(lang){
  const t=words(lang);
  return {
    discover:t('Discover ideas or learn a method','发现创意或学习调研方法'),
    sheet:t('Score three records I choose','对自选的 3 项技术评分'),
    battery:t('Compare cell inspection methods · 30 days','对比电芯检测方案 · 30 天'),
    torque:t('Compare joint torque sensors · 30 days','对比机器人关节扭矩传感方案 · 30 天'),
    pair:t('Review both topics · 30 days','评审两个课题 · 30 天'),
    bundle:t('Track both topics · 90 days','跟踪两个课题 · 90 天'),
    other:t('Research a different topic in depth','深度调研其他课题'),
    test:t('Obtain measured performance','获取实际测试数据'),
    rights:t('Clear patent rights or obtain a license','核对专利权或取得许可')
  };
}
const plansByTask={discover:['free'],sheet:['sheet'],battery:['battery'],torque:['torque'],
  pair:['battery','torque'],bundle:['bundle'],other:['free'],test:[],rights:[]};
export function money(raw){
  if(typeof raw!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw))return null;
  return Number(raw);
}
export function advise(need,cap='',lang='en'){
  const t=words(lang);
  const reasons={
    discover:t('Start with a worked example, then look up its sources. No purchase needed.','先用案例练习，再回到目录核查原文。无需付费。'),
    sheet:t('Try the example first. Buy only if you need an export for your own three records. Once confirmed, the three cannot be changed.','先体验示例。需要为自选的三项技术建立可导出的工作表时再购买。确认后无法更换技术。'),
    battery:t('Use the sample to check whether the cell formats and proposed tests match your review.','先用样例核对电芯规格和建议的验证方法是否契合目标。'),
    torque:t('Check the sample against your limits on sensor height and joint travel before ordering.','购买前先用样例核对传感器高度与关节行程约束。'),
    pair:t('Buy two reports separately for 30 days each. Keep each private link. This costs $1,520 less than 90 days for both.','分两次购买单课题，每份各有 30 天访问期。请分别保存私密链接。比双课题 90 天方案少付 1,520 美元。'),
    bundle:t('Choose this if both topics need 90 days of monitoring. For 30 days, two separate reports cost $980 in total.','两个课题均需监测 90 天时可选此包。只需 30 天可分开购买两份报告，共 980 美元。'),
    other:t('Neither fixed report covers this request. Search the catalog for source material instead.','两个固定课题都不覆盖此需求。可先在目录中免费查找原始资料。'),
    test:t('Ask a lab or supplier for the test protocol, sample size and measured errors. A research report cannot verify field performance.','请向实验室或供应商索取测试方案、样本量和误差记录。调研报告无法验证现场性能。'),
    rights:t('Contact the rights holder for license terms. Consult qualified patent counsel for rights clearance.','许可条款请向权利人确认。权利排查请咨询专业专利律师。')
  };
  if(typeof need!=='string'||!Object.hasOwn(plansByTask,need))return null;
  const codes=plansByTask[need];
  const total=codes.reduce((sum,key)=>sum+products[key].price,0);
  const invalid=cap!==''&&money(cap)===null;
  const blocked=total>0&&(invalid||(cap!==''&&total>money(cap)));
  if(blocked)return {codes:['free'],total:0,invalid,blocked,
    reason:invalid?t('Enter a valid USD limit to compare paid options.','请输入有效的美元预算上限，以比较付费选项。'):
      t('The requested scope costs '+dollars(total)+', above your limit. Try the free materials first.','该需求需 '+dollars(total)+'，超出预算。建议先查看免费资料。')};
  return {codes:[...codes],total,invalid,blocked,reason:reasons[need]};
}

export function audiences(lang){
  const t=words(lang);
  return {
    students:[t('Students & educators','学生与教师'),t('Assign two teams the same NASA record. Compare which claims each team can support with a source.','让两组学生评阅同一条 NASA 记录，比较各自能用原文支持哪些判断。')],
    founders:[t('Founders','创业者'),t('Define one prototype requirement. Shortlist three candidates and identify a low-cost test that could rule each one out.','先提出一项原型要求，筛出三个备选方案，为每项设计一次低成本的排除测试。')],
    transfer:[t('Technology transfer','技术转移'),t('Map each published capability to a potential application. Collect one unanswered question for the licensing office.','将每项公开能力与潜在应用对应，写下一个需向许可办公室追问的问题。')],
    investors:[t('Investors','投资尽调'),t('Compare a technical claim with a public alternative. Ask which independent result would change the investment thesis.','将项目方的技术主张与公开替代方案对照，列出会改变投资判断的独立验证结果。')],
    engineers:[t('Engineering','工程研发'),t('Set a measurable acceptance threshold. Identify where the published test conditions differ from the design under review.','设定可量化的验收门槛，指出公开测试条件与待评审设计有何差异。')],
    consulting:[t('Manufacturing & consulting','制造与咨询'),t('Use a process constraint to narrow the options. Share public sources with clients and keep paid access links private.','从工艺约束出发缩小范围。只向客户分享公开来源，妥善保管付费访问链接。')],
    funded:[t('Funded R&D','获资助研发'),t('Tie each evidence gap to the next project milestone. Check funding rules and budget approval before ordering.','将每项证据缺口与下个项目里程碑对应。购买前确认经费使用规则及预算审批。')]
  };
}
export function audience(hash){
  const id=typeof hash==='string'&&hash.startsWith('#')?hash.slice(1):'';
  return Object.hasOwn(audiences('en'),id)?id:'';
}
export function exercise(id,lang){
  const t=words(lang), prefix='/partners/?lang='+locale(lang)+'#';
  const entry={
    students:[prefix+'class',t('Try a source-reading exercise','试用原文评阅练习')],
    founders:[prefix+'venture',t('Decide when to request a sample','判断是否申请样品')],
    transfer:[prefix+'workshop',t('Run a 25-minute screening workshop','组织一次 25 分钟的技术初筛')],
    investors:[guides(lang)+'solar-yield/',t('Check the cost per accepted solar unit','核算光伏产品每件合格品的成本')],
    engineers:[guides(lang)+'joint-clearance/',t('Check fixture alignment margin','核对夹具的对中余量')],
    consulting:[prefix+'consulting',t('Try a client review exercise','试用客户评审练习')],
    funded:[prefix+'bulletin',t('Frame a battery lab question','为电池实验室准备问题')]
  };
  return Object.hasOwn(entry,id)?entry[id]:null;
}
export function share(lang,id){
  const valid=audience('#'+id);
  return home+'/plans/?lang='+locale(lang)+(valid?'#'+valid:'');
}
export function label(code,lang){
  const t=words(lang);
  if(code==='battery')return t('Cell inspection','电芯检测');
  if(code==='torque')return t('Joint torque','关节扭矩');
  return describe(lang)[code]?.name;
}
export function request(need,cap,role,lang){
  const result=advise(need,cap,lang);
  if(!result?.total)return '';
  const t=words(lang);
  const lines=[
    t('For internal review · BoardX IPAgent','内部采购评审 · BoardX IPAgent'),
    t('Please review this one-time purchase of US','请评估是否批准一次性采购 US')+dollars(result.total)+t('. No renewal.','。无续费。'),
    needs(lang)[need],
    role&&audience('#'+role)?audiences(lang)[role][1]:'',
    need==='sheet'?t('One exportable worksheet for 3 fixed records. Access lasts 7 days with no monitoring.','一份可导出的工作表，确认后锁定 3 项技术。7 天访问，不含监测。'):
      t('Five technologies per topic with evidence gaps and catalog monitoring.','每个课题含 5 项技术、证据缺口说明及目录监测。'),
    t('Automated delivery. Licenses, testing and legal advice are excluded.','自动交付。不含许可、实测和法律意见。'),
    ...result.codes.map(code=>label(code,lang)+' · US'+dollars(products[code].price)+'\n'+home+route(code,lang))
  ];
  return lines.filter(Boolean).join('\n\n');
}
// Round up to tenths to avoid understating the time required to cover a purchase.
export function hours(total,rate){
  if(!Number.isSafeInteger(total)||total<=0||!(money(rate)>0))return null;
  return Math.ceil(total*1000/Math.round(money(rate)*100))/10;
}
export function record(nav,send,event){
  if(nav.globalPrivacyControl||nav.doNotTrack==='1'||!['plans_view','choose_free','choose_sheet','choose_topic','choose_bundle'].includes(event))return;
  send('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event}),
    referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',keepalive:true}).catch(()=>{});
}
