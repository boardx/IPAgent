import {patentLessonFor,roleFor} from './patent-lessons.js';
import {cardFor} from './editions.js';
const home='https://ipagent.boardx.workers.dev';
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const path=(zh,n='')=>'/daily/'+(zh?'zh/':'')+(n?n+'/':'');
const work={
  students:[
    ['Classroom exercise','课堂实验'],
    ['Recalculate the example from the inputs. Change one assumption, then trade calculations with a classmate. Which missing measurement would settle a disagreement?','按给定输入复算。只改一个假设，与同学互换结果。哪项缺失的测量数据能够解决分歧？'],
    ['Turn in both results, units, one cited source and one unsupported assumption.','提交两组带单位的结果、一条来源和一项未经证实的假设。']],
  founders:[
    ['Founder field test','创业验证'],
    ['Ask an operator for the same inputs from their last shift. Use a low and high estimate for the least certain one. Would both results justify the same pilot?','向一线操作人员了解上个班次的实际输入。给最不确定的一项设定高低两个估值。两种结果是否都值得试点？'],
    ['Write a one-sentence pilot offer, its success threshold and a reason to walk away.','用一句话写出试点方案、成功门槛和退出条件。']],
  engineers:[
    ['Bench review','工程验证'],
    ['Hold the hardware and operating conditions constant. Measure the inputs twice. Compare the output range against a requirement you set before testing.','固定设备与运行条件，重复测量两次输入。把计算结果范围与事前确定的工程要求对照。'],
    ['Record the worst case, measurement tolerance and one failure mode the calculation misses.','记录最差工况、测量公差和算例未覆盖的一种失效模式。']],
  investors:[
    ['Technical diligence','投资技术尽调'],
    ['Separate a catalog claim from a company claim. Substitute the company’s measured inputs if available. What changes if the least-supported input deteriorates?','区分目录中描述的技术能力和企业自己的主张。有实测值时替换示例输入。如果证据最弱的参数变差，结论如何改变？'],
    ['List the source, the missing raw data and one finding that would reverse your technical assessment.','列出来源、缺失的原始数据和一项能推翻技术判断的发现。']],
  consulting:[
    ['Client review','咨询项目评审'],
    ['Run the same calculation for a baseline and a proposed alternative. Identify which parameters could be compared across sites and which require local validation.','分别计算客户现有方案和候选方案。区分跨现场可比较的参数和必须在本地重新验证的参数。'],
    ['Prepare a decision note with one recommendation, a caveat and the next evidence request.','准备一份决策说明，包含一条建议、一项限制和下一步取证请求。']]
};
const docHeaders={'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'none'; base-uri 'none'",
 'Referrer-Policy':'no-referrer','Cache-Control':'public, max-age=300'};
function archiveContent(row,zh,summaryOnly){
 const c=cardFor(row.slug), l=Number(zh),lang=zh?'zh':'en',t=(en,cn)=>zh?cn:en;
 const [role,task,result]=work[row.audience].map(v=>v[l]);
 const title=role+' · '+c.title[l];
 if(summaryOnly)return {title,description:[c.context[l],task,result].join(' ')};
 const guide='/guides/'+(zh?'zh/':'')+c.slug+'/';
 const links={
   example:[guide,t('Run the calculator','换入自己的参数'),'daily_case'],
   matrix:['/workbook/?lang='+lang+'&ids='+c.ids.join(','),t('Try the worksheet','试用对比工作表'),'daily_workbook'],
   plans:['/plans/?lang='+lang+'#'+row.audience,t('Compare plans','比较免费与付费方案'),'daily_plans']
 };
 const body=` <h1>${escape(c.title[l])}</h1><p>${escape(c.context[l])}</p>
 <section><div><h2>${t('Worked example','示例计算')}</h2>
 <dl>${c.fields.map((f,i)=>`<div><dt>${String.fromCharCode(65+i)} · ${escape(f[l])}</dt><dd>${escape(f[2])}</dd></div>`).join('')}</dl>
 <p>${escape(c.metric[l])} · ${escape(c.equation)}</p>
 <strong>${Number(c.expected.toFixed(4))} ${escape(c.metric[2])}</strong></div>
 <img src="/art/${c.art}.svg" alt=""><small>${t('Illustrative inputs. Verify performance in your application.','输入均为示例。实际表现须在使用场景中验证。')}</small></section>
 <h2>${role}</h2><p>${task}</p><p>${result}</p><details><summary>${t('Check your reasoning','核对思路')}</summary><p>${escape(c.check[l])}</p></details>
 <div class="refs">NASA · ${c.ids.map(id=>`<a href="https://technology.nasa.gov/patent/${id}" rel="noreferrer">${id}</a>`).join(' ')}</div>
`;
 return {title,links,body};
}
function patentContent(lesson,zh,summaryOnly){
 const {topic,record,task,output,audience}=lesson;
 const lang=zh?'zh':'en', at=zh?0:1, t=(en,cn)=>zh?cn:en;
 const title=lesson.title[at]+' · '+record.id;
 if(summaryOnly)return {title,description:[topic.question[at],record.id,task[at],output[at]].join(' ')};
 const links={
   example:[record.url,t('Read publication','核对原文'),'daily_case'],
   matrix:['/evidence/?lang='+lang+'&case='+topic.id,t('Compare 3 documents','对比三份文献'),'daily_workbook'],
   plans:['/protect/?lang='+lang,t('Prepare a filing plan','准备申请规划'),'daily_plans']
 };
 const body=`<h1>${escape(lesson.title[at])}</h1>
 <p>${escape(topic.question[at])}</p>
 <section><div><h2>${escape(record.id)}</h2>
 <p>${escape(record.title)}</p>
 <div>${escape(record.mechanism[at])}</div></div>
 <div><div class="stamp">${t('SOURCE','原文位置')}</div>${escape(record.locator[at])}<p>${escape(record.published)}</p></div>
 <small>${t('Open question','待验证')} · ${escape(record.gap[at])}</small></section>
 <h2>${escape(roleFor(audience)[at])}</h2>
 <p>${escape(task[at])}</p>
 <p><b>${t('Deliverable','本期产出')}</b> · ${escape(output[at])}</p>
 <details${lesson.id==='test'?' open':''}><summary>${t('Suggested experiment','实验建议')}</summary><p>${escape(topic.experiment[at])}</p></details>
 <div class="refs">${t('Practice with public data only. Patent disclosures do not establish permission to use a design.','练习仅用公开资料。专利公开不能证明可自由实施。')}</div>`;
 return {title,links,body,patent:true};
}
function contentFor(row,zh,summaryOnly=false){
 const lesson=patentLessonFor(row.slug);
 return lesson?patentContent(lesson,zh,summaryOnly):archiveContent(row,zh,summaryOnly);
}
export function renderEdition(row,zh=false,archive=false,latest=row.number){
 const lang=zh?'zh':'en',t=(en,cn)=>zh?cn:en;
 const url=home+path(zh,row.number);
 const {title,links,body,patent}=contentFor(row,zh);
 const actions=[row.route,...Object.keys(links).filter(k=>k!==row.route)].map((name,i)=>{
   const [href,label,metric]=links[name];
   return `<a data-action="${metric}" class="${i?'':'dark'}" href="${escape(href)}">${label}</a>`;
 }).join('');
 return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · IPAgent</title>
 <link rel="canonical" href="${url}"><link rel="icon" href="/mark.svg">
 <link rel="alternate" type="application/rss+xml" href="${path(zh)}feed.xml">
 <link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/issue.css"><script type="module" src="/issue.js"></script></head>
 <body data-current="${archive?'no':'yes'}"><header><div class="wrap bar">
 <a href="/?lang=${lang}" class="logo"><img width="30" height="30" src="/mark.svg" alt="">IPAgent</a>
 <div class="actions"><a href="${path(!zh,archive?row.number:'')}">${t('中文','English')}</a>
 ${patent?`<a href="/?lang=${lang}">${t("Patent search","专利检索")}</a>`:`<a href="/guides/${zh?'zh/':''}">${t('All guides','全部案例')}</a>`}</div></div></header>
 <main><div class="issue"><div class="stamp">${patent?t('PATENT LAB','专利研读练习'):t('DECISION LAB','技术评审练习')} · ${row.number} / 100 · ${row.day} UTC</div>
 ${body}
 <div class="row">${actions}</div>
 <p><a href="/project/sample/${zh?'zh/':''}">${t('Free patent report and test log · Suitcase wheel noise','免费专利报告与试验表 · 拉杆箱滚轮降噪')} →</a></p>
 ${patent?`<p><a href="/project/?lang=${lang}&amp;topic=${patentLessonFor(row.slug).topic.id}&amp;src=daily">${t('Explore the five-publication project pack · US$199','查看本课题的五篇专利研究包 · US$199')} →</a></p>`:''}</div></main>
 <footer><div class="issue row">
 ${row.number>1?`<a href="${path(zh,row.number-1)}">← ${t('Previous','上一期')}</a>`:''}
 ${row.number<latest?`<a href="${path(zh,row.number+1)}">${t('Next','下一期')} →</a>`:''}
 <a href="${path(zh,row.number)}">${t('Permanent link','固定链接')}</a>
 <button type="button" data-action="daily_print">${t('Print','打印')}</button>
 <a href="${path(zh)}feed.xml">RSS</a>
 ${patent?`<a href="/experts/?lang=${lang}">${t("Verify a professional","核验专业人士")}</a>`:`<a href="/partners/?lang=${lang}">${t('Workshop kit','工作坊资料')}</a>`}</div></footer>
 </body></html>`;
}
export function rss(rows,zh){
 const entries=rows.map(r=>{
   const {title,description}=contentFor(r,zh,true);
   const url=home+path(zh,r.number);
   return `<item><title>${escape(title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(r.published*1000).toUTCString()}</pubDate><description>${escape(description)}</description></item>`;
 }).join('');
 return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>IPAgent · ${zh?'专利研读练习':'Patent Lab'}</title><link>${home+path(zh)}</link><description>${zh?'从专利公开文献到研发与申请决策':'Practice R&amp;D and filing decisions with patent publications'}</description>${entries}</channel></rss>`;
}
export async function daily(request,env,ctx){
 const u=new URL(request.url);
 if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405});
 if(u.pathname==='/daily')return Response.redirect(home+'/daily/',301);
 const match=/^\/daily\/(zh\/)?(?:(\d{1,3})\/|(feed\.xml))?$/.exec(u.pathname);
 if(!match||match[2]&&!/^(?:[1-9]\d?|100)$/.test(match[2]))return new Response(null,{status:404});
 const [,zh,number,feed]=match;
 const cache=globalThis.caches?.default;
 const key=new Request(home+u.pathname);
 let res=await cache?.match(key);
 if(!res){
   const {results}=await env.DB.prepare('SELECT number,day,slug,audience,route,published FROM editions ORDER BY number DESC LIMIT 100').all();
   if(!results.length)return new Response(null,{status:503,headers:{'Retry-After':'300'}});
   const row=number?results.find(r=>r.number===Number(number)):results[0];
   if(!row)return new Response(null,{status:404});
   res=feed?new Response(rss(results,!!zh),{headers:{...docHeaders,'Content-Type':'application/rss+xml; charset=utf-8'}})
    :new Response(renderEdition(row,!!zh,!!number,results[0].number),{headers:docHeaders});
   if(cache)ctx.waitUntil(cache.put(key,res.clone()));
 }
 return request.method==='HEAD'?new Response(null,{headers:res.headers}):res;
}
