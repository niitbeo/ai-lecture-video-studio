import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {computeNpvIrr} from '../../src/core/domain-validators';

const context={window:{FinanceViz:undefined as unknown as {computeNpvIrr(cfs:number[],r:number):{irrPct:number;npv:number;pvs:number[]}}}};
vm.runInNewContext(await fs.readFile('public/vendor/finance-viz.js','utf8'),context);
const engine=context.window.FinanceViz,records=[];
for(const periods of [1,2,3,6,12]){
 for(const growth of [.25,.95,1,1.1,1.5,5]){
  for(const discount of [-25,0,10,125]){
   // A single initial investment and single terminal payment have a closed-form return.
   const first=1.25,terminal=first*growth**periods;
   const cashflows=[-first,...Array(periods-1).fill(0),terminal];
   const discounted=terminal/(1+discount/100)**periods;
   const expectedNpv=discounted-first,expectedIrr=100*(growth-1);
   const vendor=engine.computeNpvIrr(cashflows,discount),core=computeNpvIrr(cashflows,discount);
   const close=(a:number|null,b:number)=>a!==null && Math.abs(a-b)<=.005001;
   const matches=close(vendor.irrPct,expectedIrr)&&close(core.irrPct,expectedIrr)&&close(vendor.npv,expectedNpv)&&
     close(core.npv,expectedNpv)&&close(vendor.pvs.at(-1)!,discounted)&&close(core.discountedCashflows.at(-1)!,discounted);
   records.push({periods,growth,discount,expectedIrr,expectedNpv,coreNpv:core.npv,chartNpv:vendor.npv,matches});
  }
 }
}
await fs.writeFile('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/cashflows/analytic.json',JSON.stringify(records,null,2)+'\n');
assert.deepEqual(records.filter(r=>!r.matches),[]);
