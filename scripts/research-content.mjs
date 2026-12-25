import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {house} from '../src/research/house.js';
import {industry} from '../src/research/industry.js';
import {guidance} from '../src/research/demo-guidance.js';
import evidence from '../src/evidence.json' with {type:'json'};

const sha = text => createHash('sha256').update(text).digest('hex');
export function contentRows(topics,advice,cards) {
  const values = [...topics.map(t=>['project:'+t.id,t]),['guidance',advice],
    ['legacy:battery',cards.battery],['legacy:torque',cards.torque]];
  if(topics.length!==5 || new Set(values.map(([key])=>key)).size!==8 ||
    topics.some(t=>t.records.length!==5) || cards.battery.length!==5 || cards.torque.length!==5)
    throw Error('Incomplete research release');
  return values.map(([name,data])=>{
    const body=JSON.stringify(data);
    return {name,body,sha256:sha(body)};
  });
}
export const demoRows=()=>contentRows([...house,...industry],guidance,evidence);
export const insertSQL='INSERT INTO research_content(release,name,body,sha256) VALUES(?,?,?,?) ON CONFLICT(release,name) DO NOTHING';
export function seedSQL(rows,release) {
  const quote=s=>"'"+s.replaceAll("'","''")+"'";
  return rows.map(({name,body,sha256})=>{
    const values=[release,name,body,sha256].map(quote);
    return insertSQL.replace('?,?,?,?',()=>values.join(','))+';';
  }).join('\n')+'\n';
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  mkdirSync('.local',{recursive:true});
  writeFileSync('.local/research-demo.sql',seedSQL(demoRows(),'demo'),{mode:0o600});
  console.log('Demo content prepared for local D1.');
}
