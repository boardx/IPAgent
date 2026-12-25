import {compute} from './compute.js';
const get=id=>document.getElementById(id);
const lang=document.documentElement.lang;
const label=(en,zh)=>lang==='zh'?zh:en;
const requested=new URLSearchParams(location.search).get('lang');
const events=new Set();
function count(event){
  if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||events.has(event))return;
  events.add(event);
  fetch('/api/event',{method:'POST',credentials:'omit',keepalive:true,redirect:'error',
    referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({event})}).catch(()=>{});
}

function filter(){
  const entries=[...document.querySelectorAll('.entry')];
  const chips=[...document.querySelectorAll('[data-filter]')];
  const query=get('query');
  let group='';
  function show(){
    chips.forEach(chip=>chip.setAttribute('aria-pressed',String(chip.dataset.filter===group)));
    const terms=query.value.trim().toLowerCase().split(/\s+/);
    let found=0;
    for(const row of entries){
      const tags=row.dataset.tags.toLowerCase();
      row.hidden=Boolean(group && row.dataset.group!==group)||!terms.every(word=>tags.includes(word));
      if(!row.hidden)found++;
    }
    get('hits').textContent=found?label(found+' of '+entries.length+' guides','共 '+entries.length+' 例，匹配 '+found+' 例'):label('No matches. Try one keyword or clear the filters.','没有匹配项，可尝试单个关键词或清除筛选。');
    get('clear').hidden=!group&&!query.value;
  }
  chips.forEach(chip=>chip.addEventListener('click',()=>{group=chip.dataset.filter;show()}));
  query.addEventListener('input',show);
  get('clear').addEventListener('click',()=>{group='';query.value='';show();query.focus()});
  get('filters').hidden=false;
  show();
}

function calculator() {
  const output=get('answer');
  const fields=[...get('numbers').querySelectorAll('input')];
  const fmt=new Intl.NumberFormat(lang,{maximumSignificantDigits:6});
  function render(){
    const values=fields.map(input=>input.validity.valid?input.valueAsNumber:null);
    const answer=compute(get('numbers').dataset.rule,values);
    output.textContent=answer===null?
      label('Check the values and their order.','请检查输入范围与先后关系。'):fmt.format(answer)+' '+output.dataset.unit;
    return answer;
  }
  fields.forEach(input=>{
    input.readOnly=false;
    input.addEventListener('input',()=>{if(render()!==null)count('guide_calc')});
  });
  get('reset').hidden=false;
  get('reset').addEventListener('click',()=>{
    fields.forEach(input=>{input.value=input.defaultValue});
    render();
  });
  get('copy').addEventListener('click',async()=>{
    const url=document.querySelector('link[rel=canonical]').href;
    try{
      await navigator.clipboard.writeText(url);
      count('guide_share');
      get('message').textContent=label('Guide link copied. Your numbers stay here.','已复制链接，未包含你的输入。');
    }catch{get('message').textContent=url}
  });
  get('print').addEventListener('click',()=>window.print());
  get('workbook').addEventListener('click',()=>count('guide_workbook'));
  get('tools').hidden=false;
  render();
}
if(requested===get('alternate').hreflang)location.replace(get('alternate').href);
else if(get('filters'))filter();
else calculator();
