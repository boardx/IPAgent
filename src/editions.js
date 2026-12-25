import cards from './edition-cards.json' with {type:'json'};
import {patentLessonAt} from './patent-lessons.js';

// Product research and publishing run independently from lead generation.
// Never select an audience using personal details or expose the metric inputs.
export const audiences=['students','founders','engineers','investors','consulting'];
const routes=['example','matrix','plans'];
export function decide(previous,events={}){
  const index=previous.length;
  if(index>=100)return null;
  const card=patentLessonAt(index);
  const used=previous.filter(p=>p.slug===card.slug).map(p=>p.audience);
  const audience=card.audience;
  if(used.includes(audience))throw Error('edition schedule mismatch');
  // Old clicks described different destinations. Do not transfer them to the new series.
  if(index && !previous.at(-1).slug.startsWith('ip-'))events={};
  const values=[events.daily_case||0,events.daily_workbook||0,events.daily_plans||0];
  const views=events.daily_view||0;
  const max=Math.max(...values);
  // Rotate while sparse. Keep exposing alternatives even when there is a signal.
  const feedback=views>=10 && max>=3 && max<=views && values.filter(v=>v===max).length===1 && index%4!==0;
  const route=routes[feedback?values.indexOf(max):index%3];
  return {number:index+1,slug:card.slug,audience,route,
    basis:JSON.stringify({mode:feedback?'prior_clicks':'rotation',views,values})};
}

export async function publish(db,now) {
  const day=new Date(now).toISOString().slice(0,10);
  const previous=(await db.prepare('SELECT day,number,slug,audience FROM editions ORDER BY number').all()).results;
  if(previous.length>=100||previous.at(-1)?.day>=day)return;
  const stats=previous.length?(await db.prepare(
    "SELECT event,total FROM events WHERE day=? AND event IN ('daily_case','daily_workbook','daily_plans','daily_view')"
  ).bind(previous.at(-1).day).all()).results:[];
  const choice=decide(previous,Object.fromEntries(stats.map(r=>[r.event,r.total])));
  return db.prepare(`INSERT INTO editions(number,day,slug,audience,route,basis)
    VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING number`)
    .bind(choice.number,day,choice.slug,choice.audience,choice.route,choice.basis).first();
}
export const cardFor=slug=>cards.find(c=>c.slug===slug);
