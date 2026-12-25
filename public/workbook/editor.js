import {example,translate,source,clean,esc,search,validIds,toggle,rubric,clue,fresh,restore,
  labels,outcome,verdict,csv} from './model.js';
import {offline} from './export.js';

const selection='ipa:sheet-shortlist';
function read(storage,id){
  try{return JSON.parse(window[storage].getItem(id))}catch{return null}
}
function save(storage,id,value){
  try{window[storage].setItem(id,JSON.stringify(value));return true}catch{return false}
}
async function catalog(){
  const result=await fetch('/catalog.json',{credentials:'omit',redirect:'error'});
  if(!result.ok)throw Error('catalog');
  const data=await result.json();
  if(!Array.isArray(data.rows)||!validIds(example,data.rows,true))throw Error('catalog');
  return data;
}
function download(content,type,ext){
  const href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');
  a.download='IPAgent-review.'+ext;
  a.href=href;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function frame(container){
  container.replaceChildren();
  const root=document.createElement('div');
  root.className='wb';
  container.append(root);
  return root;
}
function failure(root,t,retry){
  root.innerHTML=`<p role="alert">${t('Unable to load this workbook. Check your connection and access period.','无法载入工作表，请检查网络与访问期限。')}</p>
    <button type="button">${t('Check again','重新检查')}</button>`;
  root.querySelector('button').onclick=retry;
}
function ref(r){
  return `<a href="${source(r.id)}" rel="noopener noreferrer" target="_blank">${esc(r.id)} ↗</a>`;
}
function picker(root,data,lang,preset,lock){
  const t=translate(lang),rows=data.rows;
  const stored=read('localStorage',selection);
  let ids=validIds(preset,rows,true)?preset:validIds(stored,rows)?stored:[];
  const saved=read('localStorage','ipa:saved');
  const bookmarks=Array.isArray(saved)?rows.filter(r=>saved.includes(r.id)):[];
  root.innerHTML=`<h2>${t('Choose three catalog entries','选择三项目录技术')}</h2>
    <p class="wb-muted">${rows.length} ${t('entries · Snapshot','项技术 · 快照日期')} ${esc(data.checked.slice(0,10))} · ${t('Search stays in your browser. Shortlist IDs are saved on this device.','搜索仅在浏览器中进行。候选编号保存在本机。')}</p>
    <div class="wb-split"><div>
      <label>${t('Search by topic or NASA ID','按主题或 NASA 编号检索')}
        <input type="search" maxlength="100" autocomplete="off" placeholder="${t('Fiber optics, battery, TOP2-197…','光纤、电池、TOP2-197…')}"></label>
      ${bookmarks.length?`<label class="wb-line"><input type="checkbox" data-saved>${t('Only my saved entries','仅查看已收藏项')} (${bookmarks.length})</label>`:''}
      <div class="wb-results" aria-live="polite"></div>
    </div><section class="wb-choice">
      <h3 aria-live="polite"></h3><div class="wb-tray"></div><p class="wb-muted wb-memory"></p>
      ${lock?`<label class="wb-line"><input type="checkbox" data-final>${t('Use these three entries for this order. I understand I cannot replace them after confirmation.','确认本订单使用这三项，提交后不可更换。')}</label>
        <button type="button" class="wb-primary" data-lock disabled>${t('Confirm and create workbook','确认并生成工作表')}</button>`:
        `<p>${t('The free example uses fixed entries. A one-time US$49 order opens your own workbook for 7 days. Review and confirm your three entries after payment.','免费示例使用固定条目。一次性支付 49 美元，可在七天内使用自选工作表，付款后再核对并锁定三项。')}</p>
        <a class="wb-primary" href="/research?plan=sheet7_v1&amp;lang=${lang}">${t('Review the $49 plan','查看 49 美元方案')}</a>`}
      </section></div>`;
  const $=s=>root.querySelector(s);
  const results=$('.wb-results'),tray=$('.wb-tray'),query=$('[type=search]'),only=$('[data-saved]'),agree=$('[data-final]'),confirm=$('[data-lock]');
  let busy=false,limit=8;
  function display(){
    const list=search(only?.checked?bookmarks:rows,query.value,lang);
    results.innerHTML=list.slice(0,limit).map(r=>{
      const added=ids.includes(r.id);
      return `<div class="wb-result"><div><span>${ref(r)} · ${esc(r.center)}</span><p>${esc(clean(r.title))}</p></div>
        <button type="button" data-id="${esc(r.id)}" aria-label="${t('Select','选择')} ${esc(r.id)}" aria-pressed="${added}"
          ${!added&&ids.length===3?'disabled':''}>${added?t('Remove','移除'):t('Add','添加')}</button></div>`;
    }).join('')||`<p>${t('No matches. Try a shorter term or an exact catalog ID.','未找到匹配项，换用更短的检索词或完整目录编号。')}</p>`;
    if(list.length>limit)results.innerHTML+=`<button type="button" data-more>${t('Show more','查看更多')}</button>`;
  }
  function refresh(){
    $('.wb-memory').textContent=save('localStorage',selection,ids)?'':t('Storage blocked. Keep these IDs for checkout.','存储受限，请记录编号以便在结账后使用。');
    $('h3').textContent=t('Your shortlist','候选清单')+' · '+ids.length+' / 3';
    tray.innerHTML=ids.map(id=>{
      const r=rows.find(item=>item.id===id);
      return `<div class="wb-result"><div>${ref(r)}<p>${esc(clean(r.title))}</p></div>
        <button type="button" data-id="${esc(id)}" aria-label="${t('Remove','移除')} ${esc(id)}">×</button></div>`;
    }).join('')||`<p>${t('Add a candidate from the catalog.','从目录中添加候选技术。')}</p>`;
    if(agree){
      agree.checked=false;
      agree.disabled=ids.length!==3;
      confirm.disabled=true;
    }
    display();
  }
  query.oninput=()=>{limit=8;display()};
  if(only)only.onchange=query.oninput;
  root.onclick=e=>{
    if(busy)return;
    const id=e.target.dataset.id;
    if(id){
      const before=results.scrollTop;
      ids=toggle(ids,id,rows);
      refresh();
      results.scrollTop=before;
      const button=[...results.querySelectorAll('button')].find(b=>b.dataset.id===id);
      (button||query).focus({preventScroll:true});
    }
    if(e.target.hasAttribute('data-more')){
      const next=limit;
      limit+=12;
      display();
      results.querySelectorAll('button')[next]?.focus();
    }
  };
  if(agree){
    agree.onchange=()=>confirm.disabled=!agree.checked||ids.length!==3;
    confirm.onclick=async()=>{
      if(busy||!agree.checked||!validIds(ids,rows,true))return;
      busy=true;
      confirm.disabled=true;
      confirm.textContent=t('Checking selection…','正在核对…');
      await lock([...ids]);
    };
  }
  refresh();
}

function editor(root,data,lang,sample){
  const t=translate(lang),rules=rubric(lang),{items}=data;
  const draft='ipa:wb:v1:'+(sample?'demo':data.orderId);
  const state=restore(read('sessionStorage',draft));
  const cue=(r,rule)=>clue(r.summary,rule.cues);
  root.innerHTML=`<div class="wb-editor">
    <div class="wb-head"><div><h2>${sample?t('Fiber optic sensing','光纤传感'):t('Evidence comparison','证据对比')}</h2>
      <p class="wb-muted">${t('NASA snapshot','NASA 快照')} ${esc(data.checked.slice(0,10))} · ${t('Catalog IDs link to English sources.','点击目录编号可查看英文来源。')}</p></div>
      <div class="wb-controls"><button type="button" data-export="html">${t('Offline HTML','离线 HTML')}</button>
      <button type="button" data-export="csv">CSV</button><button type="button" data-export="pdf">${t('Print / PDF','打印 / PDF')}</button></div></div>
    <p data-save class="wb-muted" role="status"></p>
    <section class="wb-priorities">
      <h3>${t('01  Set priorities','01  设定优先级')}</h3>
      <p>${t('Higher weights give a question more influence. Write a target to guide your own rating.','权重越高，问题对评分的影响越大。填写目标，作为自己评分的依据。')}</p>
      <div class="wb-grid">${rules.map((rule,j)=>`<div>
        <label class="wb-weight">${rule.name}<select data-weight="${j}" aria-label="${rule.name} ${t('weight','权重')}">
          ${[1,2,3,4,5].map(w=>`<option value="${w}" ${state.weights[j]===w?'selected':''}>× ${w}</option>`).join('')}</select></label>
        <input data-target="${j}" maxlength="90" value="${esc(state.targets[j])}" aria-label="${rule.name} ${t('target','目标')}" placeholder="${rule.hint}"></div>`).join('')}</div>
    </section>
    <section><h3>${t('02  Rate the evidence','02  评估公开证据')}</h3>
      <p>${t('Scan the suggested sentences, then check the source. Keywords can miss context. Choose 0 for a gap, 1 for partial evidence or 2 for direct support. Leave unreviewed items unrated.','先看关键词匹配的句子，再核对来源。关键词可能遗漏语境。证据缺失选 0，部分支持选 1，直接支持选 2。未核对的项目请保留为未评估。')}</p>
      <div class="wb-grid">${items.map((r,i)=>`<article>
        <div class="wb-card"><p class="wb-code">${ref(r)} · ${esc(r.center)}</p><h4 lang="en">${esc(clean(r.title))}</h4>
          <details><summary>${t('Read full abstract','展开英文摘要')}</summary><p lang="en">${esc(clean(r.summary))}</p></details>
        </div>
        ${rules.map((rule,j)=>`<div class="wb-row">
          <label>${rule.name}<select data-rate="${i}-${j}" aria-label="${esc(r.id)} ${rule.name}">
          ${[null,0,1,2].map(n=>`<option value="${n??''}" ${state.scores[i][j]===n?'selected':''}>${labels(lang)[n??3]}</option>`).join('')}</select></label>
          <p>${esc(cue(r,rule)||t('No matching sentence. Check the full source before scoring.','未匹配到句子，请先查看完整来源再评分。'))}</p></div>`).join('')}
        <label class="wb-memo">${t('Review notes','评审备注')}
          <textarea data-note="${i}" maxlength="600" rows="2" placeholder="${t('Record a source or an open question','记录来源或未解决问题')}">${esc(state.notes[i])}</textarea></label>
      </article>`).join('')}</div>
    </section>
    <section><h3>${t('03  Decide what to ask next','03  确定优先追问的问题')}</h3>
      <p>${t('Scores measure your assessment of evidence coverage. Each rating is multiplied by its weight, then the sum is divided by twice the total weight. Start with the largest weighted gap.','评分衡量你对证据覆盖程度的判断。各项分数乘以权重并求和，再除以权重总和的两倍。先追问加权缺口最大的问题。')}</p>
      <div class="wb-grid wb-outcomes"></div><p class="wb-conclusion" aria-live="polite"></p>
    </section>
    <p class="wb-muted">${t('Catalog IDs identify technology entries. No performance verification, patent license or legal advice is included. Export before closing this tab. Avoid confidential notes.','目录编号用于标识技术条目。不含性能验证、专利许可或法律意见。关闭标签页前请导出，不要填写机密内容。')}</p>
    </div>`;
  const $=s=>root.querySelector(s);
  const printable=[...root.querySelectorAll('select,input,textarea')].map(field=>{
    const span=document.createElement('span');
    span.className='wb-print';
    span.setAttribute('aria-hidden','true');
    field.after(span);
    return ()=>{span.textContent=field.selectedOptions?.[0]?.textContent??field.value};
  });
  function update(){
    for(const sync of printable)sync();
    $('[data-save]').textContent=save('sessionStorage',draft,state)
      ?t('Ratings and notes stay in this tab. Files include your notes.','评分和备注仅保存在当前标签页中，导出文件含备注。')
      :t('Browser storage unavailable. Export now to keep edits.','无法使用浏览器存储，请导出以保留修改。');
    $('.wb-outcomes').innerHTML=items.map((r,i)=>{
      const {score,ask}=outcome(r,i,state,lang);
      return `<div><p class="wb-code">${esc(r.id)}</p><strong>${score}</strong><p>${esc(ask)}</p></div>`;
    }).join('');
    $('.wb-conclusion').textContent=verdict(items,state,lang);
  }
  root.oninput=e=>{
    const d=e.target.dataset,v=e.target.value;
    if(d.rate){
      const [i,j]=d.rate.split('-');
      state.scores[i][j]=v===''?null:Number(v);
    }else if(d.weight)state.weights[d.weight]=Number(v);
    else if(d.note)state.notes[d.note]=v;
    else if(d.target)state.targets[d.target]=v;
    else return;
    update();
  };
  root.onclick=e=>{
    const format=e.target.dataset.export;
    if(format==='csv')download(csv(data,state,lang),'text/csv','csv');
    if(format==='html')download(offline(data,state,lang,sample),'text/html','html');
    if(format==='pdf')window.print();
  };
  update();
}

export async function demo(container,lang,ids){
  const t=translate(lang),root=frame(container);
  root.innerHTML=`<p class="wb-code">IPAgent / ${t('Comparison workbook','技术对比工作表')}</p>
    <h1>${t('Compare three technologies','对比三项技术')}<b>.</b></h1>
    <p class="wb-lede">${t('Which public claims can guide a decision? Try three fiber optic sensing entries for free, or choose your own for US$49.','哪些公开信息能支持技术决策？免费试用三项光纤传感案例，或花 49 美元自选三项。')}</p>
    <div class="wb-switch"><button type="button">${t('Free example','免费实例')}</button>
    <button type="button">${t('Choose my three','自选三项')}</button>
    <a href="/research?plan=sheet7_v1&amp;lang=${lang}">${t('Workbook details · $49','工作表详情 · 49 美元')}</a></div>
    <div data-sample></div><div data-select></div>`;
  const sample=root.querySelector('[data-sample]'),choose=root.querySelector('[data-select]');
  const buttons=root.querySelectorAll('.wb-switch button');
  try{
    const data=await catalog(),preset=ids?.split(',');
    const initial=validIds(preset,data.rows,true);
    function show(index){
      sample.hidden=index!==0;
      choose.hidden=index!==1;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
      const next=new URL(location.href);
      next.searchParams.delete('ids');
      next.hash=index===1?'choose':'sample';
      history.replaceState(null,'',next);
      document.querySelector('#wb-lang').hash=next.hash;
    }
    picker(choose,data,lang,preset);
    editor(sample,{items:example.map(id=>data.rows.find(r=>r.id===id)),checked:data.checked},lang,true);
    buttons.forEach((b,i)=>b.onclick=()=>show(i));
    show(initial||location.hash==='#choose'?1:0);
  }catch{failure(root,t,()=>demo(container,lang,ids))}
}

export async function sheetRequest(key,ids,send=fetch){
  const response=await send('/api/sheet',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
    referrerPolicy:'no-referrer',headers:{'content-type':'application/json'},body:JSON.stringify({key,ids})});
  if(!response.ok)throw Error('sheet');
  return response.json();
}
export async function mountSheet(container,{key,lang}){
  if(!document.querySelector('link[href="/workbook/workbook.css"]')){
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href='/workbook/workbook.css';
    document.head.append(style);
  }
  const root=frame(container),t=translate(lang);
  async function load(ids){
    try{
      const data=await sheetRequest(key,ids);
      if(!root.isConnected)return;
      if(data.unselected)picker(root,await catalog(),lang,null,load);
      else editor(root,data,lang,false);
    }catch{
      // A failed lock response may conceal a committed order. Re-read first.
      failure(root,t,()=>load());
    }
  }
  await load();
}
