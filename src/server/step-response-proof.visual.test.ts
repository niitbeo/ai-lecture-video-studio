import {expect,it} from 'vitest';
import {planTeachingDesign,auditTeachingOutput} from '@/core/teaching-design';
import {createStarterReelProject} from '@/core/video-dsl';
import {citedStepResponse,expectedStepForScene} from '@/core/step-response-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';

const source='Đáp ứng bước đơn vị của hệ bậc hai chuẩn. ωn = 1 rad/s, ζ = 2, tMax = 2 giây.';
const pid='Đáp ứng bước đơn vị. Đối tượng P(s) = 1/(s² + 1,6s + 1), đạo hàm trên đầu ra. Kp=2,6; Ki=1,1; Kd=0,45; tMax=7 s.';
it('requires the referenced plant, gains, units and derivative convention',()=>{
  const beat={...createStarterReelProject().beats[0],title:'Đáp ứng bước khi hệ quá giảm chấn',narration:'Quan sát hai giây đầu.',sourceExcerpt:source};
  expect(planTeachingDesign(beat,0,1,[]).engine).toBe('PhysicsViz.pidStepResponse');
  const design=planTeachingDesign(beat,0,1,[]);
  expect(auditTeachingOutput('<script>PhysicsViz.pidStepResponse("#sim",{wn:1,zeta:2})</script>',beat,design).violations).toEqual([]);
  expect(expectedStepForScene(beat.title,source,'<svg></svg>')).toEqual({model:{wn:1,zeta:2},tMax:2});
  expect(expectedStepForScene('Giới thiệu điều khiển tự động',source)).toBeUndefined();
  expect(citedStepResponse(source)).toEqual({model:{wn:1,zeta:2},tMax:2});
  expect(citedStepResponse(pid)).toEqual({model:{kp:2.6,ki:1.1,kd:.45},tMax:7});
  expect(citedStepResponse('G(s)=1/(s²+4s+1)')).toEqual({model:{wn:1,zeta:2},tMax:undefined});
  for(const v of [source.replace('rad/s','Hz'), pid.replace('1,6s','2s'), pid.replace('đầu ra','sai số'),
    pid.replace('7 s','7 ms'), pid.replace('Ki=1,1','Ki=?'), 'G(s)=3/(s²+4s+1)']) {
    expect(citedStepResponse(v)).toEqual({invalid:true});
  }
  expect(citedStepResponse(source.replace('ζ = 2','ζ = 1'),source)).toEqual({invalid:true});
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks the displayed PID and canonical step curve against the source in Chrome',async()=>{
  try {
    for(const [text,opts,drift,ok] of [
      [source,{wn:1,zeta:2,tMax:2},false,true],
      [pid,{kp:2.6,ki:1.1,kd:.45,tMax:7},false,true],
      [source,{wn:1,zeta:1,tMax:2},false,false],
      [source,{wn:1,zeta:2,tMax:4},false,false],
      [source,{wn:1,zeta:2,tMax:2},true,false],
    ] as const) {
      const html='<html><body><main class="h5-stage"><div id="sim" style="width:95vw;height:75vh"></div></main><script>const v=PhysicsViz.pidStepResponse("#sim",'+JSON.stringify(opts)+');window.__seek=p=>{v.update(p);'+(drift?'document.querySelector("[data-step-curve]").setAttribute("d","M 0 0 L 100 100")':'')+'}</script></body></html>';
      const report=await verifyH5InBrowser({html,expectedStep:citedStepResponse(text),requiredVendorMethod:'PhysicsViz.pidStepResponse',forceRun:true,checkBothAspectRatios:true});
      expect(report.skipped).toBeFalsy();
      expect(report.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(report.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport).sort()).toEqual(ok?[]:['16:9','9:16']);
    }
  } finally { await closeBrowserH5Verifier(); }
},90000);
