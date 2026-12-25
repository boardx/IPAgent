// Plan IDs are versioned Stripe metadata and D1 entitlements. Never accept
// a price, term, topic scope or destination URL supplied by the browser.
export const defaultPlan = 'scout90_v1';
export const plans = {
  scout90_v1: {
    amount:250000, days:90, prefix:'', topics:['battery','torque'],
    en:'Both research reports and catalog monitoring',
    zh:'电芯检测与关节扭矩两份报告及目录监测',
  },
  battery30_v1: {
    amount:49000, days:30, prefix:'BATTERY_', topics:['battery'],
    en:'Battery cell inspection report and catalog monitoring',
    zh:'电芯检测单课题报告及目录监测',
  },
  torque30_v1: {
    amount:49000, days:30, prefix:'TORQUE_', topics:['torque'],
    en:'Robot joint torque report and catalog monitoring',
    zh:'机器人关节扭矩单课题报告及目录监测',
  },
  sheet7_v1: {
    amount:4900, days:7, prefix:'SHEET_', topics:[],
    en:'One worksheet for three technologies of your choice',
    zh:'自选三项技术对比工作表一份',
  },
};

export const knownPlan = id => typeof id==='string' && Object.hasOwn(plans,id);
export const pricePoints = new Set(Object.values(plans).map(plan=>plan.amount));

export function paymentLink(env,id) {
  const {prefix}=plans[id];
  const link=env[prefix+'LINK_ID'];
  const url=env[prefix+'PAY_URL'];
  // A configuration collision should never send a customer to another tier.
  const unique=Object.values(plans).every(other=>other.prefix===prefix ||
    (env[other.prefix+'LINK_ID']!==link && env[other.prefix+'PAY_URL']!==url));
  return {link,url,configured:unique && /^plink_[A-Za-z0-9]+$/.test(link) &&
    /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/.test(url)};
}

export function checkoutPlan(env,data) {
  const id=data.metadata?.offer;
  if(data.metadata?.service!=='ipagent' || !knownPlan(id) || data.currency!=='usd')return;
  const {amount,prefix}=plans[id];
  const link=env[prefix+'LINK_ID'];
  // Fulfil signed purchases even if an operator later disables the public CTA.
  if(link && data.payment_link===link && data.amount_total===amount && data.amount_subtotal===amount)return id;
}
