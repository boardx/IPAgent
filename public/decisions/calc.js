// The two-field examples run on this page only. The fixed scope links never use
// input values or accept checkout terms. Static content remains useful offline.
export function outcome(a,b,positiveOnly=false){
 const difference=(Math.round(a*100)-Math.round(b*100))/100
 return positiveOnly?Math.max(0,difference):difference
}

if(typeof document!=='undefined'){
 const zh=document.documentElement.lang==='zh-CN'
 for(const box of document.querySelectorAll('.math')){
  const [a,b]=box.querySelectorAll('input')
  const answer=box.querySelector('output')
  function recalculate(){
   if(!a.validity.valid||!b.validity.valid){
    answer.textContent=zh?'请按范围填写两个数值。':'Enter both values within range.'
    return
   }
   answer.textContent=outcome(a.valueAsNumber,b.valueAsNumber,box.dataset.floor==='zero')+box.dataset.unit
  }
  for(const input of [a,b]){
   input.disabled=false
   input.addEventListener('input',recalculate)
  }
  const reset=box.querySelector('button')
  reset.hidden=false
  reset.onclick=()=>{a.value=a.defaultValue;b.value=b.defaultValue;recalculate()}
  recalculate()
 }
 // Retain only the public selection when changing language.
 const switcher=document.querySelector('#language')
 const radios=Array.from(document.querySelectorAll('input[name=constraint]'))
 const initial=radios.find(r=>r.value===location.hash.slice(1))
 if(initial)initial.checked=true
 const sync=()=>{switcher.hash=radios.find(r=>r.checked).value}
 radios.forEach(r=>r.addEventListener('change',sync))
 sync()
}
