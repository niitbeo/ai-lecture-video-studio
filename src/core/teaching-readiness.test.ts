import {describe,it,expect} from 'vitest';
import {createStarterReelProject,sanitizeBeats,resolveLectureDepthPlan,splitVietnameseCaptions} from './video-dsl';
import {verifyStoryboardGrounding,auditH5Grounding} from './source-grounding';
import {sourceCoverageIssues} from './source-coverage';
import {inspectLectureContent,lectureContentHash} from '@/server/lecture-preflight';

const base=createStarterReelProject();
const beat={...base.beats[0],visualMode:'title-card' as const,sourceRef:undefined,sourceAnchor:undefined,diagramLabels:[]};
const check=(source:string,claim:string,sourceRef?:string)=>verifyStoryboardGrounding({mode:'strict-source',assets:[{id:'source',name:'Nguồn',kind:'document',mimeType:'text/plain',sizeBytes:source.length,extractedText:source}],beats:[{...beat,narration:claim,sourceRef}]}).beats[0];
describe('Teaching source and completeness regressions',()=>{
 it('blocks repeated fixed layouts in legacy lessons without mutating them, and accepts explicit model continuity',()=>{
  const a={...beat,id:'a',visualMode:'h5-scene' as const,h5Html:'<script>WhiteboardViz.conceptPin("#a",{})</script>'};
  const b={...a,id:'b',h5Html:'<script>WhiteboardViz.conceptPin("#b",{})</script>'};
  const c={...a,id:'c',h5Html:'<script>WhiteboardViz.conceptPin("#c",{})</script>'};
  const project={...base,assets:[],groundingMode:'open-knowledge' as const,beats:[a,b,c]};
  const before=JSON.stringify(project);
  expect(inspectLectureContent(project,false).filter(i=>i.code==='PRESENTATION_REPEAT')).toHaveLength(3);
  expect(JSON.stringify(project)).toBe(before);
  const continued={...project,beats:[a,{...b,visualContinuity:{fromBeatId:'a',reason:'Outcome one of the same example'}},{...c,visualContinuity:{fromBeatId:'a',reason:'Outcome two of the same example'}}]};
  expect(inspectLectureContent(continued,false)).toEqual([]);
 });
 it.each([
  ['Không được chia sẻ mật khẩu cho người khác.','Được chia sẻ mật khẩu cho người khác.'],
  ['Thời gian phản hồi tối đa là 300 mili giây.','Thời gian phản hồi tối đa là 30 mili giây.'],
  ['Mức thay đổi là -19%.','Mức thay đổi là +19%.'],
  ['F = m * a','F = m / a'],
 ])('flags changed claims including first/last scenes: %s',(source,claim)=>expect(check(source,claim).status).toBe('review'));
 it('accepts matching negation, numbers and an existing citation',()=>expect(check('[Trang 1]\nKhông được chia sẻ mật khẩu cho người khác.','Không được chia sẻ mật khẩu cho người khác.','Trang 1').status).toBe('grounded'));
 it('rejects invented pages and does not credit missing sources',()=>{
  expect(check('[Trang 1]\nĐiện trở cản trở dòng điện.','Điện trở cản trở dòng điện.','Trang 999').status).toBe('review');
  const report=verifyStoryboardGrounding({mode:'strict-source',beats:[beat],assets:[]});
  expect(report).toMatchObject({mode:'strict-source',overallScore:0,groundedBeats:0,reviewBeats:1});
  expect(report.beats[0].status).toBe('unverified');
 });
 it('keeps the source independent of hallucinated narration and compares formula RHS',()=>{
  for(const params of [
   {sourceText:'Nguồn không có số liệu.',beatNarration:'Tăng 85%.',html:'<p>Tăng 85%.</p>'},
   {sourceText:'F = m * a',html:'<script>MathViz.renderTex("#x","F=m/a")</script>'},
   {sourceText:'-19%',html:'<p>+19%</p>'},
   {sourceText:'',html:'<p>Nội dung</p>'},
  ]) expect(auditH5Grounding({...params,mode:'strict-source'}).ok).toBe(false);
  expect(auditH5Grounding({mode:'strict-source',sourceText:'F = m * a',html:'<script>MathViz.renderTex("#x","F=m*a")</script>'}).ok).toBe(true);
 });
 it('preserves all 26 scenes including the closing assessment and refuses empty scenes',()=>{
  const count=resolveLectureDepthPlan({depthPreset:'comprehensive',docChars:300000,imageCount:0,promptChars:200}).targetBeats;
  const scenes=Array.from({length:count},(_,i)=>({...beat,id:`b${i}`,title:i===count-1?'Tổng kết và kiểm tra':'Cảnh '+i}));
  expect(sanitizeBeats(scenes)).toHaveLength(count);
  expect(sanitizeBeats(scenes).at(-1)?.title).toBe('Tổng kết và kiểm tra');
  expect(()=>sanitizeBeats([...scenes,{...beat,narration:''}])).toThrow('không tự bỏ cảnh');
 });
 it('retains all caption text with strictly positive, bounded cue timing',()=>{
  const text='Đây là nội dung giảng dạy có nhiều từ cần được trình bày đầy đủ để sinh viên hiểu chính xác từng bước của phép tính trong ví dụ minh họa.';
  for(const duration of [1,1000,10000]) {
   const cues=splitVietnameseCaptions('b',text,500,duration);
   expect(cues.map(c=>c.text).join(' ')).toBe(text);
   expect(cues.every(c=>c.endMs>c.startMs && c.endMs<=500+duration)).toBe(true);
   expect(cues.at(-1)?.endMs).toBe(500+duration);
  }
 });
 it('blocks unread scan pages and legacy placeholders',()=>{
  const asset={id:'scan',name:'Scan',kind:'document' as const,mimeType:'application/pdf',sizeBytes:1,extractedText:'[Trang 1]\n(Hình ảnh / Biểu đồ trong trang PDF)'};
  expect(sourceCoverageIssues([asset])).toHaveLength(1);
  expect(sourceCoverageIssues([{...asset,sourceCoverage:{totalPages:20,textPages:[],unreadPages:Array.from({length:20},(_,i)=>i+1)}}])[0]).toContain('19, 20');
 });
 it('requires a content-bound review, ignoring cosmetic revision and auth URL changes',()=>{
  const project={...base,assets:[],beats:[beat],groundingMode:'open-knowledge' as const};
  expect(inspectLectureContent({...project,reviewedByTeacher:true}).some(i=>i.code==='TEACHER_REVIEW_REQUIRED')).toBe(true);
  const reviewed={...project,reviewedByTeacher:true,teacherReview:{contentHash:lectureContentHash(project),reviewedAt:new Date().toISOString()}};
  expect(inspectLectureContent(reviewed)).toEqual([]);
  expect(lectureContentHash({...reviewed,revision:99,updatedAt:'later'})).toBe(lectureContentHash(reviewed));
  expect(inspectLectureContent({...reviewed,beats:[{...beat,narration:'Đã sửa'}]}).some(i=>i.code==='TEACHER_REVIEW_REQUIRED')).toBe(true);
 });
});
