// Local, private monthly aggregate reconciliation. This file is never served,
// never joined to prospects, and never inferred from website previews.
import {readFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {price, target, monthLabels} from './revenue.mjs';
import {cents,reconcile} from './mix.mjs';

const counts=['qualified_visits','paid_orders','delivered_orders'];
const costs=['refunds_usd','processing_fees_usd','delivery_cost_usd','acquisition_cost_usd','fixed_opex_usd'];
const money=[...costs,'cash_collected_usd'];
const plans=Object.keys(cents);
const legacyFields=[...counts,...money];
const mixedFields=['qualified_visits',...plans,'delivered_orders',...money];
const header=columns=>['month',...columns].join(',');
const blank=columns=>[header(columns),...monthLabels.map(m=>m+','.repeat(columns.length))].join('\n')+'\n';
export const template=()=>blank(legacyFields);
export const mixedTemplate=()=>blank(mixedFields);

function toCents(value){
  const [dollars,fraction='']=value.split('.');
  return Number(dollars+fraction.padEnd(2,'0'));
}

export function progress(text){
  const [heading,...lines]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  const mixed=heading===header(mixedFields);
  const fields=mixed?mixedFields:legacyFields;
  if(heading!==header(fields)||lines.length!==12)throw Error('保留自助订单模板的列名和 12 行月份。');
  const totals=Object.fromEntries(fields.map(key=>[key,0]));
  let closed=0,unknownVisits=false;
  lines.forEach((line,i)=>{
    const [month,...values]=line.split(',').map(x=>x.trim());
    if(month!==monthLabels[i]||values.length!==fields.length)throw Error('请按月份依次填写，金额不要包含千位分隔符。');
    if(values.every(v=>!v))return;
    if(i!==closed)throw Error('请从一月起按顺序关账。');
    values.forEach((s,j)=>{
      const key=fields[j], count=counts.includes(key)||plans.includes(key);
      if(mixed&&key==='qualified_visits'&&!s){unknownVisits=true;return}
      const pattern=count?/^\d+$/:key==='cash_collected_usd'?/^-?\d+(?:\.\d{1,2})?$/:/^\d+(?:\.\d{1,2})?$/;
      if(!pattern.test(s))throw Error('已关账月份必须完整。数量填非负整数，金额至多两位小数，仅净划款可为负数。');
      const value=count?Number(s):toCents(s);
      totals[key]+=value;
      if(!Number.isSafeInteger(totals[key]))throw Error('金额或数量超出可安全计算的范围。');
    });
    closed++;
  });
  if(!closed)return {status:'尚无已关账月份，订单、销售额、回款与利润未知。'};
  // Count only unique final live payments, including those subsequently refunded.
  // Amounts are kept in cents. Actual net payouts are a separate cash measure.
  if(mixed){
    const paid=reconcile(plans.map(plan=>({plan,count:totals[plan],amount_cents:cents[plan]})));
    totals.paid_orders=paid.orders;
    totals.gross_sales_usd=paid.gross;
  }else totals.gross_sales_usd=totals.paid_orders*price*100;
  totals.net_sales_usd=totals.gross_sales_usd-totals.refunds_usd;
  totals.operating_profit_usd=costs.reduce((sum,key)=>sum-totals[key],totals.gross_sales_usd);
  const result={through:monthLabels[closed-1],months_remaining:12-closed};
  for(const [key,value] of Object.entries(totals)){
    if(!Number.isSafeInteger(value))throw Error('合计超出可安全计算的范围。');
    result[key]=counts.includes(key)||plans.includes(key)?value:value/100;
  }
  if(unknownVisits)result.qualified_visits=null;
  for(const key of ['gross_sales_usd','operating_profit_usd']){
    const gap=Math.max(0,target*100-totals[key]);
    if(!Number.isSafeInteger(gap))throw Error('差额超出可安全计算的范围。');
    result['gap_'+key]=gap/100;
    result['required_monthly_'+key]=result.months_remaining?Math.ceil(gap/result.months_remaining)/100:null;
  }
  if(mixed){
    const gap=Math.max(0,target*100-totals.gross_sales_usd);
    result.orders_if_only_one_plan=Object.fromEntries(plans.map(plan=>[plan,Math.ceil(gap/cents[plan])]));
  }else result.orders_remaining_to_gross_goal=Math.ceil(result.gap_gross_sales_usd/price);
  return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  // Separate from all previous templates, even on an existing installation.
  const legacy=process.argv.includes('--legacy');
  const file=new URL(legacy?'../.local/self-service-2027.csv':'../.local/mixed-2027.csv',import.meta.url);
  const model=legacy?template:mixedTemplate;
  if(process.argv.includes('--init')){
    mkdirSync(new URL('../.local/',import.meta.url),{recursive:true});
    if(!existsSync(file))writeFileSync(file,model(),{flag:'wx',mode:0o600});
  }
  const text=existsSync(file)?readFileSync(file,'utf8'):model();
  if(text.replace(/^\uFEFF/,'').split(/\r?\n/)[0]!==model().split('\n')[0])
    throw Error('模板与对账模式不一致，请核对文件。');
  console.log(JSON.stringify(progress(text),null,2));
}
