import { describe,it,expect } from 'vitest';
import { planTeachingDesign,subjectEngineAllowed,interactionRequirement,auditTeachingOutput,observeTeachingOutput,SUBJECT_LIBRARY_RULES } from './teaching-design';
import { planEpisodeVisualVariety,detectBeatDomainSimCandidates,renderedTeachingMetadata } from './episode-visual-variety';
import { VENDOR_REGISTRY } from './vendor-registry';
import { sanitizeBeats } from './video-dsl';
const beat=(title:string,narration=title)=>({id:'b',title,narration,visualMode:'h5-scene' as const});
describe('learning actions and subject libraries',()=>{
 it('plans four SQL topics as distinct representations instead of four code windows',()=>{
  const beats=[beat('Khóa chính và khóa ngoại'),beat('SELECT và WHERE lọc hàng'),beat('INNER JOIN ghép hàng'),beat('COMMIT và ROLLBACK')];
  const plans=planEpisodeVisualVariety(beats);
  expect(plans.map(p=>p.teachingDesign?.representation)).toEqual(['linked-records','source-result-table','row-pairing','working-committed-stores']);
  expect(plans.every(p=>p.preferredSimEngine!=='AlgoViz.codeStepper')).toBe(true);
 });
 it('keeps nested transactions and savepoint semantics distinct',()=>{
  const plans=planEpisodeVisualVariety([beat('Giao dịch lồng nhau BEGIN TRAN'),beat('Điểm Savepoint ROLLBACK đến điểm lưu'),beat('Đối chiếu COMMIT và ROLLBACK')]);
  expect(plans.map(p=>p.teachingDesign?.representation)).toEqual(['nested-state-trace','checkpoint-timeline','branching-outcomes']);
 });
 it('does not mistake BEGIN TRY or summarization as a transaction or closing lesson',()=>{
  expect(planTeachingDesign(beat('BEGIN TRY END TRY'),1,4,[]).operation).not.toBe('transaction-state');
  expect(planTeachingDesign(beat('Hao hụt qua từng chặng tóm tắt'),1,4,[]).phase).not.toBe('closing');
  expect(planTeachingDesign(beat('Mở đầu: Lược đồ bảng và khóa SQL','Chuỗi SQL từ cấu trúc đến giao dịch. Hôm nay học khóa chính và khóa ngoại theo PostgreSQL.'),0,7,[]).operation).toBe('relational-constraints');
 });
 it.each([
 ['Đạo hàm tại điểm và tiếp tuyến đồ thị','MathViz.plotTangent'],['Mạch điện định luật Ohm','PhysicsViz.circuit'],
 ['Khảo sát mặt phẳng z = 2x − 3y','ThreeViz.surfacePlot3D'],
 ['Giản đồ xung số qua bốn chu kỳ','WaveViz.timing'],
 ['Phản ứng hóa học và chất tham gia','ChemViz.reaction'],['Điện tâm đồ ECG nhịp tim','BioMedViz.ecgMonitor'],
 ['Tiết diện dầm bê tông cốt thép','CivilViz.rebarSection'],['Đường găng CPM tiến độ dự án','ProjectViz.cpmGantt'],
 ['Định khoản tài khoản chữ T 100 triệu đồng','FinanceViz.tAccountLedger'],['Khách sạn ADR công suất phòng RevPAR','HospitalityViz.revparKpi'],
 ['Bản đồ hành trình du lịch','GeoViz.mount'],['Tiếng Trung bút thuận chữ hán','HanziViz.mount'],
 ['Thiết kế đường cong Bézier','DesignViz.bezierLab'],['Mặt bằng nội thất và bố trí bàn ghế','InteriorViz.floorPlan'],
 ['Phối cảnh hai điểm tụ','SketchViz.drawPerspectiveBox'],['Thuật toán sắp xếp mảng bubble sort','AlgoViz.arraySort'],
 ])('selects an existing subject capability for %s',(content,expected)=>{
  const candidates=detectBeatDomainSimCandidates(content,true);
  expect(candidates).toContain(expected);
  const plan=planEpisodeVisualVariety([beat(content)])[0];expect(plan.preferredSimEngine).toBe(expected);
  expect(plan.forbiddenSimEngines).not.toContain(expected);
  expect(subjectEngineAllowed(expected,content,candidates)).toBe(true);
  const closing=planEpisodeVisualVariety([beat('Nhập môn'),beat('Thực hành'),beat('Tổng kết '+content,content)])[2];
  expect(closing.teachingDesign?.phase).toBe('closing');
  expect(closing.preferredSimEngine).toBe(expected);
  expect(closing.recommendedTools).toContain(expected);
  expect(closing.teachingDesign?.directiveVi).toContain(expected);
  expect(auditTeachingOutput('<svg></svg>',beat(content),closing.teachingDesign).violations.join(' ')).toContain(expected);
 });
 it('does not let a wrong physics/finance hint hijack an SQL scene',()=>{
  expect(detectBeatDomainSimCandidates('Chỉ số SPI về tiến độ dự án')).not.toContain('WaveViz.timing');
  const content='SELECT lọc bảng sinh viên có 3 hàng';
  expect(subjectEngineAllowed('PhysicsViz.circuit',content)).toBe(false);
  expect(subjectEngineAllowed('FinanceViz.npvCashflow',content)).toBe(false);
  expect(planEpisodeVisualVariety([{...beat(content),engineHint:'PhysicsViz.circuit'}])[0].recommendedTools).not.toContain('PhysicsViz.circuit');
 });
 it('requires the chosen subject plug-in and excludes the point-load beam for distributed loads',()=>{
  const ohm=beat('Mạch điện định luật Ohm');
  const plan=planEpisodeVisualVariety([ohm])[0].teachingDesign;
  expect(plan?.engine).toBe('PhysicsViz.circuit');
  expect(auditTeachingOutput('<svg><text>Mạch điện</text></svg>',ohm,plan).violations.join(' ')).toContain('PhysicsViz.circuit');
  expect(auditTeachingOutput('<script>PhysicsViz.circuit("#m", {});</script>',ohm,plan).ok).toBe(true);
  const distributed=beat('Mômen uốn dầm chịu tải phân bố đều');
  expect(detectBeatDomainSimCandidates(distributed.title)).not.toContain('PhysicsViz.beamStress');
  expect(auditTeachingOutput('<script>PhysicsViz.beamStress("#m", {});</script>',distributed).ok).toBe(false);
 });
 it('routes explicit scene directions through the normal planner and checks the generated call',()=>{
  for(const [direction,engine] of [
   ['Mạch điện nối tiếp theo định luật Ohm','PhysicsViz.circuit'],
   ['Vẽ lô đất chữ nhật và khoảng lùi trước, sau','InteriorViz.lotSetback'],
   ['Vẽ cây cú pháp tiếng Anh theo cụm danh từ và cụm động từ','EditorialViz.syntaxTree'],
  ]) for(const field of ['visualConcept','animationAction']){
   const b={...beat('Quan sát ví dụ'),[field]:direction};
   const design=planEpisodeVisualVariety([b])[0].teachingDesign;
   expect(design?.engine).toBe(engine);
   expect(auditTeachingOutput('<svg><rect/></svg>',b,design).ok).toBe(false);
   expect(auditTeachingOutput('<script>'+engine+'("#sim", {})</script>',b,design).ok).toBe(true);
  }
  const negative={...beat('Quan sát ví dụ'),visualConcept:'Không vẽ mạch điện.'};
  expect(planEpisodeVisualVariety([negative])[0].teachingDesign?.engine).not.toBe('PhysicsViz.circuit');
 });
 it('keeps the subject engine when it is the correct tool in consecutive scenes',()=>{
  // PhysicsViz.circuit renders one loop. Keep that model across series measurements
  // and require a different representation as soon as the topology changes.
  const series=planEpisodeVisualVariety([beat('Mạch điện nối tiếp'),beat('Điện áp mạch nối tiếp')]);
  expect(series.map(p=>p.preferredSimEngine)).toEqual(['PhysicsViz.circuit','PhysicsViz.circuit']);
  const mixed=planEpisodeVisualVariety([beat('Mạch điện nối tiếp'),beat('Mạch điện song song')]);
  expect(mixed.map(p=>p.preferredSimEngine)).toEqual(['PhysicsViz.circuit','custom-svg-metaphor']);
  expect(mixed[1].teachingDesign?.engine).toBe('custom-svg-metaphor');
 });
 it('does not unlock a quantitative ledger merely because an account number exists',()=>{
  expect(planEpisodeVisualVariety([beat('Tài khoản chữ T TK 111')])[0].preferredSimEngine).not.toBe('FinanceViz.tAccountLedger');
 });
 it('rotates closing learning activities across four episodes without inventing a fifth',()=>{
  const plans=[0,1,2,3].map(n=>planEpisodeVisualVariety([beat('Tổng kết chương SQL')],[],{episodeOrdinal:n})[0]);
  expect(new Set(plans.map(p=>p.teachingDesign?.operation)).size).toBe(4);
  expect(plans.every(p=>p.stageShell!=='editorial-takeaway')).toBe(true);
 });
 it('preserves a complete interaction instruction beyond the old truncation limits',()=>{
  const instruction='Giữ nguyên dữ liệu nguồn. '.repeat(20)+'Tua không được ghi đè lựa chọn; reset về 8.';
  const b=sanitizeBeats([{...beat('Thực hành'),visualConcept:instruction,animationAction:instruction}])[0];
  expect(b.visualConcept).toBe(instruction);expect(b.animationAction).toBe(instruction);
 });
 it('requires real controls from scene instructions even without a customInstruction',()=>{
  expect(interactionRequirement({...beat('Thực hành'),visualConcept:'Thay đổi tham số bằng thanh trượt; nút Đặt lại'})).toBe('parameter');
  expect(interactionRequirement({...beat('Pha 1: Cắt đoạn tài liệu có vùng gối'),visualConcept:'Thanh trượt cửa sổ cắt văn bản dài thành các khối đều nhau'})).toBe('none');
  expect(interactionRequirement(beat('Quan sát hoạt hình minh họa'))).toBe('none');
  expect(interactionRequirement(beat('Ứng dụng tương tác với CSDL'))).toBe('none');
 });
 it('keeps source-key pairing instead of rescuing it to a generic flow diagram',()=>{
  const b=beat('Dữ liệu gốc và khóa nối ma_sv','Hai bảng nối bằng SinhVien.ma_sv = DangKy.ma_sv');
  const d=planTeachingDesign(b,1,7,[]);
  expect(d.operation).toBe('relational-join');
  expect(auditTeachingOutput('<svg><rect/><text>SinhVien → DangKy</text></svg>',b,d).ok).toBe(false);
  expect(auditTeachingOutput('<table><tr><td>1</td></tr></table>',b,d).ok).toBe(true);
 });
 it('rejects concept-only closing and truncated circuit labels',()=>{
  const b=beat('Tổng kết chương SQL');const d=planTeachingDesign(b,6,7,[],3);
  expect(auditTeachingOutput('<svg><text>Khóa SELECT JOIN giao dịch</text></svg>',b,d).ok).toBe(false);
  const circuit=beat('Định luật Ohm mạch điện');
  expect(auditTeachingOutput('<script>PhysicsViz.circuit("#s",{currentLabel:"R = 6 ohm → 2 ampere | R = 3 ohm → 4 ampere và đơn vị"})</script>',circuit).ok).toBe(false);
  expect(auditTeachingOutput('<script>PhysicsViz.circuit("#s",{currentLabel:"I = U / R"})</script><p>R = 6 ohm → 2 ampere; R = 3 ohm → 4 ampere</p>',circuit).ok).toBe(true);
 });
 it('does not present abbreviated mutations as executable SQL',()=>{
  const b=beat('Giao dịch SQL');
  expect(auditTeachingOutput('<text>INSERT DangKyMoi (3, SQL)</text>',b).ok).toBe(false);
  expect(auditTeachingOutput('<text>UPDATE ChoHoc (-1)</text>',b).ok).toBe(false);
  expect(auditTeachingOutput('<text>INSERT INTO DangKyMoi VALUES (3, SQL)</text>',b).ok).toBe(true);
  expect(auditTeachingOutput('<text>Giảm một chỗ; thêm một đăng ký</text>',b).ok).toBe(true);
 });
 it('rejects static, wrong-subject and code-only substitutes after rescue',()=>{
  const b=beat('Thực hành INNER JOIN','Chọn đáp án rồi kiểm tra đáp án');const design=planTeachingDesign(b,1,4,[]);
  expect(auditTeachingOutput('<script>AlgoViz.codeStepper("#s",{});</script>',b,design).ok).toBe(false);
  expect(auditTeachingOutput('<script>PhysicsViz.circuit("#s",{});</script>',b,design).ok).toBe(false);
 });
 it('records the actual rescue output rather than its planned family',()=>{
  expect(renderedTeachingMetadata('<div data-shell="split-contrast-arena"><table></table></div>','dsl:comparison-vs')).toEqual({simulationFamily:'dramatic-split-contrast',stageShell:'split-contrast-arena'});
  expect(renderedTeachingMetadata('<svg></svg>')).toEqual({simulationFamily:undefined,stageShell:undefined});
  expect(observeTeachingOutput('<p>PhysicsViz.circuit</p>').engines).toEqual([]);
 });
 it('only references globals registered for runtime and offline packaging',()=>{
  for(const p of SUBJECT_LIBRARY_RULES)for(const global of p.globals)expect(VENDOR_REGISTRY.some(v=>v.globalName===global)).toBe(true);
 });
});
