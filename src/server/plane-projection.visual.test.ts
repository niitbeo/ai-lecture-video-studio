import {afterAll,expect,it} from 'vitest';
import {planeProjectionSource,planeProjectionClaimIssues} from '@/core/plane-projection-source';
import {mathPlotSource} from '@/core/math-plot-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const text='A(6;0;0), B(0;6;0), C(0;0;6), M(5;4;3). H là hình chiếu vuông góc của M lên mặt phẳng (ABC).';
afterAll(closeBrowserH5Verifier);
it('uses two independent in-plane directions to derive the foot from source coordinates',()=>{
  const source=planeProjectionSource(text)!;
  expect(source.foot).toEqual([3,2,1]);expect(source.issue).toBeUndefined();
  expect(planeProjectionClaimIssues('H(3;2;1)',source)).toEqual([]);
  expect(planeProjectionClaimIssues('H(5;4;0)',source)).toHaveLength(1);
  expect(planeProjectionClaimIssues('Chân chiếu là H(3;2;1), không phải H(5;4;0).',source)).toEqual([]);
  expect(planeProjectionSource(text+' Ví dụ sai: H(5;4;0). H(3;2;1).')?.issue).toBeUndefined();
  expect(planeProjectionSource(text+' H(5;4;0).')?.issue).toBeTruthy();
  expect(planeProjectionSource(text.replace('C(0;0;6)','C(3;3;0)'))?.issue).toBeTruthy();
  expect(planeProjectionSource(text+' M(0;0;3).')?.issue).toBeTruthy();
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('validates the final drawn plane and foot in both frames',async()=>{
  async function check(foot:string,corners:string,modify=''){
    const html='<!doctype html><html><body><main class="h5-stage"><h1>Hình chiếu</h1><svg id="sim" viewBox="0 0 640 380" style="width:90%;height:65vh"></svg></main><script>const A=[6,0,0], B=[0,6,0], C=[0,0,6], M=[5,4,3];const cam=MathViz.fitCamera3D([A,B,C,M]);window.__seek=()=>{MathViz.clear("#sim");MathViz.drawPlane3D("#sim",cam,'+corners+');MathViz.placeLabels("#sim",cam,[[A,"A"],[B,"B"],[C,"C"],[M,"M"],[[3,2,1],"H"]].map(([point,text])=>({point,text})));const line=MathViz.drawSegment3D("#sim",cam,M,'+foot+');'+modify+'};window.__seek(1);</script></body></html>';
    const audit=await verifyH5InBrowser({html,expectedMath:mathPlotSource(text),requiredVendorMethod:'MathViz.drawPlane3D',forceRun:true,checkBothAspectRatios:true});
    expect(audit.skipped).not.toBe(true);return audit.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
  }
  expect(await check('[3,2,1]','[A,B,C]')).toEqual([]);
  for(const bad of [await check('[5,4,0]','[A,B,C]'),await check('[3,2,1]','[A,B,[0,0,0]]'),
    await check('[3,2,1]','[A,B,C]','line.setAttribute("transform","translate(100 0)");'),
    await check('[3,2,1]','[A,B,C]','document.querySelectorAll("svg text").forEach(n=>n.setAttribute("transform","translate(0 300)"));'),
    await check('[3,2,1]','[A,B,C]','line.setAttribute("x2","8");')])
    expect(bad.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
},60000);
