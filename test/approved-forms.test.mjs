import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {handleForm} from '../src/approved-forms.js';
import {targets} from '../src/outreach-targets.js';

// A local DOM fixture for the four sample forms.
// No browser, external connection, real identity, or timer is needed.
const person={first:'Test',last:'User',company:'Demo',email:'test@example.test',phone:'5555550123'};
const inputs={
  'fixture-15.example':['first-name','last-name','email','company',''],
  'fixture-16.example':['input_1','input_3','input_4','input_6','input_7'],
  'fixture-17.example':['input_6','input_7','input_2','input_9','input_4'],
  'fixture-18.example':['input_1.3','input_1.6','input_3','input_10','input_5'],
};
function fixture(index=1){
  const target=targets[index], writes=[];
  const withOther=target.domain==='fixture-18.example',withPhone=target.domain==='fixture-17.example',wix=target.domain==='fixture-15.example';
  const labels=withOther?['First','Last','Email *','Company / Organization *','Tell Us About Your Work: *']:
    ['First Name(Required)','Last Name','Email','Company Name','Message(Required)'];
  const field=(name,type,label)=>({name,type,value:'',labels:[{innerText:label}],validity:{valid:true},getAttribute:()=>null});
  const elements=inputs[target.domain].map((name,i)=>field(name,i===4?'textarea':'text',labels[i]));
  if(withPhone)elements.push({...field('input_8','tel','Phone(Required)'),required:true});
  const other={...field('input_9.5','checkbox','Other'),value:'Other',checked:false};
  if(withOther)elements.push(other);
  const select={value:'',options:['Supplier','Other'].map(text=>({value:text,text}))};
  const state={url:target.url,challenge:false,receipt:'Thank you for contacting us',captures:0,clicks:0};
  const document={body:{innerText:'Send a message'},querySelector:()=>state.challenge};
  const form={action:target.url,method:wix?'get':'post',innerText:'Contact us',elements,
    hasAttribute:()=>false,querySelector:s=>s.includes('captcha')?null:button,querySelectorAll:()=>[select]};
  const button={type:'submit',innerText:withPhone?'Learn More':'Submit',form,hasAttribute:()=>false};
  const locator={
    waitFor:async()=>{},
    evaluate:(fn,s)=>runInNewContext('('+fn.toString()+')(form,site)',{form,site:s,document}),
    locator:selector=>({
      fill:async value=>{
        const name=selector.match(/name="([^"]+)/)?.[1]??'';
        const element=elements.find(e=>e.name===name);
        element.value=value;
        writes.push(value);
        if(state.change)state.change(form);
      },
      selectOption:async({label})=>{select.value=label},
      check:async()=>{other.checked=true},
      isVisible:async()=>true,isEnabled:async()=>true,
      click:async()=>{
        state.clicks++;
        if(state.timeout)throw Error('ambiguous');
        document.body.innerText=state.receipt;
      },
    }),
  };
  const page={
    url:()=>state.url,locator:s=>s==='body'?{innerText:async()=>document.body.innerText}:locator,
    route:async(_mask,fn)=>{state.intercept=fn},
    getByText:pattern=>({first:()=>({waitFor:async()=>{
      if(!pattern.test(document.body.innerText))throw Error('timeout');
    }})}),
  };
  const run=(inspect=false)=>handleForm(page,target,person,async()=>{state.captures++;return !state.denied},inspect);
  return {page,state,form,select,other,writes,target,run,button};
}

test('only the four reviewed destinations qualify and inspection never fills fields',async()=>{
  assert.deepEqual(targets.map(t=>t.domain).sort(),Object.keys(inputs).sort());
  for(const i of [0,1,2,3]){
    const {page,target,state,writes,run}=fixture(i);
    assert.equal(await run(true),'verified');
    assert.equal(await handleForm(page,target),'verified');
    assert.deepEqual(writes,[]);
    assert.equal(state.intercept,undefined);
    assert.equal(state.captures+state.clicks,0);
    for(const override of [{domain:'other.test'},{url:target.url+'?privacy=off'}]){
      assert.equal(await handleForm(page,{...target,...override},person,()=>true,false),'blocked');
    }
  }
});

test('all approved messages bind to the right form and only a required phone is used',async()=>{
  for(const i of [0,1,2,3]){
    const {run,writes,target,state,select,other}=fixture(i);
    assert.equal(await run(),'confirmed');
    assert.equal(state.captures,1);
    assert.equal(state.clicks,1);
    assert.ok(writes.includes(target.message));
    assert.equal(writes.includes(person.phone),target.domain==='fixture-17.example');
    assert.equal(other.checked,target.domain==='fixture-18.example');
    assert.equal(select.value,({'fixture-16.example':'Supplier','fixture-15.example':'Other'})[target.domain]??'');
  }
});

test('captcha, subscription, changed route or fields prevent all data entry',async()=>{
  const optional=fixture(2);
  optional.form.elements.find(e=>e.type==='tel').required=false;
  assert.equal(await optional.run(),'changed');
  assert.equal(optional.writes.length,0);
  for(const modify of [
    f=>{f.state.challenge=true},f=>{f.form.innerText='Subscribe to continue'},
    f=>{f.state.url='https://example.test/login'},f=>{f.form.action='https://other.test'},
    f=>{f.form.method='get'},f=>{f.form.elements[1].labels[0].innerText='Passport number'},
    f=>{f.form.elements.push({name:'agree',type:'checkbox',required:true})},
    f=>{f.form.elements.push({name:'news',type:'checkbox',checked:true})},
    f=>{f.button.innerText='Sign up'},f=>{f.select.options=[]},
  ]){
    const f=fixture();
    modify(f);
    assert.ok(['changed','blocked'].includes(await f.run()));
    assert.equal(f.state.captures+f.state.clicks+f.writes.length,0);
  }
});

test('revalidates before the claim and treats failed or ambiguous clicks as spent',async()=>{
  const changed=fixture();
  changed.state.change=form=>{form.innerText='I agree to receive marketing'};
  assert.equal(await changed.run(),'blocked');
  assert.equal(changed.state.captures+changed.state.clicks,0);
  const denied=fixture();
  denied.state.denied=true;
  assert.equal(await denied.run(),'blocked');
  assert.equal(denied.state.clicks,0);
  for(const patch of [{timeout:true},{receipt:'Thank you for contacting us. Error processing request.'},
    {receipt:'Check your email'}, {receipt:'Thank you for contacting us. Verify you are human'}]){
    const f=fixture();
    Object.assign(f.state,patch);
    assert.equal(await f.run(),'unconfirmed');
    assert.equal(f.state.clicks,1);
  }
});

test('cross-origin POST and query-string GET navigation are not authorized transports',async()=>{
  const {state,run,target}=fixture(0);
  assert.equal(await run(),'confirmed');
  const route=(method,url)=>state.intercept({
    request:()=>({url:()=>url,method:()=>method,isNavigationRequest:()=>true}),
    abort:()=>false,fallback:()=>true,
  });
  assert.equal(route('POST','https://other.test'),false);
  assert.equal(route('GET',target.url+'?first-name=abc'),false);
  assert.equal(route('POST',target.url),true);
});
