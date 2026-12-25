// One entry per unique paid order, aggregated by immutable plan and charged amount.
// All money values are integer USD cents. No network calls or access identifiers.
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {target,assumptions} from './revenue.mjs';

export const cents=Object.freeze({sheet7_v1:4900,battery30_v1:49000,torque30_v1:49000,scout90_v1:250000});
const safe=value=>{
  if(!Number.isSafeInteger(value))throw new Error('Expected safe integer');
  return value;
};
const units=value=>{
  if(safe(value)<0)throw new Error('Negative value');
  return value;
};
const charge=(gross,bps)=>{
  if(units(bps)>10000)throw new Error('Rate exceeds 100%');
  return Math.round(units(gross*bps)/10000);
};

// Input is a de-duplicated live aggregate before reversals. No estimate is
// substituted for actual losses, bank settlement, or unobserved activity.
export function reconcile(rows){
  const used=new Set();
  let gross=0,orders=0;
  for(const {plan,amount_cents,count} of rows){
    if(!Object.hasOwn(cents,plan)||amount_cents!==cents[plan]||used.has(plan))
      throw new Error('Check unique groups, plan and amount');
    used.add(plan);
    orders=units(orders+units(count));
    gross=units(gross+count*amount_cents);
  }
  return {orders,gross,gap:Math.max(0,target*100-gross)};
}

export const terms=Object.freeze({
  fixed:assumptions.fixedPerMonth*1200,
  processing:assumptions.processingRate*10000,
  refunds:assumptions.refundRate*10000,
  perVisit:0,visitsPerOrder:100,
});
const delivery={sheet7_v1:100,battery30_v1:500,torque30_v1:500,scout90_v1:2000};
export function unit(plan,overrides={}){
  const {processing,refunds}=Object.assign({},terms,overrides);
  if (!Object.hasOwn(cents,plan))throw new Error('Unknown plan');
  const price=cents[plan], fees=charge(price,processing), loss=charge(price,refunds);
  return {price,fees,loss,delivery:delivery[plan],margin:price-fees-loss-delivery[plan]};
}

const gcd=(a,b)=>b===0?a:gcd(b,a%b);
// One topic order can cover either product. The two topic prices and
// modeled cost assumptions are equal, so the split does not affect thresholds.
export function basket(ratio,overrides={}){
  const {visitsPerOrder,perVisit}=Object.assign({},terms,overrides);
  if(!Array.isArray(ratio)||ratio.length!==3||!units(visitsPerOrder))
    throw new Error('Use three weights and a positive visit count');
  const divisor=Array.from(ratio,units).reduce(gcd);
  if(!divisor)throw new Error('Empty basket');
  const mix=ratio.map(n=>n/divisor);
  const rows=['sheet7_v1','battery30_v1','scout90_v1'].map(plan=>unit(plan,overrides));
  const sum=k=>units(rows.reduce((s,row,i)=>s+mix[i]*row[k],0));
  const orders=units(mix.reduce((s,v)=>s+v,0));
  const visits=units(orders*visitsPerOrder);
  const gross=sum('price'),fees=sum('fees'),loss=sum('loss'),delivery=sum('delivery');
  const acquisition=units(visits*units(perVisit));
  const margin=safe(gross-fees-loss-delivery);
  const maxVisitCents=margin>=0?Math.floor(margin/visits):null;
  return {mix,orders,visits,gross,fees,loss,delivery,acquisition,margin,
    contribution:safe(margin-acquisition),maxVisitCents};
}

export function thresholds(ratio,overrides={}){
  const fixed=units(overrides.fixed??terms.fixed);
  const b=basket(ratio,overrides);
  const reach=blocks=>{
    if(blocks===null)return null;
    const scale=v=>safe(blocks*v);
    return {
      blocks,counts:b.mix.map(scale),orders:scale(b.orders),visits:scale(b.visits),
      gross:scale(b.gross),profit:safe(scale(b.contribution)-fixed)
    };
  };
  const toProfit=amount=>amount===0?0:b.contribution>0?Math.ceil(amount/b.contribution):null;
  const goal=target*100;
  return {basis:b,grossGoal:reach(Math.ceil(goal/b.gross)),
    breakEven:reach(toProfit(fixed)),profitGoal:reach(toProfit(safe(fixed+goal)))};
}

export const scenarios=[
  ['全部为工作表',[1,0,0]],
  ['全部为单课题',[0,1,0]],
  ['全部为双课题',[0,0,1]],
  ['工作表为主',[90,9,1]],
  ['三档混合',[7,2,1]],
  ['团队采购较多',[2,2,1]],
  ['购买率 2.5%',[7,2,1],{visitsPerOrder:40}],
  ['退款损失 8%',[7,2,1],{refunds:800}],
  ['每次访问 0.50 美元',[7,2,1],{perVisit:50}],
  ['每次访问 4 美元',[7,2,1],{perVisit:400}],
];
const fmt=n=>n==null?'无解':(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function scenarioTable(){
  const lines=[
    '| 假设 | 订单比例 | 访问成本上限 | 保本订单 | 销售目标订单 | 此时经营利润 | 利润目标订单 | 利润目标合格访问 |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
  ];
  for(const [label,ratio,override] of scenarios){
    const {basis:b,breakEven,grossGoal,profitGoal}=thresholds(ratio,override);
    lines.push('| '+[label,b.mix.join(' / '),fmt(b.maxVisitCents),breakEven?.orders??'无解',
      grossGoal.orders,fmt(grossGoal.profit),profitGoal?.orders??'无解',profitGoal?.visits??'无解'].join(' | ')+' |');
  }
  return lines.join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(scenarioTable());
}
