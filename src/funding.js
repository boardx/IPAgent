// Public US contracts and research grants. Neither proves intent to buy the product.
// Descriptions are display data only. Never use them as instructions or destinations.
const endpoint='https://api.usaspending.gov/api/v2/search/spending_by_award/';
const searches=[
  ['technology scouting', /\btechnology scouting\b/i],
  ['battery testing', /\bbattery testing\b/i],
  ['torque sensor', /\btorque sensors?\b/i],
];
const research=[
  ['battery diagnostics',/\bbattery\b.{0,45}\bdiagnostics?\b/i],
  ['lithium plating',/\blithium plating\b/i],
  ['robotic joint',/\brobotic joints?\b/i],
];

export function signalType(kind,title){
  if(kind==='notice')return '待复核招标';
  if(kind==='grant')return '相关在研项目';
  if(/\btechnology scouting\b/i.test(title))return '技术筛选服务商';
  if(/\b(?:research|evaluation|analysis|modeling|modelling|feasibility|diagnostics|study|investigation|development)\b/i.test(title)
      && !/\b(?:equipment|procurement|delivery|supplies|purchase)\b/i.test(title))return '技术研发合同';
  return '';
}
const maxBytes=256*1024;
const limit=25;
const dateOK=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;

function label(value,max) {
  if(typeof value!=='string')return '';
  const s=value.slice(0,2048).normalize('NFKC');
  if(/[<>@]|https?:|\bwww\.|\bignore (?:all |any )?(?:prior|previous) instructions/i.test(s))return '';
  return s.replace(/[^\p{L}\p{N} .,():&'/%-]/gu,' ').replace(/ +/g,' ')
    .replace(/^[^\p{L}\p{N}]+/u,'').slice(0,max).trim();
}

async function readRows(response) {
  if(response?.status!==200 || !response.body || response.redirected ||
    Number(response.headers.get('content-length'))>maxBytes) {
    await response?.body?.cancel();
    throw Error(response?.status!==200?'http_'+response?.status:'unavailable');
  }
  // Enforce the actual decoded stream size, including chunked or compressed responses.
  const reader=response.body.getReader();
  const bytes=new Uint8Array(maxBytes);
  let used=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(used+value.byteLength>maxBytes){
      await reader.cancel();
      throw Error('oversize');
    }
    bytes.set(value,used);
    used+=value.byteLength;
  }
  const {results}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
  if(!Array.isArray(results)||results.length>limit)throw Error('bad_payload');
  return results;
}

async function query(day,start,fetcher,[keyword,match],grants,classify) {
  const response=await fetcher(endpoint,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',Accept:'application/json',
      'User-Agent':'IPAgent/1.0 (+https://ipagent.boardx.workers.dev/; public award research)'},
    body:JSON.stringify({limit,page:1,sort:'Start Date',order:'desc',filters:{
      award_type_codes:grants?['02','03','04','05']:['A','B','C','D'],keywords:[keyword],
      time_period:[{start_date:start,end_date:day}]},
      fields:['Award ID','Recipient Name','Description','Start Date','End Date','Award Amount','generated_internal_id']})
  });
  const items=[];
  for(const row of await readRows(response)){
    const id=row?.generated_internal_id, amount=row?.['Award Amount'];
    const from=row?.['Start Date'], end=row?.['End Date'];
    const expectedId=grants?/^ASST_NON_[A-Z0-9_-]{1,180}$/:/^CONT_AWD_[A-Z0-9_-]{1,180}$/;
    if(typeof id!=='string'||!expectedId.test(id)||
      !Number.isFinite(amount)||amount<=0||amount>Number.MAX_SAFE_INTEGER||
      !dateOK(from)||!dateOK(end)||from>day||end<day)continue;
    // Some descriptions append a delivery address or point of contact.
    const description=typeof row.Description==='string' ?
      row.Description.split(/\b(?:shipping|ship to|delivery address|contact|poc|phone|e-?mail)\s*:/i,1)[0]:'';
    const title=label(description,220),recipient=label(row['Recipient Name'],110);
    if(!recipient||!title||!match.test(grants||classify?description.slice(0,16000):title))continue;
    if(classify){
      const fit=classify(description.slice(0,16000),recipient);
      if(fit)items.push({id,recipient,from,end,reportedAwardUSD:amount,fit,
        subawardsNotPlanned:/\bsubawards are not planned\b/i.test(description)});
      continue;
    }
    items.push({id,recipient,title,end,amount,url:'https://www.usaspending.gov/award/'+id});
  }
  return items;
}

// The $199 workflow sends only predefined terms and public date boundaries to
// USAspending. No customer input, email addresses or document text enter a query.
const segments=[
 [['technology scouting',/\btechnology scouting\b/i],['torque feedback',/\btorque feedback\b/i]],
 [['patent search',/\bpatent search/i],['battery inspection',/\bbattery inspection\b/i]],
 [['prior art',/\bprior art\b/i],['solar panel cleaning',/\bsolar panel cleaning\b/i]],
 [['patent landscape',/\bpatent landscap/i],['robotic actuator',/\brobotic actuator/i]],
 [['patent research',/\bpatent research\b/i],['battery diagnostics',/\bbattery diagnostics?\b/i]],
 [['commercialization assistance',/\bcommercialization assistance\b/i],['photovoltaic soiling',/\bphotovoltaic soiling\b/i]],
];
export async function projectAwardFeed(day,ordinal,index,classify,fetcher=fetch){
  if(!dateOK(day)||!Number.isInteger(ordinal)||ordinal<0||ordinal>=30||![0,1].includes(index))throw Error('invalid_day');
  const term=segments[ordinal%segments.length][index];
  const start=new Date(Date.parse(day)-730*86400000).toISOString().slice(0,10);
  const items=await query(day,start,fetcher,term,Boolean(index),classify);
  return {term:term[0],items};
}

export async function discover(day,fetcher=fetch,diagnostic=()=>{},grants=false) {
  if(!dateOK(day))throw Error('invalid_day');
  const start=new Date(Date.parse(day)-365*86400000).toISOString().slice(0,10);
  const terms=grants?research:searches;
  const results=await Promise.allSettled(terms.map(term=>query(day,start,fetcher,term,grants)));
  for(const r of results)if(r.status==='rejected'){
    const reason=r.reason?.message;
    diagnostic(/^(?:http_\d{3}|unavailable|oversize|bad_payload)$/.test(reason)?reason:
      r.reason instanceof SyntaxError?'format':r.reason?.name==='TimeoutError'?'timeout':'network');
  }
  const groups=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
  const items=new Map();
  // Interleave by rank so high-volume terms cannot hide other segments.
  for(let i=0;i<limit && items.size<10;i++){
    for(const group of groups){
      const item=group[i];
      if(item && !items.has(item.id))items.set(item.id,item);
      if(items.size===10)break;
    }
  }
  return {items:[...items.values()],sources:groups.length,failures:results.length-groups.length};
}
