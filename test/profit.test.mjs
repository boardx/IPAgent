import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {estimate,sensitivity} from '../scripts/profit.mjs';
import {project,scenarios,monthLabels,toCsv} from '../scripts/revenue.mjs';
import {progress,template} from '../scripts/progress.mjs';

test('one-time payments are never recharged and blank months generate no gross sales',()=>{
  const year=project({name:'test',visits:[10,10,...Array(10).fill(0)],conversion:.05});
  assert.equal(year[0].paid_orders,0);
  assert.equal(year[1].gross_sales_usd,2500);
  assert.equal(year[1].processing_allowance_usd,80);
  assert.equal(year[1].delivery_cost_usd,20);
  assert.equal(year[1].net_sales_usd,2400);
  for(const month of year.slice(2)){
    assert.equal(month.gross_sales_usd,0);
    assert.equal(month.operating_profit_usd,-2000);
  }
  assert.throws(()=>project({name:'test',visits:[1],conversion:.1}));
  assert.throws(()=>project({name:'test',visits:Array(12).fill(1),conversion:1.01}));
});

test('published 2027 scenarios reconcile to the same assumptions and all months',()=>{
  const rows=scenarios.flatMap(s=>project(s));
  assert.equal(rows.length,48);
  assert.equal(readFileSync(new URL('../docs/revenue-2027.csv',import.meta.url),'utf8'),toCsv(rows));
  assert.equal(readFileSync(new URL('../docs/profit-target-2027.csv',import.meta.url),'utf8'),toCsv(sensitivity()));
  const totals=(key)=>scenarios.map(s=>project(s).reduce((sum,row)=>sum+row[key],0));
  assert.deepEqual(totals('paid_orders'),[24,200,400,539]);
  assert.deepEqual(totals('gross_sales_usd'),[60_000,500_000,1_000_000,1_347_500]);
  assert.deepEqual(totals('operating_profit_usd'),[-16_800,276_000,736_000,1_000_100]);
  for(const row of rows){
    assert.equal(row.paid_orders*2500,row.gross_sales_usd);
    assert.equal(row.operating_profit_usd,row.gross_sales_usd-row.refund_allowance_usd-
       row.processing_allowance_usd-row.delivery_cost_usd-row.acquisition_cost_usd-row.fixed_opex_usd);
  }
});

test('profit and gross sales thresholds use minimum whole orders, with no path at a loss',()=>{
  for(const p of sensitivity()){
    assert.equal(p.orders_for_1m_gross,400);
    if(p.contribution_per_order_usd<=0){
      assert.equal(p.orders_for_1m_operating_profit,null);
      assert.equal(p.operating_profit_at_goal_usd,null);
      continue;
    }
    assert.ok(p.operating_profit_at_goal_usd>=1_000_000);
    assert.ok(p.operating_profit_at_goal_usd-p.contribution_per_order_usd<1_000_000);
    assert.equal(p.break_even_orders,Math.ceil(p.annual_fixed_usd/p.contribution_per_order_usd));
  }
  assert.equal(estimate(.05,20).orders_for_1m_operating_profit,539);
  assert.equal(estimate(.05,20).visits_for_1m_operating_profit,10_780);
  assert.equal(estimate(.025,20).orders_for_1m_operating_profit,683);
  assert.equal(estimate(.01,23).orders_for_1m_operating_profit,null);
  assert.throws(()=>estimate(0,1));
});

test('real orders, refunds, repeat downloads and cash payouts use separate measures',()=>{
  const cells=template().trim().split('\n');
  assert.ok(progress(cells.join('\n')).status);
  cells[2]='2027-02,15,0,1,200.12,0,0,0,20,-10.25';
  assert.throws(()=>progress(cells.join('\n')));
  cells[1]='2027-01,20,1,0,0,80,20.01,100,20,1500';
  const report=progress(cells.join('\n'));
  assert.equal(report.gross_sales_usd,2500);
  assert.equal(report.net_sales_usd,2299.88);
  assert.equal(report.cash_collected_usd,1489.75);
  assert.equal(report.paid_orders,1);
  assert.equal(report.delivered_orders,1);
  assert.equal(report.operating_profit_usd,2059.87);
  assert.equal(report.orders_remaining_to_gross_goal,399);
  assert.equal(report.required_monthly_operating_profit_usd,99794.02);
  cells[2]='2027-02,15,0,1,-1,0,0,0,20,-10.25';
  assert.throws(()=>progress(cells.join('\n')));
  cells[2]='2027-02,15,1.5,1,0,0,0,0,20,0';
  assert.throws(()=>progress(cells.join('\n')));
});

test('zero sales are distinct from missing actuals and a closed year has no monthly target',()=>{
  const blank=template().split('\n')[0];
  const report=progress([blank,...monthLabels.map(m=>m+',0,0,0,0,0,0,0,1,0')].join('\n'));
  assert.equal(report.through,'2027-12');
  assert.equal(report.operating_profit_usd,-12);
  assert.equal(report.required_monthly_operating_profit_usd,null);
  assert.equal(report.orders_remaining_to_gross_goal,400);
});

import {mixedTemplate} from '../scripts/progress.mjs';
test('tier ledger counts four verified plans at their own prices and separates delayed settlement',()=>{
  const ledger=mixedTemplate().trim().split('\n');
  assert.ok(progress(mixedTemplate()).status);
  ledger[1]='2027-01,100,2,1,2,1,5,0,23.08,4.50,0,100,500.50';
  ledger[2]='2027-02,,0,0,0,0,1,49,0,0,0,100,-0.55';
  const report=progress(ledger.join('\n'));
  assert.equal(report.qualified_visits,null);
  assert.equal(report.sheet7_v1,2);
  assert.equal(report.torque30_v1,2);
  assert.equal(report.paid_orders,6);
  assert.equal(report.delivered_orders,6);
  assert.equal(report.gross_sales_usd,4068);
  assert.equal(report.net_sales_usd,4019);
  assert.equal(report.operating_profit_usd,3791.42);
  assert.equal(report.cash_collected_usd,499.95);
  assert.equal(report.orders_if_only_one_plan.sheet7_v1,Math.ceil(995932/49));
  assert.equal(report.orders_if_only_one_plan.scout90_v1,Math.ceil(995932/2500));
  assert.equal(report.orders_remaining_to_gross_goal,undefined);
  ledger[1]='2027-01,100,2,1,,1,5,0,23.08,4.50,0,100,500.50';
  assert.throws(()=>progress(ledger.join('\n')));
  ledger[1]='2027-01,100,2,1,1.5,1,5,0,23.08,4.50,0,100,500.50';
  assert.throws(()=>progress(ledger.join('\n')));
});

test('a mixed year at target needs no additional sales and preserves known zero visit totals',()=>{
  const header=mixedTemplate().split('\n')[0];
  const report=progress([header,...monthLabels.map((m,i)=>m+',0,0,0,0,'+(i===0?400:0)+',0,0,0,0,0,0,0')].join('\n'));
  assert.equal(report.gross_sales_usd,1_000_000);
  assert.equal(report.qualified_visits,0);
  assert.equal(report.required_monthly_operating_profit_usd,null);
  assert.deepEqual(Object.values(report.orders_if_only_one_plan),[0,0,0,0]);
});
