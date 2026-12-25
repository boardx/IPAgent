// Only server code selects document names. No request can set the release.
export async function contentReady(env) {
  if (!env.RESEARCH_RELEASE || env.RESEARCH_RELEASE==='demo') return false;
  const row=await env.DB.prepare('SELECT count(*) AS n FROM research_content WHERE release=?')
    .bind(env.RESEARCH_RELEASE).first();
  return row?.n===8;
}

export async function loadContent(env,name) {
  if(!env.RESEARCH_RELEASE)throw Error('Research release not configured');
  const row=await env.DB.prepare('SELECT body,sha256 FROM research_content WHERE release=? AND name=?')
    .bind(env.RESEARCH_RELEASE,name).first();
  if(!row)throw Error('Missing research document');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.body));
  const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(hex!==row.sha256)throw Error('Invalid research document');
  return JSON.parse(row.body);
}
