import {expect,it} from 'vitest';
import {visualClaimDrift} from '@/core/lesson-claims';
import {lessonProgram} from '@/core/lesson-program';
import {projectRelation} from './lesson-projections';
import {portraitLayout,compileLessonScene} from './lesson-scene';
import {prepareTeachingStage} from './lesson-stage';
import type {GenerateH5Input} from './h5-generator';

it.each([
 ['Cần mấy bước so sánh?','Chỉ số giữa đầu tiên?','Mấy lần so sánh?'],
 ['Chưa chắc hai nguồn độc lập.','Chưa độc lập','Cần xác minh tính độc lập'],
 ['Tổng chia hai, làm tròn xuống.','Làm tròn','Làm tròn xuống'],
 ['Ghi danh sách người được mời.','Lưu người mời','Lưu người được mời'],
 ['Chưa đủ dữ liệu để kết luận.','Đủ dữ liệu','Thiếu bằng chứng'],
])('protects the meaning of %s in generated labels',(speech,bad,good)=>{
  expect(visualClaimDrift(speech,[bad])).toHaveLength(1);
  expect(visualClaimDrift(speech,[good])).toEqual([]);
  const input={beat:{title:'Thực hành',narration:speech}} as GenerateH5Input;
  expect(()=>compileLessonScene(JSON.stringify({steps:[good],layers:[[['text',150,150,bad]]]}),input)).toThrow();
});

it('binds physical dimensions to a common scale with different source quantities',()=>{
  const source='Tỷ lệ bản vẽ kiến trúc. Phòng chữ nhật dài 8 m, rộng 5 m. Tỷ lệ 1:200 và 1:100.';
  const beat={title:'Đối chiếu',narration:'So sánh 1:200 và 1:100 trên cùng thước.'};
  const program=lessonProgram(source,[beat]);
  expect(program.shots[0]?.view).toBe('scale-comparison');
  const model=projectRelation({beat} as GenerateH5Input,'scale-comparison',program.values,[])!;
  const bars=model.layers.flat().filter(row=>row[0]==='line').slice(1);
  expect(bars.map(row=>Number(row[3])-Number(row[1]))).toEqual([200,125,400,250]);
});

it('distinguishes question, warning and counting at the same scene index',()=>{
  const modes=['Cái gì xảy ra?','Tránh nhầm chủ thể','Đếm thêm để kiểm tra'].map(title=>
    portraitLayout({beat:{title,narration:title},beatIndex:0} as GenerateH5Input,['A','B','C'],false));
  expect(new Set(modes).size).toBe(3);
});
it('rejects unsourced shutdown advice during authoring',()=>{
  const source='Giá bán 25000 đồng, biến phí 15000 đồng, định phí 100000 đồng, bán 20 sản phẩm';
  const result=prepareTeachingStage(source,[{narration:'Ta nên đóng cửa.'}],true);
  expect(result.errors.join()).toContain('đóng hay mở');
});

it('preserves both targets and the requested operation in the opening',()=>{
  const lessonPrompt='Tìm kiếm nhị phân [1, 3, 8, 12, 19].';
  const beat={title:'Dự đoán',narration:'Chọn chỉ số giữa, cần mấy bước so sánh khi tìm 8 rồi 12?'};
  const projected=projectRelation({beat,lessonPrompt} as GenerateH5Input,'search-question',{},[])!;
  expect(JSON.stringify(projected)).toContain('Tìm 8 và 12 · Mấy lần so sánh?');
});
