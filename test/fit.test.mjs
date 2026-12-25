import test from 'node:test';
import assert from 'node:assert/strict';
import {checklist, shareURL, counter, purchaseNote} from '../public/fit/fit.js';

test('recommend only supported comparisons and link to the matching public examples',()=>{
  for(const track of ['cell','joint','portfolio','other']){
    for(const need of ['','compare','discover','test','legal']){
      const {task,sources,previews,advice}=checklist(track,need);
      assert.equal(task.steps.length,3);
      assert.ok(sources.length && advice.length===2);
      assert.equal(previews.length,need!=='compare'||track==='other'?0:track==='portfolio'?2:1);
      for(const [,href] of previews){
        const p=new URL(href,'https://example.org');
        assert.equal(p.pathname,'/research');
        assert.equal(p.searchParams.get('lang'),'en');
        const topic=p.searchParams.get('topic');
        assert.deepEqual([...p.searchParams.keys()],['lang','topic']);
        assert.ok(['battery','torque'].includes(topic));
        if(track!=='portfolio')assert.equal(topic,track==='cell'?'battery':'torque');
      }
    }
  }
  assert.equal(checklist('cell','inject'),null);
  assert.equal(checklist('__proto__','test'),null);
});
test('a copied link can only point to a preset public topic',()=>{
  for(const track of ['cell','joint','portfolio'])assert.equal(shareURL(track),'https://ipagent.boardx.workers.dev/fit/?track='+track);
  for(const invalid of ['other','cell&name=user','joint#access=secret','constructor',null])assert.equal(shareURL(invalid),null);
});
test('approval notes use only public links, relevant evidence and a scoped purchase request',()=>{
  for(const track of ['cell','joint','portfolio','other','cell#access=secret','constructor']){
    for(const team of ['consulting','funded','private','__proto__']){
      for(const need of ['','compare','discover','test','legal']){
        const note=purchaseNote(track,need,team);
        if(!['cell','joint','portfolio'].includes(track)||!['consulting','funded'].includes(team)||need!=='compare'){
          assert.equal(note,'');
          continue;
        }
        assert.ok(note.includes('one-time US$2,500'));
        assert.match(note,team==='funded'?/verify spending rules/:/internal review/);
        assert.equal(note.includes('LAR-TOPS-395'),track!=='joint');
        assert.equal(note.includes('MSC-TOPS-81'),track!=='cell');
        assert.match(note,/https:\/\/ipagent\.boardx\.workers\.dev\/research\?lang=en(&topic=(?:battery|torque))?$/);
        assert.doesNotMatch(note,/stripe|#|@|secret|reimburs|eligible/i);
      }
    }
  }
});
test('metrics are opt-out, allowlisted and topic completions are counted once per page',()=>{
  const calls=[];
  const send=async(...args)=>calls.push(args);
  for(const privacy of [{doNotTrack:'1'},{globalPrivacyControl:true}]){
    counter(privacy,send)('fit_cell');
    counter(privacy,send)('fit_handoff');
  }
  const count=counter({},send);
  for(const name of ['fit_cell','fit_cell','fit_legal','private','fit_joint','fit_share','fit_review','fit_handoff','fit_funded'])count(name);
  assert.deepEqual(calls.map(([path,p])=>{
    assert.equal(path,'/api/event');
    assert.equal(p.method,'POST');
    assert.equal(p.credentials,'omit');
    assert.equal(p.referrerPolicy,'no-referrer');
    return JSON.parse(p.body);
  }),['fit_cell','fit_joint','fit_share','fit_review','fit_handoff'].map(event=>({event})));
});
