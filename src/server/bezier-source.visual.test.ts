import {afterAll, expect, it} from 'vitest';
import {citedBezier,bezierValue,bezierClaimIssues} from '@/core/bezier-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';
import {declaresBezierControls} from '@/core/h5-learning-controls';
import {lectureReviewContent} from '@/core/lecture-review';
import {createStarterReelProject} from '@/core/video-dsl';

const text='Bézier trong hệ tọa độ Đề-các. P₀=(0,0), P₁=(0,6), P₂=(8,6), P₃=(8,0).';
const exercise=citedBezier(text)!;
afterAll(closeBrowserH5Verifier);
it('uses the cited page for the ordered polygon, including repeated controls and signed coordinates',()=>{
  expect(exercise).toEqual({points:[[0,0],[0,6],[8,6],[8,0]],system:'cartesian'});
  expect(citedBezier(text.replace('0,6','1,6'),text)).toEqual(exercise);
  expect(bezierValue(exercise.points,.25)).toEqual([1.25,3.375]);
  expect(bezierValue(exercise.points,.5)).toEqual([4,4.5]);
  expect(citedBezier('P0=(-2,1) P1=(-2,1) P2=(0,2)')?.points).toEqual([[-2,1],[-2,1],[0,2]]);
  expect(citedBezier(text+' P4=(8,3)')).toBeUndefined();
  expect(bezierClaimIssues('B(0.5) = (4, 4.5)',exercise)).toEqual([]);
  expect(bezierClaimIssues('B(0.5) = (4, 6)',exercise)).toHaveLength(1);
  expect(bezierClaimIssues('B(0,25)=(1,25;3,375)',exercise)).toEqual([]);
  expect(bezierClaimIssues('B(0,25)=(1,25;3,5)',exercise)).toHaveLength(1);
  const page = text+' Ví dụ tiếp theo. P0=(1,1), P1=(2,2), P2=(3,0).';
  expect(citedBezier(text,page)?.points).toEqual(exercise.points);
  expect(citedBezier(text.replace('0,6','0,8'),page)?.issue).toBeTruthy();
});
it('requires a fresh review when a saved scene uses the corrected evaluator',()=>{
  const p=createStarterReelProject();
  p.beats=[{...p.beats[0],visualMode:'h5-scene',h5Html:'<script>DesignViz.bezierLab("#sim",{p0:[0,0],p1:[2,2],p2:[3,0]})</script>'}];
  expect(lectureReviewContent(p)).toMatch(/^bezier-v2\n/);
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks the coordinates in the themed scene against source data at both aspect ratios',async()=>{
  const run=async(points:number[][],edit='',interactive=false)=>{
    const html='<html><body><main class="h5-stage"><div id="sim" style="height:60vh;width:95%"></div></main><script>const v=DesignViz.bezierLab("#sim",{points:'+JSON.stringify(points)+',coordinateSystem:"cartesian",interactive:'+interactive+'});window.__seek=p=>{v.setProgress(p);'+edit+'};</script></body></html>';
    expect(declaresBezierControls(html)).toBe(interactive);
    const r=await verifyH5InBrowser({html,teachingInteraction:interactive?'parameter':undefined,requiredVendorMethod:'DesignViz.bezierLab',expectedBezier:exercise,forceRun:true,checkBothAspectRatios:true});
    expect(r.skipped).not.toBe(true);
    expect(r.issues.filter(i=>i.code==='INTERACTION_STATE_ERROR')).toEqual([]);
    return r.issues.filter(e=>e.code==='VENDOR_CONTRACT_ERROR' && e.messageVi.includes('Bézier'));
  };
  expect(await run(exercise.points)).toEqual([]);
  expect(await run(exercise.points,'',true)).toEqual([]);
  for(const issues of [await run([[0,0],[0,8],[8,6],[8,0]]),await run(exercise.points,'if(p===.25)document.querySelector("[data-bezier-result]").textContent="t = 0.25 | B(t) = (3, 5)";'),await run(exercise.points,'document.querySelector("[data-bezier-pen]").setAttribute("cx","2");')]){
    expect(issues.map(e=>e.viewport)).toEqual(expect.arrayContaining(['9:16','16:9']));
  }
},45000);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('holds the displayed parameter while the stated coordinate is narrated',async()=>{
  const narration='Ta khảo sát đường cong. Khi tham số bằng một nửa, điểm có hoành độ bốn và tung độ bốn phẩy năm. Tiếp tục theo dõi đến cuối đường cong.';
  const check=async(hold:boolean)=>{
    const anchors=[{phrase:'Khi tham số bằng một nửa',progress:.5},...(hold?[{phrase:'bốn phẩy năm',edge:'end',progress:.5}]:[])];
    const html='<html><head></head><body><main class="h5-stage"><div id="sim" style="width:98%;height:65vh"></div></main><script>const v=DesignViz.bezierLab("#sim",{points:'+JSON.stringify(exercise.points)+',coordinateSystem:"cartesian"});const clock=LectureTiming.track('+JSON.stringify(anchors)+');window.__seek=p=>v.setProgress(clock(p));</script></body></html>';
    const result=await verifyH5InBrowser({html,narration,beatDurationMs:18000,expectedBezier:exercise,forceRun:true,checkBothAspectRatios:true});
    expect(result.skipped).not.toBe(true);
    return result.issues.filter(i=>i.messageVi.includes('Giữ t ='));
  };
  expect(await check(true)).toEqual([]);
  expect((await check(false)).map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
},25000);
