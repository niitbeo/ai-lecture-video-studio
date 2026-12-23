import {auditTeachingOutput} from './teaching-design';
import {it,expect} from 'vitest';
import {selectSubjectModels,stickGroups} from './subject-models';
import {planEpisodeVisualVariety} from './episode-visual-variety';

const plate = 'Hai điện trở 8 Ω và 4 Ω mắc song song vào nguồn 16 V';
const span = 'Dầm đơn giản dài 5 m, tải 10 kN đặt cách gối trái 3 m.';
const topic = 'Xác định công suất từ lượng phòng thực bán.';
const row = (title:string)=>({title,id:title,narration:title,visualMode:'h5-scene' as const});
it.each([
  ['Điện tử',plate,'Dòng điện qua từng điện trở','PhysicsViz.parallelCircuit'],
  ['Xây dựng',span,'Phản lực đứng ở hai đầu dầm','CivilViz.pointLoadBeam'],
  ['Sinh học','Phép lai Bb × bb ở một loài cây','Bảng lai Punnett','BioMedViz.punnettSquare'],
  ['Kinh tế','Bán hàng với giá bán 80, biến phí 50, định phí 120','Điểm hòa vốn','FinanceViz.breakEven'],
  ['CNTT','Tìm kiếm nhị phân [1,2,4,8]','Tìm số 4 và thay đổi biên trái','AlgoViz.binarySearch'],
  ['Toán lớp 1','13 que tính','Xếp 13 que tính thành bó và que rời','MathViz.countingSticks'],
  ['Vật lý','Chuyển động thẳng đều với vận tốc 4 m/s và 6 m/s','Trên trục đường, khi nào xe sau bắt kịp?','PhysicsViz.linearMotion'],
])('plans the actual model for %s despite a generic storyboard suggestion',(domain,lessonPrompt,task,id)=>{
  const steps=[row('Câu chuyện mở đầu'),{...row(task),engineHint:'custom-svg-metaphor'},row('Tóm tắt')];
  const plans=planEpisodeVisualVariety(steps,[],{domain,lessonPrompt});
  expect(plans[1].teachingDesign?.engine).toEqual(id);
  expect(plans[1].varietyPromptVi).toContain(id);
  expect(plans[1].forbiddenSimEngines).not.toContain(id);
  expect(plans[0].teachingDesign?.engine).not.toBe(id);
  expect(plans[2].teachingDesign?.engine).not.toBe(id);
});

it.each([
 ['Câu chuyện người thợ sửa đèn',plate],
 ['Tổng dòng điện','Mạch điện mắc song song'],
 ['Dòng điện',plate+' xoay chiều'],
 ['Tính phản lực',span+' và tải phân bố đều'],
 ['Tính phản lực','Dầm ngàm một đầu chịu lực 3 kN cách gối 1 m'],
 ['Bảng lai','Di truyền hai cặp gen AaBb × AaBb'],
 ['Sản lượng hòa vốn','Bài toán chi phí không cho giá bán'],
 ['Số que tính','Đếm que tính'],
 ['Đếm số phép so sánh để tìm 10','Tìm kiếm nhị phân [1,2]'],
 ['Đo khoảng cách còn lại',topic],
])('keeps a custom drawing available without a compatible source: %s',(task,brief)=>{
  expect(selectSubjectModels(task,brief)).toEqual([]);
});

it.each([
 ['Dòng điện qua 6 Ω', 'Điện trở 6 Ω mắc song song với phần tử chưa biết vào nguồn 12 V'],
 ['Đếm bó que tính', '12 bó que tính'],
 ['Đếm số que tính', 'Đếm 101 que tính'],
 ['Tìm số 4', 'Tìm kiếm nhị phân [1,5,3,4]'],
 ['Điểm hòa vốn', 'Giá bán 50, biến phí 60, định phí 100'],
 ['Điểm hòa vốn', 'Giá bán và biến phí chưa biết, định phí 100'],
])('does not invent missing or incompatible inputs: %s',(scene,brief)=>{
  expect(selectSubjectModels(scene,brief)).toEqual([]);
});

it('explains an ADR difference without replaying the same dashboard',()=>{
  const beats=['Khách sạn', 'Tính ADR và RevPAR của khách sạn', 'Đếm số phòng trống',
    'Vì sao ADR cao hơn RevPAR?', 'Tổng kết'].map(row);
  const designs=planEpisodeVisualVariety(beats,[],{domain:'Du lịch'});
  expect(designs[1].teachingDesign?.engine).toBe('HospitalityViz.revparKpi');
  expect(designs[3].forbiddenSimEngines).toContain('HospitalityViz.revparKpi');
  expect(designs[3].teachingDesign?.engine).toBe('custom-svg-metaphor');
});

it('does not reveal support reactions before the calculation',()=>{
  const beat=row('Giải phóng liên kết hai gối trên dầm');
  const html=(view:string)=>`<script>CivilViz.pointLoadBeam("#beam",{length:8,load:20,at:2,view:"${view}"})</script>`;
  expect(auditTeachingOutput(html('reactions'),beat).violations.join(' ')).toContain('freeBody');
  expect(auditTeachingOutput(html('freeBody'),beat).ok).toBe(true);
});

it('counts the units in the supplied groups, without counting a magnified example',()=>{
  const source='Có 3 bó, mỗi bó 10 que, cùng 6 que rời. Bạn khác có 2 bó và 8 que rời.';
  expect(stickGroups(source,source+' Phóng to một bó.')).toEqual([36,28]);
  expect(stickGroups(source,'So sánh 36 và 28 trên khay que tính')).toEqual([36,28]);
  expect(stickGroups(source,'Phóng to một bó que tính')).toEqual([]);
  expect(stickGroups('12 bó và 1 que rời','12 bó và 1 que rời')).toEqual([]);
});

it('isolates one group on a close-up and preserves both in a comparison',()=>{
  const source='Mai có 3 bó và 7 que rời. Nam có 4 bó và 2 que rời.';
  expect(stickGroups(source,'Đếm que tính của Nam. 4 bó và 2 que rời.')).toEqual([42]);
  expect(stickGroups(source,'Đếm que tính. 4 bó và 3 que rời.')).toEqual([]);
  expect(stickGroups(source,source)).toEqual([37,42]);
});

it('binds the stated ones column to just one source group',()=>{
  const source='Hà có 3 bó và 6 que rời. Tú có 2 bó và 8 que rời.';
  expect(stickGroups(source,'Đếm cho Tú 2 bó ở hàng chục, 8 que ở hàng đơn vị.')).toEqual([28]);
  expect(stickGroups(source,'Đếm cho Tú 2 bó ở hàng chục, 6 que ở hàng đơn vị.')).toEqual([]);
});
