import {publication} from '../evidence/model.js'

// Concept groups expand technical terms, never grant or relevance conclusions.
// English word boundaries prevent accidental matches such as "dust" in "industrial".
const groups=[
 [/行李箱?|旅行箱|拉杆箱|\b(?:luggage|baggage|suitcases?|trolleys?)\b/i,'luggage','suitcase'],
 [/轮子|脚轮|滚轮|万向轮|车轮|箱轮|\b(?:wheels?|castors?|casters?|rollers?)\b/i,'wheel','caster'],
 [/避震|减震|减振|吸震|防震|缓冲|振动|震动|\b(?:damping|dampers?|vibrations?|suspension|shock absor\w*)\b/i,'damping','shock absorption','suspension'],
 [/安静|噪声|噪音|降噪|静音|\b(?:noises?|noisy|quiet(?:er|ly)?|silent)\b/i,'noise','sound attenuation'],
 [/杯|饮水瓶|水壶|水瓶|\b(?:cups?|tumblers?|mugs?|bottles?|drinkware)\b/i,'drinking cup','beverage container'],
 [/杯盖|瓶盖|盖子|\b(?:lids?|caps?|covers?)\b/i,'lid','closure'],
 [/漏水|漏液|防漏|防溢|密封|洒出|泼洒|防洒|侧漏|\b(?:leak\w*|spill\w*|seal(?:ing|ed|s)?)\b/i,'leak','spill','seal'],
 [/清洗|清洁|除尘|积灰|灰尘|\b(?:dust|cleaning|soiling)\b/i,'cleaning','dust removal'],
 [/太阳能|光伏板?|光电板|\b(?:photovoltaic|solar (?:cells?|panels?|modules?))\b/i,'photovoltaic','solar panel'],
 [/无水|干式|\b(?:waterless|dry cleaning)\b/i,'waterless','dry'],
 [/静电|\belectrostat\w*/i,'electrostatic','electrodynamic'],
 [/电芯|电池|\bbatter(?:y|ies)(?: cells?)?\b/i,'battery','electrochemical cell'],
 [/超声波?|超音波|\bultraso(?:nic|und)s?\b/i,'ultrasound','ultrasonic'],
 [/热失控|热扩散|\bthermal (?:runaway|propagation)\b/i,'thermal runaway','thermal propagation'],
 [/散热|冷却|降温|\b(?:cooling|heat sinks?|thermal management)\b/i,'cooling','heat dissipation'],
 [/检测|检查|检验|监测|探测|\b(?:detect\w*|inspect\w*|monitoring)\b/i,'detection','inspection'],
 [/无损|\bnon[- ]?destructive\b/i,'nondestructive','non-destructive'],
 [/机器人|机械臂|\b(?:robot(?:ic)?s?|manipulators?)\b/i,'robot','manipulator'],
 [/控制|\bcontrol(?:lers?|s|ling)?\b/i,'control','regulation'],
 [/关节|\bjoints?\b/i,'joint','articulation'],
 [/扭矩|力矩|\btorque\b/i,'torque','torsion'],
 [/传感|\b(?:sensors?|sensing)\b/i,'sensor','transducer'],
 [/无线|\bwireless\b/i,'wireless','radio'],
 [/充电|\bcharg(?:ing|ers?)\b/i,'charging','power transfer'],
 [/包装|\bpackaging\b/i,'packaging','package'],
 [/过滤|滤芯|\b(?:filters?|filtering|filtration)\b/i,'filter','filtration'],
 [/水处理|净水|\bwater (?:treatment|purification)\b/i,'water treatment','water purification'],
 [/折叠|折合|可折|\b(?:folding|foldable|collapsible)\b/i,'foldable','collapsible'],
 [/可穿戴|\bwearable\b/i,'wearable','body worn'],
 [/回收|回用|\brecycl(?:e|ed|ing)\b/i,'recycling','recovery'],
 [/定位|\b(?:locali[zs]ation|positioning)\b/i,'positioning','localization'],
 [/无人机|\b(?:drones?|unmanned aerial)\b/i,'drone','unmanned aerial vehicle'],
 [/光学|光纤|\b(?:optical|optics|fiber optic)\b/i,'optical','photonics'],
 [/机械锁|锁定|闭锁|\block(?:ing|s)?\b/i,'locking','latch'],
 [/滑动|滑移|\bslid(?:e|ing)\b/i,'sliding','slidable'],
 [/风机|风扇|\b(?:fans?|blowers?)\b/i,'fan','blower'],
 [/眼镜|眼罩|\b(?:eyeglasses|eyeglass|goggles)\b/i,'eyewear','goggles'],
 [/防雾|起雾|除雾|\b(?:anti[- ]?fog\w*|defogg\w*)\b/i,'anti-fog','defogging']
]
const querySyntax=/[“”"(){}:<>]|\b(?:AND|OR|NEAR|WITH)\b|(?:^|\s)-\S/
const exclusions=/\b(?:without|instead of|except|exclud\w*|not|no|nor|minus|sensorless|avoid\w*)\b|排除|无需|除外|不使用|不含|不要|不用|没有|无传感|无扭矩|无电池|非超声|不依赖|避免/i
export const preserveQuery=s=>querySyntax.test(s)||exclusions.test(s)
const clean=s=>String(s).normalize('NFKC').trim().replace(/\s+/gu,' ').slice(0,270)
const classify=(text,keys)=>{
 if(preserveQuery(text))return null
 const has=key=>keys.includes(key)
 const candidates=[]
 if(has('luggage')&&has('wheel')&&(has('noise')||has('damping')))candidates.push('luggage')
 if(has('drinking cup')&&has('leak'))candidates.push('cup')
 if(has('photovoltaic')&&has('cleaning'))candidates.push('solar')
 if(has('battery')&&(has('ultrasound')||has('nondestructive'))&&!has('recycling')&&
   !/焊接|拆解|溶剂|清洗|回收|粉碎|清洁|切割|\b(?:weld\w*|clean\w*|disassembl\w*|solvent|cutting|shredding|recycl\w*)\b/i.test(text))candidates.push('battery')
 if((has('robot')||has('joint'))&&has('torque')&&(has('sensor')||has('detection')||/测量|反馈|读数|精度|\b(?:measure\w*|feedback|transducer\w*)\b/i.test(text)))candidates.push('torque')
 return candidates.length===1?candidates[0]:null
}
function concepts(text){return groups.filter(([re])=>re.test(text))}
export function industryMatch(value){
 const text=clean(value)
 const kind=classify(text,concepts(text).map(row=>row[1]))
 return kind==='battery'||kind==='torque'?kind:null
}
const phrase=s=>s.includes(' ')?'"'+s+'"':s
export function prepare(value,library=[]){
 const text=clean(value)
 if(!text)return null
 const code=publication(text)
 if(code)return {term:code,narrow:code,groups:[],code,example:library.find(c=>c.records.some(r=>r.id===code))?.id}
 const rows=concepts(text),sets=rows.map(row=>row.slice(1))
 const kind=classify(text,sets.map(row=>row[0]))
 const example=['luggage','cup','solar'].includes(kind)?kind:undefined
 if(preserveQuery(text))return {term:text,narrow:text,groups:sets,example}
 // Preserve unrecognized constraints, figures and units in the first query.
 // A broader expansion remains a deliberate second action.
 const simple=text.replace(/^(如何|怎么|怎样才能|怎样|什么方法可以|能否|how (?:do|can|to) (?:i |we )?)/i,'').replace(/[?？。！!]+$/g,'').trim()||text
 let remaining=simple
 for(const [re] of rows)remaining=remaining.replace(new RegExp(re.source,'gi'),' ')
 remaining=remaining.replace(/降低|减少|改善|如何|怎么|怎样|让|的|更|\b(?:a|an|the|my|for|on|of|in|to|and|with|reduce|less|more|is|do|make|drinking|panel|removal|resistant)\b/gi,' ')
 const expanded=sets.slice(0,6).map(g=>'('+g.map(phrase).join(' OR ')+')').join(' AND ')
 const prefer=sets.length>=2&&sets.length<=6&&!/[\p{L}\p{N}]/u.test(remaining)
 return {term:prefer?expanded:simple,narrow:prefer?simple:expanded,groups:sets,example}
}
export function searchURL(value){
 const original=String(value).trim().slice(0,700)
 if(!original)return null
 const id=publication(original)
 if(id&&/[A-Z]\d{0,2}$/.test(id))return 'https://patents.google.com/patent/'+id+'/en'
 return 'https://patents.google.com/?q='+encodeURIComponent(id||original)
}
