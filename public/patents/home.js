import {cases} from './cases.js';
import {prepare,searchURL} from './search.js';
import {scopeFor,showScope} from './scope.js';

const $=id=>document.getElementById(id);
const lang=new URLSearchParams(location.search).get('lang');
const ix=(lang==='zh'||(lang!=='en'&&navigator.language.startsWith('zh')))?0:1;
const locale=ix?'en':'zh',t=(zh,en)=>ix?en:zh;
const names={luggage:['行李箱减振','Luggage vibration'],cup:['随行杯防漏','Spill control'],solar:['光伏板除尘','Solar panel cleaning']};
if(ix){
  document.documentElement.lang='en';
  document.title='IPAgent · Patent research and filing preparation';
  document.querySelectorAll('[data-en]').forEach(n=>{n.textContent=n.dataset.en});
  $('problem').placeholder='How do I quiet a suitcase wheel?';
  $('language').href='/?lang=zh';
  $('daily').href='/daily/';
}
for(const a of document.querySelectorAll('a[href^="/"]')){
  if(a.id==='public-report'){a.href=t('/project/sample/zh/','/project/sample/');continue}
  if(a.dataset.industry){a.href='/decisions/'+t('zh/','')+a.dataset.industry+'/';continue}
  if(a.id!=='language'&&a.id!=='daily'){
    const u=new URL(a.href);u.searchParams.set('lang',locale);a.href=u.href;
  }
}
function event(name){
  if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.doNotTrack==='1')return;
  fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:name}),keepalive:true,credentials:'omit'}).catch(()=>{});
}
function showCase(c){
  for(const tab of $('tabs').children)tab.setAttribute('aria-pressed',String(c.id===tab.dataset.case));
  $('question').textContent=c.question[ix];
  $('article').href='/cases/'+t('zh/','')+c.id+'/';
  // Only curated records from the static module reach this markup.
  $('cards').innerHTML=c.records.map((r,i)=>`<article>
    <div class="citation"><span>0${i+1}</span><a href="${r.url}" target="_blank" rel="noreferrer">${r.id} ↗</a></div>
    <p class="locator">${r.locator[ix]}</p><p class="mechanism">${r.mechanism[ix]}</p>
    <div class="gap"><b>${t('待验证','Verify')}</b><p>${r.gap[ix]}</p></div>
  </article>`).join('');
  $('trial').innerHTML=`<div><b>${t('建议的对照实验','Proposed comparison test')}</b><p>${c.experiment[ix]}</p></div>
    <a href="/evidence/?lang=${locale}&amp;case=${c.id}">${t('打开这三篇的对比表 →','Open comparison →')}</a>`;
}
for(const c of cases){
  for(const target of ['examples','tabs']){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=names[c.id][ix];b.dataset.case=c.id;
    b.addEventListener('click',()=>{
      if(target==='tabs'){showCase(c);return}
      $('problem').value=c.keywords[ix];run(c);
    });
    $(target).append(b);
  }
}
const selected=cases.find(c=>c.id===new URLSearchParams(location.search).get('case'));
showCase(selected||cases[0]);
if(selected){$('problem').value=selected.keywords[ix];run(selected)}
function clearResults(){
  $('results').hidden=true;
  $('review-match').hidden=true;
  $('review-match').removeAttribute('href');
  $('source-match').replaceChildren();
  $('source-match').hidden=true;
  delete $('source-match').dataset.mode;
  $('terms').value='';$('status').textContent='';
  $('switch').onclick=null;
}
function run(example){
  const p=prepare($('problem').value,cases);
  if(!p)return;
  const match=scopeFor($('problem').value,p);
  const c=example||cases.find(x=>x.id===match.topic?.id);
  $('terms').value=p.term;
  $('status').textContent='';
  $('switch').hidden=!p.narrow||p.term===p.narrow;
  $('switch').onclick=()=>{
    $('terms').value=$('terms').value===p.term?p.narrow:p.term;
    $('status').textContent='';
  };
  $('results').hidden=false;
  const panel=$('source-match');
  panel.dataset.mode=match.mode;
  panel.innerHTML=showScope(match,locale);
  panel.hidden=false;
  if(c)showCase(c);
  const industry=match.mode!=='kind'&&['battery','torque'].includes(match.topic?.id)?match.topic.id:null;
  const link=$('review-match');
  link.hidden=!industry;
  if(industry){
    link.href='/decisions/'+t('zh/','')+industry+'/';
    link.textContent=industry==='battery'?t('试算电芯超声检测方案 →','Review ultrasonic battery inspection →'):t('试算关节扭矩传感方案 →','Review robot joint torque sensing →');
  }
  else link.removeAttribute('href');
  $('result-heading').focus({preventScroll:true});
  $('results').scrollIntoView({block:'start'});
  if(!example)event('ip_query');
}
$('search').onsubmit=e=>{e.preventDefault();run()};
$('problem').oninput=clearResults;
$('terms').oninput=()=>{$('status').textContent=''};
$('open').onclick=()=>{
  const url=searchURL($('terms').value);
  if(!url){$('terms').focus();return}
  window.open(url,'_blank','noopener,noreferrer');
  event('ip_source');
};
$('copy').onclick=async()=>{
  if(!$('terms').value.trim())return $('terms').focus();
  try{await navigator.clipboard.writeText($('terms').value);$('status').textContent=t('检索式已复制。','Search copied.')}
  catch{$('terms').select();$('status').textContent=t('请手动复制所选文字。','Copy the selected text manually.')}
};
$('reset').onclick=()=>{clearResults();$('problem').value='';$('problem').focus()};
