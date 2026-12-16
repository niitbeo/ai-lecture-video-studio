import {afterAll,expect,it} from 'vitest';
import {citedBoq} from '@/core/boq-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';
const text='Mã | Hạng mục | ĐVT | Khối lượng | Đơn giá (nghìn đồng)\nA | Công việc A | m³ | 1,125 | 120\nB | Chưa thi công | m | 0 | 25\nC | Phụ kiện | bộ | 2 | 7,5\nVAT: 0,5%';
const source=citedBoq(text)!;
it('reads zeros and explicitly scoped quantities and units from the BOQ table',()=>{
  expect(source.vatPct).toBe(.5);
  expect(source.items.map(i=>i.qty)).toEqual([1.125,0,2]);
  expect(citedBoq(text.replace('0 | 25','0 | '))?.error).toBeTruthy();
  expect(citedBoq(text.replace('VAT: 0,5%',''))?.vatPct).toBeUndefined();
  expect(citedBoq(text,'Khác')).toBeUndefined();
});
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects changed BOQ prices, missing zero rows, false VAT and fabricated totals in the actual browser',async()=>{
  const data=JSON.stringify(source);
  for(const [params,edit,ok] of [
    [data,'',true],[data.replace('7.5','75'),'',false],
    [data,"document.querySelector('tbody tr:nth-child(2)').remove()",false],
    [data,"document.querySelector('[data-boq-total=gross]').textContent='160 nghìn đồng'",false],
    [data,"document.body.insertAdjacentText('beforeend','Tổng sau thuế: 250 nghìn đồng.')",false],
    [data,"document.body.insertAdjacentText('beforeend','Tổng sau thuế: 150.750 đồng.')",true],
    [data,"document.querySelector('thead th').textContent='Đơn giá'",false],
    [data.replace('"vatPct":0.5','"vatPct":50'),'',false],
  ] as const){
    const html='<html><body><div id="boq" style="height:80vh;width:90vw"></div><script>const v=ProjectViz.boqTable("#boq",'+params+');window.__seek=p=>v.setProgress(p);'+edit+'</script></body></html>';
    const r=await verifyH5InBrowser({html,expectedBoq:source,requiredVendorMethod:'ProjectViz.boqTable',forceRun:true,checkBothAspectRatios:true});
    expect(r.skipped).toBeFalsy();
    expect(r.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
    expect(r.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(r.issues)).toBe(!ok);
  }
},45000);
