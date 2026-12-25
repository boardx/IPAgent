// Runs entirely on the device. An alias denotes a search cue, not a claim
// about the patent, its availability, or the technology's performance.
const concepts = [
  // Chinese aliases, English aliases (the first of each is the display label).
  ['电池|电芯|电池组', 'battery|batteries|battery pack|battery packs|battery cell|battery cells'],
  ['锂|锂离子', 'lithium|lithium ion|li ion|liion|li sulfur|li s'],
  ['固态|全固态', 'solid state'],
  ['热失控|热失控扩散', 'thermal runaway'],
  ['防护|保护|防止|防控|阻隔|防御|抑制|防蔓延|防扩散', 'protection|protect|protective|prevention|prevent|shielding|shield|containment|suppress|suppressing|mitigation|containing|inhibit|prevents|propagation resistant', true],
  ['电池管理|电池管理系统', 'battery management|bms|battery management system'],
  ['充电|快充', 'charging|charge|charger|chargers'],
  ['均衡|均衡器|均衡充电', 'equalization|equalizer|balancing|balance'],
  ['量热|量热仪|量热计', 'calorimetry|calorimeter|calorimeters|calorimetric'],
  ['短路', 'short circuit|short circuiting|short circuits'],
  ['储能|能量存储', 'energy storage|storage of energy|battery|batteries|supercapacitor|ultracapacitor'],
  ['燃料电池', 'fuel cell|fuel cells'],
  ['电解质|电解液', 'electrolyte|electrolytes'],
  ['正极|阴极', 'cathode|cathodes'],
  ['负极|阳极', 'anode|anodes'],
  ['太阳能|光伏', 'solar|photovoltaic|photovoltaics'],
  ['太阳能电池|光伏电池|太阳能电池板|光伏板', 'solar cell|solar cells|photovoltaic cell|photovoltaic cells|solar panel|solar panels|photovoltaic array|photovoltaic arrays'],
  ['能源|能量', 'energy'],
  ['电力|功率|供电|电源', 'power'],
  ['氢|氢气|氢能', 'hydrogen|h2'],
  ['热管理|温控|温度控制', 'thermal management|thermal control|temperature control|heat dissipation|heat management|cooling'],
  ['高温|耐高温|高温耐受', 'high temperature|high temperatures|elevated temperatures|heat resistant|heat resistance|high heat'],
  ['低温|深冷', 'low temperature|cryogenic|low temperatures|cryogenics'],
  ['温度|测温', 'temperature|temperatures'],
  ['冷却|散热|降温', 'cooling|cooler|heat dissipation|heat sink|heat removal|heat pipe|heat pipes'],
  ['传热|导热|换热', 'heat transfer|thermal conductivity|thermally conductive|thermal conductive|heat exchanger|heat exchangers'],
  ['隔热|保温|绝热', 'insulation|insulating|thermal barrier|insulator|thermal protection'],
  ['热|热能', 'thermal|heat'],
  ['传感器|传感|感测|感应器', 'sensor|sensors|sensing'],
  ['无线', 'wireless|wirelessly|rfid'],
  ['射频识别', 'rfid|radio frequency identification'],
  ['扭矩|转矩|力矩', 'torque|torques'],
  ['关节|关节式', 'joint|joints|articulated', true],
  ['开口环式|开口环', 'split ring'],
  ['执行器|致动器', 'actuator|actuators|actuation'],
  ['旋转|回转', 'rotating|rotation|rotational|rotary'],
  ['校准|标定', 'calibration|calibrate|calibrated'],
  ['蔓延|传播|扩散', 'propagation|propagate|spread|spreading', true],
  ['寿命|使用寿命', 'lifetime|cycle life|service life|battery life|lifespan', true],
  ['压力|压强', 'pressure'],
  ['湿度', 'humidity|moisture'],
  ['气体', 'gas|gases'],
  ['二氧化碳', 'carbon dioxide|co2'],
  ['监测|监控|监视', 'monitoring|monitor|monitors|detection|detect|detecting', true],
  ['测量|量测', 'measurement|measurements|measure|measuring|metrology', true],
  ['无损检测|无损|无损探伤|无损评估|非破坏性检测', 'nondestructive|non destructive|nde|ndt|noninvasive|non invasive'],
  ['检测|检验|测试|探测|检查|探伤', 'inspection|inspecting|test|testing|tests|detection|detecting|detects|detect|evaluation|inspection method|inspections', true],
  ['超声|超声波', 'ultrasonic|ultrasound|ultrasonics'],
  ['缺陷|瑕疵|裂纹|裂缝', 'defect|defects|flaw|flaws|cracks|cracking|crack'],
  ['故障|失效', 'failure|failures|fault|faults'],
  ['机器人|机器手', 'robotics|robotic|robot|robots|robotically|robonaut'],
  ['机械臂|机器人手臂|机械手臂', 'robotic arm|robotic arms|robot arm|robot arms|manipulator|manipulators'],
  ['机械手|抓手|夹爪|抓取', 'gripper|grippers|grasp|grasping|robotic hand|robotic hands'],
  ['外骨骼', 'exoskeleton|exoskeletons'],
  ['自主|自动驾驶', 'autonomous|autonomously|autonomy'],
  ['视觉|机器视觉|计算机视觉', 'vision|computer vision|machine vision'],
  ['导航', 'navigation|navigating|navigate'],
  ['定位', 'positioning|localization|position detection'],
  ['可穿戴|穿戴式', 'wearable|wearables'],
  ['无人机|无人飞行器', 'drone|drones|uav|uavs|uas|uncrewed aircraft|unmanned aircraft|unmanned aerial'],
  ['航空|飞机|飞行器', 'aircraft|aviation|airplane|airplanes|aeronautics'],
  ['电动车|电动汽车|新能源汽车', 'electric vehicle|electric vehicles|electric cars|ev|evs'],
  ['卫星', 'satellite|satellites|cubesat|cubesats'],
  ['光学|光子', 'optical|optics|photonics|photonic'],
  ['光纤', 'fiber optic|fiber optics|optical fiber|optical fibers|fibre optic|fibre optics'],
  ['激光|激光器', 'laser|lasers'],
  ['激光雷达', 'lidar|light detection and ranging'],
  ['红外|红外线', 'infrared|ir'],
  ['成像|图像', 'imaging|image|images|radiographs|radiography'],
  ['相机|摄像头', 'camera|cameras'],
  ['通信|通讯', 'communication|communications|telecommunications'],
  ['雷达', 'radar|radars'],
  ['材料|材质', 'materials|material'],
  ['复合材料|复材', 'composites|composite|cfrp'],
  ['涂层|涂料|涂覆|镀层', 'coating|coatings|coated'],
  ['腐蚀|防腐|防腐蚀|耐腐蚀', 'corrosion|corrosive|anticorrosion|anti corrosion'],
  ['疏水|防水', 'hydrophobic|water repellent|superhydrophobic|waterproof'],
  ['防尘|除尘|粉尘|灰尘', 'dust'],
  ['碳纤维', 'carbon fiber|carbon fibers|carbon fibre|cfrp'],
  ['纳米', 'nano|nanoscale|nanomaterials|nanoparticles|nanotechnology|nanotubes|nanomaterial'],
  ['碳纳米管', 'carbon nanotubes|carbon nanotube|cnt|cnts'],
  ['石墨烯', 'graphene'],
  ['气凝胶', 'aerogel|aerogels'],
  ['聚合物|高分子', 'polymer|polymers|polymeric'],
  ['金属', 'metal|metals|metallic'],
  ['合金', 'alloy|alloys'],
  ['陶瓷', 'ceramic|ceramics'],
  ['水|废水|污水|饮用水', 'water|wastewater'],
  ['水处理|净水|水净化|净化水|污水处理|废水处理', 'water treatment|water filtration|water purification|treatment of water|clean water|water decontamination|wastewater treatment|water recovery'],
  ['净化|去污', 'purification|purify|decontamination|filtration'],
  ['过滤|滤芯', 'filtration|filter|filters|filtering'],
  ['回收|循环利用|再利用', 'recycling|recycle|recyclable|recovery|reuse|reclamation'],
  ['脱盐|海水淡化', 'desalination|desalinating|desalinization'],
  ['制造|生产', 'manufacturing|manufacture|fabrication|production|manufactured|manufacturers'],
  ['增材制造|三维打印|3d打印', 'additive manufacturing|3d printing|3d printed|3 d printing|3 d printed|additively manufactured|additive manufacture'],
  ['焊接|焊', 'welding|weld|welds|welded'],
  ['自动化|自动', 'automated|automation|automatic|automatically', true],
  ['轻量化|轻质|轻量|减重', 'lightweight|light weight|weight reduction|weight savings|low mass', true],
  ['低功耗|节能', 'low power|energy efficiency|energy efficient|low energy', true],
  ['低成本|低价|廉价', 'low cost|cost effective|inexpensive|cost reduction', true],
  ['高效|高效率', 'high efficiency|highly efficient|efficient|efficiency', true],
  ['安全|安全性', 'safety|safe|safer', true],
];

const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const padded = text => ' ' + normalize(text) + ' ';
const zh = new Map(), en = new Map();
for (const [chinese, english, modifier] of concepts) {
  const aliases = english.split('|');
  const concept = {
    zh: chinese.split('|')[0], en: aliases[0],
    variants: aliases.map(padded), modifier,
  };
  for (const word of chinese.split('|')) zh.set(word, concept);
  for (const word of aliases) if (!en.has(word)) en.set(word, concept);
}
// When an alias is shared, prefer the most specific meaning in the query.
en.set('rfid', zh.get('射频识别'));
en.set('cooling', zh.get('冷却'));
en.set('detection', zh.get('检测'));
en.set('detect', zh.get('检测'));
en.set('detecting', zh.get('检测'));

const ignoreEn = new Set(('a an the to on in at for with of by from and is are that which as use using used can be ' +
  'find search help us me i need want we looking look develop our my please how do what project projects ' +
  'technology technologies system systems solution solutions patent patents nasa available licensing license ' +
  'application applications related research product products design into this has have will improve').split(' '));
const ignoreZh = /我们|想要|希望|寻找|查找|搜索|找出|检索|需要|可以|能够|适合|用于|用来|面向|相关|技术|项目|方案|专利|产品|系统|许可|授权|研究|开发|研发|关于|如何|设计|实现|一个|一种|以及|提高|提升|解决|问题|请|帮|我|找|想|要|的|和|与|或|对|在|可|中|有|能|用|为|给|了|来|型/g;
const maxConcepts = 12;
const maxResults = 100;

function parse(input) {
  const selected = new Set(), unresolved = [];
  const q = input.replace(/3d\s*打印/g, '三维打印');
  for (const run of q.match(/[\u3400-\u9fff]+|[a-z0-9][a-z0-9 .-]*/g) || []) {
    const chinese = /^[\u3400-\u9fff]/.test(run);
    const words = chinese ? run : normalize(run).split(' ');
    let unknown = '';
    for (let i = 0; i < words.length;) {
      let length = Math.min(chinese ? 8 : 5, words.length - i);
      let concept;
      while (length) {
        const phrase = words.slice(i, i + length);
        concept = chinese ? zh.get(phrase) : en.get(phrase.join(' '));
        if (concept) break;
        length--;
      }
      if (concept) {
        selected.add(concept);
      } else if (chinese) {
        unknown += words[i];
      } else if (!ignoreEn.has(words[i]) && words[i].length > 1) {
        const word = words[i];
        if (![...selected].some(item => item.en === word)) {
          selected.add({ zh: word, en: word, variants: [padded(word)], literal: true });
        }
      }
      i += length || 1;
    }
    const remainder = unknown.replace(ignoreZh, '');
    if (remainder) unresolved.push(remainder);
  }
  return { selected: [...selected], unresolved };
}

// Cache the normalized copy without mutating the caller's data.
const cache = new WeakMap();
function index(row) {
  const cached = cache.get(row);
  if (cached && cached.originalTitle === row.title && cached.originalSummary === row.summary) return cached;
  const item = {
    originalTitle: row.title, originalSummary: row.summary,
    title: padded(row.title || ''),
    summary: padded((row.summary || '').replace(/(?:please note that )?nasa does not manufacture products[^.]*\./gi, '')),
  };
  cache.set(row, item);
  return item;
}
const found = (text, concept) => concept.variants.some(word => text.includes(word));

function evidence(summary, selected, title = '') {
  let best = '', score = -Infinity;
  for (const sentence of summary.split(/(?<=[.!?])\s+(?=[A-Z0-9])|\n+/)) {
    const text = sentence.trim();
    if (!text) continue;
    // For long sentences use overlapping, unedited source fragments.
    for (let i = 0; i < text.length; i += 155) {
      let part = text.slice(i, i + 320);
      if (i) part = part.replace(/^\S*\s+/, '');
      if (i + 320 < text.length) part = part.replace(/\s+\S*$/, '');
      const normalized = padded(part);
      // Favor corroboration of cues that the reader cannot see in the title.
      const matches = selected.filter(concept => found(normalized, concept));
      const value = matches.length * 10 + matches.filter(c => !found(title, c)).length * 2
        - (part.length < 35 ? 2 : 0) - (part.length > 240 ? 1 : 0)
        - (/nasa does not manufacture|available for (patent )?licensing|available for your company|seeks interested parties/i.test(part) ? 4 : 0);
      if (value > score) {
        score = value;
        best = part;
      }
      if (i + 320 >= text.length) break;
    }
  }
  return best;
}

function identifier(q) {
  const id = q.match(/\b(?:[a-z]{2,5}[- ]tops|top\d+)[- ]\d+\b/);
  if (id) return id[0].toUpperCase().replaceAll(' ', '-');
  const publication = q.match(/\bus\s*(\d{11})\s*(?:a[12])?\b/);
  if (publication) return 'US' + publication[1];
  if (/\b(?:cn|ep|wo|jp|kr|gb|de)\s*\d/.test(q)) return;
  const patent = q.match(/\b(?:u\.?s\.?\s*)?(?:patent\s*)?(?:no\.?\s*)?(\d{1,2},\d{3},\d{3}|\d{7,8})(?:\s*b[12])?\b/);
  if (patent) return 'US' + patent[1].replaceAll(',', '');
}

/**
 * Rank explicit cues from a brief. Score is an internal ordering, not a
 * confidence or legal status. Evidence is always a substring of row.summary.
 */
export function scout(rows, query, lang = 'zh') {
  const q = String(query ?? '').slice(0, 512).normalize('NFKC').trim().toLowerCase().replace(/[–—‑]/g, '-');
  const key = identifier(q);
  const results = [];
  if (key) {
    for (const row of rows) {
      const code = row.id.replace(/^(US\d+)[AB][12]$/, '$1');
      if (code === key || (row.patents || []).some(number => 'US' + number === key)) {
        results.push({ id: row.id, score: 100, matches: [key], missing: [], evidence: evidence(row.summary || '', []) });
      }
      if (results.length >= maxResults) break;
    }
    return {terms: [key], results, unresolved: []};
  }

  const {selected, unresolved} = parse(q);
  const label = concept => lang === 'en' ? concept.en : concept.zh;
  const cues = selected.slice(0, maxConcepts);
  const terms = cues.map(label);
  unresolved.push(...selected.slice(maxConcepts).map(label));
  if (!terms.length) return { terms, results, unresolved: q ? [q] : [] };
  if (unresolved.length && cues.every(cue => cue.modifier)) return {terms, results, unresolved};

  const ranked = [];
  for (const row of rows) {
    const { title, summary } = index(row);
    const matches = [], missing = [];
    let titleHits = 0, bodyHits = 0, primaryHits = 0, missingCore = false;
    for (const cue of cues) {
      const inTitle = found(title, cue);
      const inBody = found(summary, cue);
      if (inTitle || inBody) {
        matches.push(label(cue));
        titleHits += Number(inTitle);
        bodyHits += Number(inBody);
        primaryHits += Number(inTitle && title.includes(cue.variants[0]));
      } else {
        missing.push(label(cue));
        if (!cue.modifier) {
          missingCore = true;
          break;
        }
      }
    }
    // Never substitute a different domain or process. A missing modifier
    // only qualifies when at least two other cues are actually supported.
    if (missingCore || matches.length * 3 < cues.length * 2) continue;
    // Very distant mentions with no title support often describe unrelated
    // use cases. Ask for at least two cues within a short source passage.
    if (!titleHits && matches.length > 1) {
      let together = false;
      for (let i = 0; i < summary.length; i += 160) {
        const passage = summary.slice(i, i + 320);
        if (cues.filter(c => found(passage, c)).length >= 2) {
          together = true;
          break;
        }
      }
      if (!together) continue;
    }
    // Keep a missing cue below every complete match, even when remaining
    // terms all occur in a particularly strong title.
    const relevance = (60 * matches.length + 27 * titleHits + 3 * primaryHits + 10 * bodyHits) / cues.length;
    const score = Math.round(missing.length ? relevance * 0.6 : relevance);
    ranked.push({row, score, matches, missing});
  }
  ranked.sort((a,b) => b.score - a.score || a.row.title.length - b.row.title.length || a.row.id.localeCompare(b.row.id));
  for (const {row, score, matches, missing} of ranked.slice(0, maxResults)) {
    results.push({id: row.id, score, matches, missing, evidence: evidence(row.summary || '', cues, index(row).title)});
  }
  if (!results.length) {
    for (const cue of cues.filter(item => item.literal)) {
      const known = rows.some(row => found(index(row).title, cue) || found(index(row).summary, cue));
      if (!known) unresolved.push(label(cue));
    }
  }
  return {terms, results, unresolved};
}

// Test bounded, one-condition relaxations. Only offer a branch if re-running it
// finds actual support. Never mix any branch into the original results.
export function alternatives(rows, record, lang='zh') {
  const {terms,results,unresolved}=record;
  if(results.length||unresolved.length||terms.length<2||terms.length>6)return [];
  const suggestions=[];
  for(const omitted of terms){
    const query=terms.filter(x=>x!==omitted).join(' ');
    const trial=scout(rows,query,lang);
    if(!trial.unresolved.length && trial.results.length && trial.terms.length===terms.length-1 &&
        trial.terms.every(x=>x!==omitted&&terms.includes(x)) && !trial.results[0].missing.length)
      suggestions.push({omitted,query,count:trial.results.length});
  }
  return suggestions.sort((a,b)=>a.count-b.count).slice(0,3);
}
