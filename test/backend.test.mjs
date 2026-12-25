import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../src/worker.js';
import { normalize, refresh, terms } from '../src/nasa.js';

// Exercise the SQL in the real migrations, with D1's batch rollback semantics.
function setup(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const dir = new URL('../migrations/', import.meta.url);
  for (const name of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(new URL(name, dir), 'utf8'));
  }
  function prepare(sql, params = []) {
    const statement = sqlite.prepare(sql);
    return {
      bind: (...values) => prepare(sql, values),
      first: () => statement.get(...params) ?? null,
      all: () => ({ results: statement.all(...params) }),
      run: () => statement.run(...params),
    };
  }
  function batch(statements) {
    sqlite.exec('BEGIN');
    try {
      const results = statements.map(statement => statement.run());
      sqlite.exec('COMMIT');
      return results;
    } catch (err) {
      sqlite.exec('ROLLBACK');
      throw err;
    }
  }
  const DB = { prepare, batch };
  const env = { DB, FORM_LIMIT: { limit: () => ({success:true}) },
    METRIC_LIMIT: { limit: () => ({success:true}) } };
  const origin = 'https://unit.example';
  function api(path, data, overrides = {}) {
    const body = data === undefined ? undefined : JSON.stringify(data);
    const headers = new Headers({origin, 'content-type':'application/json', ...overrides.headers});
    if (body) headers.set('content-length', String(Buffer.byteLength(body)));
    const req = new Request(origin + '/api/' + path,
      { method: overrides.method || (body ? 'POST' : 'GET'), headers, body });
    return worker.fetch(req, env, {});
  }
  const rows = sql => sqlite.prepare(sql).all().map(row => ({...row}));
  return { sqlite, DB, env, api, rows };
}

const entry = (n, title = 'Power cell ' + n, center = 'JSC') => [
  '', 'MSC-TOPS-' + n, title, '<span>Charge</span> &amp; balance.', '', 'Energy', '', '', '', center,
];
const feed = (...results) => async () => Response.json({ total:results.length, results });
const pilot = { email:'engineer@example.test', consent:true, language:'zh', plan:'pilot' };

test('NASA records are cleaned, deduplicated by technology ID and isolated from FAA results', () => {
  const results = [entry(1), entry(1, '<b>Battery</b>'), entry(2,'Excluded','faa')];
  assert.deepEqual(normalize({results, total:3}), [{
    id:'MSC-TOPS-1', title:'Battery', summary:'Charge & balance.', category:'Energy', center:'JSC',
  }]);
  assert.throws(() => normalize({results:[entry('../malformed')],total:1}), /invalid_record/);
});

test('hourly refresh uses UTC and a fixed public term, prunes expired data and updates memberships', async t => {
  const { DB, env, rows, sqlite, api } = setup(t);
  assert.equal(terms.length, 24);
  assert.equal(new Set(terms).size, 24);
  sqlite.prepare("INSERT INTO pilots(token_hash,email,plan,language) VALUES('recent',?,'pilot','zh')").run(pilot.email);
  await api('event', {event:'watch'});
  sqlite.exec(`
    INSERT INTO pilots VALUES ('old','stale@example.test','pilot','en',datetime('now','-31 days'));
    INSERT INTO events VALUES (date('now','-401 days'),'save',9);
  `);
  const upstream = t.mock.method(globalThis,'fetch',feed(entry(1),entry(2),entry(3)));
  await worker.scheduled({scheduledTime:Date.UTC(2027,0,1,23,17)},env);
  assert.equal(upstream.mock.callCount(),1);
  assert.equal(upstream.mock.calls[0].arguments[0], 'https://technology.nasa.gov/api/api/patent/'+terms[23]);
  assert.deepEqual(rows('SELECT email FROM pilots'), [{email:pilot.email}]);
  assert.deepEqual(rows('SELECT event FROM events'), [{event:'watch'}]);

  await refresh(DB, terms[0], feed(entry(2)));
  await refresh(DB, terms[23], feed(entry(1,'Revised'),entry(4)));
  // #2 remains through a different feed; #3 is orphaned.
  assert.deepEqual(rows("SELECT json_extract(doc,'$.title') AS title FROM catalog ORDER BY id"),
    [{title:'Revised'},{title:'Power cell 2'},{title:'Power cell 4'}]);
  assert.deepEqual(rows('SELECT term,id FROM topics ORDER BY id'), [
    {term:terms[23],id:'MSC-TOPS-1'}, {term:terms[0],id:'MSC-TOPS-2'}, {term:terms[23],id:'MSC-TOPS-4'},
  ]);
});

test('invalid feeds preserve the last successful catalog, then a valid retry clears the failure', async t => {
  const { DB, rows } = setup(t);
  const term = terms[0];
  const good = feed(entry(1), entry(2), entry(3));
  await refresh(DB,term,good);
  const snapshot = () => [rows('SELECT * FROM catalog'), rows('SELECT * FROM topics'),
    rows('SELECT checked, count FROM syncs')];
  const before = snapshot();
  for (const [fetcher, reason] of [
    [async () => new Response(null,{status:503}), 'upstream_503'],
    [async () => Response.json({total:3,results:[entry(1)]}), 'incomplete_feed'],
    [feed(), 'incomplete_feed'],
    [feed(entry(1)), 'unexpected_drop'],
    [feed(entry(1),entry(2),entry(3,'')), 'invalid_record'],
    [async () => { throw Error('private error'); }, 'sync_error'],
  ]) {
    await assert.rejects(refresh(DB,term,fetcher), {message:reason});
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(rows('SELECT failure FROM syncs'), [{failure:reason}]);
  }
  await refresh(DB,term,good);
  assert.deepEqual(rows('SELECT failure FROM syncs'), [{failure:null}]);
  let called = false;
  await assert.rejects(refresh(DB,'customer query',()=>{called=true;}), /bad_term/);
  assert.equal(called,false);
});

test('later write failure rolls back all earlier chunks and topic changes', async t => {
  const { DB, rows, sqlite } = setup(t);
  const term = terms[0];
  await refresh(DB,term,feed(entry(1)));
  sqlite.exec(`CREATE TRIGGER stop_sync BEFORE INSERT ON syncs BEGIN
    SELECT RAISE(ABORT, 'synthetic sync failure') WHERE NEW.count > 0;
    END;`);
  const next = Array.from({length:85}, (_,i) => entry(i+2));
  await assert.rejects(refresh(DB,term,feed(...next)), /sync_error/);
  assert.deepEqual(rows('SELECT id FROM catalog'), [{id:'MSC-TOPS-1'}]);
  assert.deepEqual(rows('SELECT id FROM topics'), [{id:'MSC-TOPS-1'}]);
  assert.deepEqual(rows('SELECT count,failure FROM syncs'), [{count:1,failure:'sync_error'}]);
});

test('new pilot submissions are retired while legacy holders can revoke privately', async t => {
  const { DB, rows, api, sqlite } = setup(t);
  assert.equal((await api('pilot',pilot)).status,410);
  assert.deepEqual(rows('SELECT * FROM pilots'),[]);
  const token=crypto.randomUUID();
  const {hash}=await import('../src/commerce.js');
  sqlite.prepare("INSERT INTO pilots(token_hash,email,plan,language) VALUES(?,?,'pilot','zh')").run(await hash(token),pilot.email);
  const [stored] = rows('SELECT email,plan,language,token_hash FROM pilots');
  assert.match(stored.token_hash,/^[a-f0-9]{64}$/);
  assert.equal((await api('pilot')).status,405);
  assert.equal((await api('health')).status,503);
  assert.equal((await api('catalog')).status,503);
  for (const term of terms) await refresh(DB,term,feed(entry(9)));
  for (const path of ['health','catalog']) {
    const response = await api(path);
    assert.equal(response.status,200);
    const text = await response.text();
    for (const privateValue of [pilot.email,token,stored.token_hash]) assert.ok(!text.includes(privateValue));
    const result = JSON.parse(text);
    if (path==='catalog') assert.equal(result.rows[0].id,'MSC-TOPS-9');
    else assert.equal(result.recent,24);
  }
  sqlite.exec("UPDATE syncs SET checked=datetime('now','-37 hours')");
  assert.equal((await api('health')).status,503);
  assert.equal((await api('pilot',{token:crypto.randomUUID()},{method:'DELETE'})).status,200);
  assert.equal(rows('SELECT email FROM pilots').length,1);
  for (let attempt=0; attempt<2; attempt++) {
    assert.equal((await api('pilot',{token},{method:'DELETE'})).status,200);
    assert.deepEqual(rows('SELECT * FROM pilots'),[]);
  }
});

test('purchases require same origin, JSON, bounded size, agreement and availability', async t => {
  const {env,api,rows}=setup(t);
  for (const [patch,status,headers] of [
    [{},403,{origin:'https://unrelated.example'}],
    [{},415,{'content-type':'text/plain'}],
    [{extra:'a'.repeat(1025)},413],
    [{agreed:false},400],[{agreed:'true'},400],[{},503],
  ]) assert.equal((await api('buy',{agreed:true,...patch},{headers})).status,status);
  env.FORM_LIMIT.limit=()=>({success:false});
  assert.equal((await api('buy',{agreed:true})).status,429);
  assert.deepEqual(rows('SELECT * FROM orders'),[]);
});

test('events count daily actions only and reject free text or unknown event names', async t => {
  const { env, api, rows } = setup(t);
  for (const event of ['search','search','no_result','watch','save','export','pilot_open','brief_click']) {
    assert.equal((await api('event',{event,query:'sensitive'})).status,200);
  }
  assert.equal((await api('event',{event:'sensitive'})).status,400);
  env.METRIC_LIMIT.limit=()=>({success:false});
  assert.equal((await api('event',{event:'search'})).status,429);
  assert.equal(rows('SELECT * FROM events').length,7);
  for(const event of ['fit_cell','fit_joint','fit_portfolio','fit_other','fit_share','fit_review','fit_handoff']){
    assert.equal((await api('event',{event})).status,429);
  }
  env.METRIC_LIMIT.limit=()=>({success:true});
  for(const event of ['fit_cell','fit_joint','fit_portfolio','fit_other','fit_share','fit_review','fit_handoff']){
    assert.equal((await api('event',{event})).status,200);
  }
  assert.equal((await api('event',{event:'fit_somecompany'})).status,400);
  assert.equal(rows('SELECT * FROM events').length,14);
  assert.deepEqual(rows("SELECT total FROM events WHERE event='brief_click'"),[{total:1}]);
  assert.deepEqual(rows("SELECT total FROM events WHERE event='search'"),[{total:2}]);
  assert.ok(!JSON.stringify(rows('SELECT * FROM events')).includes('sensitive'));
});

test('observations distinguish entry, changed content and disappearance from all feeds', async t=>{
  const {DB,api}=setup(t);
  for(const term of terms) await refresh(DB,term,feed(entry(1)));
  const log=async()=> (await (await api('catalog')).json()).changes.map(x=>[x.id,x.action]);
  assert.deepEqual(await log(),[]);
  await refresh(DB,terms[0],feed(entry(1),entry(2),entry(3)));
  await refresh(DB,terms[0],feed(entry(1),entry(2,'New')));
  assert.deepEqual(await log(),[
    ['MSC-TOPS-3','removed'],['MSC-TOPS-2','edited'],['MSC-TOPS-3','added'],['MSC-TOPS-2','added']
  ]);
});

test('scheduled ticks skip completed topics and defer transient errors before retrying',async t=>{
  const {env,sqlite}=setup(t);
  const api=t.mock.method(globalThis,'fetch',feed(entry(1)));
  const event={scheduledTime:Date.UTC(2026,11,24,2,5)};
  await worker.scheduled(event,env);
  await worker.scheduled(event,env);
  assert.equal(api.mock.callCount(),1);
  sqlite.exec("UPDATE syncs SET failure='sync_error'");
  await worker.scheduled(event,env);
  assert.equal(api.mock.callCount(),1);
  sqlite.exec("UPDATE syncs SET attempted=datetime('now','-16 minutes')");
  await worker.scheduled(event,env);
  assert.equal(api.mock.callCount(),2);
});
