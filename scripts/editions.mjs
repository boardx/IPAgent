import {guides} from './guides.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.equal(guides.length,20);
const cards=guides.map(({slug,title,context,check,rows,metric,fields,equation,expected,art})=>({
  slug,title,context,check,ids:rows.map(r=>r.id),metric,fields,equation,expected,art
}));
assert.equal(new Set(cards.map(c=>c.slug)).size,20);
for(const {slug,ids,art} of cards){
  assert.ok(/^[a-z0-9-]+$/.test(slug) && /^[a-z0-9-]+$/.test(art));
  assert.ok(ids.every(id=>/^[A-Z0-9-]+$/.test(id)) && new Set(ids).size===3);
}
await writeFile('src/edition-cards.json',JSON.stringify(cards,null,2)+'\n');
