// Teaching observations in tenths. Each row is one matched crossing.
// Last two columns are alternative patch force scenarios, not patent data.
const examples=[
  [688,655,79,80,77],[681,651,76,79,75],[686,652,78,81,78],[683,650,77,79,76],[684,653,80,82,79],
  [687,656,79,81,78],[682,649,78,79,76],[685,654,76,78,75],[680,648,78,80,77],[684,652,79,81,79]
]
export function trialRows(pass=false){
  return examples.map(([a,b,c,d,e])=>[a,b,c,pass?e:d].map(x=>(x/10).toFixed(1)))
}

// Sum exact hundredths across ten runs. The means are then in thousandths.
// A displayed improvement of 2.999 must never qualify as 3.
function hundredths(raw){
  if(typeof raw!=='string'||raw.length>24)return null
  const value=raw.trim()
  if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(value))return null
  const [whole,part='']=value.split('.')
  const n=Number(whole)*100+Number(part.padEnd(2,'0'))
  return n<=20000?n:null
}
export function trialResult(rows){
  if(!Array.isArray(rows)||rows.length!==10)return {state:'invalid'}
  const means=[0,0,0,0]
  for(let r=0;r<10;r++){
    if(!Array.isArray(rows[r])||rows[r].length!==4)return {state:'invalid',row:r+1}
    for(let c=0;c<4;c++){
      const value=hundredths(rows[r][c])
      if(value===null)return {state:'invalid',row:r+1,column:c+1}
      means[c]+=value
    }
  }
  const drop=means[0]-means[1],rise=means[3]-means[2]
  return {state:drop>=3000&&rise<=0?'pass':'hold',drop:drop/1000,rise:rise/1000,means:means.map(n=>n/1000)}
}

export function trialPaste(text){
  if(typeof text!=='string'||text.length>1024)return null
  const rows=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n').map(line=>line.split('\t').map(s=>s.trim()))
  return trialResult(rows).state==='invalid'?null:rows
}

const translate=lang=>(zh,en)=>lang==='zh'?zh:en
const display=n=>n.toFixed(3).replace(/0{1,2}$/,'')
const signed=n=>(n>0?'+':'')+display(n)
function resultMarkup(result,t){
  if(result.state==='invalid')return '<b>'+t('请检查数据','Check the readings')+'</b><p>'+
    t(`第 ${result.row} 行第 ${result.column} 列需要 0–200 的数值，最多两位小数。全部 40 项填好后再判断。`,
      `Row ${result.row}, column ${result.column} needs a number from 0 to 200 with up to two decimal places. Complete all 40 values to compare.`)+'</p>'
  const {means:[a,b,c,d],drop,rise}=result
  const metric=(name,value,change,unit,ok)=>`<div class="trial-metric">
    <span>${name}</span><strong>${value} ${unit}</strong>
    <small>${change} ${unit} · ${ok?t('达到目标','Met'):t('未达到目标','Missed')}</small></div>`
  const pass=result.state==='pass'
  const why=pass?t('两项目标均达到。下一步复测贴片老化后的效果。','Both targets met. Retest after the adhesive ages.'):
    (drop<3?t('降噪不足 3 dB(A)。','Noise reduction falls short of 3 dB(A). '):'')+
    (rise>0?t('平均拉力增加。','Average pulling force increased. '):'')+
    t('核对载荷、速度和轮组后复测。','Check load, speed and wheel assembly before repeating.')
  return `<div class="trial-metrics">
    ${metric(t('平均峰值下降量','Drop in mean peak level'),display(drop),display(a)+' → '+display(b),'dB(A)',drop>=3)}
    ${metric(t('平均拉力变化量','Change in mean pull'),signed(rise),display(c)+' → '+display(d),'N',rise<=0)}
  </div><b>${pass?t('通过本轮初筛','Meets both targets'):t('暂停，复核方案','Hold for review')}</b><p>${why}</p>`
}

export function trialMarkup(lang='en'){
  const t=translate(lang)
  const rows=trialRows(),result=trialResult(rows)
  return `<section id="trial" data-lang="${lang==='zh'?'zh':'en'}" aria-labelledby="trial-title">
  <h2 id="trial-title">${t('降噪达标，贴片就值得保留吗？','Is a quieter suitcase enough to keep the patch?')}</h2>
  <p>${t('原轮和轮架不变，仅在箱壳内侧加阻尼片。对照箱和贴片箱各重 15 kg，以 1 m/s 通过同一段砖缝，各测 10 次。在 1 m 处记录峰值声级，同时记录拉力。','Keep the wheels and mounts unchanged. Add a damping patch inside one shell. Roll each 15 kg case over the same tile joints 10 times at 1 m/s. Record peak level at 1 m and pulling force for each crossing.')}</p>
  <div class="trial-controls" hidden>
    <button type="button" id="trial-hold">${t('例一 · 拉力上升','Example 1 · More pull')}</button>
    <button type="button" id="trial-pass">${t('例二 · 拉力下降','Example 2 · Less pull')}</button>
    <button type="button" id="trial-clear">${t('清空数据','Clear readings')}</button>
  </div>
  <div class="trial-grid"><div>
    <table aria-label="${t('十组配对数据','Ten paired crossings')}">
      <thead><tr><th rowspan="2" scope="col">#</th><th colspan="2" scope="colgroup">${t('峰值','Peak')} · dB(A)</th><th colspan="2" scope="colgroup">${t('拉力','Pull')} · N</th></tr>
      <tr>${`<th scope="col">${t('对照','Control')}</th><th scope="col">${t('贴片','Patch')}</th>`.repeat(2)}</tr></thead>
      <tbody>${rows.map((row,i)=>`<tr><th scope="row">${i+1}</th>${row.map(n=>'<td>'+n+'</td>').join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="trial-edit" hidden>${t('点击表格修改，或粘贴无表头的 10 行 4 列制表符数据。限 0–200，最多两位小数。切换示例会替换表内数据。仅本页计算。','Edit a cell or paste ten rows of four tab-separated numbers, without headers. Use 0–200 and up to two decimal places. Examples replace all readings. Calculations stay on this page.')}</p>
  </div><div>
    <div id="trial-result" data-state="${result.state}" role="status" aria-atomic="true">${resultMarkup(result,t)}</div>
    <p><b>${t('取舍规则','Decision rule')}</b> · ${t('对照减贴片，平均峰值至少下降 3 dB(A)。贴片减对照，平均拉力变化不大于 0 N。','Mean peak level must drop by at least 3 dB(A) (control minus patch). Mean pull must change by at most 0 N (patch minus control).')}</p>
    <p class="trial-note">${t('示例数据为教学假设，未使用实测值或专利测量值。各列取算术平均，声级不作声能平均。结果仅供初筛。若差值在测量波动内，或条件不一致，请重测。','The examples use invented readings, independent of lab or patent data. Each column uses an arithmetic mean, without sound energy averaging. This is a preliminary screen. Repeat if conditions differ or changes fall within measurement variability.')}</p>
  </div></div>
</section>`
}

export function bindTrial(root){
  if(!root||root.querySelector('input'))return
  const t=translate(root.dataset.lang),output=root.querySelector('#trial-result')
  const names=t(['对照峰值 dB(A)','贴片峰值 dB(A)','对照拉力 N','贴片拉力 N'],
    ['Control peak dB(A)','Patch peak dB(A)','Control pull N','Patch pull N'])
  const fields=Array.from(root.querySelectorAll('tbody tr'),(row,r)=>
    Array.from(row.querySelectorAll('td'),(cell,c)=>{
      const box=document.createElement('input')
      box.type='text';box.inputMode='decimal';box.autocomplete='off';box.spellcheck=false
      box.setAttribute('aria-label',t(`第 ${r+1} 次`,`Run ${r+1}`)+' · '+names[c])
      box.value=cell.textContent
      cell.replaceChildren(box)
      return box
    }))
  function update(){
    const result=trialResult(fields.map(row=>row.map(box=>box.value)))
    for(const box of fields.flat())box.removeAttribute('aria-invalid')
    if(result.state==='invalid')fields[result.row-1][result.column-1].setAttribute('aria-invalid','true')
    output.dataset.state=result.state
    output.innerHTML=resultMarkup(result,t)
  }
  function replace(rows){
    fields.forEach((row,i)=>row.forEach((box,j)=>{box.value=rows?rows[i][j]:''}))
    update()
  }
  root.querySelector('tbody').addEventListener('input',update)
  root.querySelector('tbody').addEventListener('paste',event=>{
    const text=event.clipboardData?.getData('text/plain')
    if(!text||!/[\t\r\n]/.test(text))return
    event.preventDefault()
    const rows=trialPaste(text)
    if(rows)replace(rows)
    else{
      output.dataset.state='invalid'
      output.textContent=t('粘贴失败，表内数据未改动。请粘贴 10 行 4 列数字，用制表符分隔，无表头和单位。','Paste rejected. The table is unchanged. Paste ten rows of four tab-separated numbers without headers or units.')
    }
  })
  root.querySelector('#trial-hold').onclick=()=>replace(trialRows())
  root.querySelector('#trial-pass').onclick=()=>replace(trialRows(true))
  root.querySelector('#trial-clear').onclick=()=>{replace(null);fields[0][0].focus()}
  for(const el of root.querySelectorAll('.trial-controls,.trial-edit'))el.hidden=false
}
