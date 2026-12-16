import {it,expect} from 'vitest';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';
import {groupedQuantitySource} from '@/core/grouped-quantity-source';

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares the rendered group quantities to the cited table, including missing versus zero',async()=>{
  const source='Nhóm | Số lượng | Đơn vị\nKho A | 0 | kg\nKho B | 21,5 | kg\nKho C | — | kg';
  const reference=groupedQuantitySource(source);
  if(reference?.method!=='isotypeGrid')throw Error('Invalid fixture');
  try{
    for(const [which,count,ok] of [[1,21.5,true],[1,20,false],[2,0,false]] as const){
      const groups=reference.groups.map((r,i)=>i===which?{...r,count}:r);
      const html='<html><body><main class="h5-stage"><div id="s" style="width:92vw;height:76vh"></div></main><script>const v=SimViz.isotypeGrid("#s",'+JSON.stringify({groups})+');window.__seek=p=>v.setProgress(p);</script></body></html>';
      const result=await verifyH5InBrowser({html,expectedGroupedQuantity:reference,requiredVendorMethod:'SimViz.isotypeGrid',forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(result.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(result.issues)).toBe(!ok);
    }
  } finally {await closeBrowserH5Verifier();}
},30000);
