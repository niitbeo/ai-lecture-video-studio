import {expect,it} from 'vitest';
import {citedZoning,zoningTimeAnchors} from '@/core/zoning-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const table='Chỉ tiêu | Giá trị\nFAR | 2,75\nMật độ xây dựng (%) | 37,5\nVận tốc đi bộ (km/h) | 3,6\nMốc thời gian (phút) | 2; 5; 11; 20';
it('reads the cited planning table and preserves zero and explicit upper bounds',()=>{
  expect(citedZoning(table)).toMatchObject({far:2.75,density:37.5,speed:3.6,minutes:[2,5,11,20]});
  expect(citedZoning(table.replace('37,5','111'))?.error).toBeTruthy();
  expect(citedZoning(table.replace('Mật độ xây dựng','Mật độ xây dựng tối đa').replace('37,5','0'))).toMatchObject({density:0,maximumDensity:true});
  expect(citedZoning(table,'Trang khác')).toBeUndefined();
  expect(zoningTimeAnchors('Từ ga, sau hai phút tới A. Sau 20 phút tới B.',citedZoning(table)!)).toEqual([
    {phrase:'sau hai phút',progress:.1},{phrase:'Sau 20 phút',progress:1}]);

});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares actual geometry and classroom values to the cited planning table',async()=>{
  try{
    for(const [code,match] of [['',true],['document.querySelector("circle").setAttribute("r",90)',false],['document.querySelector(".zoning-leg strong").textContent="999 m"',false]] as const){
      const html='<html><body><div id="map" style="width:90vw;height:80vh"></div><script>const g=GeoViz.urbanZoning("#map",{far:2.75,densityPct:37.5,walkingSpeedKmh:3.6,isochroneMin:[2,5,11,20]});window.__seek=p=>g.setProgress(p);'+code+'</script></body></html>';
      const res=await verifyH5InBrowser({html,expectedZoning:citedZoning(table),requiredVendorMethod:'GeoViz.urbanZoning',forceRun:true,checkBothAspectRatios:true});
      expect(res.skipped).toBeFalsy();
      expect(res.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(res.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(res.issues)).toBe(!match);
    }
  }finally{await closeBrowserH5Verifier();}
},40000);
