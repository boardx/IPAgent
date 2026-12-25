// One fixed, public keyword per UTC hour. Never send customer queries upstream.
export const terms = [
  'battery','batteries','sensor','sensors','robotics','coating','ultrasonic','solar',
  'thermal','materials','water','manufacturing','laser','power','optics','composite',
  'energy','insulation','electronic','monitoring','cooling','fiber','wireless','corrosion',
];
const entities = { amp:'&', quot:'"', apos:"'", lt:'<', gt:'>', nbsp:' ', '#39':"'", ndash:'–', mdash:'—', reg:'®', trade:'™' };
function clean(s) {
  return typeof s === 'string' ? s.replace(/<[^>]*>/g,'').replace(/&([a-z0-9#]+);/gi,
    (m,k) => entities[k] || m).replace(/\s+/g,' ').trim() : '';
}
export function normalize(payload) {
  if (!Array.isArray(payload?.results) || !payload.results.length ||
    payload.results.length > 1200 || Number(payload.total) !== payload.results.length) {
    throw Error('incomplete_feed');
  }
  const rows = new Map();
  for (const entry of payload.results) {
    if (!Array.isArray(entry)) throw Error('invalid_record');
    if (clean(entry[9]).toLowerCase()==='faa') continue; // Separate agency, different identifiers.
    const id = clean(entry[1]), title = clean(entry[2]);
    const summary = clean(entry[3]).replace(/This NASA [Tt]echnology is available for your company to license[\s\S]*$/i,'').trim();
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+){1,5}$/.test(id) || id.length > 48 || !title || !summary)
      throw Error('invalid_record');
    rows.set(id, {id, title:title.slice(0,300), summary:summary.slice(0,3200),
      category:clean(entry[5]).slice(0,90), center:clean(entry[9]).slice(0,16)});
  }
  if (!rows.size) throw Error('incomplete_feed');
  return [...rows.values()];
}

export async function refresh(db, term, fetcher=fetch) {
  if (!terms.includes(term)) throw Error('bad_term');
  try {
    const res = await fetcher('https://technology.nasa.gov/api/api/patent/' + term,
      {redirect:'error', signal:AbortSignal.timeout(20000), headers:{Accept:'application/json'}});
    if (!res.ok) throw Error('upstream_' + res.status);
    const rows = normalize(await res.json());
    const last = await db.prepare('SELECT count FROM syncs WHERE term=?').bind(term).first();
    if (last && rows.length < last.count * 0.65) throw Error('unexpected_drop');
    const ids = JSON.stringify(rows.map(r=>r.id));
    const statements = [];
    for (let i=0;i<rows.length;i+=40) {
      statements.push(db.prepare(`INSERT INTO catalog(id,doc)
        SELECT json_extract(value,'$.id'),value FROM json_each(?) WHERE true
        ON CONFLICT(id) DO UPDATE SET doc=excluded.doc, changed=CURRENT_TIMESTAMP
        WHERE catalog.doc<>excluded.doc`).bind(JSON.stringify(rows.slice(i,i+40))));
    }
    // Replace memberships only after the entire response has passed validation.
    statements.push(
      db.prepare('DELETE FROM topics WHERE term=? AND id NOT IN (SELECT value FROM json_each(?))').bind(term,ids),
      db.prepare('INSERT OR IGNORE INTO topics(term,id) SELECT ?, value FROM json_each(?)').bind(term,ids),
      db.prepare('DELETE FROM catalog WHERE NOT EXISTS (SELECT 1 FROM topics WHERE topics.id=catalog.id)'),
      db.prepare(`INSERT INTO syncs(term,checked,count,attempted)
        VALUES(?,CURRENT_TIMESTAMP,?,CURRENT_TIMESTAMP) ON CONFLICT(term) DO UPDATE SET
        checked=excluded.checked, count=excluded.count, attempted=excluded.attempted, failure=NULL`).bind(term,rows.length)
    );
    await db.batch(statements);
    return rows.length;
  } catch (err) {
    const reason = /^(upstream_\d+|invalid_record|incomplete_feed|unexpected_drop)$/.test(err.message)
      ? err.message : 'sync_error';
    await db.prepare(`INSERT INTO syncs(term,attempted,failure) VALUES(?,CURRENT_TIMESTAMP,?)
      ON CONFLICT(term) DO UPDATE SET attempted=excluded.attempted,failure=excluded.failure`).bind(term,reason).run();
    throw Error(reason);
  }
}
