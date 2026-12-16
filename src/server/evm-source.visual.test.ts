import {afterAll,expect,it} from 'vitest';
import {sourceEvmTable,evmClaimIssues} from '@/core/evm-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';
const source='Kỳ | EV | AC | PV | Đơn vị\nK1 | 0 | 0 | 0,2 | triệu đồng\nK2 | 18 | 24 | 40 | triệu đồng\nK3 | — | 55 | 60 | triệu đồng';
const table={periods:['K1','K2','K3'],pv:[0.2,40,60],ev:[0,18,null],ac:[0,24,55],unit:'triệu đồng'};
afterAll(closeBrowserH5Verifier);
it('binds reordered EVM columns to periods and distinguishes missing, zero and ambiguous tables',()=>{
  expect(sourceEvmTable(source)).toEqual(table);
  for(const invalid of [source+'\n'+source,source.replace('24 |','bad |'),source.replace('K2 |','K1 |'),source.replace('60 | triệu đồng','60 | đồng')])
    expect(sourceEvmTable(invalid)).toBeUndefined();
});
it('catches a fabricated scalar in narration or on a card even if the underlying chart is right', () => {
  expect(evmClaimIssues('CPI = 0,75. SPI (K2) bằng 0,45. CPI = 18 / 24. SPI = 45%. CPI (Cost Performance Index) bằng 0,75. CPI (kỳ K2) = 0,75.',table)).toEqual([]);
  expect(evmClaimIssues('CPI = 0,33. SPI (K1) = 0,45.',table)).toHaveLength(2);
  expect(evmClaimIssues('CPI = 0,75.',{...table,ac:[0,0,0]})).toHaveLength(1);
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks rendered measurements against the cited EVM table in both orientations',async()=>{
  const run=async(opts:object)=>verifyH5InBrowser({
    html:'<!doctype html><html><body><main class="h5-stage"><h1>Tiến độ dự án</h1><div id="chart" style="width:80%;height:66vh"></div></main><script>const v=ProjectViz.evmCurve("#chart",'+JSON.stringify(opts)+');window.__seek=p=>v.setProgress(p);</script></body></html>',
    requiredVendorMethod:'ProjectViz.evmCurve',expectedEvm:table,checkBothAspectRatios:true,forceRun:true,
  });
  const good=await run(table);expect(good.skipped).not.toBe(true);expect(good.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR')).toEqual([]);
  for (const wrong of [{...table,pv:[0.2,40,61]}, {...table,ev:[0,18,0]}, {...table,unit:'tỷ đồng'}, {...table,periods:['K2','K1','K3']}]){
    const r=await run(wrong);expect(r.ok).toBe(false);
    expect(r.issues.filter(i=>i.messageVi.includes('PV/AC/EV')).map(i=>i.viewport)).toEqual(expect.arrayContaining(['9:16','16:9']));
  }
},90000);
