// One fresh, short-lived page per call. Caller owns navigation, scheduling, and closure.
// No selector, checkbox value, or destination is derived from a funding feed.
// Offline examples use only reserved domains.
const sites = {
  'fixture-15.example': {
    url:'https://fixture-15.example/contact', form:'form#example-form',
    fields:{first:'first-name', last:'last-name', email:'email', company:'company', message:''},
    select:'select', choice:'Other', submit:'button[aria-label="Submit"]', button:'Submit', wix:true,
  },
  'fixture-16.example': {
    url:'https://fixture-16.example/contact', form:'form#gform_4',
    fields:{first:'input_1', last:'input_3', email:'input_4', company:'input_6', message:'input_7'},
    select:'select[name="input_8"]', choice:'Supplier', submit:'button#gform_submit_button_4', button:'Submit',
  },
  'fixture-17.example': {
    url:'https://fixture-17.example/contact', form:'form#gform_2',
    fields:{first:'input_6', last:'input_7', email:'input_2', phone:'input_8', company:'input_9', message:'input_4'},
    submit:'button#gform_submit_button_2', button:'Learn More',
  },
  'fixture-18.example': {
    url:'https://fixture-18.example/contact', form:'form#gform_1002',
    fields:{first:'input_1.3', last:'input_1.6', email:'input_3', company:'input_10', message:'input_5'},
    other:'input[type="checkbox"][name="input_9.5"][value="Other"]', submit:'input#gform_submit_button_1002', button:'Submit',
  },
};
const labels={
  first:/^first( name)?$/,last:/^last( name)?$/,email:/^email$/,phone:/^phone$/,
  company:/^company( name| organization)?$/, message:/^(message|tell us about your work)$/,
};
const short={timeout:2500};
const receipt=/\b(?:thank(?:s| you) for (?:submitting|contacting|reaching out|getting in touch|your (?:message|submission|inquiry))|we(?: have|['’]ve) received your (?:message|inquiry|submission)|your (?:message|inquiry|form) (?:was|has been) (?:sent|submitted|received))\b/i;
const challenge=/captcha|turnstile|challenges\.cloudflare\.com|verify (?:that )?you(?: are|['’]re) human|security verification|just a moment|access denied|checking your browser|安全验证|验证码/i;
const excluded=/subscribe|newsletter|marketing|mailing list|i agree|by (?:submitting|clicking).*(?:agree|consent)|request a quote|no solicitation|sign (?:up|in)|log ?in/i;

// Read only the intended form. An unrelated newsletter elsewhere on the page is never selected.
async function review(page,form,site,values) {
  if(page.url()!==site.url)return 'changed';
  const state=await form.evaluate((f,s)=>{
    const b=f.querySelector(s.submit);
    return {
      text:f.innerText, page:document.body.innerText, method:f.method, action:f.action,
      challenge:!!document.querySelector('iframe[src*="captcha" i],iframe[title*="captcha" i],iframe[src*="challenges.cloudflare.com"],.cf-turnstile,.g-recaptcha,.h-captcha,input[type=password]') ||
        !!f.querySelector('[name*="captcha" i],[name*="turnstile" i]'),
      button:b?.innerText?.trim() || b?.value || b?.getAttribute('aria-label'),
      unsafe:!b || b.form!==f || b.hasAttribute('formaction') || b.hasAttribute('formmethod') ||
        b.hasAttribute('formtarget') || !!f.target && f.target!=='_self' ||
        (!s.wix && b.type!=='submit') || (s.wix && f.hasAttribute('action')),
      select:s.select ? Array.from(f.querySelectorAll(s.select),e=>({
        value:e.value,choices:Array.from(e.options,o=>[o.value,o.text]),
      })):[],
      inputs:Array.from(f.elements).filter(e=>e.type!=='hidden').map(e=>({
        name:e.name, type:e.type, required:e.required || e.getAttribute('aria-required')==='true',
        checked:e.checked, label:e.labels?.[0]?.innerText, disabled:e.disabled, valid:e.validity?.valid,
        value:e.type==='checkbox'||e.type==='radio'?e.value:
          (Object.values(s.fields).includes(e.name) && e.type!=='submit'?e.value:undefined),
      })),
    };
  },site,short);
  if(state.challenge || challenge.test(state.page) || excluded.test(state.text) || receipt.test(state.page))return 'blocked';
  if(state.unsafe || state.action.split('#')[0]!==site.url || state.button!==site.button ||
      (!site.wix && state.method!=='post'))return 'changed';
  const choice=state.select[0];
  if(site.select && (state.select.length!==1 || !choice.choices.some(([v,t])=>v===site.choice && t===v) ||
      values && choice.value!==site.choice))return 'changed';
  const other=state.inputs.find(e=>e.type==='checkbox' && e.name==='input_9.5' && e.value==='Other');
  if(site.other && (!other || other.label?.trim()!=='Other' || other.checked!==!!values))return 'changed';
  for(const e of state.inputs){
    if(e.checked && !(site.other && e===other))return 'blocked';
    if(e.required && !Object.values(site.fields).includes(e.name) && !(site.select && e.type==='select-one'))return 'changed';
  }
  for(const [key,name] of Object.entries(site.fields)){
    const entries=state.inputs.filter(e=>e.name===name && (key==='message'?e.type==='textarea':['text','email','tel'].includes(e.type)));
    const e=entries[0];
    const label=e?.label?.toLowerCase().replace(/required/g,'').replace(/[^a-z]+/g,' ').trim();
    if(entries.length!==1 || e.disabled || !label || !labels[key].test(label))return 'changed';
    if(key==='phone' && !e.required)return 'changed';
    const expected=values?.[key]??'';
    if(values && !e.valid)return 'changed';
    if(key==='phone'?e.value.replace(/\D/g,'')!==expected.replace(/\D/g,''):e.value!==expected)return 'changed';
  }
  return 'verified';
}

// The durable claim is intentionally irreversible. Any ambiguous result consumes the slot.
export async function handleForm(page,target,contact,claim,inspectOnly=true) {
  let claimed=false;
  try {
    if(!Object.hasOwn(sites,target.domain))return 'blocked';
    const site=sites[target.domain];
    if(target.url!==site.url || page.url()!==site.url)return 'blocked';
    const form=page.locator(site.form);
    await form.waitFor({state:'visible',timeout:5500});
    const before=await review(page,form,site);
    if(before!=='verified' || inspectOnly!==false)return before;
    const data={...contact,message:target.message};
    if(typeof claim!=='function' || Object.keys(site.fields).some(k=>typeof data[k]!=='string'||!data[k].trim()) ||
      !['BoardX','IPAgent','2,500'].every(s=>data.message.includes(s)) || !/automat(?:ic|ed)/i.test(data.message))return 'blocked';
    // Wix uses a JS handler. Never allow native GET fallback to put a lead in a URL.
    const origin=new URL(site.url).origin;
    let stopped=false;
    await page.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(challenge.test(url.href))stopped=true;
      if(stopped || url.origin!==origin || (req.method()!=='GET' && (!claimed || req.method()!=='POST')) ||
          (req.method()==='GET' && req.isNavigationRequest() && url.search))return route.abort();
      return route.fallback();
    });
    if(site.select)await form.locator(site.select).selectOption({label:site.choice},short);
    if(site.other)await form.locator(site.other).check(short);
    for(const [key,name] of Object.entries(site.fields)){
      if(stopped || page.url()!==site.url)return 'blocked';
      const selector=key==='message'?'textarea':'input';
      await form.locator(selector+(name?'[name="'+name+'"]':'')).fill(data[key],short);
    }
    const after=await review(page,form,site,data);
    if(after!=='verified')return after;
    const submit=form.locator(site.submit);
    if(stopped || !await submit.isEnabled(short) || !await submit.isVisible() || await claim()!==true)return 'blocked';
    claimed=true;
    if(stopped || page.url()!==site.url)return 'unconfirmed';
    await submit.click(short);
    await page.getByText(receipt).first().waitFor({state:'visible',timeout:7500});
    const text=await page.locator('body').innerText(short);
    if(!stopped && new URL(page.url()).origin===origin && receipt.test(text) && !challenge.test(text) &&
        !/failed|error processing|please try again|invalid submission|validation failed/i.test(text))return 'confirmed';
    return 'unconfirmed';
  }catch{return claimed?'unconfirmed':'changed'}
}
