import {createHash} from 'node:crypto';
import {inspectLectureContent,lectureContentHash} from './lecture-preflight';
import {afterAll,expect,it} from 'vitest';
import {createStarterReelProject} from '@/core/video-dsl';
import {lectureReviewContent} from '@/core/lecture-review';
import {graphDistanceIssues,graphSource} from '@/core/graph-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';
const source='Dijkstra trên đồ thị có hướng. Xuất phát từ đỉnh A.\nĐỉnh: X, C, A, B\nCạnh: (A,B,5); (A,C,0); (C,B,2)';
const expectedGraph=graphSource(source,'Dijkstra')!;
afterAll(closeBrowserH5Verifier);
it('reads the specified graph and checks its distances independently of Dijkstra',()=>{
  expect(expectedGraph.distances).toEqual({X:null,A:0,B:2,C:0});
  expect(graphSource(source.replace('(A,C,0)','(A,C,-1)'),'Dijkstra')?.issue).toBeTruthy();
  expect(graphSource(source,'BFS')?.issue).toBeTruthy();
  expect(graphSource(source,'Định nghĩa đồ thị')).toBeUndefined();
  expect(graphDistanceIssues('Khoảng cách ngắn nhất từ A đến B là 5.',expectedGraph)).toHaveLength(1);
  expect(graphDistanceIssues('d(A,X) = ∞. Đi thẳng từ A đến B tốn 5.',expectedGraph)).toEqual([]);
  expect(graphSource(source+'\nd(A,B) = 5','Dijkstra')?.issue).toBeTruthy();
});
it('requires review of a previously approved graph after changing how its algorithm renders',()=>{
  const project=createStarterReelProject();
  const beat=project.beats[0];
  project.beats=[{...beat,visualMode:'h5-scene',h5Html:'<script>AlgoViz.treeGraph("#sim",{})</script>'}];
  expect(lectureReviewContent(project)).toMatch(/^graph-traversal-v2\n/);
  const old=lectureReviewContent(project).replace(/^graph-traversal-v2\n/,'');
  project.reviewedByTeacher=true;
  project.teacherReview={contentHash:createHash('sha256').update(old).digest('hex'),reviewedAt:new Date().toISOString()};
  expect(inspectLectureContent(project).some(e=>e.code==='TEACHER_REVIEW_REQUIRED')).toBe(true);
  project.teacherReview.contentHash=lectureContentHash(project);
  expect(inspectLectureContent(project).some(e=>e.code==='TEACHER_REVIEW_REQUIRED')).toBe(false);
  project.beats[0].h5Html='<p>Résumé</p>';
  expect(lectureReviewContent(project)).not.toContain('graph-traversal-v2');
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks the final visible answer, nodes, weights and algorithm from the source',async()=>{
  const opts={algorithm:'dijkstra',nodes:['X','C','A','B'],edges:[['A','B',5],['A','C',0],['C','B',2]],start:'A',directed:true};
  const check=async (values:object,change='')=>{
    const html='<main class="h5-stage"><h1>Dijkstra</h1><div id="sim" style="height:60vh"></div></main><script>const v=AlgoViz.treeGraph("#sim",'+JSON.stringify(values)+');window.__seek=p=>{v.setProgress(p);'+change+'};window.__seek(0);</script>';
    const r=await verifyH5InBrowser({html,expectedGraph,requiredVendorMethod:'AlgoViz.treeGraph',forceRun:true});
    expect(r.skipped).not.toBe(true);return r.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
  };
  expect(await check(opts)).toEqual([]);
  for(const issues of [await check({...opts,start:'B'}),await check({...opts,algorithm:'bfs'}),await check({...opts,edges:[['A','B',5],['A','C',1],['C','B',2]]}),await check(opts,'document.querySelector("[data-distances]").textContent="B = 5";')]){
    expect(issues.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
  }
},45000);
