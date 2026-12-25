import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guides,guidePaths} from '../scripts/guides.mjs';
import {compute} from '../public/guides/compute.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const items=new Map(JSON.parse(read('public/catalog.json')).rows.map(item=>[item.id,item]));
const rounds=JSON.parse(read('docs/rounds/guides.json'));
const prefix='https://ipagent.boardx.workers.dev';
const independent={
  'rfid-audit':[[100,100,4],0,[100,101,4]],
  'print-intervention':[[16,14,3],6,[1,1.5,1]],
  'cure-window':[[2,2],120,[2,1]],
  'vibration-drift':[[125,110],12,[0,20]],
  'folded-boom':[[420,45,15],7,[450,0,0]],
  'board-cooling':[[9,4],2.25,[3,0]],
  'glare-detail':[[300,100,2],6,[30,5,7]],
  'aerogel-wrap':[[100,40,5],4.2,[1,1,102]],
  'solar-yield':[[80,64,6],7.5,[90,100,20]],
  'fiber-storage':[[10,500,5],0.36,[14,1,-2]],
  'dust-recovery':[[110,70,60],-25,[50,70,80]],
  'printed-humidity':[[17,25,400],2,[2,3,0]],
  'field-kits':[[21,3,0],7,[7,0,2]],
  'coating-control':[[4,6,8],-0.25,[6,5,0]],
  'lidar-overlap':[[12,4,50],5,[10,3,100]],
  'assembly-time':[[12,4,5],15,[6,0,3]],
  'sound-pressure':[[0.1,1],-20,[0,25]],
  'joint-clearance':[[2,1.5,1.25],-0.75,[3,0,-5]],
  'feedstock-return':[[80,90,50],44,[1,50,101]],
  'alert-review':[[95,5,1],1.5,[30,40,5]]
};

for(const [i,g] of guides.entries()){
  test('guide '+g.slug+' has three traceable records, two reproducible scenarios and a guarded boundary',()=>{
    const [scenario,expected,invalid]=independent[g.slug];
    assert.ok(Math.abs(compute(g.slug,g.fields.map(f=>f[2]))-g.expected)<1e-6);
    const outcome=compute(g.slug,scenario);
    assert.ok(outcome!==null&&Math.abs(outcome-expected)<1e-6);
    assert.equal(compute(g.slug,invalid),null);
    assert.equal(compute(g.slug,[NaN,...scenario.slice(1)]),null);
    assert.equal(compute(g.slug,scenario.slice(1)),null);
    for(const [j,dir] of ['','zh/'].entries()){
      const path='/guides/'+dir+g.slug+'/';
      const file='public'+path+'index.html';
      const page=read(file);
      assert.ok(page.includes(g.title[j]));
      assert.ok(page.includes('data-rule="'+g.slug+'"'));
      assert.ok(page.includes('rel="canonical" href="'+prefix+path+'"'));
      assert.equal((page.match(/type="number"/g)||[]).length,g.fields.length);
      assert.ok(page.includes('/workbook/?ids='+g.rows.map(r=>r.id).join(',')+'&amp;lang='+(j?'zh':'en')));
      assert.equal((page.match(/technology\.nasa\.gov\/patent\//g)||[]).length,3);
      for(const row of g.rows){
        assert.deepEqual(row,items.get(row.id));
        assert.ok(page.includes('https://technology.nasa.gov/patent/'+row.id+'"'));
      }
      if(j){
        assert.equal(rounds[i].problem,g.title[j]);
        assert.equal(rounds[i].evidence,file);
        assert.ok(rounds[i].check.includes(String(Number(g.expected.toPrecision(6)))));
      }
    }
  });
}
test('guide index, printed cases and feeds cover separate languages and distinct records',()=>{
  assert.equal(guides.length,20);
  assert.equal(new Set(guides.flatMap(g=>g.rows.map(r=>r.id))).size,60);
  assert.equal(new Set(guidePaths).size,42);
  assert.equal(rounds.length,guides.length);
  assert.equal(compute('constructor',[4]),null);
  for(const dir of ['','zh/']){
    const index=read('public/guides/'+dir+'index.html');
    const rss=read('public/guides/'+dir+'feed.xml');
    assert.equal((rss.match(/<item>/g)||[]).length,20);
    assert.ok(index.includes('application/rss+xml'));
    for(const g of guides){
      const path='/guides/'+dir+g.slug+'/';
      assert.ok(index.includes('href="'+path+'"'));
      assert.ok(rss.includes('<guid>'+prefix+path+'</guid>'));
    }
  }
  assert.ok(read('public/guides/style.css').includes('@media print'));
});

test('fractional counts, zero denominators and floating-point equality stay within the model',()=>{
  assert.equal(compute('lidar-overlap',[0.4,0.1,0]),4);
  assert.equal(compute('lidar-overlap',[0.401,0.1,0]),5);
  assert.equal(compute('joint-clearance',[0.3,0.1,0.2]),0);
  assert.equal(compute('field-kits',[2,1.5,0]),null);
  assert.equal(compute('solar-yield',[2,0,1]),null);
  assert.equal(compute('assembly-time',[4,2,1]),2);
  assert.equal(compute('dust-recovery',[20,10,22]),120);
});
