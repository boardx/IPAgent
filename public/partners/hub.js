import {kit,formatPrice} from './kits.js';

const zh=new URLSearchParams(location.search).get('lang')==='zh';
const lang=zh?'zh':'en';
const t=(en,cn)=>zh?cn:en;
const get=id=>document.getElementById(id);
const set=(id,value)=>get(id).textContent=value;
const show=(id,value)=>get(id).hidden=!value;
const anchor=(href,label)=>{
  const a=document.createElement('a');
  a.href=href;
  a.textContent=label;
  return a;
};
const label={
  book:t('Three entries','三项候选'),plans:t('Plans','价目表'),notes:t('Travel calculator','行程计算器'),
  guide:t('Free cases','免费案例')
};
document.documentElement.lang=lang;
document.title=t('Free teaching materials','免费教学资料')+' | IPAgent';
get('home').href='/?lang='+lang;
set('tag',t('Free teaching materials','免费教学资料'));
set('headline',t('Lead a technology review','主持一场技术评审'));
set('description',t('Six activities for the classroom, the workshop or a client meeting. Copy a prompt or print a handout.','六项活动可用于课堂、工作坊或客户会议。复制讨论题，或直接打印讲义。'));
set('privacy',t('No signup. Copying sends nothing. Get permission before posting to a group.','无需注册。复制后不会自动发送。在社群发布前，请先获得许可。'));
get('download').href='/partners/activities-'+lang+'.txt';
set('download',t('Download all six activities (.txt)','下载全部六项活动 (.txt)'));
set('scope',formatPrice(lang));
set('copyText',t('Copy activity','复制活动'));
set('copyLink',t('Copy public link','复制公开链接'));
set('print',t('Print or save PDF','打印或存为 PDF'));
set('credit','BoardX · IPAgent · ipagent.boardx.workers.dev/partners/');
get('print').onclick=()=>window.print();
get('menu').ariaLabel=t('Activities','活动');
const menu=kit('class',lang).menu.map(([id,text],i)=>{
  const a=anchor('#'+id,text);
  const num=document.createElement('span');
  num.textContent='0'+(i+1);
  a.prepend(num);
  return a;
});
get('menu').replaceChildren(...menu);
let version=0;
function render(){
  const {id,card,refs,body,links}=kit(location.hash.slice(1),lang);
  const locale=t('zh','en');
  get('language').href='?lang='+locale+'#'+id;
  get('language').lang=locale;
  get('language').hreflang=locale;
  set('language',t('中文','English'));
  set('type',card.label);
  set('context',card.setup);
  for(const a of menu){
    if(a.hash==='#'+id)a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  }
  get('diagram').src='/art/'+card.art+'.svg';
  set('title',card.title);
  set('question',card.task);
  get('instructions').replaceChildren(...card.steps.map(s=>{
    const item=document.createElement('li');
    item.textContent=s;
    return item;
  }));
  set('outcome',card.outcome);
  set('prompt',id==='bulletin'?t('Try it','动手试一试'):t('Discussion goal','讨论目标'));
  get('sources').replaceChildren(...refs.map((url,i)=>anchor(url,label[card.refs[i]]||'NASA · '+url.split('/').pop())));
  get('options').replaceChildren(anchor(links.guide,label.guide),anchor('/workbook/?lang='+lang,t('Workbook preview','工作表预览')),anchor(links.plans,t('Compare products','比较产品')));
  set('space',id==='bulletin'?'':t('Notes','记录'));
  set('status','');
  show('manual',false);
  version++;
  async function copy(text){
    const attempt=++version;
    show('manual',false);
    try{
      await navigator.clipboard.writeText(text);
      if(attempt===version)set('status',t('Copied. Nothing sent.','已复制，未发送。'));
    }catch{
      if(attempt!==version)return;
      set('status',t('Copy the selected text below.','请手动复制以下选中的内容。'));
      get('manual').value=text;
      get('manual').ariaLabel=t('Text to copy','待复制内容');
      show('manual',true);
      get('manual').select();
    }
  }
  get('copyText').onclick=()=>copy(body);
  get('copyLink').onclick=()=>copy('https://ipagent.boardx.workers.dev/partners/?lang='+lang+'#'+id);
  show('tool',true);
}
window.addEventListener('hashchange',render);
render();
