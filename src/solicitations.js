// NYC DCAS Current Solicitations. A topic match is for review only, not evidence
// of an available budget, an invitation to market, or a match for this offer.
const endpoint='https://data.cityofnewyork.us/resource/3khw-qi8f.json';
const notice='https://a856-cityrecord.nyc.gov/RequestDetail/';
const fields='request_id,short_title,start_date,due_date,agency_name,type_of_notice_description,category_description,section_name';
const byteLimit=256*1024;
const rowLimit=400;
const dateOK=d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;

function localDate(value) {
  // The source reports NYC floating timestamps, not UTC instants.
  if(typeof value!=='string' || !/^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?)?$/.test(value))return '';
  const day=value.slice(0,10);
  return dateOK(day)?day:'';
}

function label(value,max) {
  if(typeof value!=='string'||value.length>1024)return '';
  const s=value.normalize('NFKC');
  if(/[<>@]|https?:|\bwww\.|\bignore (?:all |any )?(?:prior|previous) instructions/i.test(s))return '';
  return s.replace(/[^\p{L}\p{N} .,():&'/%-]/gu,' ').replace(/ +/g,' ')
    .replace(/^[^\p{L}\p{N}]+/u,'').slice(0,max).trim();
}

function relevant(title) {
  // Deliberately conservative: exclude equipment orders, repairs, legal work
  // and actual laboratory work that a public research package cannot perform.
  const t=title.toLowerCase().replace(/[-/]+/g,' ');
  if(/\b(?:purchas(?:e|ing)|supply|supplies|deliver|delivery|furnish|installation|install|equipment|replacement|repairs?|maintenance|parts|calibration|rental|hardware|kits?|instruments?|software licenses?|attorney|litigation|legal services|patent prosecution|laboratory testing|testing services|inspection services)\b/.test(t))return false;
  if(/\b(?:technology (?:scouting|intelligence|landscape|screening)|(?:patent|intellectual property|ip) (?:landscape|analysis|analytics|research|search|mapping|intelligence|due diligence)|licensing research|commercialization (?:assessment|evaluation))\b/.test(t))return true;
  const study=/\b(?:research|review|assessment|evaluation|analysis|feasibility|study|studies|report|consulting|survey|literature)\b/.test(t);
  const cell=/\b(?:batter(?:y|ies)|lithium ion cells?|li ion cells?)\b/.test(t) &&
    /\b(?:inspection|testing|diagnostics?|defect detection|ultrasonic|nondestructive|non destructive|ndt)\b/.test(t);
  const robot=/\b(?:robots?|robotic|robotics|manipulators?)\b/.test(t) &&
    /\btorque\b/.test(t) && /\b(?:sensing|sensors?|measurement|transducers?)\b/.test(t);
  return study && (cell||robot);
}

async function read(response) {
  if(response?.status!==200 || !response.body || response.redirected ||
    Number(response.headers.get('content-length'))>byteLimit){
    await response?.body?.cancel();
    throw Error('unavailable');
  }
  const reader=response.body.getReader();
  const data=new Uint8Array(byteLimit);
  let length=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    if(length+value.byteLength>byteLimit){
      await reader.cancel();
      throw Error('oversize');
    }
    data.set(value,length);
    length+=value.byteLength;
  }
  const rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,length)));
  if(!Array.isArray(rows)||rows.length>rowLimit)throw Error('bad_payload');
  return rows;
}

export async function opportunities(day,fetcher=fetch) {
  try{
    if(!dateOK(day))throw Error('invalid_day');
    // Keep only future deadlines. A date-only input cannot verify the remaining
    // hours today. Exclude sentinel dates such as 2999-12-31 in historical data.
    const latest=new Date(Date.parse(day)+365*86400000).toISOString().slice(0,10);
    const url=new URL(endpoint);
    url.searchParams.set('$select',fields);
    url.searchParams.set('$where',"due_date > '"+day+"T23:59:59.999' AND due_date <= '"+latest+"T23:59:59.999' AND type_of_notice_description = 'Solicitation' AND section_name = 'Procurement' AND category_description = 'Services (other than human services)'");
    url.searchParams.set('$limit',String(rowLimit));
    const rows=await read(await fetcher(url.href,{
      method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}
    }));
    const matches=new Map();
    for(const row of rows){
      if(row?.section_name!=='Procurement'||row.type_of_notice_description!=='Solicitation'||
        row.category_description!=='Services (other than human services)')continue;
      const id=row.request_id, start=localDate(row.start_date), end=localDate(row.due_date);
      if(typeof id!=='string'||!/^\d{11}$/.test(id)||!start||start>day||!end||end<=day||end>latest)continue;
      const title=label(row.short_title,220),agency=label(row.agency_name,100);
      if(!agency||!title||row.short_title.length>220||!relevant(title)||matches.has(id))continue;
      matches.set(id,{id,title,end,agency,url:notice+id});
    }
    const items=[...matches.values()].sort((a,b)=>a.end.localeCompare(b.end)||a.id.localeCompare(b.id)).slice(0,5);
    return {items,sources:1,failures:0};
  }catch{
    return {items:[],sources:0,failures:1};
  }
}
