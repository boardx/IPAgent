import { normalize, terms } from '../src/nasa.js';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
await mkdir('.local/nasa',{recursive:true});
const rows = new Map(), sql = [], dates = [];
const quote = v => "'" + v.replaceAll("'","''") + "'";
for(const term of terms) {
  const file = '.local/nasa/'+term+'.json';
  if(process.argv.includes('--download')) {
    const res = await fetch('https://technology.nasa.gov/api/api/patent/'+term,{signal:AbortSignal.timeout(30000)});
    if(!res.ok) throw Error(term+' HTTP '+res.status);
    const body=await res.json();
    normalize(body);
    await writeFile(file,JSON.stringify(body));
  }
  const items=normalize(JSON.parse(await readFile(file,'utf8')));
  const when=(await stat(file)).mtime.toISOString().slice(0,19).replace('T',' ');
  dates.push(when);
  sql.push(`INSERT OR IGNORE INTO syncs(term,checked,count) VALUES('${term}','${when}',${items.length});`);
  for(const r of items) {
    if(!rows.has(r.id)) {
      rows.set(r.id,r);
      sql.push(`INSERT OR IGNORE INTO catalog(id,doc) VALUES('${r.id}',${quote(JSON.stringify(r))});`);
    }
    sql.push(`INSERT OR IGNORE INTO topics(term,id) VALUES('${term}','${r.id}');`);
  }
}
await writeFile('.local/seed.sql',[...sql.filter(s=>!s.includes('INTO syncs(')),...sql.filter(s=>s.includes('INTO syncs('))].join('\n')+'\n');
await writeFile('public/catalog.json',JSON.stringify({checked:dates.sort()[0],rows:[...rows.values()]}));
console.log(rows.size,'unique NASA technologies across',terms.length,'topics');
