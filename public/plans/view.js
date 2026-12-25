import {products,locale,words,dollars,route,guides,describe,needs,advise,audiences,audience,share,
  label,request,hours,record,money,exercise} from './chooser.js';

const el=id=>document.getElementById(id);
let lang=locale(new URLSearchParams(location.search).get('lang')||
  (navigator.language?.startsWith('zh')?'zh':'en'));
const selection={role:audience(location.hash),need:'discover',cap:'',rate:''};
const track=event=>record(navigator,fetch,event);
const options=map=>Object.entries(map).map(([k,title])=>`<option value="${k}">${title}</option>`).join('');
const category=code=>code==='battery'||code==='torque'?'topic':code;
function link(code,title,style='action'){
  return `<a class="${style}" data-event="choose_${category(code)}" href="${route(code,lang)}">${title}</a>`;
}
function compare(key,item){
  const t=words(lang);
  const price=products[key==='topic'?'battery':key].price;
  const actions={
    free:link('free',t('Open catalog','打开目录')),
    sheet:link('sheet',t('View worksheet','查看工作表方案')),
    topic:link('battery',t('Cells','电芯检测'))+link('torque',t('Torque','关节扭矩')),
    bundle:link('bundle',t('View both reports','查看双课题方案'))
  };
  return `<article data-tier="${key}">
      <h2>${item.name}</h2>
      <div class="price">${dollars(price)}</div>
      <p>${item.task}</p>
      <ul>${item.features.map(f=>'<li>'+f+'</li>').join('')}</ul>
      <div class="buttons">${actions[key]}</div>
    </article>`;
}

function render(){
  const t=words(lang);
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t('Compare one-time research plans','比较一次性调研方案')+' · IPAgent';
  const roles=Object.fromEntries(Object.entries(audiences(lang)).map(([k,v])=>[k,v[0]]));
  el('app').innerHTML=`
    <header><nav class="wrap" aria-label="${t('Main','主导航')}">
      <a class="brand" href="/?lang=${lang}"><img src="/mark.svg" width="30" height="30" alt="">IPAgent</a>
      <a href="${guides(lang)}">${t('Guides','案例指南')}</a>
      <a href="/workbook/?lang=${lang}">${t('Sample worksheet','示例工作表')}</a>
      <button id="lang" lang="${t('zh-CN','en')}">${t('中文','English')}</button>
    </nav></header>
    <main class="wrap">
      <section class="intro">
        <div>
          <p class="eyebrow">${t('Research plans','调研方案')} &nbsp; / &nbsp; USD</p>
          <h1>${t('How much research do you need','这次调研需要做到哪一步')}<span>${t('?','？')}</span></h1>
          <p>${t('Start with the free sources. All paid plans are one-time purchases, delivered automatically after payment.','先查阅免费资料。所有付费产品均为一次性购买，付款确认后自动交付。')}</p>
          <button id="find"></button>
        </div>
        <img src="/art/robotics.svg" width="176" height="144" alt="">
      </section>
      <section aria-label="${t('Compare plans','方案对比')}" class="plans">
        ${Object.entries(describe(lang)).map(([key,item])=>compare(key,item)).join('')}
      </section>
      <p class="small limits">${t('The $490 reports cover one topic each. Two separate 30-day orders cost $980. The $2,500 package extends both to 90 days. No plan includes testing, patent licenses or legal advice.','490 美元方案每份仅含一个课题。分开购买两份 30 天报告共 980 美元。2,500 美元方案提供双课题 90 天访问及监测。均不含实测、专利许可或法律意见。')}</p>
      <section class="selector" aria-labelledby="title">
        <div class="control">
          <h2 id="title">${t('Find a fit for your project','选择适合项目的方案')}</h2>
          <label for="role">${t('Who is reviewing the evidence?','由谁评审技术依据？')}</label>
          <select id="role"><option value="">${t('Choose a role (optional)','选择角色（可选）')}</option>${options(roles)}</select>
          <label for="task">${t('What do you need to do?','这次需要完成什么任务？')}</label>
          <select id="task">${options(needs(lang))}</select>
          <div class="fields">
            <div>
              <label for="cap">${t('Budget limit ($)','预算上限（美元）')}</label>
              <input type="text" inputmode="decimal" autocomplete="off" maxlength="13" id="cap" placeholder="${t('Optional','可选')}" aria-describedby="cap-msg">
              <p class="error" id="cap-msg" role="status"></p>
            </div>
            <div>
              <label for="rate">${t('Team cost ($/hour)','团队成本（美元/小时）')}</label>
              <input type="text" inputmode="decimal" autocomplete="off" maxlength="13" id="rate" placeholder="${t('Optional','可选')}" aria-describedby="rate-msg">
              <p class="error" id="rate-msg" role="status"></p>
            </div>
          </div>
          <p class="small">${t('Budget and hourly cost stay in this tab. We count plan page views and plan clicks in aggregate.','预算和时薪仅在当前标签页使用。本站汇总此页面的浏览次数和方案点击次数。')}</p>
        </div>
        <aside aria-labelledby="advice">
          <p class="eyebrow">${t('Suggested starting point','建议起点')}</p>
          <div aria-live="polite" aria-atomic="true">
            <h2 id="advice"></h2>
            <p id="reason"></p>
            <p id="cost" hidden></p>
          </div>
          <div class="buttons" id="next"></div>
          <div class="context">
            <h3 id="role-name"></h3>
            <p id="guidance"></p>
            <a class="example" id="exercise" hidden></a>
          </div>
          <details id="handoff" hidden>
            <summary>${t('Review an internal purchase note','预览内部采购说明')}</summary>
            <div id="note"></div>
            <button id="copy-note">${t('Copy note','复制采购说明')}</button>
            <p class="small" id="note-status" role="status"></p>
          </details>
        </aside>
      </section>
      <div class="utilities">
        <button id="share"></button>
        <button id="print">${t('Print / Save PDF','打印或保存 PDF')}</button>
        <button id="reset">${t('Reset','清空选择')}</button>
        <p id="status" role="status" class="small"></p>
      </div>
    </main>
    <footer class="wrap">
      <strong>IPAgent by BoardX</strong>
      <span>${t('No automatic renewal. Review the terms on the product page before checkout.','无自动续费。请在结账前阅读产品页面上的购买条款。')}</span>
    </footer>`;
  const {role,need,cap,rate}=selection;
  el('role').value=role;
  el('task').value=need;
  el('cap').value=cap;
  el('rate').value=rate;
  el('role').onchange=()=>{selection.role=el('role').value; updateHash(); suggest()};
  el('task').onchange=()=>{selection.need=el('task').value; suggest()};
  for(const field of ['cap','rate'])el(field).oninput=()=>{
    selection[field]=el(field).value;
    suggest();
  };
  el('lang').onclick=()=>{
    lang=t('zh','en');updateHash();render();el('lang').focus();
  };
  el('reset').onclick=()=>{
    Object.assign(selection,{role:'',need:'discover',cap:'',rate:''});
    updateHash();render();el('role').focus();
  };
  el('print').onclick=()=>window.print();
  el('find').onclick=()=>{el('title').scrollIntoView({block:'start'});el('role').focus({preventScroll:true})};
  el('share').onclick=()=>copy(share(lang,selection.role),'status');
  el('copy-note').onclick=()=>copy(el('note').textContent,'note-status');
  suggest();
}

function updateHash(){
  const href=new URL(share(lang,selection.role));
  history.replaceState(null,'',href.pathname+href.search+href.hash);
}
let revision=0;
async function copy(text,id){
  if(!text)return;
  const t=words(lang),version=++revision;
  try{
    await navigator.clipboard.writeText(text);
    if(version===revision)el(id).textContent=t('Copied. Nothing was sent.','已复制，未发送任何内容。');
  }catch{
    if(version===revision)el(id).textContent=t('Select and copy manually. ','请手动选择并复制。')+(id==='status'?text:'');
  }
}
function suggest(){
  ++revision;
  const t=words(lang);
  const {need,role,cap,rate}=selection;
  const {codes,total,reason,invalid}=advise(need,cap,lang);
  const time=hours(total,rate);
  const other=role?audiences(lang)[role]:null;
  const example=exercise(role,lang);
  el('find').textContent=(other?other[0]+' · ':'')+t('Find a plan by task and budget','按任务和预算选择方案');
  el('exercise').hidden=!example;
  if(example){
    el('exercise').href=example[0];
    el('exercise').textContent=example[1];
  }else el('exercise').removeAttribute('href');
  el('status').textContent='';
  el('note-status').textContent='';
  el('cap-msg').textContent=invalid?t('Enter 0 or more, up to two decimals.','请输入非负数，最多两位小数。'):'';
  const badRate=rate!==''&&!(money(rate)>0);
  el('rate-msg').textContent=badRate?t('Enter a positive hourly cost, up to two decimals.','请输入正数，最多两位小数。'):'';
  el('cap').setAttribute('aria-invalid',String(invalid));
  el('rate').setAttribute('aria-invalid',String(badRate));
  el('advice').textContent=codes.length?
    (codes.length===2?t('Two separate orders','分开购买两份'):label(codes[0],lang))+' · '+dollars(total):
    t('Skip the purchase','建议暂不购买');
  el('reason').textContent=reason;
  el('cost').hidden=!time;
  el('cost').textContent=time?
    t('At your hourly cost, saving '+time+' hours would cover the price. This is a threshold, rounded up to 0.1 hour. Actual time saved is unknown.',
      '按所填时薪，节省 '+time+' 小时可抵消购买费用。结果向上取整至 0.1 小时，实际节省时间待验证。'):'';
  el('next').innerHTML=codes.map(code=>link(code,
    code==='free'?t('Open catalog','检索目录'):t('Review ','查看')+label(code,lang))).join('');
  if(codes[0]==='free')el('next').insertAdjacentHTML('beforeend',`<a class="example" href="${guides(lang)}">${t('Free guides','免费指南')}</a>`);
  if(need==='sheet'&&total)el('next').insertAdjacentHTML('beforeend',`<a class="example" href="/workbook/?lang=${lang}">${t('Try the example','体验示例')}</a>`);
  if(need==='rights')el('next').innerHTML=`<a href="https://technology.nasa.gov/license" rel="noreferrer" class="action">${t('NASA licensing','NASA 许可流程')}</a>`;
  el('next').hidden=!el('next').children.length;
  el('role-name').textContent=other?.[0]||t('Review prompt','评审提示');
  el('guidance').textContent=other?.[1]||t('Which missing result would change your decision? Check whether the public record already answers that question.','哪项缺失的结果会改变你的判断？先核查公开资料能否回答这一问题。');
  el('share').textContent=role?t('Copy role link only','仅复制角色入口链接'):t('Copy public plans link','复制公开方案链接');
  el('share').title=share(lang,role);
  const note=request(need,cap,role,lang);
  el('note').textContent=note;
  el('handoff').hidden=!note;
  if(!note)el('handoff').open=false;
}
window.addEventListener('hashchange',()=>{
  selection.role=audience(location.hash);
  el('role').value=selection.role;
  suggest();
});
document.addEventListener('click',event=>{
  const hit=event.target.closest('a[data-event]');
  if(hit)track(hit.dataset.event);
});
render();
track('plans_view');
