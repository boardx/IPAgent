// Reverse plans share the forward model's price, allowances and fixed costs.
// Rates below imply an integer number of qualified visits per order.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assumptions, price, target, toCsv, unitCosts} from './revenue.mjs';

export function estimate(conversion,costPerVisit){
  const visitsPerOrder=1/conversion;
  assert.ok(Number.isSafeInteger(visitsPerOrder) && visitsPerOrder>0);
  const {margin}=unitCosts({...assumptions,costPerVisit});
  const cac=costPerVisit*visitsPerOrder;
  const contribution=margin-cac;
  const annualFixed=assumptions.fixedPerMonth*12;
  const grossOrders=Math.ceil(target/price);
  const goalOrders=contribution>0?Math.ceil((target+annualFixed)/contribution):null;
  return {
    conversion_rate:conversion, cost_per_qualified_visit_usd:costPerVisit, acquisition_cost_per_order_usd:cac,
    contribution_per_order_usd:contribution, annual_fixed_usd:annualFixed,
    orders_for_1m_gross:grossOrders, visits_for_1m_gross:grossOrders*visitsPerOrder,
    operating_profit_at_1m_gross_usd:grossOrders*contribution-annualFixed,
    break_even_orders:contribution>0?Math.ceil(annualFixed/contribution):null,
    orders_for_1m_operating_profit:goalOrders,
    visits_for_1m_operating_profit:goalOrders===null?null:goalOrders*visitsPerOrder,
    gross_sales_at_profit_goal_usd:goalOrders===null?null:goalOrders*price,
    operating_profit_at_goal_usd:goalOrders===null?null:goalOrders*contribution-annualFixed,
  };
}

export const sensitivity=()=>[0.005,0.01,0.025,0.05,0.1].flatMap(rate=>
  [10,20,30].map(cost=>estimate(rate,cost)));

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const plans=sensitivity();
  writeFileSync(new URL('../docs/profit-target-2027.csv',import.meta.url),toCsv(plans));
  console.table(plans.filter(p=>p.cost_per_qualified_visit_usd===assumptions.costPerVisit));
}
