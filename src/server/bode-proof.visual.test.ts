import {expect,it} from 'vitest';
import {citedBodeReference} from '@/core/bode-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';

const source='Hệ thông thấp bậc hai. K = −3; ωn = 0,2 rad/s; ζ = 0,02.';
it('binds signed model parameters to their units and the cited example',()=>{
  expect(citedBodeReference('G(s) = -12 / (s² + 2s + 4)')).toEqual({k:-3,wn:2,zeta:.5});
  expect(citedBodeReference('Giản đồ thông thấp bậc hai. G(s) = 2/(s+1).')).toEqual({invalid:true});
  expect(citedBodeReference(source+' G(s)=4/(s^2+2s+4)')).toEqual({invalid:true});
  expect(citedBodeReference(source,source)).toEqual({k:-3,wn:.2,zeta:.02});
  expect(citedBodeReference(source.replace('−3','3'),source)).toEqual({invalid:true});
  expect(citedBodeReference(source.replace('rad/s','Hz'))).toEqual({invalid:true});
  expect(citedBodeReference('Giản đồ Bode của bộ lọc thông cao.',undefined,true)).toEqual({invalid:true});
  expect(citedBodeReference(source,source+'\n\n'+source.replace('−3','2'))).toEqual({k:-3,wn:.2,zeta:.02});
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects a different frequency, gain sign or a visibly displaced curve',async()=>{
  try{
    for(const [k,wn,drift,ok] of [[-3,.2,false,true],[3,.2,false,false],[-3,2,false,false],[-3,.2,true,false]] as const){
      const html='<html><body><main class="h5-stage"><div id="sim" style="height:65vh;width:94vw"></div></main><script>const v=PhysicsViz.bodePlot("#sim",{k:'+k+',wn:'+wn+',zeta:.02});'+(drift?'const path=document.querySelector("[data-bode-curve=db]");path.setAttribute("d",path.getAttribute("d").replace(/L[\\d.]+ [\\d.]+/,"L80 50"));':'')+'window.__seek=p=>v.setProgress(p)</script></body></html>';
      const result=await verifyH5InBrowser({html,expectedBode:citedBodeReference(source),requiredVendorMethod:'PhysicsViz.bodePlot',forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport).sort()).toEqual(ok?[]:['16:9','9:16']);
    }
  }finally{await closeBrowserH5Verifier();}
},60000);
