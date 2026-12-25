export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const allowedSource=x=>['home','case','daily','evidence','protect','experts','invite','partner','repeat','decision','sample','library'].includes(x)?x:'direct'
export const isDemo=b=>b.topic==='luggage'&&b.priority==='performance'&&b.secondary==='retrofit'&&b.stage==='prototype'&&b.market==='US'
export const keyOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
export const refOK=s=>/^P199_[a-f0-9]{32}$/.test(s)||/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)
export function ingress(fragment){
  if(!fragment.startsWith('#'))return {}
  const p=new URLSearchParams(fragment.slice(1))
  if(keyOK(p.get('access')))return {key:p.get('access')}
  if(keyOK(p.get('quote')))return {code:p.get('quote')}
  if(/^cs_live_[A-Za-z0-9]{20,220}$/.test(p.get('session')))return {session:p.get('session')}
  return {}
}
// Never take customer text, consent, prices or payment destinations from a query.
export function preferences(p){
  if(!['torque','battery','luggage','cup','solar'].includes(p.get('topic')))return {}
  const a=p.get('priority'),b=p.get('secondary'),stage=p.get('stage'),market=p.get('market')
  const keys=['cost','performance','retrofit','reliability']
  if(!keys.includes(a)||!keys.includes(b)||a===b||!['prototype','production','review'].includes(stage)||
    !['US','CN','JP','EP','KR','other'].includes(market))return {}
  return {priority:a,secondary:b,stage,market}
}
export function checkedCheckout(url,quote) {
  try{
    const u=new URL(url)
    if(/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+\?client_reference_id=P199_[a-f0-9]{32}$/.test(url)&&u.searchParams.get('client_reference_id')===quote)return u.href
  }catch{}
  return null
}
export function asBrief(form){
  const {topic,priority,secondary,stage,market}=form
  const basic={topic,priority,secondary,stage,market}
  if(topic!=='custom')return basic
  return {...basic,question:form.question.trim(),records:form.records.map(r=>({
    id:r.id.trim().toUpperCase().replace(/[ ,._/-]/g,''),title:r.title.trim(),locator:r.locator.trim(),excerpt:r.excerpt.trim()
  }))}
}
