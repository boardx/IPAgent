// Planning assumptions for one self-service order. Costs are hypotheses, not
// the merchant's actual Stripe tariff, a budget approval or an earned sale.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const price = 2500;
export const target = 1_000_000;
export const monthLabels = Array.from({length:12}, (_,i)=>'2027-'+String(i+1).padStart(2,'0'));
export const assumptions = {
  refundRate: 0.04, processingRate: 0.032,
  deliveryPerOrder: 20, costPerVisit: 20, fixedPerMonth: 2000,
};
const grossPath = [20,60,120,200,300,500,600,800,1000,1200,1500,1700];
export const scenarios = [
  {name:'validation', conversion:0.01, visits:[0,0,100,100,100,200,200,200,300,300,400,500]},
  {name:'conversion_stress', conversion:0.025, visits:grossPath},
  {name:'gross_target', conversion:0.05, visits:grossPath},
  {name:'profit_target', conversion:0.05, visits:[20,60,120,240,440,700,900,1100,1300,1600,1900,2400]},
];

export function unitCosts(terms=assumptions) {
  for(const amount of [terms.fixedPerMonth, terms.deliveryPerOrder, terms.costPerVisit])
    assert.ok(Number.isSafeInteger(amount) && amount>=0);
  for(const rate of [terms.refundRate, terms.processingRate])
    assert.ok(Number.isFinite(rate) && rate>=0 && rate<=1);
  const refund = Math.round(price*terms.refundRate*100)/100;
  const processing = Math.round(price*terms.processingRate*100)/100;
  return {refund,processing,margin:price-refund-processing-terms.deliveryPerOrder};
}

export function project({name,conversion,visits},terms=assumptions) {
  assert.equal(visits.length,12);
  const bps=Math.round(conversion*10_000);
  assert.ok(conversion>=0 && conversion<=1 && bps/10_000===conversion);
  const {refund,processing}=unitCosts(terms);
  let reached=0, paid=0;
  return visits.map((n,i)=>{
    assert.ok(Number.isSafeInteger(n) && n>=0);
    // Carry fractional expected demand to the next month without ever
    // reporting a fraction of an order or adding a renewal.
    reached+=n;
    const orders=Math.floor(reached*bps/10_000)-paid;
    paid+=orders;
    const gross=orders*price;
    const acquisition=n*terms.costPerVisit;
    const delivery=orders*terms.deliveryPerOrder;
    const net=gross-refund*orders;
    return {
      scenario:name, month:monthLabels[i], qualified_visits:n, conversion_rate:conversion,
      paid_orders:orders, price_usd:price, gross_sales_usd:gross,
      refund_allowance_usd:refund*orders, net_sales_usd:net,
      processing_allowance_usd:processing*orders, delivery_cost_usd:delivery,
      acquisition_cost_usd:acquisition, fixed_opex_usd:terms.fixedPerMonth,
      operating_profit_usd:net-processing*orders-delivery-acquisition-terms.fixedPerMonth,
    };
  });
}

export function toCsv(rows){
  const fields=Object.keys(rows[0]);
  return [fields.join(','), ...rows.map(row=>fields.map(f=>row[f]??'').join(','))].join('\n')+'\n';
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const entries=scenarios.map(s=>project(s));
  writeFileSync(new URL('../docs/revenue-2027.csv',import.meta.url),toCsv(entries.flat()));
  console.table(entries.map(months=>{
    const total=key=>months.reduce((sum,row)=>sum+row[key],0);
    return {scenario:months[0].scenario, visits:total('qualified_visits'), paid:total('paid_orders'),
      grossUSD:total('gross_sales_usd'), netSalesUSD:total('net_sales_usd'),
      acquisitionUSD:total('acquisition_cost_usd'), operatingProfitUSD:total('operating_profit_usd')};
  }));
}
