import {afterAll,expect,it} from 'vitest';
import {cashflowSource,citedCashflow,sourceCashflowScene} from '@/core/cashflow-source';
import {computeNpvIrr} from '@/core/domain-validators';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const source='Kỳ | Dòng tiền (triệu đồng)\n0 | -100\n1 | 0\n2 | 121\nTỷ lệ chiết khấu: 10%/kỳ';
it('retains a zero period, percentage, unit and number of elapsed periods',()=>{
  expect(cashflowSource(source)).toMatchObject({cashflows:[-100,0,121],ratePct:10,npv:0,irrPct:10,pvs:[-100,0,100],paybackPeriod:2});
  expect(cashflowSource(source.replace('1 | 0\n',''))).toEqual({invalid:true});
  expect(cashflowSource(source.replace('10%/kỳ','10'))).toEqual({invalid:true});
  expect(citedCashflow(source,source.replace('10%/kỳ','0%'))).toMatchObject({npv:21,ratePct:0});
  expect(computeNpvIrr([-100,500],0).irrPct).toBe(400);
  expect(computeNpvIrr([-100,10],0).irrPct).toBe(-90);
  expect(computeNpvIrr([-100,230,-132],0).irrPct).toBeNull();
});
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks signed cash flows, PV bars, units and final answers against the cited periods',async()=>{
 const ref=cashflowSource(source)!;
 const html=sourceCashflowScene('Chiết khấu theo kỳ',ref)!;
 for(const [scene,valid] of [
  [html,true],[html.replace('[-100,0,121]','[-100,121,0]'),false],[html.replace('"ratePct":10','"ratePct":0'),false],
  [html.replace('"triệu đồng"','"tỷ đồng"'),false],
  [html.replace('p=>chart.setProgress(p)','p=>{chart.setProgress(p);document.querySelector("[data-cashflow-period=\\\"1\\\"] rect").setAttribute("height",9)}'),false],
 ] as const){
  const audit=await verifyH5InBrowser({html:scene,expectedCashflow:ref,themeId:'cream-editorial',checkBothAspectRatios:true,forceRun:true,beatDurationMs:20000});
  expect(audit.skipped).not.toBe(true);
  if(valid)expect(audit.ok,JSON.stringify(audit.issues)).toBe(true);
  else expect(new Set(audit.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
 }
},90000);
