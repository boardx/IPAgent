// Arithmetic for the editable, hypothetical examples. Never run source text.
// Avoid adding a strip, or reporting a negative margin, from decimal roundoff.
const nearZero=(value,scale)=>Math.abs(value)<=4*Number.EPSILON*scale?0:value;
function stripCount(width,swath,overlap){
  if(overlap>=100||swath<=0)return null;
  const extra=Math.max(0,width-swath)*100/(swath*(100-overlap));
  if(!Number.isSafeInteger(Math.ceil(extra)+1))return null;
  const whole=Math.round(extra);
  return 1+Math.ceil(nearZero(extra-whole,extra)===0?whole:extra);
}
const rules = {
  'rfid-audit': (total,seen,minutes)=>seen<=total?(total-seen)*minutes:null,
  'print-intervention': (end,alarm,jobs)=>alarm<=end?(end-alarm)*jobs:null,
  'cure-window': (minutes,samples)=>samples>=2?60*minutes/(samples-1):null,
  'vibration-drift': (base,peak)=>100*Math.abs(peak-base)/base,
  'folded-boom': (length,drum,margin)=>length/(drum+margin),
  'board-cooling': (rise,watts)=>rise/watts,
  'glare-detail': (pixels,width,detail)=>detail<=width?pixels*detail/width:null,
  'aerogel-wrap': (area,weight,overlap)=>overlap<=100?area*weight*(1+overlap/100)/1000:null,
  'solar-yield': (input,accepted,cost)=>accepted<=input?cost*input/accepted:null,
  'fiber-storage': (points,hz,hours)=>points*hz*hours*3600*4/1e9,
  'dust-recovery': (clean,dirty,after)=>clean>dirty?100*(after-dirty)/(clean-dirty):null,
  'printed-humidity': (up,down,span)=>100*Math.abs(up-down)/span,
  'field-kits': (groups,slots,spares)=>Math.ceil(groups/slots)+spares,
  'coating-control': (blank,treated,area)=>(blank-treated)/area,
  'lidar-overlap': stripCount,
  'assembly-time': (units,robots,minutes)=>Math.ceil(units/robots)*minutes,
  'sound-pressure': (reference,lined)=>20*Math.log10(reference/lined),
  'joint-clearance': (limit,fixture,part)=>nearZero(limit-fixture-part,limit+fixture+part),
  'feedstock-return': (mass,recovered,usable)=>recovered<=100&&usable<=100?mass*(1-recovered*usable/10000):null,
  'alert-review': (alarms,duplicates,minutes)=>duplicates<=alarms?(alarms-duplicates)*minutes/60:null
};
const kinds={
  'rfid-audit':'izn','print-intervention':'pnz','cure-window':'pi','vibration-drift':'pp',
  'folded-boom':'ppn','board-cooling':'pp','glare-detail':'ipp','aerogel-wrap':'pp%',
  'solar-yield':'iip','fiber-storage':'ipp','dust-recovery':'pnn','printed-humidity':'nnp',
  'field-kits':'iiz','coating-control':'nnp','lidar-overlap':'pp%','assembly-time':'iip',
  'sound-pressure':'pp','joint-clearance':'pnn','feedstock-return':'p%%','alert-review':'izp'
};
export function parameterKind(slug,index){return kinds[slug][index]}
export function compute(slug,values) {
  if(!Object.hasOwn(rules,slug)||!Array.isArray(values)||values.length!==rules[slug].length)return null;
  for(let i=0;i<values.length;i++){
    const v=values[i],kind=parameterKind(slug,i);
    if(!Number.isFinite(v)||v<0||v>1e9)return null;
    if('iz'.includes(kind)&&!Number.isInteger(v))return null;
    if((kind==='i'&&v<1)||(kind==='p'&&v<1e-6)||(kind==='%'&&v>100))return null;
  }
  const result=rules[slug](...values);
  return Number.isFinite(result)?result:null;
}
