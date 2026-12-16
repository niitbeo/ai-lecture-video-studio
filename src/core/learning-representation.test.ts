import {describe,it,expect} from 'vitest';
import {planEpisodeVisualVariety,auditH5VarietyCompliance} from './episode-visual-variety';
import {planTeachingDesign,auditTeachingOutput} from './teaching-design';
import {findCandidateSvgRepeat} from './visual-composition';
const beat=(title:string)=>({id:title,title,narration:title,visualMode:'h5-scene' as const});
describe('representation follows the learning task across subjects',()=>{
 it.each([
  ['Mặt nạ subnet /24','aligned-components'],['Bảng định tuyến và tiền tố khớp dài nhất','condition-evaluation'],
  ['Router giảm TTL từ 64 xuống 63','object-state-change'],['Mất đoạn 2 và truyền lại TCP','event-trace'],
  ['Tuần hoàn máu trong cơ thể','directed-flow'],['Phản ứng hóa học và cơ chế xúc tác','cause-effect-model'],
  ['Quyết định chọn phương pháp điều trị','condition-evaluation'],['Chuỗi cung ứng và vận chuyển hàng','directed-flow'],
  ['Chứng minh công thức diện tích','worked-calculation'],['Cấu tạo phân tầng vật liệu','parts-in-context'],
  ['Dòng tiền qua các bên tham gia','directed-flow'],['Quá trình tiếp nhận khách sạn','cause-effect-model'],
  ['Đối chiếu bảng cuối và ranh giới hệ thống','state-ledger'],['Đối soát tồn kho cuối kỳ','state-ledger'],
  ['Trình tự phát âm và phản hồi','event-trace'],['Ảnh hưởng ánh sáng đến bố cục thiết kế','cause-effect-model'],
 ])('%s selects %s instead of a generic mind map',(title,representation)=>{
  const d=planTeachingDesign(beat(title),1,5,[]);expect(d.representation).toBe(representation);expect(d.preserveModel).toBe(true);
  expect(auditTeachingOutput('<div class="mx-grid"><p>Four summary boxes</p></div>',beat(title),d).ok).toBe(false);
 });
 it('does not re-license a banned generic renderer as a specialized library',()=>{
  const a={...beat('Khái niệm nguồn'),h5Html:'<script>WhiteboardViz.conceptPin("#s",{centerLabel:"A"})</script>'};
  const b=beat('Khái niệm thành phần thứ hai');const plan=planEpisodeVisualVariety([a,b])[1];
  expect(plan.teachingDesign?.engine).not.toBe('WhiteboardViz.conceptPin');
  expect(plan.forbiddenSimEngines).toContain('WhiteboardViz.conceptPin');
  expect(auditH5VarietyCompliance('<script>WhiteboardViz.conceptPin("#other",{centerLabel:"B"})</script>',plan).ok).toBe(false);
 });
 it('detects fixed renderer duplicates in parallel outputs despite different outer shells',()=>{
  const a={...beat('Subnet'),h5Html:'<div data-shell="frameless-canvas"></div><script>WhiteboardViz.conceptPin("#a",{})</script>'};
  const b={...beat('Routing'),h5Html:'<div data-shell="sim-right-notes-left"></div><script>WhiteboardViz.conceptPin("#b",{})</script>'};
  expect(findCandidateSvgRepeat([a],b)?.kind).toBe('fixed-renderer');
  expect(findCandidateSvgRepeat([a],{...b,visualContinuity:{fromBeatId:a.id,reason:'Continue the same concept map'}})).toBeUndefined();
 });
 it('rejects a matrix repeated across topics and does not falsely ban generic primitives',()=>{
  const a={...beat('TTL'),h5Html:'<div class="mx-grid"><div>A</div></div>'};
  expect(findCandidateSvgRepeat([a],{...beat('TCP'),h5Html:'<div class="mx-grid"><div>B</div></div>'})).toBeDefined();
  expect(findCandidateSvgRepeat([{...a,h5Html:'<script>PhysicsViz.circuit("#s",{nodes:[]})</script>'}],{...beat('Parallel circuit'),h5Html:'<script>PhysicsViz.circuit("#s",{nodes:[]})</script>'})).toBeUndefined();
 });
 it('does not accept attributes placed only in a comment or script as a learning model',()=>{
  const b=beat('TTL giảm'),d=planTeachingDesign(b,1,4,[]);
  expect(auditTeachingOutput('<!-- <div data-learning-model="object-state-change" data-learning-role="object"> -->',b,d).ok).toBe(false);
  expect(auditTeachingOutput('<div data-learning-model="object-state-change"><div data-learning-role="object"></div><span data-learning-role="before"> </span><div data-learning-role="after">&nbsp;</div></div>',b,d).ok).toBe(false);
  expect(auditTeachingOutput('<div data-learning-model="object-state-change"><svg data-learning-role="object"><rect width="100" height="50"/></svg><span data-learning-role="before">64</span><span data-learning-role="after">63</span></div>',b,d).ok).toBe(true);
  // Accepts nested same-tag children and JS-mounted visualization containers (verified in Chromium)
  expect(auditTeachingOutput('<div data-learning-model="object-state-change"><div data-learning-role="object"><div class="dot"></div><span>Packet</span></div><div id="before-viz" data-learning-role="before"></div><span data-learning-role="after">63</span></div><script>document.getElementById("before-viz").textContent="64";</script>',b,d).ok).toBe(true);
 });
});
