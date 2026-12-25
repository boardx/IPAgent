// All shared URLs are public. No customer identity, tracking tag or checkout token.
const host='https://ipagent.boardx.workers.dev';
const source=id=>'https://technology.nasa.gov/patent/'+id;
export const battery=['LAR-TOPS-395','LAR-TOPS-378','MSC-TOPS-40'];
export function kit(name,lang){
  const zh=lang==='zh';
  const t=(en,cn)=>zh?cn:en;
  const links={
    notes: host+'/field-notes/optical-travel/',
    guide: host+t('/guides/','/guides/zh/'),
    book: host+'/workbook/?lang='+t('en','zh')+'&ids='+battery.join(','),
    plans: host+'/plans/?lang='+t('en','zh'),
    sonic:source(battery[0]), image:source(battery[1]), balance:source(battery[2]),
    joint:source('MSC-TOPS-81'),
  };
  const cards={
    class:{
      label:t('Course syllabus','课程大纲'),
      title:t('What does the evidence actually say?','技术原文能支持哪项结论？'),
      setup:t('Assign in pairs. Give each person a blank sheet and ten minutes.','两人一组。每人准备一张白纸，限时十分钟。'),
      task:t('Read the NASA entries on ultrasound and X-ray image alignment. Each partner covers one source. What can that method observe in a cell?',
        '阅读 NASA 关于超声检测与射线图像配准的两条资料。每人负责一条。两种方法分别能观察电芯的什么现象？'),
      steps:[
        t('Write one observation in your own words. Add the source ID and the link.','用自己的话写一句观察结果，并附上来源编号和链接。'),
        t('Exchange notes. Underline any claim about speed or accuracy that lacks a test condition.','交换笔记。标出缺少试验条件的速度或精度结论。'),
        t('Propose one measurement that would resolve a disagreement. Specify the unit and the comparison sample.','提出一个可以解决分歧的测量指标，注明单位和对照样本。')
      ],
      outcome:t('Score one point each for a verifiable source, a missing condition and a measurable next step. Three points possible.',
        '按出处可核查、条件缺口明确、下一步可测量各计一分，共三分。'),
      refs:['sonic','image','guide'],art:'cell'
    },
    workshop:{
      label:t('Workshop','工作坊'),
      title:t('Screen three ideas in 25 minutes','用 25 分钟初筛三种技术'),
      setup:t('Prepare three source links. Assign a reader, a skeptic and a recorder. No purchase required.',
        '准备三条技术链接，安排一人阅读、一人质疑、一人记录。无需购买。'),
      task:t('A team wants to locate an internal defect in a cell. Which source should they read first? Use only public evidence.',
        '团队想定位电芯内部缺陷。最先应该精读哪项资料？请只引用公开证据。'),
      steps:[
        t('0–5 min · Choose a cell format. Define a useful location estimate in millimeters.','0–5 分钟 · 选定一种电芯规格，用毫米描述有意义的定位精度。'),
        t('5–15 min · Compare ultrasound, X-ray image alignment and electrical monitoring. For each, list the signal and the missing evidence.','5–15 分钟 · 对照超声、射线图像配准和电气监测，分别写出信号和证据缺口。'),
        t('15–22 min · Ask what would change the ranking. Check whether each source reports the same format and reference measurement.','15–22 分钟 · 找出改变排序的条件，核对电芯规格和参考测量是否一致。'),
        t('22–25 min · Vote to investigate one method or defer all three. Record the reason.','22–25 分钟 · 投票选出一项继续研究的方法，或将三项全部暂缓。记录依据。')
      ],
      outcome:t('Record one decision and one question that could overturn it on paper. The workbook link opens a public shortlist. Custom comparison is optional and paid.',
        '在纸上写下一项决定与一个能推翻它的问题。工作表链接可免费打开候选清单。自选比较为可选付费功能。'),
      refs:['sonic','image','balance','book'],art:'battery'
    },
    venture:{
      label:t('Accelerator clinic','高校与孵化器'),
      title:t('Decide whether to request a sample','讨论是否值得申请样品'),
      setup:t('Use in a campus venture clinic. One founder proposes an experiment. One reviewer asks for evidence.',
        '适用于高校创业门诊。由一名创业者提出实验，一名评审追问依据。'),
      task:t('A robotics startup needs to measure torque at both stops of a joint. Before approaching a technology transfer office, prepare a one-slide decision.',
        '机器人初创团队需要在关节行程两端测量扭矩。在与技术转移办公室沟通前，先完成一页决策说明。'),
      steps:[
        t('State one constraint from the intended product. Use a hypothetical dimension if the actual drawing is confidential.','写明目标产品的一项约束。若图纸保密，请使用假设尺寸。'),
        t('Find the sensor layout in the source. Identify one installation detail the description leaves open.','查阅原文中的传感器布置，找出一项未明确的安装细节。'),
        t('Name an inexpensive check, an owner and a stop condition. Draft a question for the technology transfer office.','列出一项低成本验证、负责人和停止条件，拟一个技术转移办公室可回答的问题。')
      ],
      outcome:t('The slide should explain when to request a sample and when to pause. Leave licensing terms for the rights holder.',
        '说明何时申请样品、何时暂停。许可条件由权利方确认。'),
      refs:['joint','notes','guide'],art:'robotics'
    },
    bulletin:{
      label:t('Newsletter','行业简报'),
      title:t('One question for a battery lab','给电池实验室的一道题'),
      setup:t('A short item for an editor to review. Keep the commercial disclosure and link.','供编辑审阅的短文。保留商业来源说明和公开链接。'),
      task:t('If an X-ray image changes between two charge cycles, did the cell change or did the camera move? NASA describes a way to align images using orientation markers.',
        '如果两次充放电循环之间的射线图像有差异，究竟是电芯变了，还是相机动了？NASA 的一项技术使用方向标记对齐图像。'),
      steps:[],
      outcome:t('Before interpreting the difference, ask for the alignment error on an unchanged sample. Read the source and try a free exercise from BoardX IPAgent, which also sells research tools.',
        '解读差异前，先查看不变样品重复成像时的配准误差。阅读原文并试用 BoardX IPAgent 的免费练习。该服务也销售付费调研工具。'),
      refs:['image','guide'],art:'cell'
    },
    community:{
      label:t('Hardware meetup','硬件社群'),
      title:t('A joint with 30° to spare','关节多出的 30° 够用吗？'),
      setup:t('Ask for two answers before revealing the calculation. Keep personal designs and drawings private.',
        '公布算式前，先请两位成员给出答案。不要公开个人设计与图纸。'),
      task:t('Consider a hypothetical joint with 150° travel inside a 180° optical window. Its center is offset by 8°. Assume rigid motion. Would both stops meet a 10° clearance requirement?',
        '假设关节行程 150°，光学窗口 180°，两者中心相差 8°。假定刚性运动。两个端点都能留出 10° 的余量吗？'),
      steps:[
        t('Split the total 30° margin equally. Transfer 8° from one end to the other.','将总余量 30° 平分，再从一端移出 8° 加到另一端。'),
        t('Check the tighter end. It has 7° while the other has 23°. The smaller gap falls short by 3°.','较紧一端余量为 7°，另一端为 23°。较紧一端还差 3°。'),
        t('Find the largest center offset that passes. What happens if the joint flexes under load?','求满足要求的最大中心偏移量。受载挠曲会如何影响结论？')
      ],
      outcome:t('Under these assumptions the offset must stay within 5°. Compare another example in the free IPAgent calculator from BoardX.',
        '在上述假设下，偏移量最多为 5°。用 BoardX 的免费 IPAgent 计算器比较其他情形。'),
      refs:['notes','joint'],art:'sensor'
    },
    consulting:{
      label:t('Client review','技术咨询'),
      title:t('Separate the measurement from the claim','区分测量结果和推断'),
      setup:t('Use this public prompt at an internal review. Keep client details and paid files private.',
        '用于内部评审。不要分享客户资料或已购买的文件。'),
      task:t('A supplier offers cell balancing and a client asks if that proves a defect can be located. Prepare a scope note before approving research.',
        '供应商提供电芯均衡技术，客户想知道它能否证明缺陷的位置。批准调研前，请准备一份范围说明。'),
      steps:[
        t('Name the signal the supplier actually measures. Cite the source and record the measurement location.','列出供应商实际测量的信号，引用出处并记录测量位置。'),
        t('State the evidence needed to infer a defect location. Ask whether location was checked against a known reference.','写出推断缺陷位置所需的证据，询问是否曾用已知位置作为对照。'),
        t('Separate a public comparison from a lab test. Recommend only the work that would change the client’s next decision.','分别列出公开资料比较与实验室试验能回答的问题，只推荐会改变下一步决定的工作。')
      ],
      outcome:t('If the client needs measured error on a real cell, seek test results first. BoardX IPAgent offers public research tools only.',
        '如果客户需要真实电芯的实测误差，先索取测试数据。BoardX IPAgent 仅提供基于公开资料的调研工具。'),
      refs:['balance','sonic','plans'],art:'materials'
    },
  };
  const id=Object.hasOwn(cards,name)?name:'class';
  const card=cards[id];
  const refs=card.refs.map(key=>links[key]);
  const body=[card.title,card.task,...card.steps.map((s,i)=>String(i+1)+'. '+s),card.outcome,...refs].join('\n\n');
  return {id,card,refs,body,links,menu:Object.entries(cards).map(([key,c])=>[key,c.label])};
}

export function pack(lang){
  const title=lang==='zh'?'IPAgent · 免费讨论材料':'IPAgent · Free discussion materials';
  const activities=kit('class',lang).menu.map(([id,label],i)=>{
    const {card,body}=kit(id,lang);
    return [String(i+1)+' / '+label,card.setup,body].join('\n\n');
  });
  return [title,host+'/partners/?lang='+lang,...activities].join('\n\n——————————\n\n')+'\n';
}

export function formatPrice(lang){
  return lang==='zh'
    ? '以上活动免费。选购 BoardX 自动交付产品时，每次订单限一位买家。49 美元可固定三项技术，用七天进行本地评分与导出。490 美元含电芯检测或机器人关节扭矩一份五项报告及 30 天目录监测。2,500 美元含两个课题及 90 天监测。均为一次付款。请仅分享公开链接，保留个人访问凭证。不含技术许可或转售权。'
    : 'All activities are free. Optional BoardX products are delivered automatically for one buyer per one-time purchase. US$49 covers local scoring and export for one fixed set of three entries for seven days. US$490 covers five curated technologies in cell inspection or robot joint torque and 30 days of catalog monitoring. US$2,500 covers both topics and 90 days of monitoring. Share only public links. Keep paid access private. No technology licenses or resale rights included.';
}
