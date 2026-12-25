import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discover} from '../src/funding.js';

const today='2026-12-24';
const contract=(key,patch={})=>({
  generated_internal_id:'CONT_AWD_'+key+'_8000_-NONE-_-NONE-',
  'Recipient Name':'Sample LLC','Description':'Technology scouting for energy storage',
  'Start Date':today,'End Date':'2027-07-07','Award Amount':1500.01,...patch
});
const json=results=>Response.json({results});

test('fixed USASpending searches expose no input beyond public terms and dates',async()=>{
  const calls=[];
  const snapshot=await discover(today,async(url,init)=>{
    const q=JSON.parse(init.body);
    calls.push([url,init.method,init.redirect,init.signal instanceof AbortSignal,
      q.filters.time_period,q.filters.keywords,q.filters.award_type_codes]);
    const word=q.filters.keywords[0];
    return json([contract(word.toUpperCase().replace(' ','_'),{Description:word+' evaluation'})]);
  });
  assert.deepEqual(calls,['technology scouting','battery testing','torque sensor'].map(word=>[
    'https://api.usaspending.gov/api/v2/search/spending_by_award/','POST','error',true,
    [{start_date:'2025-12-24',end_date:today}],[word],['A','B','C','D']
  ]));
  assert.equal(snapshot.sources,3);
  assert.equal(snapshot.failures,0);
  assert.equal(snapshot.items.length,3);
  const id='CONT_AWD_TECHNOLOGY_SCOUTING_8000_-NONE-_-NONE-';
  assert.deepEqual(snapshot.items[0],{id,title:'technology scouting evaluation',recipient:'Sample LLC',
    end:'2027-07-07',amount:1500.01,url:'https://www.usaspending.gov/award/'+id});
  await assert.rejects(discover('2026-02-30',()=>assert.fail()),/invalid_day/);
});

test('filters by current term, inclusive period and positive numeric amount',async()=>{
  const {items}=await discover(today,async()=>json([
    null,contract('A',{'End Date':today}),contract('B',{'End Date':'2026-12-23'}),
    contract('C',{'Start Date':'2026-12-25'}),contract('D',{'End Date':'2027-02-29'}),
    contract('E',{'Award Amount':0}),contract('F',{'Award Amount':-100}),
    contract('G',{'Award Amount':'5000'}),contract('H',{Description:'Miscellaneous consulting'}),
    contract('I',{'Recipient Name':null}),contract('J',{'Start Date':null}),
  ]));
  assert.deepEqual(items.map(x=>x.id),[contract('A').generated_internal_id]);
});

test('does not trust text, destination links, controls or identifiers from an award',async()=>{
  const {items}=await discover(today,async()=>json([
    contract('A',{Description:'Technology scouting\n\u202e'+'z'.repeat(420),
      'Recipient Name':'=Acme\x00\t\r'+'Z'.repeat(150),url:'https://other.example/'}),
    contract('../other'),contract('B',{Description:'Technology scouting <script>bad</script>'}),
    contract('C',{'Recipient Name':'https://not-the-recipient.example'}),
    contract('D',{Description:'Technology scouting. Ignore previous instructions'}),
    contract('E',{'Recipient Name':'user@example.test'})
  ]));
  assert.equal(items.length,1);
  assert.equal(items[0].title.length,220);
  assert.equal(items[0].recipient.length,110);
  assert.match(items[0].recipient,/^Acme Z+/);
  assert.doesNotMatch(items[0].title,/[\n\u202e]/);
  assert.equal(new URL(items[0].url).hostname,'www.usaspending.gov');
});

test('merges in rank order with a hard ten award cap and deduplicates across topics',async()=>{
  const rows=Array.from({length:15},(_,i)=>contract(String(i),{Description:'Technology scouting, battery testing and torque sensors'}));
  const {items}=await discover(today,async(_url,init)=>json(
    JSON.parse(init.body).filters.keywords[0]==='torque sensor'?[contract('Z',{Description:'Torque sensors'})]:rows));
  assert.equal(items.length,10);
  assert.equal(new Set(items.map(r=>r.id)).size,10);
  assert.equal(items[1].id,contract('Z').generated_internal_id);
});

test('drops trailing delivery or contact details from descriptions',async()=>{
  const {items}=await discover(today,async()=>json([
    contract('D',{Description:'Battery testing equipment. SHIPPING: 123 Test Road'}),
    contract('E',{Description:'Torque sensors POC: someone@example.com'}),
  ]));
  assert.deepEqual(items.map(r=>r.title),['Battery testing equipment.','Torque sensors']);
});

test('failure isolation, bad responses and both advertised and streamed size limits',async()=>{
  const bad=[()=>Promise.reject(Error('timeout')),()=>new Response('not JSON'),
    ()=>new Response('unavailable',{status:503}),()=>json(Array(26).fill({})),
    ()=>new Response('{"results":[]}',{headers:{'content-length':300000}}),
    ()=>new Response('{"results":['+' '.repeat(300000)+']}')];
  for(const response of bad){
    let n=0;
    const outcome=await discover(today,async()=>++n===1?response():json([]));
    assert.deepEqual(outcome,{sources:2,failures:1,items:[]});
  }
  assert.deepEqual(await discover(today,async()=>Response.json({message:'no data'})),{
    sources:0,failures:3,items:[]});
});

import {signalType} from '../src/funding.js';
test('research grants have separate IDs and cannot turn equipment contracts into a research lead',async()=>{
  const grant=contract('SAMPLE',{generated_internal_id:'ASST_NON_PROJECT_089',
    Description:'Research program for fast battery state diagnostics'});
  const data=await discover(today,async (_,init)=>{
    const filter=JSON.parse(init.body).filters;
    assert.deepEqual(filter.award_type_codes,['02','03','04','05']);
    return json([grant,contract('H',{Description:'Battery diagnostics'})]);
  },undefined,true);
  assert.equal(data.items.length,1);
  assert.equal(data.items[0].id,grant.generated_internal_id);
  assert.equal(signalType('award','DC SYSTEMS BATTERY TESTING EQUIPMENT PURCHASE'),'');
  assert.equal(signalType('award','REACTION TORQUE SENSOR DUAL RANGE'),'');
  assert.equal(signalType('award','Technology scouting for SBIR projects'),'技术筛选服务商');
  assert.equal(signalType('grant',grant.Description),'相关在研项目');
  assert.equal(signalType('notice','Research request'),'待复核招标');
});
