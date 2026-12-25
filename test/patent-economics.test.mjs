import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';

const html=readFileSync(new URL('../docs/patent-economics.html',import.meta.url),'utf8');
const [model,ui]=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {calculate,initial}=runInNewContext(model+'\n;({calculate,initial})');
const scenario=(custom={},factor=1)=>calculate({...initial,...custom},factor);

test('offline 2027 scenario uses delivered customer months and independent pilot sales once',()=>{
  new Script(ui);
  assert.doesNotMatch(html,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|https?:\/\/|src=)/);
  const r=scenario();
  assert.equal(r.gross,100230000);
  assert.deepEqual(Object.values(r.amounts),[29850000,47880000,4500000,18000000]);
  assert.equal(r.gross-scenario({pilotQ:0}).gross,4500000);
  assert.equal(scenario({orgQ:1,teamQ:0,packQ:0,pilotQ:0}).gross,150000);
  assert.equal(r.fees,3207360);
  assert.equal(r.lost,4009200);
  assert.equal(r.delivery,22500000);
  assert.equal(r.profit,r.gross-r.lost-r.fees-r.delivery-24000000);
  assert.equal(r.teams,200);
  assert.equal(r.orgs,12);
  assert.equal(r.leads,34600);
});
test('qualified lead and monthly term assumptions affect acquisition cost, never bill extra months',()=>{
  const base=scenario();
  const changed=scenario({repeat:18,orgLife:12,leadCost:3.35,rate:3});
  assert.equal(changed.gross,base.gross);
  assert.equal(changed.leads,57000);
  assert.equal(changed.acquire,57000*335);
  assert.equal(changed.profit,base.profit-changed.acquire);
  assert.ok(changed.breakEven>base.breakEven);
  assert.equal(scenario({repeat:1730}).leads,0);
});
test('volume shocks, empty and loss scenarios stay finite, invalid edits are rejected',()=>{
  assert.ok(scenario({},.8).gross<1e8);
  assert.ok(scenario({},1.2).gross>1e8);
  const empty=scenario({teamQ:0,packQ:0,pilotQ:0,orgQ:0});
  assert.equal(empty.leads,0);
  assert.equal(empty.profit,-24000000);
  assert.equal(empty.breakEven,null);
  assert.equal(scenario({refund:100}).breakEven,null);
  assert.equal(scenario({fixed:0}).breakEven,0);
  for(const invalid of [{teamQ:1.2},{orgLife:13},{repeat:1731},{rate:0},{fee:NaN},{packC:-1},{refund:100.01}])
    assert.throws(()=>scenario(invalid));
});

test('the offline editor updates totals, clears stale values on errors and restores the example',()=>{
  const nodes=new Map();
  const handlers={};
  class Element {
    children=[];
    set id(v){nodes.set(v,this)}
    get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
    append(...items){this.children.push(...items)}
    replaceChildren(...items){this.children=items}
    setAttribute(key,val){this[key]=val}
  }
  for(const [,id] of html.matchAll(/ id="([^"]+)"/g))new Element().id=id;
  const document={
    getElementById:key=>nodes.get(key),
    createElement:()=>new Element(),
    addEventListener:(name,handler)=>handlers[name]=handler,
  };
  runInNewContext(model+'\n'+ui,{document});
  assert.equal(nodes.get('gross').textContent,'$1,002,300');
  assert.equal(nodes.get('scenarios').children.length,3);
  nodes.get('pilotQ').value='0';
  handlers.input();
  assert.equal(nodes.get('gross').textContent,'$957,300');
  nodes.get('rate').value='';
  handlers.input();
  assert.equal(nodes.get('warning').hidden,false);
  assert.equal(nodes.get('gross').textContent,'—');
  nodes.get('reset').onclick();
  assert.equal(nodes.get('warning').hidden,true);
  assert.equal(nodes.get('gross').textContent,'$1,002,300');
});
