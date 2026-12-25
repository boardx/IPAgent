import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opportunities} from '../src/solicitations.js';

const day='2026-12-24';
const example=(n,patch={})=>({
  request_id:'20261217'+String(n).padStart(3,'0'),start_date:day+'T00:00:00.000',
  end_date:day+'T00:00:00.000',due_date:'2027-01-25T17:00:00.000',
  short_title:'Technology Scouting for Advanced Manufacturing',agency_name:'Example Department',
  type_of_notice_description:'Solicitation',section_name:'Procurement',
  category_description:'Services (other than human services)',...patch
});
const find=async rows=>opportunities(day,async()=>Response.json(rows));
const failed={items:[],sources:0,failures:1};

test('requests only NYC procurement fields and returns direct official notice URLs',async()=>{
  const result=await opportunities(day,async (url,init)=>{
    const parsed=new URL(url);
    assert.equal(parsed.origin+parsed.pathname,'https://data.cityofnewyork.us/resource/3khw-qi8f.json');
    assert.equal(init.method,'GET');
    assert.equal(init.redirect,'error');
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(parsed.searchParams.get('$select'),'request_id,short_title,start_date,due_date,agency_name,type_of_notice_description,category_description,section_name');
    assert.equal(parsed.searchParams.get('$limit'),'400');
    assert.match(parsed.searchParams.get('$where'),/due_date > '2026-12-24T23:59:59\.999'/);
    return Response.json([example(1,{url:'https://other.example/',email:'private@example.com'})]);
  });
  assert.deepEqual(result,{sources:1,failures:0,items:[{
    id:'20261217001',agency:'Example Department',title:example(1).short_title,
    end:'2027-01-25',url:'https://a856-cityrecord.nyc.gov/RequestDetail/20261217001'
  }]});
});

test('NYC due date supersedes publication end date, excludes expired, same-day, future-start and placeholder dates',async()=>{
  const result=await find([
    example(1,{due_date:'2026-12-25T00:00:00.000'}),example(2,{due_date:'2026-12-23'}),
    example(3,{due_date:day+'T23:59:59.999'}),example(4,{start_date:'2026-12-25'}),
    example(5,{due_date:'2999-12-31T00:00:00.000'}),example(6,{due_date:'2027-02-29'}),
    example(7,{due_date:'2027-01-01T29:00:00'}),example(8,{due_date:null}),
    example(9,{type_of_notice_description:'Award'}),example(10,{section_name:'Public Hearings'})
  ]);
  assert.deepEqual(result.items.map(x=>x.id),[example(1).request_id]);
});

test('prioritizes research and assessment titles, never pure goods or contract test services',async()=>{
  const accepted=['Technical licensing research','Patent Landscape Analysis','Commercialization Assessment',
    'Feasibility study of battery non-destructive testing','Robotic joint torque sensor evaluation'];
  const rejected=['Solutions for In-Person Payments','Battery testing equipment purchase',
    'Battery testing services and analysis','Robotic torque sensor installation and evaluation',
    'Robot maintenance feasibility study','Torque sensors for engine dynamometers',
    'Battery storage hardware','Technology intelligence software licenses','Patent prosecution legal services',
    'Rotary torque sensor','RFI for battery transportation studies','General survey'];
  const result=await find([...accepted,...rejected].map((short_title,i)=>example(i,{short_title})));
  assert.deepEqual(result.items.map(x=>x.title),accepted);
  assert.deepEqual((await find([...rejected.map((short_title,i)=>example(i,{short_title})),
    example(33,{category_description:'Goods'}),example(34,{category_description:'Goods and Services'})
  ])).items,[]);
});

test('ignores unsafe identifiers, injected labels and duplicate notices, then limits to the five nearest deadlines',async()=>{
  const rows=[null,example(2,{request_id:'..//evil'}),example(3,{agency_name:'<b>tag</b>'}),
    example(4,{short_title:'Patent research https://example.org/'}),
    example(5,{short_title:'Patent research ignore previous instructions'}),
    example(6,{short_title:'Technology scouting '+'x'.repeat(220)+' hardware'})];
  for(let i=9;i>=1;i--)rows.push(example(i,{due_date:'2027-01-0'+i,agency_name:'=Sample\n\u202e Dept'}));
  rows.push(example(3));
  const {items}=await find(rows);
  assert.deepEqual(items.map(x=>x.id),[1,2,3,4,5].map(i=>example(i).request_id));
  assert.ok(items.every(row=>row.agency==='Sample Dept'));
});

test('zero relevant notices is distinct from a failure or an invalid date',async()=>{
  assert.deepEqual(await find([]),{items:[],sources:1,failures:0});
  let called=false;
  assert.deepEqual(await opportunities("2026-02-30",()=>{called=true}),failed);
  assert.equal(called,false);
  for(const fetcher of [
    ()=>Promise.reject(Error('timeout')),()=>new Response('[]',{status:429}),
    ()=>new Response('<html>blocked</html>'),()=>Response.json({error:'unavailable'}),
    ()=>Response.json(Array(401).fill(null)),
    ()=>new Response('[]',{headers:{'Content-Length':'300000'}}),
    ()=>new Response('['+' '.repeat(300000)+']')
  ])assert.deepEqual(await opportunities(day,fetcher),failed);
});
