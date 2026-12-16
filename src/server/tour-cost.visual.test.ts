import {afterAll, expect, it} from 'vitest';
import {tourCostForScene} from '@/core/tour-cost-source';
import {closeBrowserH5Verifier, verifyH5InBrowser} from './browser-h5-verifier';

const text = ['Khách trả tiền: 3','Khách miễn phí: 0','Cộng trên giá vốn: 25%','Đơn vị: đồng',
  'Khoản chi | Cách tính | Số tiền','Xe | cố định | 100','Vé | theo khách | 20'].join('\n');
const topic = 'Chiết tính giá tour';
const source = tourCostForScene(topic,text)!;
afterAll(closeBrowserH5Verifier);

it('compares with the cited cost table and leaves an ambiguous table unverified',()=>{
  expect(source.items).toHaveLength(2);
  expect(tourCostForScene(topic,text.replace('100','900'),'',text)).toEqual(source);
  expect(tourCostForScene(topic,text+'\n'+text)).toBeUndefined();
  expect(tourCostForScene(topic,text.replace('theo khách','chi khác'))).toBeUndefined();
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('checks the displayed operands and results of tour costing at both ratios', async()=>{
  const opts = {pax:3,foc:0,unit:'VND',markupPct:25,items:source.items};
  for (const scenario of ['valid','wrong-source','changed-result','omitted-row']) {
    const input = scenario === 'wrong-source' ? {...opts,foc:1} : opts;
    const edit = scenario === 'changed-result' ? 's.querySelectorAll("[data-tour-result] strong")[3].textContent="39 đồng";'
      : scenario === 'omitted-row' ? 's.querySelector("[data-tour-item]").remove();' : '';
    const html = '<html><body><main class="h5-stage"><h1>Chiết tính đoàn</h1><div id="s"></div></main><script>const v=HospitalityViz.tourCosting("#s",'+JSON.stringify(input)+');'+edit+'window.__seek=p=>v.setProgress(p);</script></body></html>';
    const audit = await verifyH5InBrowser({html,expectedTourCost:source,requiredVendorMethod:'HospitalityViz.tourCosting',
      checkBothAspectRatios:true,forceRun:true,beatDurationMs:45000});
    expect(audit.skipped).not.toBe(true);
    const content = audit.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR'||i.code==='VENDOR_NOT_RENDERED');
    if (scenario==='valid') expect(audit.issues,JSON.stringify(audit.issues)).toEqual([]);
    else expect(content.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
  }
},60000);
