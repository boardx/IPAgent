// Only article text from the customer enters this path. No retrieval or title,
// family, legal status or patentability inference. Source links are constructed.
import {compareTerms} from '../../public/evidence/analysis.js';

import {normalizeCustom} from '../../public/project/check.js';
export {normalizeCustom};

// Cue matches indicate relevance to a question, never a performance rating.
// Each prompt is a proposed measurement using the customer's baseline data.
const metrics=[
  [/音|噪声|声级|\b(?:noise|acoustic|sound|quiet\w*)\b/i,'相同测距下的峰值声级','peak sound level at a fixed distance','运行负载','operating load'],
  [/泄漏|漏液|漏水|防漏|防洒|\b(?:leak\w*|spill\w*)\b/i,'固定时长的泄漏量','leakage over a fixed interval','姿态','orientation'],
  [/扭矩|力矩|torque/i,'相对参考扭矩的偏差','deviation from reference torque','加载方向','direction of loading'],
  [/振动|减振|冲击|vibrat|shock|damp(?:ing|er)/i,'相同测点的峰值加速度','peak acceleration at the same point','输入波形','input waveform'],
  [/温度|冷却|散热|thermal|cooling|temperature/i,'相同环境下的温升','temperature rise over ambient','负载曲线','load profile'],
  [/磨损|疲劳|寿命|耐用|\bwear\b|fatigue|service life|durab/i,'固定周期后的性能漂移量','performance drift after a fixed cycle count','每周期载荷','load per cycle'],
  [/清洁|灰尘|污垢|清洗|dust|cleaning|soiling/i,'单位面积残留质量','residual mass per area','初始污染量','initial deposit'],
  [/能耗|节能|功耗|energy|power consumption/i,'每个成功周期的能耗','energy per successful cycle','输出任务量','delivered work'],
  [/传感|测量|检测|监测|误差|sensor|detect|measur|inspect/i,'对已知参考值的绝对误差或误判率','absolute error or misclassification rate against a known reference','参考样本集','reference set'],
  [/流量|压降|滤芯|过滤|flow rate|pressure drop|filter/i,'相同流量下的压降','pressure drop at a fixed flow rate','介质条件','fluid properties'],
  [/延迟|吞吐|计算|latency|throughput|comput/i,'完成同一任务的耗时','elapsed time for the same task','输入数据集','input data set']
];
const fallback=[null,'预先约定的主要输出量和单位','the primary output in a preselected unit','输入条件','input conditions'];
const matchMetric=text=>metrics.find(([re])=>re.test(text));
const priorities={
  performance:['用同一量纲比较相对基线的变化，同时报告最差一次的结果。','Measure the change from baseline in identical units. Include the worst run.'],
  retrofit:['在同一安装边界内列出新增接口、改动件和不能互换的尺寸。','Hold the installation envelope fixed. List added interfaces, changed parts and incompatible dimensions.'],
  reliability:['用同一批输入比较重复前后的漂移，记录首次超限的条件。','Replay the same inputs to compare drift. Record the first condition that exceeds a limit.'],
  cost:['按相同产量和合格率拆分新增零件、工时和维护成本，缺报价处保留待核。','At equal volume and yield, separate added parts, labor and maintenance. Leave missing quotes unresolved.']
};
const cues=[
  ['cost',/成本|制造|组装|工时|加工|零件|价格|\b(?:cost\w*|manufactur\w*|assembl\w*|parts?|machin\w*|labor)\b/gi],
  ['reliability',/寿命|密封|防水|失效|耐久|保护|磨损|漂移|疲劳|可靠|\b(?:seal\w*|reliab\w*|fail\w*|wear|life|drift|fatigue|durab\w*|protect\w*|cycles?)\b/gi],
  ['retrofit',/安装|尺寸|改装|接口|配合|连接|适配|拆卸|\b(?:connect\w*|replac\w*|mount\w*|attach\w*|interface\w*|install\w*|retrofit\w*|adapt\w*|coupl\w*)\b/gi],
  ['performance',/提高|降低|效率|性能|流量|减少|精度|功率|速度|\b(?:efficien\w*|accuracy|output|speed|response|power|reduc\w*|increas\w*|improv\w*|precision|flow)\b/gi]
];
function signals(text){
  const scores=cues.map(([type,re])=>[type,text.match(re)||[]]).filter(([,hits])=>hits.length);
  return scores.sort((a,b)=>b[1].length-a[1].length).slice(0,2);
}

function cuesForExcerpt(r){
  // Prefer a title phrase only if it occurs verbatim in the passage.
  const scrub=v=>v.replace(/\b(?:uses|allows?|reduces?|having|makes?|improves?|sets?|includes?|results?|forms?|limits?|fits?|shows?|thereby|therein|corresponding|connects?)\b/gi,'.');
  return {id:r.id,title:r.excerpt.toLowerCase().includes(r.title.toLowerCase())?scrub(r.title):'',abstract:scrub(r.excerpt)};
}

function relevantPhrases(question,records){
  const phrases=[];
  for(const chunk of question.toLowerCase().matchAll(/[a-z]{3,}(?: [a-z]{3,})+|[\p{Script=Han}]{2,8}/gu)){
    const words=chunk[0].split(' ');
    const pairs=words.length===1?words:words.slice(1).map((w,i)=>words[i]+' '+w);
    for(const word of pairs){
      if(/\b(?:how|can|the|and|with|for|from|this|that|into|what|our|new)\b/.test(word))continue;
      const hits=records.filter(r=>r.excerpt.toLowerCase().includes(word)).map(r=>({doc:r}));
      if(hits.length>=2)phrases.push({word,hits});
    }
  }
  return phrases;
}
export function customTopic(brief){
  const {question,records}=normalizeCustom(brief);
  const {sources,shared:commonTerms}=compareTerms(records.map(cuesForExcerpt));
  const shared=[...relevantPhrases(question,records),...commonTerms];
  const goal=matchMetric(question);
  const rows=records.map((r,i)=>{
    const common=shared.find(t=>t.hits.some(h=>h.doc.id===r.id));
    const peer=common?.hits.find(h=>h.doc.id!==r.id)?.doc.id;
    const anchor=sources[i].distinct[0]?.word;
    const key=anchor||common?.word||r.id;
    const [,metric,enMetric,hold,enHold]=matchMetric(r.excerpt)||goal||fallback;
    const route=anchor?['摘录特有用词「'+anchor+'」','Distinct wording “'+anchor+'”']:['核查「'+key+'」','Check “'+key+'”'];
    const lead=common?
      ['与 '+peer+' 的摘录都提及「'+common.word+'」。','Both this passage and '+peer+' mention “'+common.word+'”. ']:
      ['未选出与其他摘录共用的可靠词组。','No strong shared phrase was selected. '];
    const tags=signals(r.excerpt);
    const fit=tags.map(([type])=>type);
    const terms=tags.map(([,hits])=>hits[0]).join(' / ');
    const basis=terms?
      ['排序用词为「'+terms+'」，仅体现文字相关性。','Priority cues “'+terms+'” indicate textual relevance only.']:
      ['未发现明确的排序用词。','No explicit priority cues were found.'];
    // Preserve the original number/unit spelling, without interpreting a limit
    // as a baseline or a measurement as a validated result.
    const amount=r.excerpt.match(/(?:^|[^0-9A-Za-z])([+-]?\d{1,7}(?:\.\d{1,6})?\s?(?:[%℃]|[°º][CF]|微米|毫米|厘米|千克|毫秒|分钟|小时|分贝|(?:mAh|mV|kWh|kW|kHz|MHz|Hz|rpm|Pa|kPa|MPa|N[·⋅-]?m|N|dB(?:\(A\))?|mm|cm|m|µm|μm|nm|kg|mg|g|ms|s|hours?|cycles?)\b))/i)?.[1];
    const check=amount?
      ['原文片段含「'+amount+'」。查明它属于设计条件、目标值还是实测值，再决定能否作对照。','The supplied text mentions “'+amount+'”. Establish if it is an input, target or measured result before using it as a baseline.']:
      ['对照附图及前后文，哪些连接关系是必要的？','Check the drawings and context. Which connections are essential?'];
    return {
      ...r,url:'https://patents.google.com/patent/'+r.id+'/en',priority:'',published:'',family:'',
      locator:[r.locator,r.locator],route,
      mechanism:[
        '用户提供，未核实原文。'+lead[0]+'在「'+r.locator+'」核对「'+key+'」的输入、作用和输出。'+basis[0],
        'Customer passage, unverified. '+lead[1]+'At “'+r.locator+'”, trace the input, function and output of “'+key+'”. '+basis[1]
      ],
      gap:[
        (anchor?'其他摘录未选出「'+anchor+'」，可能只因截取范围或译名不同。':'仅凭共同用词不能确定相同功能。')+check[0],
        (anchor?'“'+anchor+'” was selected from only this passage. Wording may differ because of translation or excerpt boundaries. ':'Similar wording alone does not establish a shared function. ')+check[1]
      ],
      test:[
        '先核实「'+key+'」对应的可调因素。在已有数据或模型中仅改变该因素，固定'+hold+'，记录'+metric+'。条件不可比时暂停排序。',
        'Verify a measurable factor linked to “'+key+'”. In existing data or a model vary only that factor, hold '+enHold+' fixed and record '+enMetric+'. Defer ranking if conditions differ.'
      ],
      fit
    };
  });
  const terms=[...new Set([...shared.slice(0,3).map(t=>t.word),...sources.map(s=>s.distinct[0]?.word).filter(Boolean)])].slice(0,7);
  const [,metric,enMetric,hold,enHold]=goal||fallback;
  const query=terms.length?terms.join(' · '):question;
  return {
    id:'custom',origin:'customer',
    title:['自带文献对比 · '+rows.length+' 篇','Customer source comparison · '+rows.length+' publications'],
    question:[question,question],keywords:[query,query],records:rows,priorities,
    experiment:[
      '仅比较用户摘录，未核验文献、同族或法律状态。先固定'+hold+'，约定'+metric+'的最低改善量及可接受副作用。用相同参考样本对照现有方案和每项单因素改动。仅在改善超过测量波动和预设门槛时继续，否则补证或重测。',
      'Customer excerpts only. Sources, families and legal status are unverified. Fix '+enHold+' and predefine the minimum improvement in '+enMetric+' and allowable side effects. Use the same references to compare each single change with the current design. Proceed only above both measurement variation and the threshold. Otherwise gather evidence or retest.'
    ]
  };
}
