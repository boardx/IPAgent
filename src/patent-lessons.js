// Stable IDs keep archived URLs meaningful even if the public examples are reordered.
import {cases} from '../public/patents/cases.js';

const documents=[
  'EP2590531A1','WO2005032950A2','CN111974724A',
  'US7195322B2','US20180279815A1','CN203124299U',
  'US4707881A','US20190270550A1','US12438499B1'
];
const subjects=new Map(cases.flatMap(topic=>topic.records.map(record=>[record.id,{topic,record}])));

// D1 already stores these role categories. The lesson makes each review concrete.
const roles={
  students:['研究小组','Research group'],
  founders:['创业团队','Founders'],
  engineers:['研发工程师','R&D engineers'],
  investors:['机构技术评审','Institutional review'],
  consulting:['中小企业项目组','SME project team']
};
const intro={
  id:'start',audience:'founders',
  title:['把产品抱怨写成可检索的问题','Turn a complaint into a search question'],
  task:['把上文的问题拆成使用对象、故障现象和工作条件。先写一个不限定零件的检索式，再把文献中的一个结构词加进去。','Split the problem into object, failure and operating conditions. Search without naming a component, then add one structural term from the publication.'],
  output:['保留两条检索式，写下更具体的那条可能漏掉的另一类机构。','Keep both queries and name a mechanism that the narrower one could miss.']
};
const exercises=[
  {
    id:'vocabulary',audience:'founders',
    title:['用两种说法找同一个功能','Search for the function in two ways'],
    task:['从文献里找出一个表达功能的动词和一个部件名。用客户描述故障的词替换其中之一，用同一数据库分别检索。','Find a functional verb and a component in the text. Replace one with a customer’s description of the failure. Run both searches in the same database.'],
    output:['记录数据库、日期、两条检索式和每条检索式独有的一份相关文献。找不到时注明检索边界。','Record source, date, both queries and a relevant document unique to each result set. Mark any gaps.']
  },
  {
    id:'classification',audience:'students',
    title:['从一个分类号发现相邻方案','Explore a neighboring technology class'],
    task:['打开原文的分类栏，选择与技术机理相关的 IPC 或 CPC 分类，读它的定义和上一级定义。用分类号和功能词交叉检索。','Read one relevant IPC or CPC classification and its parent definition. Search the class with a functional keyword.'],
    output:['记录分类和定义来源，并举出一条分类检索捕获或漏掉的技术路线。缺失的分类留空。','Log the code, definition source and a design route found or missed by the search. Leave unavailable classifications blank.']
  },
  {
    id:'family',audience:'investors',
    title:['核对不同地区的同族文献','Check related publications across territories'],
    task:['从原文的同族清单中选一个候选成员，逐项核对优先权、申请号和公开号。没有找到成员时记录来源及范围。','Pick a candidate family member from the source. Compare priority details, application numbers and publication numbers. Record search coverage if none appears.'],
    output:['交付带来源的系列清单，注明数据库同族口径。把各地权利状态另列为待核实项。','Prepare a sourced list with the database’s family definition. Keep legal status for each territory as a separate verification item.']
  },
  {
    id:'elements',audience:'engineers',
    title:['把一条权利要求拆成技术特征','Map technical features in a claim'],
    task:['在上文指定位置阅读权利要求，遇到引用其他项的情况回读被引用项。用自己的话记录部件、连接方式和动作，逐条标明出处。','Read the indicated claims and follow any dependencies. Paraphrase parts, connections and actions, citing each location.'],
    output:['把能定位的技术特征和仅凭附图猜测的特征分开。把解释疑问交给目标地区的专业人士。','Separate located features from guesses based on drawings. Save interpretation questions for a qualified local professional.']
  },
  {
    id:'contrast',audience:'consulting',
    title:['比较两条技术路线的代价','Compare the tradeoffs of two approaches'],
    task:['在对比表中选择解决同一问题的另一份文献。固定一个使用场景，比较两者需要的部件、装配条件和维护方式。','Select another document in the matrix for the same problem. Hold the use case fixed and compare required components, assembly conditions and maintenance.'],
    output:['为每条路线保留一条原文证据和一个待报价项目。缺少成本数据时不要直接判定哪条更便宜。','Keep one citation and one item to price for each approach. Leave the cost ranking open if there is no evidence.']
  },
  {
    id:'hypothesis',audience:'founders',
    title:['提出一个可被推翻的改进假设','Frame a testable improvement'],
    task:['选取上文证据缺口，把使用环境改动一项。提出可能改善的指标，并说明哪个观察结果会让你放弃方案。','Choose the evidence gap below and vary one operating condition. Propose a metric that might improve and a result that would make you drop the idea.'],
    output:['私下写一张假设卡，列出基线、变量和放弃条件。公开检索只使用已经披露的词。','Keep a private note of baseline, variable and stop condition. Use only public terms in external searches.']
  },
  {
    id:'test',audience:'engineers',
    title:['设计一项有对照的台架试验','Design a controlled bench comparison'],
    task:['读下方实验建议，指定一个现有方案作为对照。事前写明固定条件、传感器精度、重复次数和判断阈值。','Read the experiment below and select an existing baseline. Predefine controlled conditions, instrument precision, repetitions and acceptance threshold.'],
    output:['设计空白记录表，留出单位、误差和失败记录栏。把原文描述和实测结果分列。','Draft a blank log with units, uncertainty and failure notes. Separate published descriptions from measured results.']
  },
  {
    id:'trail',audience:'students',
    title:['沿引用追查更早的公开证据','Trace an earlier public reference'],
    task:['查看原文引用列表，选一项与目标功能有关的早期公开材料。核对实际公开日期并回到原文查找相同功能的描述。','Look for an earlier relevant public source among the citations. Verify its publication date and locate the passage addressing the same function.'],
    output:['写下两条原文链接、日期和技术差异。若缺少可核对的引用，注明下一条检索式。','Save two source links, dates and the technical difference. If citations cannot be verified, write the next query.']
  },
  {
    id:'territory',audience:'investors',
    title:['为两个市场列出核查优先级','Prioritize checks across two markets'],
    task:['选定生产地和首销地。分别核对同族公开记录，再去当地官方登记簿记录核查日期与尚未解决的问题。','Choose a manufacturing location and a first sales market. Check related publications and consult local official registers, noting dates and open questions.'],
    output:['为每地列出商业价值、公开证据和专业复核预算。检索空白不能用来证明可自由实施。','List business value, public evidence and a review budget for each market. A search gap cannot establish freedom to operate.']
  },
  {
    id:'disclosure',audience:'founders',
    title:['整理首次公开前的准备材料','Prepare for a first public disclosure'],
    task:['把参考文献中已经公开的内容与团队自己的试验记录分开。私下列出已发生和计划中的演示、发布与报价日期。','Separate information in the publication from the team’s own experiments. Privately list past and proposed demonstrations, releases and quotation dates.'],
    output:['为专业咨询准备事件时间线、贡献者清单和目标市场。公开前先确认保密安排及可能的期限。','Prepare an event timeline, contributor list and target markets for professional review. Check confidentiality and potential deadlines before disclosure.']
  },
  {
    id:'brief',audience:'consulting',
    title:['向合适的专业人士询价','Scope a request for professional help'],
    task:['按目标地区查官方名录，核验候选人的身份和执业范围。用上文公开号举例，说明需要技术检索、申请准备或实施风险复核中的哪一种。','Use a target jurisdiction’s register to verify professional identity and scope. Use the publication below to specify whether you need search, filing preparation or implementation risk review.'],
    output:['准备一份不含秘密的询价提纲，分别询问利益冲突、保密、交付范围、官方费用与服务费。','Draft a nonconfidential brief covering conflicts, confidentiality, deliverables, official fees and professional fees.']
  }
];

function makeLesson(exercise,documentId){
  const subject=subjects.get(documentId);
  if(!subject)throw Error('Missing publication '+documentId);
  return {...subject,...exercise,slug:'ip-'+exercise.id+'-'+documentId};
}
// A fresh database gets an introduction. Existing edition 1 remains in place.
// The next 99 days rotate three topics and nine documents over eleven tasks.
const lessons=[makeLesson(intro,documents[0]),...exercises.flatMap(e=>documents.map(id=>makeLesson(e,id)))];
const bySlug=new Map(lessons.map(lesson=>[lesson.slug,lesson]));
export const patentLessonAt=index=>lessons[index];
export const patentLessonFor=slug=>bySlug.get(slug);
export const roleFor=audience=>roles[audience];
